/**
 * Flight-number step — a SEPARATE screen after the booking form, shown
 * only for airport trips (the website's flight.js step). Skipping never
 * blocks the booking: Continue with an empty field and Skip behave the
 * same. The answer is keyed to the exact pickup + drop-off text, so
 * editing an address on the form re-arms this step.
 */

import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { createBooking } from '../api/client';
import { ApiError } from '../api/types';
import { ErrorText, Field, GhostButton, PrimaryButton, styles, TextButton } from '../components/ui';
import { useBookingFlow } from '../flow/BookingFlowContext';
import { saveContact } from '../lib/storage';

export default function FlightStepScreen() {
  const flow = useBookingFlow();
  const [flightNumber, setFlightNumber] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const pending = flow.pendingPayload;
  const sides = flow.pendingSides;

  async function placeBooking(flight: string | null) {
    if (!pending) {
      router.replace('/(tabs)/book');
      return;
    }
    const key = `${pending.pickup}|${pending.dropoff ?? ''}`;
    flow.setFlightResolution({ key, flightNumber: flight });
    const payload = { ...pending };
    if (flight) payload.flight_number = flight;
    setSubmitting(true);
    setError('');
    try {
      const booking = await createBooking(payload);
      flow.setLastPayload(payload);
      await saveContact({
        name: payload.customer_name,
        phone: payload.phone,
        email: payload.email,
      });
      flow.clearPending();
      router.replace({
        pathname: '/choose-experience',
        params: { bookingId: String(booking.id), phone: payload.phone },
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!pending) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.cardTitle}>No booking in progress.</Text>
        <Text style={styles.sub}>Please fill in the booking form first.</Text>
        <PrimaryButton title="Back to booking form" onPress={() => router.replace('/(tabs)/book')} />
      </ScrollView>
    );
  }

  const pickupAirport = sides?.pickup ?? false;
  const title = pickupAirport ? 'Add your flight number' : 'Add your flight number (optional)';
  const body = pickupAirport
    ? 'Your chauffeur will meet you at the right terminal.'
    : 'This helps your chauffeur take you to the right departure terminal.';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.sub}>{body}</Text>

      <Field
        label="Flight number"
        value={flightNumber}
        onChangeText={setFlightNumber}
        placeholder="e.g. EK 203"
        autoCapitalize="characters"
        autoCorrect={false}
        hint="You can skip this — your booking will still go through."
      />

      <PrimaryButton
        title={submitting ? 'Sending your request…' : 'Continue'}
        onPress={() => void placeBooking(flightNumber.trim() || null)}
        loading={submitting}
        disabled={submitting}
      />
      <View style={{ height: 10 }} />
      <GhostButton title="Skip" onPress={() => void placeBooking(null)} disabled={submitting} />
      <ErrorText message={error} />
      <TextButton title="← Back to booking form" onPress={() => router.back()} />
    </ScrollView>
  );
}
