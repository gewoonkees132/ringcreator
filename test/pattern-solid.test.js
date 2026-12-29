// A ring with hammering or sparkle as a solid (design document, sections 16, 27, 28 and 33): one closed
// piece inside the plain band. Every kind of edge and middle beside a pattern is in test/pattern-pairs.test.js,
// the places where it is most likely to go wrong in test/sparkle-spots.test.js and test/hammered-spots.test.js, the
// largest rings in test/pattern-largest.test.js, and rings that are cut open in test/pattern-cut.test.js: files of their
// own run side by side. Where the points of a pattern lie is held against section 33 in test/relief.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { beads, bevel, grooves, raised, ringWith, shapesOf, tunings } from './helpers/lines.js';
import { PATTERNS, checkPattern, hammered, sparkle } from './helpers/pattern.js';
import { topologyOf } from './helpers/solid.js';
import { patternOf } from '../core/pattern.js';

const library = loadLibrary();
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

test('both patterns on every shape at the ends of its fine-tuning, on the narrowest, the thinnest and the widest band', () => {
  let count = 0;
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const [turn, [width, thickness, diameter]] of [[1.5, 1.5, 14], [1.5, 3, 24], [10, 1.5, 17.5], [4, 2, 21.3]].entries()) {
        checkPattern(ring(type, width, thickness, { surface: PATTERNS[(count + turn) % 4], tuning, diameter }), 'drag', library);
      }
      count += 1;
    }
  }
  assert.ok(count > 25, `${count}`);
});

test('every edge occurs once in each direction; points − edges + triangles = 0; one piece', () => {
  for (const pair of [{}, { edges: beads(0.5), middle: grooves() }]) {
    for (const surface of [sparkle('all'), hammered()]) {
      const { around, along, indices } = checkPattern(ring('court', 5, 1.8, { ...pair, surface }), 'drag', library);
      const topology = topologyOf(indices, around * along);
      assert.deepEqual([topology.closed, topology.pieces, topology.used, around * along - topology.edges + indices.length / 3], [true, 1, around * along, 0], JSON.stringify([pair, surface]));
    }
  }
});

test('a pattern takes away what its heights add up to', () => {
  // On a flat band of 5.0 × 1.8 mm with bevels of 0.8 it lies between 1.62 on both sides of the middle, and runs out over 0.15 mm. At
  // the height h the metal ends at 10.55 + h from the axis instead of at 10.55, so a place takes (10.55² − (10.55 + h)²) ÷ 2 per radian. Between raised
  // edges of 0.8 it lies on the part of the outside that ends at 10.2, with the same dents and facets.
  const smooth = (t) => (t >= 1 ? 1 : t * t * (3 - 2 * t));
  for (const [surface, edges, outside] of [[sparkle(), bevel(), 10.55], [hammered(1), bevel(), 10.55], [hammered(1.6), bevel(), 10.55], [sparkle(), raised(), 10.2]]) {
    const [round, one] = [2 * Math.PI * 10.55, 0.02];
    const pattern = patternOf(surface, round, 2, library);
    let sum = 0;
    const steps = Math.round(round / one);
    for (let x = -1.61; x < 1.62; x += one) {
      const share = smooth((1.62 - Math.abs(x)) / 0.15);
      for (let k = 0; k < steps; k += 1) sum += (outside ** 2 - (outside + share * pattern.at((k * round) / steps, x).height) ** 2) / 2;
    }
    const expected = (sum * one * 2 * Math.PI) / steps;
    const { taken } = checkPattern(ring('flat', 5, 1.8, { edges, surface }), 'rest', library);
    // The points lie on the ridges and in the valleys, so nothing is cut off, and a facet is as flat as its triangles. A dent is hollow: it
    // rises by c r² with c = 0.36 k ÷ m², and a flat triangle with two sides of 0.1 mm lies c × 0.1² ÷ 3 higher than that on average. The k
    // of all dents together is 1.05, and they cover 2 × 1.545 mm of the band, each run-out for half.
    const filled = surface.type === 'sparkle' ? 0 : ((0.36 * 1.05) / surface.size ** 2) * (0.1 ** 2 / 3) * 2 * 1.545 * round;
    near((taken + filled) / expected, 1, 0.005, `${JSON.stringify([surface, edges])}, ${taken} mm³ and ${filled}:`);
  }
});
