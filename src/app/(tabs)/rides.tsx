/**
 * My rides — ride history, looked up by the customer's phone number
 * (GET /api/bookings?phone=, the same lookup the website uses). The
 * phone field pre-fills from the last booking. Tapping a ride opens
 * its detail screen.
 */

import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { getHistory } from '../../api/client';
import { ApiError, HistoryItem } from '../../api/types';
import { colors, ErrorText, Field, LoadingRow, PrimaryButton, styles } from '../../components/ui';
import { displayDate, displayTime, money, statusLabel } from '../../lib/format';
import { loadContact } from '../../lib/storage';

export default function RidesScreen() {
  const [phone, setPhone] = useState('');
  const [rides, setRides] = useState<HistoryItem[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void loadContact().then((saved) => {
      if (saved?.phone) setPhone(saved.phone);
    });
  }, []);

  async function search() {
    const value = phone.trim();
    if (!value) {
      setError('Please enter your phone number.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const items = await getHistory(value);
      setRides(items);
      setSearched(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not look up rides for that number.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      <Text style={styles.cardTitle}>My rides</Text>
      <Text style={styles.sub}>
        Enter the phone number you booked with to see your rides.
      </Text>

      <Field
        label="Phone number"
        value={phone}
        onChangeText={setPhone}
        placeholder="Phone number"
        keyboardType="phone-pad"
        autoCapitalize="none"
      />
      <PrimaryButton title={loading ? 'Looking up…' : 'Look up my rides'} onPress={() => void search()} loading={loading} disabled={loading} />
      <ErrorText message={error} />

      {loading ? <LoadingRow label="Loading your rides…" /> : null}

      {searched && !loading ? (
        rides.length === 0 ? (
          <Text style={styles.noteText}>No rides found for that number.</Text>
        ) : (
          <View style={{ marginTop: 16 }}>
            {rides.map((ride) => (
              <TouchableOpacity
                key={ride.id}
                style={historyStyles.row}
                onPress={() =>
                  router.push({ pathname: '/ride/[id]', params: { id: String(ride.id), phone: phone.trim() } })
                }
                accessibilityRole="button">
                <Text style={historyStyles.route}>
                  {ride.pickup}
                  {ride.dropoff ? `  →  ${ride.dropoff}` : ''}
                </Text>
                <Text style={historyStyles.meta}>
                  {displayDate(ride.date)}
                  {ride.time ? ` · ${displayTime(ride.time)}` : ''}
                  {ride.return_date
                    ? ` · Return ${displayDate(ride.return_date)}${ride.return_time ? ` · ${displayTime(ride.return_time)}` : ''}`
                    : ''}
                </Text>
                <View style={historyStyles.footer}>
                  <Text style={historyStyles.status}>{statusLabel(ride.status)}</Text>
                  <Text style={historyStyles.total}>{money(ride.total)}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )
      ) : null}
    </ScrollView>
  );
}

const historyStyles = StyleSheet.create({
  row: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 3,
    backgroundColor: colors.paper,
    padding: 14,
    marginBottom: 12,
  },
  route: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
    lineHeight: 21,
  },
  meta: {
    fontSize: 13,
    color: colors.grey,
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  status: {
    fontSize: 13,
    color: colors.testBannerText,
    textTransform: 'capitalize',
  },
  total: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
  },
});
