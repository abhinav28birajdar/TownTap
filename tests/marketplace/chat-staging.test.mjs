import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Channel, Client as BrowserClient, Realtime } from 'appwrite';
import { cloudSettings } from '../../marketplace/cloud-settings.ts';

const require = createRequire(new URL('../../appwrite/functions/marketplace-api/package.json', import.meta.url));
const env = process.env;

test('private chat across sessions, missed edits, reconnect and read receipts', {
  skip: env.TOWNTAP_RUN_CHAT_STAGING !== '1', timeout: 90000,
}, async () => {
  const { Account, Client, ExecutionMethod, Functions, Query, TablesDB } = require('node-appwrite');
  const settings = cloudSettings(env.TOWNTAP_TEST_ENDPOINT, env.TOWNTAP_TEST_PROJECT_ID);
  assert.ok(env.TOWNTAP_TEST_PRODUCTION_ID && settings.project !== env.TOWNTAP_TEST_PRODUCTION_ID,
    'Specify a separate permanent staging project.');
  const databaseId = env.TOWNTAP_TEST_DATABASE_ID || 'marketplace';
  const recordId = env.TOWNTAP_TEST_CHAT_ORDER;
  assert.ok(recordId);
  const sessions = JSON.parse(env.TOWNTAP_TEST_CHAT_SESSIONS);
  const clients = ['customer', 'owner', 'outsider'].map(role => {
    assert.ok(sessions[role]);
    return new Client().setEndpoint(settings.endpoint).setProject(settings.project).setSession(sessions[role]);
  });
  const [customer, owner, outsider] = clients;
  const accounts = await Promise.all(clients.map(client => new Account(client).get()));
  assert.ok(accounts.every(account => account.status && account.emailVerification));
  assert.equal(new Set(accounts.map(account => account.$id)).size, 3);
  const db = new TablesDB(customer);
  const order = await db.getRow({ databaseId, tableId: 'orders', rowId: recordId });
  assert.ok(order.customerId === accounts[0].$id && order.ownerId === accounts[1].$id);
  async function invoke(client, action, data, expected = 200) {
    const response = await new Functions(client).createExecution({
      functionId: env.TOWNTAP_TEST_FUNCTION_ID || 'marketplace-api', method: ExecutionMethod.POST, async: false,
      body: JSON.stringify({ action, kind: 'orders', recordId, requestId: randomUUID(), ...data }),
    });
    assert.equal(response.responseStatusCode, expected, action);
    return JSON.parse(response.responseBody).data;
  }

  globalThis.window = { setTimeout, clearTimeout, setInterval, clearInterval, localStorage: { getItem: () => null } };
  let socket;
  async function listen(session, matches) {
    socket = new Realtime(new BrowserClient().setEndpoint(settings.endpoint).setProject(settings.project).setSession(session));
    const opened = Promise.withResolvers();
    const observed = Promise.withResolvers();
    socket.onOpen(opened.resolve);
    await socket.subscribe(Channel.tablesdb(databaseId).table('messages').row(), event => {
      if (event.payload.threadId === recordId && matches(event.payload)) observed.resolve(event.payload);
    }, [Query.equal('threadId', recordId)]);
    await withinDeadline(opened.promise);
    await delay(900);
    return () => withinDeadline(observed.promise);
  }
  function withinDeadline(promise) {
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Realtime staging event timed out.')), 12000);
    });
    return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
  }

  let messageId;
  try {
    const body = 'Staging delivery check ' + randomUUID();
    const received = await listen(sessions.customer, row => row.body === body);
    const sent = await invoke(owner, 'message', { body });
    messageId = sent.$id;
    assert.equal((await received()).$id, messageId);
    const key = { databaseId, tableId: 'messages', rowId: messageId };
    await assert.rejects(new TablesDB(outsider).getRow(key), error => [401, 403, 404].includes(error.code));
    await invoke(outsider, 'chatActivity', { typing: true }, 403);
    await invoke(outsider, 'readMessage', { messageId, revision: sent.$updatedAt }, 403);
    await socket.disconnect();
    await invoke(owner, 'editMessage', { messageId, body: body + ' edited' });
    const afterReconnect = await listen(sessions.customer, row => row.$id === messageId && Boolean(row.readAt));
    const current = await db.getRow(key);
    assert.equal(current.body, body + ' edited');
    await invoke(customer, 'readMessage', { messageId, revision: sent.$updatedAt }, 409);
    const receipt = await invoke(customer, 'readMessage', { messageId, revision: current.$updatedAt });
    assert.equal((await afterReconnect()).readAt, receipt.readAt);
    assert.equal((await new TablesDB(owner).getRow(key)).readAt, receipt.readAt);
  } finally {
    await socket?.disconnect();
    if (messageId) await invoke(owner, 'deleteMessage', { messageId });
    delete globalThis.window;
  }
});
