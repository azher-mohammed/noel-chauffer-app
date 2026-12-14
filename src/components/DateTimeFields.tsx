/**
 * Date and time pickers for the booking form. The API takes date as
 * YYYY-MM-DD and time as HH:MM, and the website forbids past dates —
 * the same rules apply here. Values are stored as strings in API
 * format; the picker works off a Date built from the stored value
 * (or today / the next hour when nothing is picked yet).
 */

import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { displayDate, displayTime } from '../lib/format';
import { colors, styles } from './ui';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseTime(value: string): Date | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date;
}

interface PickerFieldProps {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  /** Dark booking-card styling (website .booking-card fields). */
  dark?: boolean;
}

export function DateField({ label, value, placeholder, onChange, dark }: PickerFieldProps) {
  const [show, setShow] = useState(false);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  function handleChange(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === 'android') setShow(false);
    if (event.type === 'dismissed' || !selected) return;
    onChange(formatDate(selected));
  }

  return (
    <View style={styles.field}>
      <Text style={dark ? styles.darkLabel : styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={dark ? styles.darkInput : styles.input}
        onPress={() => setShow(true)}
        accessibilityRole="button">
        <Text
          style={
            value
              ? dark
                ? pickerStyles.valueDark
                : pickerStyles.value
              : dark
                ? pickerStyles.placeholderDark
                : pickerStyles.placeholder
          }>
          {value ? displayDate(value) : placeholder}
        </Text>
      </TouchableOpacity>
      {show ? (
        <View style={pickerStyles.pickerBox}>
          <DateTimePicker
            value={parseDate(value) ?? new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            // US month/day/year wheel order on every device, whatever
            // the phone's own locale is (owner rule: MM/DD/YYYY).
            locale="en-US"
            minimumDate={today}
            onChange={handleChange}
          />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity style={pickerStyles.done} onPress={() => setShow(false)}>
              <Text style={pickerStyles.doneText}>Done</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function TimeField({ label, value, placeholder, onChange, dark }: PickerFieldProps) {
  const [show, setShow] = useState(false);

  function handleChange(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === 'android') setShow(false);
    if (event.type === 'dismissed' || !selected) return;
    onChange(formatTime(selected));
  }

  function defaultTime(): Date {
    const date = new Date();
    date.setMinutes(0, 0, 0);
    date.setHours(date.getHours() + 1);
    return date;
  }

  return (
    <View style={styles.field}>
      <Text style={dark ? styles.darkLabel : styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={dark ? styles.darkInput : styles.input}
        onPress={() => setShow(true)}
        accessibilityRole="button">
        <Text
          style={
            value
              ? dark
                ? pickerStyles.valueDark
                : pickerStyles.value
              : dark
                ? pickerStyles.placeholderDark
                : pickerStyles.placeholder
          }>
          {value ? displayTime(value) : placeholder}
        </Text>
      </TouchableOpacity>
      {show ? (
        <View style={pickerStyles.pickerBox}>
          <DateTimePicker
            value={parseTime(value) ?? defaultTime()}
            mode="time"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            // The wheel itself must show AM/PM too (Android defaults to
            // the device setting; iOS follows locale). The value sent to
            // the server stays HH:MM 24-hour — only the display changes.
            is24Hour={false}
            locale="en-US"
            onChange={handleChange}
          />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity style={pickerStyles.done} onPress={() => setShow(false)}>
              <Text style={pickerStyles.doneText}>Done</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const PASSENGER_OPTIONS = ['1', '2', '3', '4', '5', '6'];

function passengerLabel(value: string): string {
  return `${value} ${Number(value) === 1 ? 'passenger' : 'passengers'}`;
}

interface PassengersFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Dark booking-card styling (website .booking-card fields). */
  dark?: boolean;
}

/**
 * Passengers dropdown — same look as the Date/Time fields: a dark
 * input-like row showing the current value; tapping it opens the
 * 1–6 options in a white box below. No number circles/chips.
 */
export function PassengersField({ label, value, onChange, dark }: PassengersFieldProps) {
  const [show, setShow] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={dark ? styles.darkLabel : styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={dark ? styles.darkInput : styles.input}
        onPress={() => setShow(true)}
        accessibilityRole="button">
        <Text style={dark ? pickerStyles.valueDark : pickerStyles.value}>
          {passengerLabel(value)}
        </Text>
      </TouchableOpacity>
      {show ? (
        <View style={pickerStyles.pickerBox}>
          {PASSENGER_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option}
              style={pickerStyles.option}
              onPress={() => {
                onChange(option);
                setShow(false);
              }}
              accessibilityRole="button">
              <Text
                style={[
                  pickerStyles.optionText,
                  option === value && pickerStyles.optionTextSelected,
                ]}>
                {passengerLabel(option)}
              </Text>
            </TouchableOpacity>
          ))}
          {Platform.OS === 'ios' ? (
            <TouchableOpacity style={pickerStyles.done} onPress={() => setShow(false)}>
              <Text style={pickerStyles.doneText}>Done</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const pickerStyles = StyleSheet.create({
  // The iOS spinner wheels render black text on a transparent background,
  // so inside the dark booking card they were invisible (black on dark).
  // Give the opened picker a white box so the wheels are always readable.
  pickerBox: {
    backgroundColor: colors.white,
    borderRadius: 10,
    marginTop: 8,
    paddingHorizontal: 4,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  value: {
    fontSize: 16,
    color: colors.ink,
  },
  valueDark: {
    fontSize: 16,
    color: colors.white,
  },
  placeholder: {
    fontSize: 16,
    color: '#9a9a9a',
  },
  placeholderDark: {
    fontSize: 16,
    color: '#c6c6c6',
  },
  done: {
    alignSelf: 'flex-end',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  doneText: {
    color: colors.black,
    fontWeight: '600',
    fontSize: 15,
  },
  option: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  optionText: {
    fontSize: 16,
    color: colors.black,
  },
  optionTextSelected: {
    fontWeight: '700',
    color: colors.gold,
  },
});
