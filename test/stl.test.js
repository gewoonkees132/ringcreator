// The 3D file (design document, section 16 "The file" and the file tests of section 20).
// The solid tests of section 20 are run here on the bytes of the file, read back: what the
// jeweller's printer gets.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadLibrary } from './helpers/library.js';
import { cornersOf, crossOf, inwardFacing, measuresOf, readStl, topologyOf, weld } from './helpers/solid.js';
import { firstDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { buildOutline, ringOf } from '../core/profile.js';
import { outlineVolume, ringVolume } from '../core/measure.js';
import { buildBand } from '../core/band.js';
import { writeStl, ringStl } from '../core/stl.js';

const library = loadLibrary();
const near = (actual, expected, tolerance, message) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected} within ${tolerance}`,
);

/** A small solid by hand: a tetrahedron with outward-facing triangles. */
const tetrahedron = {
  positions: Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
  indices: Uint32Array.from([0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3]),
};

/** Each ring of the six starting pairs: ring A at 17.5 mm and ring B at 20.0 mm. */
function* startingRings() {
  for (const start of library.designs.designs) {
    const { design } = applyOperation(firstDesign(library), 'startFrom', { design: start.id }, library);
    for (const index of [0, 1]) yield { id: `${start.id}-${'ab'[index]}`, ring: ringOf(design, index) };
  }
}

// ── The bytes ───────────────────────────────────────────────────────────────

test('length is 84 + 50 × triangles', () => {
  assert.equal(writeStl(tetrahedron).length, 84 + 50 * 4);
  const classic = ringOf(firstDesign(library), 0);
  // 69,120 triangles: 3.5 MB per ring.
  assert.equal(ringStl(classic, library).length, 84 + 50 * 69120);
});

test('the header is the text "Ringcreator STL, millimetres", filled up with zero bytes', () => {
  const bytes = writeStl(tetrahedron);
  assert.ok(bytes instanceof Uint8Array);
  const text = 'Ringcreator STL, millimetres';
  assert.equal(text.length, 28);
  assert.equal(String.fromCharCode(...bytes.subarray(0, 28)), text);
  for (let index = 28; index < 80; index++) assert.equal(bytes[index], 0, `byte ${index}`);
  // It never starts with the word "solid", which would make a reader take it for a text file.
  assert.notEqual(String.fromCharCode(...bytes.subarray(0, 5)).toLowerCase(), 'solid');
});

test('then the number of triangles as an unsigned 32-bit whole number, little-endian', () => {
  assert.deepEqual([...writeStl(tetrahedron).subarray(80, 84)], [4, 0, 0, 0]);
  const classic = ringOf(firstDesign(library), 0);
  // 69,120 = 0x00010E00
  assert.deepEqual([...ringStl(classic, library).subarray(80, 84)], [0x00, 0x0e, 0x01, 0x00]);
});

test('a triangle: the normal, the three corners, and two attribute bytes that are 0', () => {
  const bytes = writeStl(tetrahedron);
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const floats = (at, count) => Array.from({ length: count }, (_, k) => view.getFloat32(at + 4 * k, true));
  // Triangle 0 is (0,0,0), (0,1,0), (1,0,0): it faces down, (0, 0, −1).
  assert.deepEqual(floats(84, 12), [0, 0, -1, 0, 0, 0, 0, 1, 0, 1, 0, 0]);
  assert.equal(view.getUint16(84 + 48, true), 0);
  // Triangle 3 is (1,0,0), (0,1,0), (0,0,1): its normal is (1, 1, 1) ÷ √3.
  const third = Math.fround(1 / Math.sqrt(3));
  assert.deepEqual(floats(84 + 150, 3), [third, third, third]);
  assert.equal(view.getUint16(84 + 150 + 48, true), 0);
});

test('a zero in a normal is always written as +0', () => {
  // (B − A) × (C − A) for A (0,0,0), B (0,−1,0), C (1,1,0): the first number is
  // (−1 × 0) − (0 × 1), which is −0 in floating point.
  const cross = crossOf([0, 0, 0, 0, -1, 0, 1, 1, 0]);
  assert.ok(Object.is(cross[0], -0), 'the example gives a negative zero');
  const bytes = writeStl({ positions: Float32Array.from([0, 0, 0, 0, -1, 0, 1, 1, 0]), indices: Uint32Array.from([0, 1, 2]) });
  assert.deepEqual([...bytes.subarray(84, 96)], [0, 0, 0, 0, 0, 0, 0, 0, 0x00, 0x00, 0x80, 0x3f]); // +0, +0, 1
});

test('a normal is worked out from the corners as rounded, in double precision, and then rounded', () => {
  const band = buildBand(ringOf(firstDesign(library), 0), 'rest', library);
  const file = readStl(writeStl(band));
  for (const t of [0, 1, 191, 4000, 69119]) {
    const [x, y, z] = crossOf(cornersOf(band.positions, band.indices, t));
    const length = Math.sqrt(x * x + y * y + z * z);
    assert.deepEqual([...file.normals.subarray(3 * t, 3 * t + 3)], [x / length, y / length, z / length].map(Math.fround), `triangle ${t}`);
  }
});

test('the bytes read back give the same solid: every corner, in the order of the cells', () => {
  for (const detail of ['rest', 'drag']) {
    const band = buildBand(ringOf(firstDesign(library), 1), detail, library);
    const file = readStl(writeStl(band));
    assert.equal(file.count, band.indices.length / 3);
    const expected = new Float32Array(3 * band.indices.length);
    band.indices.forEach((index, corner) => expected.set(band.positions.subarray(3 * index, 3 * index + 3), 3 * corner));
    assert.deepEqual(file.corners, expected);
    assert.ok(file.attributes.every((attribute) => attribute === 0));
  }
});

test('a number that only becomes zero when it is rounded to 32 bits is written as +0 too', () => {
  // A (0,0,0), B (1e-20, 0, 0), C (0, 1e20, 1e-30): the normal is (0, −1e-50, 1) before it is
  // rounded, and −1e-50 is far under the smallest 32-bit float.
  const positions = Float32Array.from([0, 0, 0, 1e-20, 0, 0, 0, 1e20, 1e-30]);
  const [, y, z] = crossOf([...positions]);
  assert.ok(y < 0 && Object.is(Math.fround(y / z), -0), 'the example rounds to a negative zero');
  const bytes = writeStl({ positions, indices: Uint32Array.from([0, 1, 2]) });
  assert.deepEqual([...bytes.subarray(84, 96)], [0, 0, 0, 0, 0, 0, 0, 0, 0x00, 0x00, 0x80, 0x3f]); // +0, +0, 1
});

// ── The solid in the file ───────────────────────────────────────────────────

test('the file of each ring of the six starting pairs is a solid', () => {
  for (const { id, ring } of startingRings()) {
    const file = readStl(ringStl(ring, library));
    assert.equal(file.count, 69120, id);
    const { positions, indices } = weld(file.corners);
    const points = positions.length / 3;

    // No two points of the grid fall together after rounding to 32 bits.
    assert.equal(points, 360 * 96, `${id}: points`);
    const topology = topologyOf(indices, points);
    assert.equal(topology.closed, true, `${id}: every edge once in each direction`);
    assert.equal(topology.pieces, 1, `${id}: one piece`);
    assert.equal(points - topology.edges + file.count, 0, `${id}: points − edges + triangles`);

    const measures = measuresOf(positions, indices);
    assert.ok(measures.leastArea > 1e-7, `${id}: an empty triangle`);
    // Every normal in the file has length 1 and points outward.
    const stored = (t) => [file.normals[3 * t], file.normals[3 * t + 1], file.normals[3 * t + 2]];
    assert.equal(inwardFacing(positions, indices, ring, stored), 0, `${id}: a normal points inward`);
    for (let t = 0; t < file.count; t++) near(Math.hypot(...stored(t)), 1, 1e-6, `${id}: the length of normal ${t}:`);

    // The box around the ring equals size, width and thickness within 0.001 mm.
    const outer = ring.diameter / 2 + ring.thickness;
    near(measures.leastRadius * 2, ring.diameter, 0.001, `${id}: the size:`);
    near(measures.box.max[2] - measures.box.min[2], ring.width, 0.001, `${id}: the width:`);
    near(measures.mostRadius - measures.leastRadius, ring.thickness, 0.001, `${id}: the thickness:`);
    assert.equal(measures.box.min[2], 0, `${id}: the ring rests on z = 0`);
    near(measures.box.max[0], outer, 0.001, `${id}: the box:`);
    near(measures.box.min[1], -outer, 0.001, `${id}: the box:`);

    // The volume: the exact volume of the outline × sin(2π/U) ÷ (2π/U), within one part in a million.
    const step = (2 * Math.PI) / 360;
    const exact = ringVolume(ring, library) * (Math.sin(step) / step);
    assert.ok(Math.abs(measures.volume / exact - 1) < 1e-6, `${id}: the volume ${measures.volume} against ${exact}`);
  }
});

test('the file is the 96-point outline turned round in 360 steps', () => {
  const ring = ringOf(firstDesign(library), 0);
  assert.deepEqual(ringStl(ring, library), writeStl(buildBand(ring, 'rest', library)));
  const outline = buildOutline(ring, 'rest', library);
  assert.equal(outlineVolume(outline, ring.diameter), ringVolume(ring, library));
});

// ── Same design, same bytes ─────────────────────────────────────────────────

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

test('the same ring gives the same bytes', () => {
  const ring = ringOf(firstDesign(library), 1);
  assert.equal(sha256(ringStl(ring, library)), sha256(ringStl({ ...ring, profile: { ...ring.profile } }, library)));
});
