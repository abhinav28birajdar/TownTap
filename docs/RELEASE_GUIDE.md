# Release guide

The release-candidate workflow accepts an `-rc.N` tag string, checks the Expo version, builds an APK and AAB, verifies the distribution certificate and emits checksums. It uploads CI artifacts for review. The protected environment needs the authorized Appwrite public settings, an HTTPS account callback, the existing signing keystore and passwords, and the expected SHA-256 signing fingerprint.

Before a GitHub release, confirm the remote release history, app identifiers, version code and installation upgrade behavior. Validate staging, run physical-device and security checks, review policy drafts and confirm that any advertised provider integrations operate. Use a verified candidate to prepare a draft release. Publish a stable release only when acceptance criteria are met.
## Android credentials and permanent backend

Set `ANDROID_APPLICATION_ID` to the package of the previously distributed app and `ANDROID_VERSION_CODE` above its version code. The protected `android-release` job publishes the signed artifacts as a prerelease after the signing and verification job succeeds.

Use the existing TownTap distribution key. In the GitHub environment `release-signing`, set secrets `ANDROID_RELEASE_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` and `GOOGLE_SERVICES_JSON_BASE64`. Set variables `ANDROID_RELEASE_CERT_SHA256`, `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `TOWNTAP_ACCOUNT_CALLBACK_URL` and `EXPO_PROJECT_ID`. Verify the Android package against the previously distributed application before signing. Configure the Firebase v1 service account in the matching Expo project's Android credentials.

For a permanent Free Appwrite project, register the Android package and web callback hostname in the Appwrite Console. In the GitHub environment `production-backend`, configure variables `APPWRITE_ENDPOINT` and `APPWRITE_PROJECT_ID` and secret `APPWRITE_SERVER_API_KEY` with provisioning and deployment scopes described in APPWRITE_SETUP.md. The manual backend deployment workflow provisions the schema, seeds the service taxonomy and activates the functions. Check physical-device delivery and receipt processing before publishing Android binaries. The iOS workflow is manual and requires an Apple distribution identity and ad-hoc provisioning profile.

