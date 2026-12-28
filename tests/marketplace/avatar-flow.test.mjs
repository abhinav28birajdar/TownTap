import assert from 'node:assert/strict';
import test from 'node:test';
import { getAvatar, updateAvatar } from '../../appwrite/functions/marketplace-api/avatar.mjs';

const databaseId = 'marketplace';
const bucketId = 'private-media';
const userId = 'user-123';
const profileRowId = 'profile-row';
const lockRowId = 'lock-row';
const permissions = ['read("user:user-123")'];
const imageBytes = Buffer.from('encoded fixture bytes');
const outputBytes = Buffer.from('normalized webp fixture');
const inputFile = bytes => bytes;

function fakeSharp(input) {
  return {
    metadata: async () => ({ format: 'jpeg', width: 100, height: 100 }),
    rotate() { return this; },
    resize() { return this; },
    webp() { return this; },
    toBuffer: async () => ({ data: outputBytes, info: { format: 'webp' } }),
  };
}

function createHarness({ existingProfile, beforeUpdate, afterUpload } = {}) {
  const rows = new Map();
  const files = new Map();
  if (existingProfile) rows.set(`avatar_profiles:${profileRowId}`, { ...existingProfile });
  const db = {
    async createRow({ tableId, rowId, data }) {
      const key = `${tableId}:${rowId}`;
      if (rows.has(key)) throw Object.assign(new Error('Conflict'), { code: 409 });
      rows.set(key, { $id: rowId, ...data });
      return rows.get(key);
    },
    async getRow({ tableId, rowId }) {
      const row = rows.get(`${tableId}:${rowId}`);
      if (!row) throw Object.assign(new Error('Not found'), { code: 404 });
      return { ...row };
    },
    async updateRow({ tableId, rowId, data }) {
      if (beforeUpdate) await beforeUpdate();
      const key = `${tableId}:${rowId}`;
      const row = rows.get(key);
      if (!row) throw Object.assign(new Error('Not found'), { code: 404 });
      rows.set(key, { ...row, ...data });
      return rows.get(key);
    },
    async deleteRow({ tableId, rowId }) {
      rows.delete(`${tableId}:${rowId}`);
    },
  };
  const storage = {
    async getFile({ fileId }) {
      const file = files.get(fileId);
      if (!file) throw Object.assign(new Error('Not found'), { code: 404 });
      return { ...file };
    },
    async createFile({ bucketId: targetBucket, fileId, file, permissions: acl }) {
      const created = {
        $id: fileId, bucketId: targetBucket, name: 'avatar.webp', mimeType: 'image/webp',
        $permissions: [...acl], sizeOriginal: file.length,
      };
      files.set(fileId, created);
      if (afterUpload) await afterUpload(created);
      return { ...created };
    },
    async deleteFile({ fileId }) {
      files.delete(fileId);
    },
    async getFileDownload({ fileId }) {
      return files.get(fileId).bytes ?? outputBytes;
    },
  };
  const args = {
    db, storage, databaseId, bucketId, userId, profileRowId, lockRowId,
    token: 'lock-token', permissions, sharpFactory: fakeSharp, inputFile,
  };
  return { args, db, files, rows, storage };
}

test('malformed and unsupported images fail before storage writes', async () => {
  const h = createHarness();
  await assert.rejects(
    updateAvatar({ ...h.args, imageBytes: 'not-base64' }),
    error => error.code === 400,
  );
  await assert.rejects(
    updateAvatar({
      ...h.args,
      imageBytes,
      sharpFactory: () => ({ metadata: async () => ({ format: 'gif', width: 20, height: 20 }) }),
    }),
    error => error.code === 400,
  );
  assert.equal(h.files.size, 0);
  assert.equal(h.rows.has(`avatar_profiles:${profileRowId}`), false);
});

test('replacement updates pointer before deleting only the verified prior private file', async () => {
  const oldFileId = 'old-avatar';
  const h = createHarness({ existingProfile: { $id: profileRowId, userId, fileId: oldFileId } });
  h.files.set(oldFileId, {
    $id: oldFileId, bucketId, name: 'avatar.webp', mimeType: 'image/webp',
    $permissions: [...permissions], sizeOriginal: outputBytes.length,
  });
  const result = await updateAvatar({ ...h.args, fileId: 'new-avatar', imageBytes });
  assert.equal(result.cleanupPending, false);
  assert.equal(h.rows.get(`avatar_profiles:${profileRowId}`).fileId, 'new-avatar');
  assert.equal(h.files.has(oldFileId), false);
  assert.equal(h.files.get('new-avatar').$permissions.join('|'), permissions.join('|'));
});

test('replacement retains a prior file that does not match the avatar identity', async () => {
  const oldFileId = 'unrelated-file';
  const h = createHarness({ existingProfile: { $id: profileRowId, userId, fileId: oldFileId } });
  const unrelated = {
    $id: oldFileId, bucketId, name: 'document.webp', mimeType: 'image/webp',
    $permissions: [...permissions], sizeOriginal: outputBytes.length,
  };
  h.files.set(oldFileId, unrelated);
  const result = await updateAvatar({ ...h.args, fileId: 'new-avatar', imageBytes });
  assert.equal(result.cleanupPending, true);
  assert.deepEqual(h.files.get(oldFileId), unrelated);
  assert.equal(h.rows.get(`avatar_profiles:${profileRowId}`).fileId, 'new-avatar');
});

test('generated ID collision does not delete or overwrite the existing file', async () => {
  const h = createHarness();
  const collision = {
    $id: 'collision', bucketId, name: 'unrelated.webp', mimeType: 'image/webp',
    $permissions: [], sizeOriginal: 1,
  };
  h.files.set('collision', collision);
  await assert.rejects(
    updateAvatar({ ...h.args, fileId: 'collision', imageBytes }),
    error => error.code === 409,
  );
  assert.deepEqual(h.files.get('collision'), collision);
  assert.equal(h.rows.has(`avatar_profiles:${profileRowId}`), false);
});

test('profile ownership mismatch blocks upload without changing the existing pointer', async () => {
  const h = createHarness({
    existingProfile: { $id: profileRowId, userId: 'another-user', fileId: 'other-avatar' },
  });
  await assert.rejects(
    updateAvatar({ ...h.args, fileId: 'new-avatar', imageBytes }),
    error => error.code === 403,
  );
  assert.equal(h.rows.get(`avatar_profiles:${profileRowId}`).fileId, 'other-avatar');
  assert.equal(h.files.has('new-avatar'), false);
});

test('ambiguous upload retains the private file and leaves the profile pointer unchanged', async () => {
  const oldFileId = 'old-avatar';
  const h = createHarness({ existingProfile: { $id: profileRowId, userId, fileId: oldFileId } });
  h.files.set(oldFileId, {
    $id: oldFileId, bucketId, name: 'avatar.webp', mimeType: 'image/webp',
    $permissions: [...permissions], sizeOriginal: outputBytes.length,
  });
  h.storage.createFile = async ({ bucketId: targetBucket, fileId, file, permissions: acl }) => {
    h.files.set(fileId, {
      $id: fileId, bucketId: targetBucket, name: 'avatar.webp', mimeType: 'image/webp',
      $permissions: [...acl], sizeOriginal: file.length,
    });
    throw new Error('Response lost after create');
  };
  await assert.rejects(
    updateAvatar({ ...h.args, fileId: 'ambiguous-avatar', imageBytes }),
    error => error.code === 503,
  );
  assert.equal(h.rows.get(`avatar_profiles:${profileRowId}`).fileId, oldFileId);
  assert.equal(h.files.has('ambiguous-avatar'), true);
  assert.equal(h.files.has(oldFileId), true);
});

test('ambiguous profile update is confirmed by rereading the committed pointer', async () => {
  const oldFileId = 'old-avatar';
  const h = createHarness({
    existingProfile: { $id: profileRowId, userId, fileId: oldFileId },
  });
  h.files.set(oldFileId, {
    $id: oldFileId, bucketId, name: 'avatar.webp', mimeType: 'image/webp',
    $permissions: [...permissions], sizeOriginal: outputBytes.length,
  });
  const update = h.db.updateRow;
  h.db.updateRow = async params => {
    await update(params);
    throw new Error('Response lost after commit');
  };
  const result = await updateAvatar({ ...h.args, fileId: 'committed-avatar', imageBytes });
  assert.equal(h.rows.get(`avatar_profiles:${profileRowId}`).fileId, 'committed-avatar');
  assert.equal(h.files.has(oldFileId), false);
});

test('failed profile update leaves both the previous file and new private upload intact', async () => {
  const oldFileId = 'old-avatar';
  const h = createHarness({ existingProfile: { $id: profileRowId, userId, fileId: oldFileId } });
  h.files.set(oldFileId, {
    $id: oldFileId, bucketId, name: 'avatar.webp', mimeType: 'image/webp',
    $permissions: [...permissions], sizeOriginal: outputBytes.length,
  });
  h.db.updateRow = async () => { throw new Error('Write rejected before commit'); };
  await assert.rejects(
    updateAvatar({ ...h.args, fileId: 'uncommitted-avatar', imageBytes }),
    error => error.code === 503,
  );
  assert.equal(h.rows.get(`avatar_profiles:${profileRowId}`).fileId, oldFileId);
  assert.equal(h.files.has(oldFileId), true);
  assert.equal(h.files.has('uncommitted-avatar'), true);
  assert.equal(h.rows.has(`avatar_locks:${lockRowId}`), false);
});

test('concurrent updates fail closed while another update owns the user lock', async () => {
  let releasePreflight;
  let enteredPreflight;
  const entered = new Promise(resolve => { enteredPreflight = resolve; });
  const wait = new Promise(resolve => { releasePreflight = resolve; });
  const h = createHarness();
  const getFile = h.storage.getFile;
  h.storage.getFile = async params => {
    if (params.fileId === 'first-avatar') {
      enteredPreflight();
      await wait;
    }
    return getFile(params);
  };
  const first = updateAvatar({ ...h.args, fileId: 'first-avatar', imageBytes });
  await entered;
  await assert.rejects(
    updateAvatar({ ...h.args, token: 'second-lock', fileId: 'second-avatar', imageBytes }),
    error => error.code === 409,
  );
  releasePreflight();
  const result = await first;
  assert.equal(h.files.has('second-avatar'), false);
  assert.equal(h.rows.get(`avatar_profiles:${profileRowId}`).fileId, 'first-avatar');
});

test('ambiguous lock creation is released only after the stored token is verified', async () => {
  const h = createHarness();
  const create = h.db.createRow;
  h.db.createRow = async params => {
    const row = await create(params);
    if (params.tableId === 'avatar_locks') throw new Error('Lock response lost after commit');
    return row;
  };
  await assert.rejects(
    updateAvatar({ ...h.args, fileId: 'never-uploaded', imageBytes }),
    /Lock response lost after commit/,
  );
  assert.equal(h.rows.has(`avatar_locks:${lockRowId}`), false);
  assert.equal(h.files.has('never-uploaded'), false);
});

test('reading an avatar verifies profile ownership and private file permissions', async () => {
  const fileId = 'current-avatar';
  const h = createHarness({ existingProfile: { $id: profileRowId, userId, fileId } });
  h.files.set(fileId, {
    $id: fileId, bucketId, name: 'avatar.webp', mimeType: 'image/webp',
    $permissions: [...permissions], sizeOriginal: outputBytes.length,
  });
  const result = await getAvatar(h.args);
  assert.deepEqual(result,outputBytes);
});

test('reading refuses a stored file whose permissions broaden beyond the owner', async () => {
  const fileId = 'public-avatar';
  const h = createHarness({ existingProfile: { $id: profileRowId, userId, fileId } });
  h.files.set(fileId, {
    $id: fileId, bucketId, name: 'avatar.webp', mimeType: 'image/webp',
    $permissions: ['read("any")'], sizeOriginal: outputBytes.length,
  });
  await assert.rejects(getAvatar(h.args), error => error.code === 403);
  assert.equal(h.rows.has(`avatar_locks:${lockRowId}`), false);
});
