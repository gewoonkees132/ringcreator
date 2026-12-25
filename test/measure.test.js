// Volume, weight and the sizes of the band (design document, section 16 "Weight" and the
// reference numbers of sections 20 and 33). The reference volumes are the document's; the
// rest is worked out here by hand.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { standardProfile } from '../core/library.js';
import { firstDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { priceRings, weightOf } from '../core/price.js';
import { buildOutline, ringOf } from '../core/profile.js';
import { outlineArea, outlineVolume, ringVolume, ringSizes } from '../core/measure.js';

const library = loadLibrary();
const PI = Math.PI;
const ring = (type, width, thickness, diameter, tuning = {}) => ({
  profile: { ...standardProfile(library, type), ...tuning }, width, thickness, diameter,
});
const near = (actual, expected, tolerance, message) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected} within ${tolerance}`,
);
/** A hand-made outline: the corners of a polygon, anticlockwise. */
const polygon = (...corners) => ({ count: corners.length, points: Float64Array.from(corners.flat()) });

// ── The formula ─────────────────────────────────────────────────────────────

test('the area of an outline', () => {
  near(outlineArea(polygon([2, 0], [2, 1.5], [-2, 1.5], [-2, 0])), 6, 1e-12);
  near(outlineArea(polygon([0, 0], [3, 0], [0, 3])), 4.5, 1e-12);
});

test('the volume is the area × 2π × the distance of the area centroid from the axis', () => {
  // A band of 4 × 1.5 mm with square corners at an inside diameter of 17.5 mm:
  // π × ((r + T)² − r²) × W, with r = 8.75.
  const square = polygon([2, 0], [2, 1.5], [-2, 1.5], [-2, 0]);
  near(outlineVolume(square, 17.5), PI * (10.25 ** 2 - 8.75 ** 2) * 4, 1e-9);
  // A triangle (0, 0), (3, 0), (0, 3): area 4.5, centroid at a third of its height, y = 1.
  near(outlineVolume(polygon([0, 0], [3, 0], [0, 3]), 20), 4.5 * 2 * PI * (10 + 1), 1e-9);
});

test('it is the centroid of the polygon, not the mean of its points', () => {
  // The same square with four more points on its lower edge: the mean of the points moves
  // down, the solid does not change.
  const crowded = polygon([-1, 0], [0, 0], [1, 0], [1.5, 0], [2, 0], [2, 1.5], [-2, 1.5], [-2, 0]);
  near(outlineVolume(crowded, 17.5), PI * (10.25 ** 2 - 8.75 ** 2) * 4, 1e-9);
});

// ── The reference numbers of sections 20 and 33 ─────────────────────────────

const REFERENCE = [
  // name, shape, width of ring A, of ring B, thickness, volume of ring A at 17.5 mm, of ring B at 20.0 mm
  ['Classic', 'court', 4, 4, 1.7, 330.44, 373.60],
  ['Slim', 'court', 2.5, 2.5, 1.5, 181.42, 205.35],
  ['Flat', 'flat', 5, 5, 1.6, 478.97, 541.66],
  ['Soft', 'd-shape', 3, 5, 1.7, 255.63, 472.33],
  // With the 0.25 mm of side of D112; before that 633.21 and 714.76.
  ['Bold', 'half-round', 6, 6, 2.3, 634.41, 716.11],
  ['Ridge', 'knife-edge', 4, 4, 2, 310.05, 350.68],
  // The plain bands of the five starting designs of M2 (section 33).
  ['Edge', 'flat', 5, 5, 1.8, 544.36, 614.87],
  ['Sand', 'flat', 4, 4, 1.6, 382.96, 433.09],
  ['Heirloom', 'd-shape', 4, 4, 1.8, 358.26, 405.26],
  ['Hammered', 'court', 4, 6, 2, 395.52, 666.85],
  ['Sparkle', 'half-round', 3, 3, 2, 303.50, 342.93],
  // Two rings the pairs do not cover, at the standard fine-tuning.
  ['a flat court of 4.0 × 1.7 mm', 'flat-court', 4, 4, 1.7, 376.46, 425.15],
  ['a half-round of 2.0 × 1.5 mm', 'half-round', 2, 2, 1.5, 151.43, 171.54],
];

test('the exact volumes of sections 20 and 33, within 0.02 mm³', () => {
  for (const [name, type, widthA, widthB, thickness, volumeA, volumeB] of REFERENCE) {
    near(ringVolume(ring(type, widthA, thickness, 17.5), library), volumeA, 0.02, `${name}, ring A:`);
    near(ringVolume(ring(type, widthB, thickness, 20), library), volumeB, 0.02, `${name}, ring B:`);
  }
});

test('the eight starting pairs as the operations make them give the same volumes', () => {
  for (const { id } of library.designs.designs) {
    const [name, , , , , volumeA, volumeB] = REFERENCE.find(([each]) => each.toLowerCase() === id);
    const { design } = applyOperation(firstDesign(library), 'startFrom', { design: id }, library);
    near(ringVolume(ringOf(design, 0), library), volumeA, 0.02, `${name}, ring A:`);
    near(ringVolume(ringOf(design, 1), library), volumeB, 0.02, `${name}, ring B:`);
  }
});

test('a flat band with the crispest edges against π × ((r + T)² − r²) × W, within 0.1 %', () => {
  for (const [width, thickness, diameter] of [[5, 1.6, 17.5], [1.5, 0.8, 14], [10, 3, 24], [4, 2, 20]]) {
    const r = diameter / 2;
    const formula = PI * ((r + thickness) ** 2 - r ** 2) * width;
    const volume = ringVolume(ring('flat', width, thickness, diameter, { edge: 0 }), library);
    assert.ok(volume < formula, 'rounding an edge takes metal away');
    assert.ok(Math.abs(volume / formula - 1) < 0.001, `${width} × ${thickness} at ${diameter}: ${volume} against ${formula}`);
  }
});

test('the Classic pair weighs 9.65 g in yellow gold of 14 karat, before rounding', () => {
  const design = firstDesign(library);
  const grams = weightOf(ringVolume(ringOf(design, 0), library), 'gold-yellow-14k', library)
    + weightOf(ringVolume(ringOf(design, 1), library), 'gold-yellow-14k', library);
  near(grams, 9.65, 0.005);
});

test('sections 3.5 and 13: ring B at 5.0 mm wide is ≈ €490, and the pair ≈ €840', () => {
  // The pair of the mockups: the Classic pair with ring B 5 mm wide, at gold €109.47 per gram.
  const { design } = applyOperation(firstDesign(library), 'overrideRing', { ring: 1, property: 'width', value: 5 }, library);
  // The price is written here: the file that ships with the app moves with the market.
  const prices = { perGram: { au: 109.47 } };
  const priced = priceRings([0, 1].map((index) => ({
    volume: ringVolume(ringOf(design, index), library), metal: 'gold-yellow-14k',
  })), prices, library);
  assert.equal(priced.rings[1].value, 490);
  assert.equal(priced.value, 840);
});

test('the volume is that of the 96-point outline', () => {
  const r = ring('court', 4, 1.7, 17.5);
  assert.equal(ringVolume(r, library), outlineVolume(buildOutline(r, 'rest', library), 17.5));
  assert.notEqual(ringVolume(r, library), outlineVolume(buildOutline(r, 'drag', library), 17.5));
});

// ── The sizes on the drawing (section 3.2, "On the drawing") ────────────────

test('dome, side, inside curve and R of the Classic ring', () => {
  const sizes = ringSizes(ring('court', 4, 1.7, 17.5), library);
  assert.equal(sizes.width, 4);
  assert.equal(sizes.thickness, 1.7);
  near(sizes.dome, 0.612, 1e-12); // 0.36 × 1.7
  near(sizes.inside, 0.374, 1e-12); // 0.22 × 1.7
  near(sizes.side, 0.714, 1e-12); // the thickness less the dome and the inside curve
  near(sizes.rounding, 0.20078, 1e-9); // 0.02 + 0.6 × (0.45 × 0.714 − 0.02)
  assert.equal(sizes.ridge, false);
});

test('a curve that is held at half the width is drawn as built', () => {
  const sizes = ringSizes(ring('half-round', 2, 1.5, 17.5), library);
  assert.equal(sizes.dome, 1);
  near(sizes.side, 0.5, 1e-12);
  assert.equal(sizes.inside, 0);
});

test('a dome that gives way to the side is drawn as built, with a side of 0.25 mm and not a hair less', () => {
  // Bold, 6.0 × 2.3 mm: its side is the shorter part at every corner, so R = 0.02 + 0.6 × (0.45 × 0.25 − 0.02).
  const bold = ringSizes(ring('half-round', 6, 2.3, 17.5), library);
  near(bold.dome, 2.05, 1e-12);
  assert.equal(bold.side, 0.25);
  near(bold.rounding, 0.0755, 1e-12);
  // Taken as what is left of the thickness, the side of this court would be 0.24999999999999994,
  // which the drawing writes as 0.2 and not as 0.3.
  assert.equal(ringSizes(ring('court', 6, 1.2, 17.5, { dome: 0.55, inside: 0.35 }), library).side, 0.25);
});

test('on the Ridge the dome is the ridge, and where the four corners differ R is the largest', () => {
  const ridge = ringSizes(ring('knife-edge', 4, 2, 17.5), library);
  assert.equal(ridge.ridge, true);
  near(ridge.dome, 1.24, 1e-12);
  // A flat court of 1.5 × 3.0, inside 0.1, edges 0.3 (see test/profile.test.js): the corners
  // on the inside arc are rounded further than those on the flat outside.
  const r = ring('flat-court', 1.5, 3, 17.5, { inside: 0.1, edge: 0.3 });
  const outline = buildOutline(r, 'rest', library);
  assert.ok(outline.rounding[0] > outline.rounding[1]);
  assert.equal(ringSizes(r, library).rounding, outline.rounding[0]);
});
