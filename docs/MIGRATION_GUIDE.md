# Migration guide

1. Take an encrypted Supabase export and inventory the live schemas, auth identities, storage objects, payment history and active appointments.
2. Use the supported Appwrite migration to move accounts and files into a staging project, then validate matching account IDs. For users who cannot sign in after a migration, use verified account recovery. Review admin assignments separately. [Appwrite migration documentation](https://appwrite.io/docs/advanced/migrations)
3. Export the reviewed `categories`, `businesses` and `services` arrays to a private JSON file. Explicitly mark reviewed listings with `approved_for_appwrite: true`. Review validity of categories, currency, prices and appointment durations before conversion.
4. Run `node scripts/migrate-supabase.ts reviewed-catalog.json catalog-snapshot.json`, preview with `node scripts/restore.ts catalog-snapshot.json` and apply to staging after verifying identity references.
5. Use `node scripts/validate-migration.ts catalog-snapshot.json --exact-counts` against an empty target to reconcile row values, permissions, IDs and timestamps. Run the staging test matrix before redirecting clients.

The conversion script covers the catalog. Historic bookings, reviews, conversations, customer profiles and financial records need an additional reconciled import. Keep the source available and make a cutover and rollback plan before disabling it.
