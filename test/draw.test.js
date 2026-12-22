// The drawing on the cut (design document, sections 3.2 "On the drawing" and 17 "The cut
// face"): which sizes it shows and where they lie on the outline, and how the labels keep
// apart. The expected millimetres are worked out here from the proportions of section 14
// and the construction of section 16.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { formatParts } from '../core/describe.js';
import { standardProfile } from '../core/library.js';
import { sizesOnCut, spread } from '../ui/draw.js';

const library = loadLibrary();
const en = JSON.parse(readFileSync(new URL('../i18n/en.json', import.meta.url), 'utf8'));
const ringWith = (shape, width, thickness) => ({ profile: standardProfile(library, shape), width, thickness, diameter: 17.5 });
const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 1e-9, `${what}: ${actual}, not ${expected}`);
const rowsNear = (rows, expected) => {
  assert.deepEqual(rows.map((row) => row.key), expected.map(([key]) => key));
  expected.forEach(([key, from, to], index) => {
    near(rows[index].from, from, `${key} from`);
    near(rows[index].to, to, `${key} to`);
  });
};

test('court of 4.0 × 1.7 mm: dome, side and inside curve stand on each other and fill the thickness', () => {
  const { width, thickness, rows, rounding } = sizesOnCut(ringWith('court', 4, 1.7), library);
  assert.equal(width, 4);
  assert.equal(thickness, 1.7);
  // Dome 0.36 × 1.7 = 0.612, inside 0.22 × 1.7 = 0.374, and the side is what is left: 0.714.
  rowsNear(rows, [['dome', 1.088, 1.7], ['side', 0.374, 1.088], ['inside', 0, 0.374]]);
  // The shorter part at every corner is the side: c = 0.45 × 0.714 = 0.3213, r = 0.02 + 0.6 × (c − 0.02).
  near(rounding.value, 0.02 + 0.6 * (0.45 * 0.714 - 0.02), 'R');
});

test('the R points at the edge on the left, at the outside where all four are alike', () => {
  const { rounding } = sizesOnCut(ringWith('court', 4, 1.7), library);
  // The rounded corner lies within r of the sharp one at (−2, 1.088).
  assert.ok(rounding.x > -2 && rounding.x < -2 + rounding.value, `x ${rounding.x}`);
  assert.ok(Math.abs(rounding.y - 1.088) < rounding.value, `y ${rounding.y}`);
});

test('a size the shape does not have is not drawn', () => {
  // D-shape of 3.0 × 1.7 mm: dome 0.55 × 1.7 = 0.935, no inside curve.
  rowsNear(sizesOnCut(ringWith('d-shape', 3, 1.7), library).rows, [['dome', 0.765, 1.7], ['side', 0, 0.765]]);
  // Flat: the side is the whole thickness.
  rowsNear(sizesOnCut(ringWith('flat', 5, 1.6), library).rows, [['side', 0, 1.6]]);
});

test('on the Ridge shape the dome is called ridge', () => {
  // 4.0 × 2.0 mm: ridge 0.62 × 2 = 1.24, inside 0.14 × 2 = 0.28.
  rowsNear(sizesOnCut(ringWith('knife-edge', 4, 2), library).rows, [['ridge', 0.76, 2], ['side', 0.28, 0.76], ['inside', 0, 0.28]]);
});

test('every row says which part of the band it is, for its figure and its slider; the word can be another', () => {
  const parts = (shape) => sizesOnCut(ringWith(shape, 4, 2), library).rows.map((row) => [row.part, row.key]);
  assert.deepEqual(parts('court'), [['dome', 'dome'], ['side', 'side'], ['inside', 'inside']]);
  assert.deepEqual(parts('knife-edge'), [['dome', 'ridge'], ['side', 'side'], ['inside', 'inside']]);
});

test('the figures beside the cut add up to the thickness (D145)', () => {
  const written = (shape, width, thickness) => formatParts(sizesOnCut(ringWith(shape, width, thickness), library), en);
  // High dome of 4.0 × 2.0 mm, held at 1.75 (D112). Classic of 4.0 × 1.7 mm: 0.61 + 0.72 + 0.37.
  assert.deepEqual(written('half-round', 4, 2), { dome: '1.75', side: '0.25', inside: '0.0' });
  assert.deepEqual(written('court', 4, 1.7), { dome: '0.61', side: '0.72', inside: '0.37' });
});

test('a curve held at half the width is drawn as built', () => {
  // High dome of 2.0 × 1.5 mm: 0.90 × 1.5 = 1.35 is held at 1.0; the side is 0.5.
  rowsNear(sizesOnCut(ringWith('half-round', 2, 1.5), library).rows, [['dome', 0.5, 1.5], ['side', 0, 0.5]]);
});

test('a dome that gives way to the side is drawn as built', () => {
  // Bold, a High dome of 6.0 × 2.3 mm: 0.90 × 2.3 = 2.07 would leave 0.23 mm of side; it keeps 0.25 (D112).
  rowsNear(sizesOnCut(ringWith('half-round', 6, 2.3), library).rows, [['dome', 0.25, 2.3], ['side', 0, 0.25]]);
});

test('labels that would touch move apart about their middle, and keep their order', () => {
  assert.deepEqual(spread([10, 50, 90], 20), [10, 50, 90]);
  // 10, 14 and 18 with 20 between them: about their middle, 14.
  assert.deepEqual(spread([10, 14, 18], 20), [-6, 14, 34]);
  // Two that touch, and a third that the first two then push along: (0 + 10 + 25) / 3 is their middle.
  const pushed = spread([0, 10, 25], 20);
  near(pushed[1], 35 / 3, 'middle');
  near(pushed[1] - pushed[0], 20, 'first gap');
  near(pushed[2] - pushed[1], 20, 'second gap');
  assert.deepEqual(spread([], 20), []);
});
