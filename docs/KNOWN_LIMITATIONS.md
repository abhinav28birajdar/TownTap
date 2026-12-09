# Known limitations

The Appwrite marketplace models one scheduling resource per business. Bookings require business confirmation. Product checkout supports a cart of up to twelve distinct products from one business and persists line-item prices. Staff and managers receive scoped refresh signals. Account recovery requires a registered HTTPS callback.

The legacy Supabase screens and SQL remain available for migration and review. Historical operational and financial data require a reconciled migration. Account deletion, resource calendars, advanced analytics, product variants, media upload, calling, online payments, refunds, settlements, routing, offline persistence and wider admin tooling remain unfinished.

Account export (profile, purchases, bookings, saved shops, notices, sent messages and business memberships or applications), guest discovery, nearby search, private saved businesses, business profile editing, message editing and deletion, and multi-item checkout require validation on the permanent backend. The Android code registers push devices and queues generic notifications for the Expo Push Service. Production delivery and receipt processing require Firebase credentials in Expo, a configured Android build and a real device. The temporary project's deployment window ended. No subsequent changes have been deployed there.

Production readiness depends on a successful deployment and staging validation, native device coverage, dependency advisory remediation and authorized signed builds.
