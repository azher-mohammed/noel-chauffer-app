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
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { cancelBooking, createBooking, getBooking, selectVehicleClass } from '../api/client';
import { useBookingFlow } from '../flow/BookingFlowContext';
import { ApiError, Booking, VehicleClass } from '../api/types';
import { colors, ErrorText, LoadingRow, PrimaryButton, styles, TextButton } from '../components/ui';
import { CLASS_LABELS, money, rideLabel, whenLabel } from '../lib/format';

/**
 * The owner's approved class photos — the exact files the website
 * shows (static/img/car-*.jpg, approved 2026-11-22): black Mercedes
 * sedan, black Cadillac Escalade, black Mercedes S-Class, dark
 * night/golden bokeh, no number plate. Copied byte-for-byte into
 * assets/; do not regenerate or substitute.
 */
const CLASS_PHOTOS: Record<VehicleClass, number> = {
  sedan: require('../../assets/car-business.jpg'),
  suv: require('../../assets/car-suv.jpg'),
  first: require('../../assets/car-first.jpg'),
};

export default function ChooseExperienceScreen() {
  const { bookingId, phone } = useLocalSearchParams<{ bookingId: string; phone: string }>();
  const flow = useBookingFlow();
  const [id, setId] = useState(Number(bookingId));
  const [booking, setBooking] = useState<Booking | null>(null);
  const [selected, setSelected] = useState<VehicleClass>('sedan');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Stale/deleted booking id (e.g. rides cleared while this screen
  // was open): recreate the booking from the form payload kept in
  // flow state instead of dead-ending on "Booking not found."
  async function recreateBooking(): Promise<Booking | null> {
    if (!flow.lastPayload) return null;
    const fresh = await createBooking(flow.lastPayload);
    setId(fresh.id);
    setBooking(fresh);
    return fresh;
  }

  useEffect(() => {
    let cancelled = false;
    void getBooking(id)
      .then((fresh) => {
        if (cancelled) return;
        setBooking(fresh);
        if (fresh.vehicle_class) {
          // First Class is offered only when the totals include it
          // (website parity); never leave it selected when hidden.
          const firstAvailable = fresh.class_totals?.first != null;
          setSelected(
            fresh.vehicle_class === 'first' && !firstAvailable ? 'sedan' : fresh.vehicle_class,
          );
        }
      })
      .catch(async (err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          try {
            const fresh = await recreateBooking();
            if (fresh) return;
          } catch {
            // Fall through to the original error.
          }
        }
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load your booking.');
        }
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
      let activeId = id;
      // One-way: record the chosen class first (409-safe — if the
      // booking already has this class, the server still returns it).
      if (booking.ride_type === 'one_way') {
        try {
          await selectVehicleClass(activeId, selected);
        } catch (err) {
          // Booking deleted/stale while choosing: recreate it from
          // the form payload and select the class on the new booking.
          if (!(err instanceof ApiError) || err.status !== 404) throw err;
          const fresh = await recreateBooking();
          if (!fresh) throw err;
          activeId = fresh.id;
          await selectVehicleClass(activeId, selected);
        }
      } else {
        // Hourly/round-trip: verify the booking still exists.
        try {
          await getBooking(activeId);
        } catch (err) {
          if (!(err instanceof ApiError) || err.status !== 404) throw err;
          const fresh = await recreateBooking();
          if (!fresh) throw err;
          activeId = fresh.id;
        }
      }
      router.replace({ pathname: '/ride/[id]', params: { id: String(activeId), phone } });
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
          <View style={classStyles.optionRow}>
            <Text style={[classStyles.optionName, classStyles.optionNameSelected]}>By the hour</Text>
            <Text style={[classStyles.optionTotal, classStyles.optionTotalSelected]}>
              {money(booking.total)}
            </Text>
          </View>
        </View>
      ) : (
        <>
          {(totals?.first != null
            ? (['sedan', 'suv', 'first'] as VehicleClass[])
            : (['sedan', 'suv'] as VehicleClass[])
          ).map((cls) => {
            const total = totals ? totals[cls] : null;
            const isSelected = selected === cls;
            return (
              <TouchableOpacity
                key={cls}
                style={[classStyles.option, isSelected && classStyles.optionSelected]}
                onPress={() => setSelected(cls)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${CLASS_LABELS[cls]}, ${money(total)}`}>
                <Image
                  source={CLASS_PHOTOS[cls]}
                  style={classStyles.optionPhoto}
                  resizeMode="cover"
                  accessibilityIgnoresInvertColors
                />
                <View style={classStyles.optionRow}>
                  <Text style={[classStyles.optionName, isSelected && classStyles.optionNameSelected]}>
                    {CLASS_LABELS[cls]}
                  </Text>
                  <Text style={[classStyles.optionTotal, isSelected && classStyles.optionTotalSelected]}>
                    {money(total)}
                  </Text>
                </View>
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
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
    backgroundColor: colors.white,
  },
  optionSelected: {
    backgroundColor: colors.black,
    borderColor: colors.gold,
    borderWidth: 2,
  },
  optionPhoto: {
    width: '100%',
    height: 150,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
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
    color: colors.gold,
  },
});
