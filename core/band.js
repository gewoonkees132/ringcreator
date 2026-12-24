// The mesh of a ring: the outline turned round the axis into one closed grid (design document,
// section 16). The grid is addressed with wrap-around in both directions, so there is no seam and
// the solid is closed by construction. The picture and the file come from this one builder.

import { ANY } from './borders.js';
import { clipEars } from './earclip.js';
import { TAU, dcos, dsin } from './math.js';
import { curvesBeside, linedOutline } from './profile.js';
import { reliefOf } from './relief.js';

/** What a ring is turned from: its outline, the steps round, the step of the first row, and the outline at a share of the circle. */
function gridOf(ring, detail, library, around = library.rules.mesh[detail]) {
  if (!around) throw new RangeError(`Unknown level of detail: ${detail}`);
  const outline = linedOutline(ring, detail, library);
  return { outline, around, start: 0, sliceAt: () => outline, ...reliefOf(ring, outline, detail, library) };
}

/**
 * What turns a point of an outline round the axis and writes it into a mesh: (x, y) goes to (ρ cos θ, ρ sin θ, x + W/2),
 * with ρ = D/2 + y. The sides of a ring for wax lie further out.
 */
function turning(positions, normals, { diameter, width, extra = 0 }) {
  const inner = diameter / 2;
  const half = width / 2 + extra;
  return (at, { points, normals: directions, leans }, v, cos, sin) => {
    const rho = inner + points[2 * v + 1];
    const p = 3 * at;
    positions[p] = rho * cos;
    positions[p + 1] = rho * sin;
    positions[p + 2] = points[2 * v] + half;
    const away = directions[2 * v + 1];
    normals[p] = away * cos;
    normals[p + 1] = away * sin;
    normals[p + 2] = directions[2 * v];
    if (leans) {
      normals[p] -= leans[v] * sin;
      normals[p + 1] += leans[v] * cos;
    }
  };
}

/** The square of how far two points of a list lie apart. */
function square(list, p, q) {
  const x = list[3 * p] - list[3 * q];
  const y = list[3 * p + 1] - list[3 * q + 1];
  const z = list[3 * p + 2] - list[3 * q + 2];
  return x * x + y * y + z * z;
}

/** Which of three corners lies on another face than the two others: 0, 1 or 2, or −1 if none does. */
const oddOf = (one, two, three) => (one === two ? (two === three ? -1 : 2) : two === three ? 0 : one === three ? 1 : -1);

/**
 * In a light mesh no point moves onto a border, so the light would run from one facet into the next over a whole cell and sparkle would look soft.
 * So a triangle with two corners on one facet has the light of that one all over: its third corner comes once more for it, behind all other
 * points and in the same place. With its corners on three facets it stays as it is, and beside a point without a face too.
 * @param {{positions: Float32Array, normals: Float32Array, indices: Uint32Array, end: number}} mesh of which `indices` are changed
 * @param {Int32Array} faces the face of every point
 * @returns {{positions: Float32Array, normals: Float32Array}} with the points that come once more
 */
function lightFacets({ positions, normals, indices, end }, faces) {
  const twins = new Int32Array((2 * end) / 3); // per point that comes once more, whose place it has and whose light
  let count = 0;
  for (let k = 0; k < end; k += 3) {
    const one = faces[indices[k]];
    const two = faces[indices[k + 1]];
    const three = faces[indices[k + 2]];
    const odd = oddOf(one, two, three);
    if (odd < 0 || one === ANY || two === ANY || three === ANY) continue;
    twins[2 * count] = indices[k + odd];
    twins[2 * count + 1] = indices[k + ((odd + 1) % 3)];
    indices[k + odd] = faces.length + count++;
  }
  const withTwins = (list, from) => {
    const all = new Float32Array(list.length + 3 * count);
    all.set(list);
    for (let n = 0, at = list.length; n < count; n++) for (let p = 3 * twins[2 * n + from], k = 0; k < 3; k++) all[at++] = list[p + k];
    return all;
  };
  return { positions: withTwins(positions, 0), normals: withTwins(normals, 1) };
}

/**
 * The points of `rows` rows of the grid, from the step `first`, and the triangles of the cells between them, row after row:
 * (u, v), (u + 1, v + 1), (u + 1, v) and (u, v), (u, v + 1), (u + 1, v + 1), v from 0. In this order every normal points outward.
 * Under `bumps` a cell is cut along its shorter diagonal, so that a bead is round. What two directions differ then counts as a tenth
 * of a millimetre. A pattern at rest also moves points onto the borders of its dents and facets, says which way a cell there is cut,
 * and adds points, after those of the grid: two triangles for each (core/borders.js).
 * @param {object} part
 * @param {number} part.first
 * @param {number} part.rows
 * @param {boolean} part.isClosed whether the first row comes after the last
 * @param {number} [part.more] room for how many corners of other triangles, at the end of `indices`
 * @param {boolean} [part.isPicture] whether it is for the picture: there a point comes once for each face whose light it has
 * @returns {{positions: Float32Array, normals: Float32Array, indices: Uint32Array, end: number, starts?: Uint32Array}} the triangles of the
 *   cells end at `end`; `starts` is where those of each cell begin, if not all have two
 */
function buildGrid(grid, ring, { first, rows, isClosed, more = 0, isPicture = false }) {
  const { bumps, follow, spare, isFaceted, outline: { count: along } } = grid;
  const size = rows * along;
  const faces = isPicture && isFaceted && !follow ? new Int32Array(size) : null;
  const most = follow ? Math.floor(spare * rows) : 0;
  const room = (follow && isPicture ? 3 : 1) * (size + most); // where three faces meet a point comes three times
  const all = follow && { points: new Float64Array(2 * room), normals: new Float64Array(2 * room), leans: new Float64Array(room), faces: new Int32Array(room) };
  let positions = new Float32Array(3 * room);
  let normals = new Float32Array(3 * room);
  const turn = turning(positions, normals, ring);
  for (let row = 0; row < rows; row++) {
    const u = (first + row) % grid.around;
    const slice = grid.sliceAt(u / grid.around);
    const theta = (TAU * u) / grid.around;
    const [cos, sin] = [dcos(theta), dsin(theta)];
    for (let v = 0; v < along; v++) turn(row * along + v, slice, v, cos, sin);
    if (all) for (const key of ['points', 'normals', 'leans', 'faces']) all[key].set(slice[key], (all[key].length / room) * row * along);
    faces?.set(slice.faces, row * along);
  }
  const borders = follow?.(all, { size, first, isClosed, most, isPicture });
  if (borders) {
    for (let p = 0; p < borders.count; p++) {
      if (!borders.isMoved(p)) continue;
      const theta = TAU * borders.shareOf(p);
      turn(p, all, p, dcos(theta), dsin(theta));
    }
    [positions, normals] = [positions.slice(0, 3 * borders.count), normals.slice(0, 3 * borders.count)];
  }

  const long = (p, q) => square(positions, p, q) + 0.01 * square(normals, p, q);
  const cells = (isClosed ? rows : rows - 1) * along;
  const end = 6 * (cells + (borders ? borders.added : 0));
  const indices = new Uint32Array(end + more);
  const starts = borders && new Uint32Array(cells + 1).fill(end);
  let next = 0; // in the corners of the cells that a border runs through or along
  for (let a = 0, at = 0; a < cells; a++) {
    if (starts) starts[a] = at;
    if (borders?.counts[a]) {
      for (let k = borders.counts[a]; k > 0; k--) indices[at++] = borders.corners[next++];
      continue;
    }
    const v = a % along;
    const b = v + 1 < along ? a + 1 : a - v;
    const c = (a + along) % size;
    const d = c + b - a;
    const other = bumps?.[v] && long(a, d) - long(b, c) > 1e-5;
    indices[at++] = a;
    indices[at++] = other ? b : d;
    indices[at++] = c;
    indices[at++] = other ? c : a;
    indices[at++] = b;
    indices[at++] = d;
  }
  const mesh = { positions, normals, indices, end, ...(starts && { starts }) };
  return faces ? { ...mesh, ...lightFacets(mesh, faces) } : mesh;
}

/**
 * Builds the mesh of one ring. The axis is z and the ring rests on z = 0. Point (u, v) has the
 * index u × along + v.
 * @param {import('./profile.js').Ring} ring
 * @param {'rest'|'drag'} detail 'rest' is the mesh of the file and of the picture at rest
 * @param {number} [steps] the number of steps round, if not that of the level of detail; a relief has its own
 * @param {boolean} [isPicture] whether a point comes once for each face of a pattern whose light it has: buildPicture asks that
 * @returns {{around: number, along: number, positions: Float32Array, normals: Float32Array, indices: Uint32Array, start?: number, bumps?: Uint8Array,
 *   starts?: Uint32Array}} `positions` in millimetres; `normals` are for the picture; with beads `start` is the step of
 *   the circle of the first points, which is otherwise 0; with a relief `bumps` says per step of the outline
 *   whether its cells are cut along their shorter diagonal: which one that is changes with the design. With a pattern at rest
 *   the points that its borders add come after those of the grid, and `starts` says where in `indices` the triangles of each cell begin
 */
export function buildBand(ring, detail, library, steps, isPicture) {
  const grid = gridOf(ring, detail, library, steps);
  const { around, start, bumps, outline: { count: along } } = grid;
  const { end, ...mesh } = buildGrid(grid, ring, { first: start, rows: around, isClosed: true, isPicture });
  return { around, along, ...mesh, ...(start && { start }), ...(bumps && { bumps }) };
}

/**
 * Builds a ring cut open, for the picture: the same grid over part of the circle, closed with two
 * flat caps on the points of the first and the last row.
 * @param {{from: number, to: number}} arc the part that is kept, as shares of the circle, past 1 in
 *   its next round; a share falls on a step of the mesh. 0.25 is the top of a standing ring
 * @param {boolean} [isPicture] as in buildBand
 * @returns {{rows: number, along: number, positions: Float32Array, normals: Float32Array,
 *   indices: Uint32Array, capStart: number, outline: Float32Array}} point (r, v) has the index
 *   r × along + v; the caps' triangles start at `indices[capStart]`, the cap at `from` first;
 *   `outline` holds the x, y of the points of either cap; with a relief it is that of the cap at
 *   `from`, and `far` that of the other; `start`, `bumps` and `starts` are those of buildBand
 */
export function buildCutBand(ring, detail, library, arc, isPicture) {
  const grid = gridOf(ring, detail, library);
  const { around, start, bumps, sliceAt, outline: { count: along } } = grid;
  const first = arc.from * around;
  const last = arc.to * around;
  if (!Number.isInteger(first - start) || !Number.isInteger(last - start) || first < 0 || last <= first || last - first >= around) {
    throw new RangeError(`A cut from ${arc.from} to ${arc.to} does not fall on the ${around} steps of the mesh`);
  }

  // With a relief the two ends differ: one goes through a bead, say, and the other through a gap.
  const [near, far] = [first, last].map((step) => sliceAt(step / around).points.slice());
  const ears = clipEars(near, along);
  const farEars = bumps ? clipEars(far, along) : ears;
  const rows = last - first + 1;
  const { end: capStart, ...mesh } = buildGrid(grid, ring, { first, rows, isClosed: false, more: 2 * ears.length, isPicture });
  const { indices } = mesh;
  let at = capStart;
  // An outline that runs anticlockwise looks the way the ring turns. The cap at the start
  // looks the other way, so its triangles are turned over; the cap at the end is as it is.
  for (let t = 0; t < ears.length; t += 3) {
    indices[at++] = ears[t];
    indices[at++] = ears[t + 2];
    indices[at++] = ears[t + 1];
  }
  const end = (rows - 1) * along;
  for (let t = 0; t < farEars.length; t++) indices[at++] = end + farEars[t];

  return { rows, along, ...mesh, capStart, outline: Float32Array.from(near), ...(bumps && { far: Float32Array.from(far), bumps }), ...(start && { start }) };
}

/**
 * Which steps of the outline carry the surface: those of the strips that are not bright. A
 * strip begins and ends on a curve, and `rules.edge.bright` of it, from the other side, stays bright.
 * @returns {boolean[]} per step v, from the outline's point v to the next
 */
function carried(outline, strips, library) {
  const { bright } = library.rules.edge;
  const runs = strips.filter((strip) => !strip.bright).map((strip) => {
    const [[a, b], [c, d]] = curvesBeside(outline, strip);
    return [a + Math.round(bright * (b - a)), d - Math.round(bright * (d - c))];
  });
  return Array.from({ length: outline.count }, (_, v) => runs.some(([from, to]) => v >= from && v < to));
}

/**
 * The place of every point of the grid in the picture of the grain. The lines of the grain run
 * along the first of the two places, so the direction of the surface is in the places and not in
 * the picture. Round the ring lies a whole number of pictures, so that the grain closes; across the
 * band it is measured along the outline, from the middle, or with lines from the right edge, so
 * that it stays put on both sides of a groove that moves.
 */
function placeGrain({ count, points, curves }, rows, size, first, around, ring, detail, library) {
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
  // In a whole ring the last row comes after all other points; those that a pattern adds have no grain.
  const places = new Float32Array(2 * Math.max(size, rows * count, size + (rows > around ? count : 0)));
  for (let row = 0; row < rows; row++) {
    const u = (pictures * (first + row)) / around;
    for (let v = 0; v < count; v++) {
      const w = across[v] / (tile * slant);
      const at = 2 * ((row === around ? size : row * count) + v);
      places[at] = direction === 'across' ? w : direction === 'slanted' ? u + w : u;
      places[at + 1] = direction === 'across' ? u : direction === 'slanted' ? w - u : w;
    }
  }
  return places;
}

/**
 * Builds the mesh of a ring for the picture: what buildBand gives, or buildCutBand with an
 * `arc`. Where the outside carries a surface the polished triangles come first (section 34), and
 * the whole ring has its first row of points once more at the end, where the grain has gone round.
 * @returns {object} the mesh; with a surface also `split`, where the triangles that carry it
 *   begin in `indices` (the caps of a cut ring stay last), `carries`, the steps of the outline
 *   that do, as text, and `places`, two numbers per point, in pictures of the grain
 */
export function buildPicture(ring, detail, library, arc) {
  const { starts, ...mesh } = arc ? buildCutBand(ring, detail, library, arc, true) : buildBand(ring, detail, library, undefined, true);
  if (!ring.strips?.some((strip) => !strip.bright)) return mesh;
  const { along } = mesh;
  const points = mesh.positions.length / 3;
  const startOf = (cell) => (starts ? starts[cell] : 6 * cell);
  const { outline, around, start } = gridOf(ring, detail, library);
  const carries = carried(outline, ring.strips, library).map(Number).join('');
  const rows = mesh.rows ?? around + 1; // with the last one, which in a whole ring is the first again
  // In the last column the points of the first row are those of the last.
  if (!arc) for (let k = startOf((around - 1) * along); k < mesh.indices.length; k++) if (mesh.indices[k] < along) mesh.indices[k] += points;

  const indices = mesh.indices.slice(); // with the caps where they are
  let at = 0;
  let split = 0;
  for (const one of [/0+/g, /1+/g]) {
    const runs = [...carries.matchAll(one)];
    split = at;
    for (let row = 0; row < rows - 1; row++) {
      for (const { index, 0: run } of runs) {
        const cell = row * along + index;
        const part = mesh.indices.subarray(startOf(cell), startOf(cell + run.length));
        indices.set(part, at);
        at += part.length;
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
    carries,
    places: placeGrain(outline, rows, points, arc ? arc.from * around : start, around, ring, detail, library),
  };
}
