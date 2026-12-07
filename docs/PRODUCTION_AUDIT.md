# TownTap production audit

The checkout contains an Expo SDK 54 React Native app with TownTap artwork, customer and business layouts, administrative screens, Supabase service modules, SQL schemas and three Jest suites. The checkout has no generated Android or iOS project. The Expo application had no Android package or iOS bundle identifier and contained template EAS ownership fields.

## Release blockers

- The existing router exposes incomplete, overlapping and sometimes simulated workflows. Several directories have multiple dynamic routes at the same level. The existing auth flow includes demo access.
- 221 files in application directories reference Supabase. The checkout includes several historical SQL schema definitions. A live schema inventory and data export are required to identify the authoritative source before cutover.
- `.env` is tracked and contains legacy public client settings. Replace the tracked file with a placeholder-only template and review key exposure separately before release.
- The checkout has no configured Appwrite endpoint or project. Booking, private row permissions, realtime reconnect and concurrent stock changes require tests against a provisioned staging instance.
- Production signing, verified release artifacts, device tests and provider credentials have not been established by the checkout audit.

The first Appwrite route tree prioritizes verified accounts, marketplace listings, business approval, bookings, orders and private updates. The existing route tree and SQL remain available as migration inputs. Only routes in the active tree are included in the default build.
