import { adminConnection, rows, schema } from './appwrite-admin.ts';
import { writeSnapshot, type Snapshot, type SnapshotRow } from './snapshot.ts';

const output = process.argv[2];
if (!output) throw new Error('Usage: node scripts/backup.ts <private-output.json>');
const { db, databaseId } = adminConnection();
const snapshot: Snapshot = { version: 1, source: 'appwrite-tablesdb', tables: {} };
for (const tableId of Object.keys(schema)) {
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
