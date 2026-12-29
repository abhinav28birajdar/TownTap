<p align="center">
  <img src="assets/images/town-icon.png" alt="TownTap" width="96" height="96">
</p>

<h1 align="center">TownTap</h1>

<p align="center">Find local shops, book services, and order products for pickup or delivery.</p>

Customers can browse nearby businesses, message sellers, and follow orders in real time. Business owners can manage listings, bookings, inventory, and staff in the same app.

## Android installation

The owner can build an internal, standalone **TownTap** APK with `eas build --platform android --profile preview --freeze-credentials`. The preview profile uses the registered `com.towntap.app` package, the existing remote keystore and the public connection settings for the permanent TownTap backend. Its accounts and data are live. Do not run test fixtures against this build. An internal build does not require a Metro server.

Download the finished APK from the authenticated Expo build page. Check the signing certificate, application ID and version code before installation. A previous app with a different package ID will appear separately on Android. If Android reports a signing conflict, preserve local data and check the previous certificate before removing anything.

The current preview uses email codes and in-app updates. Device push and password recovery require the corresponding platform and hosted callback configuration. Verify the deployed backend version and test on isolated staging before making a public release.

TownTap supports cash on service, pay at store and cash on delivery. A refund approval records the decision. The business and customer arrange the cash return directly.

## Running the marketplace

The active Expo Router entry points live in `marketplace/routes`. Use Node 22.18+ with the lockfiles, run `npm ci` and `npm run appwrite:install`, then start the web app with `npm run web`. The mobile app uses a custom development build. Use `npm run android` on an Android development machine or `npm run ios` on macOS with Xcode.

Set the public endpoint and project ID from `.env.example` for an authorized development project, or use the development connection screen. Keep server keys and test sessions outside the Expo environment. For an empty project, `npm run appwrite:setup` and `npm run appwrite:seed` show the provisioning plans by default. Run live acceptance tests only on isolated staging.

Discovery groups public services, products and ratings by shop. Category and latitude narrow the server query. Search, opening hours, price and rating filters apply to loaded pages. Load more shops to extend the results. The schedule follows the booking API’s Asia/Kolkata calendar.

## Checking a release

Run `npm run typecheck:marketplace`, `npm run test:marketplace`, `npm run lint`, `npx eslint marketplace --max-warnings 0` and `npm test -- --runInBand --watchAll=false`. Skipped staging tests require separate verification. Exercise booking concurrency, customer and seller access, payment records, chat and delivery with independent sessions.

Use the protected mobile workflows for distribution builds. They check the public Appwrite target against the approved project, the Expo project UUID and the HTTPS account callback. Verify both platform link files, push credentials and the original signing certificate. The Android workflow rejects unnecessary permissions in the compiled APK. Install and test the exact signed candidate on physical devices before promotion.
