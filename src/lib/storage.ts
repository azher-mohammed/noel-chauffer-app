/**
 * Small on-device storage: the customer's own contact details, so the
 * booking form and ride history can pre-fill the name, phone, and
 * email they used last time. Nothing else is stored locally, and
 * nothing stored here is sent anywhere except as part of the normal
 * booking API calls the website makes.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const CONTACT_KEY = '@noelchauffer:contact';

export interface SavedContact {
  name: string;
  phone: string;
  email: string;
}

export async function loadContact(): Promise<SavedContact | null> {
  try {
    const raw = await AsyncStorage.getItem(CONTACT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedContact>;
    if (typeof parsed !== 'object' || parsed === null) return null;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      email: typeof parsed.email === 'string' ? parsed.email : '',
    };
  } catch {
    return null;
  }
}

export async function saveContact(contact: SavedContact): Promise<void> {
  try {
    await AsyncStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
  } catch {
    // Prefill is a convenience; a storage failure must never block booking.
  }
}

const SIGNED_IN_EMAIL_KEY = '@noelchauffer:signedInEmail';

/**
 * The email the customer last signed in with. Only a hint for
 * pre-filling the sign-in form — the server session (GET
 * /api/customers/me) is the truth about whether the gate is met.
 */
export async function loadSignedInEmail(): Promise<string | null> {
  try {
    const raw = await AsyncStorage.getItem(SIGNED_IN_EMAIL_KEY);
    return raw || null;
  } catch {
    return null;
  }
}

export async function saveSignedInEmail(email: string): Promise<void> {
  try {
    await AsyncStorage.setItem(SIGNED_IN_EMAIL_KEY, email);
  } catch {
    // Prefill is a convenience; a storage failure must never block payment.
  }
}

export async function clearSignedInEmail(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SIGNED_IN_EMAIL_KEY);
  } catch {
    // Best-effort only.
  }
}
