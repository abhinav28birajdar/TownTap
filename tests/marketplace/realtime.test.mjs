import assert from 'node:assert/strict';
import test from 'node:test';
import { cloudSettings } from '../../marketplace/cloud-settings.ts';
import { stagingProject } from '../../scripts/staging-project.mjs';
import { canReadMessage, conversationPeer } from '../../appwrite/functions/marketplace-api/domain.mjs';

test('first-run settings require a public Appwrite Cloud endpoint and project ID', () => {
  const valid = 'https://fra.cloud.appwrite.io/v1';
  assert.deepEqual(cloudSettings(valid + '/', ' project1 '), { endpoint: valid, project: 'project1' });
  for (const url of ['https://other.example/v1', 'https://cloud.appwrite.io.example/v1',
    'http://cloud.appwrite.io/v1', valid + '?key=secret', 'https://name@cloud.appwrite.io/v1']) {
    assert.throws(() => cloudSettings(url, 'project1'));
  }
  for (const project of ['', 'invalid id', 'secret'.repeat(30)]) assert.throws(() => cloudSettings(valid, project));
});

test('staging checks fail closed when the production ID is missing or matches the target', () => {
  const env = { TOWNTAP_TEST_ENDPOINT: 'https://fra.cloud.appwrite.io/v1', TOWNTAP_TEST_PROJECT_ID: 'town' };
  assert.throws(() => stagingProject(env), /separate/);
  assert.throws(() => stagingProject({ ...env, TOWNTAP_TEST_PRODUCTION_ID: ' Town ' }), /separate/);
  assert.throws(() => stagingProject({ ...env, APPWRITE_PROJECT_ID: 'town' }), /separate/);
  assert.equal(stagingProject({ ...env, TOWNTAP_TEST_PRODUCTION_ID: 'other' }).project, 'town');
});

test('only participants can exchange activity, and only the recipient can acknowledge the current revision', () => {
  const row = { $id: 'record', ownerId: 'owner', customerId: 'customer' };
  const message = { threadId: row.$id, senderId: 'customer', $updatedAt: 'revision' };
  assert.equal(conversationPeer(row, 'customer'), 'owner');
  assert.equal(conversationPeer(row, 'owner'), 'customer');
  assert.throws(() => conversationPeer(row, 'outsider'), { code: 403 });
  assert.equal(canReadMessage(row, message, 'owner', 'revision'), true);
  assert.equal(canReadMessage(row, { ...message, readAt: 'seen' }, 'owner', 'revision'), false);
  assert.throws(() => canReadMessage(row, message, 'customer', 'revision'), { code: 403 });
  assert.throws(() => canReadMessage(row, message, 'outsider', 'revision'), { code: 403 });
  assert.throws(() => canReadMessage(row, message, 'owner', 'old'), { code: 409 });
  assert.throws(() => canReadMessage(row, { ...message, threadId: 'other' }, 'owner', 'revision'), { code: 403 });
});
