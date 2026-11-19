/**
 * Fallback screen for unknown routes.
 */

import { Link } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';

import { styles } from '../components/ui';

export default function NotFound() {
  return (
    <View style={[styles.screen, { padding: 24, justifyContent: 'center' }]}>
      <Text style={styles.cardTitle}>This page could not be found.</Text>
      <Link href="/(tabs)/book" style={{ color: '#0b0b0c', fontSize: 16, marginTop: 12 }}>
        Go back to booking
      </Link>
    </View>
  );
}
