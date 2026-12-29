import assert from 'node:assert/strict';
import test from 'node:test';
import { planPushQueueMigration, pushQueueMigrationKeys } from '../../scripts/push-queue-migration.mjs';
import { pushDestination } from '../../appwrite/functions/marketplace-api/push.mjs';

const currentColumn = (key, type, required, size) => ({
  key, type, required, status: 'available', array: false, default: null,
  ...(size === undefined ? {} : { size }),
});
const observedColumns = [
  currentColumn('userId', 'string', true, 36),
  currentColumn('deviceId', 'string', true, 36),
  currentColumn('state', 'string', true, 16),
  currentColumn('nextAt', 'datetime', true),
  currentColumn('ticket', 'string', false, 100),
  currentColumn('attempts', 'integer', true),
];

test('push queue migration plans only optional additions for the observed production shape', () => {
  const additions = planPushQueueMigration(observedColumns);
  assert.deepEqual(additions.map(({ key }) => key), ['kind', 'recordId', 'messageId', 'failure', 'category']);
  assert.deepEqual(additions.map(({ descriptor }) => descriptor.endsWith('?')), [true, true, true, true, true]);
  assert.deepEqual(pushQueueMigrationKeys.filter(key => !additions.some(column => column.key === key)), ['ticket']);
});

test('matching available columns make the migration idempotent', () => {
  const firstPlan = planPushQueueMigration(observedColumns);
  const completedColumns = [
    ...observedColumns,
    ...firstPlan.map(({ key, descriptor }) => {
      const [, type, size, optional] = descriptor.match(/^(string|datetime|integer)(?::([0-9]+))?(\?)?$/);
      return currentColumn(key, type, optional !== '?', size === undefined ? undefined : Number(size));
    }),
  ];
  assert.deepEqual(planPushQueueMigration(completedColumns), []);
  assert.deepEqual(planPushQueueMigration(completedColumns), []);
});

test('incompatible type, size, requiredness, array, default or unknown fields fail closed', () => {
  for (const column of [
    currentColumn('category', 'string', true, 24),
    currentColumn('kind', 'varchar', false, 16),
    currentColumn('recordId', 'string', false, 35),
    currentColumn('failure', 'string', true, 48),
    currentColumn('state', 'integer', true),
    { ...currentColumn('kind', 'string', false, 16), array: true },
    { ...currentColumn('kind', 'string', false, 16), default: 'orders' },
    { ...currentColumn('attempts', 'integer', true), max: 10 },
    { ...currentColumn('kind', 'string', false, 16), futureProperty: 'unknown' },
    { key: 'kind', type: 'string', size: 16, required: false, status: 'available' },
  ]) {
    assert.throws(() => planPushQueueMigration([...observedColumns.filter(existing => existing.key !== column.key), column]),
      /does not match|incompatible/);
  }
});

test('pending columns fail closed instead of being treated as complete', () => {
  assert.throws(() => planPushQueueMigration([
    ...observedColumns, { ...currentColumn('kind', 'string', false, 16), status: 'processing' },
  ]), /does not match/);
});

test('missing required columns fail closed instead of being recreated', () => {
  assert.throws(() => planPushQueueMigration(observedColumns.filter(column => column.key !== 'state')), /Required push_queue.state is missing/);
});

test('legacy push rows without destination metadata retain the notifications-screen fallback', () => {
  assert.deepEqual(pushDestination({ state: 'send', attempts: 0 }), { screen: 'notifications' });
});
