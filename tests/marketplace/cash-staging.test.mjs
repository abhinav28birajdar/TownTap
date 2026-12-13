import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const enabled = process.env.TOWNTAP_RUN_CASH_STAGING === '1';
const require = createRequire(new URL('../../appwrite/functions/marketplace-api/package.json', import.meta.url));

test('fresh completed cash order accepts one receipt and denies customer and outsider', { skip: !enabled }, async () => {
  const { Client, Functions, TablesDB, ExecutionMethod, Query } = require('node-appwrite');
  const env = process.env;
  const endpoint = new URL(env.TOWNTAP_TEST_ENDPOINT);
  const project = env.TOWNTAP_TEST_PROJECT_ID;
  assert.equal(endpoint.protocol, 'https:');
  assert.ok(project && env.TOWNTAP_CASH_FIXTURE_PROJECT_ID === project && project !== env.APPWRITE_PROJECT_ID,
    'Use a dedicated staging fixture with its expected project ID.');
  const orderId = env.TOWNTAP_TEST_COMPLETED_CASH_ORDER;
  assert.ok(orderId);
  const databaseId = env.TOWNTAP_TEST_DATABASE_ID || 'marketplace';
  function client(secret) {
    assert.ok(secret);
    return new Client().setEndpoint(endpoint.href).setProject(project).setSession(secret);
  }
  const customer = client(env.TOWNTAP_TEST_CASH_CUSTOMER_SESSION);
  const outsider = client(env.TOWNTAP_TEST_CASH_OUTSIDER_SESSION);
  const collector = client(env.TOWNTAP_TEST_CASH_COLLECTOR_SESSION);
  const customerDb = new TablesDB(customer);
  const key = { databaseId, tableId: 'orders', rowId: orderId };
  const order = await customerDb.getRow(key);
  assert.equal(order.status, 'completed');
  assert.ok(!order.cashReceivedAt, 'Provide a fresh isolated staging purchase.');
  async function invoke(actor, payload) {
    return new Functions(actor).createExecution({ functionId: env.TOWNTAP_TEST_FUNCTION_ID || 'marketplace-api',
      method: ExecutionMethod.POST, async: false, body: JSON.stringify(payload) });
  }
  const acknowledge = actor => invoke(actor, { action: 'acknowledgeCash', kind: 'orders', recordId: orderId });
  for (const actor of [customer, outsider]) assert.equal((await acknowledge(actor)).responseStatusCode, 403);
  const attempts = await Promise.all([acknowledge(collector), acknowledge(collector)]);
  assert.ok(attempts.some(result => result.responseStatusCode === 200));
  assert.ok(attempts.every(result => [200, 409].includes(result.responseStatusCode)));
  const stored = await customerDb.getRow(key);
  assert.ok(stored.cashReceivedBy && Number.isFinite(Date.parse(stored.cashReceivedAt)));
  const replay = await acknowledge(collector);
  assert.equal(replay.responseStatusCode, 200);
  assert.equal(JSON.parse(replay.responseBody).data.cashReceivedAt, stored.cashReceivedAt);
  const notices = await customerDb.listRows({ databaseId, tableId: 'notifications',
    queries: [Query.equal('recordId', orderId), Query.limit(100)] });
  assert.equal(notices.rows.filter(row => row.body === 'Cash payment acknowledged.').length, 1);
  await assert.rejects(new TablesDB(outsider).getRow(key), error => [401, 403, 404].includes(error.code));
  const request = { action: 'requestRefund', kind: 'orders', recordId: orderId, reason: 'Staging refund verification' };
  assert.equal((await invoke(outsider, request)).responseStatusCode, 403);
  const submitted = await invoke(customer, request);
  assert.equal(submitted.responseStatusCode, 200);
  const refund = JSON.parse(submitted.responseBody).data;
  assert.equal(refund.amountMinor, stored.totalMinor);
  assert.equal(JSON.parse((await invoke(customer, request)).responseBody).data.$id, refund.$id);
  const decision = { action: 'decideRefund', refundId: refund.$id, status: 'approved', note: 'Staging decision' };
  assert.equal((await invoke(customer, decision)).responseStatusCode, 403);
  const owner = client(env.TOWNTAP_TEST_CASH_OWNER_SESSION);
  assert.equal((await invoke(owner, decision)).responseStatusCode, 200);
  assert.equal((await invoke(owner, { ...decision, status: 'declined' })).responseStatusCode, 409);
  const refundKey = { databaseId, tableId: 'refund_requests', rowId: refund.$id };
  assert.equal((await customerDb.getRow(refundKey)).status, 'approved');
  await assert.rejects(new TablesDB(outsider).getRow(refundKey), error => [401, 403, 404].includes(error.code));
});
