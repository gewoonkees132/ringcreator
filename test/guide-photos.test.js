// `stills` and `shots` of the Ring guide (docs/design/ring-guide.md, sections 9, 11, 16 and 19), with a stand-in for
// Chrome: it says what it would have seen, and the tool has to judge that. What a real page looks like is for the
// one who runs the commands.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { refusedStills, sceneSum } from '../tools/guide/look.mjs';
import { shotsCommand, stillsCommand } from '../tools/guide/photos.mjs';
import { digest } from '../tools/guide/sums.mjs';
import { readArticle } from '../tools/guide/article.mjs';
import { serve } from '../tools/serve.mjs';
import { articleFiles, goodText, memoryRepo, plan, stills, svg, webp, withPicture, GUIDE, HOW, JPEG } from './helpers/guide.js';

const now = new Date('2026-12-28T09:00:00Z');
const SCENE = 'guide/scenes/gold.js';
const MODULE = 'export async function build(stage) {\n  return { show() {}, labels: [] };\n}\n';
const CSS = readFileSync(new URL('../guide/guide.css', import.meta.url), 'utf8');

/** The article `gold` with its scene, on its own branch. */
const repoOf = ({ article, en, nl, files = {} } = {}) => memoryRepo({ main: {
  ...articleFiles('gold', { ...(article ? { article } : {}), ...(en ? { en } : {}), ...(nl ? { nl } : {}) }), ...HOW, ...stills('gold'), [SCENE]: MODULE,
  'guide/guide.css': CSS, 'guide/page.js': '// the page', 'vendor/inter-4.1/inter-latin.woff2': Buffer.alloc(50_000), 'vendor/inter-4.1/inter-italic-latin.woff2': Buffer.alloc(50_000), ...files,
} });

/**
 * A stand-in for Chrome.
 * @param {{ kinds?: (name: string) => object[], still?: object, sight?: (order: object) => object, stopped?: string, at?: string, fails?: string }} [what] what it sees;
 *   `stopped` is the word with which the scene ends, or the picture that `at` names, and `fails` that of Chrome itself
 */
function cameraOf({ kinds = () => [{ quality: 0.9, bytes: 30_000 }], problems = [], sight = () => ({}), stopped = null, at = null, fails = null } = {}) {
  const seen = { stills: [], orders: [], closed: 0, files: null };
  const open = async (files) => {
    seen.files = files;
    return {
      async still(order) {
        seen.stills.push(order);
        if (fails) throw new Error(fails);
        return { problems, stopped, at, pictures: stopped ? [] : [...order.shapes, ...order.pictures].map(({ name }) => ({ name, kinds: kinds(name).map(({ quality, bytes }) => ({ quality, bytes: Buffer.concat([name.endsWith('.jpg') ? JPEG : webp(1288, 736), Buffer.alloc(bytes)]).subarray(0, bytes) })) })) };
      },
      async photograph(order) {
        seen.orders.push(order);
        const live = order.moves && !order.without;
        const seenHere = {
          problems: [], wide: order.screen.width, tables: [], asked: ['guide/page.js'], stays: !live,
          scene: live ? { stage: { width: 640, height: 366 }, drawn: 0, positions: ['ring', 'gold'].map((position) => ({ position, labels: [{ words: 'Other metals', left: 10, top: 10, right: 60, bottom: 40 }] })) } : null,
          ...sight(order),
        };
        // Of a scene that did not start there are no positions to photograph.
        const pictures = [
          ...(order.takes.includes('positions') && seenHere.scene ? seenHere.scene.positions.filter(({ isTaken = true }) => isTaken).map(({ position }) => `${order.name}-${position}`) : []),
          ...(order.takes.includes('page') ? [`${order.name}-page-1`, `${order.name}-page-2`] : []),
          ...(order.takes.includes('sheet') ? [`${order.name}-page-1`] : []),
          ...(order.takes.includes('window') ? [order.name] : []),
        ].map((name) => ({ name, bytes: Buffer.from(`picture of ${name}`) }));
        return { ...seenHere, pictures };
      },
      async close() { seen.closed += 1; },
    };
  };
  return { open, seen };
}

const make = (repo, camera = cameraOf(), id = 'gold') => stillsCommand({ repo, id, openCamera: camera.open });
const shoot = (repo, camera = cameraOf(), id = 'gold') => shotsCommand({ repo, id, now, openCamera: camera.open });
const shotsIn = (repo) => JSON.parse(repo.read('.scratch/guide/shots/gold/shots.json'));

// ── stills ──────────────────────────────────────────────────────────────────

test('stills makes the three pictures of section 9 with the scene itself, and notes which scene they are of', async () => {
  const repo = repoOf();
  const camera = cameraOf();
  const { ok, lines } = await make(repo, camera);
  assert.equal(ok, true, lines.join('\n'));
  const [order] = camera.seen.stills;
  assert.deepEqual([order.id, order.control, order.keys, order.figures], ['gold', { control: 'switch' }, ['ring', 'gold'], { 'share-14': 58.5 }]);
  // The laptop picture serves a sharp screen too, that of the phone the review phone, and a shared link is 1200 × 630.
  const sizes = Object.fromEntries(order.shapes.map(({ name, width, height, ratio, behind }) => [name, [Math.floor(width * ratio), Math.floor(height * ratio), behind ?? null]]));
  // They stand on the ground of the page: a transparent one takes half of the file.
  assert.deepEqual(sizes, { 'laptop.webp': [1288, 736, '#FDFCFA'], 'phone.webp': [1102, 630, '#FDFCFA'], 'share.jpg': [1200, 630, '#FDFCFA'] });
  for (const [name, [width, height]] of Object.entries(sizes)) if (name !== 'share.jpg') assert.ok(Math.abs(width / height - 7 / 4) < 0.002, `${name} has the shape of its place on the page`);
  for (const name of ['laptop.webp', 'phone.webp', 'share.jpg']) assert.equal(repo.readBytes(`guide/pictures/gold/${name}`).length, 30_000, name);
  const { scene, files } = JSON.parse(repo.read('docs/guide/gold/check.json')).stills;
  assert.equal(scene, sceneSum(readArticle('gold', repo, GUIDE), repo));
  assert.deepEqual(files, Object.fromEntries(['laptop.webp', 'phone.webp', 'share.jpg'].map((name) => [name, digest(repo.readBytes(`guide/pictures/gold/${name}`))])), 'and which files it made');
  assert.deepEqual([camera.seen.closed, camera.seen.files(SCENE).toString()], [1, MODULE], 'Chrome gets the files as the repository has them');
});

test('a still is as sharp as 40 KB allow, and the picture for a shared link has no such limit', async () => {
  const repo = repoOf();
  const camera = cameraOf({ kinds: () => [{ quality: 0.9, bytes: 51_000 }, { quality: 0.8, bytes: 40_001 }, { quality: 0.7, bytes: 40_000 }, { quality: 0.6, bytes: 31_000 }] });
  assert.equal((await make(repo, camera)).ok, true);
  assert.deepEqual(['laptop.webp', 'phone.webp', 'share.jpg'].map((name) => repo.readBytes(`guide/pictures/gold/${name}`).length), [40_000, 40_000, 51_000]);
});

/** The article `gold` with a picture in 3D in its text, with its scene or without one. */
const withColours = ({ scene = true, files = {} } = {}) => {
  const write = (language) => (scene ? withPicture(language) : withPicture(language).replace(/::: scene[\s\S]*?\n:::\n/, ''));
  return repoOf({ ...(scene ? {} : { article: plan({ scene: undefined }) }), en: write('en'), nl: write('nl'), files });
};

test('a picture in 3D comes out of the module too: 1320 px wide, as sharp as 40 KB allow, with the figures of its own block', async () => {
  const repo = withColours();
  const camera = cameraOf({ kinds: () => [{ quality: 0.9, bytes: 41_000 }, { quality: 0.85, bytes: 39_000 }] });
  const { ok, lines } = await make(repo, camera);
  assert.equal(ok, true, lines.join('\n'));
  const [order] = camera.seen.stills;
  assert.deepEqual([order.shapes.map(({ name }) => name), order.figures], [['laptop.webp', 'phone.webp', 'share.jpg'], { 'share-14': 58.5 }], 'the scene is what it is without a picture');
  assert.equal(order.pictures.length, 1);
  const [{ name, picture, figures, width, ratio, behind, shape }] = order.pictures;
  assert.deepEqual([name, picture, figures, width * ratio, behind, shape], ['colours.webp', 'colours', { limit: 37.5 }, 1320, '#FDFCFA', { least: 1.5, most: 6 }]);
  assert.equal(repo.readBytes('guide/pictures/gold/colours.webp').length, 39_000);
  assert.match(lines.at(-1), /^made guide\/pictures\/gold\/colours\.webp, 39 KB, quality 0\.85$/);
  const { scene, files } = JSON.parse(repo.read('docs/guide/gold/check.json')).stills;
  assert.equal(scene, sceneSum(readArticle('gold', repo, GUIDE), repo));
  assert.deepEqual([Object.keys(files), files['colours.webp']], [['laptop.webp', 'phone.webp', 'share.jpg', 'colours.webp'], digest(repo.readBytes('guide/pictures/gold/colours.webp'))]);
});

test('an article without a scene has its pictures in 3D made all the same, and nothing else', async () => {
  const repo = withColours({ scene: false });
  for (const name of ['laptop.webp', 'phone.webp', 'share.jpg']) repo.remove(`guide/pictures/gold/${name}`);
  const camera = cameraOf();
  const { ok, lines } = await make(repo, camera);
  assert.equal(ok, true, lines.join('\n'));
  const [order] = camera.seen.stills;
  assert.deepEqual([order.control, order.shapes, order.pictures.map(({ name }) => name)], [null, [], ['colours.webp']]);
  assert.deepEqual(repo.list('guide/pictures/gold'), ['colours.webp']);
  // It comes out of a module, so that has to be there, and to be good.
  const without = withColours({ scene: false });
  without.remove(SCENE);
  assert.match((await make(without)).lines.join('\n'), /there is no scene in guide\/scenes\/gold\.js/);
});

test('a picture in 3D that does not come about, or is too heavy, is named, nothing changes, and the route hears why', async () => {
  for (const [what, pattern] of [
    [{ stopped: 'TypeError: x is null\n    at Object.build (http://localhost:1/guide/scenes/gold.js:9:5)', at: 'colours.webp' }, /^The picture colours\.webp did not come about: TypeError: x is null at Object\.build \(guide\/scenes\/gold\.js:9:5\)$/],
    [{ kinds: (name) => [{ quality: 0.5, bytes: name === 'colours.webp' ? 40_001 : 30_000 }] }, /^colours\.webp is 41 KB at the lowest quality, and at most 40 KB: show less in it, or something smoother$/],
  ]) {
    const repo = withColours();
    const before = new Map(repo.state.disk);
    const { ok, lines } = await make(repo, cameraOf(what));
    assert.equal(ok, false);
    assert.match(lines.join('\n'), pattern);
    assert.deepEqual([...repo.state.disk].filter(([path]) => !path.startsWith('.scratch/')), [...before]);
    assert.equal(refusedStills(readArticle('gold', repo, GUIDE), repo), lines.join(' '));
  }
});

test('refused: what is no scene, or what the scene may not do, and then Chrome is not even opened', async () => {
  const refuses = async (repo, pattern, id) => {
    const camera = cameraOf();
    const before = new Map(repo.state.disk);
    const { ok, lines } = await make(repo, camera, id);
    assert.equal(ok, false, pattern.source);
    assert.match(lines.join('\n'), pattern);
    assert.equal(camera.seen.files, null);
    assert.deepEqual(repo.state.disk, before);
  };
  await refuses(repoOf(), /no article "silver"/, 'silver');
  await refuses(repoOf({ article: plan({ scene: undefined }) }), /"gold" has no scene, and its text names no picture in 3D/);
  const without = repoOf();
  without.remove(SCENE);
  await refuses(without, /there is no scene in guide\/scenes\/gold\.js/);
  await refuses(repoOf({ files: { [SCENE]: `${MODULE}// ${'x'.repeat(30_000)}` } }), /at most 30 KB/);
  for (const line of ["import * as three from '../../vendor/three-r188/three.module.js';", "const { x } = await import('./other.js');", "export { build } from './other.js';"]) await refuses(repoOf({ files: { [SCENE]: `${line}\n${MODULE}` } }), /imports nothing/);
  for (const line of ['document.title = 1;', 'window.x = 1;', "await fetch('/x');", 'localStorage.clear();', "location.href = 'x';", 'globalThis.y = 2;']) await refuses(repoOf({ files: { [SCENE]: `${MODULE}export async function more() { ${line} }\n` } }), /gets everything from the stage/);
  await refuses(repoOf({ en: goodText('en').replace(/::: scene[\s\S]*?\n:::\n/, '') }), /no block "scene"/);
});

test('what a comment says, or a name that only looks like it, is no fault of a scene', async () => {
  const repo = repoOf({ files: { [SCENE]: `// It imports nothing: the window of the museum, seen in a document.\n/* fetch, location */\n${MODULE.replace('return {', 'const important = stage.window; const documents = [important];\n  return { documents,')}` } });
  const { ok, lines } = await make(repo);
  assert.equal(ok, true, lines.join('\n'));
});

test('when a scene does not start, reports a problem or cannot be made light enough, every still stays as it was, and the route hears why', async () => {
  const refusal = (repo) => refusedStills(readArticle('gold', repo, GUIDE), repo);
  for (const [what, pattern] of [
    [{ stopped: 'RangeError: The app has no metal "tin"\n    at metal (http://localhost:1/guide/scene.js:9:1)\n    at build (http://localhost:1/guide/scenes/gold.js:3:9)' }, /^The scene did not start: RangeError: The app has no metal "tin" at build \(guide\/scenes\/gold\.js:3:9\)$/],
    [{ problems: ['console.error: The shader is wrong\n\nERROR: 0:1\n'] }, /\nconsole\.error: The shader is wrong ERROR: 0:1$/],
    [{ kinds: () => [{ quality: 0.9, bytes: 90_000 }, { quality: 0.5, bytes: 40_001 }] }, /laptop\.webp.*41 KB.*at most 40 KB/],
  ]) {
    const repo = repoOf();
    const camera = cameraOf(what);
    const before = new Map(repo.state.disk);
    const { ok, lines } = await make(repo, camera);
    assert.equal(ok, false);
    assert.match(lines.join('\n'), pattern);
    assert.deepEqual([...repo.state.disk].filter(([path]) => !path.startsWith('.scratch/')), [...before]);
    assert.equal(camera.seen.closed, 1, 'Chrome is closed all the same');
    // What it says is of this scene and of the rings that the app draws now, and of nothing else.
    assert.equal(refusal(repo), lines.join(' '));
    for (const [path, content] of [[SCENE, `${MODULE}// another one`], ['library/metals.json', '[{"id":"tin"}]']]) {
      const old = repo.read(path);
      repo.write(path, content);
      assert.equal(refusal(repo), null, path);
      if (old === null) repo.remove(path); else repo.write(path, old);
    }
    assert.notEqual(refusal(repo), null);
    assert.equal((await make(repo)).ok, true);
    assert.equal(refusal(repo), null, 'good stills take it away');
  }
});

test('when Chrome itself cannot make the stills, that says nothing of the scene', async () => {
  const repo = repoOf();
  const camera = cameraOf({ fails: 'This Chrome has no 3D at the moment' });
  const before = new Map(repo.state.disk);
  const { ok, lines } = await make(repo, camera);
  assert.equal(ok, false);
  assert.match(lines.join('\n'), /^Chrome could not make the stills, so nothing was changed: This Chrome has no 3D at the moment$/);
  await assert.rejects(make(repo, { open: async () => { throw new Error('Chrome did not start'); } }), /Chrome did not start/);
  assert.deepEqual(repo.state.disk, before);
  assert.equal(camera.seen.closed, 1);
});

// ── shots ───────────────────────────────────────────────────────────────────

const NAMES = ['laptop-ring', 'laptop-gold', 'laptop-page-1', 'laptop-page-2', 'phone-ring', 'phone-gold', 'phone-page-1', 'small-page-1', 'phone-without-javascript', 'laptop-without-3d'];

test('shots photographs what section 16 names, in both languages: the pages, the scene in every position, and what is left without it', async () => {
  const repo = repoOf();
  const camera = cameraOf();
  const { ok, lines } = await shoot(repo, camera);
  assert.equal(ok, true, lines.join('\n'));
  assert.deepEqual(shotsIn(repo).pictures, ['en', 'nl'].flatMap((language) => NAMES.map((name) => `${language}-${name}.png`)));
  assert.deepEqual(shotsIn(repo).faults, []);
  for (const name of shotsIn(repo).pictures) assert.equal(repo.read(`.scratch/guide/shots/gold/${name}`), `picture of ${name.slice(0, -4)}`);
  const orders = camera.seen.orders.map(({ name, place, screen, without = null, moves }) => [name, place, screen.width, screen.mobile, without, moves]);
  assert.deepEqual(orders.filter(([name]) => name.startsWith('en-')).sort(), [
    ['en-laptop', 'en/guide/which-gold-fits/', 1280, false, null, true],
    ['en-laptop-without-3d', 'en/guide/which-gold-fits/', 1280, false, '3d', true],
    // The narrowest of the usual phones: measured, and there is no picture of it.
    ['en-narrow', 'en/guide/which-gold-fits/', 360, true, null, true],
    ['en-phone', 'en/guide/which-gold-fits/', 412, true, null, true],
    ['en-phone-saving-data', 'en/guide/which-gold-fits/', 412, true, 'data', true],
    ['en-phone-without-javascript', 'en/guide/which-gold-fits/', 412, true, 'javascript', true],
    ['en-small', 'en/guide/which-gold-fits/', 320, true, null, true],
  ]);
  assert.equal(orders.filter(([name, place]) => name.startsWith('nl-') && place === 'nl/gids/welk-goud-past/').length, 7);
  assert.equal(camera.seen.closed, 1);
});

test('shots sees the pages as they would be made now, and changes nothing but its own folder', async () => {
  const repo = repoOf();
  repo.write('.scratch/guide/shots/gold/en-laptop-old.png', 'of another day');
  const camera = cameraOf();
  await shoot(repo, camera);
  assert.match(camera.seen.files('en/guide/which-gold-fits/index.html'), /<title>Which gold fits your ring\?/);
  assert.equal(camera.seen.files(SCENE).toString(), MODULE);
  assert.deepEqual(repo.changes(), [], 'the pages are not written: that is for `npm run guide`');
  assert.equal(repo.exists('.scratch/guide/shots/gold/en-laptop-old.png'), false);
});

test('an article without a scene has its pages photographed, and nothing that is about a scene', async () => {
  const picture = (language) => goodText(language).replace(/::: scene[\s\S]*?\n:::/, '::: picture\nfile: strip.svg\nalt: A strip. [ME-1]\n:::');
  const start = (drawing = svg(1200, 500)) => {
    const repo = repoOf({ article: plan({ scene: undefined }), en: picture('en'), nl: picture('nl'), files: { 'guide/pictures/gold/strip.svg': drawing } });
    repo.remove(SCENE);
    return repo;
  };
  const repo = start();
  const { ok, lines } = await shoot(repo);
  assert.equal(ok, true, lines.join('\n'));
  assert.deepEqual(shotsIn(repo).pictures.filter((name) => name.startsWith('en-')), ['en-laptop-page-1.png', 'en-laptop-page-2.png', 'en-phone-page-1.png', 'en-small-page-1.png']);
  // Words in a drawing are read by nobody, so the look does not even begin.
  const spoken = start(svg(1200, 500, '<text>18 karat</text>'));
  assert.equal((await shoot(spoken)).ok, false);
  assert.deepEqual(shotsIn(spoken).faults.map(({ picture: shown, who }) => [shown, who]), [['en-laptop-page-1.png', 'scene']]);
  assert.match(shotsIn(spoken).faults[0].what, /strip\.svg has `<text>` in it/);
});

test('a module that makes pictures alone is held against the same rules as one of a scene', async () => {
  const repo = withColours({ scene: false, files: { 'guide/pictures/gold/colours.webp': webp(1320, 348), [SCENE]: `${MODULE}fetch('/x');\n` } });
  assert.equal((await shoot(repo)).ok, false);
  assert.deepEqual(shotsIn(repo).faults.map(({ picture, who }) => [picture, who]), [['en-laptop-page-1.png', 'scene']]);
  assert.match(shotsIn(repo).faults[0].what, /uses `fetch`/);
});

test('as long as the pages cannot be made there is nothing to photograph, and shots says why', async () => {
  const repo = repoOf();
  repo.remove('guide/pictures/gold/phone.webp');
  const camera = cameraOf();
  const { ok, lines } = await shoot(repo, camera);
  assert.equal(ok, false);
  assert.match(lines.join('\n'), /guide\/pictures\/gold\/phone\.webp/);
  assert.deepEqual([camera.seen.files, repo.exists('.scratch/guide/shots/gold/shots.json')], [null, false]);
  assert.match((await shoot(repoOf(), cameraOf(), 'silver')).lines.join('\n'), /no article "silver"/);
});

/** What shots finds when one of the sights is another one: `[picture, who, what]`. */
async function faultsOf(sight, repo = repoOf()) {
  const { ok, lines } = await shoot(repo, cameraOf({ sight }));
  const { faults } = shotsIn(repo);
  assert.equal(ok, faults.length === 0);
  for (const { picture, what } of faults) assert.ok(lines.some((line) => line.includes(picture) && line.includes(what)), `${picture}: ${what}`);
  for (const { picture } of faults) assert.ok(shotsIn(repo).pictures.includes(picture), `${picture} is a picture that a repairer can open`);
  return faults.map(({ picture, who, what }) => [picture, who, what]);
}
const only = (name, change) => (order) => (order.name === name ? change : {});

test('a page that reports a problem or misses a file, by whose file it is', async () => {
  assert.deepEqual(await faultsOf(only('en-phone', { problems: ['request failed: 404 http://localhost:1/guide/pictures/gold/phone.webp'] })), [['en-phone-ring.png', 'scene', 'request failed: 404 guide/pictures/gold/phone.webp']]);
  assert.deepEqual(await faultsOf(only('nl-laptop', { problems: ['request failed: 404 http://localhost:1/guide/guide.css'] })), [['nl-laptop-ring.png', 'template', 'request failed: 404 guide/guide.css']]);
  assert.deepEqual(await faultsOf(only('en-phone-without-javascript', { problems: ['security error: refused (http://localhost:1/)'] })), [['en-phone-without-javascript.png', 'template', 'security error: refused ()']]);
});

test('what goes wrong while the scene runs is a fault of the scene, wherever it was thrown: stage and page did it for other scenes', async () => {
  const problem = 'TypeError: x is null\n    at move (http://localhost:1/guide/page.js:9:1)';
  assert.deepEqual(await faultsOf(only('en-phone', { problems: [problem] })), [['en-phone-ring.png', 'scene', 'TypeError: x is null at move (guide/page.js:9:1)']]);
  // Where no scene runs, it has nothing to do with it.
  for (const name of ['nl-laptop-without-3d', 'nl-phone-saving-data']) assert.equal((await faultsOf(only(name, { problems: [problem] })))[0][1], 'template', name);
  // Nor has it when a file of the site is missing, or when the browser refuses one.
  for (const other of ['request failed: 404 http://localhost:1/library/rules.json', 'security error: Refused to load (http://localhost:1/en/guide/which-gold-fits/)']) assert.equal((await faultsOf(only('en-phone', { problems: [other] })))[0][1], 'template', other);
});

test('a scene that starts and then stops says in which position, and what was wrong there', async () => {
  const stops = (more) => ({ scene: { stage: { width: 412, height: 235 }, drawn: 0, positions: [{ position: 'ring', labels: [] }], stopped: 'gold' }, problems: ['console.error: The picture stays in the place of its 3D. Error: The scene has a label "tin", and the text has no label-tin\n    at add (http://localhost:1/guide/page.js:9:1)'], ...more });
  const faults = await faultsOf(only('en-phone', stops()));
  assert.deepEqual(faults, [['en-phone-ring.png', 'scene', 'the scene stopped in the position gold: console.error: The picture stays in the place of its 3D. Error: The scene has a label "tin", and the text has no label-tin at add (guide/page.js:9:1)']]);
  assert.deepEqual(await faultsOf(only('en-phone', stops({ problems: [] }))), [['en-phone-ring.png', 'scene', 'the scene stopped in the position gold']]);
});

test('something that is wider than the window', async () => {
  const [[picture, who, what]] = await faultsOf(only('en-small', { wide: 344 }));
  assert.deepEqual([picture, who], ['en-small-page-1.png', 'template']);
  assert.match(what, /344 px wide, and the window 320/);
  assert.deepEqual(await faultsOf(only('en-small', { wide: 320 })), []);
});

test('a table that is wider than its room is for the writer, on the laptop and on every phone of 360 px or more', async () => {
  const tables = [{ head: 'Country | Karat', wider: 0 }, { head: 'Colour | Gold, % | Hardness, in HV', wider: 47 }];
  const what = (width) => `the table "Colour | Gold, % | Hardness, in HV" is 47 px wider than its room on a screen of ${width} px, so that its last column is cut off: shorter words in its head or its cells, or a column less`;
  assert.deepEqual(await faultsOf(only('nl-laptop', { tables })), [['nl-laptop-page-1.png', 'text', what(1280)]]);
  assert.deepEqual(await faultsOf(only('en-phone', { tables })), [['en-phone-page-1.png', 'text', what(412)]]);
  // Of the narrowest phone there is no picture: on the smallest screen the same table can be seen to be cut.
  assert.deepEqual(await faultsOf(only('en-narrow', { tables })), [['en-small-page-1.png', 'text', what(360)]]);
  // There it may slide sideways. And a pixel is no fault anywhere.
  assert.deepEqual(await faultsOf(only('en-small', { tables })), []);
  assert.deepEqual(await faultsOf(only('en-narrow', { tables: [{ head: 'Country | Karat', wider: 1 }] })), []);
});

test('what is wrong on a phone of 360 px alone is told with the picture of the smallest screen', async () => {
  const scene = { scene: { stage: { width: 360, height: 206 }, drawn: 0, positions: [{ position: 'ring', labels: [] }, { position: 'gold', labels: [{ words: '14 karat', left: 300, top: 10, right: 366, bottom: 30 }] }].map((each) => ({ ...each, isTaken: false })) } };
  assert.deepEqual(await faultsOf(only('nl-narrow', scene)), [['nl-small-page-1.png', 'scene', 'in the position gold the label "14 karat" stands outside the picture']]);
  assert.deepEqual((await faultsOf(only('nl-narrow', { wide: 371 }))).map(([picture, who]) => [picture, who]), [['nl-small-page-1.png', 'template']]);
});

test('a scene that has not started after ten seconds, with what the page said about it', async () => {
  const stays = { scene: null, stays: true };
  const [[picture, who, what]] = await faultsOf(only('en-laptop', { ...stays, problems: ['console.error: The picture stays in the place of its 3D. RangeError: The app has no metal "tin"\n    at metal (http://localhost:1/guide/scene.js:9:1)\n    at build (http://localhost:1/guide/scenes/gold.js:3:9)'] }));
  assert.deepEqual([picture, who], ['en-laptop-page-1.png', 'scene']);
  // One line for a fault: what is wrong, and where in the scene.
  assert.equal(what, 'the scene did not start within ten seconds: console.error: The picture stays in the place of its 3D. RangeError: The app has no metal "tin" at build (guide/scenes/gold.js:3:9)');
  assert.equal((await faultsOf(only('en-laptop', stays)))[0][1], 'scene', 'a scene that is only slow is too heavy');
  const why = async (text) => { const [[, whose, said]] = await faultsOf(only('en-laptop', { ...stays, problems: [`console.error: The picture stays in the place of its 3D. ${text}`] })); return [whose, said]; };
  const [whose, said] = await why('Error: build() of the scene gives back an object with show(position)\n    at openScene (http://localhost:1/guide/scene.js:9:1)');
  assert.equal(whose, 'scene');
  assert.match(said, /show\(position\) at openScene \(guide\/scene\.js:9:1\)$/);
  assert.equal((await why('Error: It was not there after 10 seconds.'))[0], 'scene');
  assert.equal((await why('TypeError: Failed to fetch dynamically imported module: http://localhost:1/guide/scenes/gold.js'))[0], 'scene');
  assert.equal((await why('TypeError: Failed to fetch dynamically imported module: http://localhost:1/guide/scene.js'))[0], 'template', 'the small stage is not for the scene builder to repair');
});

test('a label that stands outside the picture, or over another one, also on the smallest screen', async () => {
  const scene = (...labels) => ({ scene: { stage: { width: 320, height: 183 }, drawn: 0, positions: [{ position: 'ring', labels: [] }, { position: 'gold', labels }] } });
  const label = (words, left, top, right, bottom) => ({ words, left, top, right, bottom });
  const [out] = await faultsOf(only('en-phone', scene(label('14 karat', -6, 10, 60, 30))));
  assert.deepEqual(out.slice(0, 2), ['en-phone-gold.png', 'scene']);
  assert.match(out[2], /"14 karat" stands outside the picture/);
  const [over] = await faultsOf(only('nl-laptop', scene(label('14 karaat', 10, 10, 60, 30), label('Andere metalen', 50, 25, 90, 45), label('18 karaat', 100, 10, 160, 30))));
  assert.deepEqual(over.slice(0, 2), ['nl-laptop-gold.png', 'scene']);
  assert.match(over[2], /"14 karaat" and "Andere metalen" lie over each other/);
  const [small] = await faultsOf(only('en-small', scene(label('14 karat', 280, 10, 330, 30))));
  assert.deepEqual(small.slice(0, 2), ['en-small-page-1.png', 'scene']);
  assert.match(small[2], /gold/, 'and there the fault says in which position');
  // A pixel is no fault: letters have room round them.
  assert.deepEqual(await faultsOf(only('en-phone', scene(label('14 karat', -1, 10, 60, 30), label('18 karat', 59.5, 10, 120, 30)))), []);
});

test('on a slider every step is looked at, also those without a picture of their own', async () => {
  const label = (right) => [{ words: 'Width', left: 10, top: 10, right, bottom: 30 }];
  const steps = (wide, taken = [1.5, 4, 10]) => ({ scene: { stage: { width: 412, height: 235 }, drawn: 0, positions: [1.5, 2, 2.5, 3, 3.5, 4, 10].map((position) => ({ position, labels: label(wide.includes(position) ? 430 : 60), isTaken: taken.includes(position) })) } });
  assert.deepEqual(await faultsOf(only('en-phone', steps([4]))), [['en-phone-4.png', 'scene', 'the label "Width" stands outside the picture']]);
  assert.deepEqual(await faultsOf(only('en-phone', steps([3]))), [['en-phone-1.5.png', 'scene', 'in the position 3 the label "Width" stands outside the picture']]);
  assert.deepEqual(await faultsOf(only('en-phone', steps([2, 2.5, 3, 10]))), [['en-phone-10.png', 'scene', 'the label "Width" stands outside the picture'], ['en-phone-1.5.png', 'scene', 'in the positions 2, 2.5 and 3 the label "Width" stands outside the picture']]);
  // A long list says less than where it begins and ends.
  assert.deepEqual(await faultsOf(only('en-phone', steps([1.5, 2, 2.5, 3, 3.5, 4], []))), [['en-phone-page-1.png', 'scene', 'in 6 positions from 1.5 to 4 the label "Width" stands outside the picture']]);
});

test('drawing that goes on when nothing changes', async () => {
  const [[picture, who, what]] = await faultsOf((order) => (order.name === 'en-phone' ? { scene: { stage: { width: 412, height: 235 }, drawn: 31, positions: [{ position: 'ring', labels: [] }, { position: 'gold', labels: [] }] } } : {}));
  assert.deepEqual([picture, who], ['en-phone-ring.png', 'template']);
  assert.match(what, /31 times.*at rest/);
});

test('a picture that does not stay where the scene cannot run, or a scene that is fetched while the browser saves data', async () => {
  const [[picture, who, what]] = await faultsOf(only('nl-laptop-without-3d', { stays: false }));
  assert.deepEqual([picture, who], ['nl-laptop-without-3d.png', 'template']);
  assert.match(what, /without 3D.*picture/);
  const [data] = await faultsOf(only('en-phone-saving-data', { asked: ['guide/page.js', 'guide/scene.js', 'vendor/three-r188/three.module.js'] }));
  assert.deepEqual(data.slice(0, 2), ['en-phone-without-javascript.png', 'template']);
  assert.match(data[2], /saves data.*guide\/scene\.js/);
  assert.equal((await faultsOf(only('en-phone-without-javascript', { stays: false })))[0][1], 'template');
});

test('a page that is heavier than 170 KB', async () => {
  // The text has no word in italics, so the upright font is the one that counts.
  const repo = repoOf({ files: { 'vendor/inter-4.1/inter-latin.woff2': Buffer.alloc(165_000) } });
  const faults = await faultsOf(() => ({}), repo);
  assert.deepEqual(faults.map(([picture, who]) => [picture, who]), [['en-laptop-page-1.png', 'template'], ['nl-laptop-page-1.png', 'template']]);
  assert.match(faults[0][2], /\d+ KB.*at most 170 KB/);
});

test('a scene that may not go on the page as it is, is a fault of the scene, also when it runs', async () => {
  const faults = await faultsOf(() => ({}), repoOf({ files: { [SCENE]: `import x from './y.js';\n${MODULE}` } }));
  assert.deepEqual(faults.map(([picture, who]) => [picture, who]), [['en-laptop-ring.png', 'scene']]);
  assert.match(faults[0][2], /imports nothing/);
});

test('when Chrome cannot take a picture, the command says so and keeps nothing of it', async () => {
  const repo = repoOf();
  const camera = cameraOf({ sight: (order) => { if (order.name === 'nl-phone') throw new Error('Page.captureScreenshot: no answer after 30 s'); return {}; } });
  const { ok, lines } = await shoot(repo, camera);
  assert.equal(ok, false);
  assert.match(lines.join('\n'), /nl-phone.*no answer after 30 s/);
  assert.equal(repo.exists('.scratch/guide/shots/gold/shots.json'), false, 'half a look is none');
  assert.equal(camera.seen.closed, 1);
});

// ── The server they use ─────────────────────────────────────────────────────

test('the server gives what is made before what is on the disk, with the headers of the site', async () => {
  const made = new Map([['en/guide/x/index.html', '<!doctype html><p>made'], ['guide/pictures/x/laptop.webp', Buffer.from([1, 2, 3])], ['icon.svg', '<svg/>']]);
  const server = await serve({ port: 0, made: (path) => made.get(path) });
  try {
    const get = (path) => fetch(new URL(path, server.url));
    const page = await get('/en/guide/x/');
    assert.deepEqual([page.status, await page.text(), page.headers.get('content-type')], [200, '<!doctype html><p>made', 'text/html; charset=utf-8']);
    assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
    const picture = await get('/guide/pictures/x/laptop.webp');
    assert.deepEqual([...new Uint8Array(await picture.arrayBuffer())], [1, 2, 3]);
    assert.equal(picture.headers.get('content-type'), 'image/webp');
    assert.equal(await (await get('/icon.svg')).text(), '<svg/>', 'also where the disk has another one');
    assert.match(await (await get('/')).text(), /<title>/, 'and everything else is that of the disk');
    assert.deepEqual([(await get('/en/guide/nothing/')).status, (await get('/..%5c..%5cpackage.json')).status], [404, 404]);
  } finally { await server.close(); }
});
