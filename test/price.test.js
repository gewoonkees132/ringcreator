// Tests of core/price.js. Expected values come from the design document (sections 2, 7, 13,
// 19, 20) or are worked out in the comment beside them; none was read off the code.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, copyOf } from './helpers/library.js';
import { weightOf, metalValue, roundValue, roundWeight, priceRings, countedMetals } from '../core/price.js';

const library = loadLibrary();
// Fixed prices in euro per gram of fine metal (the examples of the document).
const prices = { version: 1, date: '2026-12-21T06:10:00Z', currency: 'EUR', perGram: { au: 109.47, pd: 27.79, pt: 39.98, ag: 1.284 } };
const near = (actual, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

test('weightOf: volume / 1000 * density', () => {
  // 330.44 / 1000 * 13.7 = 4.527028 g
  near(weightOf(330.44, 'gold-yellow-14k', library), 4.527028);
  // 373.60 / 1000 * 13.7 = 5.11832 g
  near(weightOf(373.6, 'gold-yellow-14k', library), 5.11832);
  // 1000 mm3 = 1 cm3 of platinum 950: 20.7 g
  near(weightOf(1000, 'platinum-950', library), 20.7);
});

test('metalValue: yellow gold 14 k, ring A', () => {
  // 4.527028 × 0.585 = 2.64831138 g of fine gold; × 109.47 = 289.9106468; × 1.21 = 350.7919
  near(metalValue(4.527028, 'gold-yellow-14k', prices, library), 350.7919, 0.0001);
});

test('metalValue: white gold 14 k counts its palladium', () => {
  // 10 g: gold 5.85 * 109.47 = 640.3995
  // palladium 10 * 0.14 * 27.79 = 38.906; sum 679.3055; * 1.21 = 821.9597
  near(metalValue(10, 'gold-white-14k', prices, library), 821.9597, 0.001);
});

test('metalValue: platinum and silver', () => {
  // 9.5 * 39.98 = 379.81; * 1.21 = 459.5701
  near(metalValue(10, 'platinum-950', prices, library), 459.5701, 0.001);
  // 10 * 0.925 * 1.284 = 11.877; * 1.21 = 14.37117
  near(metalValue(10, 'silver-925', prices, library), 14.37117, 0.0001);
});

test('metalValue: a margin of 10 % makes the value 1.1 times as high', () => {
  const withMargin = copyOf(library);
  withMargin.priceConfig.margin = 0.1;
  const plain = metalValue(4.527028, 'gold-yellow-14k', prices, library);
  near(metalValue(4.527028, 'gold-yellow-14k', prices, withMargin), plain * 1.1, 1e-9);
});

test('roundValue: bands and edges (D98)', () => {
  const cases = [
    [0.2, 1], [0.99, 1], [1.4, 1], [1.5, 2], [2.5, 3],
    [19.49, 19], [19.5, 20], [20, 20],
    [22.49, 20], [22.5, 25], [97.49, 95], [97.5, 100], [99.99, 100],
    [100, 100], [104.99, 100], [105, 110], [1079.9, 1080], [1075, 1080],
  ];
  for (const [euros, shown] of cases) assert.equal(roundValue(euros, library), shown, `${euros}`);
});

test('roundWeight: tenths of a gram, a half goes up', () => {
  assert.equal(roundWeight(4.527028, library), 4.5);
  assert.equal(roundWeight(5.11832, library), 5.1);
  assert.equal(roundWeight(4.55, library), 4.6);
  assert.equal(roundWeight(4.549, library), 4.5);
});

test('priceRings: the Classic pair (section 2, 13, 20)', () => {
  const result = priceRings(
    [{ volume: 330.44, metal: 'gold-yellow-14k' }, { volume: 373.6, metal: 'gold-yellow-14k' }],
    prices, library);
  // A: 4.527028 g -> 4.5; value 350.79 -> 350.
  // B: 5.11832 g -> 5.1; 5.11832 × 0.585 × 109.47 × 1.21 = 396.61 -> 400.
  // Pair: 4.5 + 5.1 = 9.6 g exactly, 350 + 400 = 750.
  assert.deepEqual(result, { rings: [{ weight: 4.5, value: 350 }, { weight: 5.1, value: 400 }], weight: 9.6, value: 750 });
});

test('priceRings: one ring, and the total weight is exact', () => {
  const one = priceRings([{ volume: 330.44, metal: 'gold-yellow-14k' }], prices, library);
  assert.deepEqual(one, { rings: [{ weight: 4.5, value: 350 }], weight: 4.5, value: 350 });
  // 4.5 + 5.1 must be 9.6, not 9.600000000000001
  assert.equal(priceRings([{ volume: 328.467, metal: 'gold-yellow-14k' }, { volume: 372.3, metal: 'gold-yellow-14k' }], prices, library).weight, 9.6);
});

test('countedMetals (section 7)', () => {
  assert.deepEqual(countedMetals(['gold-yellow-14k'], library), ['au']);
  assert.deepEqual(countedMetals(['gold-yellow-14k', 'gold-rose-18k'], library), ['au']);
  assert.deepEqual(countedMetals(['gold-yellow-14k', 'gold-yellow-18k'], library), ['au']);
  assert.deepEqual(countedMetals(['gold-white-14k'], library), ['au', 'pd']);
  assert.deepEqual(countedMetals(['gold-white-14k', 'gold-rose-14k'], library), ['au', 'pd']);
  assert.deepEqual(countedMetals(['gold-white-18k', 'platinum-950'], library), ['au', 'pd', 'pt']);
  assert.deepEqual(countedMetals(['silver-925'], library), ['ag']);
  assert.deepEqual(countedMetals(['platinum-950'], library), ['pt']);
});

test('an unknown metal is a RangeError that names it', () => {
  assert.throws(() => weightOf(1, 'bronze', library), (e) => e instanceof RangeError && /bronze/.test(e.message));
  assert.throws(() => metalValue(1, 'bronze', prices, library), RangeError);
  assert.throws(() => countedMetals(['bronze'], library), RangeError);
  assert.throws(() => priceRings([{ volume: 1, metal: 'bronze' }], prices, library), RangeError);
});
