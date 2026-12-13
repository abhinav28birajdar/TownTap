# Verification report

On 2026-12-13 the Windows checkout was tested against the source changes following remote baseline `c99510a`.

| Command or check | Result |
|---|---|
| `npm run test:marketplace` | Exit 0. Six domain tests passed. The cash receipt and booking concurrency integration tests both skipped because live staging was unavailable. |
| `npm run typecheck:marketplace` | Exit 0. |
| `node --check appwrite/functions/marketplace-api/index.mjs` | Exit 0. |
| `node scripts/setup-appwrite.ts` | Exit 0 in plan mode. One database, 23 tables and one private bucket. No cloud resources created. |
| Production configuration | GitHub environment metadata showed zero variables and zero secrets in production-backend, release-signing and android-release. |
| Migration, signed install/upgrade, physical-device realtime and FCM | NOT_RUN. See [blockers](BLOCKERS.md). |

The cash acceptance test at `tests/marketplace/cash-staging.test.mjs` requires a fresh completed staging cash order and three separate authenticated staging accounts. It checks authorization, concurrent collection, retry behavior, stored state and notification count. Enable it with `TOWNTAP_RUN_CASH_STAGING=1` only in the designated staging project.

## Refund and support update

On 2026-12-13 the Windows marketplace typecheck and marketplace ESLint passed. Eight domain tests passed. Two isolated Appwrite tests skipped, including the cash fixture which now covers refund submission and owner decisions. The provisioning plan lists 25 tables. Repository-wide lint reported 57 errors and 670 warnings. Live ticket delivery, refund notifications, native install, signing and distribution remain unverified.
