// A ring with hammering or sparkle as a solid (design document, sections 16, 27, 28 and 33): one closed
// piece inside the plain band. Every kind of edge and middle beside a pattern is in
// test/pattern-pairs.test.js, and where the points of a pattern lie is held against section 33 in
// test/relief.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, loadLibrary } from './helpers/library.js';
import { BEAD_KINDS, KINDS, NONE, beadSpots, beads, bevel, grooves, named, ringWith, shapesOf, step, troubleSpots, tunings } from './helpers/lines.js';
import { PATTERNS, checkPattern, hammered, patternSpots, sparkle } from './helpers/pattern.js';
import { facesOf, topologyOf } from './helpers/solid.js';
import { buildBand, buildCutBand } from '../core/band.js';
import { patternOf } from '../core/pattern.js';
import { linedOutline } from '../core/profile.js';
import { writeStl } from '../core/stl.js';

const library = loadLibrary();
const DETAILS = ['rest', 'drag'];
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

test('the places where it is most likely to go wrong, at both spacings', () => {
  for (const subject of Object.values(patternSpots(library))) for (const detail of DETAILS) checkPattern(subject, detail, library);
  // Those of the lines and of the beads, each with one of the two all over it.
  for (const [k, subject] of [...Object.values(troubleSpots(library)), ...Object.values(beadSpots(library))].entries()) {
    const { profile, width, edges, middle, diameter } = subject;
    checkPattern(ring(profile.type, width, Math.max(subject.thickness, 1.5), { edges, middle, diameter, tuning: profile, surface: k % 2 ? sparkle('all') : hammered(1, 'all') }), 'drag', library);
  }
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
  // the height h the metal ends at 10.55 + h from the axis instead of at 10.55, so a place takes (10.55² − (10.55 + h)²) ÷ 2 per radian.
  const smooth = (t) => (t >= 1 ? 1 : t * t * (3 - 2 * t));
  for (const surface of [sparkle(), hammered(1), hammered(1.6)]) {
    const [round, one] = [2 * Math.PI * 10.55, 0.02];
    const pattern = patternOf(surface, round, 2, library);
    let sum = 0;
    const steps = Math.round(round / one);
    for (let x = -1.61; x < 1.62; x += one) {
      const share = smooth((1.62 - Math.abs(x)) / 0.15);
      for (let k = 0; k < steps; k += 1) sum += (10.55 ** 2 - (10.55 + share * pattern.at((k * round) / steps, x).height) ** 2) / 2;
    }
    const expected = (sum * one * 2 * Math.PI) / steps;
    const { taken } = checkPattern(ring('flat', 5, 1.8, { edges: bevel(), surface }), 'rest', library);
    // Between its points the mesh is flat, so it cuts the ridges off and fills the valleys up a little.
    near(taken / expected, 1, 0.02, `${JSON.stringify(surface)}, ${taken} mm³:`);
  }
});

// ── The largest ring ────────────────────────────────────────────────────────

test('every ring stays under 1,000,000 triangles and 50 MB: the largest get fewer columns, still an even number to a bead', () => {
  // Section 33. By a count over everything a couple can set (.scratch/6/largest.mjs) the most points along the outline and round the
  // ring come together on a flat court of 10 × 3 mm with the softest edges, beads along them, two of the finest grooves and sparkle all over.
  let largest = null;
  let over = 0;
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const edges of [NONE, step(1.1), ...[0.4, 0.5, 0.6].map(beads)]) {
        for (const middle of [NONE, grooves(0.3), grooves(1.2), beads(0.6)]) {
          for (const diameter of [23.9, 24]) {
            const subject = ring(type, 10, 3, { edges, middle, tuning, diameter, surface: sparkle('all') });
            const { points, count, beads: rows } = linedOutline(subject, 'rest', library);
            // The number of columns by hand: at most 0.06 mm apart, four quarters or the beads of a row alike.
            const round = 2 * Math.PI * (diameter / 2 + 3);
            const group = rows.length ? 2 * Math.round((2 * Math.PI * (diameter / 2 + points[2 * rows[0].at + 1])) / rows[0].size) : 4;
            const asked = group * Math.ceil(round / group / 0.06 - 1e-9);
            if (2 * asked * count >= 1_000_000) over += 1;
            if (!largest || asked * count > largest.asked * largest.count) largest = { subject, asked, count, group, round };
          }
        }
      }
    }
  }
  const { subject, asked, count, group, round } = largest;
  const name = named(subject);
  assert.ok(over > 20, `${over} rings that ask for more`);
  assert.equal(2 * asked * count, 1_197_840, name); // 155 beads of 12 columns, and 322 points along the outline
  const mesh = checkPattern(subject, 'rest', library);
  // 10 columns to a bead make 998,200 triangles.
  assert.deepEqual([group, mesh.along, mesh.around, mesh.indices.length / 3], [310, 322, 1550, 998_200], name);
  assert.ok(round / mesh.around < 0.0607, `${round / mesh.around} mm apart`);
  assert.ok(writeStl(mesh).length < 50e6);
});

test('only a ring that would go over the limit has its columns further apart, whatever the limit is', () => {
  const subject = ring('court', 5, 1.8, { edges: beads(0.5), surface: sparkle() });
  const usual = buildBand(subject, 'rest', library);
  const tuned = loadLibrary();
  // One triangle more than it has: nothing changes. As many as it has is one too many: two columns to a bead less.
  const number = usual.around / 10;
  for (const [most, around] of [[usual.indices.length / 3 + 1, 10 * number], [usual.indices.length / 3, 8 * number], [usual.indices.length / 3 / 2, 4 * number]]) {
    tuned.rules.mesh.most = most;
    const mesh = buildBand(subject, 'rest', tuned);
    assert.deepEqual([mesh.around, mesh.along], [around, usual.along], `${most}`);
  }
  // While dragging a ring has a quarter of that, and without beads four quarters stay alike.
  tuned.rules.mesh.most = 100_000;
  const bare = buildBand(ring('court', 5, 1.8, { surface: sparkle() }), 'rest', tuned);
  assert.ok(bare.around % 4 === 0 && bare.indices.length / 3 < 100_000 && bare.indices.length / 3 > 98_000, `${bare.around}, ${bare.indices.length / 3}`);
});

// ── Cut open ────────────────────────────────────────────────────────────────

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
      const [width, thickness] = [[1.5, 1.5], [3, 1.7], [5, 1.8], [10, 3]][(n + k) % 4];
      for (const surface of [PATTERNS[k % 2], PATTERNS[2 + (k % 2)]]) checkCut(ring(type, width, thickness, { ...pair, surface }), DETAILS[(n + k) % 2]);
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
