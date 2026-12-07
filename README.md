# TownTap

TownTap is a React Native marketplace for booking local services and ordering products from local businesses.

The active Expo application uses Appwrite Auth, TablesDB, Functions and Realtime. It includes business applications and approvals, team invitations, catalog management, booking and rescheduling, single-product checkout, order and delivery status, text messaging, in-app notices and purchase reviews. Native delivery tracking uses Expo Location and MapLibre with OpenFreeMap. See [known limitations](docs/KNOWN_LIMITATIONS.md) for release status.

## Run TownTap

1. Install Node.js 22 and run `npm ci` and `npm run appwrite:install`.
2. Follow the [Appwrite setup guide](docs/APPWRITE_SETUP.md) to configure a backend and copy the public variables from `.env.example`.
3. Run `npm run android` for an Android development build, `npm run ios` on macOS or `npm run web` to use the browser build.
4. Run `npm run typecheck:marketplace` and `npm run test:marketplace`. See [testing](docs/TESTING.md) for live and device checks.

## Engineering

- [Architecture](docs/ARCHITECTURE.md)
- [Production audit](docs/PRODUCTION_AUDIT.md)
- [Supabase migration](docs/MIGRATION_GUIDE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Release process](docs/RELEASE_GUIDE.md)
- [GitHub releases](https://github.com/abhinav28birajdar/TownTap/releases)
