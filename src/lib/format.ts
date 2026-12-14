/**
 * Display helpers, copied from the website's static/js/customer.js so
 * the app shows the same words, labels, and single-total formatting.
 * Nothing here computes a fare — totals always come from the API.
 */

import { Booking, VehicleClass } from '../api/types';

/** Customer-facing class names. Internal keys stay "sedan"/"suv"/"first". */
export const CLASS_LABELS: Record<VehicleClass, string> = {
  sedan: 'Business Class',
  suv: 'Business SUV',
  first: 'First Class',
};

export function money(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '';
  return `$${Number(value).toFixed(2)}`;
}

export function classLabelFor(booking: Booking | null | undefined): string {
  if (!booking || booking.ride_type !== 'one_way') return '';
  return (
    booking.vehicle_class_label ||
    (booking.vehicle_class ? CLASS_LABELS[booking.vehicle_class] : '') ||
    ''
  );
}

export function rideLabel(booking: Booking | null | undefined): string {
  if (!booking) return '';
  if (booking.ride_type === 'hourly') {
    return `By the hour${booking.hours ? ` · ${booking.hours} hour(s)` : ''} · Pickup: ${booking.pickup || ''}`;
  }
  return `${booking.pickup || ''}  →  ${booking.dropoff || ''}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Any date the API may send -> "MM/DD/YYYY" for display (owner rule:
 * US dates everywhere). Handles "YYYY-MM-DD", ISO datetimes, and an
 * already-US "M/D/YYYY" (re-padded). Values sent to the server stay
 * YYYY-MM-DD; only what the customer sees changes.
 */
export function displayDate(value: string | null | undefined): string {
  if (!value) return '';
  const text = value.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (iso) return `${pad2(Number(iso[2]))}/${pad2(Number(iso[3]))}/${iso[1]}`;
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (us) return `${pad2(Number(us[1]))}/${pad2(Number(us[2]))}/${us[3]}`;
  return text;
}

export function whenLabel(booking: Booking | null | undefined): string {
  if (!booking) return '';
  const parts: string[] = [];
  if (booking.date) parts.push(displayDate(booking.date));
  if (booking.time) parts.push(displayTime(booking.time));
  // Round trip: show the return leg too, same US format, when the
  // server sends it.
  if (booking.return_date || booking.return_time) {
    const ret: string[] = [];
    if (booking.return_date) ret.push(displayDate(booking.return_date));
    if (booking.return_time) ret.push(displayTime(booking.return_time));
    if (ret.length) parts.push(`Return ${ret.join(' · ')}`);
  }
  return parts.join(' · ');
}

/** "19:00" (API 24-hour) -> "7:00 PM" for display (owner rule: AM/PM
 *  everywhere). Also handles "7:00", "19:00:00", ISO datetimes, and a
 *  value already carrying AM/PM. Values sent to the server stay HH:MM
 *  24-hour; only what the customer sees changes. */
export function displayTime(value: string | null | undefined): string {
  if (!value) return '';
  const text = value.trim();
  const match = /(?:^|[T ])(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/.exec(text);
  if (!match) return text;
  let hours = Number(match[1]);
  const suffix = match[3]?.toUpperCase();
  if (suffix === 'PM' && hours < 12) hours += 12;
  if (suffix === 'AM' && hours === 12) hours = 0;
  if (hours > 23) return text;
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${match[2]} ${period}`;
}

export function summaryText(booking: Booking | null | undefined): string {
  let text = rideLabel(booking);
  const cls = classLabelFor(booking);
  if (cls) text += ` · ${cls}`;
  const when = whenLabel(booking);
  if (when) text += ` · ${when}`;
  return text;
}

const STATUS_LABELS: Record<string, string> = {
  awaiting_payment: 'Payment needed to confirm your ride',
  offered: 'Finding your chauffeur…',
  accepted: 'Chauffeur confirmed',
  en_route: 'Your chauffeur is on the way',
  arrived: 'Your chauffeur has arrived',
  started: 'Your ride is under way',
  on_trip: 'Your ride is under way',
  in_progress: 'Your ride is under way',
  completed: 'Ride completed — thank you',
  cancelled: 'This booking was cancelled',
  canceled: 'This booking was cancelled',
  no_show: 'Marked as a no-show',
};

export function statusLabel(status: string | null | undefined): string {
  if (!status) return '';
  return STATUS_LABELS[status] ?? status;
}

/** Split a suggestion's display name into a main line + detail line. */
export function splitDisplayName(displayName: string): { main: string; detail: string } {
  const parts = String(displayName).split(',');
  const main = (parts.shift() ?? '').trim();
  const detail = parts.join(',').trim();
  return { main: main || displayName, detail };
}

/** "2024 · Cadillac Escalade · Black" — the web's driver car line. */
export function driverCarLine(driver: Booking['driver']): string {
  if (!driver) return '';
  const bits: string[] = [];
  if (driver.car_year) bits.push(String(driver.car_year));
  if (driver.car_model) bits.push(driver.car_model);
  if (driver.car_colour) bits.push(driver.car_colour);
  return bits.join(' · ');
}

/** Flight line shown under the ride summary, as on the website. */
export function flightLine(booking: Booking | null | undefined): string {
  if (!booking || !booking.flight_number) return '';
  let text = `Flight: ${booking.flight_number}`;
  if (booking.airline_name) text += ` · ${booking.airline_name}`;
  if (booking.terminal) text += ` · ${booking.terminal}`;
  return text;
}
