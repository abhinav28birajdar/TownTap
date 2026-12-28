import assert from 'node:assert/strict';
import test from 'node:test';
import { createPushNavigation, loadPushRecord, resolvePushRecord } from '../../marketplace/push-navigation.ts';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

test('the most recent push destination wins when reads resolve out of order', async () => {
  const navigation = createPushNavigation();
  const older = deferred();
  const newer = deferred();
  const opened = [];
  const fallback = [];
  const oldRevision = navigation.begin();
  const oldLoad = resolvePushRecord(() => older.promise, () => navigation.isCurrent(oldRevision),
    row => opened.push(row), error => fallback.push(error));
  const newRevision = navigation.begin();
  const newLoad = resolvePushRecord(() => newer.promise, () => navigation.isCurrent(newRevision),
    row => opened.push(row), error => fallback.push(error));

  newer.resolve('new order');
  await newLoad;
  older.resolve('stale booking');
  await oldLoad;
  assert.deepEqual(opened, ['new order']);
  assert.deepEqual(fallback, []);
});

test('unmount or logout invalidates pending record reads', async () => {
  const navigation = createPushNavigation();
  const pending = deferred();
  const opened = [];
  const fallback = [];
  const revision = navigation.begin();
  const load = resolvePushRecord(() => pending.promise, () => navigation.isCurrent(revision),
    row => opened.push(row), error => fallback.push(error));

  navigation.dispose();
  pending.resolve('private order');
  await load;
  assert.deepEqual(opened, []);
  assert.deepEqual(fallback, []);
});

test('effect setup-cleanup-setup uses a fresh active navigation gate', () => {
  const firstEffect = createPushNavigation();
  const firstToken = firstEffect.begin();
  firstEffect.dispose();

  const secondEffect = createPushNavigation();
  const secondToken = secondEffect.begin();
  assert.equal(firstEffect.isCurrent(firstToken), false);
  assert.equal(secondEffect.isCurrent(secondToken), true);
});

test('a later user navigation invalidates a pending push lookup', async () => {
  const navigation = createPushNavigation();
  const pending = deferred();
  const opened = [];
  const revision = navigation.begin();
  const load = resolvePushRecord(() => pending.promise, () => navigation.isCurrent(revision),
    row => opened.push(row), error => assert.fail(String(error)));

  navigation.begin();
  pending.resolve('stale push destination');
  await load;
  assert.deepEqual(opened, []);
});

test('message destinations authorize the exact message against its thread', async () => {
  const destination = { screen: 'message', kind: 'orders', recordId: 'order_123', messageId: 'message_123' };
  const calls = [];
  const result = await loadPushRecord(destination,
    async (kind, id) => { calls.push(['record', kind, id]); return { $id: id }; },
    async id => { calls.push(['message', id]); return { threadId: 'order_123' }; });

  assert.deepEqual(calls, [['record', 'orders', 'order_123'], ['message', 'message_123']]);
  assert.deepEqual(result, { row: { $id: 'order_123' }, messageId: 'message_123' });
  await assert.rejects(loadPushRecord(destination,
    async (_kind, id) => ({ $id: id }),
    async () => ({ threadId: 'another_order' })), /linked message is unavailable/);
});

test('deleted or inaccessible parent and message rows fall back to notifications', async () => {
  const navigation = createPushNavigation();
  const loads = [
    {
      label: 'deleted parent',
      load: () => loadPushRecord({ screen: 'record', kind: 'orders', recordId: 'order_123' },
        async () => { throw Object.assign(new Error('missing parent'), { code: 404 }); },
        async () => assert.fail('message lookup must not follow a missing parent')),
    },
    {
      label: 'inaccessible parent',
      load: () => loadPushRecord({ screen: 'record', kind: 'orders', recordId: 'order_123' },
        async () => { throw Object.assign(new Error('inaccessible parent'), { code: 403 }); },
        async () => assert.fail('message lookup must not follow an inaccessible parent')),
    },
    {
      label: 'deleted message',
      load: () => loadPushRecord({ screen: 'message', kind: 'orders', recordId: 'order_123', messageId: 'message_123' },
        async id => ({ $id: id }),
        async () => { throw Object.assign(new Error('missing message'), { code: 404 }); }),
    },
    {
      label: 'inaccessible message',
      load: () => loadPushRecord({ screen: 'message', kind: 'orders', recordId: 'order_123', messageId: 'message_123' },
        async id => ({ $id: id }),
        async () => { throw Object.assign(new Error('inaccessible message'), { code: 403 }); }),
    },
  ];

  for (const { label, load } of loads) {
    const revision = navigation.begin();
    const fallback = [];
    await resolvePushRecord(load, () => navigation.isCurrent(revision),
      () => assert.fail('a missing or inaccessible destination must not open'),
      error => fallback.push(error));
    assert.equal(fallback.length, 1, label);
  }
});

test('deleted or inaccessible records fall back only for the current tap', async () => {
  const navigation = createPushNavigation();
  const missing = new Error('not found');
  const fallback = [];
  const revision = navigation.begin();
  await resolvePushRecord(() => Promise.reject(missing), () => navigation.isCurrent(revision),
    () => assert.fail('an inaccessible record must not open'), error => fallback.push(error));
  assert.deepEqual(fallback, [missing]);
});
