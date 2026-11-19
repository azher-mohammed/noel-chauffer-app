/**
 * "Choose your experience" — the separate class-selection screen after
 * "View options" (website parity). Trip summary on top, one single
 * total per class, NO breakdown, NO rates. Business Class is
 * pre-selected. Back cancels the unpaid booking (the website does the
 * same) and returns to the form. Hourly rides have no class choice:
 * this screen simply shows the single total and continues to payment.
 */

import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { cancelBooking, getBooking, selectVehicleClass } from '../api/client';
import { ApiError, Booking, VehicleClass } from '../api/types';
import { colors, ErrorText, LoadingRow, PrimaryButton, styles, TextButton } from '../components/ui';
import { CLASS_LABELS, money, rideLabel, whenLabel } from '../lib/format';

export default function ChooseExperienceScreen() {
  const { bookingId, phone } = useLocalSearchParams<{ bookingId: string; phone: string }>();
  const id = Number(bookingId);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [selected, setSelected] = useState<VehicleClass>('sedan');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    void getBooking(id)
      .then((fresh) => {
        if (cancelled) return;
        setBooking(fresh);
        if (fresh.vehicle_class) setSelected(fresh.vehicle_class);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : 'Could not load your booking.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function continueToPayment() {
    if (!booking) return;
    setError('');
    setSaving(true);
    try {
      // One-way: record the chosen class first (409-safe — if the
      // booking already has this class, the server still returns it).
      if (booking.ride_type === 'one_way') {
        await selectVehicleClass(id, selected);
      }
      router.replace({ pathname: '/ride/[id]', params: { id: String(id), phone } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That class could not be selected. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function goBack() {
    // The website cancels the unpaid booking when the customer goes
    // back from the class screen; failures are ignored there too.
    try {
      await cancelBooking(id, phone);
    } catch {
      // Ignored — the customer is leaving either way.
    }
    router.replace('/(tabs)/book');
  }

  if (loading) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent}>
        <LoadingRow label="Loading your ride…" />
      </ScrollView>
    );
  }

  if (!booking) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent}>
        <ErrorText message={error || 'Could not load your booking.'} />
        <TextButton title="Back to booking form" onPress={() => router.replace('/(tabs)/book')} />
      </ScrollView>
    );
  }

  const isHourly = booking.ride_type === 'hourly';
  const totals = booking.class_totals;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.cardTitle}>Choose your experience</Text>
      <Text style={styles.sub}>One single total per class. No breakdown, no hidden charges.</Text>

      <View style={classStyles.summary}>
        <Text style={classStyles.summaryText}>{rideLabel(booking)}</Text>
        <Text style={classStyles.summaryMeta}>{whenLabel(booking)}</Text>
      </View>

      {isHourly ? (
        <View style={[classStyles.option, classStyles.optionSelected]}>
          <Text style={[classStyles.optionName, classStyles.optionNameSelected]}>By the hour</Text>
          <Text style={[classStyles.optionTotal, classStyles.optionTotalSelected]}>
            {money(booking.total)}
          </Text>
        </View>
      ) : (
        <>
          {(['sedan', 'suv'] as VehicleClass[]).map((cls) => {
            const total = totals ? totals[cls] : null;
            const isSelected = selected === cls;
            return (
              <TouchableOpacity
                key={cls}
                style={[classStyles.option, isSelected && classStyles.optionSelected]}
                onPress={() => setSelected(cls)}
                accessibilityRole="button">
                <Text style={[classStyles.optionName, isSelected && classStyles.optionNameSelected]}>
                  {CLASS_LABELS[cls]}
                </Text>
                <Text style={[classStyles.optionTotal, isSelected && classStyles.optionTotalSelected]}>
                  {money(total)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </>
      )}

      <PrimaryButton
        title={saving ? 'Saving…' : 'Continue to payment'}
        onPress={() => void continueToPayment()}
        loading={saving}
        disabled={saving}
      />
      <ErrorText message={error} />
      <TextButton title="← Back to edit" onPress={() => void goBack()} />
    </ScrollView>
  );
}

const classStyles = StyleSheet.create({
  summary: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 3,
    padding: 14,
    marginBottom: 18,
  },
  summaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
    lineHeight: 22,
  },
  summaryMeta: {
    fontSize: 14,
    color: colors.grey,
    marginTop: 4,
  },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderRadius: 999,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  optionSelected: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
  optionName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
  },
  optionNameSelected: {
    color: colors.white,
  },
  optionTotal: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.ink,
  },
  optionTotalSelected: {
    color: colors.white,
  },
});
