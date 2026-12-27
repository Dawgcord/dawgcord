const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('documentation catalog hides the removed proposal pages and exposes AutoMod guidance', () => {
  const manifest = JSON.parse(read('assets/public/docs/content/manifest.json'));
  const docs = manifest.sections.flatMap((section) => section.docs);
  const titles = docs.map((doc) => doc.title);
  assert.equal(titles.includes('Sticker packs'), false);
  assert.equal(titles.some((title) => title.includes('Instance staff role hierarchy')), false);
  assert.equal(docs.some((doc) => doc.slug === 'automod'), true);
});

test('documentation app action says Open App and interface translations exist', () => {
  const html = read('assets/public/docs/index.html');
  const js = read('assets/public/docs/docs.js');
  assert.match(html, /data-doc-i18n="openApp">Open App</);
  assert.doesNotMatch(html, /Open Dawgcord/);
  for (const language of ['en:', 'hu:', 'de:', 'es:', 'fr:', 'pt:']) assert.ok(js.includes(language), `missing UI locale ${language}`);
  assert.match(js, /localStorage\.setItem\("dawgcord-docs-language"/);
});

test('homepage keeps the configured brand icon unfiltered and has mobile navigation styles', () => {
  const html = read('assets/public/index.html');
  assert.match(html, /\.site-header\.is-scrolled \.brand-icon\{[^}]*filter:none/);
  assert.match(html, /\.mobile-navigation\{[^}]*backdrop-filter:blur\(22px\)/);
  assert.match(html, /data-open-app\]\{background:linear-gradient/);
});
