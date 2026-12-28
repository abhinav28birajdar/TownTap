import { setTimeout as delay } from 'node:timers/promises';
import { adminConnection, optional } from './appwrite-admin.ts';
import { planPushQueueMigration, pushQueueColumnKeys, pushQueueMigrationKeys } from './push-queue-migration.mjs';

if (!process.argv.includes('--apply')) {
  console.log(`Plan: add missing optional push_queue columns: ${pushQueueMigrationKeys.join(', ')}.`);
  console.log('No rows are changed or deleted. Apply is restricted to the explicitly configured staging project.');
} else {
  if (process.env.TOWNTAP_ENVIRONMENT !== 'staging') {
    throw new Error('This migration can only be applied to an authorized staging project.');
  }
  const { databaseId, db } = adminConnection();
  const table = { databaseId, tableId: 'push_queue' };
  if (!await optional(() => db.getTable(table))) throw new Error('The push_queue table does not exist.');

  async function ready(key: string) {
    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
      const current = await db.getColumn({ ...table, key });
      if (current.status === 'available') return current;
      if (!['processing', 'stuck'].includes(current.status)) throw new Error(`push_queue.${key} status is ${current.status}.`);
      await delay(1500);
    }
    throw new Error(`push_queue.${key} did not become available.`);
  }

  const existingColumns = [];
  for (const key of pushQueueColumnKeys) {
    const current = await optional(() => db.getColumn({ ...table, key }));
    if (current) existingColumns.push({ key, ...current });
  }
  const additions = planPushQueueMigration(existingColumns);
  for (const { key, descriptor } of additions) {
    const [type, size] = descriptor.replace(/\?$/, '').split(':');
    if (type !== 'string') throw new Error(`Unsupported push_queue migration descriptor ${descriptor}.`);
    await db.createStringColumn({ ...table, key, required: false, size: Number(size) });
    existingColumns.push({ key, ...await ready(key) });
    console.log(`Added optional push_queue.${key}.`);
  }
  if (planPushQueueMigration(existingColumns).length) throw new Error('Push queue schema migration is incomplete.');
  console.log('Push queue schema is ready. Existing rows were preserved.');
}
