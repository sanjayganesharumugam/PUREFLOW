# PureFlow

Mobile-first water purifier store built with React, Vite, Firebase, Vercel Functions, Razorpay test mode, and Capacitor.

## Run the web app

1. Copy `.env.example` to `.env.local` and fill in the Firebase **web app** values.
2. Enable Email/Password in Firebase Authentication and publish `firestore.rules`.
3. Install packages with `npm install`, then run `npm run dev`.

The storefront uses demo products until Firestore has product records. To seed the 50 demo records, add the Firebase Admin values from `.env.example` to `.env.local` and run `npm run seed:products`. Existing product records are not overwritten.

## Server functions

Deploy the `/api` functions to Vercel. Add the Firebase Admin and Razorpay **test-mode** values from `.env.example` to Vercel's environment settings. Never put Admin SDK or Razorpay secret values in `VITE_*` variables or commit them.

The Admin desk requires a user document at `users/{uid}` whose `role` is manually set to `admin`. Admin APIs manage orders, dealer approvals, service requests, Cloudinary image URLs, and wholesale prices. Approved dealers need a document in `wholesalePrices/{productId}` before they can check out.

For notifications, configure EmailJS and TextBee values from `.env.example` in Vercel. The EmailJS template should accept `to_email`, `to_name`, `message`, `order_id`, `order_status`, `order_total`, `booking_id`, `service_status`, and `customer_name`. TextBee also needs an online Android gateway device. Customers add their contact number in Account; notification delivery warnings are shown if a provider is not configured or delivery fails.

## Android app

The Capacitor Android project is in `android/`. Add the Firebase Android app with application ID `com.pureflow.store`, then place its `google-services.json` at `android/app/google-services.json` (the file is ignored by Git).

Run `npm run android:sync` to build the web app and copy it into Android. Use `npm run android:open` to open Android Studio and build an APK. Android Studio and the Android SDK are required. Push notifications additionally require Firebase Cloud Messaging configuration and the user must enable notifications from the app's Account screen.

## Checks

- `npm test` runs the server workflow and pricing tests.
- `npm run build` creates the production web build.
