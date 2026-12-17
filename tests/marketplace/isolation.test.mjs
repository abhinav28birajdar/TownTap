import { assignmentSummary } from '../../appwrite/functions/marketplace-api/domain.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { stagingProject } from '../../scripts/staging-project.mjs';
import { pushEnabled, retryAt } from '../../appwrite/functions/marketplace-api/push.mjs';
import { stagingSnapshot, validateSnapshot } from '../../scripts/snapshot.ts';

test('staging refuses the embedded production target even if the operator mislabels it', () => {
  assert.throws(() => stagingProject({
    TOWNTAP_TEST_ENDPOINT: 'https://sgp.cloud.appwrite.io/v1',
    TOWNTAP_TEST_PROJECT_ID: '6B1EABF7001CDE0A175D',
    TOWNTAP_TEST_PRODUCTION_ID: 'another-id',
  }), /separate Appwrite staging/);
});

test('snapshot validation rejects unowned locks, orphan events and unexpected write grants', () => {
  const row = (id, data, permissions = []) => ({ id, data, permissions });
  const check = tables => validateSnapshot({ version: 1, source: 'validation-only', tables });
  const orphan = row('slot', { businessId: 'shop', bookingId: 'missing', startAt: '2030-01-02T04:00:00Z' });
  assert.throws(() => check({ slot_locks: [orphan] }), /slot owner/);
  const event = row('event', { recordId: 'missing', actorId: 'buyer', event: 'requested', kind: 'bookings' });
  assert.throws(() => check({ record_events: [event] }), /event parent/);
  assert.throws(() => check({ categories: [row('id', { name: 'test' }, ['update("any")'])] }), /permission/);
  assert.throws(() => check({ categories: [row('id', { name: 'test' }), row('id', { name: 'test' })] }), /Duplicate/);
});

test('a private active hold can own a slot before confirmation, but only for its business', () => {
  const row = (id, data) => ({ id, data, permissions: [] });
  const startAt = '2030-01-02T04:00:00.000Z';
  const shop = { name: 'shop', description: 'test', categoryId: 'category' };
  const snapshot = { version: 1, source: 'validation-only', tables: {
    categories: [row('category', { name: 'category' })],
    businesses: [row('shop', shop)],
    business_private: [row('shop', { ...shop, ownerId: 'owner', status: 'approved' })],
    services: [row('service', { businessId: 'shop', name: 'service', priceMinor: 100, durationMinutes: 15, active: true })],
    booking_holds: [row('hold', { customerId: 'buyer', businessId: 'shop', serviceId: 'service', startAt,
      durationMinutes: 15, beforeMinutes: 0, afterMinutes: 0, priceMinor: 100, status: 'held', expiresAt: startAt })],
    slot_locks: [row('slot', { bookingId: 'hold', businessId: 'shop', startAt })],
  } };
  assert.equal(validateSnapshot(snapshot), snapshot);
  snapshot.tables.slot_locks[0].data.businessId = 'other';
  assert.throws(() => validateSnapshot(snapshot), /slot owner/);
  snapshot.tables.slot_locks[0].data.businessId = 'shop';
  snapshot.tables.booking_holds[0].data.status = 'released';
  assert.throws(() => validateSnapshot(snapshot), /slot owner/);
});

test('staging projection excludes device tokens and delivery jobs without changing the backup', () => {
  const tables = { notifications: [], push_devices: [], push_queue: [], business_private: [] };
  const snapshot = validateSnapshot({ version: 1, source: 'validation-only', tables });
  const isolated = stagingSnapshot(snapshot);
  assert.deepEqual(Object.keys(isolated.tables), ['notifications', 'business_private']);
  assert.deepEqual(stagingSnapshot(isolated), isolated);
  assert.equal(Object.keys(tables).length, 4);
});

test('external push requires an exact opt-in for this running project', () => {
  const env = { APPWRITE_FUNCTION_PROJECT_ID: 'isolated' };
  assert.equal(pushEnabled({}), false);
  assert.equal(pushEnabled(env), false);
  assert.equal(pushEnabled({ ...env, TOWNTAP_PUSH_PROJECT_ID: 'other' }), false);
  assert.equal(pushEnabled({ ...env, TOWNTAP_PUSH_PROJECT_ID: 'isolated' }), true);
  assert.equal(pushEnabled({ APPWRITE_FUNCTION_PROJECT_ID: ' ', TOWNTAP_PUSH_PROJECT_ID: ' ' }), false);
});

test('push retries start with a five-minute lease and use capped exponential backoff with jitter', () => {
  const wait = (n, jitter) => Date.parse(retryAt(n, 0, jitter));
  assert.equal(wait(0, 0), 300000);
  assert.equal(wait(1, 0), 600000);
  assert.equal(wait(2, 0.5), 1215000);
  assert.equal(wait(7, 0), 3600000);
  assert.ok(wait(8, 0.999) < 3630000);
});

test('staff and courier responses exclude the buyer, destination, ACL and unknown future fields', () => {
  const record = { $id: 'order', $permissions: [], status: 'completed', name: 'Purchase',
    staffId: 'assigned', items: '[]', customerId: 'buyer', deliveryAddress: 'private',
    instructions: 'private', newPrivateField: 'private', cashReceivedAt: '2030-01-01T00:00:00.000Z' };
  const receipt = { $id: record.$id, status: record.status, name: record.name, cashReceivedAt: record.cashReceivedAt };
  assert.deepEqual(assignmentSummary(record, 'staff'), { ...receipt, staffId: record.staffId, items: record.items });
  assert.deepEqual(assignmentSummary(record, 'delivery'), receipt);
  assert.equal(assignmentSummary(record, 'owner'), record);
});
