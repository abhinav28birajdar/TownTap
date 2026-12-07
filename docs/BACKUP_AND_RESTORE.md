# Backup and restore

Create a TablesDB snapshot with `node scripts/backup.ts backups/marketplace.json` from a quiet environment. The output includes private application rows and ACLs. Store it encrypted in a directory restricted to authorized operators. Keep users and storage recovery exports separately.

Run `node scripts/restore.ts backups/marketplace.json` to validate the local format and reference graph. Restore into isolated staging with `--apply`, then run `scripts/validate-migration.ts` with the snapshot path and `--exact-counts`. The tool preserves available timestamps and refuses conflicting target rows. Snapshot restore uses individual writes and can be resumed against matching existing data.
