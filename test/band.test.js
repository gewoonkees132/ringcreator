// The mesh of a ring: the outline turned round the axis into one closed grid (design
// document, section 16 "Turning it round" and "Resolution in M1", and the solid tests of
// section 20).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, copyOf } from './helpers/library.js';
import { cornersOf, crossOf, inwardFacing, measuresOf, topologyOf } from './helpers/solid.js';
import { standardProfile } from '../core/library.js';
import { buildOutline } from '../core/profile.js';
import { outlineVolume } from '../core/measure.js';
import { buildBand } from '../core/band.js';

const library = loadLibrary();
const ring = (type, width, thickness, diameter = 17.5, tuning = {}) => ({
  profile: { ...standardProfile(library, type), ...tuning }, width, thickness, diameter,
});
const near = (actual, expected, tolerance, message) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected} within ${tolerance}`,
);
const classic = ring('court', 4, 1.7);

/**
 * The ends of every range, in every combination: each fine-tuning value a shape uses at its
 * lowest and its highest, the narrowest and the widest, the thinnest and the thickest, the
 * smallest and the largest size.
 */
function* extremes() {
  const ends = (slider) => (slider === null ? [0] : [slider.min, slider.max]);
  for (const profile of library.profiles) {
    for (const dome of ends(profile.dome)) {
      for (const inside of ends(profile.inside)) {
        for (const edge of ends(profile.edge)) {
          for (const width of [library.rules.width.min, library.rules.width.max]) {
            for (const thickness of [library.rules.thickness.min, library.rules.thickness.max]) {
              for (const diameter of [library.sizes.diameter.min, library.sizes.diameter.max]) {
                yield {
                  label: `${profile.id} dome ${dome} inside ${inside} edge ${edge}, ${width} × ${thickness} at ${diameter}`,
                  ring: ring(profile.id, width, thickness, diameter, { dome, inside, edge }),
                };
              }
            }
          }
        }
      }
    }
  }
}

// ── The grid ────────────────────────────────────────────────────────────────

test('at rest and in the file 360 × 96 points and 69,120 triangles; while dragging 192 × 64', () => {
  const rest = buildBand(classic, 'rest', library);
  assert.equal(rest.around, 360);
  assert.equal(rest.along, 96);
  assert.equal(rest.positions.length, 3 * 360 * 96);
  assert.equal(rest.normals.length, 3 * 360 * 96);
  assert.equal(rest.indices.length, 3 * 69120);
  assert.ok(rest.positions instanceof Float32Array && rest.normals instanceof Float32Array && rest.indices instanceof Uint32Array);
  const drag = buildBand(classic, 'drag', library);
  assert.equal(drag.around, 192);
  assert.equal(drag.along, 64);
  assert.equal(drag.positions.length, 3 * 192 * 64);
  assert.equal(drag.indices.length, 3 * 2 * 192 * 64);
});

test('step u turns the outline point (x, y) to (ρ cos θ, ρ sin θ, x + W/2), with ρ = D/2 + y and θ = 2π u / U', () => {
  for (const detail of ['rest', 'drag']) {
    const band = buildBand(classic, detail, library);
    const outline = buildOutline(classic, detail, library);
    for (const [u, v] of [[0, 0], [1, 0], [0, 5], [7, 11], [90, 35], [band.around - 1, band.along - 1], [100, 50]]) {
      const x = outline.points[2 * v];
      const y = outline.points[2 * v + 1];
      const rho = 17.5 / 2 + y;
      const theta = (2 * Math.PI * u) / band.around;
      const p = 3 * (u * band.along + v);
      near(band.positions[p], rho * Math.cos(theta), 2e-6, `${detail} (${u}, ${v}) x:`);
      near(band.positions[p + 1], rho * Math.sin(theta), 2e-6, `${detail} (${u}, ${v}) y:`);
      near(band.positions[p + 2], x + 2, 2e-6, `${detail} (${u}, ${v}) z:`);
    }
  }
});

test('the ring rests on z = 0, and its inside and outside are exact', () => {
  const band = buildBand(classic, 'rest', library);
  // The middle of the inside, (0, 0), at step 0: the inside radius, half-way up.
  assert.deepEqual([...band.positions.subarray(3 * 83, 3 * 83 + 3)], [8.75, 0, 2]);
  // The middle of the outside, (0, T).
  assert.deepEqual([...band.positions.subarray(3 * 35, 3 * 35 + 3)], [Math.fround(8.75 + 1.7), 0, 2]);
  // A point of the right side lies at z = W, one of the left side at z = 0.
  assert.equal(band.positions[3 * 10 + 2], 4);
  assert.equal(band.positions[3 * 60 + 2], 0);
});

test('cell (u, v) gives the triangles (u, v), (u + 1, v + 1), (u + 1, v) and (u, v), (u, v + 1), (u + 1, v + 1), cell by cell', () => {
  const band = buildBand(classic, 'rest', library);
  const U = band.around;
  const N = band.along;
  const at = (u, v) => (u % U) * N + (v % N);
  const cell = (u, v) => [...band.indices.subarray(6 * (u * N + v), 6 * (u * N + v) + 6)];
  for (const [u, v] of [[0, 0], [0, 1], [0, N - 1], [1, 0], [17, 40], [U - 1, 5], [U - 1, N - 1]]) {
    assert.deepEqual(cell(u, v), [at(u, v), at(u + 1, v + 1), at(u + 1, v), at(u, v), at(u, v + 1), at(u + 1, v + 1)], `cell (${u}, ${v})`);
  }
});

// ── A solid ─────────────────────────────────────────────────────────────────

test('every edge occurs once in each direction; points − edges + triangles = 0; one piece', () => {
  for (const detail of ['rest', 'drag']) {
    const band = buildBand(classic, detail, library);
    const points = band.around * band.along;
    const triangles = band.indices.length / 3;
    const topology = topologyOf(band.indices, points);
    assert.equal(topology.closed, true, detail);
    assert.equal(topology.used, points, `${detail}: every point is used`);
    assert.equal(topology.pieces, 1, detail);
    assert.equal(points - topology.edges + triangles, 0, `${detail}: a ring has one hole`);
  }
});

test('the connections never depend on the ring', () => {
  const other = buildBand(ring('knife-edge', 10, 3, 24), 'drag', library);
  assert.deepEqual(other.indices, buildBand(classic, 'drag', library).indices);
});

test('for every shape at the ends of its ranges: no empty triangle, every normal outward, the box, the volume', () => {
  let count = 0;
  for (const { label, ring: r } of extremes()) {
    for (const detail of ['rest', 'drag']) {
      const band = buildBand(r, detail, library);
      const measures = measuresOf(band.positions, band.indices);
      const where = `${label}, ${detail}:`;
      assert.ok(measures.leastArea > 1e-7, `${where} an empty triangle (${measures.leastArea} mm²)`);
      assert.equal(inwardFacing(band.positions, band.indices, r), 0, `${where} a triangle faces inward`);

      // The box around the ring equals size, width and thickness within 0.001 mm.
      const outer = r.diameter / 2 + r.thickness;
      near(measures.leastRadius, r.diameter / 2, 0.001, `${where} the inside radius:`);
      near(measures.mostRadius, outer, 0.001, `${where} the outside radius:`);
      for (const k of [0, 1]) {
        near(measures.box.min[k], -outer, 0.001, `${where} the box:`);
        near(measures.box.max[k], outer, 0.001, `${where} the box:`);
      }
      near(measures.box.min[2], 0, 0.001, `${where} the box, below:`);
      near(measures.box.max[2], r.width, 0.001, `${where} the box, above:`);

      // The volume equals the exact volume of its own outline × sin(2π/U) ÷ (2π/U), within one part in a million.
      const step = (2 * Math.PI) / band.around;
      const exact = outlineVolume(buildOutline(r, detail, library), r.diameter) * (Math.sin(step) / step);
      assert.ok(Math.abs(measures.volume / exact - 1) < 1e-6, `${where} the volume ${measures.volume} against ${exact}`);
    }
    count += 1;
  }
  // Court and knife-edge have two curves to tune, flat has none: 4 + 2 + 2 + 1 + 2 + 4 = 15
  // shapes, each with two edges, widths, thicknesses and sizes.
  assert.equal(count, 15 * 2 * 2 * 2 * 2);
});

test('the file mesh is 0.005 % under the exact volume', () => {
  const band = buildBand(classic, 'rest', library);
  const exact = outlineVolume(buildOutline(classic, 'rest', library), 17.5);
  const under = 1 - measuresOf(band.positions, band.indices).volume / exact;
  near(under * 100, 0.005, 0.0002);
});

// ── Normals for the picture ─────────────────────────────────────────────────

test('each point carries the direction square to the outline, turned with it: length 1, pointing outward', () => {
  for (const r of [classic, ring('knife-edge', 4, 2, 20), ring('flat', 5, 1.6)]) {
    for (const detail of ['rest', 'drag']) {
      const band = buildBand(r, detail, library);
      const outline = buildOutline(r, detail, library);
      for (const [u, v] of [[0, 0], [3, 9], [50, 35], [band.around - 1, 20], [77, band.along - 1]]) {
        const theta = (2 * Math.PI * u) / band.around;
        const nx = outline.normals[2 * v];
        const ny = outline.normals[2 * v + 1];
        const p = 3 * (u * band.along + v);
        near(band.normals[p], ny * Math.cos(theta), 2e-7);
        near(band.normals[p + 1], ny * Math.sin(theta), 2e-7);
        near(band.normals[p + 2], nx, 2e-7);
      }
      for (let p = 0; p < band.normals.length; p += 3) {
        near(Math.hypot(band.normals[p], band.normals[p + 1], band.normals[p + 2]), 1, 1e-6);
      }
      // Each triangle's own normal agrees with the normals of its three corners.
      for (let t = 0; t < band.indices.length / 3; t += 7) {
        const [fx, fy, fz] = crossOf(cornersOf(band.positions, band.indices, t));
        for (let k = 0; k < 3; k++) {
          const p = 3 * band.indices[3 * t + k];
          assert.ok(fx * band.normals[p] + fy * band.normals[p + 1] + fz * band.normals[p + 2] > 0, `triangle ${t}`);
        }
      }
    }
  }
});

// ── Numbers from the library, the same every time ───────────────────────────

test('the steps round the ring come from the library', () => {
  const tuned = copyOf(library);
  tuned.rules.mesh.drag = 24;
  const band = buildBand(classic, 'drag', tuned);
  assert.equal(band.around, 24);
  assert.equal(band.positions.length, 3 * 24 * 64);
  assert.equal(topologyOf(band.indices, 24 * 64).closed, true);
});

test('the same ring gives the same mesh, number for number', () => {
  const a = buildBand(ring('half-round', 6, 2.3, 20), 'rest', library);
  const b = buildBand(ring('half-round', 6, 2.3, 20), 'rest', library);
  assert.deepEqual(a.positions, b.positions);
  assert.deepEqual(a.normals, b.normals);
  assert.deepEqual(a.indices, b.indices);
});

test('an unknown level of detail is a mistake of the caller', () => {
  assert.throws(() => buildBand(classic, 'fine', library), RangeError);
});
