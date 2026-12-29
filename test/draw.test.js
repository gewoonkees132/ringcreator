// The drawing on the cut (design document, sections 3.2 "On the drawing" and 17 "The cut
// face"): which sizes it shows and where they lie on the outline, and how the labels keep
// apart. The expected millimetres are worked out here from the proportions of section 14
// and the construction of section 16; those of a detail from sections 27 and 33.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { formatParts } from '../core/describe.js';
import { builtOf } from '../core/details.js';
import { standardProfile } from '../core/library.js';
import { measured, plainTop, sizesOnCut, spread } from '../ui/draw.js';

const library = loadLibrary();
const [en, nl] = ['en', 'nl'].map((language) => JSON.parse(readFileSync(new URL(`../i18n/${language}.json`, import.meta.url), 'utf8')));
const ringWith = (shape, width, thickness) => ({ profile: standardProfile(library, shape), width, thickness, diameter: 17.5 });
const NONE = { type: 'none' };
const builtWith = (shape, width, thickness, { edges = NONE, middle = NONE, surface = { type: 'polished', where: 'between' } }) => builtOf(
  { ...ringWith(shape, width, thickness), edges, middle, surface }, library,
);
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

// --- Details (section 26, "The view"). A Flat band of 5.0 × 1.8 mm, as in section 35.

const flat = (details) => builtWith('flat', 5, 1.8, details);
const GROOVE = { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 };
/** What is written, and from where to where it is measured. */
function saysAndSpans(ring, using, words, [over, beside]) {
  const sizes = measured(ring, using, library, words);
  assert.deepEqual(sizes.map(({ value, name, on }) => [value, name, on]), [over.says, beside.says]);
  near(sizes[0].from.x, over.x[0], 'over, from');
  near(sizes[0].to.x, over.x[1], 'over, to');
  near(sizes[1].from.y, beside.y[0], 'beside, from');
  near(sizes[1].to.y, beside.y[1], 'beside, to');
  return sizes;
}

// --- The depth in use: "two sizes stand beside the cut, one above the other: the depth itself, filled blue, and what it leaves" (section 26, D219).

/** What is said above the cut, and what stands beside it, with where each is measured. */
function depthOf(ring, place, words = en) {
  const [over, ...beside] = measured(ring, `${place}.depth`, library, words);
  return { over: [over.value, over.name, over.on, over.from.x, over.to.x], beside: beside.map(({ value, name, on, from, to }) => [value, name, on, from.x, from.y, to.x, to.y]) };
}
const nearly = (found, expected) => found.flat().forEach((value, k) => (typeof value === 'number' ? near(value, expected.flat()[k], `figure ${k}`) : assert.equal(value, expected.flat()[k])));

test('the depth of a bevel stands at the side: from the upper corner of the plain band to the foot of the slant, and under it the side', () => {
  // Flat, 5.0 × 1.8 mm, 0.8 wide and 0.6 deep.
  const { over, beside } = depthOf(flat({ edges: { type: 'bevel', width: 0.8, depth: 0.6 } }), 'edges');
  nearly(over, ['0.8 mm', 'bevel', false, 1.7, 2.5]);
  nearly(beside, [['0.6 mm', 'depth', true, 2.5, 1.8, 2.5, 1.2], ['1.2 mm', 'side', false, 2.5, 1.2, 2.5, 0]]);
  // On Rounded all round, 4.0 × 1.7 mm, the upper corner lies at 1.088 and 0.464 fits: "On a court of 4.0 × 1.7 mm that is 0.46 mm at the most".
  const round = depthOf(builtWith('court', 4, 1.7, { edges: { type: 'bevel', width: 0.8, depth: 1 } }), 'edges', nl);
  nearly(round.beside, [['0,46 mm', 'diepte', true, 2, 1.088, 2, 0.624], ['0,26 mm', 'zijkant', false, 2, 0.624, 2, 0.374]]); // what the others leave as they are written: 1.70 − 0.61 − 0.46 − 0.37 (D145)
});

test('the depth of a step stands at its wall, and what it leaves is the side, or with raised edges what stays between them', () => {
  const step = (level, depth) => ({ type: 'step', level, width: 0.8, depth });
  const low = depthOf(flat({ edges: step('lowered', 0.45) }), 'edges');
  nearly(low.over, ['0.8 mm', 'lowered edge', false, 1.7, 2.5]);
  nearly(low.beside, [['0.45 mm', 'depth', true, 1.7, 1.8, 1.7, 1.35], ['1.35 mm', 'side', false, 2.5, 1.35, 2.5, 0]]);
  const high = depthOf(flat({ edges: step('raised', 0.6) }), 'edges', nl);
  nearly(high.over, ['0,8 mm', 'verhoogde rand', false, 1.7, 2.5]);
  nearly(high.beside, [['0,6 mm', 'diepte', true, 1.7, 1.8, 1.7, 1.2], ['1,2 mm', 'blijft eronder', false, 1.7, 1.2, 1.7, 0]]);
  // On a dome the wall begins on it: Rounded outside of 5.0 × 1.8 mm, with 1.7 of 2.5 mm from the middle. The dome is 0.99 high.
  const radius = (2.5 ** 2 + 0.99 ** 2) / (2 * 0.99);
  const top = 1.8 - radius + Math.sqrt(radius ** 2 - 1.7 ** 2);
  const [[, , , x, from, , to]] = depthOf(builtWith('d-shape', 5, 1.8, { edges: step('lowered', 0.35) }), 'edges').beside;
  assert.ok(Math.abs(x - 1.7) < 1e-9 && Math.abs(from - top) < 0.002 && Math.abs(from - to - 0.35) < 1e-9, `${x}, ${from} to ${to}, not from ${top}`);
});

test('the depth of a groove stands at the wall where least metal is left, and between raised edges it counts from the lower outside', () => {
  const groove = (depth, place = 0.33) => ({ type: 'groove', width: 0.5, depth, place });
  // At one third of 5.0 mm: 0.85 left of the middle, so from −1.1 to −0.6.
  const one = depthOf(flat({ middle: groove(0.4) }), 'middle');
  nearly(one.over, ['0.5 mm', 'groove', false, -1.1, -0.6]);
  nearly(one.beside, [['0.4 mm', 'depth', true, -1.1, 1.8, -1.1, 1.4], ['1.4 mm', 'left underneath', false, -1.1, 1.4, -1.1, 0]]);
  // Of two grooves the one on the right: at 1.4, out to 1.65.
  nearly(depthOf(flat({ middle: { type: 'grooves', width: 0.5, depth: 0.3 } }), 'middle').beside, [['0.3 mm', 'depth', true, 1.65, 1.8, 1.65, 1.5], ['1.5 mm', 'left underneath', false, 1.65, 1.5, 1.65, 0]]);
  // Between edges raised by 0.5 the outside lies at 1.3, and a groove of 0.5 would leave 0.8 of it.
  const between = flat({ edges: { type: 'step', level: 'raised', width: 0.8, depth: 0.5 }, middle: groove(0.5, 0.5) });
  nearly(depthOf(between, 'middle').beside, [['0.5 mm', 'depth', true, 0.25, 1.3, 0.25, 0.8], ['0.8 mm', 'left underneath', false, 0.25, 0.8, 0.25, 0]]);
});

test('without a slider of a detail in use the drawing measures the width and the thickness', () => {
  for (const [using, isWidth, isThickness] of [[null, false, false], ['width', true, false], ['thickness', false, true], ['dome', false, false]]) {
    saysAndSpans(flat({ middle: GROOVE }), using, en, [
      { says: ['5.0 mm', 'width', isWidth], x: [-2.5, 2.5] }, { says: ['1.8 mm', 'thickness', isThickness], y: [1.8, 0] },
    ]);
  }
});

test('the width of a groove: how wide and how deep it is, and the metal under it', () => {
  // One third of the free outside, here all of it: (0.33 − 0.5) × 5 = −0.85, and 0.25 to either side.
  // As deep as it is wide: 1.8 − 0.5 = 1.3 is left, measured where the floor lies farthest from the middle.
  const groove = (words, size, name, under, rest) => saysAndSpans(flat({ middle: GROOVE }), 'middle.width', words, [
    { says: [size, name, true], x: [-1.1, -0.6] }, { says: [under, rest, false], y: [1.3, 0] },
  ]);
  const [over, beside] = groove(en, '0.5 × 0.5 mm', 'groove', '1.3 mm', 'left underneath');
  groove(nl, '0,5 × 0,5 mm', 'groef', '1,3 mm', 'blijft eronder');
  // It is measured from the surface it is cut into, and down from the floor.
  assert.deepEqual([over.from.y, over.to.y], [1.8, 1.8]);
  near(beside.from.x, -1.1, 'where the metal is measured');
  // A wide one is no deeper than 0.5 (section 33), one of 0.3 as deep as it is wide.
  for (const [width, says, left] of [[1.2, '1.2 × 0.5 mm', '1.3 mm'], [0.3, '0.3 × 0.3 mm', '1.5 mm'], [0.35, '0.35 × 0.35 mm', '1.45 mm']]) {
    assert.deepEqual(measured(flat({ middle: { ...GROOVE, width } }), 'middle.width', library, en).map(({ value }) => value), [says, left]);
  }
});

test('the place of a groove: from the left side of the band to its middle, as its slider says it', () => {
  // 2.5 − 0.85 = 1.65.
  const place = (words, value, name, under, rest) => saysAndSpans(flat({ middle: GROOVE }), 'middle.place', words, [
    { says: [value, name, true], x: [-2.5, -0.85] }, { says: [under, rest, false], y: [1.3, 0] },
  ]);
  place(en, '1.65 mm', 'from the left', '1.3 mm', 'left underneath');
  place(nl, '1,65 mm', 'van links', '1,3 mm', 'blijft eronder');
});

test('two grooves are measured on the right, near what stands beside the cut; a bead line in the middle', () => {
  // At 0.78 of the outside: 0.28 × 5 = 1.4.
  saysAndSpans(flat({ middle: { type: 'grooves', width: 0.5, depth: 0.5 } }), 'middle.width', en, [
    { says: ['0.5 × 0.5 mm', 'two grooves', true], x: [1.15, 1.65] }, { says: ['1.3 mm', 'left underneath', false], y: [1.3, 0] },
  ]);
  // A channel half a bead deep: 1.8 − 0.25 = 1.55.
  saysAndSpans(flat({ middle: { type: 'beads', size: 0.5 } }), 'middle.size', nl, [
    { says: ['0,5 mm', 'rij bolletjes', true], x: [-0.25, 0.25] }, { says: ['1,55 mm', 'blijft eronder', false], y: [1.55, 0] },
  ]);
  saysAndSpans(flat({ middle: { type: 'beads', size: 0.6 } }), 'middle.size', nl, [
    { says: ['0,6 mm', 'rij bolletjes', true], x: [-0.3, 0.3] }, { says: ['1,5 mm', 'blijft eronder', false], y: [1.5, 0] },
  ]);
});

test('an edge is measured on the right, with the side that is left under it', () => {
  const edge = (edges, using, words, over, beside) => saysAndSpans(flat({ edges }), using, words, [over, beside]);
  // A bevel is 0.6 deep: 1.8 − 0.6 = 1.2. A step lies 0.35 lower: 1.45.
  edge({ type: 'bevel', width: 0.8, depth: 0.6 }, 'edges.width', en, { says: ['0.8 mm', 'bevel', true], x: [1.7, 2.5] }, { says: ['1.2 mm', 'side', false], y: [1.2, 0] });
  edge({ type: 'bevel', width: 0.8, depth: 0.6 }, 'edges.width', nl, { says: ['0,8 mm', 'schuine rand', true], x: [1.7, 2.5] }, { says: ['1,2 mm', 'zijkant', false], y: [1.2, 0] });
  edge({ type: 'step', level: 'lowered', width: 1.1, depth: 0.35 }, 'edges.width', nl, { says: ['1,1 mm', 'verlaagde rand', true], x: [1.4, 2.5] }, { says: ['1,45 mm', 'zijkant', false], y: [1.45, 0] });
  // A row of beads begins 0.17 mm from the side and leaves the side as it is.
  edge({ type: 'beads', size: 0.5 }, 'edges.size', en, { says: ['0.5 mm', 'beads', true], x: [1.83, 2.33] }, { says: ['1.8 mm', 'side', false], y: [1.8, 0] });
});

test('the side under a row of beads reads as it does while fine-tuning (D145)', () => {
  // A court of 4.0 × 1.7 mm: 1.7 less 0.61 and 0.37 as they are written, not the 0.714 it is.
  const ring = builtWith('court', 4, 1.7, { edges: { type: 'beads', size: 0.5 } });
  assert.equal(formatParts(sizesOnCut(ring, library), en).side, '0.72');
  assert.equal(measured(ring, 'edges.size', library, en)[1].value, '0.72 mm');
});

test('a size is measured from the metal that is there', () => {
  // Up to the side of the band: with a bevel that ends 0.6 lower, with a step 0.35.
  for (const [edges, y] of [[{ type: 'bevel', width: 0.8, depth: 0.6 }, 1.2], [{ type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, 1.45]]) {
    near(measured(flat({ edges }), 'edges.width', library, en)[0].to.y, y, `${edges.type}: its outer end`);
    near(measured(flat({ edges, middle: GROOVE }), 'middle.place', library, en)[0].from.y, y, `${edges.type}: the left side of the band`);
  }
  // Beads from the foot of the ball: 1.8 − 0.25.
  near(measured(flat({ middle: { type: 'beads', size: 0.5 } }), 'middle.size', library, en)[0].from.y, 1.55, 'a bead');
});

test('on a curved band the metal and the side are measured between the curves', () => {
  // A court of 5.0 × 1.7 mm: dome 0.612, inside curve 0.374, so the side runs from 0.374 to 1.088, and a step
  // takes 0.35 of it: up to 0.738. Written it is what the others leave (D145): 1.70 − 0.61 − 0.37 − 0.35 = 0.37.
  saysAndSpans(builtWith('court', 5, 1.7, { edges: { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 } }), 'edges.width', en, [
    { says: ['0.8 mm', 'lowered edge', true], x: [1.7, 2.5] }, { says: ['0.37 mm', 'side', false], y: [0.738, 0.374] },
  ]);
  // The outside is an arc through (2.5, 1.088) and (0, 1.7), the inside one through (2.5, 0.374) and (0, 0). What either
  // rises or falls at x from the middle: R − √(R² − x²), with R = (2.5² + h²) / 2h.
  const bend = (h, x) => { const R = (6.25 + h * h) / (2 * h); return R - Math.sqrt(R * R - x * x); };
  // The floor of a bead line of 0.5 ends 0.55 × 0.5 = 0.275 from the middle, and lies 0.25 deep.
  const under = 1.7 - bend(0.612, 0.275) - bend(0.374, 0.275) - 0.25;
  const [, { from, to, value }] = measured(builtWith('court', 5, 1.7, { middle: { type: 'beads', size: 0.5 } }), 'middle.size', library, en);
  assert.equal(value, '1.44 mm');
  // The outline is a row of straight pieces, 5 / 24 = 0.21 mm long: at most 0.21² / 8R = 0.001 mm off an arc of 5.4 mm.
  assert.ok(Math.abs(from.y - to.y - under) < 2e-3 && Math.abs(to.y - bend(0.374, 0.275)) < 1e-3, `${from.y} to ${to.y}`);
});

const RAISED = { type: 'step', level: 'raised', width: 0.8, depth: 0.35 };
/** How far an arc over a band of this half width, h high in the middle, has come down at x: R − √(R² − x²), with R = (half² + h²) / 2h. */
const bend = (half, h, x) => { const R = (half * half + h * h) / (2 * h); return R - Math.sqrt(R * R - x * x); };

test('a raised edge is measured on the plain band, with the metal left between the two edges at its thinnest place (section 26)', () => {
  // 0.35 lower between them: 1.8 − 0.35 = 1.45, from the wall at 2.5 − 0.8 = 1.7. The top of the edge does not come down.
  const edge = (words, value, name, under, rest) => saysAndSpans(flat({ edges: RAISED }), 'edges.width', words, [
    { says: [value, name, true], x: [1.7, 2.5] }, { says: [under, rest, false], y: [1.45, 0] },
  ]);
  const [over, beside] = edge(en, '0.8 mm', 'raised edge', '1.45 mm', 'left underneath');
  edge(nl, '0,8 mm', 'verhoogde rand', '1,45 mm', 'blijft eronder');
  assert.deepEqual([over.from.y, over.to.y], [1.8, 1.8]);
  near(beside.from.x, 1.7, 'where the metal is measured');

  // Rounded all round, 4.0 × 1.8 mm: dome 0.36 × 1.8 = 0.648, inside curve 0.22 × 1.8 = 0.396. At 2 − 0.8 = 1.2 from the middle both have
  // taken their share, and 0.35 comes off.
  const under = 1.8 - bend(2, 0.648, 1.2) - bend(2, 0.396, 1.2) - 0.35;
  const [, { from, to, value }] = measured(builtWith('court', 4, 1.8, { edges: RAISED }), 'edges.width', library, en);
  assert.ok(Math.abs(from.y - to.y - under) < 2e-3 && Math.abs(to.y - bend(2, 0.396, 1.2)) < 1e-3, `${from.y} to ${to.y}, not ${under}`);
  assert.equal(value, `${Math.round(under * 100) / 100} mm`);
  near(from.x, 1.2, 'where the metal of a court is measured');

  // Under hammering 0.12 mm less, below the deepest dent (D218): 1.33.
  const hammered = flat({ edges: RAISED, surface: { type: 'hammered', size: 1.25, where: 'between' } });
  assert.deepEqual(measured(hammered, 'edges.width', library, en).map((size) => size.value), ['0.8 mm', '1.33 mm']);
});

test('between raised edges the sizes of a line count from the lower outside', () => {
  // The floor of a groove of 0.5 lies at 1.8 − 0.35 − 0.5 = 0.95.
  const middle = { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 };
  const [over] = saysAndSpans(flat({ edges: RAISED, middle }), 'middle.width', en, [
    { says: ['0.5 × 0.5 mm', 'groove', true], x: [-0.25, 0.25] }, { says: ['0.95 mm', 'left underneath', false], y: [0.95, 0] },
  ]);
  [over.from.y, over.to.y].forEach((y) => near(y, 1.45, 'the groove'));
  // Its place runs from the side of the band, where the edge stands as high as it did.
  const [place] = measured(flat({ edges: RAISED, middle }), 'middle.place', library, en);
  near(place.from.y, 1.8, 'the side of the band');
  near(place.to.y, 1.45, 'the middle of the groove');
  // Beads from the foot of the ball: 0.25 under that.
  near(measured(flat({ edges: RAISED, middle: { type: 'beads', size: 0.5 } }), 'middle.size', library, en)[0].from.y, 1.2, 'a bead');
});

test('with a raised edge the plain band goes on over what is cut away, from wall to wall, and with no other edge (D217)', () => {
  for (const edges of [NONE, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, { type: 'bevel', width: 0.8, depth: 0.6 }, { type: 'beads', size: 0.5 }]) assert.deepEqual(plainTop(flat({ edges }), library), []);
  // A step that is left off has nothing cut away: 1.0 mm is too thin for it.
  assert.deepEqual(plainTop(builtWith('flat', 5, 1, { edges: RAISED }), library), []);
  for (const { x, y } of plainTop(flat({ edges: RAISED }), library)) assert.ok(Math.abs(x) < 1.7 + 1e-9 && Math.abs(y - 1.8) < 1e-9);
  const line = plainTop(builtWith('court', 4, 1.8, { edges: RAISED }), library);
  near(line[0].x, -1.2, 'the left wall');
  near(line.at(-1).x, 1.2, 'the right wall');
  for (const { x, y } of line) assert.ok(Math.abs(y - (1.8 - bend(2, 0.648, Math.abs(x)))) < 2e-3, `${x}, ${y}`);
  // The thickness ends on it.
  const [, thickness] = measured(builtWith('court', 4, 1.8, { edges: RAISED }), 'thickness', library, en);
  const top = line.find(({ x }) => x === thickness.from.x);
  assert.ok(Math.abs(top.y - thickness.from.y) < 1e-9 && thickness.from.y === 1.8);
  // And the ridge of a Ridge is on it.
  assert.ok(plainTop(builtWith('knife-edge', 4, 3, { edges: RAISED }), library).some(({ x, y }) => x === 0 && y > 2.9));
});

test('the drawing gives what is built', () => {
  // Beads of 0.5 on a band of 3.0 mm take 0.17 + 0.25 + 0.95 × 0.5 = 0.895 on either side, which leaves 1.21 mm: with 0.3 mm
  // beside the groove on both sides 0.61, so 0.6 in steps of 0.05.
  const ring = builtWith('flat', 3, 1.8, { edges: { type: 'beads', size: 0.5 }, middle: { type: 'groove', width: 1.2, depth: 0.5, place: 0.5 } });
  assert.equal(measured(ring, 'middle.width', library, en)[0].value, '0.6 × 0.5 mm');
});

test('when the detail is gone while its slider still counts as in use, the width and the thickness are back', () => {
  for (const using of ['middle.width', 'middle.place', 'edges.size']) {
    assert.deepEqual(measured(flat({}), using, library, en).map(({ name, on }) => [name, on]), [['width', false], ['thickness', false]]);
  }
  // A card that has no such setting: two grooves have their places from the library.
  assert.equal(measured(flat({ middle: { type: 'grooves', width: 0.5, depth: 0.5 } }), 'middle.place', library, en)[0].name, 'width');
});

test('while fine-tuning, the R points at an edge that is there', () => {
  const at = (shape, width, thickness, edges) => sizesOnCut(builtWith(shape, width, thickness, { edges }), library).rounding;
  const close = ({ x, y, value }, corner, what) => assert.ok(Math.hypot(x - corner[0], y - corner[1]) < value, `${what}: ${x}, ${y}`);
  // Flat, 5.0 × 1.8: its outside edge on the left is at (−2.5, 1.8).
  close(at('flat', 5, 1.8, NONE), [-2.5, 1.8], 'plain');
  // A step lowers it by 0.35 and leaves it its rounding (section 33).
  close(at('flat', 5, 1.8, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }), [-2.5, 1.45], 'step');
  // A raised one keeps the outside of the plain band.
  close(at('flat', 5, 1.8, { type: 'step', level: 'raised', width: 0.8, depth: 0.35 }), [-2.5, 1.8], 'raised');
  // A bevel takes it away and beads break it up: the inside edge does not change.
  for (const edges of [{ type: 'bevel', width: 0.8, depth: 0.6 }, { type: 'beads', size: 0.5 }]) close(at('flat', 5, 1.8, edges), [-2.5, 0], edges.type);
  // On a court the inside edge lies at 0.22 × 1.7 = 0.374.
  close(at('court', 4, 1.7, { type: 'bevel', width: 0.8, depth: 0.6 }), [-2, 0.374], 'court');
  // Flat with a soft inside, 2.5 × 2.8 mm with 0.1 × 2.8 = 0.28 of curve: the side is 2.52 mm, a little more than the outside is wide, so the
  // inside edge has more room for its rounding (section 16) and the R points there. A step leaves that edge where it is.
  const tall = { ...ringWith('flat-court', 2.5, 2.8), edges: { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, middle: NONE, surface: { type: 'polished' } };
  tall.profile = { ...tall.profile, inside: 0.1 };
  const { x, y, value } = sizesOnCut(builtOf(tall, library), library).rounding;
  assert.ok(x > -1.25 && x < -1.25 + value && y > 0.28 && y < 0.28 + value, `tall: ${x}, ${y}`);
});
