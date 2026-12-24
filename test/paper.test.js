// The letters of the title on the sheet (ui/paper.js): as large as they may be with the title on two lines.
// Every letter here is half as wide as it is high, so that a column of 10 holds 20 letters of size 1.
// And what print.css may ask of a browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lettersFor } from '../ui/paper.js';

const measure = (text) => text.length / 2;
const sizeOf = (text) => Number(lettersFor(text, { size: 1, column: 10, lines: 2 }, measure).toFixed(2));

test('the letters of a title: as asked for while it takes two lines, and smaller where a long name moves to a third', () => {
  assert.equal(sizeOf('Wedding bands'), 1);
  // 12 letters, and 12 + 1 + 7 = 20 on the second line.
  assert.equal(sizeOf('aaaaaaaaaaaa bbbbbbbbbbbb ccccccc'), 1);
  // One more: 21 letters fit from 10 / 10.5 = 0.952 down, which is 0.95 in steps of 0.05.
  assert.equal(sizeOf('aaaaaaaaaaaa bbbbbbbbbbbb cccccccc'), 0.95);
  // 10, 16 and 6 letters: three lines of size 1. The last two on one line are 23 letters: 10 / 11.5 = 0.870.
  assert.equal(sizeOf('aaaaaaaaaa bbbbbbbbbbbbbbbb cccccc'), 0.85);
  // 10 + 1 + 9 = 20 letters on both lines: the space at the end of the first takes no room.
  assert.equal(sizeOf('aaaaaaaaaa bbbbbbbbb cccccccccc ddddddddd'), 1);
  // A word of 24 letters is not broken: 10 / 12 = 0.833.
  assert.equal(sizeOf('bbbbbbbbbbbbbbbbbbbbbbbb'), 0.8);
});

test('a name breaks after a line between two letters, as a browser breaks it, and not before a figure', () => {
  // 9 + 1 + 10 = 20 letters with the line, then 12.
  assert.equal(sizeOf('aaaaaaaaa bbbbbbbbb-cccccccccccc'), 1);
  // Kept whole the second line is 22 letters: 10 / 11 = 0.909.
  assert.equal(sizeOf('aaaaaaaaa bbbbbbbbb-222222222222'), 0.9);
  // A line in front of a word stays with it: 21 letters.
  assert.equal(sizeOf('aaaaaaaaaaaaaaaaaa -bbbbbbbbbbbbbbbbbbbb'), 0.95);
});

test('the styles on paper hold in the oldest browsers of the baseline: Chrome 103 and Firefox 114 (D89)', () => {
  const css = readFileSync(new URL('../print.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
  // They do not know `:has()` and leave out every rule with it: a full page 2 would lose its foot.
  assert.deepEqual([...css.matchAll(/[^{}]*:has\([^{}]*/g)].map(([rule]) => rule.trim()), []);
  // Chrome up to 116 does not know `subgrid` and leaves out the declaration it stands in, so nothing else may be in that one.
  const withSubgrid = [...css.matchAll(/(?<=[;{])[^;{}:]+:([^;{}]*\bsubgrid\b[^;{}]*)/g)].map(([, value]) => value.trim());
  assert.deepEqual(withSubgrid, withSubgrid.map(() => 'subgrid'));
});
