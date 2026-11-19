/**
 * Update gate screen. Shown when the running app version is older than
 * the minimum-supported version in src/config/appConfig.ts. The store
 * buttons open the real store listing ONLY when a real store URL is
 * configured; while the URLs are placeholders they show a message
 * instead of opening a fake link.
 */

import * as Linking from 'expo-linking';
import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';

import {
  isPlaceholderStoreUrl,
  STORE_URL_ANDROID,
  STORE_URL_IOS,
} from '../config/appConfig';
import { colors, GoldButton, styles } from './ui';

interface UpdateScreenProps {
  currentVersion: string;
  minimumVersion: string;
}

export function UpdateScreen({ currentVersion, minimumVersion }: UpdateScreenProps) {
  const [notice, setNotice] = useState('');

  async function openStore(url: string) {
    if (isPlaceholderStoreUrl(url)) {
      setNotice(
        'The new version is not in the store yet. Please check back soon — you will not be charged or sent anywhere.',
      );
      return;
    }
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert('Could not open the store', 'Please open the store app and search for Noel Chauffer.');
      return;
    }
    await Linking.openURL(url);
  }

  const storeUrl = Platform.OS === 'ios' ? STORE_URL_IOS : STORE_URL_ANDROID;

  return (
    <View style={[styles.screen, updateStyles.container]}>
      <Text style={styles.heroTitle}>Please update the app</Text>
      <Text style={styles.heroSub}>
        This version of Noel Chauffer ({currentVersion}) is no longer supported. Please update to
        version {minimumVersion} or newer to keep booking your rides.
      </Text>
      <View style={{ height: 20 }} />
      <GoldButton
        title={Platform.OS === 'ios' ? 'Update in the App Store' : 'Update on Google Play'}
        onPress={() => void openStore(storeUrl)}
      />
      {notice ? <Text style={styles.noteText}>{notice}</Text> : null}
      <Text style={[styles.hint, { marginTop: 20 }]}>
        Your bookings and ride history are kept on your account, so updating will not lose them.
      </Text>
    </View>
  );
}

const updateStyles = StyleSheet.create({
  container: {
    padding: 24,
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
});
