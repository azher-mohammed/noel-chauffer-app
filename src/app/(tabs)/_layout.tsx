/**
 * Bottom tabs for the customer app: Book, My Rides, Info.
 * Text labels only — no icon dependency.
 */

import { Tabs } from 'expo-router';
import React from 'react';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: '#0b0b0c' },
        headerTintColor: '#ffffff',
        headerTitleStyle: { fontWeight: '600' },
        tabBarActiveTintColor: '#0b0b0c',
        tabBarInactiveTintColor: '#6b6b6b',
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
      }}>
      <Tabs.Screen
        name="book"
        options={{ title: 'Noel Chauffer', tabBarLabel: 'Book', headerShown: false }}
      />
      <Tabs.Screen name="rides" options={{ title: 'My rides', tabBarLabel: 'My Rides' }} />
      <Tabs.Screen name="info" options={{ title: 'About Noel Chauffer', tabBarLabel: 'Info' }} />
    </Tabs>
  );
}
