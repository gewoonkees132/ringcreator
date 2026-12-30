// Tests of core/suggest.js. Every expected value comes from the design document (sections 3.1,
// 3.3, 3.5, 13, 14, 15) or from a calculation written out beside it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, copyOf } from './helpers/library.js';
import { standardProfile } from '../core/library.js';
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

// ── With a raised edge (section 28, D213, D221) ─────────────────────────────

const RAISED = { type: 'step', level: 'raised', width: 0.8, depth: 0.35 };

test('with a raised edge the suggestion starts from 1.8 mm, on a band of 2.5 mm wide or more', () => {
  // The formulas of section 3.3: court 1.3 + 0.4 = 1.7, d-shape 1.2 + 0.3, flat 1.4 + 0.25 = 1.65, all under 1.8.
  for (const [shape, width, without] of [['court', 4, 1.7], ['court', 2.5, 1.6], ['d-shape', 3, 1.5], ['flat', 5, 1.7], ['half-round', 2.5, 1.5]]) {
    assert.deepEqual([suggestThickness(shape, width, library), suggestThickness(shape, width, library, RAISED)], [without, 1.8], `${shape} ${width}`);
  }
  // Over it the formula counts as ever: court 1.3 + 0.8, half-round 0.9 + 1.5, knife-edge 1.2 + 0.8, and at most 3.0.
  for (const [shape, width, thickness] of [['court', 8, 2.1], ['half-round', 6, 2.4], ['knife-edge', 4, 2], ['half-round', 10, 3], ['court', 5, 1.8]]) {
    assert.deepEqual([suggestThickness(shape, width, library), suggestThickness(shape, width, library, RAISED)], [thickness, thickness], `${shape} ${width}`);
  }
  // "On a band wide enough for a step": under 2.5 mm it is not built, and the 1.5 mm stays. Court 1.3 + 0.24 = 1.54.
  assert.equal(suggestThickness('court', 2.4, library, RAISED), 1.5);
  assert.equal(suggestThickness('flat', 1.5, library, RAISED), 1.5);
});

test('with a raised edge the recommended range, the stops and the class of a thickness start from 1.8 mm too', () => {
  assert.deepEqual(recommendedThickness('court', 4, library, RAISED), { min: 1.8, max: 2.1 }); // the suggestion plus 0.3
  assert.deepEqual(recommendedThickness('half-round', 10, library, RAISED), { min: 1.8, max: 3 });
  assert.deepEqual(recommendedThickness('court', 2.4, library, RAISED), { min: 1.5, max: 1.8 });
  // "Slim = bottom of the range"; where that is the suggestion the stop is Comfortable.
  assert.deepEqual(thicknessStops('court', 4, library, RAISED), [{ id: 'comfortable', value: 1.8 }, { id: 'substantial', value: 2.1 }]);
  assert.deepEqual(thicknessStops('court', 8, library, RAISED), [{ id: 'slim', value: 1.8 }, { id: 'comfortable', value: 2.1 }, { id: 'substantial', value: 2.4 }]);
  assert.deepEqual(thicknessStops('half-round', 10, library, RAISED), [{ id: 'slim', value: 1.8 }, { id: 'comfortable', value: 3 }]);
  // Against 1.8: 0.2 under is light, 0.2 over is solid.
  assert.deepEqual([1.6, 1.7, 1.8, 1.9, 2].map((thickness) => thicknessClass(thickness, 'court', 4, library, RAISED)), ['light', 'balanced', 'balanced', 'balanced', 'solid']);
});

/** Section 28: "1.8 mm for 0.30 and 0.35 deep, 1.9 for 0.40 and 0.45, 2.0 for 0.50 and 0.55, 2.1 for 0.60". */
const LIMITS = [[0.3, 1.8], [0.35, 1.8], [0.4, 1.9], [0.45, 1.9], [0.5, 2], [0.55, 2], [0.6, 2.1]];

test('the deeper the raised edge, the thicker the band that is suggested: 1.5 mm plus the depth, rounded down to a tenth (D221)', () => {
  assert.deepEqual(LIMITS.map(([depth]) => depth), Array.from({ length: 7 }, (_, k) => (30 + 5 * k) / 100), 'every step of the slider');
  for (const [depth, limit] of LIMITS) {
    const edges = { ...RAISED, depth };
    // Section 3.3: flat of 5.0 mm is 1.7 without it, court of 4.0 too, d-shape of 3.0 is 1.5.
    for (const [shape, width] of [['flat', 5], ['court', 4], ['d-shape', 3], ['flat', 2.5]]) {
      assert.equal(suggestThickness(shape, width, library, edges), limit, `${shape} ${width} ${depth}`);
      assert.deepEqual(recommendedThickness(shape, width, library, edges), { min: limit, max: (limit * 10 + 3) / 10 });
      assert.deepEqual(thicknessStops(shape, width, library, edges).map(({ id, value }) => [id, value]), [['comfortable', limit], ['substantial', (limit * 10 + 3) / 10]]);
      assert.deepEqual([-2, -1, 0, 1, 2].map((tenths) => thicknessClass((limit * 10 + tenths) / 10, shape, width, library, edges)), ['light', 'balanced', 'balanced', 'balanced', 'solid']);
    }
    // Where the formula gives more it counts as ever, and the range starts from the limit: half-round of 6.0 mm is 2.4.
    assert.equal(suggestThickness('half-round', 6, library, edges), 2.4);
    assert.deepEqual(thicknessStops('half-round', 6, library, edges).map(({ id, value }) => [id, value]), [['slim', limit], ['comfortable', 2.4], ['substantial', 2.7]]);
    // Under 2.5 mm wide there is no room for a step, and a lowered one asks for no more, however deep.
    assert.equal(suggestThickness('flat', 2.4, library, edges), 1.5);
    assert.equal(suggestThickness('flat', 5, library, { ...edges, level: 'lowered' }), 1.7);
  }
});

test('the recommended range and Slim begin where the ring is no longer thin, and what is suggested stays that of the depth that was chosen (D225)', () => {
  const edges = { ...RAISED, depth: 0.6 };
  // Rounded all round of 5.0 mm is no longer thin from 1.8 mm (test/rules.test.js). For 0.60 deep 2.1 is suggested, and the range goes 0.3 further.
  assert.deepEqual(recommendedThickness('court', 5, library, edges, 1.8), { min: 1.8, max: 2.4 });
  assert.deepEqual(thicknessStops('court', 5, library, edges, 1.8), [{ id: 'slim', value: 1.8 }, { id: 'comfortable', value: 2.1 }, { id: 'substantial', value: 2.4 }]);
  // Where both are one there are two stops, as ever.
  assert.deepEqual(thicknessStops('flat', 5, library, edges, 2.1), [{ id: 'comfortable', value: 2.1 }, { id: 'substantial', value: 2.4 }]);
});

test('every other edge, and none, leaves each suggestion as it was, on every shape and width', () => {
  const others = [undefined, { type: 'none' }, { type: 'beads', size: 0.5 }, { type: 'bevel', width: 0.8, depth: 0.6 }, { type: 'bevel', width: 0.8, depth: 1 }, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, { type: 'step', level: 'lowered', width: 0.8, depth: 0.6 }];
  // Section 3.3, with the numbers of the table there: a + b × width, a half up to 0.1 mm, within 1.5 and 3.0 mm.
  const FORMULAS = { flat: [1400, 50], court: [1300, 100], 'd-shape': [1200, 100], 'flat-court': [1400, 50], 'half-round': [900, 250], 'knife-edge': [1200, 200] };
  for (const [shape, [base, perWidth]] of Object.entries(FORMULAS)) {
    for (let tenths = 15; tenths <= 100; tenths += 1) {
      const suggested = Math.min(30, Math.max(15, Math.round((base + (perWidth * tenths) / 10) / 100))) / 10;
      const top = Math.min(3, (suggested * 10 + 3) / 10);
      for (const edges of others) {
        const name = `${shape} ${tenths / 10} ${JSON.stringify(edges)}`;
        assert.equal(suggestThickness(shape, tenths / 10, library, edges), suggested, name);
        assert.deepEqual(recommendedThickness(shape, tenths / 10, library, edges), { min: 1.5, max: top }, name);
        assert.deepEqual(thicknessStops(shape, tenths / 10, library, edges).map(({ value }) => value), [...new Set([1.5, suggested, top])], name);
        assert.equal(thicknessClass(suggested - 0.2, shape, tenths / 10, library, edges), 'light', name);
        assert.equal(thicknessClass(suggested, shape, tenths / 10, library, edges), 'balanced', name);
      }
    }
  }
});

test('from which thickness and which width a raised edge counts is the library\'s', () => {
  const tuned = copyOf(library);
  tuned.rules.thickness.warnLeft = 1.7;
  tuned.rules.fits.edges.step.width = 3;
  assert.equal(suggestThickness('court', 3, tuned, RAISED), 2); // 1.7 + 0.35 = 2.05
  // In whole numbers: 1.9 + 0.3 is a hair under 2.2 in plain arithmetic.
  tuned.rules.thickness.warnLeft = 1.9;
  assert.equal(suggestThickness('court', 3, tuned, { ...RAISED, depth: 0.3 }), 2.2);
  tuned.rules.thickness.warnLeft = 1.7;
  assert.equal(suggestThickness('court', 2.9, tuned, RAISED), 1.6); // 1.3 + 0.29 = 1.59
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

/** A ring for tuningCap: a shape at its standard fine-tuning, but for what is given. */
const band = (type, width, thickness, tuning = {}) => ({ profile: { ...standardProfile(library, type), ...tuning }, width, thickness });

test('tuningCap: the first step at which a curve is half as high as the band is wide (D99)', () => {
  // Section 3.2: a High dome of 2.0 × 1.5 mm: 1.0 / 1.5 = 0.667, so 0.67; that lies under the lowest value, 0.75.
  assert.deepEqual(tuningCap(band('half-round', 2, 1.5), 'dome', library), { value: 0.67, why: 'narrow' });
  // Court of 1.5 × 3.0 mm: 0.75 / 3.0 = 0.25 exactly, for the dome and for the inside curve.
  assert.deepEqual(tuningCap(band('court', 1.5, 3), 'dome', library), { value: 0.25, why: 'narrow' });
  assert.deepEqual(tuningCap(band('court', 1.5, 3), 'inside', library), { value: 0.25, why: 'narrow' });
  // Court of 1.6 × 2.9 mm: 0.8 / 2.9 = 0.2759, so 0.28.
  assert.deepEqual(tuningCap(band('court', 1.6, 2.9), 'dome', library), { value: 0.28, why: 'narrow' });
});

test('tuningCap: the first step at which a dome leaves 0.25 mm of side (D112)', () => {
  // High dome of 5.0 × 1.5 mm: (1.5 − 0.25) / 1.5 = 0.8333, so 0.84.
  assert.deepEqual(tuningCap(band('half-round', 5, 1.5), 'dome', library), { value: 0.84, why: 'thin' });
  // Of 6.0 × 2.2 mm: 1.95 / 2.2 = 0.8864, so 0.89, one step under the end of the slider.
  assert.deepEqual(tuningCap(band('half-round', 6, 2.2), 'dome', library), { value: 0.89, why: 'thin' });
  // The inside curve takes its share. Court of 4.0 × 1.7 mm with the inside at 0.35:
  // (1.7 − 0.595 − 0.25) / 1.7 = 0.5029, so 0.51.
  assert.deepEqual(tuningCap(band('court', 4, 1.7, { inside: 0.35 }), 'dome', library), { value: 0.51, why: 'thin' });
  // Of 4.0 × 1.0 mm: 1 − 0.35 − 0.25 = 0.40 exactly, a step of the slider itself.
  assert.deepEqual(tuningCap(band('court', 4, 1, { inside: 0.35 }), 'dome', library), { value: 0.4, why: 'thin' });
  // An inside curve that is held at half the width takes no more than that. Court of 1.5 × 3.0 mm in a
  // library with 1.6 mm of side: (3.0 − 0.75 − 1.6) / 3.0 = 0.2167, so 0.22.
  const tuned = copyOf(library);
  tuned.rules.side.least = 1.6;
  assert.deepEqual(tuningCap(band('court', 1.5, 3, { inside: 0.35 }), 'dome', tuned), { value: 0.22, why: 'thin' });
  // The ridge has this cap and not the other. Ridge of 4.0 × 0.8 mm: (0.8 − 0.112 − 0.25) / 0.8 = 0.5475, so 0.55.
  assert.deepEqual(tuningCap(band('knife-edge', 4, 0.8), 'dome', library), { value: 0.55, why: 'thin' });
});

test('tuningCap: of the two the lower one says why', () => {
  // High dome of 3.0 × 1.7 mm: 1.45 / 1.7 = 0.853 for the side is under 1.5 / 1.7 = 0.882 for the width.
  assert.deepEqual(tuningCap(band('half-round', 3, 1.7), 'dome', library), { value: 0.86, why: 'thin' });
  // Of 2.8 × 1.7 mm it is the width: 1.4 / 1.7 = 0.824.
  assert.deepEqual(tuningCap(band('half-round', 2.8, 1.7), 'dome', library), { value: 0.83, why: 'narrow' });
  // Of 3.5 × 2.0 mm both are 1.75 / 2.0 = 0.875: it is called narrow.
  assert.deepEqual(tuningCap(band('half-round', 3.5, 2), 'dome', library), { value: 0.88, why: 'narrow' });
});

test('tuningCap: null where the whole slider can be used', () => {
  // Court of 4.0 × 1.7 mm: 2.0 / 1.7 is over 1 and (1.7 − 0.374 − 0.25) / 1.7 = 0.63; the slider ends at 0.55.
  assert.equal(tuningCap(band('court', 4, 1.7), 'dome', library), null);
  // The ridge is not held at half the width, and (3.0 − 0.42 − 0.25) / 3.0 = 0.78 is over its 0.70;
  // its inside curve is held there, but 0.25 lies above its highest value, 0.20.
  assert.equal(tuningCap(band('knife-edge', 1.5, 3), 'dome', library), null);
  assert.equal(tuningCap(band('knife-edge', 1.5, 3), 'inside', library), null);
  // Half-round of 4.6 × 2.5 mm: 2.25 / 2.5 = 0.90 for the side, the highest value itself. And Bold,
  // 6.0 × 2.3 mm, first reaches its 2.05 mm at the last step: 2.05 / 2.3 = 0.891.
  assert.equal(tuningCap(band('half-round', 4.6, 2.5), 'dome', library), null);
  assert.equal(tuningCap(band('half-round', 6, 2.3), 'dome', library), null);
  // Edges is no curve, and a value the shape does not use has no slider.
  assert.equal(tuningCap(band('court', 1.5, 3), 'edge', library), null);
  assert.equal(tuningCap(band('flat', 1.5, 3), 'dome', library), null);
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
