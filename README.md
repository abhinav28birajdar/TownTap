<p align="center">
  <img src="assets/images/town-icon.png" alt="TownTap" width="96" height="96">
</p>

<h1 align="center">TownTap</h1>

<p align="center">Find local shops, book services, and order products for pickup or delivery.</p>

Customers can browse nearby businesses, message sellers, and follow orders in real time. Business owners can manage listings, bookings, inventory, and staff in the same app.

## Build 23

[Release checks and setup](docs/TownTap23/README.md) · [Workflow review](docs/TownTap23/VERIFICATION.md) · [Expo Android build](https://expo.dev/accounts/abhinav28birajdar/projects/TownTap/builds/816de6c3-67d5-41d5-a4f6-39c97dc48f8e)

This internal preview adds the new TownTap icon, itemized statements, more Hindi and Marathi controls, searchable category paths and spoken route cues. The updated server adds appointment reminders and test-only Stripe checkout. It needs isolated staging verification before deployment.

![Build 23 showing customer and business onboarding, the shop list and nearby map](showcase/towntap-23.png)

These mobile-width screenshots use local test accounts, shops and coordinates.

## App preview

Choose **Shop & book** to start as a customer or **Run a business** to open the business application. You can switch workspaces from the same account. Selling and team permissions depend on approval and membership.

### Light mode

![TownTap in light mode showing both signup paths, local discovery and the interactive shop map](showcase/towntap-light.png)

### Dark mode

![TownTap in dark mode showing the customer home, business dashboard and account settings](showcase/towntap-dark.png)

### Delivery and returns

![TownTap build 20 showing a courier offer, a shop return and cash settlement](showcase/towntap-workflow.png)

### Customer activity and team access

![TownTap build 22 showing customer activity, a delivery application and the manager permission editor](showcase/towntap-team.png)

These phone mockups use screenshots from TownTap running in Expo Web at 390 × 844 with sample accounts and shops. Map tiles by [OpenFreeMap](https://openfreemap.org/), design and data from [OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

## Android installation

The owner can build an internal, standalone **TownTap** APK with `eas build --platform android --profile preview --freeze-credentials`. The preview profile uses the registered `com.towntap.app` package, the existing remote keystore and the public connection settings for the permanent TownTap backend. Its accounts and data are live. Do not run test fixtures against this build. An internal build does not require a Metro server.

Download the finished APK from the authenticated Expo build page. Check the signing certificate, application ID and version code before installation. A previous app with a different package ID will appear separately on Android. If Android reports a signing conflict, preserve local data and check the previous certificate before removing anything.

The current preview uses email codes and in-app updates. Device push and password recovery require the corresponding platform and hosted callback configuration. Verify the deployed backend version and test on isolated staging before making a public release.

TownTap supports cash on service, pay at store and cash on delivery. A refund approval records the decision. The business and customer arrange the cash return directly.

## Workspaces

| Who | Available with the matching Appwrite deployment |
| --- | --- |
| Customers | Explore shops on the map, request a restock alert, book a professional, attach reference photos, follow a shared home visit and download a cash receipt. |
| Business owners | Prepare storefront photos privately, set manager permissions, review delivery applications, filter the team calendar and reconcile recorded cash. |
| Staff | Check the schedule, update assigned tasks, chat with the customer and share an active home visit from the foreground. |
| Couriers | Apply from a shop, accept an invitation, submit verification documents, follow route steps and confirm pickup, handoff and earnings. |

Cash receipts, courier settlements and refund confirmations record offline exchanges. TownTap does not move funds. Private delivery ratings are visible to the buyer, courier and business owner. Product and service reviews and their attached photos are public.

The optional biometric lock is local to the device. Enroll a fingerprint or face in the device settings before enabling it in **Profile → Security**. Sign-in history needs the new function. Google and Apple buttons appear only for providers listed in `EXPO_PUBLIC_SOCIAL_PROVIDERS` after the matching Appwrite provider and callback setup. Test each enabled provider on the installed app.

### Using the new features

- In **Explore**, select **Map** to browse pinned shops. **Use my location** can check the device while offline. Search by area when GPS is unavailable. Map tiles require network access.
- In **Notifications**, enable promotions for coupon alerts from saved shops. Disable them at any time. Individual device delivery also requires push registration.
- In **Profile → My activity**, filter recent orders, bookings, refunds and support tickets. On a purchase, check the recorded total before printing a statement or receipt. Sellers provide statutory tax invoices.
- In **Business → Manage business → Team**, review courier applications or expand a manager to set permissions. A courier needs an approved verification before accepting new work, including members invited before this update.
- In **Earnings**, load all pages for the reporting period. The owner’s ledger deducts cash refunds confirmed by buyers and courier payments recorded as paid. Check pending refunds separately.
- During a home appointment, the assigned professional can start or stop sharing. Only the customer on that booking can retrieve the pin. Leaving the screen or moving the app to the background stops updates. Pins expire after 90 seconds.

## Running the marketplace

Develop, build and release from [`master`](https://github.com/abhinav28birajdar/TownTap/tree/master). The [`main`](https://github.com/abhinav28birajdar/TownTap/tree/main) branch stores a source snapshot. It has no separate release process.

The active Expo Router entry points live in `marketplace/routes`. Use Node 22.18+ with the lockfiles, run `npm ci` and `npm run appwrite:install`, then start the web app with `npm run web`. The mobile app uses a custom development build. Use `npm run android` on an Android development machine or `npm run ios` on macOS with Xcode.

Set the public endpoint and project ID from `.env.example` for an authorized development project, or use the development connection screen. Keep server keys and test sessions outside the Expo environment. For an empty project, `npm run appwrite:setup` and `npm run appwrite:seed` show the provisioning plans by default. Run live acceptance tests only on isolated staging.

Discovery groups public services, products and ratings by shop. Category and latitude narrow the server query. Search, opening hours, price and rating filters apply to loaded pages. Load more shops to extend the results. The schedule follows the booking API’s Asia/Kolkata calendar.

## Backend requirements

Build 23 is an internal preview. The backend advertises `workflows` and `advanced` capabilities. Earlier deployments keep their existing purchase and delivery flows. New server features require the corresponding schema, API, worker and media deployment. The production project has not been upgraded as part of this preview.

Use the matching `appwrite/schema.json` and `marketplace-api` function for delivery conversations, handoff codes, team availability and photo attachments. Verify the schema changes, file permissions and function together on isolated staging before upgrading the permanent project.

For delivery route estimates, configure `TOWNTAP_ROUTING_ORIGIN` on the function with the HTTPS origin of a trusted OSRM service. The fallback shows a straight-line distance. Enable `EXPO_PUBLIC_SMS_VERIFICATION=1` only after configuring and testing an SMS provider.

### Staging verification

The [Appwrite validation workflow](.github/workflows/backend-validation.yml) runs on `master` with the protected `staging` environment. Use a separate Appwrite Cloud project. Provisioning applies the schema twice, seeds categories and deploys all three functions. Configure the private media origin and check file permissions before testing.

The **all** operation runs five live tests in sequence. Supply two separate free appointment slots using UTC timestamps with milliseconds on 15-minute boundaries. Reserve one for competing booking attempts and one for the full booking journey. Use independent verified sessions, one available approved courier, a product with exactly one unit, a completed cash order without a receipt and a separate chat order. The operation consumes these fixtures. It checks the environment and session inputs before starting. Individual operations remain available.

Run `node scripts/mobile-notices.cjs` after installing the locked production dependency graph to refresh the in-app package inventory. Review third-party notices, operator policies, social sign-in callbacks, account recovery and real device behavior before distribution.

## Checking a release

Run `npm run typecheck:marketplace`, `npm run test:marketplace`, `npm run lint`, `npx eslint marketplace --max-warnings 0` and `npm test -- --runInBand --watchAll=false`. Skipped staging tests require separate verification. Exercise booking concurrency, customer and seller access, payment records, chat and delivery with independent sessions.

Use the protected mobile workflows for distribution builds. They check the public Appwrite target against the approved project, the Expo project UUID and the HTTPS account callback. Verify both platform link files, push credentials and the original signing certificate. The Android workflow rejects unnecessary permissions in the compiled APK. Install and test the exact signed candidate on physical devices before promotion.
