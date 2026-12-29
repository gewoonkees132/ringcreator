// Hammering and sparkle beside every kind of edge and every kind of middle, on every shape, as a solid
// (design document, sections 27 and 33: "The three places combine freely"). What such a solid has to be is
// in test/helpers/pattern.js; the pairs without a pattern are in test/lines-solid.test.js and
// test/beads-solid.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { BEAD_KINDS, KINDS, shapesOf } from './helpers/lines.js';
import { checkPattern, firstWithPattern, hammered, sparkle } from './helpers/pattern.js';

const library = loadLibrary();
// Width, thickness and size at the ends of their ranges, and the narrowest bands that hold a line, a row of beads or both.
const BANDS = [[2.5, 1.5, 14], [10, 1.5, 24], [3, 1.6, 24], [4.1, 3, 14], [2.5, 3, 24], [10, 3, 17.5], [6, 2, 21.3]];

for (const type of shapesOf(library)) {
  test(`both patterns beside every kind of edge and middle on a ${type}`, () => {
    let [count, both] = [shapesOf(library).indexOf(type), 0];
    for (const pair of [...KINDS, ...BEAD_KINDS]) {
      for (const isAll of [false, true]) {
        const surfaces = [sparkle(isAll ? 'all' : 'between'), hammered(isAll ? 1 : 1.6, isAll ? 'between' : 'all')];
        for (const surface of surfaces) {
          // The bands in turn, so that every pair meets others on every shape: the next one where a band has no room for the pattern.
          const bands = BANDS.map((_, k) => BANDS[(count + k) % BANDS.length]);
          const subject = firstWithPattern(library, type, bands, (diameter) => ({ ...pair, surface, diameter }));
          assert.equal(subject.surface.type, surface.type);
          if (Object.entries(pair).every(([place, { type: kind }]) => subject[place].type === kind)) both += 1;
          checkPattern(subject, 'drag', library);
          count += 1;
        }
      }
    }
    // A Ridge takes no line in the middle, a High dome no edge but a step or a bevel on a thick band.
    assert.ok(both >= { 'knife-edge': 4, 'half-round': 10 }[type] || both > 30, `${both} with all they were asked for`);
  });
}
