// Tests of core/suggest.js. Every expected value comes from the design document (sections 3.1,
// 3.3, 3.5, 13, 14, 15) or from a calculation written out beside it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, copyOf } from './helpers/library.js';
import {
  suggestThickness,
  recommendedThickness,
  thicknessStops,
  recommendedWidth,
  recommendedWidthForSize,
  sameLookWidth,
  sameLookOffer,
  recommendedTuning,
  tuningCap,
  widthClass,
  thicknessClass,
} from '../core/suggest.js';

const library = loadLibrary();

test('suggestThickness: the examples of section 3.1 and 3.3', () => {
  // court 1.3 + 0.1 * 4 = 1.7
  assert.equal(suggestThickness('court', 4, library), 1.7);
  // Slim: court 2.5 mm: 1.3 + 0.25 = 1.55, a half rounds up: 1.6
  assert.equal(suggestThickness('court', 2.5, library), 1.6);
  // Flat: flat 5.0 mm: 1.4 + 0.25 = 1.65 -> 1.7
  assert.equal(suggestThickness('flat', 5, library), 1.7);
  // Bold: half-round 6.0 mm: 0.9 + 1.5 = 2.4
  assert.equal(suggestThickness('half-round', 6, library), 2.4);
  // Ridge: knife-edge 4.0 mm: 1.2 + 0.8 = 2.0
  assert.equal(suggestThickness('knife-edge', 4, library), 2.0);
  // Soft: D-shape 3.0: 1.2 + 0.3 = 1.5; 5.0: 1.2 + 0.5 = 1.7
  assert.equal(suggestThickness('d-shape', 3, library), 1.5);
  assert.equal(suggestThickness('d-shape', 5, library), 1.7);
});

test('suggestThickness: kept within 1.5 and 3.0', () => {
  // flat court 1.5 mm: 1.4 + 0.075 = 1.475 -> 1.5 (also on the floor)
  assert.equal(suggestThickness('flat-court', 1.5, library), 1.5);
  // d-shape 1.5 mm: 1.2 + 0.15 = 1.35 -> 1.4, below 1.5, raised to 1.5
  assert.equal(suggestThickness('d-shape', 1.5, library), 1.5);
  // half-round 10 mm: 0.9 + 2.5 = 3.4, cut to 3.0
  assert.equal(suggestThickness('half-round', 10, library), 3.0);
});

test('suggestThickness: widths typed between slider steps', () => {
  // court 4.3: 1.3 + 0.43 = 1.73 -> 1.7
  assert.equal(suggestThickness('court', 4.3, library), 1.7);
  // flat 4.3: 1.4 + 0.215 = 1.615 -> 1.6
  assert.equal(suggestThickness('flat', 4.3, library), 1.6);
});

test('suggestThickness: an unknown shape is a RangeError naming it', () => {
  assert.throws(() => suggestThickness('oval', 4, library), (e) => e instanceof RangeError && /oval/.test(e.message));
});

test('suggestThickness: a tuned formula is picked up', () => {
  const tuned = copyOf(library);
  tuned.profiles.find((p) => p.id === 'court').thickness = { base: 1.5, perWidth: 0.1 };
  // 1.5 + 0.4 = 1.9
  assert.equal(suggestThickness('court', 4, tuned), 1.9);
  const wide = copyOf(library);
  wide.rules.suggestion.max = 2.5;
  // half-round 10 mm: 3.4 cut to 2.5
  assert.equal(suggestThickness('half-round', 10, wide), 2.5);
});

test('recommendedThickness', () => {
  assert.deepEqual(recommendedThickness('court', 4, library), { min: 1.5, max: 2.0 });
  // half-round 10 mm: 3.0 + 0.3 = 3.3, at most 3.0
  assert.deepEqual(recommendedThickness('half-round', 10, library), { min: 1.5, max: 3.0 });
  // d-shape 3 mm: 1.5 + 0.3 = 1.8
  assert.deepEqual(recommendedThickness('d-shape', 3, library), { min: 1.5, max: 1.8 });
});

test('thicknessStops', () => {
  assert.deepEqual(thicknessStops('court', 4, library), [
    { id: 'slim', value: 1.5 },
    { id: 'comfortable', value: 1.7 },
    { id: 'substantial', value: 2.0 },
  ]);
  // d-shape 3 mm: suggestion 1.5 equals the bottom: Slim is left out
  assert.deepEqual(thicknessStops('d-shape', 3, library), [
    { id: 'comfortable', value: 1.5 },
    { id: 'substantial', value: 1.8 },
  ]);
  // half-round 10 mm: suggestion 3.0 equals the top: Substantial is left out
  assert.deepEqual(thicknessStops('half-round', 10, library), [
    { id: 'slim', value: 1.5 },
    { id: 'comfortable', value: 3.0 },
  ]);
});

test('recommendedWidth', () => {
  assert.deepEqual(recommendedWidth(library), { min: 3, max: 6 });
  const tuned = copyOf(library);
  tuned.rules.width.recommended = { min: 2.5, max: 7 };
  assert.deepEqual(recommendedWidth(tuned), { min: 2.5, max: 7 });
});

test('recommendedWidthForSize', () => {
  // 17.5: 0.16 * 17.5 = 2.8 -> 3.0; 0.32 * 17.5 = 5.6 -> 5.5
  assert.deepEqual(recommendedWidthForSize(17.5, library), { min: 3.0, max: 5.5 });
  // 20.0: 3.2 -> 3.0; 6.4 -> 6.5
  assert.deepEqual(recommendedWidthForSize(20, library), { min: 3.0, max: 6.5 });
  // 15.63: 0.16 * 15.63 = 2.5008 -> 2.5; 0.32 * 15.63 = 5.0016 -> 5.0
  assert.deepEqual(recommendedWidthForSize(15.63, library), { min: 2.5, max: 5.0 });
});

test('recommendedWidthForSize: an exact half goes up', () => {
  const tuned = copyOf(library);
  tuned.rules.widthForSize.min = 0.25; // 0.25 * 18 = 4.5; 0.25 * 19 = 4.75, midway between 4.5 and 5.0
  assert.equal(recommendedWidthForSize(19, tuned).min, 5.0);
  assert.equal(recommendedWidthForSize(18, tuned).min, 4.5);
});

test('sameLookWidth: the examples of section 3.5', () => {
  // 4.0 * 20.0 / 17.5 = 4.571 -> 4.5
  assert.equal(sameLookWidth(4, 17.5, 20, library), 4.5);
  // 5.0 * 17.5 / 20.0 = 4.375 -> 4.5
  assert.equal(sameLookWidth(5, 20, 17.5, library), 4.5);
});

test('sameLookWidth: kept within 1.5 and 10.0', () => {
  // 1.5 * 15 / 20 = 1.125 -> 1.0, raised to 1.5
  assert.equal(sameLookWidth(1.5, 20, 15, library), 1.5);
  // 10 * 20 / 17.5 = 11.43 -> 11.5, cut to 10.0
  assert.equal(sameLookWidth(10, 17.5, 20, library), 10.0);
});

test('sameLookWidth: a half rounds up', () => {
  // 3.0 * 15 / 20 = 2.25 -> 2.5 (2.25 / 0.5 = 4.5 steps, half up -> 5 steps)
  assert.equal(sameLookWidth(3, 20, 15, library), 2.5);
});

test('recommendedTuning', () => {
  // court dome 0.36 in 0.20-0.55: a fifth of 0.35 is 0.07: 0.29-0.43
  assert.deepEqual(recommendedTuning('court', 'dome', library), { min: 0.29, max: 0.43 });
  // half-round dome 0.90 in 0.75-0.90: a fifth of 0.15 is 0.03: 0.87-0.93 cut off at 0.90
  assert.deepEqual(recommendedTuning('half-round', 'dome', library), { min: 0.87, max: 0.9 });
  // flat edge 0.20 in 0-1: 0-0.40 (0.20 - 0.20 = 0)
  assert.deepEqual(recommendedTuning('flat', 'edge', library), { min: 0, max: 0.4 });
  // flat has no dome
  assert.equal(recommendedTuning('flat', 'dome', library), null);
});

test('recommendedTuning: errors and tuned values', () => {
  assert.throws(() => recommendedTuning('oval', 'dome', library), (e) => e instanceof RangeError && /oval/.test(e.message));
  assert.throws(() => recommendedTuning('court', 'shine', library), (e) => e instanceof RangeError && /shine/.test(e.message));
  const tuned = copyOf(library);
  tuned.rules.tuning.recommendedShare = 0.1;
  // court dome: a tenth of 0.35 is 0.035 -> 0.04 (half up): 0.32-0.40
  assert.deepEqual(recommendedTuning('court', 'dome', tuned), { min: 0.32, max: 0.4 });
  const moved = copyOf(library);
  moved.profiles.find((p) => p.id === 'court').dome.standard = 0.4;
  // 0.40 +- 0.07
  assert.deepEqual(recommendedTuning('court', 'dome', moved), { min: 0.33, max: 0.47 });
});

test('widthClass', () => {
  assert.equal(widthClass(2.9, library), 'narrow');
  assert.equal(widthClass(3, library), 'medium');
  assert.equal(widthClass(5.9, library), 'medium');
  assert.equal(widthClass(6, library), 'wide');
  assert.equal(widthClass(10, library), 'wide');
});

test('thicknessClass', () => {
  // court 4 mm: suggestion 1.7
  assert.equal(thicknessClass(1.5, 'court', 4, library), 'light'); // 0.2 under
  assert.equal(thicknessClass(1.6, 'court', 4, library), 'balanced'); // 0.1 under
  assert.equal(thicknessClass(1.7, 'court', 4, library), 'balanced');
  assert.equal(thicknessClass(1.8, 'court', 4, library), 'balanced'); // 0.1 over
  assert.equal(thicknessClass(1.9, 'court', 4, library), 'solid'); // 0.2 over
  assert.equal(thicknessClass(3.0, 'court', 4, library), 'solid');
});

test('section 13: narrow and light is rare, only a Ridge of 2.3 to 2.9 mm', () => {
  const found = new Set();
  for (const { id } of library.profiles) {
    for (let w10 = 15; w10 <= 29; w10++) {
      for (let t10 = 15; t10 <= 30; t10++) {
        const width = w10 / 10;
        const thickness = t10 / 10;
        if (widthClass(width, library) === 'narrow' && thicknessClass(thickness, id, width, library) === 'light') {
          found.add(`${id} ${width}`);
        }
      }
    }
  }
  const shapes = new Set([...found].map((s) => s.split(' ')[0]));
  assert.deepEqual([...shapes], ['knife-edge']);
  const widths = [...found].map((s) => Number(s.split(' ')[1]));
  assert.equal(Math.min(...widths), 2.3);
  assert.equal(Math.max(...widths), 2.9);
});

test('tuningCap: the first step at which a curve is half as high as the band is wide', () => {
  // Section 3.2: a High dome of 2.0 × 1.5 mm: 1.0 / 1.5 = 0.667, so 0.67; that lies under the lowest value, 0.75.
  assert.equal(tuningCap('half-round', 'dome', 2, 1.5, library), 0.67);
  // Court of 1.5 × 3.0 mm: 0.75 / 3.0 = 0.25 exactly, for the dome and for the inside curve.
  assert.equal(tuningCap('court', 'dome', 1.5, 3, library), 0.25);
  assert.equal(tuningCap('court', 'inside', 1.5, 3, library), 0.25);
  // Court of 1.6 × 2.9 mm: 0.8 / 2.9 = 0.2759, so 0.28.
  assert.equal(tuningCap('court', 'dome', 1.6, 2.9, library), 0.28);
});

test('tuningCap: null where the whole slider can be used', () => {
  // Court of 4.0 × 1.7 mm: 2.0 / 1.7 is over 1, and the slider ends at 0.55.
  assert.equal(tuningCap('court', 'dome', 4, 1.7, library), null);
  // The ridge has no cap; its inside curve has, but 0.25 lies above its highest value, 0.20.
  assert.equal(tuningCap('knife-edge', 'dome', 1.5, 3, library), null);
  assert.equal(tuningCap('knife-edge', 'inside', 1.5, 3, library), null);
  // Half-round of 2.7 × 1.5 mm: 1.35 / 1.5 = 0.90, the highest value itself.
  assert.equal(tuningCap('half-round', 'dome', 2.7, 1.5, library), null);
  // Edges is no curve, and a value the shape does not use has no slider.
  assert.equal(tuningCap('court', 'edge', 1.5, 3, library), null);
  assert.equal(tuningCap('flat', 'dome', 1.5, 3, library), null);
});

test('sameLookOffer: the examples of section 3.5', () => {
  // On the larger ring: 4.0 mm on 17.5 mm; on 20.0 mm that is 4.0 × 20 / 17.5 = 4.57, so 4.5.
  assert.deepEqual(sameLookOffer({ width: 5, diameter: 20 }, { width: 4, diameter: 17.5 }, library), { width: 4.5, hand: 'larger' });
  // On the smaller ring: 5.0 mm on 20.0 mm; on 17.5 mm that is 5.0 × 17.5 / 20 = 4.375, so 4.5.
  assert.deepEqual(sameLookOffer({ width: 4, diameter: 17.5 }, { width: 5, diameter: 20 }, library), { width: 4.5, hand: 'smaller' });
});

test('sameLookOffer: nothing to offer where the sizes are the same, or the ring has that width', () => {
  assert.equal(sameLookOffer({ width: 5, diameter: 20 }, { width: 4, diameter: 20 }, library), null);
  assert.equal(sameLookOffer({ width: 4.5, diameter: 20 }, { width: 4, diameter: 17.5 }, library), null);
  // 10.0 × 20 / 17.5 = 11.4, kept at the widest that can be made: the width it has already.
  assert.equal(sameLookOffer({ width: 10, diameter: 20 }, { width: 10, diameter: 17.5 }, library), null);
});
