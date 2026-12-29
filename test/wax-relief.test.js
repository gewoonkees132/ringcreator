// The solid for wax with beads on it (design document, sections 33 and 34): over every shape, every edge and every middle it is one
// closed piece that goes nowhere through itself, that is nowhere thinner than the ring as designed, 0.1 mm thicker where the outside
// and the sides moved, and no thicker where something stays (test/helpers/wax.js). By hand it is in test/wax.test.js; with lines alone
// in test/wax-solid.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waxOf } from './helpers/files.js';
import { loadLibrary } from './helpers/library.js';
import { NONE, beadSpots, beads, bevel, groove, grooves, named, raised, ringWith, shapesOf, smallestBand, step, tunings } from './helpers/lines.js';
import { topologyOf } from './helpers/solid.js';
import { beadsRound, checkSections, checkSolid, closeUp, sharesOf } from './helpers/wax.js';
import { buildBand } from '../core/band.js';
import { linedOutline } from '../core/profile.js';
import { writeStl } from '../core/stl.js';

const library = loadLibrary();
const fine = closeUp(library);
const DETAILS = ['rest', 'drag'];
const ring = (...band) => ringWith(library, ...band);
const hasBeads = ({ edges, middle }) => edges.type === 'beads' || middle.type === 'beads';

test('every edge with every middle on every shape, the bands and the fine-tuning by turns', () => {
  let [count, moved, stayed] = [0, 0, 0];
  for (const type of shapesOf(library)) {
    const ends = [...tunings(library, type)];
    let turn = 0;
    for (const edges of [NONE, bevel(0.5), bevel(1.1), step(0.5), step(1.1), raised(0.5), raised(1.1), beads(0.4), beads(0.6)]) {
      for (const middle of [NONE, groove(0.3, 0.25), groove(1.2, 0.5), grooves(0.3), grooves(1.2), beads(0.4), beads(0.6)]) {
        for (const [width, thickness] of [[3.5, 1.6], [4.3, 3], [6.5, 2.4]]) {
          turn += 1;
          const subject = ring(type, width, thickness, { edges, middle, tuning: ends[turn % ends.length], diameter: turn % 2 ? 14 : 24 });
          if (!hasBeads(subject)) continue;
          const shares = sharesOf(subject, library).slice(0, turn % 4 === 0 ? 3 : 2);
          const held = checkSections(subject, 'rest', shares, fine);
          count += 1;
          moved += held.moved;
          stayed += held.stayed;
          // The first cut goes over the tops of the beads, and the second between two of them: at the floor, or a hair above it where they stand a little closer than they are wide.
          const rows = held.heights.length / shares.length;
          const [tops, [foot]] = [held.heights.slice(0, rows), held.heights.slice(rows)];
          assert.ok(Math.min(...tops) > 1 - 1e-9 && foot < 0.1, `${named(subject)}: cut at ${tops} and ${foot} of its beads`);
        }
      }
    }
  }
  assert.ok(count > 300 && moved > 60 * count && stayed > 60 * count, `${count} rings, ${moved} points that moved and ${stayed} that stayed`);
});

test('the places where beads and lines are most likely to go wrong', () => {
  for (const subject of Object.values(beadSpots(library))) {
    checkSections(subject, 'rest', sharesOf(subject, library), fine);
    for (const detail of DETAILS) checkSolid(subject, detail, library);
  }
});

test('as a solid: beads with every edge and every middle, at the ends of width, thickness and size', () => {
  let [turn, count] = [0, 0];
  for (const type of shapesOf(library)) {
    const ends = [...tunings(library, type)];
    for (const [width, thickness] of [[3, 1.5], [4.1, 3], [10, 1.5]]) {
      for (const edges of [NONE, bevel(), step(), raised(), beads()]) {
        for (const middle of [NONE, groove(), grooves(), beads()]) {
          turn += 1;
          const subject = ring(type, width, thickness, { edges, middle, tuning: ends[turn % ends.length], diameter: turn % 2 ? 14 : 24 });
          if (!hasBeads(subject)) continue;
          checkSolid(subject, 'drag', library);
          count += 1;
        }
      }
    }
  }
  // Eight of the 20 pairs have beads, where the band has room for them.
  assert.ok(count > (6 * 3 * 8) / 2, `${count} rings`);
});

test('the smallest band of every shape for every row of beads, at the spacing of the file', () => {
  for (const type of shapesOf(library)) {
    for (const pair of [{ edges: beads(), middle: NONE }, { edges: beads(), middle: groove() }, { edges: NONE, middle: beads() }, { edges: step(), middle: beads() }, { edges: raised(), middle: beads() }]) {
      const subject = smallestBand(library, type, pair);
      if (!subject) continue;
      checkSections(subject, 'rest', sharesOf(subject, library), fine);
      checkSolid(subject, 'rest', library);
    }
  }
});

test('every edge occurs once in each direction; points − edges + triangles = 0; one piece', () => {
  for (const pair of [{ edges: beads(), middle: groove() }, { edges: step(), middle: beads() }, { edges: raised(), middle: beads() }]) {
    const { around, along, indices } = checkSolid(ring('court', 6, 1.9, pair), 'drag', library);
    const topology = topologyOf(indices, around * along);
    assert.deepEqual([topology.closed, topology.pieces, topology.used, around * along - topology.edges + indices.length / 3], [true, 1, around * along, 0], JSON.stringify(pair));
  }
});

test('the largest file for wax stays under 1,000,000 triangles and 50 MB', () => {
  // Section 33: the columns lie "at most 0.06 mm apart" round the outside, which for wax is 15.1 mm from the middle of the largest finger, and there is an even
  // number of them to a bead. With the number of points of the outline that says how many triangles a ring has: the largest is built.
  let largest = null;
  const sizes = [0.4, 0.45, 0.5, 0.55, 0.6];
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const edges of [NONE, bevel(1.1), step(0.5), step(1.1), raised(0.5), raised(1.1), ...sizes.map(beads)]) {
        for (const middle of [NONE, groove(1.2), grooves(1.2), ...sizes.map(beads)]) {
          const subject = ring(type, 10, 3, { edges, middle, tuning, diameter: 24 });
          if (!hasBeads(subject)) continue;
          const { count } = linedOutline(waxOf(library, subject), 'rest', library);
          const group = 2 * beadsRound(subject, library);
          const triangles = 2 * count * group * Math.ceil((2 * Math.PI * 15.1) / 0.06 / group);
          if (!largest || triangles > largest.triangles) largest = { subject, triangles };
        }
      }
    }
  }
  const mesh = buildBand(waxOf(library, largest.subject), 'rest', library);
  assert.equal(2 * mesh.around * mesh.along, largest.triangles, named(largest.subject));
  // And what the feet of its beads add.
  const triangles = mesh.indices.length / 3;
  assert.ok(triangles > largest.triangles && largest.triangles > 900_000 && triangles < 1_000_000, `${triangles} triangles: ${named(largest.subject)}`);
  assert.ok(writeStl(mesh).length < 50e6);
  checkSolid(largest.subject, 'rest', library);
});
