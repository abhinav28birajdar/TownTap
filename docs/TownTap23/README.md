# TownTap 23 release guide

This release is for internal evaluation. The Android preview connects to the existing permanent Appwrite project. Keep synthetic traffic on a separate staging deployment. The preview contains the account, map, receipt and settings changes. Payment and reminder features require a matching backend. The project owner still needs to approve the store release.

| Guide | Use it to |
| --- | --- |
| [Architecture](ARCHITECTURE.md) | Trace the mobile app, tables and three functions |
| [Setup](SETUP.md) | Reproduce the local build and test plan |
| [Environment](ENVIRONMENT_VARIABLES.md) | Separate mobile settings, server keys and staging fixtures |
| [API](API_DOCUMENTATION.md) | Integrate the new requests |
| [Payments](PAYMENT_INTEGRATION.md) | Validate Stripe in an isolated project |
| [Notifications](NOTIFICATION_SYSTEM.md) | Test delivery, reminders and device preferences |
| [CI and updates](CI_CD.md) | Review checks and publish a compatible update |
| [Deployment](DEPLOYMENT.md) | Provision, validate, roll out and roll back |
| [Security](SECURITY.md) | Review access boundaries and incident handling |
| [Recovery](BACKUP_AND_RECOVERY.md) | Encrypt and validate database exports |
| [Release evidence](VERIFICATION.md) | Check the 31 requested items and the five live cases |
