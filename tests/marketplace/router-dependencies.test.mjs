import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

test('Expo Router query parameters survive the CommonJS decoder boundary', () => {
  const require = createRequire(import.meta.url);
  const fromRouter = createRequire(require.resolve('expo-router/package.json'));
  const query = fromRouter('query-string');
  const encoded = query.stringify({ name: 'café & tea', tag: ['one', 'two'] }, { sort: false });
  const parsed = query.parse(encoded);
  assert.equal(parsed.name, 'café & tea');
  assert.deepEqual(parsed.tag, ['one', 'two']);
  assert.equal(query.parse('discount=50%').discount, '50%');
});
