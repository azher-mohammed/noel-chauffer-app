/**
 * Address field with USA-wide autocomplete suggestions below the field —
 * the same behaviour as the website's booking form (customer.js
 * attachPlaces): suggestions come from GET /api/places/search, typing
 * at least 3 characters triggers a debounced (350ms) lookup, picking a
 * suggestion fills the field and stores its coordinates, and editing
 * the text clears the stored pick. Deliberately NO map and NO pin-drop
 * inside the booking form.
 */

import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { searchPlaces } from '../api/client';
import { PlaceSuggestion } from '../api/types';
import { splitDisplayName } from '../lib/format';
import { colors, styles } from './ui';

interface PlaceFieldProps {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  onPick: (place: PlaceSuggestion) => void;
  onClearStored: () => void;
  testID?: string;
  /** Dark booking-card styling (website .booking-card fields). */
  dark?: boolean;
}

export function PlaceField({
  label,
  value,
  placeholder,
  onChangeText,
  onPick,
  onClearStored,
  testID,
  dark,
}: PlaceFieldProps) {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controller = useRef<AbortController | null>(null);
  const seq = useRef(0);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (controller.current) controller.current.abort();
    },
    [],
  );

  function closeList() {
    setOpen(false);
    setSuggestions([]);
  }

  function handleChange(text: string) {
    onChangeText(text);
    onClearStored();
    if (timer.current) clearTimeout(timer.current);
    const query = text.trim();
    if (query.length < 3) {
      closeList();
      return;
    }
    timer.current = setTimeout(() => {
      void lookup(query);
    }, 350);
  }

  async function lookup(query: string) {
    const mySeq = (seq.current += 1);
    if (controller.current) controller.current.abort();
    const next = new AbortController();
    controller.current = next;
    try {
      const results = await searchPlaces(query, 10, next.signal);
      if (mySeq !== seq.current) return;
      if (results.length === 0) {
        closeList();
        return;
      }
      setSuggestions(results);
      setOpen(true);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      if (mySeq === seq.current) closeList();
    }
  }

  async function choose(item: PlaceSuggestion) {
    onPick(item);
    // Tapping an airport (e.g. JFK) shows its terminals to pick from.
    const code = /\b(JFK|LGA|EWR)\b/.exec(item.display_name)?.[1]
      ?? (/Kennedy/.test(item.display_name) ? 'JFK'
        : /LaGuardia/.test(item.display_name) ? 'LGA'
        : /Newark/.test(item.display_name) ? 'EWR' : null);
    if (item.airport && code) {
      try {
        const results = await searchPlaces(`${code} Terminal`, 10);
        const terminals = results.filter((r) => /terminal/i.test(r.display_name));
        if (terminals.length > 0) {
          setSuggestions(terminals);
          setOpen(true);
          return;
        }
      } catch { /* keep the airport pick */ }
    }
    closeList();
  }

  return (
    <View style={styles.field}>
      <Text style={dark ? styles.darkLabel : styles.fieldLabel}>{label}</Text>
      <TextInput
        testID={testID}
        style={dark ? styles.darkInput : styles.input}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={dark ? '#c6c6c6' : '#9a9a9a'}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        onChangeText={handleChange}
        onBlur={() => {
          // Delay closing so a tap on a suggestion lands first.
          setTimeout(() => setOpen(false), 150);
        }}
      />
      {open && suggestions.length > 0 ? (
        <View style={listStyles.list}>
          {suggestions.map((item) => {
            const { main, detail } = splitDisplayName(item.display_name);
            return (
              <TouchableOpacity
                key={`${item.display_name}|${item.lat}|${item.lon}`}
                style={listStyles.row}
                onPress={() => void choose(item)}
                accessibilityRole="button">
                <Text style={listStyles.main}>{main}</Text>
                {detail ? <Text style={listStyles.detail}>{detail}</Text> : null}
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const listStyles = StyleSheet.create({
  list: {
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderTopWidth: 0,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.white,
  },
  row: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  main: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  detail: {
    fontSize: 13,
    color: colors.ink,
    marginTop: 2,
  },
});
