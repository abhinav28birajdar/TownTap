import { readFile, writeFile } from 'node:fs/promises';
import { adminConnection, optional, schema } from './appwrite-admin.ts';

export type SnapshotRow = { id: string; data: Record<string, unknown>; permissions: string[] };
export type Snapshot = { version: 1; source: string; tables: Record<string, SnapshotRow[]> };
type Connection = ReturnType<typeof adminConnection>;

export function validateSnapshot(value: Snapshot) {
  if (value?.version !== 1 || !value.tables || typeof value.source !== 'string') throw new Error('Unsupported TownTap snapshot.');
  const records = new Map<string, Set<string>>();
  for (const [tableId, list] of Object.entries(value.tables)) {
    const definition = schema[tableId];
    if (!definition || !Array.isArray(list)) throw new Error(`Unknown snapshot table ${tableId}.`);
    const keys = new Set<string>();
    const columns = Object.entries(definition.columns);
    for (const row of list) {
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/.test(row.id) || keys.has(row.id)) throw new Error(`Duplicate or invalid ID in ${tableId}.`);
      keys.add(row.id);
      if (!Array.isArray(row.permissions) || row.permissions.some(permission =>
        !/^read\("(user:[A-Za-z0-9][A-Za-z0-9._-]{0,35}|label:towntapadmin)"\)$/.test(permission))) {
        throw new Error(`Unexpected row permission in ${tableId}.`);
      }
      const valid = new Set(['$createdAt', '$updatedAt', ...Object.keys(definition.columns)]);
      if (!row.data || Object.keys(row.data).some(key => !valid.has(key))) throw new Error(`Unexpected row data in ${tableId}.`);
      for (const [key, descriptor] of columns) {
        const field = row.data[key];
        const optionalField = descriptor.endsWith('?');
        if (field == null && optionalField) continue;
        const [type, size] = descriptor.replace(/\?$/, '').split(':');
        const matches = type === 'string' ? typeof field === 'string' && field.length <= Number(size)
          : type === 'integer' ? Number.isSafeInteger(field)
            : type === 'float' ? typeof field === 'number' && Number.isFinite(field)
              : type === 'datetime' ? typeof field === 'string' && Number.isFinite(Date.parse(field))
                : typeof field === 'boolean';
        if (!matches) throw new Error(`Invalid field ${tableId}.${key} in snapshot.`);
      }
    }
    records.set(tableId, keys);
  }
  const relations = {
    business_private: { categoryId: 'categories' }, businesses: { categoryId: 'categories' },
    business_members: { businessId: 'business_private' }, services: { businessId: 'businesses' }, products: { businessId: 'businesses' },
    bookings: { businessId: 'business_private', serviceId: 'services' }, slot_locks: { bookingId: 'bookings' },
    orders: { businessId: 'business_private', productId: 'products' }, live_locations: { orderId: 'orders' },
    reviews: { businessId: 'businesses' },
  };
  for (const [table, fields] of Object.entries(relations)) {
    for (const row of value.tables[table] ?? []) {
      for (const [field, target] of Object.entries(fields)) {
        const id = row.data[field];
        if (typeof id !== 'string' || !records.get(target)?.has(id)) throw new Error(`Missing reference ${table}.${field}.`);
      }
    }
  }
  return value;
}

export async function readSnapshot(path: string) {
  return validateSnapshot(JSON.parse(await readFile(path, 'utf8')));
}

export async function writeSnapshot(path: string, snapshot: Snapshot) {
  validateSnapshot(snapshot);
  await writeFile(path, JSON.stringify(snapshot) + '\n', { flag: 'wx', mode: 0o600 });
}

export async function compareRow({ db, databaseId }: Connection, tableId: string, row: SnapshotRow) {
  const actual = await optional(() => db.getRow({ databaseId, tableId, rowId: row.id }));
  if (!actual) return 'missing';
  const sameValue = (key: string, expected: unknown) => {
    const input = (actual as Record<string, unknown>)[key];
    if (typeof expected === 'string' && typeof input === 'string' && (key === '$createdAt' || key === '$updatedAt' || schema[tableId].columns[key] === 'datetime')) {
      return Date.parse(expected) === Date.parse(input);
    }
    return input === expected;
  };
  const same = Object.entries(row.data).every(([key, expected]) => sameValue(key, expected)) &&
    JSON.stringify([...actual.$permissions].sort()) === JSON.stringify([...row.permissions].sort());
  return same ? 'matched' : 'different';
}

export async function restoreSnapshot(connection: Connection, snapshot: Snapshot) {
  for (const tableId of Object.keys(schema)) {
    for (const row of snapshot.tables[tableId] ?? []) {
      if (await compareRow(connection, tableId, row) === 'different') throw new Error(`Conflicting existing data in ${tableId}. Restore stopped before writes.`);
    }
  }
  let inserted = 0;
  for (const tableId of Object.keys(schema)) {
    for (const row of snapshot.tables[tableId] ?? []) {
      if (await compareRow(connection, tableId, row) === 'missing') {
        await connection.db.createRow({ databaseId: connection.databaseId, tableId, rowId: row.id, data: row.data, permissions: row.permissions });
        inserted++;
      }
    }
  }
  return inserted;
}
