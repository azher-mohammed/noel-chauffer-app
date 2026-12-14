/**
 * State shared across the booking flow's screens (form -> flight step
 * -> choose your experience). Route params carry only primitives
 * (booking id, phone); the pending booking payload and the flight-step
 * resolution live here so the form, the flight step, and the return
 * trip all agree — mirroring how the website keeps this state in page
 * memory (customer.js `state`).
 */

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { CreateBookingPayload } from '../api/types';
import { AirportSides } from '../lib/flight';

interface FlightResolution {
  /** pickup + drop-off text the resolution applies to; editing an address re-arms the step. */
  key: string;
  flightNumber: string | null;
}

interface ReturnPrefill {
  pickup: string;
  dropoff: string;
}

interface BookingFlowState {
  pendingPayload: CreateBookingPayload | null;
  pendingSides: AirportSides | null;
  flightResolution: FlightResolution | null;
  returnPrefill: ReturnPrefill | null;
  /** Last created booking's payload, kept so a stale/deleted booking id can be recreated on Continue. */
  lastPayload: CreateBookingPayload | null;
  setLastPayload: (payload: CreateBookingPayload) => void;
  setPending: (payload: CreateBookingPayload, sides: AirportSides) => void;
  setFlightResolution: (resolution: FlightResolution) => void;
  clearPending: () => void;
  setReturnPrefill: (prefill: ReturnPrefill) => void;
  clearReturnPrefill: () => void;
}

const BookingFlowContext = createContext<BookingFlowState | null>(null);

export function BookingFlowProvider({ children }: { children: React.ReactNode }) {
  const [pendingPayload, setPendingPayload] = useState<CreateBookingPayload | null>(null);
  const [pendingSides, setPendingSides] = useState<AirportSides | null>(null);
  const [flightResolution, setFlightResolutionState] = useState<FlightResolution | null>(null);
  const [returnPrefill, setReturnPrefillState] = useState<ReturnPrefill | null>(null);
  const [lastPayload, setLastPayloadState] = useState<CreateBookingPayload | null>(null);
  const setLastPayload = useCallback((payload: CreateBookingPayload) => { setLastPayloadState(payload); }, []);

  const setPending = useCallback((payload: CreateBookingPayload, sides: AirportSides) => {
    setPendingPayload(payload);
    setPendingSides(sides);
  }, []);

  const setFlightResolution = useCallback((resolution: FlightResolution) => {
    setFlightResolutionState(resolution);
  }, []);

  const clearPending = useCallback(() => {
    setPendingPayload(null);
    setPendingSides(null);
    setFlightResolutionState(null);
  }, []);

  const setReturnPrefill = useCallback((prefill: ReturnPrefill) => {
    setReturnPrefillState(prefill);
  }, []);

  const clearReturnPrefill = useCallback(() => {
    setReturnPrefillState(null);
  }, []);

  const value = useMemo(
    () => ({
      pendingPayload,
      pendingSides,
      flightResolution,
      returnPrefill,
      lastPayload,
      setLastPayload,
      setPending,
      setFlightResolution,
      clearPending,
      setReturnPrefill,
      clearReturnPrefill,
    }),
    [
      pendingPayload,
      pendingSides,
      flightResolution,
      returnPrefill,
      lastPayload,
      setLastPayload,
      setPending,
      setFlightResolution,
      clearPending,
      setReturnPrefill,
      clearReturnPrefill,
    ],
  );

  return <BookingFlowContext.Provider value={value}>{children}</BookingFlowContext.Provider>;
}

export function useBookingFlow(): BookingFlowState {
  const ctx = useContext(BookingFlowContext);
  if (!ctx) throw new Error('useBookingFlow must be used inside BookingFlowProvider');
  return ctx;
}
