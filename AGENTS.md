# TownTap engineering

Use edition 2 of the owner-supplied TownTap Autonomous Master Prompt as the product brief. Section numbers map to the [implementation tracker](docs/IMPLEMENTATION_TRACKER.md). The active Expo Router application lives under `marketplace/`. Put privileged mutations in the Appwrite function under `appwrite/functions/marketplace-api/` and update `appwrite/schema.json` before deploying changes. Legacy Supabase files are migration inputs.

Run `npm run typecheck:marketplace`, `npm run test:marketplace` and `npm run lint`. Live tests need an isolated authorized project. Keep secrets outside tracked files. Preserve the original Android signing identity. See [handoff](docs/AGENT_HANDOFF.md) and [release gates](docs/RELEASE_CHECKLIST.md).
