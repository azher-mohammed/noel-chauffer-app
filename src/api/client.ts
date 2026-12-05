/**
 * Typed client for the Noel Chauffer backend. Every function below maps
 * 1:1 to a call the web customer client (static/js/customer.js) already
 * makes against the live server (app.py). No other endpoints are used:
 * no driver endpoints, no owner endpoints, nothing invented.
 *
 * Payment is TEST MODE, exactly like the website: POST
 * /api/bookings/:id/pay sends the card fields to the backend, which
 * records a test payment and stores only the last 4 digits. No Stripe
 * API call is ever made and no Stripe SDK or key is used anywhere in
 * this app — the backend has no Stripe integration today. When the
 * owner connects a live Stripe account, the backend's /pay contract
 * will change and this client must be updated to match it.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { API_BASE_URL } from '../config/appConfig';
import {
  ApiError,
  Booking,
  CancelResult,
  ChatMessageItem,
  CreateBookingPayload,
  HistoryItem,
  PaymentResult,
  PayPayload,
  PlaceSuggestion,
  SignInPayload,
  SignInResult,
  VehicleClass,
} from './types';

/**
 * The backend's customer session is a Flask session COOKIE, set by
 * POST /api/customers/signin (permanent, ~365 days) and required by
 * the compulsory sign-in gate on /pay. React Native's fetch gives us
 * no cookie jar to rely on, so this client captures the `session`
 * cookie from responses and replays it as a `Cookie` header on every
 * later call. The cookie is a signed value the server validates; it
 * carries no secret beyond the session itself and is stored only on
 * this device. If the native stack also sends the cookie, the value
 * is identical, so a duplicate is harmless.
 */
const SESSION_COOKIE_KEY = '@noelchauffer:sessionCookie';
let cachedSessionCookie: string | null | undefined;

async function getSessionCookie(): Promise<string | null> {
  if (cachedSessionCookie !== undefined) return cachedSessionCookie;
  try {
    cachedSessionCookie = (await AsyncStorage.getItem(SESSION_COOKIE_KEY)) || null;
  } catch {
    cachedSessionCookie = null;
  }
  return cachedSessionCookie;
}

async function saveSessionCookie(value: string | null): Promise<void> {
  cachedSessionCookie = value;
  try {
    if (value) await AsyncStorage.setItem(SESSION_COOKIE_KEY, value);
    else await AsyncStorage.removeItem(SESSION_COOKIE_KEY);
  } catch {
    // A storage failure must never block the booking flow; the
    // native cookie store may still carry the session.
  }
}

/** Pull the `session=...` pair out of a Set-Cookie header value. */
export function sessionCookieFromSetCookie(header: string | null): string | null {
  if (!header) return null;
  const match = /(?:^|,)\s*session=([^;]+)/.exec(header);
  return match ? `session=${match[1]}` : null;
}

async function captureSessionCookie(response: Response): Promise<void> {
  const setCookie = response.headers?.get('set-cookie') ?? null;
  const cookie = sessionCookieFromSetCookie(setCookie);
  if (cookie) await saveSessionCookie(cookie);
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return {};
  }
}

function errorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (typeof record.error === 'string' && record.error) return record.error;
    if (typeof record.message === 'string' && record.message) return record.message;
  }
  return fallback;
}

async function request<T>(
  path: string,
  init: RequestInit | undefined,
  fallbackError: string,
): Promise<T> {
  const cookie = await getSessionCookie();
  const headers: Record<string, string> = {
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
    ...(cookie ? { Cookie: cookie } : {}),
  };
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      'Could not reach the booking service. Please check your connection and try again.',
      0,
    );
  }
  await captureSessionCookie(response);
  const body = await parseJson(response);
  if (!response.ok) {
    throw new ApiError(errorMessage(body, fallbackError), response.status);
  }
  return body as T;
}

function postJson(payload: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  };
}

/** GET /api/places/search — USA-only suggestions below the field. */
export async function searchPlaces(
  query: string,
  limit = 5,
  signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
  const url = `${API_BASE_URL}/api/places/search?q=${encodeURIComponent(query)}&limit=${limit}`;
  try {
    const response = await fetch(url, signal ? { signal } : undefined);
    const body = (await parseJson(response)) as { results?: PlaceSuggestion[] };
    return Array.isArray(body.results) ? body.results : [];
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    return [];
  }
}

/** POST /api/bookings — creates an unpaid booking (status awaiting_payment). */
export async function createBooking(payload: CreateBookingPayload): Promise<Booking> {
  const body = await request<{ booking: Booking }>(
    '/api/bookings',
    postJson(payload),
    'Something went wrong. Please try again.',
  );
  if (!body.booking || !body.booking.id) {
    throw new ApiError('Something went wrong. Please try again.', 0);
  }
  return body.booking;
}

/** POST /api/bookings/:id/vehicle-class — class pick before payment. */
export async function selectVehicleClass(
  bookingId: number,
  vehicleClass: VehicleClass,
): Promise<Booking> {
  const body = await request<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(bookingId)}/vehicle-class`,
    postJson({ vehicle_class: vehicleClass }),
    'That class could not be selected. Please try again.',
  );
  if (!body.booking) {
    throw new ApiError('That class could not be selected. Please try again.', 0);
  }
  return body.booking;
}

/** GET /api/bookings/:id — status, driver, tracking, invoice. */
export async function getBooking(bookingId: number): Promise<Booking> {
  const body = await request<{ booking: Booking }>(
    `/api/bookings/${encodeURIComponent(bookingId)}`,
    undefined,
    'Could not reach the booking service. Please try again.',
  );
  if (!body.booking) {
    throw new ApiError('Booking not found.', 404);
  }
  return body.booking;
}

/**
 * POST /api/customers/signin — email + compulsory phone, no codes.
 * The server sets the permanent session cookie this client captures
 * (see above); payment's sign-in gate needs that session to carry
 * the SAME email as the booking being paid for.
 */
export async function signInCustomer(payload: SignInPayload): Promise<SignInResult> {
  const body = await request<SignInResult>(
    '/api/customers/signin',
    postJson(payload),
    'Could not sign in. Please try again.',
  );
  if (!body.signed_in) {
    throw new ApiError('Could not sign in. Please try again.', 0);
  }
  return body;
}

/**
 * GET /api/customers/me — who the stored session is signed in as.
 * Never errors: an unsigned session just reports signed_in false.
 */
export async function getCustomerMe(): Promise<SignInResult> {
  return request<SignInResult>(
    '/api/customers/me',
    undefined,
    'Could not check sign-in. Please try again.',
  );
}

/** POST /api/customers/signout — clears the server session and the stored cookie. */
export async function signOutCustomer(): Promise<void> {
  try {
    await request('/api/customers/signout', postJson({}), 'Could not sign out.');
  } finally {
    await saveSessionCookie(null);
  }
}

/**
 * POST /api/bookings/:id/pay — card payment BEFORE dispatch.
 * Test mode only (see the header comment): no real charge is made.
 */
export async function payBooking(
  bookingId: number,
  payload: PayPayload,
): Promise<{ payment: PaymentResult; booking: { status: string } }> {
  return request(
    `/api/bookings/${encodeURIComponent(bookingId)}/pay`,
    postJson(payload),
    'Payment could not be completed. Please try again.',
  );
}

/** POST /api/bookings/:id/cancel — phone must match the booking. */
export async function cancelBooking(bookingId: number, phone: string): Promise<CancelResult> {
  return request(
    `/api/bookings/${encodeURIComponent(bookingId)}/cancel`,
    postJson({ phone }),
    'Cancellation could not be completed.',
  );
}

/** GET /api/bookings?phone= — ride history, newest first. */
export async function getHistory(phone: string): Promise<HistoryItem[]> {
  const body = await request<HistoryItem[] | { bookings?: HistoryItem[]; rides?: HistoryItem[] }>(
    `/api/bookings?phone=${encodeURIComponent(phone)}`,
    undefined,
    'Could not look up rides for that number.',
  );
  if (Array.isArray(body)) return body;
  return body.bookings ?? body.rides ?? [];
}

/** GET /api/bookings/:id/messages?phone= — chauffeur chat. */
export async function listMessages(bookingId: number, phone: string): Promise<ChatMessageItem[]> {
  const body = await request<{ messages?: ChatMessageItem[] }>(
    `/api/bookings/${encodeURIComponent(bookingId)}/messages?phone=${encodeURIComponent(phone)}`,
    undefined,
    'Could not load messages.',
  );
  return body.messages ?? [];
}

/** POST /api/bookings/:id/messages — send a chat message (max 500 chars). */
export async function sendMessage(
  bookingId: number,
  phone: string,
  text: string,
): Promise<ChatMessageItem> {
  const body = await request<{ message: ChatMessageItem }>(
    `/api/bookings/${encodeURIComponent(bookingId)}/messages`,
    postJson({ phone, text }),
    'Message could not be sent.',
  );
  return body.message;
}

/** Absolute URL for a driver photo (the API returns a relative path). */
export function driverPhotoUrl(bookingId: number, photoPath?: string | null): string {
  if (photoPath) return `${API_BASE_URL}${photoPath}`;
  return `${API_BASE_URL}/api/bookings/${encodeURIComponent(bookingId)}/driver-photo`;
}
