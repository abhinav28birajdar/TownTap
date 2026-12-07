# Troubleshooting

- When TownTap shows its setup screen, set both public Appwrite variables and restart Expo.
- For sign-in or email errors, check the registered platform, public endpoint, account callback origin and deployed callback page.
- If a list cannot refresh, confirm the database ID and that the corresponding table and indexes were provisioned. Check the current account's read permissions.
- If realtime repeatedly reconnects, verify the network allows secure WebSockets and the app has an active session. Refreshing from another account requires a new session.
- For Android builds, use the installed SDK and a supported JDK. Re-run Expo prebuild after changing native plugins.
- For location errors, confirm delivery assignment, foreground or background OS permission and the availability of the Appwrite API function.
