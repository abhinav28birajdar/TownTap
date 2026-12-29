import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { Channel, Client as Listener, Realtime } from 'appwrite';
import { stableId } from '../../appwrite/functions/marketplace-api/domain.mjs';
import { readSessions, stagingProject } from '../../scripts/staging-project.mjs';

const server = createRequire(new URL('../../appwrite/functions/marketplace-api/package.json', import.meta.url));
const env = process.env;
const enabled = env.TOWNTAP_RUN_JOURNEYS === '1';
const databaseId = 'marketplace';
const timeout = 180000;

function setup() {
  const { Account, Client, Functions, ExecutionMethod, TablesDB } = server('node-appwrite');
  const { endpoint, project } = stagingProject();
  assert.equal(project, env.TOWNTAP_TEST_JOURNEY_FIXTURE, 'Confirm the dedicated, expendable staging fixture.');
  const sessions = readSessions(env.TOWNTAP_TEST_JOURNEY_SESSIONS);
  const actor = role => {
    assert.ok(sessions?.[role], 'Missing staging session for ' + role);
    const client = new Client().setEndpoint(endpoint).setProject(project).setSession(sessions[role]);
    const db = new TablesDB(client);
    return {
      account: new Account(client),
      get: (tableId, rowId) => db.getRow({ databaseId, tableId, rowId }),
      async invoke(action, args, accepted = [200]) {
        const response = await new Functions(client).createExecution({
          functionId: 'marketplace-api', async: false, method: ExecutionMethod.POST,
          body: JSON.stringify({ requestId: randomUUID(), ...args, action }),
        });
        const status = response.responseStatusCode;
        assert.ok(accepted.includes(status), action + ' returned HTTP ' + status);
        return { status, row: JSON.parse(response.responseBody).data };
      },
    };
  };
  async function identities(roles) {
    const users = await Promise.all(roles.map(role => actor(role).account.get()));
    assert.ok(users.every(user => user.status && user.emailVerification));
    assert.equal(new Set(users.map(user => user.$id)).size, roles.length);
    return users;
  }
  async function observe(role, kind, id, status, change) {
    globalThis.window = { setTimeout, clearTimeout, setInterval, clearInterval, localStorage: { getItem: () => null } };
    const socket = new Realtime(new Listener().setEndpoint(endpoint).setProject(project).setSession(sessions[role]));
    const opened = Promise.withResolvers();
    const signal = Promise.withResolvers();
    const within = async promise => {
      let timer;
      try {
        return await Promise.race([promise, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('No realtime event before deadline')), 15000);
        })]);
      } finally { clearTimeout(timer); }
    };
    try {
      socket.onOpen(opened.resolve);
      await socket.subscribe(Channel.tablesdb(databaseId).table(kind).row(id), event => {
        if (event.payload.$id === id && event.payload.status === status) signal.resolve(event.payload);
      });
      await within(opened.promise);
      await delay(1000);
      await change();
      const received = await within(signal.promise);
      assert.ok(received.$updatedAt && received.version);
      assert.equal((await actor(role).get(kind, id)).version, received.version);
    } finally { await socket.disconnect(); }
  }
  return { actor, identities, observe };
}

test('staging customer holds and books, owner confirms, reconnect reconciles cancellation', { skip: !enabled, timeout }, async () => {
  const { actor, identities, observe } = setup();
  const [, owner] = await identities(['customer', 'owner', 'other']);
  const customer = actor('customer');
  const service = await customer.get('services', env.TOWNTAP_TEST_SERVICE_ID);
  assert.ok(service.active && (await customer.get('businesses', service.businessId)).name);
  const terms = { serviceId: service.$id, startAt: env.TOWNTAP_TEST_START_AT,
    expectedPrice: service.priceMinor, expectedDuration: service.durationMinutes };
  const { row: hold } = await customer.invoke('holdBooking', terms);
  const args = { ...terms, holdId: hold.$id };
  let record;
  try {
    await actor('other').invoke('book', args, [403]);
    record = (await customer.invoke('book', args)).row;
    assert.equal(record.ownerId, owner.$id);
    assert.equal(record.status, 'pending');
    const ref = { kind: 'bookings', recordId: record.$id };
    await observe('customer', ref.kind, record.$id, 'confirmed', () => actor('owner').invoke('changeStatus', { ...ref, status: 'confirmed' }));
    const restarted = await actor('customer').get('bookings', record.$id);
    assert.equal(restarted.status, 'confirmed');
    await actor('owner').invoke('changeStatus', { ...ref, status: 'cancelled' });
    const after = await actor('customer').get('bookings', record.$id);
    assert.equal(after.status, 'cancelled');
    assert.notEqual(after.version, restarted.version);
    record = undefined;
  } finally {
    if (record) await customer.invoke('changeStatus', { kind: 'bookings', recordId: record.$id, status: 'cancelled' }, [200, 403]);
    else await customer.invoke('releaseHold', { holdId: hold.$id });
  }
});

test('staging last unit, delivery assignment, cash receipt, verified review and access revocation', { skip: !enabled, timeout }, async () => {
  const { actor, identities, observe } = setup();
  const [, seller, , courier] = await identities(['customer','owner','other','driver']);
  const productId = env.TOWNTAP_TEST_PRODUCT_ID;
  const product = await actor('customer').get('products', productId);
  assert.ok(product.active && product.stock === 1 && product.priceMinor > 0, 'Use a dedicated final-unit listing.');
  const shop = await actor('customer').get('businesses', product.businessId);
  assert.ok(Number.isFinite(shop.latitude) && Number.isFinite(shop.longitude),
    'Pin the dedicated staging storefront before testing delivery coverage.');
  const member=await actor('driver').get('business_members',stableId(product.businessId,courier.$id));
  assert.ok(member.role==='delivery' && member.verification==='approved' && member.online!==false,
    'Verify the staging courier and mark the courier available before using the final unit.');
  const bids = ['customer', 'other'].map(role => ({ role, args: { requestId: randomUUID(), productId,
    quantity: 1, expectedTotal: product.priceMinor+(shop.deliveryFeeMinor??0), workflows:true, paymentMethod: 'cash_on_delivery',
    deliveryAddress: 'Isolated staging handoff', verifyHandoff: true,
    deliveryLatitude: shop.latitude, deliveryLongitude: shop.longitude } }));
  const outcomes = await Promise.all(bids.map(bid => actor(bid.role).invoke('order', bid.args, [200,409])));
  assert.deepEqual(outcomes.map(outcome => outcome.status).sort(), [200,409]);
  const i = outcomes.findIndex(outcome => outcome.status === 200);
  const { role, args } = bids[i];
  const buyer = actor(role);
  const order = outcomes[i].row;
  assert.equal(order.ownerId, seller.$id);
  assert.equal((await buyer.invoke('order', args)).row.$id, order.$id);
  assert.equal((await buyer.get('products', productId)).stock, 0);
  const ref = { kind: 'orders', recordId: order.$id };
  const sellerClient = actor('owner');
  const transition = status => sellerClient.invoke('changeStatus', { ...ref, status, deliveryId: courier.$id });
  await observe(role, 'orders', order.$id, 'confirmed', () => transition('confirmed'));
  for (const status of ['preparing', 'ready']) await transition(status);
  const driver = actor('driver');
  const outsider = actor(bids[1 - i].role);
  const denied = error => [401, 403, 404].includes(error.code);
  const offer={recordId:order.$id,driverId:courier.$id,feeMinor:500};
  await sellerClient.invoke('offerDelivery',offer);
  for(const peer of [buyer,outsider])await assert.rejects(peer.get('dispatches',order.$id),denied);
  await assert.rejects(driver.get('orders',order.$id),denied);
  for(const stage of ['accepted','at_shop','picked_up','en_route','arrived']){
    const task=await driver.get('dispatches',order.$id);
    assert.ok(!task.deliveryAddress && !task.customerId);
    const args={recordId:order.$id,revision:task.$updatedAt,stage};
    await outsider.invoke('dispatchStep',args,[403]);
    await driver.invoke('dispatchStep',args);
  }
  assert.equal((await buyer.get('orders',order.$id)).deliveryStage,'arrived');
  const { code } = await buyer.get('handoff_codes', order.$id);
  assert.ok(typeof code === 'string' && /^[1-9]\d{5}$/.test(code), 'Buyer handoff code missing.');
  for (const peer of [sellerClient, driver, outsider]) {
    await assert.rejects(peer.get('handoff_codes', order.$id), denied);
  }
  const { row: message } = await driver.invoke('deliveryMessage', {
    recordId: order.$id, deliveryId: courier.$id, body: 'Isolated delivery verification',
  });
  assert.equal((await buyer.get('delivery_messages', message.$id)).senderId, courier.$id);
  await assert.rejects(outsider.get('delivery_messages', message.$id), denied);
  await driver.invoke('changeStatus', { ...ref, status: 'completed', code: '000000' }, [403]);
  await observe(role, 'orders', order.$id, 'completed', async () => {
    const { row } = await driver.invoke('changeStatus', { ...ref, status: 'completed', code });
    assert.equal(row.status, 'completed');
    for (const key of ['customerId', 'deliveryAddress', 'instructions', '$permissions']) assert.ok(!(key in row));
  });
  await assert.rejects(buyer.get('handoff_codes', order.$id), denied);
  await driver.invoke('deliveryContact', { recordId: order.$id }, [403]);
  assert.ok(!(await buyer.get('orders', order.$id)).cashReceivedAt);
  await assert.rejects(actor('driver').get('orders', order.$id), error => [401,403,404].includes(error.code));
  const receipt = (await sellerClient.invoke('acknowledgeCash', ref)).row;
  assert.equal(receipt.cashReceivedBy, seller.$id);
  assert.equal((await sellerClient.invoke('acknowledgeCash', ref)).row.cashReceivedAt, receipt.cashReceivedAt);
  for(const peer of [driver,sellerClient]){
    const task=await peer.get('dispatches',order.$id);
    await peer.invoke('settlement',{recordId:order.$id,revision:task.$updatedAt});
  }
  assert.equal((await driver.get('dispatches',order.$id)).settlement,'settled');
  const {row:rating}=await buyer.invoke('rateItem',{...ref,target:'delivery',rating:4,body:'Private handoff feedback'});
  await assert.rejects(outsider.get('item_feedback',rating.$id),denied);
  assert.equal((await driver.get('item_feedback',rating.$id)).rating,4);
  const review = { ...ref, rating: 4, body: 'Isolated workflow verification' };
  await buyer.invoke('review', review);
  await buyer.invoke('review', review, [409]);
  assert.equal((await actor(role).get('reviews', order.$id)).rating, 4);
});
