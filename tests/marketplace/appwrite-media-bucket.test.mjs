import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  isPrivateMediaBucketCompatible,
  privateMediaBucketConfiguration,
} from '../../appwrite/functions/marketplace-api/media-bucket.mjs';

const configuredBucket = () => {
  const { permissions, ...responsePolicy } = privateMediaBucketConfiguration();
  return {
    $id: 'marketplace-media',
    $createdAt: '2026-01-01T00:00:00.000Z',
    $updatedAt: '2026-01-01T00:00:00.000Z',
    $permissions: [],
    name: 'TownTap private media',
    description: '',
    enabled: true,
    compression: 'none',
    encryption: false,
    antivirus: false,
    transformations: false,
    totalSize: 0,
    ...responsePolicy,
  };
};

test('bucket guard matches the pinned Appwrite SDK response model', () => {
  const declaration = readFileSync(new URL('../../appwrite/functions/marketplace-api/media-bucket.d.mts', import.meta.url), 'utf8');
  const bucket = configuredBucket();
  assert.match(declaration, /bucket:\s*Models\.Bucket/);
  assert.deepEqual(privateMediaBucketConfiguration().permissions, []);
  assert.equal(Object.hasOwn(bucket, '$permissions'), true);
  assert.equal(Object.hasOwn(bucket, 'permissions'), false);
  assert.deepEqual(bucket.$permissions, []);
  assert.equal(isPrivateMediaBucketCompatible(bucket), true);
});

test('private media policy is idempotent and accepts the provisioned bucket shape', () => {
  const bucket = configuredBucket();
  assert.equal(isPrivateMediaBucketCompatible(bucket), true);
  assert.equal(isPrivateMediaBucketCompatible(bucket), true);

  const reordered = { ...bucket, allowedFileExtensions: [...bucket.allowedFileExtensions].reverse() };
  assert.equal(isPrivateMediaBucketCompatible(reordered), true);
});

test('existing media buckets fail closed on broader access or upload constraints', () => {
  const bucket = configuredBucket();
  for (const incompatible of [
    { ...bucket, fileSecurity: false },
    { ...bucket, permissions: [] },
    { ...bucket, $permissions: ['read("any")'] },
    { ...bucket, $permissions: undefined },
    { ...bucket, maximumFileSize: bucket.maximumFileSize + 1 },
    { ...bucket, stripMetadata: false },
    { ...bucket, enabled: false },
    { ...bucket, allowedFileExtensions: [...bucket.allowedFileExtensions, 'svg'] },
    { ...bucket, allowedFileExtensions: bucket.allowedFileExtensions.slice(1) },
    { ...bucket, allowedFileExtensions: ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'pdf'] },
    { ...bucket, allowedFileExtensions: undefined },
  ]) {
    assert.equal(isPrivateMediaBucketCompatible(incompatible), false);
  }
});
