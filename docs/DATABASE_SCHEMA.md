# Database schema

`appwrite/schema.json` defines the current tables, typed columns and indexes. `scripts/setup-appwrite.ts` provisions the database, checks the table permissions and waits for indexed columns to become available.

Catalog uses `categories`, `businesses`, `services`, `products` and `reviews`. `business_private` contains applications and owner references. `business_invites` and `business_members` hold business-scoped roles. `bookings`, `slot_locks` and `availability` store appointments, lock intervals and public refresh versions. `orders` holds single-product purchases. The remaining tables hold private messages, notices, delivery coordinates, staff refresh signals, audit events and concurrency guards.

Prices are integer paise. Store canonical timestamps in UTC and display them in the viewer's local time. See [Permissions](PERMISSIONS.md) for visibility and access controls.
