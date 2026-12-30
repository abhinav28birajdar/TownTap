import {openSnapshot,sealSnapshot} from './vault.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { adminConnection, optional, schema } from './appwrite-admin.ts';

export type SnapshotRow = { id: string; data: Record<string, unknown>; permissions: string[] };
export type Snapshot = { version: 1; source: string; tables: Record<string, SnapshotRow[]> };
type Connection = ReturnType<typeof adminConnection>;

// Delivery credentials and in-flight provider jobs must never follow a snapshot to another project.
export const excludedDeliveryTables = new Set(['push_devices', 'push_queue']);
export function stagingSnapshot(snapshot: Snapshot): Snapshot {
  const tables = Object.fromEntries(Object.entries(snapshot.tables).filter(([table]) => !excludedDeliveryTables.has(table)));
  return { ...snapshot, tables };
}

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
  const bookings = new Map((value.tables.bookings ?? []).map(row => [row.id, row]));
  for (const payment of value.tables.booking_payments ?? []) {
    const booking = bookings.get(payment.id)?.data;
    const p = payment.data;
    if (!booking || booking.customerId !== p.customerId || booking.ownerId !== p.ownerId ||
        booking.businessId !== p.businessId || booking.priceMinor !== p.amountMinor ||
        Number(p.refundedMinor) < 0 || Number(p.refundedMinor) > Number(p.amountMinor)) {
      throw new Error('Missing booking or inconsistent payment.');
    }
  }
  const relations = {
    business_private: { categoryId: 'categories' }, businesses: { categoryId: 'categories' },
    business_members: { businessId: 'business_private' }, services: { businessId: 'businesses' }, products: { businessId: 'businesses' },
    bookings: { businessId: 'business_private', serviceId: 'services' }, booking_holds: { businessId: 'business_private', serviceId: 'services' },
    inventory_movements: { businessId: 'business_private', productId: 'products' },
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
  const holds = new Map((value.tables.booking_holds ?? []).map(row => [row.id, row]));
  for (const lock of value.tables.slot_locks ?? []) {
    const bookingId = String(lock.data.bookingId);
    const held = holds.get(bookingId);
    const owner = bookings.get(bookingId) ?? (held?.data.status === 'held' ? held : undefined);
    if (!owner || owner.data.businessId !== lock.data.businessId) throw new Error('Missing or mismatched slot owner.');
  }
  for (const entry of value.tables.record_events ?? []) {
    const kind = String(entry.data.kind);
    if (!['bookings','orders'].includes(kind) || !records.get(kind)?.has(String(entry.data.recordId))) throw new Error('Missing event parent.');
  }
  return value;
}

export async function readSnapshot(path: string) {
  const file=JSON.parse(await readFile(path,'utf8'));
  return validateSnapshot(file?.format ? openSnapshot(file,process.env.TOWNTAP_BACKUP_KEY) : file);
}

export async function writeSnapshot(path: string, snapshot: Snapshot) {
  validateSnapshot(snapshot);
  const key=process.env.TOWNTAP_BACKUP_KEY;
  if(process.env.TOWNTAP_ENVIRONMENT==='production'&&!key)throw new Error('Production backup encryption key required.');
  const output=key?sealSnapshot(snapshot,key):snapshot;
  await writeFile(path, JSON.stringify(output) + '\n', { flag: 'wx', mode: 0o600 });
}

export async function compareRow({ db, databaseId }: Connection, tableId: string, row: SnapshotRow) {
  const actual = await optional(() => db.getRow({ databaseId, tableId, rowId: row.id }));
  if (!actual) return 'missing';
  const sameValue = (key: string, expected: unknown) => {
    const input = (actual as Record<string, unknown>)[key];
    if (typeof expected === 'string' && typeof input === 'string' && (key === '$createdAt' || key === '$updatedAt' || schema[tableId].columns[key]?.replace(/\?$/, '') === 'datetime')) {
      return Date.parse(expected) === Date.parse(input);
    }
    return input === expected;
  };
  const same = Object.entries(row.data).every(([key, expected]) => sameValue(key, expected)) &&
    JSON.stringify([...actual.$permissions].sort()) === JSON.stringify([...row.permissions].sort());
  return same ? 'matched' : 'different';
}

export async function restoreSnapshot(connection: Connection, input: Snapshot) {
  if (process.env.TOWNTAP_ENVIRONMENT !== 'staging') throw new Error('Restore is restricted to isolated staging.');
  const snapshot = stagingSnapshot(validateSnapshot(input));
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
