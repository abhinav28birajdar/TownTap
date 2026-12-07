import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { Channel, Client as WebClient, Realtime } from 'appwrite';

const require = createRequire(new URL('../../appwrite/functions/marketplace-api/package.json', import.meta.url));
const { Account, Client, ExecutionMethod, Functions, Query, TablesDB, Users } = require('node-appwrite');
const credentials = process.argv[2];
if (!credentials || process.env.TOWNTAP_RUN_ZERO_SMOKE !== '1') throw new Error('Use only with a disposable Appwrite Zero staging project.');
const zero = JSON.parse(await readFile(credentials, 'utf8'));
assert.ok(zero.projectId && zero.apiKey && zero.secret && zero.expiresAt && zero.claimBy, 'An Appwrite Zero response is required.');
const client = () => new Client().setEndpoint(zero.endpoint).setProject(zero.projectId);
const admin = client().setKey(zero.apiKey);
const users = new Users(admin);
const db = new TablesDB(admin);
const databaseId = 'marketplace';
const activeUsers = [];
const clients = [];
let live;

async function account(label, verified = true, operator = false) {
  const userId = randomUUID();
  const email = `town-${userId.slice(0, 24)}@example.org`;
  const password = `Ta1!${randomBytes(18).toString('hex')}`;
  await users.create({ userId, email, password, name: `Staging ${label}` });
  activeUsers.push(userId);
  if (verified) await users.updateEmailVerification({ userId, emailVerification: true });
  if (operator) await users.updateLabels({ userId, labels: ['towntapadmin'] });
  const session = await new Account(admin).createEmailPasswordSession({ email, password });
  assert.ok(session.secret, 'The staging server should return a session secret to an authorized SDK.');
  const authenticated = client().setSession(session.secret);
  const current = await new Account(authenticated).get();
  assert.equal(current.$id, userId);
  assert.equal(current.emailVerification, verified);
  return { userId, session: session.secret, authenticated };
}

async function API(actor, action, payload, expected = 200) {
  const run = await new Functions(actor.authenticated).createExecution({
    functionId: 'marketplace-api', method: ExecutionMethod.POST, async: false,
    body: JSON.stringify({ action, requestId: randomUUID(), ...payload }),
  });
  const reply = JSON.parse(run.responseBody || '{}');
  assert.equal(run.responseStatusCode, expected, `${action}: ${reply.error || run.status}`);
  return reply.data;
}

async function cleanup(tableId, predicate) {
  for (;;) {
    const options = { databaseId, tableId };
    const fetched = await db.listRows({ ...options, queries: [Query.limit(100)], total: false });
    const matching = fetched.rows.filter(predicate);
    if (!matching.length) return;
    for (const row of matching) await db.deleteRow({ ...options, rowId: row.$id });
    if (fetched.rows.length < 100) return;
  }
}

let businessId;
const testedIds = new Set();
try {
  const fixtures = await Promise.allSettled([
    account('owner'), account('operator', true, true), account('courier'), account('unverified', false),
    ...Array.from({ length: 5 }, (_, index) => account(`customer ${index + 1}`)),
  ]);
  const failedFixture = fixtures.find(item => item.status === 'rejected');
  if (failedFixture) throw failedFixture.reason;
  const [owner, reviewer, courier, unverified, ...customers] = fixtures.map(item => item.value);
  clients.push(...customers);
  const [buyer, outsider] = customers;
  const input = { name: 'TownTap staging service', description: 'Temporary staging validation record.', categoryId: 'carpenter' };
  await API(unverified, 'submitBusiness', input, 403);
  const business = await API(owner, 'submitBusiness', input);
  businessId = business.$id;
  testedIds.add(businessId);
  await API(buyer, 'decideBusiness', { businessId, status: 'approved' }, 403);
  await API(reviewer, 'decideBusiness', { businessId, status: 'approved' });
  const invite = await API(owner, 'addMember', { businessId, userId: courier.userId, role: 'delivery' });
  await API(outsider, 'resolveInvite', { inviteId: invite.$id, accept: true }, 403);
  await API(courier, 'resolveInvite', { inviteId: invite.$id, accept: true });
  console.log('Passed: account authentication, verification gate, administrator approval and invitation ACLs.');

  const service = await API(owner, 'createOffering', { businessId, kind: 'services', durationMinutes: 30, name: 'Staging appointment', priceMinor: 10000 });
  const product = await API(owner, 'createOffering', { businessId, kind: 'products', stock: 2, name: 'Staging product', priceMinor: 17500 });
  const tomorrow = new Date(Math.ceil((Date.now() + 86400000) / 900000) * 900000).toISOString();
  const appointment = await API(buyer, 'book', { serviceId: service.$id, startAt: tomorrow });
  testedIds.add(appointment.$id);
  const overlap = new Date(Date.parse(tomorrow) + 900000).toISOString();
  await API(outsider, 'book', { serviceId: service.$id, startAt: overlap }, 409);
  await API(buyer, 'reschedule', { recordId: appointment.$id, startAt: overlap });
  await API(buyer, 'changeStatus', { kind: 'bookings', recordId: appointment.$id, status: 'cancelled' });
  assert.equal((await API(outsider, 'availability', { serviceId: service.$id, startAt: overlap })).available, true);
  console.log('Passed: booking, overlap rejection, rescheduling, cancellation and availability.');

  const order = await API(buyer, 'order', {
    productId: product.$id, quantity: 2, totalMinor: 1, paymentMethod: 'cash_on_delivery', deliveryAddress: 'Staging test address',
  });
  testedIds.add(order.$id);
  assert.equal(order.totalMinor, 35000);
  await API(outsider, 'order', { productId: product.$id, quantity: 1, paymentMethod: 'pay_at_store' }, 409);
  await API(owner, 'changeStatus', { kind: 'orders', recordId: order.$id, status: 'confirmed' });
  await API(owner, 'changeStatus', { kind: 'orders', recordId: order.$id, status: 'out_for_delivery', deliveryId: courier.userId });
  await API(outsider, 'sendLocation', { recordId: order.$id, latitude: 19.07, longitude: 72.87 }, 403);
  await API(courier, 'sendLocation', { recordId: order.$id, latitude: 19.07, longitude: 72.87 });
  const customerStore = new TablesDB(buyer.authenticated);
  const coordinates = await customerStore.getRow({ databaseId, tableId: 'live_locations', rowId: order.$id });
  assert.equal(coordinates.latitude, 19.07);
  await assert.rejects(() => new TablesDB(outsider.authenticated).getRow({ databaseId, tableId: 'orders', rowId: order.$id }), error => [401, 403, 404].includes(error.code));

  globalThis.window = { setInterval, clearInterval, setTimeout, clearTimeout, localStorage: { getItem: () => null } };
  live = new Realtime(new WebClient().setEndpoint(zero.endpoint).setProject(zero.projectId).setSession(buyer.session));
  let eventReady;
  const seen = new Promise(resolve => { eventReady = resolve; });
  const started = new Promise(resolve => live.onOpen(resolve));
  await live.subscribe(Channel.tablesdb(databaseId).table('messages').row(), event => {
    if (event.payload.threadId === order.$id) eventReady(event.payload);
  }, [Query.equal('threadId', order.$id)]);
  await Promise.race([started, delay(10000).then(() => { throw new Error('Realtime did not connect.'); })]);
  await delay(900);
  const message = await API(owner, 'message', { kind: 'orders', recordId: order.$id, body: 'Staging chat validation' });
  const event = await Promise.race([seen, delay(10000).then(() => { throw new Error('Expected Appwrite Realtime message was not observed.'); })]);
  assert.equal(event.$id, message.$id);
  await live.disconnect();
  live = undefined;

  await API(courier, 'changeStatus', { kind: 'orders', recordId: order.$id, status: 'completed' });
  await assert.rejects(() => customerStore.getRow({ databaseId, tableId: 'live_locations', rowId: order.$id }), error => [401, 403, 404].includes(error.code));
  await API(buyer, 'review', { kind: 'orders', recordId: order.$id, rating: 5, body: 'Staging review' });
  console.log('Passed: server-priced checkout, stock, delivery assignment, tracking permissions, persisted chat, WebSocket delivery, completion and review.');

  const result = spawnSync(process.execPath, ['--test', 'tests/marketplace/staging.test.mjs'], {
    stdio: 'inherit',
    env: { ...process.env, TOWNTAP_RUN_STAGING: '1', TOWNTAP_TEST_ENDPOINT: zero.endpoint,
      TOWNTAP_TEST_PROJECT_ID: zero.projectId, TOWNTAP_TEST_SERVICE_ID: service.$id, TOWNTAP_TEST_START_AT: tomorrow,
      TOWNTAP_TEST_CUSTOMER_SESSIONS: JSON.stringify(clients.map(actor => actor.session)),
    },
  });
  assert.equal(result.status, 0, 'The Appwrite staging concurrency test failed.');
} finally {
  if (live) await live.disconnect();
  if (businessId) {
    for (const table of ['bookings', 'orders']) {
      const result = await db.listRows({ databaseId, tableId: table, queries: [Query.equal('businessId', businessId), Query.limit(100)] });
      result.rows.forEach(row => testedIds.add(row.$id));
    }
    for (const table of ['messages', 'reviews', 'notifications', 'live_locations', 'slot_locks', 'state_transitions', 'idempotency_keys', 'audit_logs',
      'business_updates', 'bookings', 'orders', 'services', 'products', 'business_invites', 'business_members', 'availability', 'businesses', 'business_private']) {
      await cleanup(table, row => row.$id === businessId || testedIds.has(row.$id) || row.businessId === businessId ||
        testedIds.has(row.threadId) || testedIds.has(row.recordId) || testedIds.has(row.orderId) || activeUsers.includes(row.userId));
    }
  }
  await Promise.allSettled(activeUsers.map(userId => users.delete({ userId })));
}
