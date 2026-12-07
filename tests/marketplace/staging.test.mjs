import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

const enabled = process.env.TOWNTAP_RUN_STAGING === '1';
const require = createRequire(new URL('../../appwrite/functions/marketplace-api/package.json', import.meta.url));

test('exclusive staging slot: one commit, replay-safe response and private row ACL', { skip: !enabled, timeout: 180000 }, async () => {
  const { Account, Client, Functions, TablesDB, ExecutionMethod } = require('node-appwrite');
  const endpoint = new URL(process.env.TOWNTAP_TEST_ENDPOINT);
  assert.equal(endpoint.protocol, 'https:');
  const project = process.env.TOWNTAP_TEST_PROJECT_ID;
  const serviceId = process.env.TOWNTAP_TEST_SERVICE_ID;
  const databaseId = process.env.TOWNTAP_TEST_DATABASE_ID || 'marketplace';
  const functionId = process.env.TOWNTAP_TEST_FUNCTION_ID || 'marketplace-api';
  const startAt = process.env.TOWNTAP_TEST_START_AT;
  const sessions = JSON.parse(process.env.TOWNTAP_TEST_CUSTOMER_SESSIONS);
  assert.ok(project && serviceId && startAt && Array.isArray(sessions) && sessions.length >= 5, 'Configure the isolated staging fixture.');

  const clients = sessions.map(secret => new Client().setEndpoint(endpoint.toString()).setProject(project).setSession(secret));
  const accounts = await Promise.all(clients.map(client => new Account(client).get()));
  assert.equal(new Set(accounts.map(account => account.$id)).size, clients.length);
  assert.ok(accounts.every(account => account.emailVerification && account.status));

  async function execute(client, input) {
    const execution = await new Functions(client).createExecution({ functionId, body: JSON.stringify(input), method: ExecutionMethod.POST, async: false });
    return { status: execution.responseStatusCode, body: JSON.parse(execution.responseBody) };
  }
  const attempts = Array.from({ length: 100 }, (_, i) => ({
    client: clients[i % clients.length], input: { action: 'book', requestId: randomUUID(), serviceId, startAt },
  }));
  const results = await Promise.allSettled(attempts.map(({ client, input }) => execute(client, input)));
  const winners = results.flatMap((entry, index) => entry.status === 'fulfilled' && entry.value.status === 200
    ? [{ ...attempts[index], row: entry.value.body.data }] : []);
  try {
    assert.equal(winners.length, 1, 'Exactly one reservation must be created.');
    assert.ok(results.every(entry => entry.status === 'fulfilled' && [200, 409].includes(entry.value.status)), 'The staging environment must process each contender.');
    const [winner] = winners;
    const replay = await execute(winner.client, winner.input);
    assert.equal(replay.body.data.$id, winner.row.$id);
    const outsider = clients.find(client => client !== winner.client);
    const key = { databaseId, tableId: 'bookings', rowId: winner.row.$id };
    await assert.rejects(() => new TablesDB(outsider).getRow(key), error => [401, 403, 404].includes(error.code));
    const denied = await execute(outsider, { action: 'message', kind: 'bookings', recordId: winner.row.$id, requestId: randomUUID(), body: 'ACL verification' });
    assert.equal(denied.status, 403);
  } finally {
    await Promise.all(winners.map(({ client, row }) => execute(client, { action: 'changeStatus', kind: 'bookings', recordId: row.$id, status: 'cancelled' })));
  }
});
