# Architecture

The Expo Router entry point uses `marketplace/routes`. The active shell retains TownTap branding and creates one query cache and shared Appwrite Realtime connection per authenticated account. TablesDB serves public listings and authorized private records. Realtime invalidates affected queries and the client fetches persisted records after reconnect and foreground resume.

The marketplace API verifies the caller's JWT using Appwrite Auth and derives authority from the current account, the administrator label and private business membership rows. It uses an Appwrite dynamic key for mutations. Bookings acquire deterministic 15-minute locks for one resource per business. The same transaction commits the reservation, visibility update and notification. Checkout snapshots server prices and decrements stock in an atomic transaction. Location from the assigned courier is restricted to an out-for-delivery order.

The hourly worker removes expired rate buckets, old slot locks and staff refresh signals. The original legacy route tree, service modules and SQL remain migration inputs. See [Appwrite transactions](https://appwrite.io/docs/products/databases/tablesdb/transactions) and [Realtime authentication](https://appwrite.io/docs/apis/realtime/authentication).
