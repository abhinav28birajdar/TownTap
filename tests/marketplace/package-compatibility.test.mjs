import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const fromPackage = (name) => createRequire(require.resolve(name));

test('installed Expo file discovery and matcher APIs agree on marketplace routes', async () => {
  const fromExpo = fromPackage('@expo/cli');
  const { glob, globSync } = fromExpo('glob');
  const { minimatch } = fromExpo('minimatch');
  const cwd = fileURLToPath(new URL('../../marketplace/routes/', import.meta.url));
  const pattern = '*.tsx';
  const expected = globSync(pattern, { cwd }).sort();
  assert.ok(expected.includes('index.tsx'));
  assert.deepEqual((await glob(pattern, { cwd })).sort(), expected);
  assert.ok(expected.every(name => minimatch(name, pattern)));
  assert.equal(minimatch('routes/index.tsx', pattern), false);
});

test('SVG selector compiler accepts class and attribute selectors after the parser upgrade', () => {
  const fromSvg = fromPackage('react-native-svg');
  const selectors = fromSvg('css-select');
  const svgPath = { type: 'tag', name: 'path', attribs: { class: 'selected', fill: 'blue' }, children: [], parent: null };
  assert.equal(selectors.is(svgPath, 'path.selected[fill="blue"]'), true);
  assert.equal(selectors.is(svgPath, 'path.disabled'), false);
});

test('Jest DOM environment can parse and serialize markup with the installed parser', () => {
  const { JSDOM } = fromPackage('jest-environment-jsdom')('jsdom');
  const { window } = new JSDOM('<main>Pickup &amp; delivery</main>');
  try {
    assert.equal(window.document.querySelector('main').textContent, 'Pickup & delivery');
    assert.equal(window.document.body.innerHTML, '<main>Pickup &amp; delivery</main>');
  } finally {
    window.close();
  }
});

test('synchronous language startup and fallback work on the mobile translation library', async () => {
  const translator = require('i18next').createInstance();
  await translator.init({
    lng: 'hi', fallbackLng: 'en', initAsync: false, keySeparator: false, nsSeparator: false,
    resources: { hi: { translation: { 'Sign in': 'साइन इन करें' } }, en: { translation: {} } },
  });
  assert.equal(translator.t('Sign in'), 'साइन इन करें');
  assert.equal(translator.t('View booking'), 'View booking');
});
