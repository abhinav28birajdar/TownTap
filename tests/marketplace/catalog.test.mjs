import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectPages,
  distanceKm,
  matchesSearch,
  openStatus,
  parseHours,
  summarize,
} from '../../marketplace/catalog.ts';

const day = (time) => Date.parse('2026-12-28T' + time + ':00+05:30');
const shop = { hours: JSON.stringify([[1200, 120], [600, 1080], null, null, null, null, null]) };

test('opening labels respect overnight shifts, exclusive closing times and breaks in India', () => {
  assert.equal(openStatus(shop, day('01:59')), 'Open now');
  assert.equal(openStatus(shop, day('02:00')), 'Closed');
  assert.equal(openStatus(shop, day('10:00')), 'Open now');
  assert.equal(openStatus(shop, day('18:00')), 'Closed');
  const withBreak = { ...shop, breakStart: 780, breakEnd: 840 };
  assert.equal(openStatus(withBreak, day('13:00')), 'On break');
  assert.equal(openStatus(withBreak, day('14:00')), 'Open now');
  assert.equal(openStatus({ ...shop, holidays: '["2026-12-28"]' }, day('01:15')), 'Closed today');
});

test('bad and missing hours never crash a shop or produce an open badge', () => {
  for (const hours of [
    undefined,
    'invalid',
    'null',
    '[]',
    '[null,null,null,null,null,null,null]',
    '[[0,1500],null,null,null,null,null,null]',
    '[[0,1],null,null,null,null,null,null]',
  ]) {
    assert.equal(parseHours(hours), undefined);
    assert.equal(openStatus({ hours }, day('10:00')), undefined);
  }
  assert.equal(openStatus({ ...shop, holidays: 'invalid' }, day('12:00')), undefined);
  assert.equal(openStatus({ ...shop, timeZone: 'Europe/London' }, day('12:00')), undefined);
});

test('distance handles missing pins, same point and crossing the date line', () => {
  const here = { latitude: 0, longitude: 179.99 };
  assert.equal(distanceKm({}, here), Infinity);
  assert.equal(distanceKm(here), Infinity);
  assert.equal(distanceKm(here, here), 0);
  assert.ok(Math.abs(distanceKm({ latitude: 0, longitude: -179.99 }, here) - 2.224) < 0.01);
});

test('search matches words across category, shop, area and offering', () => {
  const labels = ['Bluebird', undefined, 'Florist', 'Pune', 'Seasonal bouquet'];
  assert.equal(matchesSearch(' PUNE  florist bouquet ', labels), true);
  assert.equal(matchesSearch('bakery', labels), false);
  assert.equal(matchesSearch(' ', []), true);
});

test('listing prices omit sold out items and ratings include reviews past the first page', async () => {
  const records = Array.from({ length: 101 }, (_, i) => ({
    $id: String(i),
    businessId: 'store',
    rating: i === 100 ? 1 : 5,
  }));
  const cursors = [];
  const rows = await collectPages(async (cursor) => {
    cursors.push(cursor);
    return cursor ? records.slice(99) : records.slice(0, 100);
  });
  assert.deepEqual(cursors, [undefined, '99']);
  const result = new Map(
    summarize(
      ['store', 'second'],
      [
        { businessId: 'store', priceMinor: 100, stock: 0, name: 'Sold out' },
        { businessId: 'store', priceMinor: 700, name: 'Service' },
        { businessId: 'store', priceMinor: 500, stock: 1, name: 'Product' },
        { businessId: 'second', priceMinor: 120, stock: 0, name: 'Unavailable' },
      ],
      rows,
    ),
  );
  assert.equal(result.get('store').count, 101);
  assert.equal(result.get('store').rating, 501 / 101);
  assert.equal(result.get('store').low, 500);
  assert.equal(result.get('second').rating, undefined);
  assert.equal(result.get('second').low, undefined);
});

test('a stalled or cancelled catalog query stops safely', async () => {
  const batch = Array.from({ length: 100 }, (_, i) => ({ $id: String(i) }));
  await assert.rejects(
    collectPages(async () => batch),
    /stalled/,
  );
  const control = new AbortController();
  let requests = 0;
  await assert.rejects(
    collectPages(async () => {
      requests++;
      control.abort();
      return batch;
    }, control.signal),
    /cancelled/,
  );
  assert.equal(requests, 1);
});
