// The 3D file: binary STL in millimetres (design document, section 16 "The file").
// The same mesh always gives the same bytes: no date, no name, and every number written
// little-endian whatever the machine.

import { buildBand } from './band.js';

/** The text at the start of the 80-byte header. It never starts with the word "solid". */
export const STL_HEADER = 'Ringcreator STL, millimetres';
/** What a browser calls such a file. */
export const STL_TYPE = 'model/stl';

const HEADER_BYTES = 80;
const TRIANGLE_BYTES = 50;

/**
 * Writes a mesh as a binary STL.
 *
 * Triangles are written in the order of `indices`: the normal, the three corners, and two
 * attribute bytes that are 0. A normal is (B − A) × (C − A) for the corners as they are in
 * the file, 32-bit floats, worked out in double precision, brought to length 1 and then
 * rounded to 32-bit floats; a zero is always written as +0.
 *
 * @param {{positions: Float32Array, indices: Uint32Array}} mesh x, y, z per point, already
 *   rounded to 32-bit floats; three indices per triangle
 * @returns {Uint8Array} 84 + 50 × triangles bytes
 */
export function writeStl({ positions, indices }) {
  const triangles = indices.length / 3;
  const bytes = new Uint8Array(HEADER_BYTES + 4 + TRIANGLE_BYTES * triangles);
  const view = new DataView(bytes.buffer);
  for (let index = 0; index < STL_HEADER.length; index++) bytes[index] = STL_HEADER.charCodeAt(index);
  view.setUint32(HEADER_BYTES, triangles, true);

  let at = HEADER_BYTES + 4;
  for (let t = 0; t < triangles; t++) {
    const a = 3 * indices[3 * t];
    const b = 3 * indices[3 * t + 1];
    const c = 3 * indices[3 * t + 2];
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz);
    // Rounded to 32 bits first, because that can make a zero of a tiny negative number;
    // adding 0 then turns −0 into +0 and leaves every other number as it is.
    view.setFloat32(at, Math.fround(nx / length) + 0, true);
    view.setFloat32(at + 4, Math.fround(ny / length) + 0, true);
    view.setFloat32(at + 8, Math.fround(nz / length) + 0, true);
    at += 12;
    for (const corner of [a, b, c]) {
      view.setFloat32(at, positions[corner], true);
      view.setFloat32(at + 4, positions[corner + 1], true);
      view.setFloat32(at + 8, positions[corner + 2], true);
      at += 12;
    }
    at += 2; // the attribute bytes stay 0
  }
  return bytes;
}

/**
 * The 3D file of one ring: the 96-point outline turned round in the steps of the mesh at rest.
 * @param {import('./profile.js').Ring} ring
 * @returns {Uint8Array}
 */
export function ringStl(ring, library) {
  return writeStl(buildBand(ring, 'rest', library));
}
