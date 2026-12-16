import assert from 'node:assert/strict';
import test from 'node:test';
import { canAcknowledgeCash, canTransition, id, integer, orderLines, refundAmount, refundDecision, segmentTimes, slotId, slotTimes, stableId } from '../../appwrite/functions/marketplace-api/domain.mjs';

const now = Date.parse('2030-01-02T08:00:00.000Z');

test('cart validation preserves legacy orders and rejects ambiguous quantities', () => {
  const first = { productId: 'p-one', quantity: 2 };
  const second = { productId: 'p-two', quantity: 1 };
  assert.deepEqual(orderLines({ ...first, items: null }), [first]);
  assert.deepEqual(orderLines({ items: JSON.stringify([{ ...first, priceMinor: 0 }, second]) }), [first, second]);
  for (const invalid of [[], [first, first], [{ ...first, quantity: 0 }], Array(13).fill(first)]) {
    assert.throws(() => orderLines({ items: JSON.stringify(invalid) }));
  }
});

test('overlapping appointments produce the same independent slot locks', () => {
  const first = slotTimes('2030-01-02T09:00:00.000Z', 60, now);
  const second = slotTimes('2030-01-02T09:30:00.000Z', 45, now);
  const adjacent = slotTimes('2030-01-02T10:00:00.000Z', 15, now);
  assert.deepEqual(first.filter(slot => second.includes(slot)), ['2030-01-02T09:30:00.000Z', '2030-01-02T09:45:00.000Z']);
  assert.ok(!first.includes(adjacent[0]));
  assert.equal(slotId('barber', first[2]), slotId('barber', second[0]));
  assert.notEqual(slotId('barber', first[2]), slotId('salon', second[0]));
});

test('slot boundaries reject invalid dates, off-grid times, unreasonable durations and expired appointments', () => {
  for (const value of ['2030-02-30T09:00:00.000Z', '2030-01-02T09:01:00.000Z', '2030-01-02T08:00:00.000Z', '2030-09-02T09:00:00.000Z']) {
    assert.throws(() => slotTimes(value, 15, now));
  }
  assert.throws(() => slotTimes('2030-01-02T09:00:00.000Z', 721, now));
  assert.throws(() => slotTimes('2030-01-02T09:00:00.000Z', 35, now));
  assert.equal(segmentTimes(now, 720).length, 48);
});

test('cash receipts require completed offline sales and an authorized collector', () => {
  const sale = { status: 'completed', paymentMethod: 'cash_on_delivery', deliveryId: 'courier', customerId: 'buyer' };
  for (const role of ['owner', 'manager', 'staff']) assert.ok(canAcknowledgeCash(sale, role, 'member'));
  assert.ok(canAcknowledgeCash(sale, 'delivery', 'courier'));
  assert.equal(canAcknowledgeCash(sale, 'delivery', 'other'), false);
  assert.equal(canAcknowledgeCash(sale, 'staff', 'buyer'), false);
  assert.equal(canAcknowledgeCash(sale, undefined, 'outsider'), false);
  assert.equal(canAcknowledgeCash({ ...sale, status: 'cancelled' }, 'owner', 'member'), false);
  assert.equal(canAcknowledgeCash({ ...sale, paymentMethod: 'online' }, 'owner', 'member'), false);
  assert.equal(canAcknowledgeCash({ ...sale, paymentMethod: 'pay_at_store' }, 'delivery', 'courier'), false);
});

test('account role and prior state constrain fulfillment', () => {
  assert.equal(canTransition('orders', 'pending', 'confirmed', 'customer'), false);
  assert.equal(canTransition('orders', 'pending', 'cancelled', 'customer'), true);
  assert.equal(canTransition('orders', 'confirmed', 'completed', 'business', true), false);
  assert.equal(canTransition('orders', 'confirmed', 'out_for_delivery', 'business', true), false);
  assert.equal(canTransition('orders', 'ready', 'out_for_delivery', 'business', true), true);
  assert.equal(canTransition('orders', 'out_for_delivery', 'completed', 'delivery', true), true);
  assert.equal(canTransition('bookings', 'confirmed', 'completed', 'delivery'), false);
  assert.equal(canTransition('bookings', 'completed', 'cancelled', 'business'), false);
  assert.equal(canTransition('bookings', 'pending', 'confirmed', undefined), false);
});

test('server validators reject unsafe IDs and non-integer money and quantity values', () => {
  for (const value of ['_leading', 'spaces here', 'a/b', 'x'.repeat(37), null]) assert.throws(() => id(value));
  for (const value of ['1', 0.1, -1, Infinity, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => integer(value, 'Price', 0, 1000));
  assert.equal(integer(0, 'Price', 0, 1000), 0);
  assert.match(stableId('customer', 'book', 'request'), /^[a-f0-9]{36}$/);
  assert.notEqual(stableId('ab', 'c'), stableId('a', 'bc'));
});

test('cash refund eligibility uses the stored amount and an acknowledged buyer purchase', () => {
  const row = { customerId: 'buyer', cashReceivedAt: '2030-01-01', status: 'completed', totalMinor: 780 };
  assert.equal(refundAmount(row, 'buyer'), 780);
  assert.equal(refundAmount({ ...row, totalMinor: undefined, priceMinor: 100 }, 'buyer'), 100);
  assert.throws(() => refundAmount(row, 'other'));
  assert.throws(() => refundAmount({ ...row, cashReceivedAt: null }, 'buyer'));
  assert.throws(() => refundAmount({ ...row, totalMinor: 0 }, 'buyer'));
});

test('refund decisions allow same-state retries and reject reversals and settlement claims', () => {
  for (const status of ['approved', 'declined']) {
    assert.equal(refundDecision('requested', status), status);
    assert.equal(refundDecision(status, status), status);
  }
  assert.throws(() => refundDecision('declined', 'approved'));
  assert.throws(() => refundDecision('approved', 'refunded'));
});
