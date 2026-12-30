# Local setup

Use a supported Node 22.18+ or 24 installation, npm, Git and the Android SDK for native checks. Start on master in a clean checkout.

```sh
npm ci
npm run appwrite:install
npm run typecheck:marketplace
npx tsc -p tsconfig.appwrite-scripts.json
npm run test:marketplace
npm run lint
npx eslint marketplace --max-warnings 0
npm test -- --runInBand --watchAll=false
node scripts/setup-appwrite.ts
node scripts/seed-categories.ts
```

The last two commands print a plan. They make no writes. A normal marketplace test run skips five integration cases without protected fixtures. Review the skip count separately. See [deployment](DEPLOYMENT.md) before provisioning.

Supply only the approved development project's public values to Metro. Build the native app for MapLibre, biometric checks, PaymentSheet and update tests. Expo Go lacks parts of this native configuration.

For an isolated backend unit run, use `docker compose run --rm verify`. The container uses locked server dependencies, runs as the node user and requires no network at runtime. This container tests the Appwrite handlers. It does not provide a local Appwrite deployment or signing credentials.
