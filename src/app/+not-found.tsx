/**
 * Unknown routes never show a "not found" page (owner order
 * 2026-12-18) — go straight to the booking tab.
 */

import { Redirect } from 'expo-router';
import React from 'react';

export default function NotFound() {
  return <Redirect href="/(tabs)/book" />;
}
