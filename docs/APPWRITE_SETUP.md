# Appwrite setup

Use a dedicated staging Appwrite project before connecting production data. Register Android and iOS with the bundle ID `com.towntap.app`. Register the web host separately. Configure an HTTPS address for TownTap's `/account-callback` route and set it as `EXPO_PUBLIC_ACCOUNT_CALLBACK_URL`. Register the callback host with Appwrite. A deployment must serve the Expo application on that route.

Copy `.env.example` to `.env` and set the public endpoint and project ID. Use server-only environment variables `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, and `APPWRITE_SERVER_API_KEY` in the shell that provisions Appwrite. Limit provisioning access to the resources being created and revoke temporary keys when finished. Keep these values out of the Expo environment file.

```sh
npm ci
npm run appwrite:install
npm run appwrite:setup
npm run appwrite:setup -- --apply
npm run appwrite:seed -- --apply
node scripts/deploy-appwrite.ts
npm start
```

Use Appwrite CLI 28.1 or newer for per-environment config files. Link the CLI to the authorized project and verify its target before deployment. Compare both function definitions in `appwrite.config.json` with the deployment settings. For a custom database ID, set `TOWNTAP_DATABASE_ID` in both deployed functions and the provisioning shell, and `EXPO_PUBLIC_APPWRITE_DATABASE_ID` in Expo. Set `GEOAPIFY_API_KEY` on the API function to enable address suggestions.

Assign the `towntapadmin` Appwrite user label to an approved operator through privileged administration. Confirm business applications from the Approvals view. Verify the scheduled worker has empty execute permissions. See the [Appwrite CLI installation guide](https://appwrite.io/docs/tooling/command-line/installation).
