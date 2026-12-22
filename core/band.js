// The mesh of a ring: the outline turned round the axis into one closed grid (design
// document, section 16). The grid is addressed with wrap-around in both directions, so
// there is no seam to stitch, no point is computed twice and the solid is closed by
// construction. The picture and the file come from this one builder at different step counts.

import { clipEars } from './earclip.js';
import { TAU, dcos, dsin } from './math.js';
import { buildOutline } from './profile.js';

/**
 * Writes one row of the grid: the outline turned to step u of `around`.
 * Step u turns the outline point (x, y) to (ρ cos θ, ρ sin θ, x + W/2), with ρ = D/2 + y
 * and θ = 2π u / U.
 */
function fillRow(positions, normals, row, u, around, outline, inner, half) {
  const along = outline.count;
  const theta = (TAU * u) / around;
  const cos = dcos(theta);
  const sin = dsin(theta);
  for (let v = 0; v < along; v++) {
    const rho = inner + outline.points[2 * v + 1];
    const p = 3 * (row * along + v);
    positions[p] = rho * cos;
    positions[p + 1] = rho * sin;
    positions[p + 2] = outline.points[2 * v] + half;
    // The outline's normal has a part along the axis and a part away from it.
    const away = outline.normals[2 * v + 1];
    normals[p] = away * cos;
    normals[p + 1] = away * sin;
    normals[p + 2] = outline.normals[2 * v];
  }
}

/**
 * Writes the two triangles of every cell between the row `row` and the row `nextRow`:
 * (u, v), (u + 1, v + 1), (u + 1, v) and (u, v), (u, v + 1), (u + 1, v + 1), v from 0.
 * In this order every normal points outward.
 * @returns {number} where the next triangle goes
 */
function fillCells(indices, at, row, nextRow, along) {
  for (let v = 0; v < along; v++) {
    const up = (v + 1) % along;
    indices[at++] = row * along + v;
    indices[at++] = nextRow * along + up;
    indices[at++] = nextRow * along + v;
    indices[at++] = row * along + v;
    indices[at++] = row * along + up;
    indices[at++] = nextRow * along + up;
  }
  return at;
}

/**
 * Builds the mesh of one ring.
 *
 * The axis is z and the ring rests on z = 0. Point (u, v) has the index u × along + v. The
 * triangles come cell by cell, u from 0 and within it v from 0.
 *
 * @param {import('./profile.js').Ring} ring
 * @param {'rest'|'drag'} detail 'rest' is the mesh of the file and of the picture at rest
 * @param {number} [around] the number of steps round the circle; that of the level of detail by default
 * @returns {{around: number, along: number, positions: Float32Array, normals: Float32Array, indices: Uint32Array}}
 *   `positions` holds x, y, z per point in millimetres, each rounded to a 32-bit float once;
 *   `normals` the direction square to the surface at each point, for the picture
 */
export function buildBand(ring, detail, library, around = library.rules.mesh[detail]) {
  if (!around) throw new RangeError(`Unknown level of detail: ${detail}`);
  const outline = buildOutline(ring, detail, library);
  const along = outline.count;

  const positions = new Float32Array(3 * around * along);
  const normals = new Float32Array(3 * around * along);
  for (let u = 0; u < around; u++) fillRow(positions, normals, u, u, around, outline, ring.diameter / 2, ring.width / 2);

  const indices = new Uint32Array(6 * around * along);
  let at = 0;
  for (let u = 0; u < around; u++) at = fillCells(indices, at, u, (u + 1) % around, along);
  return { around, along, positions, normals, indices };
}

/**
 * Builds a ring cut open: the same grid over part of the circle, closed with two flat
 * caps. It is for the picture only.
 *
 * Row r is step `from × U + r` of the whole ring, so every point is the whole ring's. The
 * caps use the points of the first and the last row and are cut into triangles by ear
 * clipping; their triangles come after the band's, the cap at `from` first.
 *
 * @param {import('./profile.js').Ring} ring
 * @param {'rest'|'drag'} detail
 * @param {{from: number, to: number}} arc the part that is kept, as shares of the circle
 *   from 0 to 1; a share falls on a step of the mesh. 0.25 is the top of a standing ring,
 *   0.75 its bottom
 * @returns {{rows: number, along: number, positions: Float32Array, normals: Float32Array,
 *   indices: Uint32Array, capStart: number, outline: Float32Array}}
 *   point (r, v) has the index r × along + v; the caps' triangles start at `indices[capStart]`;
 *   `outline` holds the x, y of the outline's points, which is the shape of either cap
 */
export function buildCutBand(ring, detail, library, arc) {
  const around = library.rules.mesh[detail];
  if (!around) throw new RangeError(`Unknown level of detail: ${detail}`);
  const first = arc.from * around;
  const last = arc.to * around;
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 || last <= first || last - first >= around) {
    throw new RangeError(`A cut from ${arc.from} to ${arc.to} does not fall on the ${around} steps of the mesh`);
  }
  const outline = buildOutline(ring, detail, library);
  const along = outline.count;
  const rows = last - first + 1;

  const positions = new Float32Array(3 * rows * along);
  const normals = new Float32Array(3 * rows * along);
  for (let row = 0; row < rows; row++) fillRow(positions, normals, row, first + row, around, outline, ring.diameter / 2, ring.width / 2);

  const ears = clipEars(outline.points, along);
  const capStart = 6 * (rows - 1) * along;
  const indices = new Uint32Array(capStart + 2 * ears.length);
  let at = 0;
  for (let row = 0; row < rows - 1; row++) at = fillCells(indices, at, row, row + 1, along);
  // An outline that runs anticlockwise looks the way the ring turns. The cap at the start
  // looks the other way, so its triangles are turned over; the cap at the end is as it is.
  for (let t = 0; t < ears.length; t += 3) {
    indices[at++] = ears[t];
    indices[at++] = ears[t + 2];
    indices[at++] = ears[t + 1];
  }
  const end = (rows - 1) * along;
  for (let t = 0; t < ears.length; t++) indices[at++] = end + ears[t];

  return { rows, along, positions, normals, indices, capStart, outline: Float32Array.from(outline.points) };
}
