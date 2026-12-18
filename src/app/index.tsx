/**
 * Root route: opening the app (or a bare deep link) lands on the
 * booking tab. Without this file Expo Router showed "+not-found"
 * at launch.
 */

import { Redirect } from 'expo-router';
import React from 'react';

export default function Index() {
  return <Redirect href="/(tabs)/book" />;
}
