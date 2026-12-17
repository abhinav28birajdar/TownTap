import { adminConnection, rows } from './appwrite-admin.ts';
import { compareRow, readSnapshot, stagingSnapshot, excludedDeliveryTables } from './snapshot.ts';

const input = process.argv[2];
if (!input) throw new Error('Usage: node scripts/validate-migration.ts <snapshot.json> [--exact-counts]');
const source = await readSnapshot(input);
const snapshot = process.env.TOWNTAP_ENVIRONMENT === 'staging' ? stagingSnapshot(source) : source;
if (snapshot !== source) {
  for (const name of excludedDeliveryTables) console.log(name + ' excluded from staging reconciliation.');
}
const connection = adminConnection();
for (const [table, expected] of Object.entries(snapshot.tables)) {
  let matched = 0;
  let missing = 0;
  let different = 0;
  for (const row of expected) {
    const status = await compareRow(connection, table, row);
    if (status === 'matched') matched++;
    else if (status === 'missing') missing++;
    else different++;
  }
  let actual = 0;
  for await (const _ of rows(connection.db, connection.databaseId, table)) actual++;
  console.log(`${table}: ${matched} matched, ${missing} missing, ${different} different, ${actual} target rows`);
  if (missing || different || (process.argv.includes('--exact-counts') && actual !== expected.length)) process.exitCode = 1;
}
