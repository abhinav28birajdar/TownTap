import { Query } from 'node-appwrite';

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
  const key = { databaseId, tableId: 'push_queue', rowId };
  const { $id: transactionId } = await db.createTransaction({ ttl: 60 });
  let job;
  try {
    job = await db.getRow({ ...key, transactionId });
    if (Date.parse(job.nextAt) > Date.now()) {
      await db.updateTransaction({ transactionId, rollback: true });
      return;
    }
    await db.updateRow({ ...key, transactionId, data: {
      nextAt: new Date(Date.now() + 300000).toISOString(), attempts: job.attempts + 1,
    } });
    await db.updateTransaction({ transactionId, commit: true });
  } catch (err) {
    await db.updateTransaction({ transactionId, rollback: true }).catch(() => {});
    if ([404, 409].includes(err.code)) return;
    throw err;
  }
  const drop = () => db.deleteRow(key);
  const deviceKey = { databaseId, tableId: 'push_devices', rowId: job.deviceId };
  let device;
  try { device = await db.getRow(deviceKey); }
  catch (err) { if (err.code === 404) return drop(); throw err; }
  if (job.userId !== device.userId || job.attempts >= 8 || Date.now() - Date.parse(job.$createdAt) > 86400000) return drop();
  const receipt = job.state === 'receipt';
  const status = receipt ? (await expo('getReceipts', { ids: [job.ticket] }))?.[job.ticket]
    : (await expo('send', [{ to: device.token, title: 'TownTap', body: 'You have a marketplace update.',
        channelId: 'marketplace', data: { screen: 'notifications' } }]))?.[0];
  if (status?.status === 'ok') {
    if (receipt) return drop();
    if (status.id) await db.updateRow({ ...key, data: { state: 'receipt', ticket: status.id, attempts: 0,
      nextAt: new Date(Date.now() + 16 * 60000).toISOString() } });
  } else if (status?.details?.error === 'DeviceNotRegistered') {
    await db.deleteRow(deviceKey);
    await drop();
  }
}

export async function drainPush(db, databaseId) {
  const { rows } = await db.listRows({ databaseId, tableId: 'push_queue', total: false,
    queries: [Query.lessThanEqual('nextAt', new Date().toISOString()), Query.orderAsc('nextAt'), Query.limit(12)] });
  for (let i = 0; i < rows.length; i += 4) {
    await Promise.all(rows.slice(i, i + 4).map(row => deliverPush(db, databaseId, row.$id)));
  }
}
