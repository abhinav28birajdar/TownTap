import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assertReleaseTargetAbsent } from '../../scripts/assert-release-target-absent.mjs';

const candidate = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
const draftWorkflow = readFileSync(new URL('../../.github/workflows/publish-android-candidate.yml', import.meta.url), 'utf8');

test('candidate workflow builds and retains artifacts without creating a release', () => {
  assert.match(candidate, /workflow_dispatch:/);
  assert.match(candidate, /actions\/upload-artifact@/);
  assert.match(candidate, /retention-days: 30/);
  assert.doesNotMatch(candidate, /gh release create/);
  assert.doesNotMatch(candidate, /gh release upload/);
  assert.doesNotMatch(candidate, /contents:\s*write/);
});

test('promotion checks provenance, reviewed hashes and draft downloads', () => {
  for (const guard of ['environment: release-signing', 'head_sha', 'release.yml', 'sha256sum --check',
    'assertReleaseTargetAbsent', '--draft', '--latest', 'curl --fail']) assert.ok(draftWorkflow.includes(guard), guard);
  for (const check of ['verify .', 'verify ../public', 'jarsigner -verify', 'ANDROID_RELEASE_CERT_SHA256']) {
    assert.ok(draftWorkflow.includes(check), check);
  }
  assert.ok(candidate.includes('bundletool') && candidate.includes('validate --bundle'));
  assert.ok(draftWorkflow.indexOf('sha256sum --check') < draftWorkflow.indexOf('gh release create'));
  const createTag = draftWorkflow.indexOf('gh api --method POST "repos/$GITHUB_REPOSITORY/git/refs"');
  assert.ok(createTag > draftWorkflow.indexOf('sha256sum --check'));
  assert.ok(createTag < draftWorkflow.indexOf('gh release create'));
  assert.ok(draftWorkflow.includes('--verify-tag'));
  assert.match(draftWorkflow, /verify \.\.\/review\s+verify_tag\s+gh release edit/);
  assert.ok(draftWorkflow.indexOf('gh release download') < draftWorkflow.indexOf('--latest'));
});

test('read-only target checks fail closed on existing tags and releases', async () => {
  const calls = [];
  const args = {
    tag: 'v1.0.0-rc.1',
    apiUrl: 'https://api.github.test',
    repository: 'owner/repo',
    token: 'test-token',
    fetcher: async (url, options) => {
      calls.push({ url, options });
      return { status: 404 };
    },
  };
  await assertReleaseTargetAbsent(args);
  assert.deepEqual(calls.map(({ url }) => url), [
    'https://api.github.test/repos/owner/repo/git/ref/tags/v1.0.0-rc.1',
    'https://api.github.test/repos/owner/repo/releases/tags/v1.0.0-rc.1',
  ]);
  assert.ok(calls.every(({ options }) => options.method === 'GET'));

  calls.length = 0;
  await assert.rejects(assertReleaseTargetAbsent({
    ...args,
    fetcher: async url => {
      calls.push(url);
      return { status: 200 };
    },
  }), /Tag already exists/);
  assert.equal(calls.length, 1);

  calls.length = 0;
  await assert.rejects(assertReleaseTargetAbsent({
    ...args,
    fetcher: async url => {
      calls.push(url);
      return { status: url.includes('/git/ref/') ? 404 : 200 };
    },
  }), /Release already exists/);
  assert.equal(calls.length, 2);
});

test('uncertain release-target API responses fail closed', async () => {
  const args = {
    tag: 'v1.0.0-rc.1',
    apiUrl: 'https://api.github.test',
    repository: 'owner/repo',
    token: 'test-token',
    fetcher: async () => ({ status: 403 }),
  };
  await assert.rejects(assertReleaseTargetAbsent(args), /Could not verify whether the tag exists/);
  await assert.rejects(assertReleaseTargetAbsent({
    ...args, fetcher: async () => { throw new Error('network unavailable'); },
  }), /network unavailable/);
});
