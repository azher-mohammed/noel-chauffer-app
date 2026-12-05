/**
 * Ride detail screen — the post-booking view, mirroring the website's
 * booking panel (static/js/customer.js renderBooking + pay/cancel/chat):
 *
 * - Polls GET /api/bookings/:id every 3 seconds until the ride reaches
 *   a final status (cancelled / completed / no_show).
 * - Unpaid: "Your total is ready", the TEST MODE banner, and the card
 *   form. Payment happens BEFORE dispatch — the driver is assigned
 *   only after payment succeeds.
 * - Paid: thank-you panel, status, ride summary, referral code.
 * - Driver card (name, phone, car, colour, plate, 4:5 passport photo)
 *   appears only once a driver has accepted.
 * - Live tracking map appears only when the backend says tracking is
 *   visible — after the driver starts heading to the customer.
 * - Chauffeur chat while the ride is active; invoice after completion;
 *   cancel with the website's confirmation and refund wording.
 */

import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  cancelBooking,
  driverPhotoUrl,
  getBooking,
  getCustomerMe,
  listMessages,
  payBooking,
  sendMessage,
  signInCustomer,
} from '../../api/client';
import { ApiError, Booking, ChatMessageItem } from '../../api/types';
import { TrackingMap } from '../../components/TrackingMap';
import {
  colors,
  DangerButton,
  ErrorText,
  Field,
  GhostButton,
  GoldButton,
  LoadingRow,
  PrimaryButton,
  StatusPill,
  styles,
} from '../../components/ui';
import { useBookingFlow } from '../../flow/BookingFlowContext';
import { driverCarLine, flightLine, money, rideLabel, statusLabel, summaryText, whenLabel } from '../../lib/format';
import { clearSignedInEmail, loadContact, saveSignedInEmail } from '../../lib/storage';

const FINAL_STATUSES = ['cancelled', 'canceled', 'completed', 'no_show'];
const CHAT_STATUSES = ['accepted', 'en_route', 'arrived', 'in_progress'];
const THANK_YOU_STATUSES = [
  'offered',
  'accepted',
  'en_route',
  'arrived',
  'started',
  'on_trip',
  'in_progress',
  'completed',
];

export default function RideScreen() {
  const { id, phone } = useLocalSearchParams<{ id: string; phone: string }>();
  const bookingId = Number(id);
  const flow = useBookingFlow();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paid, setPaid] = useState(false);

  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExp, setCardExp] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  // Customer sign-in (the compulsory gate on /pay): the session must
  // carry the SAME email the booking was made with. Null while the
  // session is being checked; false shows the sign-in step.
  const [signEmail, setSignEmail] = useState('');
  const [signPhone, setSignPhone] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState('');
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const signInCheckedFor = useRef<number | null>(null);

  const [cancelNote, setCancelNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const fresh = await getBooking(bookingId);
      setBooking(fresh);
      setError('');
      return fresh;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the booking service. Please try again.');
      return null;
    }
  }, [bookingId]);

  // Initial load + 3-second polling until a final status (web parity).
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const load = async () => {
      const fresh = await refresh();
      if (stopped) return;
      setLoading(false);
      if (fresh && FINAL_STATUSES.includes(fresh.status)) return;
      timer = setInterval(() => {
        void refresh().then((next) => {
          if (next && FINAL_STATUSES.includes(next.status) && timer) clearInterval(timer);
        });
      }, 3000);
    };
    void load();
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
    };
  }, [refresh]);

  const chatVisible = !!booking && CHAT_STATUSES.includes(booking.status);

  // Sign-in gate, checked once per booking while payment is pending:
  // the card form only appears once the session carries the same
  // email this booking was made with (the saved contact). A session
  // for a different email does not open the gate.
  useEffect(() => {
    if (!booking || booking.status !== 'awaiting_payment' || paid) return;
    if (signInCheckedFor.current === booking.id) return;
    signInCheckedFor.current = booking.id;
    let stopped = false;
    void (async () => {
      const saved = await loadContact();
      if (stopped) return;
      if (saved) {
        setSignEmail((current) => current || saved.email);
        setSignPhone((current) => current || phone || saved.phone);
      } else if (phone) {
        setSignPhone((current) => current || phone);
      }
      try {
        const me = await getCustomerMe();
        if (stopped) return;
        setSignedIn(
          !!(
            me.signed_in &&
            me.email &&
            saved?.email &&
            me.email.toLowerCase() === saved.email.toLowerCase()
          ),
        );
      } catch {
        if (!stopped) setSignedIn(false);
      }
    })();
    return () => {
      stopped = true;
    };
  }, [booking, paid, phone]);

  async function handleSignIn() {
    const email = signEmail.trim();
    const phoneNumber = signPhone.trim();
    if (!email || !phoneNumber) {
      setSignInError('Please enter your email and phone number.');
      return;
    }
    setSignInError('');
    setSigningIn(true);
    try {
      const result = await signInCustomer({ email, phone: phoneNumber });
      if (result.email) await saveSignedInEmail(result.email);
      setSignedIn(true);
    } catch (err) {
      setSignInError(err instanceof ApiError ? err.message : 'Could not sign in. Please try again.');
    } finally {
      setSigningIn(false);
    }
  }

  // Chat polling while the chat is visible.
  useEffect(() => {
    if (!chatVisible) return;
    let stopped = false;
    const load = async () => {
      try {
        const items = await listMessages(bookingId, phone);
        if (!stopped) setMessages(items);
      } catch {
        // Chat failures stay silent on the web too; the panel just empties.
      }
    };
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [chatVisible, bookingId, phone]);

  async function handlePay() {
    if (!cardName.trim() || !cardNumber.trim() || !cardExp.trim() || !cardCvc.trim()) {
      setPayError('Please fill in all card fields.');
      return;
    }
    setPayError('');
    setPaying(true);
    try {
      await payBooking(bookingId, {
        card_number: cardNumber.replace(/[\s-]+/g, ''),
        card_exp: cardExp.trim(),
        card_cvc: cardCvc.trim(),
        card_name: cardName.trim(),
      });
      setPaid(true);
      await refresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && /sign in/i.test(err.message)) {
        // The session lapsed or belongs to another email: send the
        // customer back to the sign-in step with the server's words.
        await clearSignedInEmail();
        setSignedIn(false);
        setSignInError(err.message);
        setPayError('');
      } else {
        setPayError(err instanceof ApiError ? err.message : 'Payment could not be completed. Please try again.');
      }
    } finally {
      setPaying(false);
    }
  }

  function handleCancelPress() {
    Alert.alert(
      'Cancel this booking?',
      'Cancel this booking? The cancellation rules on this page apply.',
      [
        { text: 'Keep booking', style: 'cancel' },
        {
          text: 'Cancel booking',
          style: 'destructive',
          onPress: () => void doCancel(),
        },
      ],
    );
  }

  async function doCancel() {
    setCancelling(true);
    setCancelNote('');
    try {
      const result = await cancelBooking(bookingId, phone);
      setCancelNote(
        result.refund
          ? 'Booking cancelled. Your payment will be refunded.'
          : 'Booking cancelled. The full price applies under the cancellation rules.',
      );
      await refresh();
    } catch (err) {
      setCancelNote(err instanceof ApiError ? err.message : 'Cancellation could not be completed.');
    } finally {
      setCancelling(false);
    }
  }

  async function handleSend() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setChatError('');
    try {
      const message = await sendMessage(bookingId, phone, text.slice(0, 500));
      setMessages((current) => [...current, message]);
      setDraft('');
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  }

  function bookReturnTrip() {
    if (!booking) return;
    flow.setReturnPrefill({ pickup: booking.dropoff, dropoff: booking.pickup });
    router.push('/(tabs)/book');
  }

  if (loading) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent}>
        <LoadingRow label="Loading your ride…" />
      </ScrollView>
    );
  }

  if (!booking) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.scrollContent}>
        <ErrorText message={error || 'Booking not found.'} />
        <PrimaryButton title="Back to My rides" onPress={() => router.replace('/(tabs)/rides')} />
      </ScrollView>
    );
  }

  const awaitingPayment = booking.status === 'awaiting_payment' && !paid;
  const showThankYou = paid || THANK_YOU_STATUSES.includes(booking.status);
  const showCancel =
    !FINAL_STATUSES.includes(booking.status) && booking.status !== 'awaiting_payment';
  const showReturn =
    booking.ride_type === 'one_way' &&
    !['awaiting_payment', 'cancelled', 'canceled', 'no_show'].includes(booking.status);
  const driver = booking.driver ?? null;
  const tracking = booking.tracking;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      // Distance from the top of the screen to this view: status bar +
      // stack header (~100pt on iPhone). Without it the keyboard
      // covers the lowest fields (Expiry / CVC).
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
      <StatusPill label={statusLabel(booking.status)} />
      <Text style={[styles.cardTitle, { marginTop: 12 }]}>{rideLabel(booking)}</Text>
      <Text style={styles.sub}>{whenLabel(booking)}</Text>
      {flightLine(booking) ? <Text style={styles.sub}>{flightLine(booking)}</Text> : null}

      {awaitingPayment ? (
        <View>
          <Text style={styles.sectionTitle}>Your total is ready</Text>
          <Text style={rideStyles.total}>{money(booking.total)}</Text>
          <Text style={styles.sub}>
            Please pay by card below — your chauffeur will be assigned right after payment.
          </Text>
          {signedIn === null ? (
            <LoadingRow label="Checking sign-in…" />
          ) : signedIn ? (
            <View>
              <View style={rideStyles.testBanner}>
                <Text style={rideStyles.testBannerText}>
                  TEST MODE — no real charge. This payment form is in test mode. No real payment will
                  be taken from your card.
                </Text>
              </View>
              <Field label="Name on card" value={cardName} onChangeText={setCardName} placeholder="Name on card" autoCapitalize="words" />
              <Field
                label="Card number"
                value={cardNumber}
                onChangeText={setCardNumber}
                placeholder="4242 4242 4242 4242"
                keyboardType="number-pad"
                autoCorrect={false}
              />
              <View style={styles.row}>
                <View style={styles.half}>
                  <Field label="Expiry" value={cardExp} onChangeText={setCardExp} placeholder="MM/YY" keyboardType="number-pad" autoCorrect={false} />
                </View>
                <View style={styles.half}>
                  <Field label="CVC" value={cardCvc} onChangeText={setCardCvc} placeholder="CVC" keyboardType="number-pad" autoCorrect={false} />
                </View>
              </View>
              <PrimaryButton
                title={paying ? 'Processing (test mode)…' : `Pay ${money(booking.total)}`}
                onPress={() => void handlePay()}
                loading={paying}
                disabled={paying}
              />
              <ErrorText message={payError} />
            </View>
          ) : (
            <View>
              <Text style={styles.sectionTitle}>Sign in to pay</Text>
              <Text style={styles.sub}>
                Payment needs the same email you booked with. Sign in with your email and phone
                number — no code is sent.
              </Text>
              <Field
                label="Email"
                value={signEmail}
                onChangeText={setSignEmail}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Field
                label="Phone number"
                value={signPhone}
                onChangeText={setSignPhone}
                placeholder="Your phone number"
                keyboardType="phone-pad"
                autoCapitalize="none"
              />
              <PrimaryButton
                title={signingIn ? 'Signing in…' : 'Continue'}
                onPress={() => void handleSignIn()}
                loading={signingIn}
                disabled={signingIn}
              />
              <ErrorText message={signInError} />
            </View>
          )}
        </View>
      ) : null}

      {showThankYou ? (
        <View style={rideStyles.thankYou}>
          <Text style={styles.cardTitle}>Thank you — your booking is confirmed.</Text>
          <Text style={styles.sub}>{summaryText(booking)}</Text>
          <Text style={styles.sub}>Total paid: {money(booking.total)}</Text>
          {booking.referral_code ? (
            <Text style={styles.sub}>Your referral code: {booking.referral_code}</Text>
          ) : null}
        </View>
      ) : null}

      {driver ? (
        <View style={rideStyles.driverCard}>
          <Text style={styles.sectionTitle}>Your chauffeur</Text>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            {!photoFailed && driver.photo_url ? (
              <Image
                source={{ uri: driverPhotoUrl(bookingId, driver.photo_url) }}
                style={rideStyles.driverPhoto}
                onError={() => setPhotoFailed(true)}
                accessibilityLabel={`Photo of ${driver.name}`}
              />
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={rideStyles.driverName}>{driver.name}</Text>
              <Text style={rideStyles.driverMeta}>{driverCarLine(driver)}</Text>
              <Text style={rideStyles.driverMeta}>Plate: {driver.plate}</Text>
              <TouchableOpacity
                onPress={() => void Linking.openURL(`tel:${driver.phone.replace(/\D/g, '')}`)}>
                <Text style={rideStyles.driverPhone}>{driver.phone}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : null}

      {tracking ? (
        <TrackingMap
          lat={tracking.lat}
          lng={tracking.lng}
          visible={tracking.visible}
          pickup={booking.pickup}
          androidMapsReady={Platform.OS === 'ios' ? undefined : false}
        />
      ) : null}

      {booking.status === 'completed' && booking.invoice ? (
        <View>
          <Text style={styles.sectionTitle}>Invoice</Text>
          <View style={rideStyles.invoiceRow}>
            <Text style={rideStyles.invoiceLabel}>Ride total</Text>
            <Text style={rideStyles.invoiceValue}>{money(booking.invoice.total)}</Text>
          </View>
          {booking.invoice.waiting_charge > 0 ? (
            <View style={rideStyles.invoiceRow}>
              <Text style={rideStyles.invoiceLabel}>Waiting charge</Text>
              <Text style={rideStyles.invoiceValue}>{money(booking.invoice.waiting_charge)}</Text>
            </View>
          ) : null}
          {booking.invoice.extra_distance_charge > 0 ? (
            <View style={rideStyles.invoiceRow}>
              <Text style={rideStyles.invoiceLabel}>Extra distance</Text>
              <Text style={rideStyles.invoiceValue}>{money(booking.invoice.extra_distance_charge)}</Text>
            </View>
          ) : null}
          <View style={rideStyles.invoiceRow}>
            <Text style={rideStyles.invoiceLabel}>Amount paid</Text>
            <Text style={rideStyles.invoiceValue}>{money(booking.total)}</Text>
          </View>
          <Text style={styles.noteText}>Your invoice has been sent to your phone and email.</Text>
        </View>
      ) : null}

      {chatVisible ? (
        <View>
          <Text style={styles.sectionTitle}>Chat with your chauffeur</Text>
          {messages.length === 0 ? (
            <Text style={styles.sub}>No messages yet. Your chauffeur can read your messages here.</Text>
          ) : (
            messages.map((message) => (
              <View
                key={message.id}
                style={[
                  rideStyles.message,
                  message.sender === 'customer' ? rideStyles.messageMine : rideStyles.messageTheirs,
                ]}>
                <Text style={rideStyles.messageSender}>
                  {message.sender === 'customer' ? 'You' : 'Chauffeur'}
                </Text>
                <Text style={rideStyles.messageText}>{message.text}</Text>
              </View>
            ))
          )}
          <View style={rideStyles.chatRow}>
            <TextInput
              style={[styles.input, rideStyles.chatInput]}
              value={draft}
              onChangeText={(text) => setDraft(text.slice(0, 500))}
              placeholder="Write a message…"
              multiline
              maxLength={500}
            />
            <View style={rideStyles.sendButton}>
              <GoldButton title="Send" onPress={() => void handleSend()} disabled={sending || !draft.trim()} />
            </View>
          </View>
          <ErrorText message={chatError} />
        </View>
      ) : null}

      {cancelNote ? <Text style={styles.noteText}>{cancelNote}</Text> : null}

      <View style={{ height: 16 }} />
      {showCancel ? (
        <DangerButton title={cancelling ? 'Cancelling…' : 'Cancel this booking'} onPress={handleCancelPress} disabled={cancelling} />
      ) : null}
      {showReturn ? (
        <View style={{ marginTop: 10 }}>
          <GhostButton title="Book a return trip" onPress={bookReturnTrip} />
        </View>
      ) : null}

      <Text style={styles.noteText}>
        Cancellation is free more than 1 hour before pickup. Within 1 hour of pickup, the full price
        applies.
      </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const rideStyles = StyleSheet.create({
  total: {
    fontSize: 30,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 8,
  },
  testBanner: {
    backgroundColor: colors.testBannerBg,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 3,
    padding: 12,
    marginBottom: 16,
  },
  testBannerText: {
    color: colors.testBannerText,
    fontSize: 14,
    lineHeight: 20,
  },
  thankYou: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 3,
    padding: 16,
    marginTop: 8,
    marginBottom: 8,
  },
  driverCard: {
    marginTop: 8,
  },
  driverPhoto: {
    width: 84,
    height: 105,
    borderRadius: 3,
    backgroundColor: colors.paper,
  },
  driverName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
  },
  driverMeta: {
    fontSize: 14,
    color: colors.grey,
    marginTop: 3,
  },
  driverPhone: {
    fontSize: 15,
    color: colors.black,
    fontWeight: '600',
    marginTop: 6,
    textDecorationLine: 'underline',
  },
  invoiceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  invoiceLabel: {
    fontSize: 15,
    color: colors.ink,
  },
  invoiceValue: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  message: {
    borderRadius: 3,
    padding: 10,
    marginBottom: 8,
    maxWidth: '85%',
  },
  messageMine: {
    backgroundColor: colors.skySoft,
    alignSelf: 'flex-end',
  },
  messageTheirs: {
    backgroundColor: colors.paper,
    alignSelf: 'flex-start',
  },
  messageSender: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.grey,
    marginBottom: 2,
  },
  messageText: {
    fontSize: 15,
    color: colors.ink,
    lineHeight: 20,
  },
  chatRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-end',
  },
  chatInput: {
    flex: 1,
    minHeight: 48,
  },
  sendButton: {
    width: 84,
  },
});
