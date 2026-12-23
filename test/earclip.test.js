// Cutting a flat shape into triangles by ear clipping (design document, section 16,
// "Cut-open view": the two flat caps are "triangulated by ear clipping, so M2's grooves
// need no change"). The expected values are worked out here, not taken from the code.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { PAIRS, named, ringWith, shapesOf } from './helpers/lines.js';
import { standardProfile } from '../core/library.js';
import { buildOutline, linedOutline } from '../core/profile.js';
import { outlineArea } from '../core/measure.js';
import { clipEars } from '../core/earclip.js';

const library = loadLibrary();

/** Twice the area of the triangle a, b, c: above zero when it runs anticlockwise. */
const twice = (points, a, b, c) => (points[2 * b] - points[2 * a]) * (points[2 * c + 1] - points[2 * a + 1])
  - (points[2 * b + 1] - points[2 * a + 1]) * (points[2 * c] - points[2 * a]);

/** Whether the point (x, y) lies inside the polygon: the crossing rule. */
function inside(points, count, x, y) {
  let within = false;
  for (let i = 0, j = count - 1; i < count; j = i++) {
    const xi = points[2 * i];
    const yi = points[2 * i + 1];
    const xj = points[2 * j];
    const yj = points[2 * j + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) within = !within;
  }
  return within;
}

/**
 * What a cut into triangles has to be: count − 2 triangles, each anticlockwise and not
 * empty, each inside the shape, together its whole area; every side of the shape used
 * once in its own direction, and every cut used once from either side.
 */
function check(points, count, area, label) {
  const triangles = clipEars(points, count);
  assert.ok(triangles instanceof Uint32Array, label);
  assert.equal(triangles.length, 3 * (count - 2), `${label}: count − 2 triangles`);
  let sum = 0;
  const directed = new Set();
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = triangles.subarray(t, t + 3);
    const size = twice(points, a, b, c) / 2;
    assert.ok(size > 1e-9, `${label}: triangle ${a}, ${b}, ${c} is empty or runs clockwise (${size})`);
    sum += size;
    const x = (points[2 * a] + points[2 * b] + points[2 * c]) / 3;
    const y = (points[2 * a + 1] + points[2 * b + 1] + points[2 * c + 1]) / 3;
    assert.ok(inside(points, count, x, y), `${label}: triangle ${a}, ${b}, ${c} lies outside the shape`);
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const key = `${from}>${to}`;
      assert.ok(!directed.has(key), `${label}: the edge ${key} occurs twice`);
      directed.add(key);
    }
  }
  assert.ok(Math.abs(sum - area) <= 1e-9 * Math.max(1, area), `${label}: the triangles hold ${sum}, the shape ${area}`);
  for (const key of directed) {
    const [from, to] = key.split('>').map(Number);
    const isSide = to === (from + 1) % count;
    // A side of the shape has no other side; a cut has exactly one.
    assert.equal(directed.has(`${to}>${from}`), !isSide, `${label}: the edge ${key}`);
  }
  for (let i = 0; i < count; i++) assert.ok(directed.has(`${i}>${(i + 1) % count}`), `${label}: the side from ${i} is not used`);
  return triangles;
}

test('a square gives two triangles', () => {
  check([0, 0, 2, 0, 2, 2, 0, 2], 4, 4, 'square');
});

test('a triangle is itself', () => {
  // Half of 3 × 4. Which corner it starts at is free.
  check([0, 0, 3, 0, 0, 4], 3, 6, 'triangle');
});

test('a band with a groove in it: no triangle crosses the groove', () => {
  // 6 wide and 2 high, with a groove 2 wide and 1 deep in the top: 12 − 2 = 10 mm².
  // A fan from any one point would cover the groove.
  const points = [0, 0, 6, 0, 6, 2, 4, 2, 4, 1, 2, 1, 2, 2, 0, 2];
  check(points, 8, 10, 'groove');
});

test('a shape that bends inward twice, as a band with two grooves does', () => {
  // 10 wide and 3 high, less two grooves of 2 × 2 and 1 × 1: 30 − 4 − 1 = 25 mm².
  const points = [0, 0, 10, 0, 10, 3, 8, 3, 8, 2, 7, 2, 7, 3, 5, 3, 5, 1, 3, 1, 3, 3, 0, 3];
  check(points, 12, 25, 'two grooves');
});

test('points in one line along a side leave no empty triangle', () => {
  // A square of 2 with a point halfway every side, as the straight sides of a band have.
  check([0, 0, 1, 0, 2, 0, 2, 1, 2, 2, 1, 2, 0, 2, 0, 1], 8, 4, 'square with points on its sides');
  // Three points in a row on the long sides, and the start in the middle of a side.
  check([1, 0, 2, 0, 3, 0, 4, 0, 4, 1, 3, 1, 2, 1, 1, 1, 0, 1, 0, 0], 10, 4, 'strip');
});

test('nor do points in one line along a slanted side, as a bevel has, which lie a hair beside it in the numbers of a computer', () => {
  // A band of 6 × 2 without a corner of 0.7 × 0.3, and a point at every tenth of the slant: 12 − 0.105 mm².
  const slant = Array.from({ length: 11 }, (_, k) => [6 - (0.7 * k) / 10, 1.7 + (0.3 * k) / 10]);
  check([...slant.flat(), 0, 2, 0, 0, 6, 0], 14, 11.895, 'bevel');
});

test('the outline of a band with any bevel, step or grooves', () => {
  for (const type of shapesOf(library)) {
    for (const [width, thickness] of [[2.5, 1.8], [5, 1.8], [10, 3]]) {
      for (const pair of PAIRS) {
        const ring = ringWith(library, type, width, thickness, pair);
        for (const detail of ['rest', 'drag']) {
          const outline = linedOutline(ring, detail, library);
          check(outline.points, outline.count, outlineArea(outline), `${named(ring)}, ${detail}`);
        }
      }
    }
  }
});

test('the outline of every shape, at rest and while dragging, at its standard and at the ends of its ranges', () => {
  const ends = (slider, standard) => (slider === null ? [0] : [slider.min, standard, slider.max]);
  for (const profile of library.profiles) {
    const standard = standardProfile(library, profile.id);
    for (const dome of ends(profile.dome, standard.dome)) {
      for (const inner of ends(profile.inside, standard.inside)) {
        for (const edge of ends(profile.edge, standard.edge)) {
          for (const [width, thickness] of [[4, 1.7], [1.5, 3], [10, 0.8]]) {
            for (const detail of ['rest', 'drag']) {
              const ring = { profile: { type: profile.id, dome, inside: inner, edge }, width, thickness, diameter: 17.5 };
              const outline = buildOutline(ring, detail, library);
              check(outline.points, outline.count, outlineArea(outline), `${profile.id} ${dome}/${inner}/${edge} ${width} × ${thickness} ${detail}`);
            }
          }
        }
      }
    }
  }
});

test('the same shape gives the same triangles', () => {
  const points = [0, 0, 6, 0, 6, 2, 4, 2, 4, 1, 2, 1, 2, 2, 0, 2];
  assert.deepEqual(clipEars(points, 8), clipEars(points, 8));
});
