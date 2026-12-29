// A ring with hammering or sparkle, cut open (design document, sections 16, 32 and 33): its two faces have the shape of the ring where it is cut.
// The whole ring as a solid is in test/pattern-solid.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, loadLibrary } from './helpers/library.js';
import { BEAD_KINDS, KINDS, named, ringWith, shapesOf } from './helpers/lines.js';
import { PATTERNS, firstWithPattern, hammered, patternSpots, sparkle } from './helpers/pattern.js';
import { facesOf, topologyOf } from './helpers/solid.js';
import { buildCutBand } from '../core/band.js';

const library = loadLibrary();
const DETAILS = ['rest', 'drag'];
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

test('cut open, each face has the shape of its own column', () => {
  let count = 0;
  const checkCut = (subject, detail) => {
    const name = `${named(subject)}, ${detail}, cut open:`;
    const cut = buildCutBand(subject, detail, library, HALF);
    const faces = facesOf(cut, subject);
    assert.deepEqual([faces.count, faces.turned], [2 * (cut.along - 2), 0], name);
    assert.ok(faces.beside < 2e-6, `${name} the outline for the hatching lies ${faces.beside} mm off`);
    faces.areas.forEach((area, end) => near(area, faces.sections[end], 2e-5, `${name} the cut face ${end}:`));
    count += 1;
    return cut;
  };
  for (const [n, type] of shapesOf(library).entries()) {
    for (const [k, pair] of [{}, ...KINDS, ...BEAD_KINDS].entries()) {
      const bands = [0, 1, 2, 3].map((next) => [[1.5, 1.5], [3, 1.7], [5, 1.8], [10, 3]][(n + k + next) % 4]);
      for (const surface of [PATTERNS[k % 2], PATTERNS[2 + (k % 2)]]) checkCut(firstWithPattern(library, type, bands, { ...pair, surface }), DETAILS[(n + k) % 2]);
    }
  }
  for (const subject of Object.values(patternSpots(library))) checkCut(subject, 'drag');
  assert.ok(count > 200, `${count}`);
  for (const surface of [sparkle(), hammered()]) {
    const { rows, along, indices } = checkCut(ring('court', 5, 1.8, { surface }), 'drag');
    const topology = topologyOf(indices, rows * along);
    assert.deepEqual([topology.closed, topology.pieces, topology.used, rows * along - topology.edges + indices.length / 3], [true, 1, rows * along, 2], JSON.stringify(surface));
  }
});
