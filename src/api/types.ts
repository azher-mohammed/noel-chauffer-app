/**
 * API shapes for the Noel Chauffer backend, transcribed from the live
 * server code (app.py: _booking_create_view, get_booking, and the
 * chat/history handlers) and the web customer client
 * (static/js/customer.js). The app never computes a fare: every total
 * comes from the API. Driver pay, miles, and rates never appear in
 * these shapes — the customer app must never show them.
 */

export type VehicleClass = 'sedan' | 'suv' | 'first';

export type RideType = 'one_way' | 'round_trip' | 'hourly';

/** One address suggestion from GET /api/places/search. */
export interface PlaceSuggestion {
  display_name: string;
  lat: number;
  lon: number;
  address: Record<string, string>;
  /** True only for the airport itself (aeroway/aerodrome). */
  airport: boolean;
}

/** Driver details, visible only once a driver has accepted. */
export interface DriverInfo {
  name: string;
  phone: string;
  car_model: string;
  car_year: number | null;
  car_colour: string;
  plate: string;
  /** Relative path, e.g. "/api/bookings/12/driver-photo". */
  photo_url: string;
}

export interface TrackingInfo {
  visible: boolean;
  lat: number | null;
  lng: number | null;
}

export interface InvoiceInfo {
  total: number;
  waiting_charge: number;
  extra_distance_charge: number;
}

/**
 * Booking shape. The create response and the single-booking response
 * share these fields; driver/tracking/invoice are only present on
 * GET /api/bookings/:id, and class_totals only on one-way rides.
 */
export interface Booking {
  id: number;
  status: string;
  total: number | null;
  pickup: string;
  dropoff: string;
  date: string;
  time: string;
  /** Round trip only, when the server sends them (YYYY-MM-DD + HH:MM). */
  return_date?: string | null;
  return_time?: string | null;
  ride_type: RideType;
  hours: number | null;
  vehicle_class: VehicleClass | null;
  vehicle_class_label: string | null;
  flight_number: string | null;
  airline_name: string | null;
  terminal: string | null;
  class_totals?: { sedan: number; suv: number; first?: number | null };
  referral_code?: string | null;
  driver?: DriverInfo | null;
  tracking?: TrackingInfo;
  invoice?: InvoiceInfo | null;
}

/** POST /api/bookings request body — mirrors the web form exactly. */
export interface CreateBookingPayload {
  customer_name: string;
  phone: string;
  email: string;
  pickup: string;
  dropoff?: string;
  date: string;
  time: string;
  ride_type: RideType;
  passengers?: number;
  referral_code?: string;
  hours?: number;
  /** Round trip only: return pickup date (YYYY-MM-DD) + time (HH:MM). */
  return_date?: string;
  return_time?: string;
  return_pickup?: string;
  return_dropoff?: string;
  return_pickup_lat?: number;
  return_pickup_lng?: number;
  return_dropoff_lat?: number;
  return_dropoff_lng?: number;
  pickup_lat?: number;
  pickup_lng?: number;
  dropoff_lat?: number;
  dropoff_lng?: number;
  flight_number?: string;
}

/** POST /api/bookings/:id/pay — Square nonce only, never raw card. */
export interface PayPayload {
  source_id: string;
  save_card?: boolean;
}

/**
 * POST /api/customers/signin request body — email + compulsory phone.
 * No codes: the customer types the email and phone and taps Continue;
 * that is the whole sign-in (owner decision 2026-11-22).
 */
export interface SignInPayload {
  email: string;
  phone: string;
}

/**
 * POST /api/customers/signin and GET /api/customers/me response —
 * who the session is signed in as. `signed_in` is false (with null
 * email/phone) when no session exists.
 */
export interface SignInResult {
  signed_in: boolean;
  email: string | null;
  phone: string | null;
}

export interface PaymentResult {
  id: number;
  amount: number;
  status: string;
  test: boolean;
  last4: string;
}

export interface CancelResult {
  refund: boolean;
  charge_kept: boolean;
}

export interface ChatMessageItem {
  id: number;
  sender: 'driver' | 'customer';
  text: string;
  created_at: string | null;
}

/** One row of GET /api/bookings?phone= (ride history). */
export interface HistoryItem {
  id: number;
  pickup: string;
  dropoff: string;
  date: string;
  time: string;
  return_date?: string | null;
  return_time?: string | null;
  status: string;
  total: number | null;
}

/** Error thrown for non-2xx API responses. Carries the server message. */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}
