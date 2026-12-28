// The tables of the Ring guide that draw their figures (docs/design/ring-guide.md, section 7, D209): how the second line
// of a table is read, which figure a cell has, and what cannot be drawn. The expected values are those of that section.
// What such a table looks like on a page stands in guide-pages.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnProblems, spanOf } from '../tools/guide/drawn.mjs';
import { readText } from '../tools/guide/text.mjs';

/** A text with one table: `second` is its second line, and every row stands as it is written. */
const readTable = (head, second, rows, language = 'en') => readText(`title: A?\n\n| ${head} |\n| ${second} |\n${rows.map((row) => `| ${row} |`).join('\n')}\n`, language);
const problemsIn = (...table) => readTable(...table).problems.map(({ at, what }) => `${at}: ${what}`);

test('the second line of a table says how each column is shown', () => {
  const drawsOf = (second, columns = 2) => readTable(Array(columns).fill('A name').join(' | '), second, [Array(columns).fill('a word').join(' | ')]);
  for (const [second, columns, ...draws] of [
    ['--- | bar 0-200 gold', 2, null, { kind: 'bar', low: 0, high: 200, colour: 'gold', text: 'bar 0-200 gold' }],
    [':--- | bar 0 – 4.5', 2, null, { kind: 'bar', low: 0, high: 4.5, colour: null, text: 'bar 0-4.5' }],
    ['ring 24 gold | ---', 2, { kind: 'ring', of: 24, colour: 'gold', text: 'ring 24 gold' }, null],
    ['--- | ring 100', 2, null, { kind: 'ring', of: 100, colour: null, text: 'ring 100' }],
    ['--- | part gold | part silver | part copper', 4, null, ...['gold', 'silver', 'copper'].map((colour) => ({ kind: 'part', colour, text: `part ${colour}` }))],
    ['bar 1920-1960 | bar 0-10', 2, { kind: 'bar', low: 1920, high: 1960, colour: null, text: 'bar 1920-1960' }, { kind: 'bar', low: 0, high: 10, colour: null, text: 'bar 0-10' }],
  ]) {
    const { blocks: [table], problems } = drawsOf(second, columns);
    assert.deepEqual(problems, [], second);
    assert.deepEqual(table.draws, draws, second);
    assert.equal(table.rows.length, 2, 'the second line is no row');
  }
  for (const colour of ['gold', 'rose', 'white', 'silver', 'copper', 'platinum', 'palladium', 'other']) assert.deepEqual(problemsIn('A | B', `--- | bar 0-9 ${colour}`, ['a | b']), []);
  // Words alone: such a table is what it always was.
  for (const second of ['---|---', '-|-', ':--|--:', ':-: | ---']) assert.equal('draws' in drawsOf(second).blocks[0], false, second);
  // And a row is a row, also when a word of it could be the name of a drawing.
  for (const second of ['14 | -', 'ring | part of it', 'bar 0-200 gold | 14', 'Ring 24 gold | Part gold']) assert.equal(drawsOf(second).blocks[0].rows.length, 3, second);
});

test('what a second line cannot say is said, with its place', () => {
  const says = (second, pattern, head = 'A | B', row = 'a | b') => assert.match(problemsIn(head, second, [row]).join('\n'), pattern, second);
  for (const second of ['--- | graph 0-200', '--- | bar gold', '--- | bar 200', '--- | ring gold', '--- | ring 24 gold silver', '--- | bar 0-200 gold [ME-1]', '--- | 14', '--- |  ']) {
    says(second, /^4: ".*" does not say how a column is shown: it is ---, or as in "bar 0-200 gold", "ring 24 gold" or "part gold"$/);
  }
  for (const second of ['--- | bar 200-0 gold', '--- | bar 5-5']) says(second, /^4: a scale runs from the smaller figure to the larger one, not "bar /);
  for (const second of ['--- | ring 1 gold', '--- | ring 0', '--- | ring 1200']) says(second, /^4: a ring has 2 to 1000 parts, not "ring /);
  says('--- | ring 24 tin', /^4: a table has no colour "tin": it has gold, rose, white, silver, copper, platinum, palladium, other$/);
  says('--- | part', /^4: a part has its metal, as in "part gold"$/);
  says('--- | bar 0-200 | ---', /^4: the second line is for 3 columns, and the table has 2$/);
  says('--- | bar 0-200', /^4: the second line is for 2 columns, and the table has 3$/, 'A | B | C', 'a | b | c');
});

test('a cell that is drawn has one figure, or a range', () => {
  for (const [language, cell, from, to = from] of [
    ['en', '20 to 30', 20, 30], ['en', 'about 100 to 170', 100, 170], ['en', '100 to about 170', 100, 170], ['en', '100–170', 100, 170], ['en', '100 - 170 HV', 100, 170],
    ['en', 'between 2 and 4 mm', 2, 4], ['en', 'from 2 mm to 4 mm', 2, 4], ['en', '15% to 20%', 15, 20], ['en', '1929 to 1939', 1929, 1939], ['en', '12.8 to 14.1', 12.8, 14.1],
    ['en', '58.5', 58.5], ['en', 'over 33.3', 33.3], ['en', 'up to 20', 20], ['en', '1,200', 1200], ['en', '17½', 17.5], ['en', '4 mm', 4], ['en', '80%', 80], ['en', '0', 0],
    ['nl', '20 tot 30', 20, 30], ['nl', 'ongeveer 100 tot 170', 100, 170], ['nl', 'tussen 2 en 4 mm', 2, 4], ['nl', '2,5 t/m 4', 2.5, 4], ['nl', '2 tot en met 4', 2, 4], ['nl', '100 à 170', 100, 170], ['nl', '1929-1939', 1929, 1939],
    ['nl', '58,5', 58.5], ['nl', 'ruim 33,3', 33.3], ['nl', '1.200', 1200], ['nl', 'tot 20', 20],
    // Between the two ends of a range stands nothing but a unit, which comes again behind the second one, and how round it is.
    ['en', '2 mm to about 4 mm', 2, 4], ['en', '14 karat to 18 karat', 14, 18], ['en', '2 mm – 4 mm', 2, 4], ['en', 'from 100 up to 170', 100, 170], ['en', 'between about 2 and almost 4 mm', 2, 4],
    ['nl', 'van 2 mm tot ongeveer 4 mm', 2, 4], ['nl', 'tussen 2 mm en 4 mm', 2, 4], ['nl', '15% tot en met 20%', 15, 20], ['en', 'Pt-950', 950],
  ]) assert.deepEqual(spanOf(cell, language), { from, to }, `${language}: ${cell}`);
  for (const [language, cell] of [['en', 'none'], ['nl', 'geen'], ['en', 'not known'], ['nl', 'niet bekend'], ['en', 'one of them'], ['nl', 'een stempel']]) assert.equal(spanOf(cell, language), null, cell);
  for (const [language, cell, pattern] of [
    ['en', '9 (37.5)', /"9 \(37\.5\)" has two figures and is no range/], ['en', '14 or 18', /two figures and is no range/], ['nl', '14 en 18', /two figures and is no range/], ['nl', '14 of 18', /two figures and is no range/],
    ['en', '9, 14 and 18', /"9, 14 and 18" has 3 figures/], ['en', '9 (37.5 to 40)', /has 3 figures/],
    ['en', 'fourteen', /"fourteen" is a number in words: write it in figures/], ['nl', 'veertien karaat', /"veertien" is a number in words/], ['en', 'one third', /"third" is a number in words/],
    ['en', 'the 1940s', /"the 1940s" names a decade: write it as in 1940 to 1949/], ['nl', 'jaren veertig', /names a decade/], ['nl', "de jaren '40", /names a decade/],
    ['en', '190 to 100', /"190 to 100" runs down: the smaller figure comes first/], ['nl', '30 tot 30', /runs down/],
    // Two figures with something else between them are two things, and would be drawn as one.
    ['en', '9, compared to 14 here', /two figures and is no range/], ['en', '1 gram of gold to 3 of silver', /two figures and is no range/], ['en', '2 mm to 4 karat', /two figures and is no range/],
    ['nl', '9 hier, tot 14 elders', /two figures and is no range/], ['en', 'between them 2, and 4 here', /two figures and is no range/],
    // A figure that the cell denies would stand there as if it held.
    ['en', 'none above 1 gram', /"none above 1 gram" has "none" beside its figure, and the drawing would show the figure alone/], ['en', 'none before 1950', /has "none" beside its figure/], ['en', 'not under 14', /has "not"/],
    ['nl', 'geen boven 1 gram', /has "geen" beside its figure/], ['nl', 'niet onder 14', /has "niet"/],
    ['en', '−5', /"−5" lies below 0, and a table draws nothing there/], ['en', '-5 to 10', /lies below 0/], ['nl', '-5', /lies below 0/],
    // In a sentence these are words. In a cell by themselves they are a figure all the same.
    ['en', 'one', /"one" is a number in words: write it in figures/], ['en', 'About one', /"one" is a number in words/], ['en', 'zero', /"zero" is a number in words/], ['en', 'Zero percent', /"Zero" is a number in words/],
    ['nl', 'een', /"een" is a number in words/], ['nl', 'één', /"één" is a number in words/], ['nl', 'nul procent', /"nul" is a number in words/],
  ]) assert.match(spanOf(cell, language)?.problem ?? 'nothing', pattern, `${language}: ${cell}`);
});

test('what a table cannot draw is refused, with its place', () => {
  const reasons = (head, second, rows, language = 'en') => {
    const { blocks: [table], problems } = readTable(head, second, rows, language);
    assert.deepEqual(problems, []);
    return drawnProblems(table, language).map(({ at, what }) => `${at}: ${what}`);
  };
  const refuses = (pattern, ...table) => assert.match(reasons(...table).join('\n') || 'nothing', pattern, table.flat().join(' / '));

  // The good ones: what the article on karat has, and what other articles will have.
  for (const table of [
    ['Metal | Hardness, in HV', '--- | bar 0-200 gold', ['Pure gold | 20 to 30', '14 karat | about 100 to 170', '18 karat | 130 to 180']],
    ['Colour | Gold, % | Silver, % | Copper, % | Hardness', '--- | part gold | part silver | part copper | bar 0-200 gold', ['green | 75 | 22.5 | 2.5 | about 100', 'yellow | 75 | 12.5 | 12.5 | about 150', 'as an example | 58.5 | 30 | 11.7 | 120']],
    ['Country | Karat | Gold, % | Good to know', '--- | --- | ring 100 gold | ---', ['Netherlands | 14 | 58.5 | Less is no gold.', 'Belgium | 8 | over 33.3 | Two marks.', 'Germany | none | none | A stamp says it.']],
    ['When | What', 'bar 1920-1960 | ---', ['1926 | A campaign', '1939 to 1945 | The war']],
    ['Karat | Gold', 'ring 24 gold | ---', ['24 | all of it', '9 | less than half']],
    ['Metal | Gold, % | Silver, %', '--- | part gold | part silver', ['alloy | 75 | 25', 'silver | none | 100', 'steel | none | none']],
  ]) assert.deepEqual(reasons(...table), [], table[0]);
  assert.deepEqual(reasons('Metaal | Hardheid', '--- | bar 0-200 gold', ['Goud | 20 tot 30,5', 'Zilver | 1e keus: 120'], 'nl').length, 1, 'a decimal comma is a point, and two figures are no range');

  const bars = (...rows) => ['Metal | Hardness', '--- | bar 0-200 gold', rows];
  refuses(/^5: "9 \(37\.5\)" has two figures and is no range.*: in the row "Gold \| 9 \(37\.5\)"/m, ...bars('Gold | 9 (37.5)', 'Silver | 150'));
  refuses(/^6: .*"210" lies outside the scale of 0 to 200/m, ...bars('Gold | 150', 'Silver | 210'));
  refuses(/"150 to 210" lies outside the scale/, ...bars('Gold | 150 to 210'));
  refuses(/^3: nothing under "Hardness" comes into the upper half of the scale of 0 to 200: let the scale end nearer to 90$/, ...bars('Gold | 30', 'Silver | 60 to 90'));
  assert.deepEqual(reasons(...bars('Gold | 30', 'Silver | 60 to 100')), [], 'half of 200 is 100, and that will do');
  assert.deepEqual(reasons(...bars('Gold | 150', 'Silver | 160')), [], 'on a scale from 0 every bar begins at 0');
  refuses(/^3: nothing under "Year" comes into the upper half of the scale of 1900 to 1980: let the scale end nearer to 1930$/, 'What | Year', '--- | bar 1900-1980', ['A campaign | 1920 to 1930']);
  refuses(/^3: nothing under "Year" comes into the lower half of the scale of 1900 to 1980: let the scale begin nearer to 1960$/, 'What | Year', '--- | bar 1900-1980', ['A campaign | 1960', 'Another | 1970 to 1975']);
  refuses(/^3: there is no figure under "Hardness", so the table draws nothing there: its second line has ---$/, ...bars('Gold | none', 'Silver | none'));

  const rings = (...rows) => ['Country | Karat', '--- | ring 24 gold', rows];
  refuses(/^5: a ring shows one figure, and "9 to 14" is a range/m, ...rings('Spain | 9 to 14', 'France | 18'));
  refuses(/^5: "25" is more than the 24 parts of the ring/m, ...rings('Spain | 25'));
  // A ring of 24 parts for a share in percent shows three quarters as if it were more than the whole ring, and a half as if it were all of it.
  for (const [name, cell, second] of [['Gold, in percent', '58.5', 'ring 100 gold'], ['Karat', '14', 'ring 24 gold'], ['Gold, in thousandths', '585', 'ring 1000 gold'], ['Gold', '58.5%', 'ring 100 gold'],
    ['18 karat gold, in percent', '75', 'ring 100 gold'], ['Gold', '14 karat', 'ring 24 gold'], ['Parts of gold', '14', 'ring 24 gold']]) assert.deepEqual(reasons(`Country | ${name}`, `--- | ${second}`, [`Spain | ${cell}`]), [], name);
  refuses(/^3: "Gold, in percent" has 100 parts to a whole, and its ring has 24$/m, 'Country | Gold, in percent', '--- | ring 24 gold', ['Spain | 18']);
  refuses(/^3: "Karat" has 24 parts to a whole, and its ring has 100$/m, 'Country | Karat', '--- | ring 100 gold', ['Spain | 18']);
  refuses(/^5: "18%" has 100 parts to a whole, and its ring has 24: in the row "Spain \| 18%"$/m, 'Country | Gold', '--- | ring 24 gold', ['Spain | 18%']);
  for (const [name, second, pattern] of [['Goud, in procent', 'ring 24 gold', /"Goud, in procent" has 100 parts/], ['Karaat', 'ring 1000 gold', /"Karaat" has 24 parts/], ['Goud, in duizendsten', 'ring 100 gold', /has 1000 parts/]]) assert.match(reasons(`Land | ${name}`, `--- | ${second}`, ['Spanje | 18'], 'nl').join('\n'), pattern);

  const parts = (second, ...rows) => ['Colour | Gold | Silver | Copper', second, rows];
  refuses(/^5: the parts in the row "green \| 75 \| 20 \| 2\.5" are 97\.5 together, and not 100$/m, ...parts('--- | part gold | part silver | part copper', 'green | 75 | 20 | 2.5'));
  assert.deepEqual(reasons(...parts('--- | part gold | part silver | part copper', 'green | 75 | 20 | 4', 'red | 75 | 1 | 25')), [], 'a source rounds too: 99 and 101 will do');
  refuses(/^5: a ring shows one figure, and "20 to 22" is a range/m, ...parts('--- | part gold | part silver | part copper', 'green | 75 | 20 to 22 | 5'));
  refuses(/^3: one "part" column by itself is no mixture: the others stand beside it, and one share alone is "ring 100 gold"$/m, ...parts('--- | part gold | --- | ---', 'green | 75 | 20 | 5'));
  refuses(/^3: the "part" columns stand beside each other$/m, ...parts('--- | part gold | --- | part copper', 'green | 75 | 20 | 25'));
  refuses(/^3: the first column names the rows, and the ring of their parts stands before those names: it is no "part" itself$/m, ...parts('part gold | part silver | --- | ---', '75 | 25 | a | b'));
  refuses(/^3: "part silver" stands there twice$/m, ...parts('--- | part gold | part silver | part silver', 'green | 75 | 20 | 5'));
  // A metal that no row has is no part of any of them.
  refuses(/^3: there is no figure under "Copper", so the table draws nothing there: its second line has ---$/m, ...parts('--- | part gold | part silver | part copper', 'green | 75 | 25 | none', 'red | 80 | 20 | none'));
  // The ring of a mixture stands before the name of its row, so a drawing of that cell itself has no place.
  for (const first of ['ring 24 gold', 'bar 0-24 gold']) refuses(/^3: the ring of the parts stands before the first column, so that one draws nothing itself: its second line has ---$/m, 'Karat | Gold | Silver', `${first} | part gold | part silver`, ['18 | 75 | 25']);
});
