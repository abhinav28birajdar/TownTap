import assert from 'node:assert/strict';
import test from 'node:test';
import { deliverPush, pushDestination, pushQueueDestination } from '../../appwrite/functions/marketplace-api/push.mjs';

test('push payload routes bookings, orders and support without including private record data', () => {
  for (const kind of ['bookings', 'orders', 'support_tickets']) {
    assert.deepEqual(pushDestination({ kind, recordId: 'record_123' }), kind === 'support_tickets'
      ? { screen: 'support', kind, recordId: 'record_123' }
      : { screen: 'record', kind, recordId: 'record_123' });
  }
  assert.deepEqual(pushQueueDestination('orders', 'order_123', 'message_123'),
    { kind: 'orders', recordId: 'order_123', messageId: 'message_123' });
  assert.deepEqual(pushDestination({ kind: 'orders', recordId: 'order_123', messageId: 'message_123' }),
    { screen: 'message', kind: 'orders', recordId: 'order_123', messageId: 'message_123' });
  assert.deepEqual(pushDestination({ kind: 'orders', recordId: 'order_123', messageId: '../private' }),
    { screen: 'notifications' });
  assert.deepEqual(pushDestination({ kind: 'business_private', recordId: 'business_123' }), { screen: 'notifications' });
  assert.deepEqual(pushDestination({ kind: 'orders', recordId: '../private' }), { screen: 'notifications' });
  assert.deepEqual(pushDestination({ kind: 'orders', recordId: 123 }), { screen: 'notifications' });
});

test('delivery sends the trusted destination to Expo and retains receipt tracking', async () => {
  const originalProject = process.env.APPWRITE_FUNCTION_PROJECT_ID;
  const originalPushProject = process.env.TOWNTAP_PUSH_PROJECT_ID;
  const originalFetch = globalThis.fetch;
  process.env.APPWRITE_FUNCTION_PROJECT_ID = 'isolated-project';
  process.env.TOWNTAP_PUSH_PROJECT_ID = 'isolated-project';

  const job = {
    $id: 'queue_123', $createdAt: new Date().toISOString(), userId: 'user_123',
    deviceId: 'device_123', state: 'send', attempts: 0, nextAt: '2000-01-01T00:00:00.000Z',
    kind: 'orders', recordId: 'order_123', messageId: 'message_123',
  };
  const device = { $id: 'device_123', userId: 'user_123', token: 'ExponentPushToken[test]' };
  const updates = [];
  const db = {
    createTransaction: async () => ({ $id: 'transaction_123' }),
    updateTransaction: async () => {},
    getRow: async ({ tableId }) => tableId === 'push_queue' ? job : device,
    updateRow: async ({ tableId, data }) => {
      if (tableId === 'push_queue') {
        Object.assign(job, data);
        updates.push(data);
      }
    },
    deleteRow: async () => {},
  };
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ data: [{ status: 'ok', id: 'receipt_123' }] }) };
  };

  try {
    await deliverPush(db, 'marketplace', job.$id);
    assert.equal(request.url, 'https://exp.host/--/api/v2/push/send');
    const [payload] = JSON.parse(request.options.body);
    assert.equal(payload.to, device.token);
    assert.deepEqual(payload.data, { screen: 'message', kind: 'orders', recordId: 'order_123', messageId: 'message_123' });
    assert.equal(payload.sound, 'default');
    assert.ok(updates.some(update => update.state === 'receipt' && update.ticket === 'receipt_123'));
  } finally {
    globalThis.fetch = originalFetch;
    if (originalProject === undefined) delete process.env.APPWRITE_FUNCTION_PROJECT_ID;
    else process.env.APPWRITE_FUNCTION_PROJECT_ID = originalProject;
    if (originalPushProject === undefined) delete process.env.TOWNTAP_PUSH_PROJECT_ID;
    else process.env.TOWNTAP_PUSH_PROJECT_ID = originalPushProject;
  }
});
