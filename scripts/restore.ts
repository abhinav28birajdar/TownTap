import { adminConnection } from './appwrite-admin.ts';
import { excludedDeliveryTables, readSnapshot, restoreSnapshot } from './snapshot.ts';

const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/restore.ts <snapshot.json> [--apply]');
const snapshot = await readSnapshot(input);
for (const table of excludedDeliveryTables) {
  if (snapshot.tables[table]) console.log(table + ' excluded from staging restore (' + snapshot.tables[table].length + ' rows).');
}
for (const [table, records] of Object.entries(snapshot.tables)) if (!excludedDeliveryTables.has(table)) console.log(`${table}: ${records.length} rows`);
if (process.argv.includes('--apply')) {
  if (process.env.TOWNTAP_ENVIRONMENT !== 'staging') throw new Error('Restore is restricted to isolated staging.');
  console.log(`Created ${await restoreSnapshot(adminConnection(), snapshot)} rows.`);
} else {
  console.log('Validated snapshot. No writes performed.');
}
