import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import marketplace from '../../appwrite/functions/marketplace-api/index.mjs';
import { stableId } from '../../appwrite/functions/marketplace-api/domain.mjs';

// Exercise the function and the installed SDK over loopback. Only the TablesDB
// calls needed by this journey are modeled. Staging still verifies actual ACLs,
// transactions under contention, provider behavior and realtime delivery.
async function fixture(t) {
  const tables = new Map();
  const seed = (table, id, data) => tables.set(table + '/' + id, { $id: id, ...data });
  seed('business_private', 'shop', { name: 'Test shop', ownerId: 'owner', status: 'approved', radius: 4 });
  seed('businesses', 'shop', { longitude: 73.81, latitude: 18.5 });
  seed('products', 'bread', { businessId: 'shop', stock: 4, priceMinor: 8000, active: true, name: 'Bread' });
  seed('business_members', stableId('shop', 'courier'), {
    businessId: 'shop', role: 'delivery', displayName: 'Rider', userId: 'courier', online: true,
  });
  let pending;
  const faults = [];
  const server = createServer(async (req, res) => {
    const reply = (data, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    try {
      const { pathname, searchParams } = new URL(req.url, 'http://localhost');
      const { method } = req;
      const parts = [];
      for await (const part of req) parts.push(part);
      const body = JSON.parse(Buffer.concat(parts).toString() || '{}');
      if (pathname === '/v1/account') {
        return reply({ $id: req.headers['x-appwrite-jwt'], labels: [], status: true, emailVerification: true });
      }
      assert.equal(req.headers['x-appwrite-key'], 'fixture');
      if (pathname === '/v1/tablesdb/transactions') {
        assert.equal(pending, undefined);
        pending = structuredClone(tables);
        return reply({ $id: 'tx' });
      }
      if (pathname === '/v1/tablesdb/transactions/tx') {
        if (body.commit) {
          tables.clear();
          pending.forEach((value, key) => tables.set(key, value));
        } else assert.equal(body.rollback, true);
        pending = undefined;
        return reply({});
      }
      const base = '/v1/tablesdb/marketplace/tables/';
      assert.ok(pathname.startsWith(base), pathname);
      const [table, rows, pathId, column, op] = pathname.slice(base.length).split('/');
      assert.equal(rows, 'rows');
      const db = (body.transactionId || searchParams.get('transactionId')) ? pending : tables;
      const id = body.rowId ?? pathId;
      const key = table + '/' + id;
      const row = db.get(key);
      if (pathId === 'query' || (!pathId && method === 'GET')) {
        const queries = body.queries ?? [...searchParams.values()];
        let matches = [...db].filter(([k]) => k.startsWith(table + '/')).map(([, data]) => data);
        for (const encoded of queries) {
          const query = JSON.parse(encoded);
          if (query.method === 'equal') {
            matches = matches.filter(item => query.values.includes(item[query.attribute]));
          }
        }
        return reply({ rows: matches, total: matches.length });
      }
      if (!row && !['POST', 'PUT'].includes(method)) return reply({ code: 404, message: 'Missing row' }, 404);
      if (method === 'GET') return reply(row);
      if (method === 'DELETE') {
        db.delete(key);
        return reply({});
      }
      if (op) {
        assert.ok(['increment', 'decrement'].includes(op));
        row[column] += (op === 'increment' ? 1 : -1) * body.value;
        return reply(row);
      }
      if (method === 'POST' && row) return reply({ code: 409, message: 'Existing row' }, 409);
      const next = { ...row, $id: id, ...body.data, $permissions: body.permissions ?? row?.$permissions };
      db.set(key, next);
      return reply(next);
    } catch (err) {
      faults.push(err);
      reply({ code: 500, message: 'Unexpected fixture request' }, 500);
    }
  });
  const env = {
    APPWRITE_FUNCTION_PROJECT_ID: 'fixture',
    TOWNTAP_DATABASE_ID: 'marketplace',
    TOWNTAP_PUSH_PROJECT_ID: '',
    TOWNTAP_ROUTING_ORIGIN: 'https://routes.example.test',
    APPWRITE_FUNCTION_API_ENDPOINT: '',
  };
  const before = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  t.after(() => {
    server.close();
    server.closeAllConnections();
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  env.APPWRITE_FUNCTION_API_ENDPOINT = 'http://127.0.0.1:' + server.address().port + '/v1';
  Object.assign(process.env, env);
  const localFetch = globalThis.fetch;
  const route = { distance: 875, duration: 170, geometry: { coordinates: [[73.8, 18.5], [73.82, 18.501]] } };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const target = new URL(url.url ?? url);
    if (target.hostname === '127.0.0.1' && target.port === String(server.address().port)) {
      return localFetch(url, options);
    }
    assert.equal(target.origin, env.TOWNTAP_ROUTING_ORIGIN);
    assert.equal(target.pathname, '/route/v1/driving/73.8,18.5;73.82,18.501');
    return Response.json({ routes: [route] });
  });
  async function request(uid, input, expected = 200) {
    const result = await marketplace({
      req: { method: 'POST', headers: { 'x-appwrite-user-jwt': uid, 'x-appwrite-key': 'fixture' },
        bodyText: JSON.stringify(input) },
      res: { json: (payload, status = 200) => ({ payload, status }) },
      error: message => faults.push(new Error(message)),
    });
    if (faults.length) throw faults[0];
    assert.equal(result.status, expected, input.action + ' · ' + (result.payload.error ?? 'unexpected success'));
    return result.payload.data;
  }
  return { request, tables, route };
}

const checkout = {
  action: 'order', requestId: 'basket', productId: 'bread', quantity: 2, expectedTotal: 16000,
  paymentMethod: 'cash_on_delivery', deliveryAddress: 'Fixture address', verifyHandoff: true,
  deliveryLatitude: 18.501, deliveryLongitude: 73.82,
};
const status = (recordId, value, extra) => ({
  action: 'changeStatus', kind: 'orders', recordId, status: value, ...extra,
});

test('checkout enforces coverage, rolls back unavailable orders and keeps pickup codes private', async t => {
  const { tables, request } = await fixture(t);
  await request('buyer', { ...checkout, deliveryLatitude: 19 }, 409);
  assert.equal(tables.get('products/bread').stock, 4);
  const input = { ...checkout, paymentMethod: 'pay_at_store' };
  const order = await request('buyer', input);
  assert.equal(order.deliveryLatitude, undefined);
  assert.equal(order.deliveryAddress, null);
  const again = await request('buyer', input);
  assert.equal(again.$id, order.$id);
  assert.equal(tables.get('products/bread').stock, 2);
  const key = 'handoff_codes/' + order.$id;
  assert.deepEqual(tables.get(key).$permissions, ['read("user:buyer")']);
  assert.match(tables.get(key).code, /^[1-9]\d{5}$/);
  assert.equal(order.code, undefined);
  for (const step of ['confirmed', 'preparing', 'ready']) await request('owner', status(order.$id, step));
  await request('owner', status(order.$id, 'completed', { code: '000000' }), 403);
  assert.equal(tables.get('orders/' + order.$id).status, 'ready');
  await request('owner', status(order.$id, 'completed', { code: tables.get(key).code }));
  assert.equal(tables.has(key), false);
});

test('dispatch limits chat and GPS to the active assignment and redacts delivery history', async t => {
  const { tables, request, route } = await fixture(t);
  const { $id: recordId } = await request('buyer', checkout);
  const code = tables.get('handoff_codes/' + recordId).code;
  for (const step of ['confirmed', 'preparing', 'ready']) await request('owner', status(recordId, step));
  const member = tables.get('business_members/' + stableId('shop', 'courier'));
  member.online = false;
  const dispatch = status(recordId, 'out_for_delivery', { deliveryId: 'courier' });
  await request('owner', dispatch, 400);
  tables.get('business_members/' + stableId('shop', 'courier')).online = true;
  await request('owner', dispatch);
  const contact = { action: 'deliveryContact', recordId };
  await request('other', contact, 403);
  assert.equal((await request('buyer', contact)).name, 'Rider');
  const message = { action: 'deliveryMessage', recordId, requestId: 'hello', deliveryId: 'courier', body: 'At the gate' };
  await request('other', message, 403);
  const sent = await request('courier', message);
  assert.deepEqual(sent.$permissions.sort(), ['read("user:buyer")', 'read("user:courier")']);
  const position = { action: 'sendLocation', recordId, latitude: 18.5, longitude: 73.8, capturedAt: Date.now() };
  await request('other', position, 403);
  const directions = { action: 'deliveryRoute', recordId };
  await request('buyer', directions, 409);
  await request('courier', position);
  assert.ok(tables.has('live_locations/' + recordId));
  await request('other', directions, 403);
  const eta = await request('buyer', directions);
  assert.equal(eta.seconds, 170);
  assert.deepEqual(eta.points, route.geometry.coordinates);
  route.geometry.coordinates[0] = null;
  await request('buyer', directions, 503);
  await request('courier', status(recordId, 'completed', { code: '000000' }), 403);
  await request('courier', status(recordId, 'completed', { code }));
  assert.equal(tables.has('live_locations/' + recordId), false);
  assert.equal(tables.has('handoff_codes/' + recordId), false);
  await request('courier', { ...message, requestId: 'after' }, 403);
  await request('buyer', contact, 403);
  const receipt = { action: 'acknowledgeCash', kind: 'orders', recordId };
  await request('buyer', receipt, 403);
  await request('courier', receipt);
  const history = await request('courier', { action: 'deliveryHistory' });
  assert.equal(history.rows.length, 1);
  assert.equal(history.rows[0].collected, true);
  for (const key of ['deliveryAddress', 'deliveryLatitude', 'deliveryLongitude', 'customerId', '$permissions']) {
    assert.equal(key in history.rows[0], false);
  }
  assert.deepEqual((await request('other', { action: 'deliveryHistory' })).rows, []);
});

test('changing the shop pin updates both records and removing it cannot bypass a delivery radius', async t => {
  const { tables, request } = await fixture(t);
  const edit = { action: 'editBusiness', businessId: 'shop', name: 'Test shop', description: 'A bakery' };
  await request('owner', { ...edit, latitude: 89, longitude: 73 }, 400);
  await request('owner', { ...edit, latitude: 18.51, longitude: 73.8 });
  for (const table of ['businesses', 'business_private']) {
    assert.equal(tables.get(table + '/shop').latitude, 18.51);
    assert.equal(tables.get(table + '/shop').longitude, 73.8);
  }
  await request('owner', { ...edit, removeLocation: true });
  await request('buyer', checkout, 409);
  assert.equal(tables.get('products/bread').stock, 4);
  await request('buyer', { ...checkout, paymentMethod: 'pay_at_store' });
});
