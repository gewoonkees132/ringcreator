// The text of an article of the Ring guide (docs/design/ring-guide.md, section 7): how it is read, and
// every reason for which `check` refuses it. The expected values are those of the document.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkArticle, checkPlan } from '../tools/guide/check.mjs';
import { numbersIn } from '../tools/guide/numbers.mjs';
import { figuresApart, figuresOf, readText, sentencesOf, wordsIn } from '../tools/guide/text.mjs';
import { articleFiles, fact, factFile, factsFor, filesOf, goodText, notFound, notProven, plan, sentence, GUIDE, QUESTIONS, TODAY } from './helpers/guide.js';

const DOCUMENT = readFileSync(new URL('../docs/design/ring-guide.md', import.meta.url), 'utf8');
const EXAMPLE = (() => {
  const from = DOCUMENT.indexOf('```markdown\ntitle: 14 or 18 karat gold?') + '```markdown\n'.length;
  return DOCUMENT.slice(from, DOCUMENT.indexOf('\n```', from));
})();

/** What `check` says of an article: `own` is on the branch of the article itself. */
const check = (files, { own = false, main = {}, language, theme } = {}) => checkArticle({
  id: 'gold', files: filesOf(files), main: filesOf(main), guide: GUIDE, today: TODAY, own, theme, ...(language ? { language } : {}),
}).map((problem) => `${problem.file}: ${problem.what}`);

/** Changes one text of the good article, and gives what `check` says. */
const withText = (language, change, options = {}) => check(articleFiles('gold', { ...options.files, [language]: change(goodText(language)) }), options);
const withBoth = (change, options) => check(articleFiles('gold', { ...options?.files, en: change(goodText('en'), 'en'), nl: change(goodText('nl'), 'nl') }), options);
function refuses(reasons, pattern) {
  assert.ok(reasons.some((reason) => pattern.test(reason)), `expected ${pattern}, got: ${reasons.join(' / ') || 'nothing'}`);
}
/** Puts a line behind the first sentence of the first section. */
const add = (line) => (text) => text.replace(/(\n## [^\n]*\n[^\n]*\n)/, `$1${typeof line === 'function' ? line(text) : line}\n`);
const addTo = (language, line) => withText(language, add(line), { language });

// ── How a text is read ──────────────────────────────────────────────────────

test('the example of section 7 is read as the document explains it', () => {
  const { title, description, blocks, lines, problems } = readText(EXAMPLE, 'en');
  assert.deepEqual(problems, []);
  assert.equal(title.text, '14 or 18 karat gold?');
  assert.deepEqual(description.mark.facts, ['ME-2']);
  assert.deepEqual(blocks.map((block) => block.type), ['answer', 'scene', 'heading', 'paragraph', 'picture', 'paragraph', 'table', 'local', 'questions', 'sources']);
  const scene = blocks[1].rows.map(({ kind, key, name, text }) => ({ kind, key, ...(name ? { name } : {}), text }));
  assert.deepEqual(scene, [
    { kind: 'alt', key: 'alt', text: 'What the still picture shows.' },
    { kind: 'note', key: 'note', text: 'The colours are not exact.' },
    { kind: 'figure', key: 'share-14', text: '58.5' },
    { kind: 'position', key: 'ring', name: 'Name of the first position', text: 'The sentence under it.' },
    { kind: 'position', key: 'gold', name: 'Name of the second position', text: 'The sentence under it.' },
    { kind: 'label', key: 'label-rest', text: 'Other metals' },
  ]);
  const [picture, table] = [blocks[4], blocks[6]];
  assert.deepEqual(picture.rows.map(({ kind, text }) => [kind, text]), [
    ['file', 'colours.webp'], ['alt', 'Two rings side by side, the left one greenish and the right one pink.'], ['under', 'Much silver | Much copper'], ['caption', 'What to see in it.'],
  ]);
  assert.deepEqual(table.rows.map(({ cells }) => cells), [['Metal', 'Hardness, in HV'], ['Pure gold', '20 to 30'], ['18 karat gold', 'about 150']]);
  assert.deepEqual(table.draws, [null, { kind: 'bar', low: 0, high: 200, colour: 'gold', text: 'bar 0-200 gold' }]);
  const sums = lines.filter((line) => line.mark?.sum);
  assert.deepEqual(sums.map((line) => [line.text, line.mark.sum, line.mark.facts]), [['A sum of our own.', '75 / 58.5 = 1.28', ['ME-2', 'ME-3']]]);
  assert.ok(lines.find((line) => line.key === 'note').mark.app);
  assert.deepEqual(lines.filter((line) => line.local).map((line) => line.text), ['What holds only for readers of this language.']);
  assert.deepEqual(lines.filter((line) => line.kind === 'source').map((line) => [line.key, line.mark.facts]), [['ME-1', ['ME-1']], ['ME-2', ['ME-2']], ['ME-3', ['ME-3']], ['ME-5', ['ME-5']], ['ME-7', ['ME-7']]]);
});

test('the example of section 7 passes its own check', () => {
  const facts = [1, 2, 3, 5, 7].map((number) => fact(`ME-${number}`));
  const files = articleFiles('gold', { facts, en: EXAMPLE, nl: null });
  assert.deepEqual(check(files, { language: 'en' }), []);
});

test('a picture has names and figures, or the reason why there is none', () => {
  const { blocks: [picture, none], lines, problems } = readText(`title: A?\n\n::: picture\nfile: limits.webp\nalt: Drie ringen.\nunder: Twee |Drie|  Vier [ME-1]\nlimit: 37,5 [ME-2]\ncaption: Wat je ziet.\n:::
\n::: picture\nnone: Een woord heeft geen vorm.\n:::\n`, 'nl');
  assert.deepEqual(problems, []);
  assert.deepEqual(picture.rows.map(({ kind, key, text, mark }) => [kind, key, text, mark?.text ?? null]), [
    ['file', 'file', 'limits.webp', null], ['alt', 'alt', 'Drie ringen.', null], ['under', 'under', 'Twee | Drie | Vier', 'ME-1'], ['figure', 'limit', '37,5', 'ME-2'], ['caption', 'caption', 'Wat je ziet.', null],
  ]);
  assert.equal(none.none, 'Een woord heeft geen vorm.');
  assert.equal(none.file, undefined);
  // The name of a file and the reason are no lines: nobody checks them against a source.
  assert.deepEqual(lines.map(({ kind }) => kind), ['title', 'alt', 'under', 'figure', 'caption']);
});

test('a paragraph falls apart in its sentences, each with its own mark', () => {
  const text = `title: A?\n\n## One\nThe ring of J. Howard is 58.5 % gold, e.g. in c. 1650. [ME-1] Is it "soft?" Try it! It is.
It goes on [here](guide:other). [= (75 - 58.5) / 58.5 = 0.28; ME-1, ME-2]\n\n- An item. [ME-1]\n- Another. It has two. [ME-2]\n\n| Karat | Gold |\n|---|---|\n| 14 | 58.5 [ME-1] |\n`;
  const { lines, problems } = readText(text, 'en');
  assert.deepEqual(problems, []);
  assert.deepEqual(lines.slice(1).map((line) => [line.kind, line.text, line.mark?.text ?? null, line.at]), [
    ['heading', 'One', null, 3],
    ['sentence', 'The ring of J. Howard is 58.5 % gold, e.g. in c. 1650.', 'ME-1', 4],
    ['sentence', 'Is it "soft?"', null, 4],
    ['sentence', 'Try it!', null, 4],
    ['sentence', 'It is.', null, 4],
    ['sentence', 'It goes on [here](guide:other).', '= (75 - 58.5) / 58.5 = 0.28; ME-1, ME-2', 5],
    ['sentence', 'An item.', 'ME-1', 7],
    ['sentence', 'Another.', null, 8],
    ['sentence', 'It has two.', 'ME-2', 8],
    ['row', 'Karat | Gold', null, 10],
    ['row', '14 | 58.5', 'ME-1', 12],
  ]);
});

test('a sentence does not end at an initial or an abbreviation, and it may begin with ’s', () => {
  for (const [language, ...parts] of [
    ['nl', 'Zo gaat dat.', '’s Avonds doe je hem af.'], ['nl', 'Zo gaat dat.', "'s Winters is je vinger dunner."], ['nl', 'Dat weet je nu.', '’t Is een zacht metaal.'],
    ['en', 'Pure gold melts at 1064 °C.', 'An alloy melts sooner.'], ['nl', 'Zuiver goud smelt bij 1064 °C.', 'Een legering smelt eerder.'],
    ['en', 'Men wore them in the U.S.', 'The war changed that.'], ['en', 'The U.S. Mint made it.'],
    ['en', 'The study of J. A. Howard names it.', 'It is about America.'], ['nl', 'Dat schrijft J. de Vries.', 'Het gaat over Nederland.'],
    ['en', 'A ring dated 26 Dec. 1948 lies there.'], ['nl', 'Een ring van 26 dec. 1948 ligt daar.'], ['en', 'It was found on 26 Dec.', 'The ring was gold.'],
    ['nl', 'Dat staat in Stb. 2019, incl. een lijst.'], ['nl', 'Hij komt uit 500 v.Chr.', 'De ring is van goud.'], ['en', 'The study of Smith et al. 2004 says so.'], ['en', 'It is made of *Pt. 950* and shines.'],
    ['nl', 'Kies een lichte legering, evt. 9 karaat.'], ['en', 'Make it max. 2 mm thick.'], ['en', 'That is the max.', 'A ring stays under it.'], ['en', 'Look at No. 5 in the row.'],
    ['nl', 'Dat staat in art. 7 en op p. 12 van de wet.'], ['nl', 'Dit is nr. 5 van de rij.'],
  ]) assert.deepEqual(sentencesOf(parts.join(' '), language).map((each) => each.text), parts);
});

test('what cannot be read is said, with its place', () => {
  const problems = (text) => readText(text, 'en').problems.map(({ at, what }) => `${at}: ${what}`).join('\n');
  assert.match(problems('title: A?\n\n::: answer\nOne.\n'), /3: .*answer.*not closed/);
  assert.match(problems('title: A?\n\n::: box\nOne.\n:::\n'), /3: .*box/);
  assert.match(problems('title: A?\n\nGold is soft [ME-1].\n'), /3: .*behind the full stop/);
  assert.match(problems('title: A?\n\nGold is soft. [ME1]\n'), /3: .*\[ME1\]/);
  assert.match(problems('title: A?\n\nGold is soft. [ME-1] [ME-2]\n'), /3: .*nothing before/);
  assert.match(problems('title: A?\n\n#### Deep\n'), /3: /);
  assert.match(problems('title: A?\n\nGold is **soft**.\n'), /3: /);
  assert.match(problems('title: A?\n\nSee [this](https://example.org).\n'), /3: .*link/);
  assert.match(problems('title: A?\n\n::: scene\nshare-14: a lot\n:::\n'), /4: .*share-14/);
  assert.match(problems('title: A?\n\n::: scene\nring: One | Two. [ME-1] Three. [ME-2]\n:::\n'), /4: /);
  // A heading without its space looks like a heading, and is read as what it is: a line of text.
  assert.match(problems('title: A?\n\n#One\nGold is soft.\n'), /3: .*#One/);
  // A mark in the middle of a sentence would leave its second half without one.
  assert.match(problems('title: A?\n\nGold is soft [ME-1] and it bends.\n'), /3: .*the end of its sentence/);
  assert.equal(problems('title: A?\n\n- Gold [ME-1]\n- Silver [ME-2]\n'), '', 'an item may be words without a full stop');
  // What Markdown knows, and a text of the guide does not have.
  for (const content of ['> Gold is soft.', '+ Gold', '* Gold', '---', '***', 'Gold is _soft_.', 'Gold is __soft__.', 'Gold is `soft`.', '![A ring](app)']) assert.match(problems(`title: A?\n\n${content}\n`), /3: .*no part of a text/, content);
  for (const content of ['Gold\n=====', 'Gold is ==soft==.']) assert.match(problems(`title: A?\n\n${content}\n`), /no part of a text/, content);
  assert.match(problems('title: A?\n\n- One\n  - Nested\n'), /4: .*a list inside a list/);
  assert.match(problems('title: A?\n\n1. One\n   1. Nested\n'), /4: .*a list inside a list/);
  assert.equal(problems('title: A?\n\nThe file en_gold_ring is a name.\n'), '');
});

test('what a block, a heading or a table cannot hold is said, with its place', () => {
  const problems = (...rows) => readText(`title: A?\n\n${rows.join('\n')}\n`, 'en').problems.map(({ at, what }) => `${at}: ${what}`).join('\n');
  const inBlock = (name, ...rows) => problems(`::: ${name}`, ...rows, ':::');
  for (const row of ['ring: The ring |', 'ring: | It is light.', 'ring: The ring | It is light. | It is soft.']) assert.match(inBlock('scene', row), /^4: the position "ring" is a name and a sentence/, row);
  for (const row of ['ring:', ': The ring | It is light.', 'It is light.', 'the ring: Its name | It is light.']) assert.match(inBlock('scene', row), /^4: a line of the block scene is "key: value"/, row);
  assert.match(inBlock('scene', 'alt: A ring.', 'alt: Another ring.'), /^5: "alt" stands twice/);
  assert.match(inBlock('picture', 'file: ring.webp', 'colour: yellow'), /^5: a picture has file, alt, under, caption, credit and figures as in "limit: 37\.5", and no "colour"/);
  assert.equal(inBlock('picture', 'file: ring.webp', 'limit: 37.5'), '');
  assert.match(inBlock('picture', 'file: ring.webp', 'limit: 37.5 parts'), /^5: a picture has .* and no "limit"/);
  assert.match(inBlock('sources', 'gold: What it shows.'), /^4: a source is named by one of its facts/);
  assert.match(inBlock('sources', 'ME-1: What it shows. [ME-1]'), /^4: the line of ME-1 needs no mark/);
  assert.match(problems('Gold is soft.', ':::'), /^4: a block is closed here that was never opened/);
  assert.match(problems('::: answer', '::: local', 'Gold is soft.', ':::'), /^4: the block answer is still open here/);
  assert.match(problems('| Karat | Gold |', '|---|---|', '| 14 |'), /^5: this row has 1 cells, and the first has 2/);
  assert.match(problems('### Does it bend?'), /^3: a section begins with ##/);
  assert.match(inBlock('questions', '## Does it bend?'), /^4: a question in the block questions begins with ###/);
  assert.match(problems('## Gold [ME-1] is soft [ME-2]'), /^3: this is one line, so it has one mark, at its end/);
  assert.match(problems('## Gold is soft [ME1]'), /^3: "\[ME1\]" is no mark/);
  assert.equal(readText('title: A?\n\n| Karat | Gold |\n| 14 | - |\n', 'en').blocks[0].rows.length, 2, 'a row with a dash is a row');
  assert.match(readText('title: A?\ntitle: B?\n', 'en').problems.map(({ at, what }) => `${at}: ${what}`).join(), /^2: the title stands twice/);
});

test('a number in words is one number, and two of them stay two', () => {
  for (const [language, line, ...values] of [
    ['en', 'Two thousand five hundred and twenty-five rings', 2525], ['en', 'one hundred and fifty thousand', 150_000], ['en', 'ten twenty', 10, 20], ['en', 'forty twenty', 40, 20], ['en', 'ten five', 10, 5],
    ['en', 'between twenty and fifty', 20, 50], ['en', 'three or four', 3, 4], ['nl', 'Tweeduizend vijfhonderdvijfentwintig ringen', 2525], ['nl', 'honderdvijftigduizend', 150_000], ['nl', 'tien twintig', 10, 20],
    ['en', 'two and a half', 2.5], ['en', 'one and a half million', 1_500_000], ['en', 'three quarters', 0.75], ['en', 'two dozen', 24], ['en', 'two half rings', 2, 0.5], ['en', 'a half-round ring'],
    ['nl', 'twee en een half', 2.5], ['nl', 'tweeëneenhalf', 2.5], ['nl', 'vierenhalve', 4.5], ['nl', 'anderhalf miljoen', 1_500_000], ['nl', 'driekwart', 0.75], ['nl', 'tweederde', 2, 3], ['nl', 'een half', 0.5],
    ['nl', 'veertienkaraats en achttienkaraats', 14, 18], ['nl', 'tweemaal', 2], ['nl', 'eenvoudig, eenmaal, vierkant, tweeling, drieling, achteraf'], ['nl', 'twintig vijf', 20, 5], ['nl', 'tussen twintig en vijftig', 20, 50], ['nl', 'Drieëntwintig of vierentwintig', 23, 24], ['nl', 'Achter de achtergrond staat niets'],
  ]) assert.deepEqual(numbersIn(line, language).map(({ value }) => value), values, line);
});

test('a sum has the same mark in both languages', () => {
  const sum = (inside, language) => readText(`title: A?\n\nA sum. [${inside}; ME-1]\n`, language).lines.at(-1).mark.sum;
  assert.equal(sum('= 75 / 58,5 = 1,28', 'nl'), '75 / 58.5 = 1.28');
  assert.equal(sum('= 1,200 / 2 = 600', 'en'), '1200 / 2 = 600');
  assert.equal(sum('= 1,200,000 / 2 = 600,000', 'en'), '1200000 / 2 = 600000');
  assert.equal(sum('= 17.2 × 3.142 = 54', 'nl'), '17.2 × 3.142 = 54', 'the Dutch mark may be a copy of the English one');
});

test('figures are compared as numbers: a decimal comma is a point, a decade is a decade', () => {
  assert.deepEqual(figuresOf('58.5 % of 1,200 in 1940', 'en'), ['58.5', '1200', '1940']);
  assert.deepEqual(figuresOf('58,5% van 1.200 in 1940', 'nl'), ['58.5', '1200', '1940']);
  assert.deepEqual([figuresOf('the late 1940s', 'en'), figuresOf('eind jaren veertig', 'nl'), figuresOf("de jaren '40", 'nl')], [['1940s'], ['40s'], ['40s']]);
  assert.notDeepEqual(figuresOf('58.5', 'en'), figuresOf('58,6', 'nl'));
  assert.equal(wordsIn('An 18-karat ring [in the app](app), *milgrain* – 58.5 %.'), 8);
});

test('both languages may write a number in their own way, and never another number', () => {
  for (const [en, nl] of [
    ['In the 16th century', 'In de zestiende eeuw'], ['In the 16th century', 'In de 16e eeuw'], ['The 1500s', 'De zestiende eeuw'],
    ['The 1940s and 1950s', 'De jaren veertig en vijftig'], ['The 1940s and ’50s', 'De jaren ’40 en ’50'], ['The forties', 'De jaren veertig'], ['The 1950s', 'De vijftiger jaren'],
    ['It takes 10 minutes', 'Het duurt tien minuten'], ['Two rings of 2,000 years old', '2 ringen van tweeduizend jaar oud'], ['A 21-day wait', 'Eenentwintig dagen wachten'],
    ['Some 150 rings', 'Zo’n honderdvijftig ringen'], ['One hundred and fifty rings', '150 ringen'], ['1 in 3', 'Een op de drie'], ['In 1940, and in 1940 again', 'In 1940'],
    ['Both rings', 'Twee ringen'], ['Twenty-two karat', '22 karaat'], ['1.5 million', '1,5 miljoen'],
    ['A 14-karat ring', 'Een veertienkaraats ring'], ['A 14-karat ring', 'Een 14-karaats ring'], ['A fourteen-karat ring', 'Een 14-karaats ring'], ['1.5 mm thick', 'Anderhalve millimeter dik'], ['1.5 grams', 'Anderhalf gram'],
    ['2.5 times as heavy', 'Tweeënhalf keer zo zwaar'], ['Two and a half times', '2,5 keer'], ['2 million couples', 'Twee miljoen paren'], ['2 million couples', '2.000.000 paren'], ['A dozen rings', '12 ringen'],
    ['Three quarters of it is gold', '75% ervan is goud'], ['Half of it', '50% ervan'], ['Twice as heavy', '2 keer zo zwaar'], ['Size 17½', 'Maat 17,5'], ['Size 17 ½', 'Maat 17½'], ['A 3-part ring', 'Een driedelige ring'],
  ]) assert.deepEqual(figuresApart(en, nl), { en: [], nl: [] }, `${en} / ${nl}`);
  for (const [en, nl, left] of [
    ['The 1840s', 'De jaren 1940', { en: ['1840s'], nl: ['1940s'] }], ['The 1940s', 'De jaren vijftig', { en: ['1940s'], nl: ['50s'] }],
    ['In the 16th century', 'In de vijftiende eeuw', { en: ['16'], nl: [] }], ['58.5 % gold', 'veel goud', { en: ['58.5'], nl: [] }], ['Much gold', '58,5% goud', { en: [], nl: ['58.5'] }],
    ['From 14 to 18', 'Van 14 tot 22', { en: ['18'], nl: ['22'] }], ['Size 17½', 'Maat 17¼', { en: ['17.5'], nl: ['17.25'] }], ['2 million', '2 miljard', { en: ['2000000'], nl: ['2000000000'] }],
    ['A 14-karat ring', 'Een achttienkaraats ring', { en: ['14'], nl: [] }], ['A 1 in 3 chance', 'Zo eenvoudig is dat', { en: ['1', '3'], nl: [] }],
    // Of figures with a word behind them, the word is no number by itself.
    ['2 million', '1.000.000', { en: ['2000000'], nl: ['1000000'] }], ['Three quarters of it', '25% ervan', { en: [], nl: ['25'] }],
  ]) assert.deepEqual(figuresApart(en, nl), left, `${en} / ${nl}`);
});

// ── A good article ──────────────────────────────────────────────────────────

test('a good article passes, also on its own branch', () => {
  const words = ['en', 'nl'].map((language) => readText(goodText(language), language).lines.filter((line) => !['title', 'description', 'alt', 'source', 'row'].includes(line.kind)).reduce((sum, line) => sum + wordsIn(`${line.name ?? ''} ${line.text}`), 0));
  assert.ok(words.every((count) => count >= 700 && count <= 1200), `${words}`);
  assert.deepEqual(check(articleFiles()), []);
  assert.deepEqual(check(articleFiles(), { own: true }), []);
});

// ── "`check` refuses", one test for each line of that list ──────────────────

test('refused: a mark without a fact, a fact without its day of reading, marks from two fact files', () => {
  refuses(addTo('en', 'Gold is soft. [ME-99]'), /ME-99.*no such fact/);
  refuses(check(articleFiles('gold', { facts: factsFor('gold', { 'ME-2': { read: null } }) })), /ME-2.*not been read/);
  const two = { ...articleFiles('gold', { en: add('Gold is soft. [HI-1]')(goodText('en')) }), 'docs/research/guide/history.md': factFile([fact('HI-1')], 'History') };
  refuses(check(two), /two fact files/);
});

test('refused: marks from a fact file that is not that of this run', () => {
  // The theme of a run is that of its plan: a text with nothing but facts of another theme does not turn it (section 18).
  const history = factsFor().map((text) => text.replaceAll('ME-', 'HI-').replaceAll('/me-', '/hi-'));
  const files = { ...articleFiles('gold', { en: goodText('en').replaceAll('ME-', 'HI-'), nl: goodText('nl').replaceAll('ME-', 'HI-') }), 'docs/research/guide/history.md': factFile(history, 'History') };
  assert.deepEqual(check(files), [], 'an article may have changed its theme since');
  refuses(check(files, { theme: 'metals' }), /marks are of HI-.*metals\.md/);
  refuses(addTo('en', 'Gold is soft. [XX-1]'), /no theme.*XX-/);
});

test('refused: a mark on a fact that was dropped, or on a question without an answer', () => {
  refuses(check(articleFiles('gold', { facts: factsFor('gold', { 'ME-2': { extra: ['Dropped: 2026-12-28, gone'] } }) })), /ME-2.*dropped/);
  const facts = [...factsFor(), notFound('ME-7')];
  refuses(check(articleFiles('gold', { facts, en: add('Nobody knows. [ME-7]')(goodText('en')) })), /ME-7.*Not found/);
});

test('refused: a figure, a number word, a year or a word such as "most" in a line without a mark', () => {
  for (const [language, line] of [
    ['en', 'It is 58 parts gold.'], ['en', 'There are two kinds.'], ['en', 'It began in 1940.'], ['en', 'Most people like it.'], ['en', 'It came first.'],
    ['en', 'It is always soft.'], ['en', 'It never bends.'], ['en', 'It is the oldest ring.'], ['en', 'Half of it is copper.'],
    ['nl', 'Er zijn twee soorten.'], ['nl', 'De meeste mensen vinden het mooi.'], ['nl', 'Het was de eerste ring.'], ['nl', 'Hij is altijd zacht.'],
    ['nl', 'Hij buigt nooit.'], ['nl', 'Dat zijn er vijfentwintig.'], ['nl', 'Een veertienkaraats ring is harder.'], ['nl', 'Hij weegt anderhalf gram.'], ['nl', 'Hij is tweeënhalf keer zo zwaar.'],
    ['en', 'It is ¾ gold.'], ['en', 'The two rings weigh three grams.'], ['en', 'At first rings were of iron.'],
    ['en', 'It is the third ring.'], ['en', 'It began in the forties.'], ['en', 'It is the heaviest metal.'], ['en', 'It takes twenty-one days.'], ['en', 'Some one hundred rings lie there.'],
    ['nl', 'Het is de vierde ring.'], ['nl', 'Het is het zwaarste metaal.'], ['nl', 'Er liggen er honderdvijftig.'], ['nl', 'Het is driekwart goud.'], ['nl', 'Tweederde is goud.'],
    ['nl', 'Het weegt anderhalve gram.'], ['nl', 'Er zijn tientallen soorten.'], ['nl', 'Dat was in de jaren veertig.'], ['nl', 'Een zestiende-eeuwse ring ligt daar.'],
    // A question behind it does not make a question of a claim.
    ['en', '::: picture\nfile: ring.webp\nalt: A ring.\ncaption: Most people like it. Do you?\n:::'],
  ]) refuses(addTo(language, line), /without a mark/);
  for (const [language, line] of [
    ['en', 'Is it 58 parts gold?'], ['en', 'Do most people like it?'], ['en', 'Look at both of your hands.'], ['en', 'Which one is yours, then?'],
    ['nl', 'Zijn er twee soorten?'], ['nl', 'Bekijk een ring van dichtbij.'], ['en', 'In the app the widest ring is 10 mm. [app]'],
    ['en', 'Is it “58 parts gold?”'], ['en', 'Give it a second look.'], ['en', 'A half-round ring feels soft.'], ['en', 'Wear it every day.'],
    ['nl', 'Een tweede ring past erbij.'], ['nl', 'Een halfronde ring voelt zacht.'], ['nl', 'Draag hem elke dag.'], ['nl', 'We vieren het samen.'],
    // Words that are far more often something else than a number, or a two that the reader knows.
    ['nl', 'Vier jullie dag met een ring die past.'], ['nl', 'Een eenvoudige ring past daarbij.'], ['nl', 'Dat gaat nu eenmaal zo.'], ['nl', 'Een vierkante steen past daarbij.'],
  ]) assert.deepEqual(addTo(language, line), [], line);
});

test('both languages refuse the same words without a mark, because their marks are the same', () => {
  for (const [en, nl] of [
    ['Each ring is made by hand.', 'Elke ring wordt met de hand gemaakt.'], ['Platinum is the hardest.', 'Platina is het hardst.'], ['It is the hardest metal.', 'Het is het hardste metaal.'],
    ['That is the safest choice.', 'Dat is de veiligste keuze.'], ['Everything shines there.', 'Alles glanst daar.'], ['It typically bends.', 'Doorgaans buigt hij.'], ['Most of them bend.', 'De meesten buigen.'],
    ['It is the most beautiful ring.', 'Het is de mooiste ring.'], ['Nobody wears it.', 'Niemand draagt hem.'], ['It is the only one.', 'Het is de enige.'], ['It takes three days.', 'Het duurt drie dagen.'],
  ]) { refuses(addTo('en', en), /without a mark/); refuses(addTo('nl', nl), /without a mark/); }
  for (const [en, nl] of [
    ['That is one of the choices you make.', 'Dat is één van de keuzes die jullie maken.'], ['You choose the two rings together.', 'Jullie kiezen de twee ringen samen.'], ['Your two rings need not match.', 'Jullie twee ringen hoeven niet gelijk te zijn.'],
    ['First, wash your hands.', 'Was eerst je handen.'], ['You look at each other.', 'Jullie kijken elkaar aan.'], ['Wear it every day.', 'Draag hem elke dag.'],
  ]) { assert.deepEqual(addTo('en', en), [], en); assert.deepEqual(addTo('nl', nl), [], nl); }
});

test('a sentence that a full stop cut in two is said to be so', () => {
  refuses(addTo('en', 'A ring of 14 kar. Gold lies there. [ME-1]'), /"14" stands in a line without a mark.*write the word out/);
  assert.ok(!addTo('en', 'A ring of 14 karat. It lies there. [ME-1]').some((reason) => /write the word out/.test(reason)));
});

test('refused: a figure in the scene without a mark, also when it is the value of a slider', () => {
  const scene = (...rows) => (text) => text.replace(/::: scene\n[\s\S]*?\n:::/, `::: scene\nalt: A ring.\n${rows.join('\n')}\n:::`);
  const article = plan({ scene: { control: 'slider', min: 2, max: 10, step: 0.5, start: 4 } });
  const say = (...rows) => check(articleFiles('gold', { article, en: scene(...rows)(goodText('en')) }), { language: 'en' });
  refuses(say('4.5: The narrow one | It is light.'), /"4\.5" stands in a line without a mark/);
  for (const value of ['2', '4.5', '10']) assert.deepEqual(say(`${value}: The narrow one | It is light. [ME-1]`), []);
  refuses(say('4.5: The narrow one | It is light. [ME-1]', 'share: 58.5'), /"58\.5" stands in a line without a mark/);
  refuses(say('12: The wide one | It is heavy. [ME-1]'), /from 2 to 10/);
  refuses(say('wide: The wide one | It is heavy. [ME-1]'), /from 2 to 10/);
  refuses(say('4.2: The narrow one | It is light. [ME-1]'), /"4\.2" lies between two steps/);
  refuses(say('note: The colours are not exact. [app]'), /slider has no position/);
});

test('refused: a sentence on one second-hand fact alone that does not say whose it is', () => {
  const facts = [...factsFor(), fact('ME-7', { strength: 'second-hand, a newspaper' }), fact('ME-8', { strength: 'second-hand, an expert' }),
    fact('ME-9', { strength: 'second-hand, an expert', link: 'https://example.org/me-7#further-on' })];
  const say = (language, line, ...numbers) => check(articleFiles('gold', { facts, [language]: add(line)(goodText(language)).replace('\nME-1: ', `\n${numbers.map((number) => `${number}: What it shows.\n`).join('')}ME-1: `) }), { language });
  refuses(say('en', 'Gold is soft. [ME-7]', 'ME-7'), /ME-7.*according to/);
  assert.deepEqual(say('en', 'According to the museum gold is soft. [ME-7]', 'ME-7'), []);
  refuses(say('nl', 'Goud is zacht. [ME-7]', 'ME-7'), /ME-7.*volgens/);
  assert.deepEqual(say('nl', 'Goud is volgens het museum zacht. [ME-7]', 'ME-7'), []);
  // Every line says it, whatever its kind, and a story beside the fact does not back it.
  for (const line of ['## Gold is soft [ME-7]', '| Metal | Soft |\n|---|---|\n| Gold | yes [ME-7] |', '::: picture\nfile: ring.webp\nalt: A ring.\ncaption: Gold is soft. [ME-7]\n:::']) refuses(say('en', line, 'ME-7'), /ME-7.*according to/);
  const scene = (row) => check(articleFiles('gold', { facts, en: goodText('en').replace(/\nlabel-rest: [^\n]*/, `\n${row}`).replace('\nME-1: ', '\nME-7: What it shows.\nME-1: ') }), { language: 'en' });
  // A label has no room for it, and a figure has no words: a sentence beside them says whose it is, and rests on the same source.
  refuses(scene('label-rest: Other metals [ME-7]'), /ME-7 is second-hand.*A label has no room to say whose it is, and no sentence of the scene on the same source says it/);
  assert.deepEqual(scene('label-rest: Other metals\nnote: The mixture is one of a newspaper, according to its own count. [ME-7]'), []);
  assert.deepEqual(scene('label-rest: Other metals [ME-7]\nnote: The mixture is one of a newspaper, according to its own count. [ME-7]'), []);
  assert.deepEqual(scene('label-rest: The rest, according to a newspaper [ME-7]'), [], 'one that has the room says it itself');
  refuses(scene('share-18: 75 [ME-7]'), /ME-7 is second-hand.*no sentence of the scene on the same source says it/);
  refuses(scene('share-18: 75 [ME-7]\nnote: The share is a common one. [ME-1, ME-7]'), /A figure cannot say whose it is, and no sentence of the scene on the same source says it/);
  assert.deepEqual(scene('share-18: 75 [ME-7]\nnote: The share is that of the museum of ME-7. [ME-1, ME-7]'), []);
  assert.deepEqual(scene('share-18: 75 [ME-7]\nnote: The share is that of a newspaper, according to its own count. [ME-7]'), []);
  refuses(scene('share-18: 75 [ME-7]\nnote: The share is that of a newspaper. [ME-7]'), /ME-7.*according to/);
  const withStory = check(articleFiles('gold', { facts: [...facts, notProven('ME-10')], en: add('Gold is soft, and no proof was found. [ME-7, ME-10]')(goodText('en')).replace('\nME-1: ', '\nME-7: What it shows.\nME-10: What it shows.\nME-1: ') }), { language: 'en' });
  refuses(withStory, /ME-7.*according to/);
  // A second source backs it, and so does a first-hand one; the same document twice does not, and a shop does not either (D164).
  refuses(check(articleFiles('gold', { facts: [...facts, fact('ME-10', { strength: 'seller', source: 'Wedding rings · Goud & Zoon' })], en: add('Gold is soft, as Goud & Zoon says. [ME-7, ME-10]')(goodText('en')).replace('\nME-1: ', '\nME-7: What it shows.\nME-10: What it shows.\nME-1: ') }), { language: 'en' }), /ME-7.*according to/);
  assert.deepEqual(say('en', 'Gold is soft. [ME-7, ME-8]', 'ME-7', 'ME-8'), []);
  assert.deepEqual(say('en', 'Gold is soft. [ME-7, ME-1]', 'ME-7'), []);
  refuses(say('en', 'Gold is soft. [ME-7, ME-9]', 'ME-7'), /ME-7.*according to/);
});

test('a table names the source of its rows once: in its head, or in the sentence right before it', () => {
  const facts = [...factsFor(), fact('ME-7', { strength: 'second-hand, an institution', source: 'About gold · World Gold Council' }), fact('ME-8', { strength: 'seller', source: 'Wedding rings · Goud & Zoon' })];
  const say = (lines, { language = 'en', own = false } = {}) => {
    const shown = ['ME-7', 'ME-8'].filter((number) => lines.includes(number)).map((number) => `${number}: What it shows.\n`).join('');
    return check(articleFiles('gold', { facts, [language]: add(lines)(goodText(language)).replace('\nME-1: ', `\n${shown}ME-1: `) }), { language, own });
  };
  const COUNTRIES = ['France', 'Austria', 'Portugal', 'Denmark', 'Greece', 'Ireland'];
  const table = ({ head = 'Gold from', number = 'ME-7' } = {}) => [`| Country | ${head} |`, '|---|---|', ...COUNTRIES.map((country) => `| ${country} | 9 karat [${number}] |`)].join('\n');
  refuses(say(table()), /ME-7 is second-hand.*A table can say it once/);
  assert.deepEqual(say(`These limits come from the World Gold Council. [ME-7]\n\n${table()}`), []);
  assert.deepEqual(say(table({ head: 'Gold from, according to the World Gold Council [ME-7]' })), []);
  assert.deepEqual(say(`Deze grenzen komen van de World Gold Council. [ME-7]\n\n${table()}`, { language: 'nl' }), []);
  // On its own branch six rows are no six lines that say whose their claim is: the sentence is one. What belongs with the table in 3D may stand between the two.
  const none = '::: picture\nnone: A limit in a law has no shape.\n:::';
  assert.deepEqual(say(`These limits come from the World Gold Council. [ME-7]\n\n${none}\n\n${table()}`, { own: true }), []);
  // It has to be the name of this source, and to stand right before the table.
  refuses(say(`According to somebody else these are the limits. [ME-1]\n\n${table()}`), /ME-7 is second-hand/);
  refuses(say(`These limits come from the World Gold Council. [ME-7]\n\nGold is soft. [ME-1]\n\n${table()}`), /ME-7 is second-hand/);
  refuses(say(`These limits come from the World Gold Council. [ME-7]\n\n- France has 9 karat. [ME-7]`), /ME-7 is second-hand/);
  // The same for what a seller makes, and a row on both needs both names.
  refuses(say(table({ number: 'ME-8' })), /ME-8 is of a seller/);
  assert.deepEqual(say(`This is what Goud & Zoon makes. [ME-8]\n\n${table({ number: 'ME-8' })}`), []);
  const both = table({ number: 'ME-7, ME-8' });
  refuses(say(`This is what Goud & Zoon makes. [ME-8]\n\n${both}`), /ME-7 is second-hand/);
  refuses(say(`These limits come from the World Gold Council. [ME-7]\n\n${both}`), /ME-8 is of a seller/);
  assert.deepEqual(say(`These limits come from the World Gold Council, and Goud & Zoon keeps to them. [ME-7, ME-8]\n\n${both}`), []);
  // In a part for readers of one language, with the sentence in it or right before it, and among the questions.
  const local = (before, inside) => `${before}\n\n::: local\n${inside}${table()}\n:::`;
  const named = 'These limits come from the World Gold Council. [ME-7]';
  assert.deepEqual(say(local('Gold is soft. [ME-1]', `${named}\n\n`)), []);
  assert.deepEqual(say(local(named, '')), []);
  refuses(say(local('Gold is soft. [ME-1]', '')), /ME-7 is second-hand/);
  const asked = (inside) => check(articleFiles('gold', { facts, en: goodText('en').replace(/(::: questions\n### [^\n]*\n)/, `$1${inside}${table()}\n\n`).replace('\nME-1: ', '\nME-7: What it shows.\nME-1: ') }), { language: 'en' });
  assert.deepEqual(asked(`${named}\n\n`), []);
  refuses(asked(''), /ME-7 is second-hand/);
});

test('refused: a figure of a scene or a picture with a sign for thousands, or with the decimal sign of the other language', () => {
  // It goes to the module as a number, and there 1,064 would be 1.064.
  const says = (language, block, figure) => readText(`title: A?\n\n${block.replace('…', figure)}\n`, language).problems.map(({ at, what }) => `${at}: ${what}`).join('\n');
  for (const block of ['::: scene\nalt: X.\nring: A | B.\ngold: C | D.\nlimit: …\n:::', '::: picture\nfile: limits.webp\nalt: X.\nlimit: …\n:::']) {
    for (const [language, figure] of [['en', '1064'], ['en', '37.5'], ['en', '0'], ['nl', '1064'], ['nl', '37,5']]) assert.equal(says(language, block, figure), '', figure);
    for (const figure of ['1,064', '37,5', '1,064.5']) assert.match(says('en', block, figure), /^\d: a figure has a point before its decimals and no sign for thousands, as in 1064 or 37\.5, and not ".*"$/, figure);
    for (const figure of ['1.064', '37.5', '1.064,5']) assert.match(says('nl', block, figure), /^\d: a figure has a comma before its decimals and no sign for thousands, as in 1064 or 37,5, and not ".*"$/, figure);
  }
});

test('refused: a table with nothing under its head', () => {
  refuses(addTo('en', '| Metal | Soft |\n|---|---|'), /^docs\/guide\/gold\/en\.md: the table has a head, and no row under it$/);
  refuses(addTo('en', '| Metal | Soft |'), /the table has a head, and no row under it/);
  assert.deepEqual(addTo('en', '| Metal | Soft |\n|---|---|\n| Gold | yes [ME-1] |'), []);
});

test('refused: an answer with something else than sentences', () => {
  const answer = (inside) => withText('en', (text) => text.replace(/::: answer\n[\s\S]*?\n:::/, `::: answer\n${inside}\n:::`), { language: 'en' });
  const [one, two] = [60, 61].map((number) => `${sentence('en', number)} [ME-1]`);
  assert.deepEqual(answer(`${one}\n\n${two}`), []);
  refuses(answer(`- ${one}\n- ${two}`), /the answer has sentences alone, and here is a list/);
  refuses(answer(`| Metal | Soft |\n|---|---|\n| Gold | yes [ME-1] |`), /the answer has sentences alone, and here is a table/);
  refuses(answer(`## In short\n${one}`), /the answer has sentences alone, and here is a heading/);
});

test('refused: a table with an empty cell, but for the first of its head', () => {
  assert.deepEqual(addTo('en', '| | Gold from |\n|---|---|\n| France | 9 karat [ME-1] |'), []);
  refuses(addTo('en', '| Country | Gold from | Good to know |\n|---|---|---|\n| France | 9 karat | [ME-1] |'), /empty cell.*France/);
  refuses(addTo('en', '| Country | |\n|---|---|\n| France | 9 karat [ME-1] |'), /empty cell.*Country/);
  refuses(addTo('nl', '| Land | Goud vanaf |\n|---|---|\n| | 9 karaat [ME-1] |'), /empty cell/);
});

test('refused: a table that cannot draw what its second line asks', () => {
  // Which these are stands in guide-drawn.test.js, one by one. Here: each table of a text is held against them, wherever it stands.
  const hardness = (second, row) => `| Metal | Hardness |\n|---|${second}|\n| Gold | ${row} [ME-1] |`;
  assert.deepEqual(addTo('en', hardness('bar 0-200 gold', '130 to 180')), []);
  assert.deepEqual(addTo('nl', hardness('bar 0-200 gold', '130 tot 180')), []);
  refuses(addTo('en', hardness('bar 0-200 gold', '130 or 180')), /"130 or 180" has two figures and is no range.*in the row "Gold \| 130 or 180"/);
  refuses(addTo('en', hardness('bar 0-900 gold', '130 to 180')), /nothing under "Hardness" comes into the upper half/);
  refuses(addTo('en', hardness('line 0-200', '130 to 180')), /"line 0-200" does not say how a column is shown/);
  const asked = (table) => withText('en', (text) => text.replace(/(::: questions\n### [^\n]*\n)/, `$1${table}\n\n`), { language: 'en' });
  assert.deepEqual(asked(hardness('bar 0-200 gold', '130 to 180')), []);
  refuses(asked(hardness('bar 0-200 gold', '130 to 280')), /"130 to 280" lies outside the scale of 0 to 200/);
  refuses(withText('nl', (text) => text.replace('\n::: questions', `\n::: local\n${hardness('bar 0-200 gold', 'honderddertig')}\n:::\n\n::: questions`), { language: 'nl' }), /"honderddertig" is a number in words/);
});

test('refused: a picture with the name of a still, a reason that does not stand alone, names or figures with a picture that is not in 3D', () => {
  const picture = (...rows) => addTo('en', `\n::: picture\n${rows.join('\n')}\n:::\n`);
  const whole = ['file: colours.webp', 'alt: Rings side by side.'];
  assert.deepEqual(picture(...whole, 'under: Much silver | Much copper', 'limit: 37.5 [ME-1]', 'caption: The rings lie side by side.'), []);
  for (const name of ['laptop.webp', 'phone.webp']) refuses(picture(`file: ${name}`, whole[1]), new RegExp(`${name} is a still of the scene`));
  assert.deepEqual(picture('none: The table explains words, and a word has no shape.'), []);
  refuses(picture('none: A word has no shape.', ...whole), /"none" stands alone/);
  refuses(picture('none: A word has no shape.', whole[1]), /"none" stands alone/);
  // A picture in 3D is a .webp that did not come from a museum: a drawing gets no figures, and names would not stand under its things.
  refuses(picture('file: strip.svg', whole[1], 'under: Much silver | Much copper'), /names under a picture are for one in 3D/);
  refuses(picture('file: strip.svg', whole[1], 'limit: 37.5 [ME-1]'), /figures are for a picture in 3D/);
  refuses(picture(...whole, 'under: Silver'), /under a picture stand 2 to 5 names, and here 1/);
  refuses(picture(...whole, 'under: a | b | c | d | e | f'), /under a picture stand 2 to 5 names, and here 6/);
  assert.deepEqual(picture(...whole, 'under: a | b | c | d | e'), []);
  refuses(picture(...whole, 'under: Much silver | | Much copper'), /an empty name/);
  // On the page their sources stand behind the caption, because a name has no room for a number.
  refuses(picture(...whole, 'under: Much silver | Much copper [ME-1]'), /the sources of these names stand behind the caption on the page, and this picture has none/);
  refuses(picture(...whole, 'limit: 37.5 [ME-1]'), /the sources of this figure stand behind the caption on the page, and this picture has none/);
  assert.deepEqual(picture(...whole, 'under: Much silver | Much copper [ME-1]', 'caption: Rings.'), []);
  assert.deepEqual(picture(...whole, 'under: Much silver | Much copper'), [], 'names that claim nothing need neither');
  assert.deepEqual(picture(...whole, 'under: Classic | Slim [app]'), [], 'what is of our own app has no source');
  refuses(addTo('en', `\n::: picture\n${whole.join('\n')}\n:::\n\n::: picture\n${whole.join('\n')}\n:::\n`), /colours\.webp stands there twice/);
});

test('names and figures of a picture say whose they are with its caption', () => {
  const facts = [...factsFor(), fact('ME-7', { strength: 'second-hand, a newspaper' })];
  const say = (...rows) => check(articleFiles('gold', { facts, en: add(`\n::: picture\nfile: limits.webp\nalt: Rings side by side.\n${rows.join('\n')}\n:::\n`)(goodText('en')).replace('\nME-1: ', '\nME-7: What it shows.\nME-1: ') }), { language: 'en' });
  const caption = 'caption: The limits are those of a newspaper, according to its own count. [ME-7]';
  for (const row of ['limit: 37.5 [ME-7]', 'under: From 9 karat | From 14 karat [ME-7]']) {
    refuses(say(row), /ME-7 is second-hand.*its caption does not say it on the same source/);
    // A caption that rests on it beside another source needs no name for itself, and then it has not said whose the figure is.
    refuses(say(row, 'caption: The limits side by side. [ME-1, ME-7]'), /ME-7 is second-hand.*its caption does not say it on the same source/);
    refuses(say(row, 'caption: The limits, according to the law. [ME-1]'), /ME-7 is second-hand.*its caption does not say it on the same source/);
    assert.deepEqual(say(row, caption), [], row);
    assert.deepEqual(say(row, 'caption: The limits, as the museum of ME-7 has them. [ME-1, ME-7]'), [], row);
  }
  // Without a mark they are claims like any other.
  refuses(say('limit: 37.5'), /"37\.5" stands in a line without a mark/);
  refuses(say('under: From 9 karat | From 14 karat'), /"9" stands in a line without a mark/);
});

test('refused: a sentence on a seller that does not name the seller', () => {
  const say = (line, { source = 'Wedding rings · Goud & Zoon', language = 'en' } = {}) => {
    const facts = [...factsFor(), fact('ME-7', { strength: 'seller', source })];
    return check(articleFiles('gold', { facts, [language]: add(line)(goodText(language)).replace('\nME-1: ', '\nME-7: What it shows.\nME-1: ') }), { language });
  };
  refuses(say('A shop sells rings of platinum. [ME-7]'), /ME-7.*Goud & Zoon/);
  assert.deepEqual(say('Goud & Zoon sells rings of platinum. [ME-7]'), []);
  refuses(say('Een winkel verkoopt ringen van platina. [ME-7]', { language: 'nl' }), /ME-7.*Goud & Zoon/);
  assert.deepEqual(say('Bij Goud & Zoon koop je ringen van platina. [ME-7]', { language: 'nl' }), []);
  refuses(say('## Rings of platinum [ME-7]'), /ME-7.*Goud & Zoon/);
  // An address is not written out in a text, so the name without its ending is enough; and a part of another word is no name.
  assert.deepEqual(say('Blue Nile sells rings of platinum. [ME-7]', { source: 'Wedding rings · BlueNile.com' }), []);
  assert.deepEqual(say('Goud & Zoon sells rings of platinum. [ME-7]', { source: 'Wedding rings · Goud & Zoon B.V.' }), []);
  refuses(say('Find a place for rings of platinum. [ME-7]', { source: 'Wedding rings · Ace' }), /ME-7.*Ace/);
  assert.deepEqual(say('Bij Goud en Zoon koop je ringen van platina. [ME-7]', { language: 'nl' }), []);
  assert.deepEqual(say('Van der Veen sells rings of platinum. [ME-7]', { source: 'Wedding rings · Van der Veen Juweliers' }), []);
  refuses(say('A jeweller sells rings of platinum. [ME-7]', { source: 'Wedding rings · Juwelier De Jong' }), /ME-7.*De Jong/);
});

test('a story that is not proven is told with the words that no proof was found', () => {
  const facts = [...factsFor(), notProven('ME-7')];
  const say = (language, line) => check(articleFiles('gold', { facts, [language]: add(line)(goodText(language)).replace('\nME-1: ', '\nME-7: What it shows.\nME-1: ') }), { language });
  refuses(say('en', 'A vein runs from the ring finger to the heart. [ME-7]'), /ME-7.*no proof/);
  assert.deepEqual(say('en', 'People tell of a vein to the heart. [ME-7] No proof of it was found. [ME-7]'), []);
  refuses(say('nl', 'Een ader loopt van de ringvinger naar het hart. [ME-7]'), /ME-7.*geen bewijs/);
  assert.deepEqual(say('nl', 'Men vertelt over een ader naar het hart, maar daar is geen bewijs voor gevonden. [ME-7]'), []);
  for (const [language, line] of [['en', 'It has never been proven.'], ['en', 'Nobody has found evidence of it.'], ['en', 'No written proof of it is known.'], ['en', 'It is a story without proof.'], ['en', 'We looked for proof and found none.'],
    ['nl', 'Bewijs daarvoor vonden we niet.'], ['nl', 'Zo gaat het verhaal, maar bewezen is het niet.'], ['nl', 'Het is nooit bewezen.'], ['nl', 'Bewijs daarvoor ontbreekt.'], ['nl', 'Nergens is bewijs gevonden.'], ['nl', 'Het is een verhaal zonder bewijs.']]) assert.deepEqual(say(language, `${line} [ME-7]`), [], line);
  for (const [language, line] of [['en', 'There is no doubt: the proof lies in a museum.'], ['en', 'The proof is not old.'], ['en', 'The evidence is there, and no one doubts it.'], ['en', 'It lies in a museum, and there is no better evidence.'], ['nl', 'Er is geen beter bewijs.'],
    ['nl', 'Daar is geen twijfel over: het bewijs ligt in een museum.'], ['nl', 'Het bewijs is niet oud.']]) refuses(say(language, `${line} [ME-7]`), /ME-7 is not proven/);
  // Each story says it for itself.
  const two = check(articleFiles('gold', { facts: [...facts, notProven('ME-8', { link: 'https://example.org/me-8' })],
    en: add('No proof of the vein was found. [ME-7] The Romans thought so. [ME-8]')(goodText('en')).replace('\nME-1: ', '\nME-7: What it shows.\nME-8: What it shows.\nME-1: ') }), { language: 'en' });
  refuses(two, /ME-8 is not proven/);
  assert.equal(two.length, 1);
});

test('refused: an amount of money', () => {
  for (const [language, line] of [['en', 'It costs € 500. [ME-1]'], ['en', 'It costs 500 euros. [ME-1]'], ['en', 'It costs hundreds of dollars. [ME-1]'], ['en', 'It costs $5. [ME-1]'],
    ['nl', 'Hij kost 500 euro. [ME-1]'], ['nl', 'Hij kost honderden euro’s. [ME-1]'], ['nl', 'Hij kost €500. [ME-1]'],
    ['en', 'It costs EUR 500. [ME-1]'], ['en', 'It costs 500 CHF. [ME-1]'], ['en', 'A 500-euro ring is light. [ME-1]'], ['en', 'It costs a few hundred euros. [ME-1]'], ['en', 'It costs sixteen dollars. [ME-1]'],
    ['en', 'It costs 500 pounds. [ME-1]'], ['en', 'It was two guilders. [ME-1]'], ['nl', 'Hij kost 500,-. [ME-1]'], ['nl', 'Hij kost zeventig euro. [ME-1]'], ['nl', 'Hij kost 80 gulden. [ME-1]'],
    ['nl', 'Hij kost 900 Zwitserse frank. [ME-1]'], ['nl', 'Hij kost vijfhonderd pond. [ME-1]'], ['en', 'In 1945 such a ring cost 20 US dollars. [ME-1]'], ['nl', 'De ringen kostten samen 500 Amerikaanse dollar. [ME-1]'],
    ['en', 'It costs 500 Swiss francs. [ME-1]'], ['en', 'It costs half a euro. [ME-1]'], ['nl', 'Hij kost een halve euro. [ME-1]'], ['en', 'The price is 500. [ME-1]'], ['nl', 'Hij kost duizend. [ME-1]'], ['nl', 'Hij kost een paar tientjes. [ME-1]'],
    ['en', 'It costs ₹500. [ME-1]'], ['en', 'It costs 40 bucks. [ME-1]'], ['en', 'It costs fifty pence. [ME-1]'], ['en', 'It costs 2 euros, so take a coin. [ME-1]'], ['en', 'It costs about 1,500, or more. [ME-1]']]) refuses(addTo(language, line), /money/);
  for (const [language, line] of [['en', 'It holds 58.5 per cent gold and costs less. [ME-1]'], ['en', 'It is as wide as a 2-euro coin. [ME-1]'], ['en', 'The box weighs 5 pounds. [ME-1]'],
    ['en', 'It is as thick as a 10-cent or a 20-cent coin. [ME-1]'], ['en', 'Coins of 10 and 20 cents are thinner. [ME-1]'], ['nl', 'Hij is zo breed als een munt van 1 of 2 euro. [ME-1]'], ['en', 'The stone weighs 2 pounds and is worth seeing. [ME-1]'],
    ['en', 'In 1948 guilders were still in use. [ME-1]'], ['en', 'In 2002 the euro came. [ME-1]'], ['nl', 'Sinds 2002 is de euro er. [ME-1]'], ['en', 'It costs 10 minutes. [ME-1]'], ['en', 'The price has gone up since 1948. [ME-1]'], ['nl', 'Hij is zo breed als een munt van 2 euro. [ME-1]'], ['nl', 'Hij is zo breed als een euromunt. [ME-1]'], ['nl', 'De doos weegt 5 pond. [ME-1]'], ['nl', 'Het is 58,5 procent goud. [ME-1]']]) assert.deepEqual(addTo(language, line), [], line);
});

test('refused: more than 1,200 words, an answer of other than two or three sentences, more than five sections, a second link to the app', () => {
  const filler = (count) => `${Array.from({ length: count }, (_, index) => ['gold', 'ring', 'soft', 'hand'][index % 4]).join(' ')}. [ME-1]`;
  const before = readText(goodText('en'), 'en').lines.filter((line) => !['title', 'description', 'alt', 'source', 'row'].includes(line.kind)).reduce((sum, line) => sum + wordsIn(`${line.name ?? ''} ${line.text}`), 0);
  assert.deepEqual(addTo('en', filler(1200 - before)), []);
  refuses(addTo('en', filler(1201 - before)), /1201 words.*at most 1200/);

  const answer = (...lines) => (text) => text.replace(/::: answer\n[\s\S]*?\n:::/, `::: answer\n${lines.join('\n')}\n:::`);
  const good = (number) => `${sentence('en', number)} [ME-1]`;
  refuses(withText('en', answer(good(60)), { language: 'en' }), /answer.*1 sentence/);
  assert.deepEqual(withText('en', answer(good(60), good(61), good(62)), { language: 'en' }), []);
  refuses(withText('en', answer(good(60), good(61), good(62), good(63)), { language: 'en' }), /answer.*4 sentences/);

  const sections = (count) => (text) => text.replace('\n::: questions', `\n${Array.from({ length: count }, (_, index) => `## More ${'xyz'[index]}\n${good(70 + index)}\n`).join('\n')}\n::: questions`);
  assert.deepEqual(withText('en', sections(1), { language: 'en' }), []);
  refuses(withText('en', sections(2), { language: 'en' }), /6 sections.*at most 5/);
  refuses(withText('en', (text) => sections(1)(text).replace('\n::: questions', `\n::: local\n## In the Netherlands\n${good(80)}\n:::\n\n::: questions`), { language: 'en' }), /6 sections.*at most 5/);
  refuses(addTo('en', 'Look [once more](app).'), /2 links to the app/);
});

test('what stands in a table or with a picture does not count as words', () => {
  // D210: with 900 words more the text has too many, and a table and a picture of 300 words each change nothing about that.
  const filler = (count) => `${Array.from({ length: count }, (_, index) => ['gold', 'ring', 'soft', 'hand'][index % 4]).join(' ')}. [ME-1]`;
  const shown = (words) => `| Ring | What it does |\n|---|---|\n| A ring | ${words} |\n\n::: picture\nfile: colours.webp\nalt: Rings side by side.\nunder: Much silver | Much copper\ncaption: ${words}\n:::\n`;
  const count = (text) => Number(withText('en', add(text), { language: 'en' }).join().match(/there are (\d+) words/)?.[1]);
  const words = count(filler(900));
  assert.ok(words > 1200);
  assert.equal(count(`${filler(900)}\n\n${shown(filler(300))}`), words);
  // And they do not make a short text long enough either.
  const short = (change) => withText('en', (text) => change(text.replace(/\n## [^\n]* c\n[\s\S]*?\n\n/, '\n').replace(/\n## [^\n]* b\n[\s\S]*?\n\n/, '\n')), { own: true, language: 'en' });
  refuses(short((text) => text), /words.*at least 700/);
  refuses(short(add(shown(filler(300)))), /words.*at least 700/);
});

test('refused: HTML, an address that is written out, invisible characters', () => {
  refuses(addTo('en', 'Gold is <b>soft</b>. [ME-1]'), /HTML/);
  refuses(addTo('en', 'Gold is&nbsp;soft. [ME-1]'), /HTML/);
  refuses(addTo('en', 'See https://example.org for more. [ME-1]'), /address/);
  refuses(addTo('en', 'See www.example.org for more. [ME-1]'), /address/);
  refuses(addTo('en', 'See example.nl for more. [ME-1]'), /address/);
  refuses(addTo('en', 'Gold\u200B is soft. [ME-1]'), /invisible/);
});

test('refused: more than ten words in a row as the source has them', () => {
  const facts = factsFor('gold', { 'ME-1': { words: 'An alloy of gold is made by melting the pure metal together with silver and copper' } });
  const say = (line) => check(articleFiles('gold', { facts, en: add(line)(goodText('en')) }), { language: 'en' });
  refuses(say('An alloy of gold is made by melting the pure metal together with silver. [ME-1]'), /words of ME-1/);
  assert.deepEqual(say('An alloy of gold is made by melting it with other metals. [ME-1]'), []);
  // Eleven words are one too many, and ten are not; and it counts for every line, whatever its mark.
  refuses(say('An alloy of gold is made by melting the pure metal. [ME-1]'), /words of ME-1/);
  assert.deepEqual(say('An alloy of gold is made by melting the pure stuff. [ME-1]'), []);
  // A word is what stands between two spaces, "14-karat" and "2.5" as well.
  const sizes = factsFor('gold', { 'ME-1': { words: 'He wears a 14-karat ring of 2.5 mm by 1.5 mm there' } });
  const own = (line) => check(articleFiles('gold', { facts: sizes, en: add(line)(goodText('en')) }), { language: 'en' });
  assert.deepEqual(own('Wears a 14-karat ring of 2.5 mm by 1.5. [ME-1]'), []);
  assert.deepEqual(own('It is a 14-karat ring of 2.5 mm by 1.5 mm there. [ME-1]'), []);
  refuses(own('He wears a 14-karat ring of 2.5 mm by 1.5 mm. [ME-1]'), /words of ME-1/);
  refuses(say('An alloy of gold is made by melting the pure metal. [ME-2]'), /words of ME-1/);
  refuses(say('An alloy of gold is made by melting the pure metal.'), /words of ME-1/);
  refuses(say('## An alloy of gold is made by melting the pure metal'), /words of ME-1/);
  const story = [...factsFor(), notProven('ME-7', { words: 'a vein runs from the fourth finger of the left hand straight to the heart' })];
  refuses(check(articleFiles('gold', { facts: story, en: add('A vein runs from the fourth finger of the left hand straight to the heart, and no proof was found. [ME-7]')(goodText('en')) }), { language: 'en' }), /words of ME-7/);
});

test('refused: a museum picture outside history and customs, or without the fact of its licence', () => {
  const block = (lines) => add(`\n::: picture\n${lines.join('\n')}\n:::\n`);
  const facts = [...factsFor()].map((text) => text.replaceAll('ME-', 'HI-').replaceAll('/me-', '/hi-'));
  const history = (lines, more = {}) => check({
    ...articleFiles('gold', { article: plan({ theme: 'history' }), en: block(lines)(goodText('en').replaceAll('ME-', 'HI-')), nl: null }),
    'docs/research/guide/history.md': factFile(facts, 'History'), 'guide/pictures/gold/HI-1.webp': 'x', ...more,
  }, { language: 'en' });
  const whole = ['file: HI-1.webp', 'alt: A gold ring. [HI-2]', 'caption: A gold ring of long ago. [HI-2]', 'credit: The museum, free of rights [HI-1]'];
  assert.deepEqual(history(whole), []);
  refuses(history(whole.slice(0, 3)), /credit/);
  refuses(history([...whole.slice(0, 3), 'credit: The museum, free of rights [HI-3]']), /licence.*HI-1/);
  refuses(history(['file: HI-5.webp', ...whole.slice(1, 3), 'credit: The museum [HI-5]']), /HI-5\.webp.*not there/);
  refuses(history(['file: ../x.webp', ...whole.slice(1)]), /file/);
  refuses(history(['file: drawing.webp', ...whole.slice(1)]), /credit is for the picture of a museum/);
  const metals = check({ ...articleFiles('gold', { en: block(whole.map((line) => line.replaceAll('HI-', 'ME-')))(goodText('en')) }), 'guide/pictures/gold/ME-1.webp': 'x' }, { language: 'en' });
  refuses(metals, /history and customs/);
});

test('refused: Dutch and English that differ in their blocks, their marks or their figures, outside `local`', () => {
  const nl = (change) => withText('nl', change);
  refuses(nl((text) => text.replace(/\n## [^\n]* d\n[\s\S]*?\n\n/, '\n')), /blocks/);
  refuses(nl((text) => text.replace(/(\n::: answer\n[^\n]*)\[ME-\d\]/, '$1[ME-1]')), /marks/);
  refuses(withBoth(add((text) => (/Welk/.test(text) ? 'Goud van 14 karaat is 58,6% goud. [ME-1]' : 'Gold of 14 karat is 58.5 % gold. [ME-1]'))), /figures/);
  assert.deepEqual(withBoth(add((text) => (/Welk/.test(text) ? 'Goud van 14 karaat is 58,5% goud. [ME-1]' : 'Gold of 14 karat is 58.5 % gold. [ME-1]'))), []);
  refuses(nl(add('Nog een zin. [ME-1]')), /sentences|blocks/);
  assert.deepEqual(withBoth(add((text) => (/Welk/.test(text) ? '[= 1 + 58,5 = 59,5; ME-1]' : '[= 1 + 58.5 = 59.5; ME-1]').replace(/^/, /Welk/.test(text) ? 'Een som. ' : 'A sum. '))), []);
  // The order of the facts in a mark says nothing, and the key of a row is the same in both.
  assert.deepEqual(withBoth(add((text) => (/Welk/.test(text) ? 'Goud is zacht. [ME-2, ME-1]' : 'Gold is soft. [ME-1, ME-2]'))), []);
  refuses(withBoth(add((text) => (/Welk/.test(text) ? 'Goud is zacht. [ME-2, ME-3]' : 'Gold is soft. [ME-1, ME-2]'))), /marks/);
  refuses(nl((text) => text.replace('\ngold: ', '\ngoud: ')), /alt, share-14, ring, gold, label-rest.*alt, share-14, ring, goud, label-rest.*the same key/);
  // A table draws the same in both, and under a picture stand as many names. Why there is no picture stands on no page, so it may differ.
  const beside = (en, nl) => withBoth(add((text) => (/Welk/.test(text) ? nl : en)));
  const table = (second) => `| A | B |\n|---|${second}|\n| x | 150 [ME-1] |`;
  assert.deepEqual(beside(table('bar 0-200 gold'), table('bar 0 – 200 gold')), []);
  for (const second of ['bar 0-200', 'bar 0-180 gold', 'ring 200 gold', '---']) refuses(beside(table('bar 0-200 gold'), table(second)), /second line of the table is not the same/);
  const picture = (...rows) => `\n::: picture\n${rows.join('\n')}\n:::\n`;
  const [whole, names] = [['file: colours.webp', 'alt: X.'], ['under: A | B', 'under: C | D', 'under: C | D | E']];
  // Under another head a figure says something else, so a row is held against the other one cell by cell, and so are the names under a picture.
  const row = (...cells) => `| A | B | C |\n|---|---|---|\n| x | ${cells.join(' | ')} [ME-1] |`;
  assert.deepEqual(beside(row('1,064', '58.5 to 60'), row('1.064', '58,5 tot 60')), []);
  refuses(beside(row('750', '18'), row('18', '750')), /the figures differ from the English line \(en\.md:\d+\) in cell 2: 18 here, and 750 there/);
  const limits = (...sides) => picture(...whole, `under: ${sides.join(' | ')} [ME-1]`, 'caption: X.');
  assert.deepEqual(beside(limits('9 karat', '14 karat'), limits('9 karaat', '14 karaat')), []);
  refuses(beside(limits('9 karat', '14 karat'), limits('14 karaat', '9 karaat')), /the figures differ from the English line \(en\.md:\d+\) in cell 1: 14 here, and 9 there/);
  assert.deepEqual(beside(picture(...whole, names[0]), picture(...whole, names[1])), []);
  refuses(beside(picture(...whole, names[0]), picture(...whole, names[2])), /another number of names/);
  assert.deepEqual(beside(picture('none: A word has no shape.'), picture('none: Een woord heeft geen vorm.')), []);
  refuses(beside(picture('none: A word has no shape.'), picture(...whole)), /there the rows are none, and here file, alt/);
  // Two different English lines never become one Dutch line: what a checker says of the one would count for the other.
  refuses(nl((text) => text.replace(sentence('nl', 15), sentence('nl', 9))), /stands here twice.*English/);
  refuses(nl((text) => text.replace('\n::: questions', `\n::: local\n${sentence('nl', 9)} [ME-4]\n:::\n\n::: questions`)), /stands here twice/);
  assert.deepEqual(withBoth((text, language) => text.replace(sentence(language, 15), sentence(language, 9))), []);
  // What only one language has stands in `local`, and is not compared.
  assert.deepEqual(nl((text) => text.replace('\n::: questions', '\n::: local\nHet stempel staat in de Waarborgwet van 2019. [ME-1]\n:::\n\n::: questions')), []);
});

test('refused: a sum that is not right', () => {
  assert.deepEqual(addTo('en', 'That is a quarter more. [= 75 / 58.5 = 1.28; ME-1, ME-2]'), []);
  assert.deepEqual(addTo('en', 'That is a little more than fifty. [= 17.2 × 3.1416 = 54; ME-1]'), []);
  refuses(addTo('en', 'That is a third more. [= 75 / 58.5 = 1.33; ME-1, ME-2]'), /75 \/ 58\.5 = 1\.33.*1\.28/);
  refuses(addTo('en', 'That is a quarter more. [= 75 / 58.5; ME-1]'), /sum/);
  refuses(addTo('en', 'That is a quarter more. [= 75 / 58.5 = 1.28]'), /\[= 75/);
  refuses(addTo('en', 'That is a lot. [= 75 / 0 = 80; ME-1]'), /is no sum/);
  refuses(addTo('en', 'That is a lot. [= 80 = 80; ME-1]'), /is no sum/);
  refuses(addTo('en', 'That is a lot. [= 75 / 58.5 = 1.28 = 1.28; ME-1]'), /is no sum/);
  assert.deepEqual(addTo('en', 'That is a lot. [= (75 - 58.5) / 58.5 = 0.28; ME-1]'), []);
  assert.deepEqual(addTo('en', 'That is a lot. [= 1,200 / 2 = 600; ME-1]'), []);
  refuses(addTo('nl', 'Dat is veel. [= 1.200 / 2 = 600; ME-1]'), /no point between thousands/);
});

test('refused: a source without its line, or a line for a source that nothing rests on', () => {
  refuses(withText('en', (text) => text.replace(/\nME-3: [^\n]*/, ''), { language: 'en' }), /ME-3.*sources/);
  refuses(check(articleFiles('gold', { facts: [...factsFor(), fact('ME-7')], en: goodText('en').replace('\nME-3: ', '\nME-7: What it shows.\nME-3: ') }), { language: 'en' }), /ME-7.*nothing/);
  // Two facts of one document have one line.
  const shared = factsFor('gold', { 'ME-2': { link: 'https://example.org/me-1#article-2' } });
  assert.deepEqual(check(articleFiles('gold', { facts: shared, en: goodText('en').replace(/\nME-2: [^\n]*/, '') }), { language: 'en' }), []);
  refuses(check(articleFiles('gold', { facts: shared }), { language: 'en' }), /ME-2.*same document/);
  const unknown = withText('en', (text) => text.replace('\nME-3: ', '\nME-99: What it shows.\nME-3: '), { language: 'en' });
  refuses(unknown, /ME-99: there is no such fact/);
  assert.equal(unknown.length, 1, 'one reason is enough');
});

test('refused: a text without its answer, its description or its scene, and a scene where the plan has none', () => {
  refuses(withText('en', (text) => text.replace(/::: answer\n[\s\S]*?\n:::/, ''), { language: 'en' }), /answer/);
  refuses(withText('en', (text) => text.replace(/\ndescription: [^\n]*/, ''), { language: 'en' }), /description/);
  refuses(withText('en', (text) => text.replace(/::: scene\n[\s\S]*?\n:::/, ''), { language: 'en' }), /scene/);
  refuses(check(articleFiles('gold', { article: plan({ scene: undefined }) }), { language: 'en' }), /scene/);
  refuses(withText('en', (text) => text.replace(/\ngold: [^\n]*/, ''), { language: 'en' }), /position/);
  refuses(withText('en', (text) => text.replace(/\nalt: [^\n]*/, ''), { language: 'en' }), /the scene has no "alt"/);
  refuses(withText('en', (text) => text.replace(/^title: [^\n]*\n/, ''), { language: 'en' }), /there is no title/);
  refuses(withText('en', (text) => text.replace(/::: sources\n[\s\S]*?\n:::/, ''), { language: 'en' }), /no block "sources"/);
  const pictures = check(articleFiles('gold', { article: plan({ scene: undefined }), en: goodText('en').replace(/::: scene\n[\s\S]*?\n:::/, '') }), { language: 'en' });
  refuses(pictures, /block "picture" in its place/);
  const picture = (...rows) => withText('en', add(`\n::: picture\n${rows.join('\n')}\n:::\n`), { language: 'en' });
  assert.deepEqual(picture('file: drawing.webp', 'alt: A ring.'), []);
  refuses(picture('alt: A ring.'), /a picture has no "file"/);
  refuses(picture('file: drawing.webp'), /a picture has no "alt"/);
  for (const file of ['Drawing.webp', 'drawing.png', 'more/drawing.webp']) refuses(picture(`file: ${file}`, 'alt: A ring.'), /the file of a picture is a name such as drawing\.webp/);
});

test('refused: an answer that is not in front, sources that are not at the end, a block that stands twice, two sentences of description', () => {
  const answer = goodText('en').match(/::: answer\n[\s\S]*?\n:::\n/)[0];
  refuses(withText('en', (text) => text.replace(answer, '').replace('\n::: questions', `\n${answer}\n::: questions`), { language: 'en' }), /"answer" comes first/);
  refuses(withText('en', (text) => `${text}\n## More\nGold is soft. [ME-1]\n`, { language: 'en' }), /"sources" comes last/);
  for (const type of ['answer', 'scene', 'questions', 'sources']) {
    const block = goodText('en').match(new RegExp(`::: ${type}\\n[\\s\\S]*?\\n:::\\n`))[0];
    refuses(withText('en', (text) => text.replace(block, `${block}\n${block}`), { language: 'en' }), new RegExp(`more than one block "${type}"`));
  }
  refuses(withText('en', (text) => text.replace(/\ndescription: [^\n]*/, '\ndescription: Gold is soft. It bends. [ME-1]'), { language: 'en' }), /description is one sentence/);
  assert.deepEqual(withText('en', (text) => text.replace(/\ndescription: [^\n]*/, '\ndescription: Gold is soft, and it bends. [ME-1]'), { language: 'en' }), []);
});

test('refused: a heading with nothing under it, in the text, in a local part and among the questions', () => {
  const lone = '\n## A stamp\n';
  refuses(withText('en', (text) => text.replace('\n::: questions', `${lone}\n::: questions`), { language: 'en' }), /there is nothing under the heading "A stamp"/);
  refuses(withText('en', (text) => text.replace(/\n## /, `${lone}\n## `), { language: 'en' }), /there is nothing under the heading "A stamp"/);
  refuses(withText('en', (text) => text.replace('\n:::\n\n::: sources', '\n### Is it soft?\n:::\n\n::: sources'), { language: 'en' }), /there is nothing under the heading "Is it soft\?"/);
  refuses(withText('en', (text) => text.replace('\n::: questions', `\n::: local\nGold is soft. [ME-1]\n${lone}:::\n\n::: questions`), { language: 'en' }), /there is nothing under the heading "A stamp"/);
  // The template puts the scene elsewhere: what stands behind it in the text stands under the heading on the page.
  const moved = (after) => withText('en', (text) => { const [scene] = text.match(/::: scene[\s\S]*?\n:::\n/); return text.replace(scene, '').replace('\n::: questions', `${lone}${scene}${after}\n::: questions`); }, { language: 'en' });
  assert.deepEqual(moved('Gold is soft. [ME-1]\n').filter((reason) => /nothing under/.test(reason)), []);
  refuses(moved(''), /there is nothing under the heading "A stamp"/);
  // The same goes for the first picture of an article without a scene. A second one stays where it is.
  const picture = '::: picture\nfile: drawing.webp\nalt: A ring\n:::\n';
  const drawn = (pictures) => withText('en', (text) => text.replace(/::: scene[\s\S]*?\n:::\n/, '').replace('\n::: questions', `${lone}${pictures}\n::: questions`), { language: 'en', files: { article: plan({ scene: undefined }) } });
  refuses(drawn(picture), /there is nothing under the heading "A stamp"/);
  assert.deepEqual(drawn(`${picture}\n${picture.replace('drawing', 'another')}`).filter((reason) => /nothing under/.test(reason)), []);
  // What only one language has stands under a heading too, and so do a list, a table and a picture.
  for (const under of ['::: local\nGold is soft. [ME-1]\n:::', '- Gold is soft. [ME-1]', '| Gold | soft [ME-1] |', '::: picture\nfile: drawing.webp\nalt: A ring\n:::']) {
    assert.deepEqual(withText('en', (text) => text.replace('\n::: questions', `${lone}${under}\n\n::: questions`), { language: 'en' }).filter((reason) => /nothing under/.test(reason)), [], under);
  }
});

test('refused: a block with nothing in it, because the page has a heading for the questions all the same', () => {
  refuses(withText('en', (text) => text.replace(/::: questions[\s\S]*?\n:::/, '::: questions\n:::'), { language: 'en' }), /there is nothing in the block "questions"/);
  refuses(withText('en', (text) => text.replace('\n::: questions', '\n::: local\n:::\n\n::: questions'), { language: 'en' }), /there is nothing in the block "local"/);
  // Without any follow-up question there is no such block at all.
  assert.deepEqual(withText('en', (text) => text.replace(/::: questions[\s\S]*?\n:::\n/, ''), { language: 'en' }).filter((reason) => /nothing in/.test(reason)), []);
});

test('a link goes to an article that is live', () => {
  const main = { 'docs/guide/made/article.json': JSON.stringify(plan()), 'docs/guide/gone/article.json': JSON.stringify(plan({ status: 'withdrawn' })) };
  const say = (line) => withText('en', add(line), { own: true, main, language: 'en' });
  assert.deepEqual(say('Read [how it is made](guide:made).'), []);
  refuses(say('Read [how it is made](guide:gone).'), /guide:gone/);
  refuses(say('Read [how it is made](guide:nowhere).'), /guide:nowhere/);
  refuses(say('Read [this very page](guide:gold).'), /guide:gold/);
});

// ── "On the branch of the article itself also" ──────────────────────────────

test('refused on its own branch: fewer than 700 words, fewer than three sections, no link to the app', () => {
  const short = (change) => [withText('en', change, { own: true, language: 'en' }), withText('en', change, { language: 'en' })];
  const [own, later] = short((text) => text.replace(/\n## [^\n]* d\n[\s\S]*?\n\n/, '\n').replace(/\n## [^\n]* c\n[\s\S]*?\n\n/, '\n'));
  refuses(own, /words.*at least 700/);
  refuses(own, /2 sections.*at least 3/);
  assert.deepEqual(later.filter((reason) => /words|sections/.test(reason)), [], 'after a yearly check an article may be shorter (D196)');
  const [none, still] = short((text) => text.replace('[in the app](app)', 'in the app'));
  refuses(none, /no link to the app/);
  assert.deepEqual(still, []);
});

/** The good text without the tables that it has at its end, and with this in their place. */
const showing = (...blocks) => (text) => text.replace(/\n::: picture\nnone: [\s\S]*?(?=\n::: questions)/, `\n${blocks.join('\n\n')}\n`);

test('refused on its own branch: a table without something in 3D above it in its section', () => {
  const say = (blocks, options = {}) => withText('en', showing(...blocks), { own: true, language: 'en', ...options });
  const table = '| Metal | Hardness |\n|---|bar 0-200 gold|\n| Gold | 130 to 180 [ME-1] |';
  const picture = (...rows) => `::: picture\n${rows.join('\n')}\n:::`;
  const in3D = picture('file: colours.webp', 'alt: Rings side by side.');
  const none = picture('none: The table explains words, and a word has no shape.');
  assert.deepEqual(say([in3D, table]), []);
  assert.deepEqual(say([none, table, table.replace('Gold', 'Silver')]), []);
  refuses(say([table, table.replace('Gold', 'Silver')]), /^docs\/guide\/gold\/en\.md: this table has nothing in 3D above it in its section/);
  assert.equal(say([table, table.replace('Gold', 'Silver')]).length, 2, 'each of them is said');
  // The picture shows what the table is about, so it comes first; and why there is none stands in the same place.
  for (const later of [in3D, none]) {
    refuses(say([table, later]), /nothing in 3D above it in its section/);
    assert.equal(say([table, later, table.replace('Gold', 'Silver')]).length, 1, 'the second one has it above it');
  }
  // A drawing is no 3D, and a picture of another section does not help. A section goes from one ## to the next.
  refuses(say([picture('file: strip.svg', 'alt: A strip.'), table]), /nothing in 3D above it in its section/);
  refuses(say([in3D, '## A stamp', table]), /nothing in 3D above it in its section/);
  refuses(say([table, '## A stamp', in3D]), /nothing in 3D above it in its section/);
  // Every table needs it, also one with words alone; and one that only one language has, or one under a question, needs none: a picture stands in neither.
  refuses(say([in3D, '## A stamp', '| Stamp | What it says |\n|---|---|\n| A crown | gold [ME-1] |', '## More', in3D.replace('colours', 'others'), table]), /nothing in 3D above it in its section/);
  assert.deepEqual(say([in3D, '## A stamp', 'Gold is soft. [ME-1]', `::: local\n${table}\n:::`]), []);
  const asked = (text) => showing(in3D, in3D.replace('colours', 'others'))(text).replace(/(::: questions\n### [^\n]*\n)/, `$1${table}\n\n`);
  assert.deepEqual(withText('en', asked, { own: true, language: 'en' }), []);
  assert.deepEqual(say([table], { own: false }), [], 'an article that is live already may stay as it is');
});

test('refused on its own branch: fewer than two pictures or tables that draw something in its sections', () => {
  const say = (blocks, options = {}) => withText('en', showing(...blocks), { own: true, language: 'en', ...options });
  const picture = (name) => `::: picture\nfile: ${name}\nalt: A ring.\n:::`;
  const table = (second) => `| Metal | Hardness |\n|---|${second}|\n| Gold | 150 [ME-1] |`;
  const few = /in the sections.*at least 2/;
  refuses(say(['Gold is soft. [ME-1]']), few);
  refuses(say([picture('colours.webp')]), few);
  // The scene is not in the sections, a table with words alone draws nothing, and neither does the reason why there is no picture.
  refuses(say([picture('colours.webp'), table('---')]), few);
  refuses(say(['::: picture\nnone: A word has no shape.\n:::', table('bar 0-200 gold')]), few);
  for (const two of [[picture('colours.webp'), table('bar 0-200 gold')], [picture('colours.webp'), picture('strip.svg')], [picture('colours.webp'), `::: local\n${table('bar 0-200')}\n:::`]]) assert.deepEqual(say(two), [], two.join());
  assert.deepEqual(say([picture('colours.webp')], { own: false }), []);
  // Without a scene the first picture stands in its place, and that is no part of the sections either.
  const drawn = (...names) => withText('en', (text) => showing(...names.map(picture))(text).replace(/::: scene[\s\S]*?\n:::\n/, ''), { own: true, language: 'en', files: { article: plan({ scene: undefined }) } });
  refuses(drawn('first.svg', 'colours.webp'), few);
  assert.deepEqual(drawn('first.svg', 'colours.webp', 'strip.svg'), []);
});

test('refused on its own branch: a fact that was read more than 90 days ago, a fact with a doubt', () => {
  const day = (days) => new Date(Date.parse(TODAY) - days * 86_400_000).toISOString().slice(0, 10);
  const old = (days, own) => check(articleFiles('gold', { facts: factsFor('gold', { 'ME-2': { read: day(days) } }) }), { own });
  assert.deepEqual(old(90, true), []);
  refuses(old(91, true), /ME-2.*91 days/);
  assert.deepEqual(old(91, false), []);
  const doubted = [...factsFor('gold', { 'ME-2': { extra: ['Doubt: ME-7, the law changed'] } }), fact('ME-7')];
  refuses(check(articleFiles('gold', { facts: doubted }), { own: true }), /ME-2.*ME-7/);
  assert.deepEqual(check(articleFiles('gold', { facts: doubted })), []);
});

test('refused on its own branch: more than eight sentences that name a source', () => {
  const facts = [...factsFor(), fact('ME-7', { strength: 'second-hand, a newspaper' }), fact('ME-8', { strength: 'second-hand, an expert' }), fact('ME-9', { strength: 'seller', source: 'Wedding rings · Goud & Zoon' }),
    fact('ME-10', { source: 'A ring · The museum of Delft' })];
  const NAMES = ['Alma', 'Bram', 'Cato', 'Daan', 'Elin', 'Floor', 'Gijs', 'Hanna', 'Isa'];
  /** The good text with a line for each of so many names behind its first sentence, and `change` to the rest of it. */
  const say = (count, line, { language = 'en', own = true, change = (text) => text } = {}) => {
    const lines = NAMES.slice(0, count).map(line);
    const shown = [7, 8, 9, 10].map((number) => `ME-${number}`).filter((number) => lines.some((each) => each.includes(`${number}]`) || each.includes(`${number},`))).map((number) => `${number}: What it shows.\n`).join('');
    return check(articleFiles('gold', { facts, [language]: change(add(lines.join('\n'))(goodText(language)).replace('\nME-1: ', `\n${shown}ME-1: `)) }), { language, own });
  };
  const museum = (name) => `According to the museum the ring of ${name} is soft. [ME-7]`;
  refuses(say(9, museum), /there are 9 sentences that name a source.*at most 8/);
  assert.deepEqual(say(8, museum), []);
  refuses(say(9, (name) => `Volgens het museum is de ring van ${name} zacht. [ME-7]`, { language: 'nl' }), /9 sentences.*at most 8/);
  // What has a second source stands there plainly, as often as it likes; and a name that was not needed counts all the same, also of the best source.
  assert.deepEqual(say(9, (name) => `The ring of ${name} is soft. [ME-7, ME-8]`), []);
  refuses(say(9, (name) => `According to the museum the ring of ${name} is soft. [ME-1]`), /9 sentences.*at most 8/);
  refuses(say(9, (name) => `The museum of Delft has the ring of ${name}. [ME-10]`), /9 sentences.*at most 8/);
  refuses(say(9, (name, index) => (index % 2 ? museum(name) : `Goud & Zoon made the ring of ${name}. [ME-9]`)), /9 sentences.*at most 8/);
  // The rows of a table are there to be compared, and the description and the scene say whose a figure is because it cannot say so itself.
  assert.deepEqual(say(9, (name, index) => `${index ? '' : '\n::: picture\nnone: A name has no shape.\n:::\n\n| Ring | Made by |\n|---|---|\n'}| ${name} | Goud & Zoon [ME-9] |`), []);
  assert.deepEqual(say(8, museum, { change: (text) => text.replace(/(description: )[^\n]*/, '$1According to the museum gold is soft. [ME-7]').replace(/(\nring: [^|]*\| )[^\n]*/, '$1According to the museum gold is soft. [ME-7]') }), []);
  assert.deepEqual(say(9, museum, { own: false }), [], 'a yearly check may take a second source away');
});

test('refused on its own branch: a question with a fact, or a story without proof, that no line uses', () => {
  const article = plan({ questions: [...QUESTIONS, 'Does it rust?'] });
  const say = (extra, options = {}) => check(articleFiles('gold', { article, facts: [...factsFor(), extra], ...options.files }), { own: true, ...options });
  refuses(say(fact('ME-7', { answers: 'gold 7' })), /question 7.*ME-7/);
  refuses(say(notProven('ME-7', { answers: 'gold 7' })), /ME-7/);
  // A line in the sources says what a document shows, and tells the reader no answer: here ME-7 is of the document of ME-1.
  const shared = fact('ME-7', { answers: 'gold 7', link: 'https://example.org/me-1#rust' });
  const named = (language) => goodText(language).replace('\nME-1: ', '\nME-7: ');
  const only = say(shared, { files: { en: named('en'), nl: named('nl') } });
  refuses(only, /question 7.*ME-7/);
  assert.equal(only.length, 1, 'the line in the sources itself is right');
  assert.deepEqual(say(notFound('ME-7', { answers: 'gold 7' })), [], 'the text leaves out what was not found');
  // A story counts by itself, also when its question has another fact that is used.
  const both = plan();
  refuses(check(articleFiles('gold', { article: both, facts: [...factsFor(), notProven('ME-7', { answers: 'gold 1' })] }), { own: true }), /ME-7 is a story without proof \(question 1\)/);
  assert.deepEqual(check(articleFiles('gold', { article: both, facts: [...factsFor(), fact('ME-7', { answers: 'gold 1' })] }), { own: true }), []);
  // What holds for the Netherlands alone may wait for the Dutch text.
  const dutch = fact('ME-7', { answers: 'gold 7', holds: 'the Netherlands' });
  assert.deepEqual(say(dutch, { language: 'en' }), []);
  refuses(say(dutch), /question 7.*ME-7/);
  const nl = goodText('nl').replace('\n::: questions', '\n::: local\nIn Nederland roest hij niet. [ME-7]\n:::\n\n::: questions').replace('\nME-1: ', '\nME-7: Wat hij laat zien.\nME-1: ');
  assert.deepEqual(say(dutch, { files: { nl } }), []);
  for (const holds of ['the Netherlands, since 2020', 'the Netherlands since 2020', 'The Netherlands only']) assert.deepEqual(say(fact('ME-7', { answers: 'gold 7', holds }), { language: 'en' }), [], holds);
  for (const holds of ['the Netherlands and Belgium', 'the Netherlands, Belgium', 'everywhere']) refuses(say(fact('ME-7', { answers: 'gold 7', holds }), { language: 'en' }), /question 7.*ME-7/);
});

// ── The plan ────────────────────────────────────────────────────────────────

test('a plan is whole, and its addresses are free', () => {
  const library = { designs: { designs: [{ id: 'classic' }] }, facts: [{ id: 'metal.gold-yellow-14k' }] };
  const say = (changes, options = {}) => checkPlan({ id: 'gold', article: plan(changes), guide: GUIDE, library, taken: { en: [], nl: [] }, ...options }).map((problem) => problem.what);
  assert.deepEqual(say({}), []);
  for (const id of ['gold-2', 'Gold', 'recheck-gold', 'withdraw-gold']) refuses(say({}, { id }), /cannot be the name of an article/);
  refuses(say({ facts: 'metal.gold-yellow-14k' }), /"facts" is the list/);
  refuses(say({ theme: 'prices' }), /theme/);
  refuses(say({ status: 'draft' }), /status/);
  refuses(say({ address: { en: 'Which Gold', nl: 'welk-goud' } }), /address/);
  refuses(say({ address: { en: 'which-gold' } }), /address/);
  refuses(say({}, { taken: { en: ['which-gold-fits'], nl: [] } }), /which-gold-fits.*taken/);
  refuses(say({ address: { en: 'metals', nl: 'welk-goud' } }), /metals.*theme/);
  refuses(say({ address: { en: 'how-we-make-these-articles', nl: 'x' } }), /how-we-make-these-articles/);
  refuses(say({ design: 'unknown' }), /design/);
  refuses(say({ facts: ['metal.unknown'] }), /metal\.unknown/);
  refuses(say({ facts: ['metal.gold-yellow-14k', 'metal.unknown'] }), /metal\.unknown/);
  for (const questions of [undefined, 'How much gold is in it?', [...QUESTIONS, ' '], [...QUESTIONS, 7]]) refuses(say({ questions }), /"questions" is a list/);
  refuses(say({ questions: QUESTIONS.slice(1) }), /5 questions.*at least 6/);
  const list = (length) => Array.from({ length }, (_, index) => `Question ${'abcdefghijk'[index]}?`);
  refuses(say({ questions: list(11) }), /11 questions.*at most 10/);
  assert.deepEqual(say({ questions: list(10) }), []);
  refuses(say({ questions: [...QUESTIONS.slice(1), QUESTIONS[1]] }), /twice/);
  refuses(say({ scene: { control: 'dial' } }), /control/);
  refuses(say({ scene: { control: 'slider', min: 14, max: 22 } }), /step.*start/);
  for (const start of [14, 17, 22]) assert.deepEqual(say({ scene: { control: 'slider', min: 14, max: 22, step: 0.5, start } }), []);
  const slider = (change) => say({ scene: { control: 'slider', min: 14, max: 22, step: 0.5, start: 17, ...change } });
  for (const wrong of [{ start: 13.5 }, { start: 22.5 }, { step: 0 }, { min: 22, start: 22 }]) refuses(slider(wrong), /runs from min to max/);
  // What no visitor can reach, nobody can check: 17.2 lies between two steps, and with steps of 0.3 the last is 21.8.
  refuses(slider({ start: 17.2 }), /17\.2 lies between two steps/);
  refuses(slider({ step: 0.3, start: 14.3 }), /22 lies between two steps/);
  assert.deepEqual(slider({ min: 1.5, max: 10, step: 0.1, start: 1.8 }), [], 'a computer makes 1.8000000000000003 of this');
  // Section 19: at most 100 steps. 8 mm in steps of 0.08 are 100, and in steps of 0.05 they are 160.
  assert.deepEqual(slider({ step: 0.08, start: 14 }), []);
  refuses(slider({ step: 0.05 }), /160 steps, and at most 100/);
  assert.deepEqual(say({ scene: undefined }), []);
  for (const waits of [{ 7: '' }, { 1: 'the owner' }, { 12: 'the owner' }, { 7: 'the small stage', 9: '' }]) refuses(say({ waits }), /waits/);
  assert.deepEqual(say({ waits: { 7: 'the small stage', 9: 'the owner' } }), []);
  refuses(say({ colour: 'yellow' }), /colour/);
});

test('questions keep their numbers: new ones come at the end', () => {
  const before = QUESTIONS;
  const library = { designs: { designs: [{ id: 'classic' }] }, facts: [{ id: 'metal.gold-yellow-14k' }] };
  const say = (questions) => checkPlan({ id: 'gold', article: plan({ questions }), guide: GUIDE, library, taken: { en: [], nl: [] }, before }).map((problem) => problem.what);
  assert.deepEqual(say([...before, 'Does it rust?']), []);
  refuses(say(['Does it rust?', ...before]), /question 1/);
  refuses(say([...before.slice(0, 5), 'Does it rust?', before[5]]), /question 6/);
});
