/**
 * Shared visual language, taken from the website's static/css/customer.css
 * so the app looks like the same business: black/white/champagne-gold: gold primary buttons, gold
 * accents, paper cards, and the same wording for errors and notes.
 */

import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';

export const colors = {
  black: '#0b0b0c',
  ink: '#161617',
  gold: '#c9a227',
  goldSoft: '#e8d9a0',
  white: '#ffffff',
  paper: '#f7f5f0',
  formGrey: '#45454a',
  grey: '#6b6b6b',
  line: '#e6e2d8',
  fieldBorder: '#cfccc2',
  ok: '#1e7a4c',
  bad: '#a83232',
  testBannerBg: '#fff4d6',
  testBannerText: '#6b5510',
};

export const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.white,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  topStrip: {
    backgroundColor: colors.black,
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  topStripText: {
    color: colors.goldSoft,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 6,
  },
  heroSub: {
    fontSize: 15,
    color: colors.grey,
    lineHeight: 21,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 6,
  },
  sub: {
    fontSize: 14,
    color: colors.grey,
    lineHeight: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 24,
    marginBottom: 8,
  },
  field: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderRadius: 3,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.white,
  },
  hint: {
    fontSize: 13,
    color: colors.grey,
    marginTop: 6,
    lineHeight: 18,
  },
  // Dark booking card (website .booking-card): labels in full white,
  // inputs transparent with only a bottom border, white text.
  darkLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.white,
    marginBottom: 2,
    letterSpacing: 0.6,
  },
  darkInput: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.65)',
    paddingHorizontal: 2,
    paddingVertical: 8,
    fontSize: 16,
    color: colors.white,
    backgroundColor: 'transparent',
  },
  darkHint: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 6,
    lineHeight: 18,
  },
  errorText: {
    color: colors.bad,
    fontSize: 14,
    marginTop: 10,
    lineHeight: 19,
  },
  noteText: {
    color: colors.grey,
    fontSize: 13,
    marginTop: 10,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  half: {
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: 20,
  },
});

const buttonStyles = StyleSheet.create({
  primary: {
    width: '100%',
    // Fixed height so paired buttons (e.g. Apple Pay / Pay by card on
    // the payment screen) are exactly the same shape and size,
    // whatever their label or loading spinner (owner 2026-12-15).
    height: 52,
    backgroundColor: colors.black,
    borderRadius: 3,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryDisabled: {
    opacity: 0.6,
  },
  primaryText: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  gold: {
    backgroundColor: colors.gold,
  },
  pill: {
    borderRadius: 999,
  },
  goldText: {
    color: colors.black,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    borderRadius: 3,
    paddingVertical: 11,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  ghostText: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '500',
  },
  danger: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#d8a7a7',
    borderRadius: 3,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  dangerText: {
    color: colors.bad,
    fontSize: 15,
    fontWeight: '500',
  },
  textButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  textButtonText: {
    color: colors.grey,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});

interface ButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** 'pill' renders the website's gold pill "View options" button. */
  variant?: 'default' | 'pill';
}

export function PrimaryButton({ title, onPress, disabled, loading, variant }: ButtonProps) {
  return (
    <TouchableOpacity
      style={[
        buttonStyles.primary,
        buttonStyles.gold,
        variant === 'pill' && buttonStyles.pill,
        (disabled || loading) && buttonStyles.primaryDisabled,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button">
      {loading ? (
        <ActivityIndicator color={colors.white} />
      ) : (
        <Text style={buttonStyles.primaryText}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function GoldButton({ title, onPress, disabled, loading }: ButtonProps) {
  return (
    <TouchableOpacity
      style={[buttonStyles.primary, buttonStyles.gold, (disabled || loading) && buttonStyles.primaryDisabled]}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button">
      {loading ? (
        <ActivityIndicator color={colors.black} />
      ) : (
        <Text style={[buttonStyles.primaryText, buttonStyles.goldText]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

export function GhostButton({ title, onPress, disabled }: ButtonProps) {
  return (
    <TouchableOpacity
      style={[buttonStyles.ghost, disabled && buttonStyles.primaryDisabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button">
      <Text style={buttonStyles.ghostText}>{title}</Text>
    </TouchableOpacity>
  );
}

export function DangerButton({ title, onPress, disabled }: ButtonProps) {
  return (
    <TouchableOpacity
      style={[buttonStyles.danger, disabled && buttonStyles.primaryDisabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button">
      <Text style={buttonStyles.dangerText}>{title}</Text>
    </TouchableOpacity>
  );
}

export function TextButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={buttonStyles.textButton} onPress={onPress} accessibilityRole="button">
      <Text style={buttonStyles.textButtonText}>{title}</Text>
    </TouchableOpacity>
  );
}

interface FieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  hint?: string;
  /** Dark booking-card styling (website .booking-card fields). */
  dark?: boolean;
}

export function Field({ label, hint, dark, ...inputProps }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={dark ? styles.darkLabel : styles.fieldLabel}>{label}</Text>
      <TextInput
        style={dark ? styles.darkInput : styles.input}
        placeholderTextColor={dark ? '#c6c6c6' : '#9a9a9a'}
        {...inputProps}
      />
      {hint ? <Text style={dark ? styles.darkHint : styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function ErrorText({ message, dark }: { message: string; dark?: boolean }) {
  if (!message) return null;
  return (
    <Text style={[styles.errorText, dark && { color: colors.white }]} role="alert">
      {message}
    </Text>
  );
}

export function LoadingRow({ label }: { label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}>
      <ActivityIndicator color={colors.black} />
      <Text style={{ color: colors.grey, fontSize: 14 }}>{label}</Text>
    </View>
  );
}

const pillStyles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: '#fffdf4',
    borderRadius: 999,
    paddingVertical: 2,
    paddingHorizontal: 10,
  },
  pillText: {
    fontSize: 12.5,
    color: colors.testBannerText,
    textTransform: 'capitalize',
  },
});

export function StatusPill({ label }: { label: string }) {
  return (
    <View style={pillStyles.pill}>
      <Text style={pillStyles.pillText}>{label}</Text>
    </View>
  );
}
