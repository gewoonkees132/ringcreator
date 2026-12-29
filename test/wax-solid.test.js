// The solid for wax with lines on it (design document, sections 33 and 34): over every shape, every edge and every middle at the ends
// of their ranges it is one closed piece that goes nowhere through itself, that is nowhere thinner than the ring as designed, 0.1 mm
// thicker where the outside and the sides moved, and no thicker where something stays (test/helpers/wax.js). By hand it is in
// test/wax.test.js; with beads in test/wax-relief.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waxOf } from './helpers/files.js';
import { loadLibrary } from './helpers/library.js';
import { KINDS, NONE, PAIRS, bevel, groove, grooves, raised, ringWith, shapesOf, smallestBand, step, troubleSpots, tunings } from './helpers/lines.js';
import { topologyOf } from './helpers/solid.js';
import { checkSections, checkSolid } from './helpers/wax.js';
import { buildBand } from '../core/band.js';
import { ringStl } from '../core/stl.js';

const library = loadLibrary();
const DETAILS = ['rest', 'drag'];
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);
const BARE = { edges: NONE, middle: NONE };

// ── The volume, without the mesh (Pappus) ───────────────────────────────────

test('a flat band of 5.0 × 1.8 mm with a groove, or with raised edges, holds what its cross-section for wax says', () => {
  // A rectangle of 5.2 × 1.9 less a groove of 0.5 × 0.6, whose floor stayed at 1.3; or less the 3.4 mm between the walls of raised edges of 0.8, still 0.35 deep: their
  // floor came out with the rest, to 1.55.
  for (const [details, wide, floor] of [[{ middle: groove() }, 0.5, 1.3], [{ edges: raised() }, 3.4, 1.55]]) holds(ring('flat', 5, 1.8, details), wide, floor);
});

/** Holds the volume of a flat band of 5.0 × 1.8 mm for wax with one thing cut into it: `wide` mm, down to `floor` above the inside. */
function holds(subject, wide, floor) {
  const { volume } = checkSolid(subject, 'rest', library);
  const swept = (width, from, to) => Math.PI * width * ((8.75 + to) ** 2 - (8.75 + from) ** 2);
  const sharp = swept(5.2, 0, 1.9) - swept(wide, floor, 1.9);
  // What the corners take. A curve that reaches a and b along two parts that stand square to each other takes a × b ÷ 6, and drawn in 7 steps a 49th of
  // twice that more. At the inside it is 0.278 along the band and 0.178 along the side; at the walls 0.08 both ways, and in the floor that adds metal.
  const off = (a, b, height) => 2 * Math.PI * (8.75 + height) * a * b * (1 / 6 + 1 / (3 * 49));
  // The outer corner is the curve of 0.178 moved by 0.1 mm. Beside the sharp corner that has moved as well, it takes the r² ÷ 6 of before, and between the
  // two curves twice r × 0.1 and a square of 0.1 less a strip as long as the curve, 1.6232 r, and a quarter of a circle of 0.1.
  const r = 0.178;
  const moved = r ** 2 / 6 + 0.1 * r * (2 - 1.6232) + 0.1 ** 2 * (1 - Math.PI / 4);
  // Its 7 straight steps are 0.0637 mm long on average and turn a right angle in all: a twelfth of the step squared times that angle.
  const steps = (((1.6232 * r + (0.1 * Math.PI) / 2) / 7) ** 2 * Math.PI) / 2 / 12;
  const corners = 2 * (off(0.278, 0.178, 0) + 2 * Math.PI * (8.75 + 1.9) * (moved + steps) + off(0.08, 0.08, 1.9) - off(0.08, 0.08, floor));
  const flat = Math.sin((2 * Math.PI) / 360) / ((2 * Math.PI) / 360); // a ring of 360 flat steps
  near(volume, sharp * flat - corners, 0.05);
  // The ring as designed is 0.1 mm smaller all round: some 55 mm³ less.
  const designed = swept(5, 0, 1.8) - swept(wide, wide < 1 ? floor : floor - 0.1, 1.8);
  assert.ok(sharp - designed > 50 && corners < 4, `${sharp}, ${designed}, ${corners}`);
}

// ── Every combination ───────────────────────────────────────────────────────

test('every edge with every middle, at its smallest and largest, on every shape at the ends of its ranges', () => {
  let [count, moved, stayed] = [0, 0, 0];
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const [width, thickness] of [[2.5, 1.5], [2.5, 3], [4.1, 1.8], [10, 0.8], [10, 3]]) {
        for (const pair of [BARE, ...PAIRS]) {
          const subject = ring(type, width, thickness, { ...pair, tuning });
          if (pair !== BARE && subject.edges.type === 'none' && subject.middle.type === 'none') continue;
          const held = checkSections(subject, count % 4 === 0 ? 'drag' : 'rest', [0], library);
          assert.ok(held.stayed > 5, `the inside at least: ${held.stayed}`);
          count += 1;
          moved += held.moved;
          stayed += held.stayed;
        }
      }
    }
  }
  assert.ok(count > 2900 && moved > 45 * count && stayed > 40 * count, `${count} rings, ${moved} points that moved and ${stayed} that stayed`);
});

test('the narrowest and the thinnest bands there are, and the smallest that hold a line', () => {
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const [width, thickness] of [[1.5, 0.8], [1.5, 1.5], [1.5, 3], [10, 0.8]]) {
        const subject = ring(type, width, thickness, { tuning });
        for (const detail of DETAILS) checkSections(subject, detail, [0], library);
        checkSolid(subject, 'drag', library);
      }
    }
    for (const pair of KINDS) {
      const subject = smallestBand(library, type, pair);
      if (!subject) continue;
      checkSections(subject, 'rest', [0], library);
      checkSolid(subject, 'rest', library);
    }
  }
});

test('the places where the outline is most likely to go wrong, at both spacings', () => {
  for (const subject of Object.values(troubleSpots(library))) {
    for (const detail of DETAILS) {
      checkSections(subject, detail, [0], library);
      checkSolid(subject, detail, library);
    }
  }
});

test('as a solid: every edge with every middle, on every shape at the ends of width, thickness and size', () => {
  let count = 0;
  for (const type of shapesOf(library)) {
    for (const [width, thickness] of [[2.5, 1.5], [2.5, 3], [10, 1.5], [10, 3]]) {
      for (const pair of [BARE, ...KINDS]) {
        const subject = ring(type, width, thickness, { ...pair, diameter: count % 2 === 0 ? 14 : 24 });
        checkSolid(subject, 'drag', library);
        count += 1;
      }
    }
  }
  assert.ok(count > 200, `${count} rings`);
});

test('every edge occurs once in each direction; points − edges + triangles = 0; one piece', () => {
  for (const pair of [BARE, ...KINDS]) {
    const { around, along, indices } = checkSolid(ring('court', 5, 1.8, pair), 'drag', library);
    const topology = topologyOf(indices, around * along);
    assert.deepEqual([topology.closed, topology.pieces, topology.used, around * along - topology.edges + indices.length / 3], [true, 1, around * along, 0], JSON.stringify(pair));
  }
});

test('two points that follow each other never fall together, so that no triangle is lost in the file', () => {
  // A file holds a place to about a millionth of a millimetre. The smallest room is under a step with the softest edges, where hardly any side is left.
  let least = Infinity;
  for (const type of shapesOf(library)) {
    for (const edge of [0, 0.25, 0.5, 0.75, 1]) {
      for (const thickness of [1.2, 1.5, 1.8, 2.1, 2.4, 3]) {
        for (const edges of [NONE, bevel(0.5), bevel(1.1), step(0.5), step(1.1), raised(0.5), raised(1.1)]) {
          for (const middle of [NONE, grooves(0.3)]) {
            const subject = ring(type, 5, thickness, { edges, middle, tuning: { edge } });
            const { along, positions } = buildBand(waxOf(library, subject), 'drag', library, 3);
            for (let v = 0; v < along; v += 1) {
              const [a, b] = [3 * v, 3 * ((v + 1) % along)];
              least = Math.min(least, Math.hypot(positions[a] - positions[b], positions[a + 1] - positions[b + 1], positions[a + 2] - positions[b + 2]));
            }
          }
        }
      }
    }
  }
  assert.ok(least > 1e-5, `${least} mm`);
});

test('a plain ring for wax has the 96 points and the 360 steps of its plain file', () => {
  const size = (subject) => ringStl(waxOf(library, subject), library).length;
  for (const type of shapesOf(library)) assert.equal(size(ring(type, 4, 1.8)), 84 + 50 * 2 * 96 * 360, type);
});
