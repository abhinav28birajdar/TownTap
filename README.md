<p align="center">
  <img src="assets/images/town-icon.png" alt="TownTap" width="96" height="96">
</p>

<h1 align="center">TownTap</h1>

<p align="center">Find local shops, book services, and order products for pickup or delivery.</p>

Customers can browse nearby businesses, message sellers, and follow orders in real time. Business owners can manage listings, bookings, inventory, and staff in the same app.

## App preview

Choose **Shop & book** to start as a customer or **Run a business** to open the business application. You can switch workspaces from the same account. Selling and team permissions depend on approval and membership.

### Light mode

![TownTap in light mode showing both signup paths, local discovery and the interactive shop map](showcase/towntap-light.png)

### Dark mode

![TownTap in dark mode showing the customer home, business dashboard and account settings](showcase/towntap-dark.png)

### Delivery and returns

![TownTap build 20 showing a courier offer, a shop return and cash settlement](showcase/towntap-workflow.png)

These phone mockups use screenshots from TownTap running in Expo Web at 390 × 844 with sample accounts and shops. Map tiles by [OpenFreeMap](https://openfreemap.org/), design and data from [OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

## Android installation

The owner can build an internal, standalone **TownTap** APK with `eas build --platform android --profile preview --freeze-credentials`. The preview profile uses the registered `com.towntap.app` package, the existing remote keystore and the public connection settings for the permanent TownTap backend. Its accounts and data are live. Do not run test fixtures against this build. An internal build does not require a Metro server.

Download the finished APK from the authenticated Expo build page. Check the signing certificate, application ID and version code before installation. A previous app with a different package ID will appear separately on Android. If Android reports a signing conflict, preserve local data and check the previous certificate before removing anything.

The current preview uses email codes and in-app updates. Device push and password recovery require the corresponding platform and hosted callback configuration. Verify the deployed backend version and test on isolated staging before making a public release.

TownTap supports cash on service, pay at store and cash on delivery. A refund approval records the decision. The business and customer arrange the cash return directly.

## Workspaces in build 20

| Who | Available with the matching Appwrite deployment |
| --- | --- |
| Customers | Ask a shop a question, compare variants, subscribe to restock alerts, choose service staff, reserve delivery windows and review individual purchases. |
| Business owners | Configure delivery fees and weekly availability, assign tasks, review courier documents, offer deliveries and track returns. |
| Staff | See scheduled work, update assigned tasks and message the customer during an active assignment. |
| Couriers | Accept or decline a request, navigate to pickup, confirm arrival and handoff, return failed deliveries and review earnings. |

Cash receipts, courier settlements and refund confirmations record offline exchanges. TownTap does not move funds. Private delivery ratings are visible to the buyer, courier and business owner. Product and service reviews and their attached photos are public.

The optional biometric lock is local to the device. Enroll a fingerprint or face in the device settings before enabling it in **Profile → Security**. Sign-in history needs the new function. Google and Apple buttons appear only for providers listed in `EXPO_PUBLIC_SOCIAL_PROVIDERS` after the matching Appwrite provider and callback setup. Test each enabled provider on the installed app.

## Running the marketplace

Develop, build and release from [`master`](https://github.com/abhinav28birajdar/TownTap/tree/master). The [`main`](https://github.com/abhinav28birajdar/TownTap/tree/main) branch stores a source snapshot. It has no separate release process.

The active Expo Router entry points live in `marketplace/routes`. Use Node 22.18+ with the lockfiles, run `npm ci` and `npm run appwrite:install`, then start the web app with `npm run web`. The mobile app uses a custom development build. Use `npm run android` on an Android development machine or `npm run ios` on macOS with Xcode.

Set the public endpoint and project ID from `.env.example` for an authorized development project, or use the development connection screen. Keep server keys and test sessions outside the Expo environment. For an empty project, `npm run appwrite:setup` and `npm run appwrite:seed` show the provisioning plans by default. Run live acceptance tests only on isolated staging.

Discovery groups public services, products and ratings by shop. Category and latitude narrow the server query. Search, opening hours, price and rating filters apply to loaded pages. Load more shops to extend the results. The schedule follows the booking API’s Asia/Kolkata calendar.

## Backend requirements

Build 20 is an internal preview. The new function advertises its features through the `workflows` capability. Connected to an earlier deployment, the app continues to use the existing purchase and delivery flows.

Use the matching `appwrite/schema.json` and `marketplace-api` function for delivery conversations, handoff codes, team availability and photo attachments. Verify the schema changes, file permissions and function together on isolated staging before upgrading the permanent project.

For delivery route estimates, configure `TOWNTAP_ROUTING_ORIGIN` on the function with the HTTPS origin of a trusted OSRM service. The fallback shows a straight-line distance. Enable `EXPO_PUBLIC_SMS_VERIFICATION=1` only after configuring and testing an SMS provider.

## Checking a release

Run `npm run typecheck:marketplace`, `npm run test:marketplace`, `npm run lint`, `npx eslint marketplace --max-warnings 0` and `npm test -- --runInBand --watchAll=false`. Skipped staging tests require separate verification. Exercise booking concurrency, customer and seller access, payment records, chat and delivery with independent sessions.

Use the protected mobile workflows for distribution builds. They check the public Appwrite target against the approved project, the Expo project UUID and the HTTPS account callback. Verify both platform link files, push credentials and the original signing certificate. The Android workflow rejects unnecessary permissions in the compiled APK. Install and test the exact signed candidate on physical devices before promotion.
