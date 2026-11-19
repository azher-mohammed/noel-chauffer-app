/**
 * Root layout: wraps the app in the booking-flow provider, enforces the
 * in-app update gate, and defines the stack navigator.
 *
 * Update gate: the running version (from the app's own config) is
 * compared with MIN_SUPPORTED_VERSION from src/config/appConfig.ts.
 * When the running version cannot be read (e.g. inside a dev client),
 * the gate treats the app as current and never blocks.
 */

import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';

import { UpdateScreen } from '../components/UpdateScreen';
import { MIN_SUPPORTED_VERSION } from '../config/appConfig';
import { BookingFlowProvider } from '../flow/BookingFlowContext';
import { compareVersions } from '../lib/version';

export default function RootLayout() {
  const runningVersion = Constants.expoConfig?.version;
  const outdated =
    typeof runningVersion === 'string' &&
    runningVersion.length > 0 &&
    compareVersions(runningVersion, MIN_SUPPORTED_VERSION) < 0;

  if (outdated) {
    return (
      <>
        <StatusBar style="dark" />
        <UpdateScreen currentVersion={runningVersion} minimumVersion={MIN_SUPPORTED_VERSION} />
      </>
    );
  }

  return (
    <BookingFlowProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#0b0b0c' },
          headerTintColor: '#ffffff',
          headerTitleStyle: { fontWeight: '600' },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="flight-step" options={{ title: 'Flight number' }} />
        <Stack.Screen name="choose-experience" options={{ title: 'Choose your experience' }} />
        <Stack.Screen name="ride/[id]" options={{ title: 'Your ride' }} />
        <Stack.Screen name="+not-found" options={{ title: 'Not found' }} />
      </Stack>
    </BookingFlowProvider>
  );
}
