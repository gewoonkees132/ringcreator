// The arithmetic behind the slider and the ruler (design document, section 3.3 "Between two
// slider steps"): a drag snaps to the nearest mark, an arrow key goes to the next mark in
// its direction, and a typed value may stand between two.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextMark, onScale, readNumber, snap } from '../ui/controls/marks.js';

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
