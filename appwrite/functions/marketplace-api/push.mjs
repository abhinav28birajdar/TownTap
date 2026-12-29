import {stableId} from './domain.mjs';
import { Query } from 'node-appwrite';

export function pushEnabled(env = process.env) {
  const project = env.APPWRITE_FUNCTION_PROJECT_ID;
  return Boolean(project && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(project) &&
    env.TOWNTAP_PUSH_PROJECT_ID === project);
}

export function retryAt(attempt, now = Date.now(), jitter = Math.random()) {
  const delay = Math.min(3600000, 300000 * (2 ** Math.min(attempt, 4)));
  return new Date(now + delay + Math.floor(jitter * 30000)).toISOString();
}

const validId = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(value);

export function pushQueueDestination(kind, recordId, messageId) {
  if (!validId(recordId)) return {};
  if (kind === 'support_tickets') return { kind, recordId };
  if (kind !== 'bookings' && kind !== 'orders') return {};
  if (messageId === undefined) return { kind, recordId };
  return validId(messageId) ? { kind, recordId, messageId } : {};
}

export function notificationCategory({kind,messageId,category}){
  if(category==='promotions')return 'promotions';
  if(category==='security')return 'security';
  if (messageId) return 'messages';
  if (kind==='support_tickets') return 'support';
  if (kind==='orders'||kind==='bookings')return 'purchases';
  return 'business';
}

export function pushDestination(job) {
  const destination = pushQueueDestination(job.kind, job.recordId, job.messageId);
  if (!destination.kind) return { screen: 'notifications' };
  if (destination.messageId) return { screen: 'message', ...destination };
  if (destination.kind === 'support_tickets') return { screen: 'support', ...destination };
  return { screen: 'record', ...destination };
}

async function expo(path, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  const response = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error('Expo delivery temporarily unavailable.');
  return (await response.json()).data;
}

export async function deliverPush(db, databaseId, rowId) {
  if (!pushEnabled()) return;
  const key = { databaseId, tableId: 'push_queue', rowId };
  const { $id: transactionId } = await db.createTransaction({ ttl: 60 });
  let job;
  try {
    job = await db.getRow({ ...key, transactionId });
    if (job.state === 'failed' || Date.parse(job.nextAt) > Date.now()) {
      await db.updateTransaction({ transactionId, rollback: true });
      return;
    }
    await db.updateRow({ ...key, transactionId, data: {
      nextAt: retryAt(job.attempts), attempts: job.attempts + 1,
    } });
    await db.updateTransaction({ transactionId, commit: true });
  } catch (err) {
    await db.updateTransaction({ transactionId, rollback: true }).catch(() => {});
    if ([404, 409].includes(err.code)) return;
    throw err;
  }
  const drop = () => db.deleteRow(key);
  // Keep failed work out of the due queue. Never save a provider payload or token here.
  const fail = failure => db.updateRow({ ...key, data: {
    state: 'failed', failure, ticket: null,
  } });
  if (!['send', 'receipt'].includes(job.state) || (job.state === 'receipt' && !job.ticket)) return fail('invalid_state');
  if (job.attempts >= 8) return fail('retry_limit');
  if (Date.now() - Date.parse(job.$createdAt) > 86400000) return fail('expired');
  const deviceKey = { databaseId, tableId: 'push_devices', rowId: job.deviceId };
  let device;
  try { device = await db.getRow(deviceKey); }
  catch (err) { if (err.code === 404) return drop(); throw err; }
  if (job.userId !== device.userId) return drop();
  if(job.state==='send'){
    let preferences;
    try{preferences=await db.getRow({databaseId,tableId:'push_preferences',rowId:job.userId});}
    catch(e){if(e.code!==404)throw e;}
    if(preferences?.[notificationCategory(job)]===false)return drop();
    if(job.category==='promotions'){
      if(preferences?.promotions!==true||!validId(job.recordId))return drop();
      try{
        const coupon=await db.getRow({databaseId,tableId:'coupons',rowId:job.recordId});
        if(!coupon.enabled||!(Date.parse(coupon.expiresAt)>Date.now()))return drop();
        const saved=await db.getRow({databaseId,tableId:'favorites',rowId:stableId(job.userId,coupon.businessId)});
        if(saved.userId!==job.userId||saved.businessId!==coupon.businessId)return drop();
      }catch(error){if(error.code===404)return drop();throw error;}
    }
  }
  const receipt = job.state === 'receipt';
  const status = receipt ? (await expo('getReceipts', { ids: [job.ticket] }))?.[job.ticket]
    : (await expo('send', [{ to: device.token, title: 'TownTap', body: 'You have a marketplace update.',
        sound: 'default', channelId: 'marketplace', data: pushDestination(job) }]))?.[0];
  if (status?.status === 'ok') {
    if (receipt) return drop();
    if (status.id) await db.updateRow({ ...key, data: { state: 'receipt', ticket: status.id, attempts: 0,
      nextAt: new Date(Date.now() + 16 * 60000).toISOString() } });
  } else if (status?.details?.error === 'DeviceNotRegistered') {
    await db.deleteRow(deviceKey);
    await drop();
  } else if (status?.details?.error === 'MessageTooBig') {
    await fail('payload_too_large');
  }
}

export async function drainPush(db, databaseId) {
  if (!pushEnabled()) return;
  const { rows } = await db.listRows({ databaseId, tableId: 'push_queue', total: false,
    queries: [Query.equal('state', ['send', 'receipt']), Query.lessThanEqual('nextAt', new Date().toISOString()), Query.orderAsc('nextAt'), Query.limit(12)] });
  let deferred = 0;
  for (let i = 0; i < rows.length; i += 4) {
    const batch = await Promise.allSettled(rows.slice(i, i + 4).map(row => deliverPush(db, databaseId, row.$id)));
    deferred += batch.filter(result => result.status === 'rejected').length;
  }
  return deferred;
}
