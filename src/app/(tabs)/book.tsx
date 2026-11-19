/**
 * Booking form — mirrors the website's booking form (static/index.html
 * + static/js/customer.js) field for field:
 * name, phone, email, ride type, pickup + drop-off with suggestions
 * below the field, date, time, passengers, hours (hourly only), and
 * referral code. NO map and NO pin-drop inside the form.
 *
 * "View options" validates, then: airport trips with an unresolved
 * flight step go to the separate flight-number screen; every other
 * trip creates the unpaid booking immediately and opens "Choose your
 * experience". Editing an address re-arms the flight step.
 */

import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { createBooking } from '../../api/client';
import { ApiError, CreateBookingPayload, PlaceSuggestion, RideType } from '../../api/types';
import { DateField, TimeField } from '../../components/DateTimeFields';
import { PlaceField } from '../../components/PlaceField';
import { colors, ErrorText, Field, PrimaryButton, styles } from '../../components/ui';
import { useBookingFlow } from '../../flow/BookingFlowContext';
import { airportSides } from '../../lib/flight';
import { loadContact, saveContact } from '../../lib/storage';

const PASSENGER_OPTIONS = ['1', '2', '3', '4', '5', '6'];

export default function BookScreen() {
  const flow = useBookingFlow();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [rideType, setRideType] = useState<RideType>('one_way');
  const [pickup, setPickup] = useState('');
  const [dropoff, setDropoff] = useState('');
  const [pickupPlace, setPickupPlace] = useState<PlaceSuggestion | null>(null);
  const [dropoffPlace, setDropoffPlace] = useState<PlaceSuggestion | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [passengers, setPassengers] = useState('1');
  const [hours, setHours] = useState('2');
  const [referralCode, setReferralCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const prefillLoaded = useRef(false);

  // Prefill the customer's own contact details from the last booking.
  useEffect(() => {
    if (prefillLoaded.current) return;
    prefillLoaded.current = true;
    void loadContact().then((saved) => {
      if (!saved) return;
      setName((current) => current || saved.name);
      setPhone((current) => current || saved.phone);
      setEmail((current) => current || saved.email);
    });
  }, []);

  // Return trip: swapped addresses, empty date/time/referral (web parity).
  useFocusEffect(
    useCallback(() => {
      const prefill = flow.returnPrefill;
      if (!prefill) return;
      flow.clearReturnPrefill();
      setPickup(prefill.pickup);
      setDropoff(prefill.dropoff);
      setPickupPlace(null);
      setDropoffPlace(null);
      setDate('');
      setTime('');
      setReferralCode('');
      setError('');
    }, [flow]),
  );

  function clearStoredPickup() {
    setPickupPlace(null);
  }

  function clearStoredDropoff() {
    setDropoffPlace(null);
  }

  function buildPayload(): CreateBookingPayload {
    const payload: CreateBookingPayload = {
      customer_name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      pickup: pickup.trim(),
      date,
      time,
      ride_type: rideType,
      passengers: parseInt(passengers, 10) || 1,
    };
    if (rideType === 'one_way') {
      payload.dropoff = dropoff.trim();
      const code = referralCode.trim();
      if (code) payload.referral_code = code;
    } else {
      payload.hours = Number(hours) || 2;
    }
    if (pickupPlace) {
      payload.pickup_lat = pickupPlace.lat;
      payload.pickup_lng = pickupPlace.lon;
    }
    if (rideType === 'one_way' && dropoffPlace) {
      payload.dropoff_lat = dropoffPlace.lat;
      payload.dropoff_lng = dropoffPlace.lon;
    }
    return payload;
  }

  async function submit() {
    setError('');
    if (!name.trim() || !phone.trim() || !email.trim() || !pickup.trim() || !date || !time) {
      setError('Please fill in your name, phone, email, pickup, date and time.');
      return;
    }
    if (rideType === 'one_way' && !dropoff.trim()) {
      setError('Please enter a drop-off address.');
      return;
    }

    const payload = buildPayload();
    const sides = airportSides(pickupPlace, dropoffPlace, pickup, dropoff);
    const flightKey = `${pickup.trim()}|${dropoff.trim()}`;

    // Airport trip with no flight answer yet for these exact addresses:
    // hold the payload and ask the flight number as a separate step.
    if (sides.any && flow.flightResolution?.key !== flightKey) {
      flow.setPending(payload, sides);
      router.push('/flight-step');
      return;
    }

    const resolution = flow.flightResolution;
    if (sides.any && resolution && resolution.key === flightKey && resolution.flightNumber) {
      payload.flight_number = resolution.flightNumber;
    }

    setSubmitting(true);
    try {
      const booking = await createBooking(payload);
      await saveContact({ name: payload.customer_name, phone: payload.phone, email: payload.email });
      flow.clearPending();
      router.push({
        pathname: '/choose-experience',
        params: { bookingId: String(booking.id), phone: payload.phone },
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Something went wrong. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={formStyles.topStrip}>
        <Text style={formStyles.topStripText}>Luxury Chauffeur Rides Across USA</Text>
      </View>
      <Text style={[styles.heroTitle, { marginTop: 20 }]}>Leave the driving to us.</Text>
      <Text style={styles.heroSub}>
        A professional chauffeur, a premium car, and an on-time pickup — anywhere in the USA.
      </Text>

      <Text style={[styles.cardTitle, { marginTop: 24 }]}>Book your ride</Text>
      <Text style={styles.sub}>
        Tell us where you are going. You will choose your class, see your total, pay by card, and
        then your chauffeur will be assigned.
      </Text>

      <Field label="Your name" value={name} onChangeText={setName} placeholder="Full name" autoCapitalize="words" />
      <Field
        label="Phone number"
        value={phone}
        onChangeText={setPhone}
        placeholder="Phone number"
        keyboardType="phone-pad"
        autoCapitalize="none"
      />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="Email address"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />

      <Text style={styles.fieldLabel}>Ride type</Text>
      <View style={formStyles.toggleRow}>
        <TouchableOpacity
          style={[formStyles.toggle, rideType === 'one_way' && formStyles.toggleSelected]}
          onPress={() => setRideType('one_way')}
          accessibilityRole="button">
          <Text style={[formStyles.toggleText, rideType === 'one_way' && formStyles.toggleTextSelected]}>
            One-way ride
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[formStyles.toggle, rideType === 'hourly' && formStyles.toggleSelected]}
          onPress={() => setRideType('hourly')}
          accessibilityRole="button">
          <Text style={[formStyles.toggleText, rideType === 'hourly' && formStyles.toggleTextSelected]}>
            By the hour
          </Text>
        </TouchableOpacity>
      </View>

      <PlaceField
        label="Pickup address"
        value={pickup}
        placeholder="Street address or airport"
        onChangeText={setPickup}
        onPick={(place) => {
          setPickup(place.display_name);
          setPickupPlace(place);
        }}
        onClearStored={clearStoredPickup}
      />
      {rideType === 'one_way' ? (
        <PlaceField
          label="Drop-off address"
          value={dropoff}
          placeholder="Street address or airport"
          onChangeText={setDropoff}
          onPick={(place) => {
            setDropoff(place.display_name);
            setDropoffPlace(place);
          }}
          onClearStored={clearStoredDropoff}
        />
      ) : null}

      <View style={styles.row}>
        <View style={styles.half}>
          <DateField label="Date" value={date} placeholder="Select date" onChange={setDate} />
        </View>
        <View style={styles.half}>
          <TimeField label="Time" value={time} placeholder="Select time" onChange={setTime} />
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.half}>
          <Text style={styles.fieldLabel}>Passengers</Text>
          <View style={formStyles.chipRow}>
            {PASSENGER_OPTIONS.map((option) => (
              <TouchableOpacity
                key={option}
                style={[formStyles.chip, passengers === option && formStyles.chipSelected]}
                onPress={() => setPassengers(option)}
                accessibilityRole="button">
                <Text style={[formStyles.chipText, passengers === option && formStyles.chipTextSelected]}>
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {rideType === 'hourly' ? (
          <View style={styles.half}>
            <Field
              label="Hours"
              value={hours}
              onChangeText={setHours}
              placeholder="2"
              keyboardType="decimal-pad"
            />
          </View>
        ) : null}
      </View>

      <Field
        label="Referral code (optional)"
        value={referralCode}
        onChangeText={setReferralCode}
        placeholder="Referral code"
        autoCapitalize="characters"
        autoCorrect={false}
        hint="If someone referred you, enter their code here."
      />

      <PrimaryButton title={submitting ? 'Sending your request…' : 'View options'} onPress={() => void submit()} loading={submitting} disabled={submitting} />
      <ErrorText message={error} />

      <Text style={styles.noteText}>
        After you tap View options, choose your class — Business Class or Business SUV — and you
        will see one single total for the ride, then pay by card. Your chauffeur is assigned right
        after payment, and the chauffeur&apos;s details are sent to your phone and email.
      </Text>
    </ScrollView>
  );
}

const formStyles = StyleSheet.create({
  topStrip: {
    backgroundColor: colors.black,
    borderRadius: 3,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  topStripText: {
    color: colors.goldSoft,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  toggle: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  toggleSelected: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
  toggleText: {
    fontSize: 15,
    color: colors.ink,
  },
  toggleTextSelected: {
    color: colors.white,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipSelected: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
  chipText: {
    fontSize: 15,
    color: colors.ink,
  },
  chipTextSelected: {
    color: colors.white,
    fontWeight: '600',
  },
});
