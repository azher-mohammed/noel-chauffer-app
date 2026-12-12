/**
 * Live tracking map, shown ONLY when the backend says tracking is
 * visible (driver accepted and on the way / arrived / on trip) and
 * supplies coordinates — the same rule the website applies. When
 * coordinates are missing the fallback text matches the website's.
 *
 * PROVIDER_DEFAULT: Apple Maps on iOS (no key needed). On Android,
 * Google Maps needs an API key configured in app.json; none is
 * configured yet (see README), so Android shows the fallback text
 * until the owner supplies a key. Nothing about the tracking rule
 * changes: the map never appears before the driver sets off.
 */

import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';

import { colors } from './ui';

interface TrackingMapProps {
  lat: number | null;
  lng: number | null;
  visible: boolean;
  pickup: string;
  androidMapsReady?: boolean;
}

export function TrackingMap({ lat, lng, visible, pickup, androidMapsReady }: TrackingMapProps) {
  const mapRef = useRef<MapView>(null);

  // Smoothly follow the driver instead of re-centring the map on every
  // location update. A controlled `region` prop forces the native map
  // to re-render on every 3-second poll — the jank the owner reported.
  // With `initialRegion` only, the map stays mounted and
  // animateToRegion glides it to the new position; the marker moves
  // with the new coordinates on its own.
  useEffect(() => {
    if (!visible || lat === null || lng === null) return;
    mapRef.current?.animateToRegion(
      {
        latitude: lat,
        longitude: lng,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      1000,
    );
  }, [visible, lat, lng]);

  if (!visible || lat === null || lng === null) return null;

  const fallback = (
    <View style={mapStyles.fallback}>
      <Text style={mapStyles.fallbackText}>
        Live map is unavailable right now. Your chauffeur is on the way to {pickup}.
      </Text>
    </View>
  );

  // Without a Google Maps API key on Android, react-native-maps cannot
  // render tiles — show the same fallback text instead of a blank box.
  if (androidMapsReady === false) return fallback;

  return (
    <View style={mapStyles.container}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_DEFAULT}
        style={mapStyles.map}
        initialRegion={{
          latitude: lat,
          longitude: lng,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}>
        <Marker coordinate={{ latitude: lat, longitude: lng }} title="Your chauffeur" />
      </MapView>
    </View>
  );
}

const mapStyles = StyleSheet.create({
  container: {
    height: 280,
    borderRadius: 3,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    marginVertical: 12,
  },
  map: {
    flex: 1,
  },
  fallback: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.goldSoft,
    borderRadius: 3,
    padding: 14,
    marginVertical: 12,
  },
  fallbackText: {
    fontSize: 14,
    color: colors.ink,
    lineHeight: 20,
  },
});
