# Noel Chauffer — Customer App

The customer booking app for **Noel Chauffer** (luxury chauffeur rides across the USA),
built with Expo (React Native + TypeScript). It talks to the **same live backend as the
website** — `https://noelchauffer.com` — and uses **only** endpoints the web customer
client already uses. No backend changes were made for this app, and no endpoints were
invented.

This is the **customer** app (booking, payment, ride tracking). It is not the driver app.

## How to run it

Prerequisites: Node.js 20+ and npm.

```bash
cd noel-chauffer-app
npm install
npx expo start
```

Then:

- **On a real phone (recommended):** scan the QR code with Expo Go — or, because this
  app uses native modules (`react-native-maps`, the date picker), build a development
  build instead: `npx eas-cli@latest build --profile development --platform ios` (or
  `--platform android`), install it on the phone, then `npx expo start --dev-client`.
- **iOS simulator / Android emulator:** press `i` / `a` in the dev server, or
  `npx expo run:ios` / `npx expo run:android` (needs Xcode / Android Studio locally).

Checks (all must pass before any release):

```bash
npx tsc --noEmit        # typecheck
npx expo lint           # lint
npx expo-doctor         # dependency / config diagnosis
npx expo export --platform ios      # production bundle check
npx expo export --platform android  # production bundle check
```

## What the app does (same flow as the website)

1. **Book tab** — booking form: name, phone, email, ride type (one-way / by the hour),
   pickup and drop-off with USA-wide autocomplete suggestions **below the field** (no
   map, no pin-drop inside the form), date, time, passengers, hours, referral code.
   Button: **View options**.
2. **Flight step** — for airport trips only, a **separate** screen after the form asks
   for the flight number. Skipping never blocks the booking. Editing an address
   re-arms the step.
3. **Choose your experience** — separate screen: trip summary on top, **Business Class**
   and **Business SUV**, **one single total each, no breakdown, no rates**. Going back
   cancels the unpaid booking, exactly like the website. Hourly rides show a single
   total with no class choice.
4. **Card payment BEFORE dispatch** — the ride screen shows the total and the card
   form; the chauffeur is assigned only after payment succeeds. See *Payment* below.
5. **Ride screen** — polls the booking every 3 seconds. After a driver accepts it
   shows the driver's name, phone, car model, colour, plate, and 4:5 passport photo.
   The **live map appears only after the driver starts heading to the customer**
   (the backend decides; the app never shows tracking early). Includes chauffeur
   chat while the ride is active, the invoice after completion, cancellation with
   the website's refund wording, and a return-trip shortcut (swapped addresses).
6. **My Rides tab** — ride history by phone number, newest first.
7. **Info tab** — experience cards, payment / cancellation / waiting / no-show
   policies, common questions, company description, and contacts — the website's own
   words. No rates anywhere.

**In-app updates:** on launch, the running version is compared with
`MIN_SUPPORTED_VERSION` in `src/config/appConfig.ts`. If the app is older, a friendly
update screen appears with a store button. See *Placeholders* below.

## Backend endpoints used

All calls go through `src/api/client.ts` (the only two `fetch` call sites in the app).
Each endpoint below exists in the live backend (`noel-chauffer-live/app.py`) and is
already used by the web customer client (`static/js/customer.js`). Payload shapes were
verified against both.

| Method & path | Used for |
|---|---|
| `GET /api/places/search?q=&limit=5` | Address autocomplete suggestions |
| `POST /api/bookings` | Create an unpaid booking (`awaiting_payment`) |
| `POST /api/bookings/:id/vehicle-class` | Record the chosen class before payment |
| `GET /api/bookings/:id` | Status, driver, tracking, invoice (polled) |
| `POST /api/bookings/:id/pay` | Card payment (test mode — see below) |
| `POST /api/bookings/:id/cancel` | Cancel with phone check + refund result |
| `GET /api/bookings?phone=` | Ride history |
| `GET /api/bookings/:id/messages?phone=` | Chauffeur chat history |
| `POST /api/bookings/:id/messages` | Send a chat message (max 500 chars) |
| `GET /api/bookings/:id/driver-photo` | Driver photo bytes |

No driver endpoints, no owner endpoints, and no other paths are used. The app never
computes a fare: every total comes from the API. Pricing on the backend is fare + toll
only (no tax, no gratuity, no booking fee); driver pay is never shown in this app.

## What is wired to the live backend

Everything above is wired to `https://noelchauffer.com` and uses the real API
contracts: autocomplete, booking creation, class selection, test-mode payment,
dispatch status polling, driver details and photo, live tracking coordinates, chat,
invoice, cancellation, and ride history. Contact details (name/phone/email) are
stored only on the device (AsyncStorage) to pre-fill the form and the history lookup.

## Placeholders and limits — read before release

1. **Store URLs are placeholders.** `STORE_URL_IOS` / `STORE_URL_ANDROID` in
   `src/config/appConfig.ts` are the literal strings `TODO_STORE_URL_IOS` /
   `TODO_STORE_URL_ANDROID`. The update screen never opens them: while a URL is not a
   real `https://` link, tapping the store button shows a "not in the store yet"
   message instead. Replace them with the real App Store / Google Play URLs only
   after the app is published.
2. **Minimum-supported version is config, not a backend endpoint.** The backend
   serves no version endpoint today, so `MIN_SUPPORTED_VERSION` lives in
   `src/config/appConfig.ts`. Raise it in a later release to force older installs to
   update. Do not add backend endpoints from the app side.
3. **Payment is TEST MODE — no Stripe integration exists yet.** The app posts the
   same card fields the website posts (`card_number`, `card_exp`, `card_cvc`,
   `card_name`) to `/api/bookings/:id/pay`. The backend records a test payment,
   stores only the last 4 digits, and never calls Stripe. There is no Stripe SDK and
   no key anywhere in this app. The payment screen carries the same
   "TEST MODE — no real charge" banner as the website. When the owner connects a
   live Stripe account, the backend's `/pay` contract will change and this client
   must be updated to match it.
4. **Android live map needs a Google Maps API key.** `react-native-maps` uses Apple
   Maps on iOS (no key needed). On Android, Google Maps requires an API key
   configured in `app.json` (`android.config.googleMaps.apiKey`) — none is
   configured, and none was invented. Until a key is added, Android shows the same
   fallback text the website shows when the map is unavailable; the tracking rule
   itself is unchanged.
5. **App icon and splash screen are branded black-and-gold** (fixed 2026-11-19 for
   TestFlight prep): `assets/icon.png` (1024×1024, gold serif N on black with gold
   frame), `assets/splash-icon.png` (same mark + NOEL CHAUFFER wordmark), Android
   adaptive icon layers + monochrome silhouette all black-and-gold. `app.json` has
   the matching splash config (background `#0b0b0c`) and `ios.buildNumber "1"`.
6. **Bundle identifiers are provisional.** `com.noelchauffer.customer` (iOS bundle ID
   + Android package) and the `noelchauffer` URL scheme are set in `app.json`. Confirm
   they match what the owner registers in App Store Connect / Google Play before the
   first submission — changing them later breaks updates for installed users.
7. **Not verified on a real device.** Typecheck, lint, `expo-doctor`, and production
   exports for iOS and Android all pass (see *Verification*), and every API call was
   audited against the live server code. No live booking or payment was run against
   production from this app (deliberately — no test bookings against production),
   and no on-device run was possible in the build environment. The first real run
   should be a development build on the owner's phone, using the same test-mode
   payment flow as the website.

## What remains for store submission (needs the owner)

- **Apple Developer account** — $99/year, in the owner's name. ✅ CONFIRMED ACTIVE
  2026-11-19 ("Welcome to the Apple Developer Program" + "Welcome to App Store
  Connect" emails, Apple ID ahmedazher476@gmail.com). Still needed from the owner
  at build/submit time: sign-in to the Apple Developer account (Apple ID + 2FA)
  for certificates/provisioning, and the App Store Connect listing details
  (privacy policy URL, app description, screenshots, support URL). He never sends
  passwords or keys in chat.
- **Google Play developer account** — $25 one-time, in the owner's name. Needed for
  Play Store submission.
- **EAS project + builds** — `npx eas-cli@latest init`, then
  `eas build --platform ios` / `--platform android`, then `eas submit`. Builds and
  signing happen in the cloud; no local Xcode / Android Studio required.
- **Store review time** — Apple and Google each review submissions (typically days,
  sometimes longer). The website's download section must wait for the real store
  links — no dead buttons.
- **Branded icon/splash** (see placeholder 5) and **Android Maps API key**
  (placeholder 4) before or alongside the first submission.
- **Live Stripe account** (US) before real customer payments can be taken; until
  then the app stays in test mode like the website.

## Project layout

```
src/
  config/appConfig.ts     API base URL, min version, store URL placeholders
  api/types.ts            API shapes (from app.py + customer.js)
  api/client.ts           All backend calls (only fetch sites in the app)
  lib/flight.ts           Airport detection (port of the website's flight.js)
  lib/format.ts           Money, class/status/ride labels (website wording)
  lib/version.ts          Version comparison for the update gate
  lib/storage.ts          On-device contact prefill (AsyncStorage)
  flow/BookingFlowContext.tsx  State shared across the booking screens
  components/             ui.tsx, PlaceField.tsx, DateTimeFields.tsx,
                          TrackingMap.tsx, UpdateScreen.tsx
  app/                    Expo Router screens:
    _layout.tsx           Root stack + update gate
    (tabs)/book.tsx       Booking form
    (tabs)/rides.tsx      Ride history
    (tabs)/info.tsx       Policies / company / contacts / questions
    flight-step.tsx       Separate flight-number step
    choose-experience.tsx Class selection (one total per class)
    ride/[id].tsx         Payment, driver, tracking, chat, invoice, cancel
```

## Verification (2026-11-18)

- `npx tsc --noEmit` — clean.
- `npx expo lint` — clean (ESLint 9; ESLint 10 breaks `eslint-plugin-react`'s
  version detection, so the project pins `eslint@^9`).
- `npx expo-doctor` — 20/20 checks passed.
- `npx expo export --platform ios` — succeeded (1,201 modules bundled).
- `npx expo export --platform android` — succeeded.
- API audit — `grep` confirmed the only `fetch` calls are the two sites in
  `src/api/client.ts`, and all 10 paths exist in `app.py` with matching methods.
- Content audit — no rates, miles, or driver-pay figures in any customer-facing
  string; the name is "Noel Chauffer" everywhere; nothing states cars are
  driver-owned.

## House rules

See `AGENTS.md` in this directory (Expo Router, versioned docs, EAS builds, never
hand-edit `ios/`/`android/`).
