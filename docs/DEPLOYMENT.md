# Deployment

Plan separate development, staging and production projects. Provision Appwrite with [the setup guide](APPWRITE_SETUP.md), set public Expo variables, and deploy both functions. Test native development builds with `npm run android` or `npm run ios` on macOS. Use `npx expo export --platform web` for a separately hosted web application. Configure the hosting service to serve the app for the account callback route.

Only use release-signing credentials through the protected CI environment. Preserve any existing distribution signing key and package ID. The current prebuild package ID is `com.towntap.app`, which must be confirmed against prior distribution before publishing.
