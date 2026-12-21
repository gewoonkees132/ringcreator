// The mesh of a ring: the outline turned round the axis into one closed grid (design
// document, section 16). The grid is addressed with wrap-around in both directions, so
// there is no seam to stitch, no point is computed twice and the solid is closed by
// construction. The picture and the file come from this one builder at different step counts.

import { TAU, dcos, dsin } from './math.js';
import { buildOutline } from './profile.js';

/**
 * Builds the mesh of one ring.
 *
 * The axis is z and the ring rests on z = 0. Step u of U turns the outline point (x, y) to
 * (ρ cos θ, ρ sin θ, x + W/2), with ρ = D/2 + y and θ = 2π u / U. Point (u, v) has the
 * index u × along + v. Cell (u, v) gives the triangles (u, v), (u + 1, v + 1), (u + 1, v)
 * and (u, v), (u, v + 1), (u + 1, v + 1), cell by cell, u from 0 and within it v from 0; in
 * this order every normal points outward.
 *
 * @param {import('./profile.js').Ring} ring
 * @param {'rest'|'drag'} detail 'rest' is the mesh of the file and of the picture at rest
 * @returns {{around: number, along: number, positions: Float32Array, normals: Float32Array, indices: Uint32Array}}
 *   `positions` holds x, y, z per point in millimetres, each rounded to a 32-bit float once;
 *   `normals` the direction square to the surface at each point, for the picture
 */
export function buildBand(ring, detail, library) {
  const around = library.rules.mesh[detail];
  if (!around) throw new RangeError(`Unknown level of detail: ${detail}`);
  const outline = buildOutline(ring, detail, library);
  const along = outline.count;
  const inner = ring.diameter / 2;
  const half = ring.width / 2;

  const positions = new Float32Array(3 * around * along);
  const normals = new Float32Array(3 * around * along);
  for (let u = 0; u < around; u++) {
    const theta = (TAU * u) / around;
    const cos = dcos(theta);
    const sin = dsin(theta);
    for (let v = 0; v < along; v++) {
      const rho = inner + outline.points[2 * v + 1];
      const p = 3 * (u * along + v);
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

  const indices = new Uint32Array(6 * around * along);
  let at = 0;
  for (let u = 0; u < around; u++) {
    const next = (u + 1) % around;
    for (let v = 0; v < along; v++) {
      const up = (v + 1) % along;
      indices[at++] = u * along + v;
      indices[at++] = next * along + up;
      indices[at++] = next * along + v;
      indices[at++] = u * along + v;
      indices[at++] = u * along + up;
      indices[at++] = next * along + up;
    }
  }
  return { around, along, positions, normals, indices };
}
