# Architecture

The app enters through `marketplace/routes`. Customers and business operators share an Appwrite identity. The onboarding choice changes the initial workspace. The server verifies email, identity, role, assignments and business status independently for privileged actions.

| Component | Responsibility |
| --- | --- |
| Expo Router and React Query | Navigation, current rows, reconnect, pagination and display preferences |
| Appwrite TablesDB and Realtime | Row permissions, transactions, live changes and durable notifications |
| marketplace-api | Authenticated mutations, holds, inventory, messaging, payments and closure requests |
| marketplace-media | Short-lived media tickets, image conversion, signed Stripe events and a read-only health check |
| marketplace-worker | Scheduled retention, push receipts, reminders and queued restock and offer notices |
| Stripe test account | Card collection in PaymentSheet, payment state and card refunds |

A booking hold occupies slots before confirmation. A pending cash request can begin checkout. A transition guard and an Appwrite transaction reserve its payment method. Provider calls happen outside transactions. A server read of the intent confirms the booking and records history atomically. Duplicate provider events use a private event ID. The worker checks the latest booking before queuing reminders.

A delivery pin is independent from the address. An active courier can opt into location sharing. Fresh positions may request a route from the server. On the driver screen, spoken directions use the first distance and next maneuver. Leaving the screen or backgrounding the app stops speech. Delays and stale locations require external navigation.
