import { adminConnection, rows, schema } from './appwrite-admin.ts';
import { excludedDeliveryTables, writeSnapshot, type Snapshot, type SnapshotRow } from './snapshot.ts';

const output = process.argv[2];
if (!output) throw new Error('Usage: node scripts/backup.ts <private-output.json>');
if (process.env.TOWNTAP_ENVIRONMENT === 'production' && !/^[a-f0-9]{64}$/i.test(process.env.TOWNTAP_BACKUP_KEY || '')) {
  throw new Error('Production backup encryption key required before reading records.');
}
const { db, databaseId } = adminConnection();
const snapshot: Snapshot = { version: 1, source: 'appwrite-tablesdb', tables: {} };
for (const tableId of Object.keys(schema)) {
  if (excludedDeliveryTables.has(tableId)) {
    console.log(tableId + ' excluded from backup. Register devices again after recovery.');
    continue;
  }
  const list: SnapshotRow[] = [];
  snapshot.tables[tableId] = list;
  for await (const row of rows(db, databaseId, tableId)) {
    const names = Object.keys(schema[tableId].columns);
    const data = Object.fromEntries(names.flatMap(key => row[key] === undefined ? [] : [[key, row[key]]]));
    list.push({ id: row.$id, data: { ...data, $createdAt: row.$createdAt, $updatedAt: row.$updatedAt }, permissions: row.$permissions });
  }
  console.log(`${tableId}: ${list.length} rows`);
}
await writeSnapshot(output, snapshot);
