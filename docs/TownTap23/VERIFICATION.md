# TownTap 23 verification

Internal Android preview from the [Expo build](https://expo.dev/accounts/abhinav28birajdar/projects/TownTap/builds/816de6c3-67d5-41d5-a4f6-39c97dc48f8e). Only master is active. Admin changes are excluded. The permanent Appwrite deployment remains unchanged. The release is pending.

## Results

| Check | Result |
| --- | --- |
| Marketplace | 151 passed, 0 failed, 5 skipped for isolated staging |
| Jest | 60 passed in four suites |
| TypeScript | Mobile and Appwrite scripts passed |
| Lint | Expo and strict marketplace checks passed |
| Expo exports | Android, iOS and web passed from the workspace and a clean installation |
| Expo Doctor | 17 of 18 passed. React Native Directory lacks a New Architecture result for react-native-appwrite |
| Dependency audits | Zero reported production dependency vulnerabilities in the final mobile and function lockfiles |
| Appwrite provisioning | Dry plan for 67 tables, a private bucket and 36 seed categories |
| Browser | Five local fixture runs passed. Coverage includes role choice, checkout, activity, applications, permission editor, ledger, map markers, GPS failure and city fallback |
| Provider checks | Local signed-event and payment adapter tests passed. No charge, external push, live provider login, OTA publication or production migration was performed |
| Containers | Docker was unavailable on the verification host. The container image and scheduled operations need a separate run |

Expo received the preview before the tar and ua-parser-js dependency updates. The post-update source maps contained neither module in the mobile bundles. The repository includes refreshed package notices. Build a fresh candidate from the locked source before a store submission.

## Review of the 20 partial workflows

| ID | Current behavior | Release evidence still required |
| --- | --- | --- |
| 7 | The onboarding language persists. The common dictionary adds Hindi and Marathi controls | Review untranslated screens with native speakers |
| 24 | An appeal can be shared or sent through a configured support address | Verify the operator's monitored mailbox |
| 97 | Validate nonnegative line amounts, quantities, delivery, discounts, totals and net refunds | Seller-specific tax calculations require approved rules |
| 105 | Itemized statements before payment and dated cash or verified card receipts after payment | Seller supplies any statutory invoice |
| 147 | Notifications show references, payment filters, purchase or ticket links and related sections for general alerts | Test deep links and revoked access on a real push device |
| 178 | Provider list and unlink, with signed-in provider linking on configured web clients | Verify provider ownership and callback behavior. Native linking uses the web flow |
| 182 | Export allowlisted account fields, identity metadata, reviews, photo references and available payment history | Compare against populated staging accounts and ACLs |
| 184 | Track and withdraw deletion tickets with an outstanding transaction checklist | Operator identity, retention and final erasure review |
| 188 | Saved language and extra accessibility, payment, safety and navigation labels | Full translation audit |
| 216 | Privacy draft describes processors, location, push and payment metadata | Confirm processor list, contact and retention |
| 217 | Terms draft describes reservation and payment responsibilities | Obtain approved seller and customer terms |
| 218 | Cancellation text explains checkout and paid cancellations | Approve windows and exceptions |
| 219 | Return and refund text separates cash confirmation from card refunds | Approve eligibility and dispute procedures |
| 220 | Delivery guidance covers a missed attempt and return to the shop | Approve fee and coverage rules |
| 221 | Community guidance includes a private escalation path | Verify moderation and appeal handling |
| 261 | Shop closure pauses new requests and lists outstanding work in a private review ticket | Settle balances, review ongoing operations and authorize closure |
| 266 | Search loaded categories and select paths through multiple parent levels | Validate full seller taxonomy and long labels |
| 324 | History includes team profile updates and departure after assignment checks, shifts, tasks and assigned purchases | Verify real team permissions and historical coverage |
| 357 | Optional foreground speech uses updated server maneuvers with external navigation available | Field-test guidance, latency, GPS loss and route changes |
| 444 | Added guards to quotes, coupons, reviews, returns, messages, support reports, contacts, task assignment and checkout | Exercise OS back, app switches, deep links and remaining editors |

## Eleven setup and device checks

| ID | Required acceptance test |
| --- | --- |
| 21 | Configure Google and Apple. Check login, cancellation and rejected callbacks |
| 25 | Complete the hosted recovery link and confirm expired links fail |
| 153 | Crop, cancel and reselect camera and library images on Android and iOS |
| 179 | Enroll biometrics, test cancellation, resume, lock and sign-out on hardware |
| 190 | Revoke and restore each device permission, including background location |
| 202 | Upload and remove public review images and verify access from another account |
| 223 | Enable the store rating link only after verifying the public listing |
| 241 | Resubmit a rejected shop with documents and observe a real staging decision |
| 344 | Test courier document privacy, rejection and resubmission from two accounts |
| 422 | Turn off system location, return from settings and confirm manual search on hardware |
| 423 | Exercise GPS timeout, stale fixes, invalid coordinates and manual pin placement on hardware |

## Five live scenarios

Both free Appwrite project slots were occupied and no separate authorized project and session fixtures were supplied. The staging guard excluded the permanent project. No existing project was repurposed. The five planned cases are concurrent booking and replay, receipt and refund permissions, chat reconnect and read state, booking lifecycle, and last-unit purchase with delivery and revocation. Run the [protected validation workflow](../../.github/workflows/backend-validation.yml) on master with a separate staging project after [provisioning](DEPLOYMENT.md).
