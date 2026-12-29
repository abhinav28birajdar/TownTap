import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { abandonedLockMs, expireAvatarLocks } from '../../appwrite/functions/marketplace-api/worker.mjs';

test('avatar lock cleanup stays well beyond all configured execution deadlines', () => {
  const { functions } = JSON.parse(readFileSync(new URL('../../appwrite.config.json', import.meta.url)));
  for (const handler of functions) {
    assert.ok(handler.timeout > 0 && handler.timeout * 1000 * 10 < abandonedLockMs, handler.$id);
  }
});

test('only abandoned locks qualify at deletion time, including after ID reuse', async () => {
  const now = Date.parse('2026-01-01T12:00:00Z');
  const timestamp = age => new Date(now-age).toISOString();
  const old = timestamp(abandonedLockMs + 1);
  const cutoff = timestamp(abandonedLockMs);
  const fresh = timestamp(3000);
  const locks = [
    { $id: 'crashed', $createdAt: old, $updatedAt: old },
    { $id: 'boundary', $createdAt: cutoff, $updatedAt: cutoff },
    { $id: 'touched', $createdAt: old, $updatedAt: fresh },
    { $id: 'reused', $createdAt: fresh, $updatedAt: fresh },
  ];
  const db = {
    async deleteRows({ databaseId, tableId, queries }) {
      assert.equal(databaseId, 'isolated');
      assert.equal(tableId, 'avatar_locks');
      const [created,updated,limit] = queries.map(q=>JSON.parse(q));
      assert.equal(limit.method,'limit');
      assert.equal(limit.values[0],100);
      assert.deepEqual([created.attribute,updated.attribute],['$createdAt','$updatedAt']);
      const matches = locks.filter(row=>[created,updated].every(q=>
        q.method==='lessThan' && q.values[0]===cutoff && row[q.attribute]<q.values[0]));
      assert.deepEqual(matches.map(item=>item.$id),['crashed']);
      return {total:matches.length};
    }
  };
  assert.equal(await expireAvatarLocks(db,'isolated', now),1);
});

test('failed lock cleanup is reported to the worker without an unconditional delete', async () => {
  const failure = new Error('Cleanup unavailable');
  await assert.rejects(expireAvatarLocks({deleteRows: async()=>{throw failure;}},'isolated',Date.now()),failure);
});
