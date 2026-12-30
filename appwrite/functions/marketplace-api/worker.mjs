import {drainReminders} from './reminders.mjs';
import {drainStock,drainOffers} from './notices.mjs';
import { expireHolds } from './reservations.mjs';
import { Client, Query, TablesDB } from 'node-appwrite';
import { deliverPush, drainPush } from './push.mjs';

// API and media executions both time out after 30 seconds. Only server-created
// timestamps qualify, with ample margin for clock differences and retries.
// Do not collect IDs for a second delete: the same ID can already be reused.
export const abandonedLockMs = 15 * 60 * 1000;
export async function expireAvatarLocks(db, databaseId, now) {
  const cutoff = new Date(now - abandonedLockMs).toISOString();
  const removed = await db.deleteRows({
    databaseId, tableId: 'avatar_locks',
    queries: [Query.lessThan('$createdAt', cutoff), Query.lessThan('$updatedAt', cutoff), Query.limit(100)],
  });
  return removed.total;
}

export default async function worker({ req, res, error }) {
  const trigger = req.headers['x-appwrite-trigger'];
  if (!['schedule', 'event'].includes(trigger) || req.headers['x-appwrite-user-jwt']) {
    return res.json({ error: 'Scheduled execution required.' }, 403);
  }
  const key = req.headers['x-appwrite-key'];
  if (!key) return res.json({ error: 'Worker authorization unavailable.' }, 503);
  const client = new Client().setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID).setKey(key);
  const db = new TablesDB(client);
  const databaseId = process.env.TOWNTAP_DATABASE_ID || 'marketplace';
  let removed = 0;
  try {
    if (trigger === 'event') {
      const row = req.bodyJson;
      if (row?.$tableId === 'push_queue' && row.$databaseId === databaseId) await deliverPush(db, databaseId, row.$id);
      return res.json({ received: true });
    }
    const deferred = await drainPush(db, databaseId);
    if (deferred) error(`Push jobs deferred for retry: ${deferred}`);
    await expireHolds(db, databaseId);
    await drainReminders(db,databaseId);
    await drainStock(db,databaseId);
    await drainOffers(db,databaseId);
    const now = Date.now();
    // Filter on the current server timestamp so a resumed conversation survives cleanup.
    const expired = await db.deleteRows({ databaseId, tableId: 'chat_activity', queries: [
      Query.lessThan('$updatedAt', new Date(now - 10 * 60000).toISOString()), Query.limit(100),
    ] });
    removed += expired.total;
    // Expiry is enforced synchronously on reads. Purge only points still old at deletion.
    const visits=await db.deleteRows({databaseId,tableId:'visit_positions',queries:[
      Query.lessThan('at',new Date(now-90000).toISOString()),Query.limit(100),
    ]});
    removed += visits.total;
    for (const [tableId, cutoffColumn, cutoff] of [
      ['rate_windows', 'expiresAt', now],
      ['media_grants', 'expiresAt', now],
      ['slot_locks', 'startAt', now - 24 * 60 * 60 * 1000],
      ['business_updates', '$createdAt', now - 24 * 60 * 60 * 1000],
    ]) {
      const options = { databaseId, tableId };
      const { rows } = await db.listRows({
        ...options, total: false, queries: [Query.lessThan(cutoffColumn, new Date(cutoff).toISOString()), Query.limit(100)],
      });
      if (rows.length) {
        const deleted = await db.deleteRows({ ...options, queries: [Query.equal('$id', rows.map(row => row.$id))] });
        removed += deleted.total;
      }
    }
    removed += await expireAvatarLocks(db, databaseId, now);
    return res.json({ removed });
  } catch (cause) {
    error(`Retention worker failed (${cause.type || cause.name || 'unknown'}).`);
    return res.json({ error: 'Retention execution failed.' }, 500);
  }
}
