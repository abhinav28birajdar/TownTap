# TownTap engineering report

## App and backend

The active Expo Router application connects to an isolated Appwrite Zero project. Staging provisioned one TablesDB database, 20 tables, a private media bucket, 36 catalog categories, the marketplace API and an hourly worker. The role-aware build includes verified account gates, business applications and approvals, invitations, services, products, bookings, stock reservation, cash payment methods, checkout, delivery assignments, chat, in-app notices and purchase reviews.

## Verified staging behavior

- Password sessions, verified-account enforcement, administrator approval and invitation access controls.
- Booking, overlapping slot rejection, rescheduling, cancellation and a fresh availability check.
- Checkout with server-owned prices, insufficient stock handling, delivery assignment, location access controls, delivery completion and completed-purchase reviews.
- An authorized customer received the persisted chat row over Appwrite Realtime.
- The 100-attempt booking test returned exactly one committed reservation, replayed the same reservation for a repeated request and rejected an unrelated account's reads and messages.

These tests used isolated staging accounts and records. The platform credential and live callback checks have separate requirements. Device GPS, push delivery and provider payment verification have separate test gates.

## Migration and release gates

The original Supabase configuration was preserved locally and the active route tree uses Appwrite. The reviewed-catalog converter, snapshot tools and migration guide are available. The connected Supabase account did not contain the configured TownTap project, and the configured endpoint could not be read from this environment. No production records were migrated. Historical transactions, identities and storage objects still require authorized source access and a reconciled cutover.

The Expo Android and web bundle export succeeded. A distribution key, matching signing fingerprint, a verified upgrade path and physical-device validation are required for production APK and AAB release. The GitHub API rate-limited release history access. The release workflow creates verified release-candidate assets when its protected inputs and release checks are available.

The dependency audit reported unresolved advisories. See [known limitations](KNOWN_LIMITATIONS.md) for feature gaps and [release requirements](RELEASE_GUIDE.md) for the remaining launch gates.

## Cost and ownership

The subsequent source update adds multi-item checkout, nearby search, saved businesses, profile editing, sign-in device controls, Android push registration and receipt handling, public catalog caching, business activity counts and administrator decision history. The earlier staging smoke tests predate these changes. The source was pushed to the `towntap-marketplace` branch. The updated schema and device workflows still require validation on the permanent project. GitHub returned an empty release list when checked on December 7, 2026.

The Appwrite Zero staging resources were created on a free plan. No paid infrastructure was activated. The project pauses at the end of its active window and requires an owner to claim it to keep the environment. Confirm paid integrations and commercial provider terms separately before launch.
