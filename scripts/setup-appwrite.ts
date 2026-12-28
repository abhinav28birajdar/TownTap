import { setTimeout as delay } from 'node:timers/promises';
import { adminConnection, optional, schema, sdk } from './appwrite-admin.ts';
import { isPrivateMediaBucketCompatible, privateMediaBucketConfiguration } from '../appwrite/functions/marketplace-api/media-bucket.mjs';

const storageBucket = process.env.TOWNTAP_BUCKET_ID || 'marketplace-media';
if (!process.argv.includes('--apply')) {
  console.log(`Plan: one TablesDB database, ${Object.keys(schema).length} tables and a private storage bucket.`);
  console.log('Use --apply with a server-only Appwrite environment to provision them.');
} else {
  const { databaseId, db, client } = adminConnection();
  const storage = new sdk.Storage(client);
  const publicRead = sdk.Permission.read(sdk.Role.any());

  async function ready<T extends { status: string }>(get: () => Promise<T>, label: string) {
    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
      const current = await get();
      if (current.status === 'available') return;
      if (!['processing', 'stuck'].includes(current.status)) throw new Error(`${label} status is ${current.status}.`);
      await delay(1500);
    }
    throw new Error(`${label} did not become available.`);
  }

  if (!await optional(() => db.get({ databaseId }))) await db.create({ databaseId, name: 'TownTap Marketplace' });
  for (const [tableId, definition] of Object.entries(schema)) {
    const table = { databaseId, tableId };
    const permissions = definition.public ? [publicRead] : [];
    const existing = await optional(() => db.getTable(table));
    if (!existing) await db.createTable({ ...table, name: tableId, rowSecurity: true, enabled: true, permissions });
    else if (!existing.rowSecurity || !existing.enabled || JSON.stringify(existing.$permissions) !== JSON.stringify(permissions)) {
      throw new Error(`Table ${tableId} permissions differ from the TownTap schema. Review them before applying changes.`);
    }
    for (const [key, descriptor] of Object.entries(definition.columns)) {
      const column = { ...table, key, required: !descriptor.endsWith('?') };
      const [type, size] = descriptor.replace(/\?$/, '').split(':');
      const current = await optional(() => db.getColumn(column));
      if (!current) {
        if (type === 'string') await db.createStringColumn({ ...column, size: Number(size) });
        else if (type === 'integer') await db.createIntegerColumn(column);
        else if (type === 'float') await db.createFloatColumn(column);
        else if (type === 'boolean') await db.createBooleanColumn(column);
        else if (type === 'datetime') await db.createDatetimeColumn(column);
        else throw new Error(`Unsupported schema descriptor ${descriptor}.`);
      } else {
        const typeMatches = current.type === type || (type === 'float' && current.type === 'double') ||
          (type === 'string' && ['varchar', 'text'].includes(current.type));
        if (!typeMatches || current.required !== column.required || (size && 'size' in current && current.size !== Number(size))) {
          throw new Error(`Column ${tableId}.${key} differs from the TownTap schema.`);
        }
      }
      await ready(() => db.getColumn(column), `${tableId}.${key}`);
    }
    for (const [key, [indexType, ...columns]] of Object.entries(definition.indexes ?? {})) {
      const index = { ...table, key };
      const current = await optional(() => db.getIndex(index));
      const type = Object.values(sdk.TablesDBIndexType).find(candidate => candidate === indexType);
      if (!type) throw new Error(`Unknown index type ${indexType} for ${tableId}.${key}.`);
      if (!current) await db.createIndex({ ...index, type, columns });
      else if (current.type !== indexType || JSON.stringify(current.columns) !== JSON.stringify(columns)) {
        throw new Error(`Index ${tableId}.${key} differs from the TownTap schema.`);
      }
      await ready(() => db.getIndex(index), `${tableId}.${key}`);
    }
    console.log(`Ready: ${tableId}`);
  }
  const bucket = await optional(() => storage.getBucket({ bucketId: storageBucket }));
  if (!bucket) {
    const created = await storage.createBucket({ bucketId: storageBucket, name: 'TownTap private media',
      ...privateMediaBucketConfiguration() });
    if (!isPrivateMediaBucketCompatible(created)) {
      throw new Error('The created marketplace media bucket did not match the private bucket policy.');
    }
  } else if (!isPrivateMediaBucketCompatible(bucket)) {
    throw new Error('The marketplace media bucket must have private file-level permissions, the 5 MiB limit, and the approved extension allowlist.');
  }
  console.log('Tables and storage are ready. Deploy the marketplace-api function separately.');
}
