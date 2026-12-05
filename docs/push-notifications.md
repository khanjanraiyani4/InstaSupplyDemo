# Push notifications

Firebase Cloud Messaging (FCM). Android is fully wired; iOS code paths exist
but the native modules are not linked on iOS yet (needs an Apple Developer
account).

## What gets sent

| Event | Who | Title |
| --- | --- | --- |
| Order paid | Customer | Order confirmed |
| Driver assigned | Driver | New delivery assigned |
| Driver assigned | Customer | Driver assigned |
| Picked up | Customer | Your order is on the way |
| Driver within 500 m of the pin (once) | Customer | Your driver is almost there |
| Delivered | Customer | Order delivered |
| Order cancelled after assignment | Driver | Delivery cancelled |

Tapping a notification opens the order's tracking screen (customer) or the
delivery on the Active tab (driver), whether the app was open, in the
background or closed.

## How it flows

```
orders / deliveries / driver_locations change
  → trigger writes public.notifications            (migration 20261205180000)
  → trigger calls send-push via pg_net (after commit, never blocks the update)
  → send-push: user's devices (public.push_tokens) → FCM HTTP v1
  → foreground: app shows it (Notifee) · background / closed: Android shows it
```

## One-time setup

1. **Firebase project** — console.firebase.google.com → add project →
   add an **Android app** with package `com.instasupplydemo`.
2. **google-services.json** → save as `android/app/google-services.json`
   (gitignored). Rebuild the app (`npx react-native run-android`).
3. **Service account key** — Project settings → Service accounts →
   Generate new private key. Then, from the project folder:
   ```sh
   supabase secrets set FCM_SERVICE_ACCOUNT="$(cat path/to/key.json)"
   ```
   Delete the downloaded file afterwards. Never commit it.
4. **Webhook secret + project URL** (the database → send-push link):
   `PUSH_WEBHOOK_SECRET` function secret, and the same value in Vault as
   `push_webhook_secret`, plus `push_project_url` = `https://<ref>.supabase.co`.
5. **Deploy** — `supabase db push --remote` and
   `supabase functions deploy send-push` (verify_jwt is off in config.jsonc;
   the function checks the webhook secret instead).

Until steps 3–4 are done, notifications are queued in `public.notifications`
but not sent (`last_error` says why).

## Enabling iOS later

1. Apple Developer account → Keys → create an **APNs key** (.p8) → upload it
   in Firebase → Project settings → Cloud Messaging → Apple app.
2. Add an iOS app in Firebase (bundle id
   `org.reactjs.native.example.InstaSupplyDemo`, or your real one) → save
   `GoogleService-Info.plist` into `ios/InstaSupplyDemo/` (gitignored) and add
   it to the Xcode target.
3. Remove the `ios: null` entries in `react-native.config.js`; in
   `ios/Podfile` add `use_frameworks! :linkage => :static` and
   `$RNFirebaseAsStaticFramework = true`; `pod install`.
4. Xcode → Signing & Capabilities: set the Team, add **Push Notifications**
   and **Background Modes → Remote notifications**.
5. `AppDelegate.swift`: `import FirebaseCore` and `FirebaseApp.configure()`
   at the start of `didFinishLaunchingWithOptions`.
6. In `src/notifications/push.js`, set `PUSH_SUPPORTED` to include iOS and
   request permission with `requestPermission(getMessaging())` on iOS.
