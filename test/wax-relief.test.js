// The solid for wax with beads and dents on it (design document, sections 33 and 34): over every shape, every edge, every middle and
// every size of dent it is one closed piece that goes nowhere through itself, that is nowhere thinner than the ring as designed, 0.1 mm
// thicker where the outside and the sides moved, and no thicker where something stays (test/helpers/wax.js). By hand it is in
// test/wax.test.js; with lines alone in test/wax-solid.test.js, and with dents on every pair in test/wax-dents.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waxOf } from './helpers/files.js';
import { loadLibrary } from './helpers/library.js';
import { NONE, beadSpots, beads, bevel, groove, grooves, named, ringWith, shapesOf, smallestBand, step, troubleSpots, tunings } from './helpers/lines.js';
import { hammered, patternSpots, sparkle } from './helpers/pattern.js';
import { checkDiagonals, topologyOf } from './helpers/solid.js';
import { checkEveryPair, checkSections, checkSolid, closeUp, sharesOf } from './helpers/wax.js';
import { buildBand } from '../core/band.js';
import { linedOutline } from '../core/profile.js';
import { writeStl } from '../core/stl.js';

const library = loadLibrary();
const fine = closeUp(library);
const DETAILS = ['rest', 'drag'];
const SURFACES = [{ type: 'polished' }, hammered(1), hammered(1.6, 'all')];
const ring = (...band) => ringWith(library, ...band);
const hasRelief = ({ edges, middle, surface }) => edges.type === 'beads' || middle.type === 'beads' || surface.type === 'hammered';

test('beads: every edge with every middle on every shape, the bands and the fine-tuning by turns', () => {
  assert.ok(checkEveryPair({ type: 'polished' }, library) > 300);
});

test('the places where beads, dents and lines are most likely to go wrong', () => {
  const spots = { ...beadSpots(library), ...Object.fromEntries(Object.entries(patternSpots(library)).filter(([, { surface }]) => surface.type === 'hammered')) };
  for (const subject of Object.values(spots)) {
    checkSections(subject, 'rest', sharesOf(subject, library), fine);
    for (const detail of DETAILS) checkSolid(subject, detail, library);
  }
  // The same lines with dents on all of the outside, beside them too.
  for (const subject of Object.values({ ...troubleSpots(library), ...beadSpots(library) })) {
    const { profile, width, thickness, diameter, edges, middle } = subject;
    const dented = ringWith(library, profile.type, width, thickness, { edges, middle, surface: hammered(1, 'all'), tuning: profile, diameter });
    if (dented.surface.type !== 'hammered') continue;
    checkSections(dented, 'rest', sharesOf(dented, library), fine);
    checkSolid(dented, 'drag', library);
  }
});

test('as a solid: beads and dents with every edge and every middle, at the ends of width, thickness and size', () => {
  let count = 0;
  for (const type of shapesOf(library)) {
    const ends = [...tunings(library, type)];
    for (const [width, thickness] of [[3, 1.5], [4.1, 3], [10, 1.5]]) {
      for (const edges of [NONE, bevel(), step(), beads()]) {
        for (const middle of [NONE, groove(), grooves(), beads()]) {
          count += 1;
          const surface = SURFACES[count % 3];
          const subject = ring(type, width, thickness, { edges, middle, surface, tuning: ends[count % ends.length], diameter: count % 2 ? 14 : 24 });
          if (hasRelief(subject)) checkSolid(subject, 'drag', library);
        }
      }
    }
  }
  assert.equal(count, 6 * 3 * 16);
});

test('the smallest band of every shape for every row of beads, at the spacing of the file', () => {
  for (const type of shapesOf(library)) {
    for (const pair of [{ edges: beads(), middle: NONE }, { edges: beads(), middle: groove() }, { edges: NONE, middle: beads() }, { edges: step(), middle: beads() }]) {
      const subject = smallestBand(library, type, pair);
      if (!subject) continue;
      checkSections(subject, 'rest', sharesOf(subject, library), fine);
      checkSolid(subject, 'rest', library);
    }
  }
});

test('every edge occurs once in each direction; points − edges + triangles = 0; one piece', () => {
  for (const wishes of [{ edges: beads(), middle: groove() }, { edges: step(), middle: beads(), surface: hammered() }]) {
    const { around, along, indices } = checkSolid(ring('court', 6, 1.9, wishes), 'drag', library);
    const topology = topologyOf(indices, around * along);
    assert.deepEqual([topology.closed, topology.pieces, topology.used, around * along - topology.edges + indices.length / 3], [true, 1, around * along, 0], JSON.stringify(wishes));
  }
});

test('the largest file for wax stays under 1,000,000 triangles and 50 MB', () => {
  // Section 33. The outside of the wax is longer and lies further out than that of the ring. How many triangles a ring has is worked out from its
  // number of points and of beads, by "at most 0.06 mm apart" and "a multiple of the number of beads"; the largest is built.
  let largest = null;
  const sizes = [0.4, 0.45, 0.5, 0.55, 0.6];
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const edges of [NONE, bevel(1.1), step(0.5), step(1.1), ...sizes.map(beads)]) {
        for (const middle of [NONE, groove(1.2), grooves(1.2), ...sizes.map(beads)]) {
          for (const surface of [{ type: 'polished' }, hammered(1, 'all')]) {
            const subject = ring(type, 10, 3, { edges, middle, surface, tuning, diameter: 24 });
            if (!hasRelief(subject)) continue;
            const { count } = linedOutline(waxOf(library, subject), 'rest', library);
            const s = [subject.edges, subject.middle].find((one) => one.type === 'beads')?.size;
            // As many columns as beads ask for, or dents: the wax is 15.1 mm from the middle of the finger to its outside.
            const columns = Math.max(s ? (2 * Math.PI * 15.1) / 0.06 : 0, subject.surface.type === 'hammered' ? (2 * Math.PI * 15.1) / 0.1 : 0);
            if (!largest || columns * count > largest.size) largest = { subject, size: columns * count };
          }
        }
      }
    }
  }
  const mesh = buildBand(waxOf(library, largest.subject), 'rest', library);
  const triangles = mesh.indices.length / 3;
  assert.ok(triangles > 900_000 && triangles < 1_000_000, `${triangles} triangles: ${named(largest.subject)}`);
  assert.ok(writeStl(mesh).length < 50e6);
  // Where a file would be too large its columns lie a little further apart, and it is as closed as any.
  checkSolid(largest.subject, 'rest', library);
});

test('dents for wax are cut along the shorter diagonal of every cell too; where the sparkle was the cells are those of section 16', () => {
  // The outside of a flat band of 5.0 mm is 5.2 mm wide for wax, and its dents run out along the edges, down to the sides. At the top of the sides, 1.7 mm high, the edges begin.
  for (const detail of DETAILS) {
    const [dented, smooth] = [hammered(), sparkle()].map((surface) => waxOf(library, ring('flat', 5, 1.8, { surface })));
    const { points, count } = linedOutline(dented, detail, library);
    const isMoved = (v) => Math.abs(points[2 * (v % count)]) < 2.6 - 1e-9 && points[2 * (v % count) + 1] > 1;
    const { under, other } = checkDiagonals(buildBand(dented, detail, library), (v) => isMoved(v) || isMoved(v + 1), `${detail}:`, 160);
    assert.ok(under > 15 * 160 && other > under / 10, `${detail}: ${other} of ${under} cells cut the other way`);
    assert.equal(checkDiagonals(buildBand(smooth, detail, library), () => false, `${detail}, smooth:`).other, 0);
  }
});

test('sparkle takes no room in the wax: its solid is that of the ring without it', () => {
  for (const wishes of [{}, { edges: bevel() }, { edges: beads(), middle: groove() }]) {
    const [cut, bare] = [sparkle('all'), { type: 'polished' }].map((surface) => buildBand(waxOf(library, ring('court', 5, 1.8, { ...wishes, surface })), 'rest', library));
    for (const key of ['positions', 'indices']) assert.equal(Buffer.compare(Buffer.from(cut[key].buffer), Buffer.from(bare[key].buffer)), 0, `${JSON.stringify(wishes)}: ${key}`);
  }
});
