/**
 * Booking form — looks like the website's front page (static/index.html
 * + static/css/customer.css): the same airport.jpg hero photo with the
 * "Noel Chauffeur" wordmark, the gold One way / Round trip / By the hour pill on the
 * photo, and the dark-grey booking card overlapping the hero with the same
 * fields and the gold pill "View options" button. The airport section
 * below the card uses the website's own copy.
 *
 * Logic is unchanged and still mirrors the website's booking form field
 * for field: name, phone, email, ride type, pickup + drop-off with
 * suggestions below the field, date, time, passengers (a clean dropdown
 * like the Date/Time fields — no number circles), hours (hourly only),
 * and referral code. NO map and NO pin-drop inside the form.
 *
 * "View options" validates, then: airport trips with an unresolved
 * flight step go to the separate flight-number screen; every other
 * trip creates the unpaid booking immediately and opens "Choose your
 * experience". Editing an address re-arms the flight step.
 */

import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

import { createBooking } from '../../api/client';
import { ApiError, CreateBookingPayload, PlaceSuggestion, RideType } from '../../api/types';
import { DateField, PassengersField, TimeField } from '../../components/DateTimeFields';
import { PlaceField } from '../../components/PlaceField';
import { colors, ErrorText, Field, PrimaryButton, styles } from '../../components/ui';
import { useBookingFlow } from '../../flow/BookingFlowContext';
import { airportSides } from '../../lib/flight';
import { loadContact, saveContact } from '../../lib/storage';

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
  const [returnDate, setReturnDate] = useState('');
  const [returnTime, setReturnTime] = useState('');
  const [returnPickup, setReturnPickup] = useState('');
  const [returnDropoff, setReturnDropoff] = useState('');
  const [returnPickupPlace, setReturnPickupPlace] = useState<PlaceSuggestion | null>(null);
  const [returnDropoffPlace, setReturnDropoffPlace] = useState<PlaceSuggestion | null>(null);
  const returnPickupManual = useRef(false);
  const returnDropoffManual = useRef(false);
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

  // Round trip: return addresses auto-swap (return pickup = drop-off,
  // return destination = pickup) until the customer edits them manually.
  useEffect(() => {
    if (!returnPickupManual.current) {
      setReturnPickup(dropoff);
      setReturnPickupPlace(dropoffPlace);
    }
    if (!returnDropoffManual.current) {
      setReturnDropoff(pickup);
      setReturnDropoffPlace(pickupPlace);
    }
  }, [pickup, dropoff, pickupPlace, dropoffPlace]);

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
    if (rideType === 'one_way' || rideType === 'round_trip') {
      payload.dropoff = dropoff.trim();
      const code = referralCode.trim();
      if (code) payload.referral_code = code;
      if (rideType === 'round_trip') {
        payload.return_date = returnDate;
        payload.return_time = returnTime;
        payload.return_pickup = returnPickup.trim() || dropoff.trim();
        payload.return_dropoff = returnDropoff.trim() || pickup.trim();
      }
    } else {
      payload.hours = Number(hours) || 2;
    }
    if (pickupPlace) {
      payload.pickup_lat = pickupPlace.lat;
      payload.pickup_lng = pickupPlace.lon;
    }
    if (rideType !== 'hourly' && dropoffPlace) {
      payload.dropoff_lat = dropoffPlace.lat;
      payload.dropoff_lng = dropoffPlace.lon;
    }
    if (rideType === 'round_trip' && returnPickupPlace) {
      payload.return_pickup_lat = returnPickupPlace.lat;
      payload.return_pickup_lng = returnPickupPlace.lon;
    }
    if (rideType === 'round_trip' && returnDropoffPlace) {
      payload.return_dropoff_lat = returnDropoffPlace.lat;
      payload.return_dropoff_lng = returnDropoffPlace.lon;
    }
    return payload;
  }

  async function submit() {
    setError('');
    if (!name.trim() || !phone.trim() || !email.trim() || !pickup.trim() || !date || !time) {
      setError('Please fill in your name, phone, email, pickup, date and time.');
      return;
    }
    if (rideType !== 'hourly' && !dropoff.trim()) {
      setError('Please enter a drop-off address.');
      return;
    }
    if (rideType === 'round_trip') {
      if (!returnPickup.trim() || !returnDropoff.trim()) {
        setError('Please enter your return pickup and return destination.');
        return;
      }
      if (!returnDate || !returnTime) {
        setError('Please choose your return date and return pickup time.');
        return;
      }
      if (`${returnDate}T${returnTime}` <= `${date}T${time}`) {
        setError('Return pickup must be after your first ride.');
        return;
      }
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
      flow.setLastPayload(payload);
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

  // Website hero: airport.jpg at center 65%/cover — shift the crop window
  // right so the chauffeur (right side of the photo) stays visible.
  const { width: screenWidth } = useWindowDimensions();
  const heroImgWidth = (HERO_IMG_W / HERO_IMG_H) * HERO_HEIGHT;
  const heroOffset = -Math.max(0, heroImgWidth - screenWidth) * 0.65;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={heroStyles.scrollContent} keyboardShouldPersistTaps="handled">
      <View style={heroStyles.hero}>
        <Image
          source={require('../../../assets/hero-airport.jpg')}
          style={[heroStyles.heroImage, { width: heroImgWidth, left: heroOffset }]}
          accessibilityIgnoresInvertColors
        />
        <View style={heroStyles.heroOverlay} />
        <View style={heroStyles.wordmarkRow}>
          <Image
            source={require('../../../assets/logo-noel-photo.jpg')}
            style={heroStyles.logo}
            resizeMode="contain"
            accessibilityLabel="Noel Chauffer — Luxury Transportation"
            accessibilityIgnoresInvertColors
          />
        </View>
        <View style={heroStyles.tabsWrap}>
          <View style={heroStyles.rideTabs}>
            <TouchableOpacity
              style={[heroStyles.rideTab, rideType === 'one_way' && heroStyles.rideTabActive]}
              onPress={() => setRideType('one_way')}
              accessibilityRole="button">
              <Text style={heroStyles.rideTabText}>One way</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[heroStyles.rideTab, rideType === 'round_trip' && heroStyles.rideTabActive]}
              onPress={() => setRideType('round_trip')}
              accessibilityRole="button">
              <Text style={heroStyles.rideTabText}>Round trip</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[heroStyles.rideTab, rideType === 'hourly' && heroStyles.rideTabActive]}
              onPress={() => setRideType('hourly')}
              accessibilityRole="button">
              <Text style={heroStyles.rideTabText}>By the hour</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={heroStyles.card}>
      <PlaceField
        dark
        label="PICKUP ADDRESS"
        value={pickup}
        placeholder="Where from?"
        onChangeText={setPickup}
        onPick={(place) => {
          setPickup(place.display_name);
          setPickupPlace(place);
        }}
        onClearStored={clearStoredPickup}
      />
      {rideType !== 'hourly' ? (
        <PlaceField
          dark
          label="DROP-OFF ADDRESS"
          value={dropoff}
          placeholder="Where to?"
          onChangeText={setDropoff}
          onPick={(place) => {
            setDropoff(place.display_name);
            setDropoffPlace(place);
          }}
          onClearStored={clearStoredDropoff}
        />
      ) : null}

      <DateField dark label="DATE" value={date} placeholder="Select a date" onChange={setDate} />
      <TimeField dark label="PICKUP TIME" value={time} placeholder="Select a time" onChange={setTime} />
      {rideType === 'round_trip' ? (
        <>
          <PlaceField
            dark
            label="RETURN PICKUP ADDRESS"
            value={returnPickup}
            placeholder="Where from on the way back?"
            onChangeText={(v) => { returnPickupManual.current = true; setReturnPickup(v); }}
            onPick={(place) => { returnPickupManual.current = true; setReturnPickup(place.display_name); setReturnPickupPlace(place); }}
            onClearStored={() => setReturnPickupPlace(null)}
          />
          <PlaceField
            dark
            label="RETURN DESTINATION"
            value={returnDropoff}
            placeholder="Where to on the way back?"
            onChangeText={(v) => { returnDropoffManual.current = true; setReturnDropoff(v); }}
            onPick={(place) => { returnDropoffManual.current = true; setReturnDropoff(place.display_name); setReturnDropoffPlace(place); }}
            onClearStored={() => setReturnDropoffPlace(null)}
          />
          <DateField dark label="RETURN DATE" value={returnDate} placeholder="Select a date" onChange={setReturnDate} />
          <TimeField dark label="RETURN PICKUP TIME" value={returnTime} placeholder="Select a time" onChange={setReturnTime} />
        </>
      ) : null}

      <Field dark label="YOUR NAME" value={name} onChangeText={setName} placeholder="Full name" autoCapitalize="words" />
      <View style={styles.row}>
        <View style={styles.half}>
          <Field
            dark
            label="PHONE NUMBER"
            value={phone}
            onChangeText={setPhone}
            placeholder="Your phone number"
            keyboardType="phone-pad"
            autoCapitalize="none"
          />
        </View>
        <View style={styles.half}>
          <Field
            dark
            label="EMAIL"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>

      <PassengersField dark label="PASSENGERS" value={passengers} onChange={setPassengers} />

      {rideType === 'hourly' ? (
        <Field
          dark
          label="HOURS"
          value={hours}
          onChangeText={setHours}
          placeholder="2"
          keyboardType="decimal-pad"
        />
      ) : null}

      <Field
        dark
        label="REFERRAL CODE (OPTIONAL)"
        value={referralCode}
        onChangeText={setReferralCode}
        placeholder="Referral code"
        autoCapitalize="characters"
        autoCorrect={false}
        hint="If someone referred you, enter their code here."
      />

      <PrimaryButton
        variant="pill"
        title={submitting ? 'Sending your request…' : 'View options'}
        onPress={() => void submit()}
        loading={submitting}
        disabled={submitting}
      />
      <ErrorText message={error} dark />

      <Text style={heroStyles.cardNote}>
        After you tap View options, choose your class — Business Class or Business SUV — and you
        will see one single total for the ride, then pay by card. Your chauffeur is assigned right
        after payment, and the chauffeur&apos;s details are sent to your phone and email.
      </Text>
      </View>

      <View style={heroStyles.below}>
        <Text style={heroStyles.eyebrow}>AIRPORT TRANSFERS</Text>
        <Text style={heroStyles.belowTitle}>Airport pickups, without the rush.</Text>
        <Text style={heroStyles.belowBody}>
          Add your flight number when you book, and your chauffeur will meet you at the right
          terminal at JFK, LaGuardia or Newark. Airport pickups include 60 minutes of free
          waiting time, so a slow baggage line never becomes a worry.
        </Text>
      </View>
    </ScrollView>
  );
}

const HERO_HEIGHT = 340;
const HERO_IMG_W = 1600;
const HERO_IMG_H = 900;

const heroStyles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 40,
  },
  hero: {
    height: HERO_HEIGHT,
    overflow: 'hidden',
    backgroundColor: colors.black,
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    height: HERO_HEIGHT,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(11,11,12,0.45)',
  },
  wordmarkRow: {
    position: 'absolute',
    top: 48,
    left: 20,
    right: 20,
  },
  // Same exact photo logo as the website header/footer (420x178),
  // header-sized — not a big hero block.
  logo: {
    width: 190,
    height: 81,
    borderRadius: 4,
  },
  tabsWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 118,
    alignItems: 'center',
  },
  rideTabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
    borderRadius: 999,
    backgroundColor: colors.black,
  },
  rideTab: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
    alignItems: 'center',
  },
  rideTabActive: {
    backgroundColor: colors.gold,
  },
  rideTabText: {
    fontSize: 15,
    color: colors.white,
  },
  card: {
    marginTop: -100,
    marginHorizontal: 16,
    backgroundColor: colors.formGrey,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: 16,
    paddingVertical: 22,
    paddingHorizontal: 20,
    paddingBottom: 18,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 9 },
    elevation: 8,
  },
  cardNote: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    marginTop: 10,
    lineHeight: 18,
  },
  below: {
    paddingHorizontal: 20,
    paddingTop: 28,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: colors.gold,
    marginBottom: 8,
  },
  belowTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.ink,
    lineHeight: 34,
    marginBottom: 10,
  },
  belowBody: {
    fontSize: 15,
    color: colors.grey,
    lineHeight: 21,
  },
});
