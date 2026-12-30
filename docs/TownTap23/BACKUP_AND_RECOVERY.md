# Backup and recovery

Use a private machine, a restricted output directory and a read-only server credential where possible. Keep the backup key separately in protected storage. The production backup command requires TOWNTAP_BACKUP_KEY before reading records. Staging also supports historical plain snapshots. Set the key there for encrypted rehearsals.

```sh
node scripts/backup.ts /private/exports/unique-filename.json
node scripts/restore.ts /private/exports/unique-filename.json
```

The first command writes a new file with exclusive creation. The encrypted format uses AES-256-GCM with a fresh nonce. The second decrypts and checks shape, row IDs, references, slot ownership and payment consistency. It makes no writes. An invalid key or damaged file fails verification.

The export reads pages sequentially. Quiesce writes or use the provider's consistent backup facility when a single point in time is needed. This tool covers TablesDB rows and their ACLs. Device credentials and pending push jobs are excluded. Arrange separate protection for authentication, private storage, deployment settings and key recovery. Confirm the operator's backup frequency, retention and recovery targets. A schedule has not been activated.

For an authorized disposable and sanitized staging export only, prepare an empty staging project and matching schema. Run validation first, then `node scripts/restore.ts /private/exports/fixture.json --apply` with the isolated staging environment. Verify row counts, relationships, denied access and read-only application behavior. Keep provider credentials disconnected during the exercise. Never import live user records into a test project. Document elapsed recovery time, missing data and any manual remediation.
