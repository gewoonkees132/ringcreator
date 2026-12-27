// The checksums under which the Ring guide keeps a PASS (docs/design/ring-guide.md, section 12, "The files of a
// run"): what was read is in them, so that a PASS is gone when that changes, and nothing else is.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readArticle } from '../tools/guide/article.mjs';
import { lookSum, sceneSum, TEMPLATE } from '../tools/guide/look.mjs';
import { articleFiles, fact, factsFor, filesOf, goodText, notProven, plan, GUIDE } from './helpers/guide.js';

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
  const { scene, ...without } = plan();
  const picture = (file) => whole(goodText('en').replace(/::: scene[\s\S]*?:::/, `::: picture\nfile: ${file}\nalt: A drawing. [ME-1]\n:::`), without);
  assert.notEqual(picture('one.webp'), picture('two.webp'));
});

test('the look: the texts, the scene, the pictures and the template', () => {
  assert.deepEqual(moved({}, { 'guide/scenes/gold.js': 'export async function build() { return null; }\n' }), ['scene', 'look']);
  assert.deepEqual(moved({ article: plan({ scene: { control: 'steps' } }) }), ['scene', 'look']);
  assert.deepEqual(moved({}, { 'guide/pictures/gold/laptop.webp': 'another still' }), ['look']);
  assert.deepEqual(moved({}, { 'guide/pictures/gold/phone.webp': 'one more' }), ['look']);
  assert.deepEqual(TEMPLATE.slice(0, 4), ['guide/guide.css', 'guide/page.js', 'guide/scene.js', 'docs/guide/guide.json']);
  for (const path of TEMPLATE) assert.deepEqual(moved({}, { [path]: path.endsWith('.json') ? JSON.stringify({ ...GUIDE, more: 1 }) : 'something new' }), ['look'], path);
  assert.deepEqual(moved({ article: plan({ design: 'slim', questions: [...plan().questions, 'And silver?'] }) }), [], 'what no picture shows');
});

test('a still belongs to the scene and its figures: other words beside them make no other still', () => {
  const row = (name) => goodText('en').match(new RegExp(`\\n(${name}: [^\\n]*)`))[1];
  const other = (name, change) => moved(replaced('en', row(name), change(row(name))));
  assert.ok(other('share-14', (text) => text.replace('58.5', '58.4')).includes('scene'));
  assert.ok(other('ring', (text) => text.replace('ring: ', 'band: ')).includes('scene'));
  for (const [name, from, to] of [['alt', '[', 'It shines. ['], ['label-rest', 'Other metals', 'The other metals'], ['ring', 'The ring |', 'The band |']]) assert.ok(!other(name, (text) => { assert.ok(text.includes(from), text); return text.replace(from, to); }).includes('scene'), name);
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
  const line = (language, text, beside) => sum(['line', language, null, null, text, [false, null, [three]], beside]);
  const english = line('en', 'On the inside of the ring of Cato stands a small stamp that tells how much gold is in it.', null);
  assert.equal(BEFORE.en, english);
  assert.equal(BEFORE.nl, line('nl', 'Aan de binnenkant van de ring van Cato staat een klein stempel dat vertelt hoeveel goud erin zit.', english));
  // The whole: every block with the checksums of its lines, the head first.
  const small = filesOf({ ...articleFiles('gold', { en: 'title: One?\ndescription: Two. [ME-3]\n\n## Three\nFour. [ME-3]\n\n1. Five. [ME-3]\n2. Six. [ME-3]\n\n::: picture\nfile: a.webp\nalt: Seven. [ME-3]\n:::\n', nl: null }) });
  const of = (key, kind, text, isMarked = true) => sum(['line', 'en', key, null, text, isMarked ? [false, null, [three]] : null, null]);
  assert.equal(readArticle('gold', small, GUIDE).wholeSum('en'), sum(['whole', 'en', [
    ['head', null, [of('title', 'title', 'One?', false), of('description', 'description', 'Two.')]],
    ['heading', 2, [of(null, 'heading', 'Three', false)]],
    ['paragraph', null, [of(null, 'sentence', 'Four.')]],
    ['list', [true, [1, 1]], [of(null, 'sentence', 'Five.'), of(null, 'sentence', 'Six.')]],
    ['picture', 'a.webp', [of('alt', 'alt', 'Seven.')]],
  ]]));
});
