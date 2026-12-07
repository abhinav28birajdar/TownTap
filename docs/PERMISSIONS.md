# Permissions

Public catalog tables grant table-level read access. Private tables use row security with an empty table permission list. Client accounts have no direct writes to marketplace tables. Booking and order reads are limited to participants and the administrator label. Active assigned delivery partners can read their orders and latest location. Conversations are visible only to the customer and business owner.

Staff and managers accept invitations before accessing business records. Server-side reads and status changes verify business membership on each request. Staff refresh events carry a business ID and omit booking details. The API function requires a current verified account. Permissions on the storage bucket start empty.

Run a two-account staging test before launch. Verify direct reads, API responses, writes and subscriptions for both allowed and disallowed accounts. See [Appwrite row permissions](https://appwrite.io/docs/products/databases/tablesdb/rows) and [the staging checklist](TESTING.md).
