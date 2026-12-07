# TownTap security

Report a security issue privately using the repository's security reporting features or contact the maintainer directly. Include the affected version, conditions and observed impact. Keep customer information, private keys and session credentials out of reports.

The active app uses Appwrite account authentication and read-only client access to authorized records. Privileged mutations run through Appwrite Functions with verified caller identity. See [the permission model](docs/PERMISSIONS.md) and [staging verification](docs/TESTING.md).
