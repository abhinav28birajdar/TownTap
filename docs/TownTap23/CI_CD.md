# Build and update automation

Code changes go to master. Existing CI checks Expo compatibility, types, tests, schema planning and lint. [Staging validation](../../.github/workflows/backend-validation.yml) requires a protected staging environment and manual dispatch. Production releases have their own checks.

[Android updates](../../.github/workflows/towntap-update.yml) are manual and limited to master, staging and internal preview. Set the approved runtime variable, require environment review and store the Expo token only on that environment. The workflow controls the target, exports the bundle before loading the publishing token and uploads the checked directory. The workflow exports the baseline Appwrite configuration. Use a matching build profile for optional integrations. Do not publish this baseline over a client that depends on additional public settings.

A build checks on startup, launches from its cache and applies compatible updates on a later launch. Settings can fetch an update and restart after changes are saved. Test interrupted download, offline launch and rollback on staging. Keep the last working update group. Republish a known good compatible update on the affected channel when necessary. Check [Expo's deployment guide](https://docs.expo.dev/eas-update/getting-started/) before publishing.

Bump the explicit native runtime and create a new signed binary when changing native libraries, config plugins, application links, permissions, launch icons or other native behavior. A JavaScript update cannot install those changes. No OTA publication is part of this preview.
