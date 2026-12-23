// The mesh of a ring: the outline turned round the axis into one closed grid (design
// document, section 16). The grid is addressed with wrap-around in both directions, so
// there is no seam to stitch, no point is computed twice and the solid is closed by
// construction. The picture and the file come from this one builder at different step counts;
// for the picture the triangles are then sorted into what is polished and what carries the
// surface (section 34), which no file has.

import { clipEars } from './earclip.js';
import { TAU, dcos, dsin } from './math.js';
import { linedOutline } from './profile.js';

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
  const outline = linedOutline(ring, detail, library);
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
  const outline = linedOutline(ring, detail, library);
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

const NEAR = 0.001; // mm: how far beside the end of a strip its curve may begin

/**
 * Which steps of the outline carry the surface: those of the strips that are not bright. A
 * strip begins and ends on a curve, and `rules.edge.bright` of it, from the other side, stays bright.
 * @returns {boolean[]} per step v, from the outline's point v to the next
 */
function carried({ count, points, curves }, strips, library) {
  const { bright } = library.rules.edge;
  const runs = strips.filter((strip) => !strip.bright).map((strip) => {
    const [a, b] = curves.filter(([first]) => points[2 * first] > strip.to - NEAR).at(-1);
    const [c, d] = curves.find(([, last]) => points[2 * last] < strip.from + NEAR);
    return [a + Math.round(bright * (b - a)), d - Math.round(bright * (d - c))];
  });
  return Array.from({ length: count }, (_, v) => runs.some(([from, to]) => v >= from && v < to));
}

/**
 * Where the grain lies: the place in its picture of every point of the grid. The lines of the
 * grain run along the first of the two places, so the direction of the surface is in the
 * places and not in the picture. Round the ring lies a whole number of pictures, so that the
 * grain closes; across the band it is measured along the outline, from the middle. With lines
 * it is from the right edge, so that it stays put on both sides of a groove that moves.
 */
function placeGrain({ count, points, curves }, rows, first, around, ring, detail, library) {
  const { tile } = library.rules.grain;
  const last = count - library.rules.outline[detail].face - 1; // of the curve at C4
  const start = curves.length > 2 ? curves[0][0] : last / 2;
  const across = new Float64Array(count);
  for (const way of [1, -1]) {
    for (let v = start + way; v >= 0 && v <= last; v += way) {
      const [dx, dy] = [points[2 * v] - points[2 * (v - way)], points[2 * v + 1] - points[2 * (v - way) + 1]];
      across[v] = across[v - way] + way * Math.sqrt(dx * dx + dy * dy);
    }
  }
  const length = TAU * (ring.diameter / 2 + ring.thickness);
  const { direction } = ring.surface;
  const slant = direction === 'slanted' ? Math.sqrt(2) : 1;
  const pictures = Math.max(1, Math.round(length / (tile * slant)));
  const places = new Float32Array(2 * rows * count);
  for (let row = 0; row < rows; row++) {
    const u = (pictures * (first + row)) / around;
    for (let v = 0; v < count; v++) {
      const w = across[v] / (tile * slant);
      const at = 2 * (row * count + v);
      places[at] = direction === 'across' ? w : direction === 'slanted' ? u + w : u;
      places[at + 1] = direction === 'across' ? u : direction === 'slanted' ? w - u : w;
    }
  }
  return places;
}

/**
 * Builds the mesh of a ring for the picture: what buildBand gives, or buildCutBand with an
 * `arc`. Where the outside carries a surface, the same triangles come in two parts, the
 * polished ones first, and every point has its place in the grain. The whole ring then has its
 * first row of points once more at the end, where the grain has gone round.
 * @param {import('./details.js').PictureRing} ring
 * @param {'rest'|'drag'} detail
 * @param {{from: number, to: number}} [arc] the part that is kept of a ring that is cut open
 * @returns {object} the mesh; with a surface also `split`, where the triangles that carry it
 *   begin in `indices` (the caps of a cut ring stay last), `carries`, the steps of the outline
 *   that do, as text, and `places`, two numbers per point, in pictures of the grain
 */
export function buildPicture(ring, detail, library, arc) {
  const mesh = arc ? buildCutBand(ring, detail, library, arc) : buildBand(ring, detail, library);
  if (!ring.strips?.some((strip) => !strip.bright)) return mesh;
  const { along } = mesh;
  const outline = linedOutline(ring, detail, library);
  const carries = carried(outline, ring.strips, library);
  const cells = (mesh.capStart ?? mesh.indices.length) / 6;
  const rows = cells / along + 1; // with the last one, which in a whole ring is the first again
  const around = library.rules.mesh[detail];

  const indices = mesh.indices.slice(); // with the caps where they are
  let at = 0;
  let split = 0;
  for (const part of [false, true]) {
    split = at;
    for (let cell = 0; cell < cells; cell++) {
      if (carries[cell % along] !== part) continue;
      for (let k = 6 * cell; k < 6 * cell + 6; k++) {
        const index = mesh.indices[k];
        // In the last column the points of the first row are those of the last.
        indices[at++] = !arc && cell >= cells - along && index < along ? index + (rows - 1) * along : index;
      }
    }
  }
  const whole = (list) => {
    const longer = new Float32Array(list.length + 3 * along);
    longer.set(list);
    longer.set(list.subarray(0, 3 * along), list.length);
    return longer;
  };
  return {
    ...mesh,
    ...(arc ? {} : { positions: whole(mesh.positions), normals: whole(mesh.normals) }),
    indices,
    split,
    carries: carries.map(Number).join(''),
    places: placeGrain(outline, rows, arc ? arc.from * around : 0, around, ring, detail, library),
  };
}
