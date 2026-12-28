// The checksums under which the Ring guide keeps a PASS (docs/design/ring-guide.md, section 12, "The files of a
// run"): what was read is in them, so that a PASS is gone when that changes, and nothing else is.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readArticle } from '../tools/guide/article.mjs';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { GROUND, hasOlderRings, lookSum, moduleProblems, picturesInText, picturesToMake, ringSum, sceneSum, shownSum, TEMPLATE } from '../tools/guide/look.mjs';
import { articleFiles, fact, factsFor, filesOf, goodText, notProven, plan, withPicture, GUIDE } from './helpers/guide.js';

/** The modules that this one brings along, of our own and with itself, in the order of their names. */
function modulesFrom(first) {
  const found = new Set();
  const walk = (path) => {
    if (found.has(path) || path.startsWith('vendor/')) return;
    found.add(path);
    const source = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
    for (const [, target] of source.matchAll(/^(?:import|export)\s[^'"`;]*?\bfrom '(\.[^']+)'/gm)) walk(posix.join(posix.dirname(path), target));
  };
  walk(first);
  return [...found].sort();
}

const SCENE = { 'guide/scenes/gold.js': 'export async function build() {\n  return {};\n}\n', 'guide/pictures/gold/laptop.webp': 'the still' };
const filesWith = (changes = {}, more = {}) => filesWithBytes({ ...articleFiles('gold', changes), ...SCENE, ...more });
const filesWithBytes = (files) => ({ ...filesOf(files), readBytes: (path) => (path in files ? Buffer.from(files[path]) : null) });
const sums = (changes, more) => {
  const files = filesWith(changes, more);
  const view = readArticle('gold', files, GUIDE);
  const line = (language) => view.texts[language].blocks[0].blocks[0].lines[0]; // the first sentence of the answer, on ME-3
  return { view, fact: view.factSum('ME-3'), en: view.sumOf(line('en'), 'en'), nl: view.sumOf(line('nl'), 'nl'), whole: view.wholeSum('en'), scene: sceneSum(view, files), look: lookSum(view, files) };
};
const BEFORE = sums();
/** Which of the checksums are other ones after a change. */
const moved = (changes, more) => { const now = sums(changes, more); return ['fact', 'en', 'nl', 'whole', 'scene', 'look'].filter((name) => now[name] !== BEFORE[name]); };
const withFact = (change) => ({ facts: factsFor('gold', { 'ME-3': change }) });
const replaced = (language, from, to) => { const text = goodText(language); assert.ok(text.includes(from), from); return { [language]: text.replace(from, to) }; };

test('a fact: its statement, words, source, addresses, where it holds and how strong it is', () => {
  for (const change of [{ statement: 'Another statement' }, { words: 'Other words' }, { source: 'Another document · The museum of ME-3' }, { link: 'https://example.org/other' }, { opens: 'https://example.org/copy' }, { holds: 'America' }, { strength: 'second-hand, study' }]) {
    // A line rests on its facts, a Dutch line on the English one beside it, and the look on the texts.
    assert.deepEqual(moved(withFact(change)), ['fact', 'en', 'nl', 'whole', 'look'], JSON.stringify(change));
  }
  for (const change of [{ read: '2026-12-01' }, { answers: 'gold 3, 4' }, { extra: ['Doubt: ME-4, an older version'] }, { extra: ['Failed: 2026-12-01'] }]) assert.deepEqual(moved(withFact(change)), [], JSON.stringify(change));
});

test('a story without proof: also the places that were searched, not what was noted of them', () => {
  const at = (searched) => sums({ facts: [...factsFor().slice(0, 2), notProven('ME-3', { searched }), ...factsFor().slice(3)] }).fact;
  const place = 'https://example.org/anatomy';
  assert.equal(at([`${place} · an atlas · opened`]), at([`${place} · another note · did not open (403)`]));
  assert.notEqual(at([`${place} · an atlas · opened`]), at([`${place}-2 · an atlas · opened`]));
  assert.notEqual(at([`${place} · an atlas · opened`]), BEFORE.fact);
});

test('a line: its words, its mark and the English line beside a Dutch one', () => {
  const [english, dutch] = [goodText('en').split('\n')[4], goodText('nl').split('\n')[4]];
  assert.deepEqual(moved(replaced('en', english, english.replace(' [', ' Really. ['))).filter((name) => ['en', 'nl'].includes(name)), ['en', 'nl']);
  assert.deepEqual(moved(replaced('nl', dutch, dutch.replace('[ME-3]', '[ME-3, ME-4]'))).filter((name) => ['en', 'nl'].includes(name)), ['nl']);
  assert.deepEqual(moved(replaced('nl', dutch, dutch.replace('.', ', echt.'))), ['nl', 'look']);
});

test('a position of the scene: also its key and its name', () => {
  const sum = (row) => { const view = readArticle('gold', filesWith({ en: goodText('en').replace(/\nring: [^\n]*/, `\n${row}`) }), GUIDE); return view.sumOf(view.texts.en.lines.find((line) => line.kind === 'position'), 'en'); };
  const row = 'ring: The ring | What it is. [ME-3]';
  assert.equal(sum(row), sum(row));
  for (const other of ['ring: The band | What it is. [ME-3]', 'band: The ring | What it is. [ME-3]', 'ring: The ring | What it was. [ME-3]', 'ring: The ring | What it is. [ME-4]']) assert.notEqual(sum(row), sum(other), other);
});

test('the whole: how the lines stand together, and which picture stands there', () => {
  const text = (list) => goodText('en').replace('## What it does in daily life a', `## What it does in daily life a\n${list}\n`);
  const whole = (en, article = plan()) => sums({ en, article }).whole;
  const list = '- One thing. [ME-1]\n- Another thing. [ME-1] And more. [ME-2]';
  assert.notEqual(whole(text(list)), whole(text(list.replaceAll('- ', '1. '))), 'numbered');
  assert.notEqual(whole(text(list)), whole(text('- One thing. [ME-1] Another thing. [ME-1]\n- And more. [ME-2]')), 'another item');
  assert.notEqual(whole(text(list)), whole(text('One thing. [ME-1] Another thing. [ME-1] And more. [ME-2]')), 'no list');
  assert.notEqual(whole(text('One thing. [ME-1]\n\nAnother thing. [ME-1]')), whole(text('One thing. [ME-1] Another thing. [ME-1]')), 'one paragraph less');
  const table = (second) => whole(text(`\n| Metal | Hardness |\n${second}\n| Gold | 150 [ME-1] |\n`));
  assert.notEqual(table('|---|bar 0-200 gold|'), table('|---|bar 0-180 gold|'), 'another scale');
  assert.notEqual(table('|---|bar 0-200 gold|'), table('|---|---|'), 'words alone');
  assert.equal(table('|---|bar 0-200 gold|'), table('| :-- | bar 0 – 200 gold |'), 'the same, written otherwise');
  const { scene, ...without } = plan();
  const picture = (file) => whole(goodText('en').replace(/::: scene[\s\S]*?:::/, `::: picture\nfile: ${file}\nalt: A drawing. [ME-1]\n:::`), without);
  assert.notEqual(picture('one.webp'), picture('two.webp'));
});

test('the look: the texts, the scene, the pictures and the template', () => {
  assert.deepEqual(moved({}, { 'guide/scenes/gold.js': 'export async function build() { return null; }\n' }), ['scene', 'look']);
  assert.deepEqual(moved({ article: plan({ scene: { control: 'steps' } }) }), ['scene', 'look']);
  assert.deepEqual(moved({}, { 'guide/pictures/gold/laptop.webp': 'another still' }), ['look']);
  assert.deepEqual(moved({}, { 'guide/pictures/gold/phone.webp': 'one more' }), ['look']);
  assert.deepEqual(TEMPLATE, ['guide/guide.css', 'guide/page.js', 'guide/scene.js', 'docs/guide/guide.json', 'tools/guide/pages.mjs', 'tools/guide/drawn.mjs'], 'and what a table draws is a part of the page');
  for (const path of TEMPLATE) assert.deepEqual(moved({}, { [path]: path.endsWith('.json') ? JSON.stringify({ ...GUIDE, more: 1 }) : 'something new' }), ['look'], path);
  assert.deepEqual(moved({ article: plan({ design: 'slim', questions: [...plan().questions, 'And silver?'] }) }), [], 'what no picture shows');
});

test('what a page shows are its lines, its pictures and the names of its sources: nobody has to look again at a day, an address or a quotation', () => {
  const shown = (changes, more) => { const files = filesWith(changes, more); return shownSum(readArticle('gold', files, GUIDE), files); };
  const before = shown();
  for (const change of [{ read: '2027-09-27' }, { link: 'https://example.org/moved' }, { opens: 'https://example.org/copy' }, { words: 'Other words' }, { statement: 'It says something else' }, { holds: 'the Netherlands' }]) assert.equal(shown(withFact(change)), before, JSON.stringify(change));
  assert.equal(shown({}, { 'guide/guide.css': 'a new template' }), before);
  assert.notEqual(shown(withFact({ source: 'Another document · The museum of ME-3' })), before);
  // The page numbers the documents, and two facts of one document have one number.
  assert.notEqual(shown(withFact({ link: 'https://example.org/me-2' })), before);
  for (const language of ['en', 'nl']) assert.notEqual(shown({ [language]: goodText(language).replace('Alma', 'Anna') }), before, language);
  assert.notEqual(shown({ en: goodText('en').replace('[ME-3]', '[ME-3, ME-4]') }), before);
  assert.notEqual(shown({}, { 'guide/pictures/gold/laptop.webp': 'another still' }), before);
  assert.notEqual(shown({}, { 'guide/scenes/gold.js': 'export async function build() { return null; }\n' }), before);
});

test('a still belongs to the scene and its figures: other words beside them make no other still', () => {
  const row = (name) => goodText('en').match(new RegExp(`\\n(${name}: [^\\n]*)`))[1];
  const other = (name, change) => moved(replaced('en', row(name), change(row(name))));
  assert.ok(other('share-14', (text) => text.replace('58.5', '58.4')).includes('scene'));
  assert.ok(other('ring', (text) => text.replace('ring: ', 'band: ')).includes('scene'));
  for (const [name, from, to] of [['alt', '[', 'It shines. ['], ['label-rest', 'Other metals', 'The other metals'], ['ring', 'The ring |', 'The band |']]) assert.ok(!other(name, (text) => { assert.ok(text.includes(from), text); return text.replace(from, to); }).includes('scene'), name);
});

test('a picture in 3D belongs to its module, its figures and how many things stand in it: other words beside it make no other picture', () => {
  /** The checksum of the scene of an article with this picture, after a change in its English text and the same one in Dutch. */
  const scene = (en = (text) => text, nl = en, more = {}) => sums({ en: en(withPicture('en')), nl: nl(withPicture('nl')), ...more }).scene;
  const before = scene();
  assert.notEqual(before, BEFORE.scene, 'a picture comes along');
  const other = (from, to, dutch = [from, to]) => scene((text) => { assert.ok(text.includes(from), from); return text.replace(from, to); }, (text) => { assert.ok(text.includes(dutch[0]), dutch[0]); return text.replace(...dutch); });
  assert.notEqual(other('limit: 37.5', 'limit: 33.3', ['limit: 37,5', 'limit: 33,3']), before);
  assert.notEqual(other('limit: ', 'line: '), before);
  assert.notEqual(other('file: colours.webp', 'file: shades.webp'), before);
  assert.notEqual(other('| Much copper', '| Alike | Much copper', ['| Veel koper', '| Gelijk | Veel koper']), before);
  for (const [from, to, dutch] of [['Rings in a row', 'A row of rings', ['Ringen op een rij', 'Een rij ringen']], ['What copper does', 'What more copper does', ['Wat koper', 'Wat meer koper']], ['Much silver |', 'Paler |', ['Veel zilver |', 'Bleker |']]]) assert.equal(other(from, to, dutch), before, from);
  // Without a scene on the page too. A drawing, and why there is no picture, have nothing to do with it.
  const alone = { article: plan({ scene: undefined }) };
  assert.notEqual(scene(undefined, undefined, alone), scene((text) => text.replace(/limit: .*\n/, ''), undefined, alone));
  assert.equal(sums(replaced('en', 'none: Here it would tell a reader nothing.', 'file: strip.svg\nalt: A strip. [ME-1]')).scene, BEFORE.scene);
});

test('the pictures of a text: what each of them has to show, and all but those of a museum are for the scene builder', () => {
  const more = '::: picture\nfile: ME-9.webp\nalt: An old ring. [ME-1]\ncredit: The museum [ME-9]\n:::\n\n::: picture\nfile: strip.svg\nalt: A strip.\n:::\n\n::: questions';
  const view = readArticle('gold', filesWith({ en: withPicture('en').replace('::: questions', more) }), GUIDE);
  const all = picturesInText(view).map(({ file, isIn3D, isOfMuseum, shows, names, figures, caption }) => [file, isIn3D, isOfMuseum, shows, names, figures, caption]);
  assert.deepEqual(all, [
    ['colours.webp', true, false, 'Rings in a row, from paler to darker.', ['Much silver', 'Much copper'], { limit: 37.5 }, 'What copper does to the colour.'],
    ['ME-9.webp', false, true, 'An old ring.', [], {}, null],
    ['strip.svg', false, false, 'A strip.', [], {}, null],
  ]);
  assert.deepEqual(picturesToMake(view).map(({ file }) => file), ['colours.webp', 'strip.svg']);
});

test('the rings of the app: what a still shows of them, and nothing else of the app', () => {
  // All that the small stage brings along, and three modules of the app that it does not.
  const brought = modulesFrom('guide/scene.js');
  const strange = ['core/describe.js', 'render/stage.js', 'ui/model.js'];
  assert.deepEqual(strange.filter((path) => brought.includes(path)), []);
  const paths = [...brought, ...strange, ...['scene', 'metals', 'finishes', 'details', 'profiles', 'designs', 'rules', 'prices', 'sizes'].map((name) => `library/${name}.json`)];
  const real = Object.fromEntries(paths.map((path) => [path, readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')]));
  const own = ringSum(filesOf(real));
  const isOlder = (path, change) => {
    const text = path.endsWith('.json') ? (() => { const data = JSON.parse(real[path]); change(data); return JSON.stringify(data); })() : `${real[path]}// newer\n`;
    return hasOlderRings(filesOf({ ...real, [path]: text }), { stills: { scene: '1:x', rings: own } });
  };
  // The light and the metals, the shape of a ring, and the stage itself. Of what it brings along these alone change no ring:
  // tools for the others, how a design is kept and changed, and the figure of a size. A new module has to go into one of the
  // two lists: into RINGS (tools/guide/look.mjs) when it changes how a ring looks, and else into this one.
  assert.deepEqual(brought.filter((path) => !isOlder(path)), ['core/design.js', 'core/diff.js', 'core/earclip.js', 'core/fields.js', 'core/library.js', 'core/math.js', 'core/migrate.js', 'core/ops.js', 'core/sizes.js', 'render/quality.js']);
  for (const [path, change] of [
    ['library/scene.json', (scene) => { scene.renderer.exposure += 0.1; }],
    ['library/metals.json', (metals) => { metals[0].colour = '#123456'; }],
    ['library/finishes.json', (finishes) => { finishes[0].roughness = 0.9; }],
    ['library/details.json', (details) => { details.edges[1].inset = 0.2; }],
    ['library/profiles.json', (profiles) => { profiles[0].dome = 0.9; }],
    ['library/sizes.json', (sizes) => { sizes.average[0] = 18; }],
    ['library/designs.json', ({ designs }) => { designs[0].width = 9; }],
    ['library/rules.json', (rules) => { rules.mesh.more = 1; }],
  ]) assert.equal(isOlder(path, change), true, path);
  // What the app does around a ring, and what a metal weighs or costs, no still shows.
  for (const path of strange) assert.equal(isOlder(path), false, path);
  for (const [path, change] of [
    ['library/metals.json', (metals) => { metals[0].density = 1; }],
    ['library/designs.json', ({ designs }) => { designs[0].tags = ['new']; }],
    ['library/sizes.json', (sizes) => { sizes.newer = 1; }],
    ['library/prices.json', (prices) => { prices.date = '2027-01-01'; }],
  ]) assert.equal(isOlder(path, change), false, path);
  assert.equal(hasOlderRings(filesOf(real), null), false, 'before there are stills there is nothing that can be old');
});

test('the pictures stand on the ground of the page, and with another one they are older', () => {
  const css = readFileSync(new URL('../guide/guide.css', import.meta.url), 'utf8');
  const [, page] = css.match(/^body \{[^}]*background: var\((--[\w-]+)\)/m);
  assert.equal(css.match(new RegExp(`^ {2}${page}: (#\\w{6});`, 'm'))[1], GROUND, 'the page has another colour now: give GROUND in tools/guide/look.mjs the same one, and make the pictures of every article anew');
  const files = filesOf({});
  assert.deepEqual([ringSum(files) === ringSum(files, GROUND), ringSum(files) === ringSum(files, '#FFFFFF')], [true, false]);
});

test('the module of a scene: what keeps it off the page', () => {
  const says = (code) => moduleProblems(filesOf({ 'guide/scenes/gold.js': code }), 'gold').join(' ');
  const good = 'export async function build(stage, figures) {\n  return { show(position) { stage.ring().body.visible = position === \'one\'; }, labels: [] };\n}\n';
  assert.equal(says(good), '');
  assert.match(moduleProblems(filesOf({}), 'gold').join(' '), /no scene in guide\/scenes\/gold\.js/);
  assert.equal(says(good + ' '.repeat(30_000 - good.length)), '');
  assert.match(says(good + ' '.repeat(30_001 - good.length)), /31 KB, and at most 30 KB/);
  for (const line of ["import './more.js';", "import('./more.js');", "export * from './more.js';", "export { x } from './more.js';"]) assert.match(says(good + line), /imports nothing/, line);
  // Whatever is of the page or the browser: a scene goes live without a person who read it.
  for (const line of ['document.body.remove();', 'window.name = 1;', 'globalThis.x = 1;', 'fetch(1);', 'new Worker(1);', 'eval(1);', 'setInterval(show, 1);', 'requestAnimationFrame(show);',
    'innerWidth / 2;', 'devicePixelRatio;', 'matchMedia(1);', 'getComputedStyle(1);', 'addEventListener(1, show);', 'new ResizeObserver(show);', 'queueMicrotask(show);', 'new Image();', 'new OffscreenCanvas(1, 1);', 'history.back();', 'screen.width;', 'console.log(1);',
    // Another picture every time.
    'performance.now();', 'Date.now();', 'crypto.randomUUID();']) assert.match(says(good + line), new RegExp(`uses \`${line.match(/(?:new )?(\w+)/)[1]}\``), line);
  for (const [line, name] of [['Math.random();', 'random'], ['new stage.three.TextureLoader();', 'TextureLoader'], ['const { FileLoader } = stage.three;', 'FileLoader'], ['new stage.three.Clock();', 'Clock'], ['ring.position.randomDirection();', 'randomDirection'], ['const side = narrow ? innerWidth : 2;', 'innerWidth']]) assert.match(says(good + line), new RegExp(`uses \`${name}\``), line);
  // The same words as names of its own, in a comment or between quotes do nothing.
  for (const line of ['// the window of a shop, seen in a document', '/* location: the left */', "const name = 'document';", 'const shop = stage.window;', 'const at = { location: 1, history: 2 };', 'ring.shape.document;', 'const { top, left } = room;']) assert.equal(says(good + line), '', line);
});

test('either kind of line end gives the same checksums, because git keeps one and a disk may have the other', () => {
  const other = (text) => text.replaceAll('\n', '\r\n');
  const files = articleFiles();
  const changed = Object.fromEntries(Object.entries({ ...files, ...SCENE }).map(([path, content]) => [path, path.endsWith('.webp') ? content : other(content)]));
  const all = filesWithBytes(changed);
  const view = readArticle('gold', all, GUIDE);
  assert.deepEqual([view.factSum('ME-3'), view.wholeSum('nl'), sceneSum(view, all), lookSum(view, all)], [BEFORE.fact, BEFORE.view.wholeSum('nl'), BEFORE.scene, BEFORE.look]);
});

test('how a checksum is made never changes: every PASS of every article would be gone', () => {
  const sum = (value) => `1:${createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16)}`;
  const three = sum(['fact', 'fact', 'What ME-3 says', 'The words of ME-3 as they stand in the source', 'Document ME-3 · The museum of ME-3', 'https://example.org/me-3', null, 'everywhere', 'first-hand, study', []]);
  assert.equal(BEFORE.fact, three);
  // The scene: how it is steered, its module, and the figures and the names of the positions in both languages.
  const module = createHash('sha256').update(SCENE['guide/scenes/gold.js']).digest('hex').slice(0, 16);
  assert.equal(BEFORE.scene, sum(['scene', { control: 'switch' }, module, [[['share-14', '58.5'], ['ring', null], ['gold', null]], [['share-14', '58,5'], ['ring', null], ['gold', null]]]]));
  const line = (language, text, beside) => sum(['line', language, null, null, text, [false, null, [three]], beside]);
  const english = line('en', 'On the inside of the ring of Cato stands a small stamp that tells how much gold is in it.', null);
  assert.equal(BEFORE.en, english);
  assert.equal(BEFORE.nl, line('nl', 'Aan de binnenkant van de ring van Cato staat een klein stempel dat vertelt hoeveel goud erin zit.', english));
  // The whole: every block with the checksums of its lines, the head first.
  const small = filesOf({ ...articleFiles('gold', { en: 'title: One?\ndescription: Two. [ME-3]\n\n## Three\nFour. [ME-3]\n\n1. Five. [ME-3]\n2. Six. [ME-3]\n\n::: picture\nfile: a.webp\nalt: Seven. [ME-3]\n:::\n\n| A | B |\n|---|---|\n| C | D [ME-3] |\n\n::: picture\nnone: A word has no shape.\n:::\n\n| E | F |\n|---|bar 0-9|\n| G | 8 [ME-3] |\n', nl: null }) });
  const of = (key, kind, text, isMarked = true) => sum(['line', 'en', key, null, text, isMarked ? [false, null, [three]] : null, null]);
  assert.equal(readArticle('gold', small, GUIDE).wholeSum('en'), sum(['whole', 'en', [
    ['head', null, [of('title', 'title', 'One?', false), of('description', 'description', 'Two.')]],
    ['heading', 2, [of(null, 'heading', 'Three', false)]],
    ['paragraph', null, [of(null, 'sentence', 'Four.')]],
    ['list', [true, [1, 1]], [of(null, 'sentence', 'Five.'), of(null, 'sentence', 'Six.')]],
    ['picture', 'a.webp', [of('alt', 'alt', 'Seven.')]],
    ['table', null, [of(null, 'row', 'A | B', false), of(null, 'row', 'C | D')]],
    // What a table draws, and why there is no picture, came later: beside them everything has the checksum that it had.
    ['picture', 'A word has no shape.', []],
    ['table', [null, 'bar 0-9'], [of(null, 'row', 'E | F', false), of(null, 'row', 'G | 8')]],
  ]]));
});
