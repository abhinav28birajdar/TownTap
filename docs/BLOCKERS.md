# External dependencies

| Owner | Requirement | Scope and unblock action |
|---|---|---|
| Appwrite project owner | Permanent Free project | Create or select TownTap in the Appwrite console. Provide the public API endpoint and project ID. Configure the provisioning key privately using [Appwrite setup](APPWRITE_SETUP.md). Production deployment and live verification are blocked. |
| Android release owner | Original signing key, passwords, alias, known certificate fingerprint, package ID and higher version code | Set the names in [the release workflow](../.github/workflows/release.yml) in the release environment. Required to issue an installable update. |
| Firebase and Expo owner | Matching Firebase Android configuration, Expo project ID and FCM v1 credentials | Configure through Expo and the release environment. Verify delivery on a consenting Android device. |
| Data owner | Authorized source export and isolated restore target | Validate reconciliation and rollback before approving a production migration. |
| Apple team owner | Team and signing setup | iOS distribution deferred by owner. |
