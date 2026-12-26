# PureFlow

Mobile-first water purifier store built with React, Vite, Firebase, Vercel Functions, Razorpay test mode, and Capacitor.

## Run the web app

1. Copy `.env.example` to `.env.local` and fill in the Firebase **web app** values.
2. Enable Email/Password in Firebase Authentication and publish `firestore.rules`.
3. Install packages with `npm install`, then run `npm run dev`.

The storefront uses demo products until Firestore has product records. To seed the 50 demo records, add the Firebase Admin values from `.env.example` to `.env.local` and run `npm run seed:products`. Existing product records are not overwritten.

The same seed command creates missing initial dealer prices at 20% below each product's current Firestore retail price. Existing wholesale-price records are never overwritten. Admins can set a different per-product dealer price, which must remain below the customer retail price. Approved dealers see both prices, the exact discount and savings, and must order at least five units of each item.

Products without a Cloudinary URL show a built-in category illustration. In the Admin desk, expand **Manage product image URLs** and paste an HTTPS Cloudinary image URL to replace an illustration with a product photo.

## Server functions

Deploy the `/api` functions to Vercel. Add the Firebase Admin and Razorpay **test-mode** values from `.env.example` to Vercel's environment settings. Never put Admin SDK or Razorpay secret values in `VITE_*` variables or commit them.

The Admin desk requires a user document at `users/{uid}` whose `role` is manually set to `admin`. Admin APIs manage orders, dealer approvals, service requests, Cloudinary image URLs, and wholesale prices. The seed command creates an initial wholesale-price document for each active seeded product; admins can edit these prices later.

To enable the Admin desk, find your own account UID in Firebase Authentication → Users, open `users/{uid}` in Firestore, and change only `role` to `admin` and `status` to `active`. Then sign out and sign back in. Never expose a service-account key in the browser.

For notifications, configure EmailJS and TextBee values from `.env.example` in Vercel. The EmailJS template should accept `to_email`, `to_name`, `message`, `order_id`, `order_status`, `order_total`, `booking_id`, `service_status`, and `customer_name`. TextBee also needs an online Android gateway device. Customers add their contact number in Account; notification delivery warnings are shown if a provider is not configured or delivery fails.

## Android app

The Capacitor Android project is in `android/`.

1. In Firebase, add an Android app with package name `com.pureflow.store` and download its `google-services.json`.
2. Put that file at `android/app/google-services.json`. It is ignored by Git; do not commit it.
3. Run `npm run android:sync` to build the web app and sync Capacitor.
4. To build a debug APK on Windows, run `cd android` and then `.\gradlew.bat assembleDebug`. The APK is at `android/app/build/outputs/apk/debug/app-debug.apk`.

Android Studio and the Android SDK are required. Push notifications additionally require Firebase Cloud Messaging configuration and the user must enable notifications from the app's Account screen.

## Checks

- `npm test` runs the server workflow and pricing tests.
- `npm run build` creates the production web build.
