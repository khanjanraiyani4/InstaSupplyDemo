# InstaSupply

A small order-and-delivery app. A **customer** orders building supplies and pays with Stripe (test mode), a **driver** delivers them, and the customer watches the driver move on a live map. One React Native app with two roles, backed by Supabase.

- **Plan (Step 1):** [`BUILD_PLAN.md`](BUILD_PLAN.md): tables and who can read or write them, how the money moves, assumptions
- **Push notifications:** [`docs/push-notifications.md`](docs/push-notifications.md)

| | |
|---|---|
| App | React Native 0.84 (new architecture), Redux + redux-saga, React Native Navigation |
| Backend | Supabase: Auth, Postgres + RLS, Realtime, Edge Functions (Deno) |
| Payments | Stripe PaymentIntents + Payment Sheet, **test mode only** (live keys are refused) |
| Push | Firebase Cloud Messaging + Notifee (Android) |
| Maps | Google Maps SDK; Routes / Geocoding via an Edge Function |
| Native code | Swift + Kotlin: background location sharing, battery / low-power module |

---

## Test logins

| Role | Email | Password | Phone | OTP    |
|---|---|---|---|--------|
| Customer 1 | `customer1@instasupply.test` | `InstaSupply#2026` | `+14165550101` | 111111 |
| Customer 2 | `customer2@instasupply.test` | `InstaSupply#2026` | `+14165550102` | 222222 |
| Driver 1 | `driver1@instasupply.test` | `InstaSupply#2026` | `+14165550103` | 333333 |
| Driver 2 | `driver2@instasupply.test` | `InstaSupply#2026` | `+14165550104` | 444444 |

Both drivers are already approved. The phone numbers are Supabase test numbers, so no real SMS is sent; use the fixed OTP shown.

> **Email verification is turned off for the demo.** Supabase → Authentication → Email → *Confirm email* is off, so new accounts can sign in straight away without clicking a link (the `.test` addresses can't receive mail). Sign-in is still protected by the password **and** the phone code. To turn email confirmation back on, switch *Confirm email* on; the app already handles it and shows "Check your email to confirm your address" after sign-up.

Test card: `4242 4242 4242 4242`, any future expiry, any CVC, any postcode.
Declined card: `4000 0000 0000 0002`.

---

## What's in the app

**Sign in**
- Email + password, **then** a phone code (OTP) through Supabase Auth. Until the phone step is done, the session's token has the `anon` role and can't read or change anything. This is enforced on the server by an access-token hook, not just in the app (`supabase/migrations/20261205200000_phone_otp_login.sql`).
- The role (Customer or Driver) is chosen at sign-up. Each role only sees its own screens, and RLS limits every row to the user it belongs to.
- New **drivers start as pending** and can't go online, or see any customer data, until an admin approves them (see [Approve a driver](#approve-a-driver)).

**Order and pay (customer)**
- Product list, cart, delivery pin on a map, checkout with the Stripe Payment Sheet.
- Prices and totals are computed on the server (`place_order()`); the app only sends product ids and quantities.
- The order counts as placed **only after the server confirms the payment with Stripe**, either from the `stripe-webhook` or from `confirm-payment` (whichever runs first). Before that it's a hidden unpaid draft.
- **Cancel:** allowed until the driver picks the order up, with a full Stripe refund. See [Cancel and refund](#cancel-and-refund).

**Deliver (driver)**
- A paid order becomes a delivery and is **assigned automatically** to an online driver: fewest active deliveries first, at most 3 each. Pending deliveries are assigned when a driver comes online or finishes one.
- The driver's list updates in real time. They mark each delivery **Picked up** and then **Delivered**.
- Push notification for every new delivery, whether the app is open, in the background or closed (Android). Tapping it opens that delivery.

**Track (customer)**
- Live map of the driver's vehicle with route and ETA while the delivery is on its way.
- The driver's position keeps uploading while their app is **in the background or closed**: a foreground service on Android and background location on iOS (Kotlin / Swift, uploading straight to Supabase with a short-lived tracking token).

**Native module: battery**
- Our own module, with no library: `ios/InstaSupplyDemo/BatteryStatus.swift` and `android/.../battery/BatteryStatusModule.kt`. It reads battery level, charging state and low-power mode (Battery Saver on Android), and sends live change events.
- Under **20%** the driver is warned before going online and before **Picked up**, and a banner shows on the driver's Home and Active Delivery screens.

---

## Setup

### Requirements

- macOS with Xcode (iOS) and Android Studio (Android SDK, JDK 17)
- Node 22.11 or newer, CocoaPods (`bundle install` installs the pinned version)
- [Supabase CLI](https://supabase.com/docs/guides/cli), a Supabase project, a Stripe account (test mode)
- Optional: Firebase project (push), Google Cloud project (maps)

### 1. Install

```sh
git clone <this repo> && cd InstaSupplyDemo
npm install
bundle install
cd ios && bundle exec pod install && cd ..
```

### 2. App environment

```sh
cp .env.example .env
```

| Variable | Where to find it |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Supabase → Project Settings → API. Use the **anon / publishable** key only, never the service-role key |
| `STRIPE_PUBLISHABLE_KEY` | Stripe → Developers → API keys (`pk_test_…`) |
| `GOOGLE_MAPS_API_KEY` | Google Cloud, with Maps SDK for Android / iOS enabled. Optional: `GOOGLE_MAPS_ANDROID_API_KEY` for a separate Android key |

No secret keys go in `.env` or in the app. Rebuild the native app after changing the Maps key.

### 3. Backend (Supabase)

```sh
supabase login
supabase link --project-ref <your-project-ref>

# Tables, RLS policies, functions, triggers
supabase db push --remote

# Sample product catalogue (safe to run more than once):
# paste supabase/seed.sql into Dashboard → SQL Editor and run it
```

Function secrets (server-side only):

```sh
supabase secrets set STRIPE_SECRET_KEY=sk_test_...        # must be a TEST key
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...      # from the webhook below
supabase secrets set GOOGLE_MAPS_SERVER_KEY=...           # optional: route + ETA (Routes, Geocoding APIs)
supabase secrets set FCM_SERVICE_ACCOUNT="$(cat key.json)" # optional: push, see docs/push-notifications.md
supabase secrets set PUSH_WEBHOOK_SECRET=<random string>  # optional: push
```

Deploy the Edge Functions:

```sh
supabase functions deploy products create-payment-intent confirm-payment cancel-order \
  stripe-webhook delivery-route send-push
```

| Function | What it does | Auth |
|---|---|---|
| `products` | Product list with filters and paging | User JWT |
| `create-payment-intent` | Creates or reuses the PaymentIntent for an order; the amount comes from the database | User JWT |
| `confirm-payment` | Checks the payment with Stripe and marks the order paid | User JWT |
| `cancel-order` | Cancels before pickup and refunds the payment | User JWT |
| `stripe-webhook` | Stripe events: payments and refunds | Stripe signature (`verify_jwt` off) |
| `delivery-route` | Route + ETA for a delivery (Google Routes) | User JWT |
| `send-push` | Sends queued notifications via FCM | Webhook secret (`verify_jwt` off) |

**Stripe webhook:** Stripe → Developers → Webhooks → add endpoint
`https://<project-ref>.supabase.co/functions/v1/stripe-webhook` with these events:

```
payment_intent.succeeded   payment_intent.payment_failed
payment_intent.processing  payment_intent.canceled
refund.created             refund.updated              refund.failed
```

Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.

### 4. Phone codes (OTP)

In Supabase Dashboard → **Authentication**:

0. **Sign In / Providers → Email:** for the demo, turn **Confirm email** off (see the note under [Test logins](#test-logins)).

1. **Sign In / Providers → Phone:** enable it and add **test phone numbers** with fixed codes (for example `15555550101` → `123456`). No SMS provider is needed for test numbers.
2. **Hooks → Customize Access Token:** select `public.custom_access_token_hook`.
   Until this hook is on, email + password alone signs in; once it's on, the phone code is required.

Use the same phone number when signing up as the one listed as a test number. The sign-in phone number can't be changed from the app afterwards; this stops a password-only session from switching it to the attacker's phone. An admin can change it, as described in `supabase/migrations/20261205220000_security_hardening.sql`.

### Approve a driver

Driver sign-ups start as `pending`. Approve one in Dashboard → SQL Editor:

```sql
update public.profiles set driver_status = 'approved'
 where id = (select id from auth.users where email = 'driver1@example.com');
```

### 5. Push notifications (Android, optional)

Put `google-services.json` in `android/app/` (it's gitignored), then follow [`docs/push-notifications.md`](docs/push-notifications.md) for the service account and Vault secrets. Without this, everything else works and notifications are just queued.

### 6. Run

```sh
npm start            # Metro
npm run ios          # iOS Simulator
npm run android      # Android phone (USB debugging on) or emulator
```

### Android APK

```sh
cd android && ./gradlew assembleRelease
# → android/app/build/outputs/apk/release/app-release.apk
```

---

## How to trigger a test delivery

You need two devices or simulators: one signed in as a **customer**, one as a **driver**.

1. **Driver** (approved, see [Approve a driver](#approve-a-driver)): sign in → Home → turn **Online** on. Allow location ("Always" on iOS, "Allow all the time" on Android) so tracking keeps working in the background.
2. **Customer:** sign in → add a few products → Cart → set the delivery pin → **Pay** with `4242 4242 4242 4242`.
3. The order is confirmed once the server has verified the payment. The delivery is **assigned to the online driver immediately**, and the driver gets a push notification. Tapping it opens the delivery.
4. **Driver:** Active tab → **Picked up**. The customer's order screen switches to the live map, and the driver's vehicle moves as they drive. Put the driver app in the background or close it: the location keeps updating.
5. **Driver:** **Mark as delivered**. The customer gets "Order delivered".

**No driver online?** The paid order waits as a pending delivery and is assigned as soon as any driver goes online.

**Testing location on a simulator:** iOS Simulator → Features → Location → *City Run* / *Freeway Drive*. Android emulator → Extended controls → Location → load a route.

### Cancel and refund

On the customer's order screen, **Cancel order** shows until the driver picks the order up.

- The order is cancelled first, so the driver gets "Delivery cancelled" and the delivery leaves their list. Then the full amount is refunded through Stripe.
- The refund shows as *Refunded*, or as *Refund processing* until Stripe confirms it.
- After pickup, cancelling is refused by the server, even if the app is out of date or the two actions happen at the same moment.
- A refund is never sent twice. Retrying, double taps, webhook replays and a lost response are all handled by the database state, a check of existing Stripe refunds, and an idempotency key.

### Low-battery warning (Android phone)

```sh
adb shell dumpsys battery unplug
adb shell dumpsys battery set level 15   # red banner + warning before going online / pickup
adb shell dumpsys battery reset          # back to the real battery
```

Battery Saver in quick settings shows the low-power notice. The iOS Simulator has no battery reading, so the warning only shows on a real iPhone.

---

## Tests

```sh
npm test
```

- **Payment logic:** checkout only places the order after server confirmation (decline, cancel, retries, already paid, Stripe not configured). Also cancel and refund, plus the server refund helper: one refund only, reuses an existing refund, never downgrades a finished refund.
- **Other suites:** order and cart reducers, driver flow, push routing, phone OTP, battery warning, route geometry, background location.

---

## Security, in short

- **RLS on every table.** Clients have SELECT only, filtered to their own rows. Every write goes through security-definer functions or Edge Functions that check who the caller is.
- **Prices come from the database.** Payment amounts come from `orders.total_amount`, which is computed by the database from product prices. The app never sends prices.
- **Orders become paid only server-side,** after Stripe confirms the payment: a signed webhook, or a server-side lookup of the PaymentIntent with amount and currency checks.
- **No secrets in the app.** The Stripe secret key, webhook secret, service-role key, FCM and Maps server keys are Supabase secrets only. Live Stripe keys are refused.
- **The phone code is enforced in the database,** via an access-token hook. A stolen password or a stolen phone code alone isn't enough.
- **Customers only see their own driver's location,** and only while that delivery is active.

---

## What is not finished

- **iOS push notifications:** Android only. iOS needs an Apple Developer account (APNs key); the steps are in `docs/push-notifications.md`. The brief only asks for push on Android.
- **Single pickup point:** every delivery is collected from one demo depot, since products have no supplier location yet.
- **No admin tools:** drivers are approved with one SQL statement (above), not from an admin screen. A refund that Stripe rejects (shown as *Refund needs attention*) has no admin screen and has to be handled in the Stripe dashboard.
- **Refunds are full refunds only.** There are no partial refunds or cancellation fees.
- **Payment tests:** the Edge Function request handlers themselves have no automated tests. The shared refund helper and the app-side payment flow do.
- **Battery on the iOS Simulator:** the level is unknown there, so no warning is shown.
- **Route + ETA** needs `GOOGLE_MAPS_SERVER_KEY`. Without it the map still shows the live driver position, just with no route line.
