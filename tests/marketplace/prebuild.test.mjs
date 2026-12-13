import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('Expo extracts the Android and renamed iOS templates with the original archive checksum', async () => {
  const require = createRequire(import.meta.url);
  const archive = require.resolve('expo/template.tgz');
  const { extractNpmTarballAsync } = require('../../node_modules/@expo/cli/build/src/utils/npm.js');
  const cwd = await mkdtemp(join(tmpdir(), 'towntap-prebuild-'));
  try {
    const checksum = await extractNpmTarballAsync(createReadStream(archive), { cwd, name: 'TownTap', checksumAlgorithm: 'sha256' });
    assert.equal(checksum, createHash('sha256').update(await readFile(archive)).digest('hex'));
    await access(join(cwd, 'android', 'app', 'build.gradle'));
    await access(join(cwd, 'ios', 'TownTap.xcodeproj', 'project.pbxproj'));
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
