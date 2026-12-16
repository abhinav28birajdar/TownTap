import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertHold, budget, changes, interval, isOpen, occupied, weeklyHours } from '../../appwrite/functions/marketplace-api/reservations.mjs';
import { canTransition, slotId } from '../../appwrite/functions/marketplace-api/domain.mjs';

const now = Date.parse('2030-01-02T01:00:00Z');
const hours = JSON.stringify([null, null, null, [540, 1080], [1200, 120], null, null]);
const startAt = '2030-01-02T04:00:00.000Z';
const visit = { durationMinutes: 30, beforeMinutes: 10, afterMinutes: 20, startAt };

test('weekday, overnight carry, local midnight, opening and exclusive closing boundaries', () => {
  const days = weeklyHours(hours);
  assert.equal(isOpen(days, '2030-01-02T03:30:00Z'), true);
  assert.equal(isOpen(days, '2030-01-02T12:30:00Z'), false);
  assert.equal(isOpen(days, '2030-01-03T19:30:00Z'), true);
  assert.equal(isOpen(days, '2030-01-03T20:30:00Z'), false);
  for (const invalid of ['[]', 'x', '[1]', '[null,null,null,null,null,null,null]', hours.replace('540','541')]) {
    assert.throws(() => weeklyHours(invalid));
  }
});

test('partial buffers use full boundary segments and reject preparation outside hours', () => {
  const slots = occupied(visit, { hours }, startAt, now);
  assert.equal(slots.length, 5);
  assert.equal(slots[0], '2030-01-02T03:45:00.000Z');
  assert.equal(slots.at(-1), '2030-01-02T04:45:00.000Z');
  assert.throws(() => occupied(visit, { hours }, '2030-01-02T03:30:00.000Z', now), { code: 409 });
  assert.throws(() => occupied(visit, {}, startAt, Date.parse(slots[0])), { code: 409 });
});

test('hold requires owner, active state and strictly positive lifetime', () => {
  const held = { customerId: 'buyer', expiresAt: startAt, status: 'held' };
  assert.doesNotThrow(() => assertHold(held, 'buyer', now));
  assert.throws(() => assertHold(held, 'stranger', now), { code: 403 });
  assert.throws(() => assertHold(held, 'buyer', Date.parse(startAt)), { code: 409 });
  for (const status of ['expired','released','confirmed']) {
    assert.throws(() => assertHold({ ...held, status }, 'buyer', now), { code: 409 });
  }
});

test('reschedule retains common segments, including buffers, and reserves room for notifications', () => {
  const before = interval(visit), after = interval(visit, '2030-01-02T04:15:00.000Z');
  assert.deepEqual(changes(before, after), { remove: [before[0]], add: [after.at(-1)] });
  assert.deepEqual(changes(before, before), { remove: [], add: [] });
  assert.doesNotThrow(() => budget(100));
  assert.throws(() => budget(101), { code: 409 });
  assert.throws(() => changes(Array(43).fill('a'), Array(43).fill('b')), { code: 409 });
  const keys = Array.from({ length: 100 }, () => slotId('business', before[0]));
  assert.equal(new Set(keys).size, 1); // key determinism only; race test requires Appwrite.
});

test('walk service, pickup, delivery and failure paths with actor checks at each hop', () => {
  for (const [kind, delivery, path] of [
    ['bookings', false, ['pending','confirmed','in_progress','completed']],
    ['orders', false, ['pending','confirmed','preparing','ready','completed']],
    ['orders', true, ['pending','confirmed','preparing','ready','out_for_delivery','completed']],
    ['orders', true, ['pending','confirmed','preparing','ready','out_for_delivery','delivery_failed','returned']],
  ]) {
    for (let i = 1; i < path.length; i++) {
      const actor = path[i-1] === 'out_for_delivery' ? 'delivery' : 'business';
      assert.ok(canTransition(kind, path[i-1], path[i], actor, delivery));
      assert.ok(!canTransition(kind, path[i-1], path[i], 'customer', delivery));
    }
    for (const next of path) assert.ok(!canTransition(kind, path.at(-1), next, 'business', delivery));
  }
  assert.equal(canTransition('orders', 'delivery_failed', 'completed', 'delivery', true), false);
  assert.equal(canTransition('bookings', 'confirmed', 'cancelled', 'customer'), true);
});

test('schema keeps reservation and event data private, with valid index references', () => {
  const tables = JSON.parse(readFileSync(new URL('../../appwrite/schema.json', import.meta.url)));
  for (const key of ['booking_holds', 'record_events', 'business_drafts', 'inventory_movements', 'slot_locks']) {
    assert.equal(tables[key].public, undefined);
  }
  for (const [name, table] of Object.entries(tables)) {
    for (const [, ...columns] of Object.values(table.indexes || {})) {
      for (const column of columns) assert.ok(column in table.columns, name + '.' + column);
    }
  }
});
