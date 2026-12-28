import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('function entrypoints load with installed SDK and file permissions are limited to the API and photo handler', async () => {
  const { functions } = JSON.parse(await readFile(new URL('../../appwrite.config.json', import.meta.url)));
  for (const fn of functions) {
    const entry = await import(new URL('../../' + fn.path + '/' + fn.entrypoint, import.meta.url));
    assert.equal(typeof entry.default, 'function');
    for (const scope of ['files.read', 'files.write']) {
      assert.equal(fn.scopes.includes(scope), ['marketplace-api','marketplace-media'].includes(fn.$id));
    }
  }
});
