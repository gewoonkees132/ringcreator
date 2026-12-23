// The ring cut open (design document, section 16, "Cut-open view": "the same builder over
// part of the circle, closed with two flat caps", and section 17: "half of the ring kept,
// the cut faces at the top and the bottom"). It is for the picture only, but it is a solid
// all the same, and the tests of section 20 are held against it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, loadLibrary } from './helpers/library.js';
import { cornersOf, crossOf, inwardFacing, measuresOf, topologyOf } from './helpers/solid.js';
import { standardProfile } from '../core/library.js';
import { buildOutline } from '../core/profile.js';
import { outlineArea, outlineVolume } from '../core/measure.js';
import { buildBand, buildCutBand } from '../core/band.js';

const library = loadLibrary();
const ring = (type, width, thickness, diameter = 17.5, tuning = {}) => ({
  profile: { ...standardProfile(library, type), ...tuning }, width, thickness, diameter,
});
const classic = ring('court', 4, 1.7);
const near = (actual, expected, tolerance, message) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected} within ${tolerance}`,
);

test('half a ring: 181 rows of 96 points at rest, 97 rows of 64 while dragging', () => {
  const rest = buildCutBand(classic, 'rest', library, HALF);
  // Half of 360 steps is 180 cells, between 181 rows.
  assert.equal(rest.rows, 181);
  assert.equal(rest.along, 96);
  assert.equal(rest.positions.length, 3 * 181 * 96);
  assert.equal(rest.normals.length, 3 * 181 * 96);
  // Two triangles per cell, and a cap of 96 − 2 triangles at either end.
  assert.equal(rest.capStart, 3 * 2 * 180 * 96);
  assert.equal(rest.indices.length, 3 * (2 * 180 * 96 + 2 * 94));
  assert.ok(rest.positions instanceof Float32Array && rest.normals instanceof Float32Array && rest.indices instanceof Uint32Array);

  const drag = buildCutBand(classic, 'drag', library, HALF);
  assert.equal(drag.rows, 97);
  assert.equal(drag.along, 64);
  assert.equal(drag.capStart, 3 * 2 * 96 * 64);
  assert.equal(drag.indices.length, 3 * (2 * 96 * 64 + 2 * 62));
});

test('every row is the row of the whole ring, bit for bit', () => {
  // The half that the app keeps begins at the bottom, three quarters round, and goes on past the first step to the top. The other half does not.
  for (const arc of [HALF, { from: 0.25, to: 0.75 }]) {
    for (const detail of ['rest', 'drag']) {
      const { around, along, ...whole } = buildBand(classic, detail, library);
      const cut = buildCutBand(classic, detail, library, arc);
      assert.equal(cut.rows, around / 2 + 1);
      for (const key of ['positions', 'normals']) {
        for (let row = 0; row < cut.rows; row++) {
          const [here, there] = [row, (arc.from * around + row) % around].map((r) => 3 * r * along);
          assert.deepEqual(cut[key].subarray(here, here + 3 * along), whole[key].subarray(there, there + 3 * along), `${detail}, row ${row}`);
        }
      }
    }
  }
});

test('it is a closed solid in one piece, a ball: points − edges + triangles = 2', () => {
  for (const profile of library.profiles) {
    for (const detail of ['rest', 'drag']) {
      const cut = buildCutBand(ring(profile.id, 5, 2), detail, library, HALF);
      const points = cut.rows * cut.along;
      const topology = topologyOf(cut.indices, points);
      assert.ok(topology.closed, `${profile.id} ${detail}: every edge once in each direction`);
      assert.equal(topology.pieces, 1, `${profile.id} ${detail}: one piece`);
      assert.equal(topology.used, points, `${profile.id} ${detail}: every point is used`);
      assert.equal(points - topology.edges + cut.indices.length / 3, 2, `${profile.id} ${detail}`);
    }
  }
});

test('no triangle is empty, and the band faces outward', () => {
  for (const profile of library.profiles) {
    const subject = ring(profile.id, 5, 2);
    const cut = buildCutBand(subject, 'rest', library, HALF);
    assert.ok(measuresOf(cut.positions, cut.indices).leastArea > 0, profile.id);
    assert.equal(inwardFacing(cut.positions, cut.indices.subarray(0, cut.capStart), subject), 0, profile.id);
  }
});

test('half the ring holds half its volume', () => {
  // The whole mesh of U flat steps holds the exact volume of its outline × sin(2π/U) ÷ (2π/U)
  // (section 20). Every step holds the same, and the caps are flat and pass through the
  // axis, so half the steps hold half of it.
  for (const [subject, label] of [[classic, 'classic'], [ring('knife-edge', 4, 2, 20), 'ridge'], [ring('half-round', 2, 1.5, 24), 'capped dome'], [ring('flat', 10, 0.8, 14), 'flat']]) {
    for (const detail of ['rest', 'drag']) {
      const cut = buildCutBand(subject, detail, library, HALF);
      const step = (2 * Math.PI) / library.rules.mesh[detail];
      const expected = 0.5 * outlineVolume(buildOutline(subject, detail, library), subject.diameter) * (Math.sin(step) / step);
      const { volume } = measuresOf(cut.positions, cut.indices);
      near(volume / expected, 1, 1e-6, `${label} ${detail}:`);
    }
  }
});

test('the cut faces are flat, at the top and the bottom, face the open side, and are the outline', () => {
  for (const subject of [classic, ring('knife-edge', 4, 2, 20)]) {
    const cut = buildCutBand(subject, 'rest', library, HALF);
    const outline = buildOutline(subject, 'rest', library);
    const caps = cut.indices.subarray(cut.capStart);
    assert.equal(caps.length, 3 * 2 * (cut.along - 2));
    const last = (cut.rows - 1) * cut.along;
    let area = 0;
    for (let t = 0; t < caps.length / 3; t++) {
      const corners = cornersOf(cut.positions, caps, t);
      const bottom = t < cut.along - 2;
      for (let k = 0; k < 3; k++) {
        const index = caps[3 * t + k];
        // The first cap uses the first row, at the bottom; the second the last row, at the top.
        assert.ok(bottom ? index < cut.along : index >= last, `triangle ${t} uses point ${index}`);
        near(corners[3 * k], 0, 1e-9, 'a cut face lies in the plane through the axis:');
        assert.ok(bottom ? corners[3 * k + 1] < 0 : corners[3 * k + 1] > 0);
      }
      const [nx, ny, nz] = crossOf(corners);
      // The kept half lies at x ≥ 0, so its cut faces look towards −x.
      assert.ok(nx < 0, `cap triangle ${t} faces the metal`);
      near(ny, 0, 1e-9);
      near(nz, 0, 1e-9);
      area -= nx / 2;
    }
    near(area, 2 * outlineArea(outline), 1e-5, 'two faces, each the area of the outline:');
    // The kept half reaches from the cut to the far side of the ring, and no further.
    const { box } = measuresOf(cut.positions, cut.indices);
    const outer = subject.diameter / 2 + subject.thickness;
    near(box.min[0], 0, 1e-9);
    near(box.max[0], outer, 1e-5);
    near(box.max[1], outer, 1e-5);
    near(box.min[1], -outer, 1e-5);
    near(box.min[2], 0, 0);
    near(box.max[2], subject.width, 1e-6);
    // The outline that comes with it is the one the mesh was made of.
    assert.deepEqual(cut.outline, Float32Array.from(outline.points));
  }
});

test('at the ends of every range the cut ring is still closed, and still half', () => {
  const ends = (slider) => (slider === null ? [0] : [slider.min, slider.max]);
  for (const profile of library.profiles) {
    for (const dome of ends(profile.dome)) {
      for (const inner of ends(profile.inside)) {
        for (const edge of ends(profile.edge)) {
          for (const width of [library.rules.width.min, library.rules.width.max]) {
            for (const thickness of [library.rules.thickness.min, library.rules.thickness.max]) {
              const subject = ring(profile.id, width, thickness, 24, { dome, inside: inner, edge });
              const label = `${profile.id} ${dome}/${inner}/${edge} ${width} × ${thickness}`;
              const cut = buildCutBand(subject, 'drag', library, HALF);
              assert.ok(topologyOf(cut.indices, cut.rows * cut.along).closed, label);
              const step = (2 * Math.PI) / library.rules.mesh.drag;
              const expected = 0.5 * outlineVolume(buildOutline(subject, 'drag', library), 24) * (Math.sin(step) / step);
              near(measuresOf(cut.positions, cut.indices).volume / expected, 1, 1e-6, label);
            }
          }
        }
      }
    }
  }
});

test('another part of the circle: a quarter holds a quarter', () => {
  const cut = buildCutBand(classic, 'rest', library, { from: 0, to: 0.25 });
  assert.equal(cut.rows, 91);
  assert.ok(topologyOf(cut.indices, cut.rows * cut.along).closed);
  const step = (2 * Math.PI) / 360;
  const expected = 0.25 * outlineVolume(buildOutline(classic, 'rest', library), 17.5) * (Math.sin(step) / step);
  near(measuresOf(cut.positions, cut.indices).volume / expected, 1, 1e-6);
});

test('a cut that does not fall on a step of the mesh is refused', () => {
  // 0.251 × 360 = 90.36: between two steps.
  assert.throws(() => buildCutBand(classic, 'rest', library, { from: 0.251, to: 0.75 }), RangeError);
  assert.throws(() => buildCutBand(classic, 'rest', library, { from: 0.75, to: 0.25 }), RangeError);
  assert.throws(() => buildCutBand(classic, 'rest', library, { from: 0, to: 1 }), RangeError);
  assert.throws(() => buildCutBand(classic, 'rest', library, { from: 0.75, to: 1.75 }), RangeError);
  assert.throws(() => buildCutBand(classic, 'soon', library, HALF), RangeError);
});
