# Testing

Run `npm run typecheck:marketplace` and `npm run test:marketplace`. Unit tests cover slot overlap, transition authority and input checks. The integration test requires `TOWNTAP_RUN_STAGING=1`, a staging endpoint and project, a dedicated live service ID, five verified test customer session secrets supplied via the environment, and an unoccupied future UTC time. The GitHub staging workflow names these inputs and launches 100 attempts. The test checks the single winner, idempotent replay and a denial for an unrelated account.

Before release, manually run account verification and recovery, business approval, role invitations, order fulfillment, cancellation and rescheduling on Android and iOS. Use two devices to observe booking, chat, delivery GPS and notification updates. Disconnect and reconnect one device, test permissions denied, and verify sharing stops on completion and logout. Keep payment and push tests separate from the offline payment and in-app notification flows.

Record device model, OS, permissions, app build and outcome. Treat storage upload, physical background GPS, the source data import, provider credentials, and release signature as separate test gates.
