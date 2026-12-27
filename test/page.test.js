// The page before the app runs (design document, sections 2 "The first second", 8 "Old
// browser", 12 and 18): the message for a browser that is too old, with the small script that
// switches it on; the first stills; and the list of modules for early loading.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { moduleList, withModules } from '../tools/build-preload.mjs';
import { madeFrom } from '../tools/stills.mjs';

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), 'utf8');
const html = read('index.html');
const css = read('app.css');
const boot = read('boot.js');

// ── The browser that is too old ─────────────────────────────────────────────

const NEW_BROWSER = {
  // Reads the options first, as the standard says, and then finds that the address is none.
  Worker: function Worker(address, options) { void options.type; throw new SyntaxError(address); },
  CompressionStream: function CompressionStream(format) { if (format !== 'deflate-raw') throw new TypeError(format); },
};

/** Runs boot.js in a browser with these parts, and gives the classes it put on the page. */
function run({ browser = NEW_BROWSER, hash = '', stored = {}, storage } = {}) {
  const root = { className: '' };
  const page = {
    ...browser,
    document: { documentElement: root },
    location: { hash },
  };
  Object.defineProperty(page, 'localStorage', { get: storage ?? (() => ({ getItem: (key) => stored[key] ?? null })) });
  page.window = page;
  runInNewContext(boot, page);
  return root.className.split(' ').filter(Boolean);
}

test('a browser of the baseline gets no message', () => {
  assert.deepEqual(run(), []);
});

test('a browser without module workers or deflate-raw gets the message', () => {
  // Chrome 79, Safari 14: the type of a worker is not looked at.
  assert.deepEqual(run({ browser: { ...NEW_BROWSER, Worker: function Worker() {} } }), ['old']);
  // Chrome 102, Safari 16.3: streams, but not this format.
  assert.deepEqual(run({ browser: { ...NEW_BROWSER, CompressionStream: function CompressionStream(format) { throw new TypeError(format); } } }), ['old']);
  // Older still: neither exists.
  assert.deepEqual(run({ browser: {} }), ['old']);
});

test('boot.js is of the old kind: a browser that is too old can read it', () => {
  const code = boot.replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /=>|`|\b(?:let|const|class|import|export|async|await)\b|\?\.|\?\?|\.\.\./);
});

test('the message stands in index.html in both languages, in the words of the language files', () => {
  for (const language of ['en', 'nl']) {
    const words = JSON.parse(read(`i18n/${language}.json`))['message.old-browser'];
    assert.ok(html.includes(`<p lang="${language}">${words}</p>`), language);
  }
});

test('boot.js runs ahead of the modules', () => {
  assert.match(html, /<script src="boot\.js"><\/script>/);
  assert.ok(html.indexOf('src="boot.js"') < html.indexOf('type="module"'));
  assert.ok(html.indexOf('src="boot.js"') < html.indexOf('rel="modulepreload"'));
});

test('nothing in index.html is what the content security policy refuses', () => {
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/);
  assert.doesNotMatch(html, /\sstyle=|<style|\son[a-z]+=/);
});

// ── What a search engine and a shared link show (D157) ──────────────────────

const SITE = 'https://ring-creator.com/';
const content = (attribute, name) => html.match(new RegExp(`<meta ${attribute}="${name}" content="([^"]*)">`))?.[1];

test('the title and the description stand in index.html, in the words of the English file', () => {
  const words = JSON.parse(read('i18n/en.json'));
  assert.equal(html.match(/<title>([^<]*)<\/title>/)[1], words['page.title']);
  assert.equal(content('property', 'og:title'), words['page.title']);
  assert.equal(content('name', 'description'), words['page.description']);
  assert.equal(content('property', 'og:description'), words['page.description']);
});

test('the page names its own domain as its one address, whatever address it is opened at', () => {
  assert.equal(html.match(/<link rel="canonical" href="([^"]*)">/)[1], SITE);
  assert.equal(content('property', 'og:url'), SITE);
});

test('a shared link has a picture: a JPEG of 1200 × 630, by its full address', () => {
  const address = content('property', 'og:image');
  assert.ok(address.startsWith(SITE), address);
  const bytes = readFileSync(url(address.slice(SITE.length)));
  assert.equal(bytes.toString('hex', 0, 3), 'ffd8ff');
  // The frame header (FF C0 or FF C2) holds the height and the width.
  let at = 2;
  while (bytes[at + 1] !== 0xC0 && bytes[at + 1] !== 0xC2) at += 2 + bytes.readUInt16BE(at + 2);
  assert.deepEqual([bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)], [1200, 630]);
  assert.deepEqual([content('property', 'og:image:width'), content('property', 'og:image:height')], ['1200', '630']);
});

test('robots.txt keeps no one out and names the sitemap, which lists the page first', () => {
  const robots = read('robots.txt');
  assert.match(robots, /^User-agent: \*\nAllow: \/$/m);
  assert.doesNotMatch(robots, /^Disallow: \S/m);
  assert.ok(robots.includes(`Sitemap: ${SITE}sitemap.xml\n`));
  // The rest of it is of the Ring guide, and test/guide.test.js knows what belongs there.
  assert.equal(read('sitemap.xml').match(/<loc>([^<]*)<\/loc>/)[1], SITE);
});

// ── The first still ─────────────────────────────────────────────────────────

test('the first still is for a first visit only', () => {
  // A saved design and a share link show other rings than the Classic pair.
  assert.deepEqual(run({ stored: { 'ringcreator.design': '{}' } }), ['own']);
  assert.deepEqual(run({ hash: '#z.abc' }), ['own']);
  assert.deepEqual(run({ hash: '#elsewhere' }), []);
  // A storage that is blocked holds nothing.
  assert.deepEqual(run({ storage: () => { throw new Error('blocked'); } }), []);
});

test('the layout decides which still is loaded, by the rule of app.css', () => {
  const rule = css.match(/@media ([^{]+?) \{\s*:root \{ --layout: laptop; \}/)[1];
  const [, media, laptop] = html.match(/<source media="([^"]+)" srcset="([^"]+)">/);
  assert.equal(media, rule);
  const phone = html.match(/<img src="([^"]+)"/)[1];
  assert.deepEqual([laptop, phone], ['ui/stills/laptop.webp', 'ui/stills/phone.webp']);
});

test('both stills are there, within the 40 KB of section 12', () => {
  for (const layout of ['laptop', 'phone']) {
    const path = `ui/stills/${layout}.webp`;
    assert.ok(existsSync(url(path)), path);
    assert.ok(statSync(url(path)).size <= 40_000, path);
    assert.equal(readFileSync(url(path)).toString('latin1', 8, 12), 'WEBP');
  }
});

test('the stills show the pair and the light of today: node tools/stills.mjs makes them again', () => {
  assert.equal(JSON.parse(read('test/fixtures/stills.json')).madeFrom, madeFrom());
});

// ── The modules ─────────────────────────────────────────────────────────────

test('index.html names every module for early loading: npm run preload brings the list up to date', () => {
  assert.equal(html, withModules(html));
});

test('the list holds what the page imports, also what it imports later, and each module once', () => {
  const list = moduleList();
  const paths = list.map((module) => module.path);
  assert.equal(new Set(paths).size, paths.length);
  for (const path of ['main.js', 'ui/app.js', 'core/design.js', 'render/stage.js', 'vendor/three-r188/three.module.js', 'vendor/three-r188/three.core.js']) {
    assert.ok(paths.includes(path), path);
  }
  // The worker loads its own modules: the page never runs them.
  assert.ok(!paths.includes('worker/engine.js'));
  // The 3D library is most of the download and nothing waits for it, so it lets the rest go first.
  const later = list.filter((module) => module.later).map((module) => module.path);
  assert.ok(later.includes('render/stage.js') && later.includes('vendor/three-r188/three.core.js'));
  assert.ok(!later.includes('main.js') && !later.includes('core/design.js'));
});
