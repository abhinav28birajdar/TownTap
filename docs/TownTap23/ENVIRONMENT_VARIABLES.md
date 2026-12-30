# Configuration boundaries

| Scope | Setting | Purpose |
| --- | --- | --- |
| Mobile | EXPO_PUBLIC_APPWRITE_ENDPOINT, EXPO_PUBLIC_APPWRITE_PROJECT_ID | Approved API URL ending in /v1 and its exact project ID |
| Staging build | TOWNTAP_STAGING_PROJECT_ID | Independent check against accidentally using the permanent project |
| Mobile | EXPO_PUBLIC_EAS_PROJECT_ID, EXPO_PUBLIC_ACCOUNT_CALLBACK_URL | Registered Expo project and approved HTTPS recovery callback |
| Mobile | EXPO_PUBLIC_SOCIAL_PROVIDERS, EXPO_PUBLIC_SUPPORT_EMAIL | Comma-separated enabled providers and verified appeal address |
| Mobile | EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY | Optional test publishable key only |
| Mobile | EXPO_PUBLIC_STORE_LISTED | Set true only after checking the public Android listing |
| Server | TOWNTAP_MEDIA_ORIGIN, TOWNTAP_ROUTING_ORIGIN, GEOAPIFY_API_KEY | Media service, optional OSRM origin and optional address search |
| Server | TOWNTAP_PUSH_PROJECT_ID, EXPO_ACCESS_TOKEN | Exact Appwrite push opt-in and provider credential, if required |
| API and media functions | TOWNTAP_STRIPE_PROJECT_ID, STRIPE_MODE, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET | Isolated Stripe test project and server credentials |
| Provisioning | APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, APPWRITE_SERVER_API_KEY, TOWNTAP_ENVIRONMENT | Private deployment process only |
| Protected operations | TOWNTAP_BACKUP_KEY | 32 random bytes encoded as 64 hexadecimal characters in a secret manager |
| Protected updates | TOWNTAP_APPROVED_ANDROID_RUNTIME, EXPO_TOKEN | Native runtime approved for the selected environment and narrowly scoped Expo token |

The protected staging environment uses APPWRITE_STAGING_ENDPOINT and APPWRITE_STAGING_PROJECT_ID for its target and APPWRITE_PROJECT_ID for the permanent project guard. The [workflow](../../.github/workflows/backend-validation.yml) maps fixture IDs and private session secrets per step. Inspect [the preflight](../../scripts/staging-checks.mjs) before creating fixtures.

Every EXPO_PUBLIC value can be read from the app. Store secrets outside the repository, APK, build logs, screenshots and client environment. Use separate credentials for staging, deployment, backup and signing.
