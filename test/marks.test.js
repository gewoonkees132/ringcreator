// The arithmetic behind the slider and the ruler (design document, section 3.3 "Between two
// slider steps"): a drag snaps to the nearest mark, an arrow key goes to the next mark in
// its direction, and a typed value may stand between two. And section 27, "Sliders that snap"
// (D114): a drag catches at the marks that have a name, and Page Up and Page Down go to them.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beyond, nextMark, onScale, readNumber, snap, valueForKey } from '../ui/controls/marks.js';

// Width: 1.5 to 10.0 mm, marks at every 0.5, typed to 0.1.
const width = { min: 1.5, max: 10, step: 0.1, mark: 0.5 };
const thickness = { min: 0.8, max: 3, step: 0.1, mark: 0.1 };
const dome = { min: 0.2, max: 0.55, step: 0.01, mark: 0.01 };

test('a drag snaps to the nearest mark', () => {
  assert.equal(snap(4.2, width), 4);
  assert.equal(snap(4.3, width), 4.5);
  assert.equal(snap(9.9, width), 10);
  assert.equal(snap(1.23, thickness), 1.2);
  assert.equal(snap(0.357, dome), 0.36);
});

test('a drag beyond an end stays at the end, also when the end is no mark', () => {
  assert.equal(snap(0, width), 1.5);
  assert.equal(snap(44, width), 10);
  assert.equal(snap(9.8, { ...width, max: 9.7 }), 9.7);
});

test('an end that lies between two marks can be reached: with a drag to it or past it, and with a key', () => {
  // A band with room for a bevel of 0.464 mm, on a slider that goes in steps of 0.05 (section 27).
  const depth = { min: 0.3, max: 1, step: 0.05, mark: 0.05, low: 0.3, cap: 0.464, names: [{ at: 0.3 }, { at: 0.6 }, { at: 1 }] };
  assert.deepEqual([0.44, 0.46, 0.464, 0.47, 0.6, 1].map((at) => snap(at, depth)), [0.45, 0.45, 0.464, 0.464, 0.464, 0.464]);
  assert.deepEqual([nextMark(0.45, 1, depth), nextMark(0.464, 1, depth), nextMark(0.464, -1, depth)], [0.464, 0.464, 0.45]);
  assert.deepEqual([valueForKey('End', 0.3, depth), valueForKey('PageUp', 0.3, depth), valueForKey('PageDown', 0.464, depth)], [0.464, 0.464, 0.3]);
  // And one below which there is no room.
  assert.deepEqual([0.31, 0.33, 0.35].map((at) => snap(at, { ...depth, low: 0.33, cap: 1 })), [0.33, 0.33, 0.35]);
  // Also with a name so near that a drag beside it would catch there: 4 % of 0.7 is 0.028. A ruler holds the finger at the end, so that is what it gives.
  assert.deepEqual([0.59, 0.6, 0.604, 0.605, 0.61, 0.7].map((at) => snap(at, { ...depth, cap: 0.605 })), [0.6, 0.6, 0.6, 0.605, 0.605, 0.605]);
  assert.deepEqual([0.29, 0.31, 0.32].map((at) => snap(at, { ...depth, low: 0.31, cap: 1, names: [{ at: 0.32 }] })), [0.31, 0.31, 0.32]);
});

test('from 4.3 mm an arrow key goes to 4.5 or to 4.0', () => {
  assert.equal(nextMark(4.3, 1, width), 4.5);
  assert.equal(nextMark(4.3, -1, width), 4);
});

test('from a mark it goes to the next one, without the errors of binary fractions', () => {
  assert.equal(nextMark(4, 1, width), 4.5);
  assert.equal(nextMark(4, -1, width), 3.5);
  let value = 0.8;
  const seen = [];
  for (let i = 0; i < 8; i += 1) { value = nextMark(value, 1, thickness); seen.push(value); }
  assert.deepEqual(seen, [0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6]);
  assert.equal(nextMark(0.29, 1, dome), 0.3);
  assert.equal(nextMark(0.58, -1, { ...dome, max: 1 }), 0.57);
});

test('several marks at once, for Page Up and Page Down, and never past an end', () => {
  assert.equal(nextMark(4, 5, width), 6.5);
  assert.equal(nextMark(4.3, -5, width), 2);
  assert.equal(nextMark(9.5, 5, width), 10);
  assert.equal(nextMark(1.5, -1, width), 1.5);
});

test('− and + go by the step, not by the mark', () => {
  assert.equal(nextMark(4.3, 1, { ...width, mark: width.step }), 4.4);
  assert.equal(nextMark(4, -1, { ...width, mark: width.step }), 3.9);
});

test('a cap is an end: the thumb stops there and never moves where the cap is the lowest value', () => {
  assert.equal(snap(0.5, { ...dome, cap: 0.41 }), 0.41);
  assert.equal(nextMark(0.41, 1, { ...dome, cap: 0.41 }), 0.41);
  assert.equal(snap(0.5, { ...dome, cap: 0.2 }), 0.2);
});

// The sliders of section 27: the size of beads, the width of a bevel, the width of a groove and its place.
const names = (...ats) => ats.map((at) => ({ at, text: `at ${at}` }));
const bead = { min: 0.4, max: 0.6, step: 0.05, mark: 0.05, names: names(0.4, 0.5, 0.6) };
const bevel = { min: 0.5, max: 1.1, step: 0.05, mark: 0.05, names: names(0.5, 0.8, 1.1) };
const groove = { min: 0.3, max: 1.2, step: 0.05, mark: 0.05, names: names(0.5, 0.8, 1.2) };
const place = { min: 0.25, max: 0.75, step: 0.01, mark: 0.01, names: names(0.33, 0.5, 0.67) };

test('a drag lands on a named mark within 4 % of the length of the slider, and on a step elsewhere (D114)', () => {
  // The place is 0.5 long: 0.02 to both sides of a mark.
  assert.deepEqual([0.3, 0.309, 0.31, 0.33, 0.35, 0.351, 0.36].map((at) => snap(at, place)), [0.3, 0.31, 0.33, 0.33, 0.33, 0.35, 0.36]);
  assert.deepEqual([0.479, 0.48, 0.52, 0.521, 0.65, 0.69, 0.7].map((at) => snap(at, place)), [0.48, 0.5, 0.5, 0.52, 0.67, 0.67, 0.7]);
  // The width of a groove is 0.9 long: 0.036. Half a step is only 0.025, so the mark reaches further than any other step.
  assert.deepEqual([0.46, 0.465, 0.535, 0.54].map((at) => snap(at, groove)), [0.45, 0.5, 0.5, 0.55]);
  assert.deepEqual([1.16, 1.165, 1.19].map((at) => snap(at, groove)), [1.15, 1.2, 1.2]);
  // A bevel is 0.6 long and a bead 0.2: 0.024 and 0.008. There the nearest step is nearest to the mark as well.
  assert.deepEqual([0.77, 0.776, 0.82, 0.83].map((at) => snap(at, bevel)), [0.75, 0.8, 0.8, 0.85]);
  assert.deepEqual([0.47, 0.48, 0.52, 0.53].map((at) => snap(at, bead)), [0.45, 0.5, 0.5, 0.55]);
});

test('between two marks that are both within reach, as under a finger, it is the nearest', () => {
  // A quarter of 0.9 is 0.225: from 0.7 both 0.5 and 0.8 are within it.
  assert.deepEqual([0.6, 0.7].map((at) => snap(at, groove, 0.25)), [0.5, 0.8]);
});

test('every step of a slider can still be reached: by the arrow keys, one at a time', () => {
  for (const [scale, count] of [[bead, 5], [bevel, 13], [groove, 19], [place, 51]]) {
    const seen = [scale.min];
    while (seen.at(-1) < scale.max) seen.push(valueForKey('ArrowRight', seen.at(-1), scale));
    assert.equal(seen.length, count);
    assert.equal(valueForKey('ArrowUp', scale.max, scale), scale.max);
    const back = [scale.max];
    while (back.at(-1) > scale.min) back.push(valueForKey('ArrowLeft', back.at(-1), scale));
    assert.deepEqual(back.reverse(), seen);
  }
});

test('Page Up and Page Down go to the next named mark, and past the last one to the end; Home and End to the ends', () => {
  const walk = (key, from, scale) => { const at = [from]; for (let k = 0; k < 4; k += 1) at.push(valueForKey(key, at.at(-1), scale)); return at; };
  assert.deepEqual(walk('PageUp', 0.25, place), [0.25, 0.33, 0.5, 0.67, 0.75]);
  assert.deepEqual(walk('PageDown', 0.75, place), [0.75, 0.67, 0.5, 0.33, 0.25]);
  assert.deepEqual(walk('PageUp', 0.55, groove), [0.55, 0.8, 1.2, 1.2, 1.2]);
  assert.deepEqual(walk('PageDown', 0.55, groove), [0.55, 0.5, 0.3, 0.3, 0.3]);
  assert.deepEqual([valueForKey('Home', 0.5, place), valueForKey('End', 0.5, place)], [0.25, 0.75]);
  // Where no mark has a name they go five marks, as in M1.
  assert.equal(valueForKey('PageUp', 4, width), 6.5);
  assert.equal(valueForKey('End', 4, width), 10);
  for (const key of ['Enter', ' ', 'Tab', 'a']) assert.equal(valueForKey(key, 0.5, place), null, key);
});

test('a slider that something keeps short ends there on both sides, and a mark beyond is out of reach', () => {
  // A groove of 1.2 mm on a band of 2.5 mm: its middle lies between 0.36 and 0.64 of the width (section 28).
  const kept = { ...place, low: 0.36, cap: 0.64 };
  assert.deepEqual([0.25, 0.33, 0.4, 0.51, 0.67, 0.75].map((at) => snap(at, kept)), [0.36, 0.36, 0.4, 0.5, 0.64, 0.64]);
  assert.equal(nextMark(0.36, -1, kept), 0.36);
  assert.deepEqual(['PageDown', 'Home', 'PageUp', 'End'].map((key) => valueForKey(key, 0.5, kept)), [0.36, 0.36, 0.64, 0.64]);
  // An end that is a mark can be reached.
  assert.equal(snap(0.79, { ...groove, cap: 0.8 }), 0.8);
  assert.equal(valueForKey('PageUp', 0.5, { ...groove, cap: 0.8 }), 0.8);
  assert.equal(valueForKey('PageUp', 0.5, { ...groove, cap: 0.7 }), 0.7);
});

test('the parts of a scale that are out of reach are the ones drawn grey', () => {
  assert.deepEqual(beyond(place), []);
  assert.deepEqual(beyond({ ...place, low: 0.36, cap: 0.64 }).map(({ from, to }) => [from, to]), [[0.25, 0.36], [0.64, 0.75]]);
  assert.deepEqual(beyond({ ...dome, cap: 0.41 }).map(({ from, to }) => [from, to]), [[0.41, 0.55]]);
  assert.deepEqual(beyond({ ...dome, low: 0.2, cap: 0.55 }), []);
});

test('a finger that taps the slider lands on the mark within half of its 44 pixels, and elsewhere on a step', () => {
  // On a slider of 176 pixels that is an eighth of the length: 0.0625 of the place, and 0.1125 mm of the width of a groove.
  const finger = 22 / 176;
  assert.deepEqual([0.26, 0.268, 0.39, 0.4, 0.44, 0.6, 0.61, 0.74].map((at) => snap(at, place, finger)), [0.26, 0.33, 0.33, 0.4, 0.5, 0.6, 0.67, 0.74]);
  assert.deepEqual([0.61, 0.62, 0.9, 0.92, 1.1].map((at) => snap(at, groove, finger)), [0.5, 0.6, 0.8, 0.9, 1.2]);
  // One mark is out of reach: the slider ends where the band does.
  assert.equal(snap(0.33, { ...place, low: 0.36 }, finger), 0.36);
  assert.equal(snap(4.2, width, finger), 4);
});

test('a typed number may have a comma or a point; anything else is no number', () => {
  assert.equal(readNumber('4.3'), 4.3);
  assert.equal(readNumber(' 4,3 '), 4.3);
  assert.equal(readNumber('4,'), 4);
  assert.equal(readNumber('12'), 12);
  for (const text of ['', ' ', ',', 'x', '4.3.2', '4 3', '1e3', '-4', '4mm']) assert.equal(readNumber(text), null, `"${text}"`);
});

test('the place on the scale, as a share of its length', () => {
  assert.equal(onScale(1.5, width), 0);
  assert.equal(onScale(10, width), 1);
  // (4 − 1.5) / 8.5
  assert.ok(Math.abs(onScale(4, width) - 2.5 / 8.5) < 1e-12);
  assert.equal(onScale(0, width), 0);
  assert.equal(onScale(12, width), 1);
});
