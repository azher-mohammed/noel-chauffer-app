/**
 * Airport detection for the flight-number step — a direct port of the
 * website's static/js/flight.js (same airport codes, same rules).
 * Primary signal: the chosen place suggestion's airport flag. Fallback:
 * the address text — airport/terminal words or a major US airport code.
 * The fallback is deliberately generous: the flight step is skippable
 * and never blocks a booking. Codes that are also ordinary words (SAN,
 * OAK, SEA, LAS) are excluded so street addresses are not mistaken for
 * airports.
 */

import { PlaceSuggestion } from '../api/types';

const AIRPORT_CODES = [
  'ATL', 'LAX', 'ORD', 'DFW', 'DEN', 'JFK', 'SFO', 'MCO',
  'MIA', 'EWR', 'CLT', 'PHX', 'IAH', 'BOS', 'MSP', 'DTW', 'PHL', 'LGA',
  'BWI', 'SLC', 'DCA', 'IAD', 'TPA', 'BNA', 'AUS', 'MDW', 'DAL',
  'HOU', 'STL', 'RDU', 'PDX', 'MCI', 'SMF', 'SJC', 'FLL', 'MSY',
  'CLE', 'PIT', 'CMH', 'IND', 'BDL', 'PVD', 'JAX', 'SAT', 'ABQ', 'HNL',
];

export function isAirportSuggestion(place: PlaceSuggestion | null | undefined): boolean {
  return !!place && place.airport === true;
}

export function isAirportText(text: string | undefined | null): boolean {
  if (!text) return false;
  const upper = String(text).toUpperCase();
  if (/\bAIRPORT\b/.test(upper) || /\bTERMINAL\b/.test(upper)) return true;
  for (const code of AIRPORT_CODES) {
    if (new RegExp(`\\b${code}\\b`).test(upper)) return true;
  }
  return false;
}

export function isAirportSide(
  place: PlaceSuggestion | null | undefined,
  text: string | undefined | null,
): boolean {
  return isAirportSuggestion(place) || isAirportText(text);
}

export interface AirportSides {
  pickup: boolean;
  dropoff: boolean;
  any: boolean;
}

export function airportSides(
  pickupPlace: PlaceSuggestion | null | undefined,
  dropoffPlace: PlaceSuggestion | null | undefined,
  pickupText: string,
  dropoffText: string,
): AirportSides {
  const pickup = isAirportSide(pickupPlace, pickupText);
  const dropoff = isAirportSide(dropoffPlace, dropoffText);
  return { pickup, dropoff, any: pickup || dropoff };
}
