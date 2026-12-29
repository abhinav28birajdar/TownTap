import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { drainStock, drainOffers } from '../../appwrite/functions/marketplace-api/notices.mjs';
import marketplace from '../../appwrite/functions/marketplace-api/index.mjs';
import { stableId } from '../../appwrite/functions/marketplace-api/domain.mjs';

const { Client, TablesDB } = createRequire(new URL('../../appwrite/functions/marketplace-api/package.json',import.meta.url))('node-appwrite');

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
    businessId: 'shop', role: 'delivery', verification:'approved', displayName: 'Rider', userId: 'courier', online: true,
  });
  let pending;
  let revision=Date.now();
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
      if(pathname==='/v1/account/sessions/current'){
        return reply({$id:'session',userId:req.headers['x-appwrite-jwt'],deviceName:'Phone',provider:'email',$createdAt:'2026-12-12T06:00:00Z'});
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
        const queries = body.queries ?? [...searchParams].filter(([k])=>k.startsWith('queries')).map(([,value])=>value);
        let matches = [...db].filter(([k]) => k.startsWith(table + '/')).map(([, data]) => data);
        for (const encoded of queries) {
          const query = JSON.parse(encoded);
          if(query.method==='orderAsc'&&query.attribute==='$id')matches.sort((a,b)=>a.$id<b.$id?-1:a.$id>b.$id?1:0);
          if(query.method==='greaterThan')matches=matches.filter(item=>item[query.attribute]>query.values[0]);
          if(query.method==='limit')matches=matches.slice(0,query.values[0]);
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
      const next = { ...row, $id: id, ...body.data, $updatedAt:new Date(++revision).toISOString(), $permissions: body.permissions ?? row?.$permissions };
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
  route.legs=[{steps:[{distance:304,name:'Market Street',maneuver:{type:'turn',modifier:'left'}}]}];
  const eta = await request('buyer', directions);
  assert.equal(eta.steps,undefined);
  assert.equal((await request('courier',directions)).steps[0].action,'turn left');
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
async function offeredDelivery(t) {
  const tools = await fixture(t);
  const { request, tables } = tools;
  const { $id: recordId } = await request('buyer', { ...checkout, workflows: true });
  const code = tables.get('handoff_codes/' + recordId).code;
  for (const stage of ['confirmed', 'preparing', 'ready']) await request('owner', status(recordId, stage));
  const offer = { action: 'offerDelivery', recordId, driverId: 'courier', feeMinor: 800 };
  const step = stage => ({ action: 'dispatchStep', recordId, revision:tables.get('dispatches/'+recordId).$updatedAt, stage, reason: 'Unable to collect' });
  await request('owner', status(recordId, 'out_for_delivery', { deliveryId: 'courier' }), 409);
  await request('other', offer, 403);
  const task = await request('owner', offer);
  assert.equal(task.stage, 'offered');
  assert.equal(task.deliveryAddress, undefined);
  assert.deepEqual(task.$permissions.sort(), ['read("user:courier")', 'read("user:owner")']);
  await request('owner', offer, 409);
  return { ...tools, recordId, offer, step, code };
}

test('delivery offers are private, sequenced, revocable and retryable after refusal', async t => {
  const { request, tables, step, offer, recordId } = await offeredDelivery(t);
  await request('other', step('accepted'), 403);
  await request('owner', step('accepted'), 403);
  await request('courier', step('picked_up'), 409);
  await request('courier', {...step('accepted'), revision:'stale'}, 409);
  await request('courier', step('declined'));
  await request('owner', offer);
  await request('owner', step('withdrawn'));
  await request('owner', offer);
  await request('courier', step('accepted'));
  await request('courier', step('at_shop'));
  await request('courier', step('picked_up'));
  await request('owner', step('withdrawn'), 409);
  assert.ok(!tables.get('orders/'+recordId).$permissions.includes('read("user:courier")'));
  await request('courier', step('en_route'));
  assert.ok(tables.get('orders/'+recordId).$permissions.includes('read("user:courier")'));
});

test('arrival, handoff code, receipt, settlement, ratings and returns require the right parties', async t => {
  const { request, tables, step, code, recordId } = await offeredDelivery(t);
  for(const stage of ['accepted','at_shop','picked_up','en_route'])await request('courier',step(stage));
  await request('courier', status(recordId, 'completed', {code}), 409);
  await request('courier', step('arrived'));
  await request('courier', status(recordId, 'completed', {code:'000000'}), 403);
  await request('courier', status(recordId, 'completed', {code}));
  const settlement={ action:'settlement',recordId, get revision(){return tables.get('dispatches/'+recordId).$updatedAt;} };
  await request('courier',settlement,409);
  await request('owner',{action:'acknowledgeCash',kind:'orders',recordId});
  await request('owner',settlement,403);
  assert.equal((await request('courier',settlement)).settlement,'submitted');
  await request('courier',settlement,403);
  assert.ok((await request('owner',settlement)).paidAt);
  const rate={action:'rateItem',kind:'orders',target:'products',targetId:'bread',recordId,rating:4,body:'Lovely'};
  await request('other',rate,403);
  await request('buyer',{...rate,targetId:'unrelated'},403);
  const rating=await request('buyer',rate);
  assert.deepEqual(rating.$permissions,['read("any")']);
  assert.equal(rating.userId,undefined);
  assert.equal((await request('buyer',{...rate,rating:5})).$id,rating.$id);
  const privateRating=await request('buyer',{...rate,target:'delivery'});
  assert.ok(!privateRating.$permissions.includes('read("any")'));
  assert.equal(privateRating.targetId,'courier');
  const start={action:'requestReturn',recordId,reason:'Wrong item'};
  await request('other',start,403);
  await request('buyer',start);
  const accept={action:'decideReturn',recordId,get revision(){return tables.get('returns/'+recordId).$updatedAt;},stage:'approved',note:'Bring the item to the shop.'};
  await request('buyer',accept,403);
  await request('owner',{...accept,stage:'received'},409);
  await request('owner',accept);
  await request('owner',{...accept,stage:'received'});
  assert.equal(tables.get('returns/'+recordId).stage,'received');
});

test('profile pause preserves restoration access and prevents new purchases', async t => {
  const {request,tables}=await fixture(t);
  const privacy=kind=>({action:'accountRequest',kind});
  await request('buyer',privacy('restore'),409);
  await request('buyer',privacy('deactivate'));
  assert.equal((await request('buyer',{action:'capabilities'})).workflows,true);
  assert.equal((await request('buyer',{action:'accessState'})).paused,true);
  await request('buyer',checkout,403);
  await request('buyer',privacy('restore'));
  assert.equal((await request('buyer',{action:'accessState'})).paused,false);
  await request('buyer',privacy('delete'));
  await request('buyer',privacy('delete'),409);
  assert.equal([...tables.keys()].filter(k=>k.startsWith('support_tickets/')).length,1);
});

test('scheduled orders reserve one delivery window and release it on cancellation',async t=>{
  const { request,tables }=await fixture(t);
  const business=tables.get('business_private/shop');
  business.hours=JSON.stringify(Array(7).fill([540,1080]));
  business.deliveryFeeMinor=500;
  const day=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
  const deliverAt=day+'T06:00:00.000Z';
  const order={...checkout,deliverAt,workflows:true,expectedTotal:16500};
  await request('buyer',{...order,expectedTotal:16000},409);
  const first=await request('buyer',order);
  assert.equal(first.totalMinor,16500);
  assert.equal(first.deliverAt,deliverAt);
  const another={...order,requestId:'second'};
  await request('other',another,409);
  assert.equal(tables.get('products/bread').stock,2);
  await request('buyer',status(first.$id,'cancelled'));
  await request('other',another);
});
test('failed delivery returns to stock only once after courier and owner checks',async t=>{
  const {request,tables,step,recordId}=await offeredDelivery(t);
  for(const stage of ['accepted','at_shop','picked_up','en_route'])await request('courier',step(stage));
  await request('courier',{action:'accountRequest',kind:'deactivate'},409);
  await request('courier',status(recordId,'delivery_failed',{reason:'Customer unavailable'}));
  assert.equal(tables.get('orders/'+recordId).deliveryStage,'failed');
  assert.equal(tables.has('handoff_codes/'+recordId),false);
  await request('owner',status(recordId,'returned'),409);
  await request('courier',step('returning'));
  await request('courier',step('back_at_shop'));
  await request('owner',status(recordId,'returned'));
  await request('owner',status(recordId,'returned'),403);
  assert.equal(tables.get('products/bread').stock,4);
  assert.equal(tables.get('dispatches/'+recordId).stage,'returned');
});

test('cash refund transfer cannot be self-confirmed or repeated',async t=>{
  const {request,tables}=await fixture(t);
  const {$id:recordId}=await request('buyer',{...checkout,paymentMethod:'pay_at_store',deliveryAddress:''});
  const code=tables.get('handoff_codes/'+recordId).code;
  for(const stage of ['confirmed','preparing','ready','completed'])await request('owner',status(recordId,stage,{code}));
  const ref={kind:'orders',recordId};
  await request('owner',{...ref,action:'acknowledgeCash'});
  const refund=await request('buyer',{...ref,action:'requestRefund',reason:'Incorrect item'});
  const refundId=refund.$id;
  const transfer={action:'refundTransfer',refundId};
  await request('owner',transfer,409);
  await request('owner',{action:'decideRefund',refundId,status:'approved',note:'Bring your receipt.'});
  await request('buyer',transfer,403);
  assert.ok((await request('owner',transfer)).repaidAt);
  await request('owner',transfer,403);
  await request('other',transfer,403);
  assert.ok((await request('buyer',transfer)).receivedAt);
  await request('buyer',transfer,409);
});

test('storefront questions and replies stay private and respect either party blocking contact',async t=>{
  const {request,tables}=await fixture(t);
  const ask={action:'teamNote',requestId:'question',businessId:'shop',body:'Are you open tomorrow?'};
  const first=await request('buyer',ask);
  assert.deepEqual(first.$permissions.sort(),['read("user:buyer")','read("user:owner")']);
  assert.equal((await request('buyer',ask)).$id,first.$id);
  const reply={action:'teamNote',requestId:'reply',replyId:first.$id,body:'Yes'};
  await request('other',reply,403);
  const response=await request('owner',reply);
  assert.equal(response.threadId,first.threadId);
  assert.equal(response.recipientId,'buyer');
  tables.set('account_blocks/'+stableId('owner','buyer'),{userId:'owner',peerId:'buyer'});
  await request('buyer',{...ask,requestId:'blocked'},403);
  await request('owner',{...reply,requestId:'notallowed'},403);
});

test('staff schedule, assigned task, role change and completion use current membership',async t=>{
  const {request,tables}=await fixture(t);
  const key=stableId('shop','worker');
  const member={$id:key,businessId:'shop',userId:'worker',role:'staff',$updatedAt:new Date().toISOString()};
  tables.set('business_members/'+key,member);
  const schedule={action:'staffSchedule',recordId:key,revision:member.$updatedAt,displayName:'Aditi',workDays:'12345',startMinute:540,endMinute:1080};
  await request('other',schedule,403);
  await request('owner',schedule);
  const assign={action:'assignWork',requestId:'task',recordId:key,description:'Prepare pickup',dueAt:new Date(Date.now()+86400000).toISOString()};
  await request('other',assign,403);
  const task=await request('owner',assign);
  const finish={action:'finishWork',recordId:task.$id,revision:task.$updatedAt};
  await request('other',finish,403);
  const started=await request('worker',finish);
  assert.equal(started.status,'started');
  await request('worker',finish,409);
  const complete=await request('worker',{...finish,revision:started.$updatedAt});
  assert.equal(complete.status,'completed');
  await request('worker',{...finish,revision:complete.$updatedAt},403);
});

test('restock subscriptions notify the subscriber and preserve a single inventory adjustment on replay',async t=>{
  const {request,tables}=await fixture(t);
  tables.get('products/bread').stock=0;
  const watch={action:'stockWatch',productId:'bread'};
  assert.equal((await request('buyer',watch)).enabled,true);
  const restock={action:'restock',offeringId:'bread',quantity:4,reason:'Delivery',requestId:'restock'};
  await request('owner',restock);
  await request('owner',restock);
  assert.equal(tables.get('products/bread').stock,4);
  assert.equal([...tables.keys()].filter(k=>k.startsWith('stock_watches/')).length,0);
  assert.equal([...tables.values()].filter(row=>row.userId==='buyer'&&/back in stock/.test(row.body)).length,1);
  await request('buyer',watch,409);
});

test('one sign-in event per session creates one private security notice',async t=>{
  const {request,tables}=await fixture(t);
  for(let n=0;n<2;n++)await request('buyer',{action:'recordLogin'});
  const events=[...tables].filter(([key])=>key.startsWith('session_events/'));
  assert.equal(events.length,1);
  assert.equal(events[0][1].provider,'email');
  assert.deepEqual(events[0][1].$permissions,['read("user:buyer")']);
  assert.equal([...tables.values()].filter(row=>row.userId==='buyer'&&/Security/.test(row.body)).length,1);
});

test('courier evidence is required, only owners review it and changed identities need a fresh decision',async t=>{
  const {request,tables}=await fixture(t);
  const recordId=stableId('shop','courier');
  const key='business_members/'+recordId;
  Object.assign(tables.get(key),{verification:'required',vehicle:'Bike',vehicleNumber:'MH-01', $updatedAt:'2026-12-12T06:00:00Z'});
  const command=(status)=>({action:'verifyCourier',status,recordId,revision:tables.get(key).$updatedAt,note:'Checked'});
  await request('courier',command('pending'),400);
  tables.set('record_photos/photo',{kind:'courierDoc',recordId});
  await request('courier',command('pending'));
  await request('courier',command('approved'),403);
  await request('other',command('approved'),403);
  await request('owner',command('approved'));
  const profile={action:'memberProfile',recordId,revision:tables.get(key).$updatedAt,displayName:'Rider',online:true,
    vehicle:'Scooter',vehicleNumber:'MH-02',availability:'Weekdays'};
  await request('courier',profile);
  assert.equal(tables.get(key).verification,'pending');
});

test('shop closure is owner-only, stops checkout and does not duplicate the support ticket',async t=>{
  const {request,tables}=await fixture(t);
  const close={action:'accountRequest',kind:'close_shop',businessId:'shop'};
  await request('other',close,403);
  await request('owner',close);
  await request('owner',close);
  assert.equal(tables.get('businesses/shop').accepting,false);
  assert.equal([...tables.keys()].filter(k=>k.startsWith('support_tickets/')).length,1);
  await request('buyer',checkout,409);
});

test('a missing verification, a pending decision or new evidence prevents courier acceptance',async t=>{
  const {request,recordId,tables,step,offer}=await offeredDelivery(t);
  const key='business_members/'+stableId('shop','courier');
  tables.get(key).verification='pending';
  await request('courier',step('accepted'),409);
  await request('owner',step('withdrawn'));
  for(const stage of [undefined,'required','rejected','pending']){
    tables.get(key).verification=stage;
    await request('owner',offer,409);
    assert.equal(tables.get('dispatches/'+recordId).stage,'withdrawn');
  }
  tables.get(key).verification='approved';
  await request('owner',offer);
  await request('courier',step('accepted'));
  assert.equal(tables.get('dispatches/'+recordId).stage,'accepted');
});

test('workflow capabilities, private drafts and notification preferences work with older clients',async t=>{
  const {request,tables}=await fixture(t);
  assert.equal((await request('buyer',{action:'capabilities'})).advanced,true);
  assert.deepEqual(await request('buyer',{action:'applicationTarget'}),{recordId:stableId('business','buyer')});
  tables.set('record_photos/doc',{$id:'doc',recordId:stableId('business','buyer'),kind:'document'});
  await request('buyer',{action:'publishShopImage',photoId:'doc'},403);
  tables.set('record_photos/photo',{$id:'photo',recordId:stableId('business','buyer'),kind:'draftCover'});
  await request('other',{action:'publishShopImage',photoId:'photo'},403);
  const prefs={action:'savePushPreferences',business:false,messages:true,purchases:true,support:true};
  await request('buyer',{...prefs,security:false,promotions:true});
  await request('buyer',prefs);
  const row=tables.get('push_preferences/buyer');
  assert.equal(row.security,false);
  assert.equal(row.promotions,true);
  assert.deepEqual(row.$permissions,['read("user:buyer")']);
  await request('buyer',{...prefs,promotions:'yes'},400);
});

test('new offers only notify opted-in followers, paginate and stop when paused',async t=>{
  const {request,tables}=await fixture(t);
  const db=new TablesDB(new Client().setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT).setProject('fixture').setKey('fixture'));
  const publish=(code)=>request('owner',{action:'saveCoupon',businessId:'shop',code,
    expires:new Date(Date.now()+86400000*5).toISOString().slice(0,10),minimumMinor:4000,discountMinor:500});
  for(let i=0;i<21;i++){
    const uid='customer'+i;
    const key=stableId(uid,'shop');
    tables.set('favorites/'+key,{$id:key,businessId:'shop',userId:uid,name:'Test shop'});
    if(i!==0)tables.set('push_preferences/'+uid,{$id:uid,userId:uid,promotions:i!==1});
  }
  tables.set('push_preferences/other',{$id:'other',userId:'other',promotions:true});
  const coupon=await publish('HELLO');
  assert.deepEqual(tables.get('offer_batches/'+coupon.$id).$permissions,[]);
  const first=await drainOffers(db,'marketplace');
  assert.ok(first<=15);
  assert.equal(first+await drainOffers(db,'marketplace'),19);
  assert.equal(await drainOffers(db,'marketplace'),0);
  const alerts=()=>[...tables].filter(([k])=>k.startsWith('notifications/')).map(([,n])=>n);
  assert.equal(new Set(alerts().map(n=>n.userId)).size,19);
  assert.ok(alerts().every(n=>n.body.includes('HELLO')&&!['customer0','customer1','other'].includes(n.userId)));
  const cancelled=await publish('PAUSED');
  await request('owner',{action:'pauseCoupon',recordId:cancelled.$id});
  assert.equal(await drainOffers(db,'marketplace'),0);
  assert.equal(alerts().length,19);
});

test('restocking more than one batch notifies each watcher exactly once',async t=>{
  const {request,tables}=await fixture(t);
  const db=new TablesDB(new Client().setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT).setProject('fixture').setKey('fixture'));
  tables.get('products/bread').stock=0;
  for(let i=0;i<26;i++){
    tables.set('stock_watches/sub'+i,{$id:'sub'+i,userId:'user'+i,productId:'bread',name:'Bread'});
  }
  const restock={action:'restock',offeringId:'bread',quantity:4,reason:'Delivery',requestId:'stock'};
  await request('owner',restock);
  assert.ok(tables.has('restock_batches/bread'));
  const users=()=>[...tables].filter(([k])=>k.startsWith('notifications/')).map(([,n])=>n.userId);
  assert.equal(users().length,20);
  await request('owner',restock);
  assert.equal(await drainStock(db,'marketplace'),6);
  assert.equal(await drainStock(db,'marketplace'),0);
  assert.equal(users().length,26);
  assert.equal(new Set(users()).size,26);
  assert.equal(tables.has('restock_batches/bread'),false);
});

test('courier applications keep applicants separate, require owner decisions and block unverified invitees',async t=>{
  const {request,tables}=await fixture(t);
  const apply={action:'courierApplication',businessId:'shop',name:'Arun',vehicle:'Bicycle'};
  await request('owner',apply,403);
  const row=await request('buyer',apply);
  assert.equal(row.status,'pending');
  assert.deepEqual(row.$permissions.sort(),['read("user:buyer")','read("user:owner")']);
  await request('buyer',apply,409);
  const decide={action:'courierDecision',recordId:row.$id,revision:row.$updatedAt,choice:'invite',note:'Available mornings'};
  await request('other',decide,403);
  await request('buyer',decide,403);
  await request('owner',{...decide,revision:'stale'},409);
  await request('owner',decide);
  await request('owner',decide,409);
  const key=stableId('shop','buyer');
  assert.equal(tables.get('business_invites/'+key).role,'delivery');
  await request('other',{action:'resolveInvite',inviteId:key,accept:true},403);
  await request('buyer',{action:'resolveInvite',inviteId:key,accept:true});
  assert.equal(tables.get('business_members/'+key).verification,'required');
  await request('buyer',apply,403);
});
test('only the applicant can withdraw and reapply after withdrawal',async t=>{
  const {request}=await fixture(t);
  const apply={action:'courierApplication',businessId:'shop',name:'A',vehicle:'Bike'};
  const row=await request('buyer',apply);
  const withdraw={action:'courierDecision',recordId:row.$id,choice:'withdraw',revision:row.$updatedAt};
  await request('owner',withdraw,403);
  assert.equal((await request('buyer',withdraw)).status,'withdrawn');
  const newer=await request('buyer',apply);
  await request('buyer',withdraw,409);
  assert.equal((await request('owner',{...withdraw,choice:'decline',revision:newer.$updatedAt,note:'No vacancy'})).status,'declined');
});
test('only the owner can restrict manager actions, including catalogue writes',async t=>{
  const {request,tables}=await fixture(t);
  const key=stableId('shop','worker');
  const member={$id:key,$updatedAt:'today',businessId:'shop',userId:'worker',role:'manager'};
  tables.set('business_members/'+key,member);
  const rule={action:'managerRules',recordId:key,restrictions:'catalogue,sales',revision:'today'};
  await request('worker',rule,403);
  await request('owner',{...rule,restrictions:'unknown'},400);
  const changed=await request('owner',rule);
  const stock={action:'restock',offeringId:'bread',quantity:3,requestId:'new',reason:'Supply'};
  await request('worker',stock,403);
  await request('owner',rule,409);
  await request('owner',{...rule,restrictions:'',revision:changed.$updatedAt});
  await request('worker',stock);
  assert.equal(tables.get('products/bread').stock,7);
});
test('home visit positions expire, are assignment-bound, and cannot be read by other customers or the shop',async t=>{
  const {request,tables}=await fixture(t);
  const key=stableId('shop','worker');
  tables.set('business_members/'+key,{$id:key,businessId:'shop',userId:'worker',role:'staff'});
  tables.set('bookings/visit',{$id:'visit',staffId:'worker',customerId:'buyer',businessId:'shop',ownerId:'owner',visit:'home',status:'confirmed'});
  const see={action:'visitPosition',recordId:'visit'};
  const write={...see,action:'visitUpdate',latitude:18.5,longitude:73.8,capturedAt:Date.now()};
  await request('owner',write,403);
  await request('worker',{...write,latitude:92},400);
  await request('worker',{...write,capturedAt:Date.now()-91000},400);
  await request('worker',write);
  assert.deepEqual(tables.get('visit_positions/visit').$permissions,[]);
  await request('other',see,403);
  await request('owner',see,403);
  assert.equal((await request('buyer',see)).latitude,18.5);
  tables.get('visit_positions/visit').at=new Date(Date.now()-91000).toISOString();
  assert.equal(await request('buyer',see),null);
  await request('buyer',{...see,action:'visitStop'},403);
  await request('worker',{...see,action:'visitStop'});
  assert.equal(tables.has('visit_positions/visit'),false);
  tables.get('bookings/visit').status='completed';
  await request('worker',write,409);
});
test('privacy request withdrawal closes the matching ticket and does not automatically reopen the shop',async t=>{
  const {request,tables}=await fixture(t);
  for(const [uid,kind,data] of [['owner','close_shop',{businessId:'shop'}],['buyer','delete',{}]]){
    const status={action:'privacyStatus',...data};
    assert.equal(await request(uid,status),null);
    const command={action:'accountRequest',kind,...data};
    await request(uid,command);
    const pending=await request(uid,status);
    assert.equal(pending.kind,kind);
    const cancel={action:'withdrawPrivacy',...data,revision:pending.revision};
    await request('other',cancel,403);
    await request(uid,{...cancel,revision:'stale'},409);
    await request(uid,cancel);
    assert.equal(tables.get('support_tickets/'+pending.ticketId).status,'resolved');
    assert.equal((await request(uid,status)).status,'withdrawn');
    await request(uid,cancel,409);
    await request(uid,command);
    assert.notEqual((await request(uid,status)).ticketId,pending.ticketId);
  }
  assert.equal(tables.get('businesses/shop').accepting,false);
});
test('shift activity is private and recorded under the current staff membership',async t=>{
  const {request,tables}=await fixture(t);
  const key=stableId('shop','worker');
  tables.set('business_members/'+key,{$id:key,role:'staff',userId:'worker',businessId:'shop'});
  await request('other',{action:'startShift',businessId:'shop'},403);
  for(const action of ['startShift','endShift'])await request('worker',{action,businessId:'shop'});
  const activity=[...tables.entries()].filter(([k])=>k.startsWith('team_events/')).map(([,r])=>r);
  assert.deepEqual(activity.map(a=>a.event),['shift_started','shift_ended']);
  assert.deepEqual(activity[0].$permissions.sort(),['read("user:owner")','read("user:worker")']);
});
