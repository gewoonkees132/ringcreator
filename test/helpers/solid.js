// What a solid has to be, checked on a mesh of triangles (design document, section 20,
// "Solid"). The checks use the language's own Math: they judge the core, they are not part
// of it.

/** The three corners of triangle t as [ax, ay, az, bx, by, bz, cx, cy, cz]. */
export function cornersOf(positions, indices, t) {
  const out = new Array(9);
  for (let k = 0; k < 3; k++) {
    const p = 3 * indices[3 * t + k];
    out[3 * k] = positions[p];
    out[3 * k + 1] = positions[p + 1];
    out[3 * k + 2] = positions[p + 2];
  }
  return out;
}

/** (B − A) × (C − A), not brought to length 1. */
export function crossOf([ax, ay, az, bx, by, bz, cx, cy, cz]) {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const vx = cx - ax;
  const vy = cy - ay;
  const vz = cz - az;
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}

/**
 * Every edge occurs once in each direction, and the mesh is one piece.
 * @returns {{closed: boolean, edges: number, pieces: number, used: number}} `edges` counts
 *   each edge once, `used` the points that a triangle uses
 */
export function topologyOf(indices, pointCount) {
  const directed = new Set();
  let closed = true;
  const parent = new Int32Array(pointCount).map((_, index) => index);
  const find = (a) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const seen = new Uint8Array(pointCount);
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = indices[t + k];
      const b = indices[t + ((k + 1) % 3)];
      const key = a * pointCount + b;
      if (a === b || directed.has(key)) closed = false; // an edge twice in the same direction
      directed.add(key);
      parent[find(a)] = find(b);
      seen[a] = 1;
    }
  }
  for (const key of directed) {
    const a = Math.floor(key / pointCount);
    const b = key - a * pointCount;
    if (!directed.has(b * pointCount + a)) closed = false; // an edge without its other side
  }
  let pieces = 0;
  let used = 0;
  for (let index = 0; index < pointCount; index++) {
    if (!seen[index]) continue;
    used += 1;
    if (find(index) === index) pieces += 1;
  }
  return { closed, edges: directed.size / 2, pieces, used };
}

/** What topologyOf gives for a closed mesh in one piece that uses every point, for one of hundreds of thousands of triangles: it takes a fifth of the time. */
export function isWhole(indices, pointCount) {
  const next = (k) => indices[k % 3 === 2 ? k - 2 : k + 1];
  // Where the edges lead that leave a point: those of point p stand from first[p] to first[p + 1].
  const first = new Uint32Array(pointCount + 1);
  for (let k = 0; k < indices.length; k += 1) first[indices[k] + 1] += 1;
  for (let p = 0; p < pointCount; p += 1) first[p + 1] += first[p];
  const [ends, filled] = [new Uint32Array(indices.length), first.slice()];
  for (let k = 0; k < indices.length; k += 1) ends[filled[indices[k]]++] = next(k);
  const timesFrom = (a, b) => {
    let times = 0;
    for (let i = first[a]; i < first[a + 1]; i += 1) if (ends[i] === b) times += 1;
    return times;
  };
  // Every edge occurs once in each direction.
  for (let k = 0; k < indices.length; k += 1) {
    const a = indices[k];
    const b = next(k);
    if (a === b || timesFrom(a, b) !== 1 || timesFrom(b, a) !== 1) return false;
  }
  // And from the first point they lead to all others.
  const seen = new Uint8Array(pointCount);
  const reached = [0];
  seen[0] = 1;
  for (const p of reached) {
    for (let i = first[p]; i < first[p + 1]; i += 1) {
      if (seen[ends[i]]) continue;
      seen[ends[i]] = 1;
      reached.push(ends[i]);
    }
  }
  return reached.length === pointCount;
}

/**
 * The measures of a mesh.
 * @returns {{volume: number, leastArea: number, box: {min: number[], max: number[]}, leastRadius: number, mostRadius: number}}
 *   the radii are distances from the z axis
 */
export const measuresOf = (positions, indices) => surveyOf(positions, indices);

/**
 * Whether these are the triangles of a closed grid of this size, in the order of section 16: "cell (u, v) gives the two triangles
 * (u, v), (u + 1, v + 1), (u + 1, v) and (u, v), (u, v + 1), (u + 1, v + 1), where u + 1 and v + 1 start again at 0 after the last".
 * Every edge of such a grid occurs once in each direction (test/band.test.js). Under beads, hammering and sparkle a cell may be cut
 * along its other diagonal too (section 33): its four sides are then the same, and so is all of that. No other cell may.
 * @param {ArrayLike<number>} [reached] per point of the outline whether a relief reaches it, from reachOf; without it there is none
 */
export function isGrid(indices, around, along, reached) {
  if (indices.length !== 6 * around * along) return false;
  let at = 0;
  for (let u = 0; u < around; u += 1) {
    const next = ((u + 1) % around) * along;
    for (let v = 0; v < along; v += 1, at += 6) {
      const [a, up] = [u * along, (v + 1) % along];
      const is = (...corners) => corners.every((corner, k) => indices[at + k] === corner);
      const either = reached !== undefined && (reached[v] || reached[up]);
      if (!is(a + v, next + up, next + v, a + v, a + up, next + up) && !(either && is(a + v, a + up, next + v, next + v, a + up, next + up))) return false;
    }
  }
  return true;
}

/** The way out at every point of a grid: square to its outline, as it is before a relief is cut into it. */
export function waysOut({ around, along, start = 0 }, { normals }) {
  const away = new Float32Array(3 * around * along);
  for (let u = 0; u < around; u += 1) {
    const theta = (2 * Math.PI * (start + u)) / around;
    const [cos, sin] = [Math.cos(theta), Math.sin(theta)];
    for (let v = 0, p = 3 * u * along; v < along; v += 1, p += 3) {
      away[p] = normals[2 * v + 1] * cos;
      away[p + 1] = normals[2 * v + 1] * sin;
      away[p + 2] = normals[2 * v];
    }
  }
  return away;
}

/**
 * Per cell between the points v and v + 1 of an outline how wide the beads are of which a foot can run there, or 0: "the channel lies at −s/2, out
 * to 0.55 s from the row's middle line" (section 33). On the grid the light of a ball reaches half a cell past its foot, 0.03 mm: that is as far,
 * or with beads under 0.6 mm a little further, and it can turn the cut of a cell there.
 * @param {{x: number, size: number}[]} rows how far from the middle of the band each row lies, from rowsOf
 */
export function floorsOf({ count, bed }, rows) {
  const sizes = new Float64Array(count);
  for (const { x, size } of rows) {
    let at = 0; // the first point there is on the outside
    while (Math.abs(bed[2 * at] - x) > 1e-9) at += 1;
    for (let v = 0; v < count; v += 1) {
      if (Math.hypot(bed[2 * v] - bed[2 * at], bed[2 * v + 1] - bed[2 * at + 1]) < size / 2 + 0.03 + 1e-6) sizes[v] = sizes[(v + count - 1) % count] = size;
    }
  }
  return sizes;
}

const MORE = 1.03; // "Those borders and these feet together add at most about 3 % to the triangles of a ring", section 33

/**
 * Holds a mesh at rest, in which the triangles follow the feet of beads and the borders of a pattern, against the grid it is made from: one closed
 * piece, with two triangles for every point and hardly more of them, and the points and triangles of the grid wherever no foot and no border runs.
 * @param {(v: number) => unknown} isUnder whether one can run through the cells between the points v and v + 1 of the outline
 */
export function checkFollowed({ around, along, positions, indices, starts }, grid, isUnder, name) {
  const size = around * along;
  const total = positions.length / 3;
  const fail = (what) => { throw new Error(`${name} ${what}`); };
  if (along !== grid.along || total < size || indices.length !== 6 * total) fail(`${indices.length / 3} triangles for ${total} points of a grid of ${size}`);
  if (total > MORE * size) fail(`${(100 * (total / size - 1)).toFixed(2)} % more triangles`);
  if (total >= 500_000) fail(`${2 * total} triangles`);
  if (!isWhole(indices, total)) fail('not one closed piece');
  if (around !== grid.around) return; // the room for more points can cost the largest rings a few columns
  const under = Array.from({ length: along }, (_, v) => Boolean(isUnder(v)));
  for (let cell = 0; cell < size; cell += 1) {
    const v = cell % along;
    if (under[v]) continue;
    const [from, was] = [starts[cell], 6 * cell];
    let isSame = starts[cell + 1] - from === 6;
    for (let k = 0; k < 6 && isSame; k += 1) isSame = indices[from + k] === grid.indices[was + k];
    // Its first point belongs to the cell before it too.
    for (let k = 3 * cell; k < 3 * cell + 3 && isSame && !under[(v + along - 1) % along]; k += 1) isSame = positions[k] === grid.positions[k];
    if (!isSame) fail(`a cell changed where no foot and no border runs, after point ${v}`);
  }
}

/**
 * Which points of the outline beads, hammering or sparkle reach: somewhere round the ring they do not lie where the outline has them,
 * or do not look the way it does there.
 */
export function reachOf({ around, along, positions, normals }, outline, { width, diameter, extra = 0 }) {
  const reached = new Uint8Array(along);
  const isElsewhere = (list, v, x, y) => Math.abs(x - list[2 * v]) > 3e-6 || Math.abs(y - list[2 * v + 1]) > 3e-6;
  for (let k = 0; k < around * along; k += 1) {
    const [v, p] = [k % along, 3 * k];
    if (reached[v]) continue;
    const far = Math.sqrt(positions[p] ** 2 + positions[p + 1] ** 2); // from the axis
    const away = (normals[p] * positions[p] + normals[p + 1] * positions[p + 1]) / far;
    if (isElsewhere(outline.points, v, positions[p + 2] - width / 2 - extra, far - diameter / 2) || isElsewhere(outline.normals, v, normals[p + 2], away)) reached[v] = 1;
  }
  return reached;
}

/**
 * Holds how the cells of a mesh are cut against section 33: "under beads, hammering and sparkle a cell is cut along the shorter of its
 * two diagonals", where "the directions at the two ends of a diagonal differ, that counts as extra length", and "every other cell is
 * cut as in section 16", from (u, v) to (u + 1, v + 1).
 * @param {(v: number) => boolean} isUnder whether the cells between the points v and v + 1 of the outline lie under one of these
 * @param {number} columns how many columns to go through, from the first
 * @returns {{under: number, other: number}} how many cells lie under it, and how many of all are cut along the other diagonal
 */
export function checkDiagonals({ around, along, positions, normals, indices }, isUnder, name, columns = around) {
  const square = (list, p, q) => (list[3 * p] - list[3 * q]) ** 2 + (list[3 * p + 1] - list[3 * q + 1]) ** 2 + (list[3 * p + 2] - list[3 * q + 2]) ** 2;
  // Two directions that are 60 degrees apart count for 0.1 mm, set square to the length.
  const long = (p, q) => square(positions, p, q) + 0.1 ** 2 * square(normals, p, q);
  let [under, other] = [0, 0];
  for (let v = 0; v < along; v += 1) {
    const up = (v + 1) % along;
    const isHere = isUnder(v);
    for (let u = 0; u < columns; u += 1) {
      const [row, next] = [u * along, ((u + 1) % around) * along];
      const second = indices[6 * (row + v) + 1];
      if (second !== next + up && second !== row + up) throw new Error(`${name} column ${u}, point ${v}: no cell of the grid`);
      const isUsual = second === next + up;
      if (!isHere && !isUsual) throw new Error(`${name} column ${u}, point ${v}: cut another way than section 16 has it`);
      if (!isUsual) other += 1;
      if (!isHere) continue;
      under += 1;
      const [usual, across] = [long(row + v, next + up), long(row + up, next + v)];
      // Where both are as long the cell stays as section 16 has it, whatever rounding says.
      if (isUsual ? usual > across + 1.1e-5 : usual <= across) throw new Error(`${name} column ${u}, point ${v}: cut along ${isUsual ? usual : across}, with ${isUsual ? across : usual} the other way`);
    }
  }
  return { under, other };
}

/**
 * What measuresOf gives, and how many triangles are inside out, in one pass and without a list per
 * triangle: a mesh with beads has hundreds of thousands. A triangle is inside out when it looks
 * against the way out in the middle of its cell of the grid.
 * @param {Float32Array} [away] the way out at every point of the grid: x, y, z, of length 1; without it none is inside out
 * @param {number} [along] how many points the outline has
 * @param {ArrayLike<number>} [starts] where the triangles of each cell begin, if not all have two
 */
export function surveyOf(positions, indices, away, along, starts) {
  let [six, least, turned, leastRadius, mostRadius] = [0, Infinity, 0, Infinity, 0]; // `least` is the square of twice the smallest area
  let cell = 0;
  for (let t = 0; t < indices.length; t += 3) {
    if (starts) while (starts[cell + 1] <= t) cell += 1;
    else cell = Math.floor(t / 6);
    const a = 3 * indices[t];
    const b = 3 * indices[t + 1];
    const c = 3 * indices[t + 2];
    const ax = positions[a]; const ay = positions[a + 1]; const az = positions[a + 2];
    const bx = positions[b]; const by = positions[b + 1]; const bz = positions[b + 2];
    const cx = positions[c]; const cy = positions[c + 1]; const cz = positions[c + 2];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    least = Math.min(least, nx * nx + ny * ny + nz * nz);
    six += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    if (!away) continue;
    // The cell of a triangle runs from its own point of the grid to the next one of the outline, whichever way it is cut.
    const p = 3 * cell;
    const q = p + 3 * (cell % along === along - 1 ? 1 - along : 1);
    if (!(nx * (away[p] + away[q]) + ny * (away[p + 1] + away[q + 1]) + nz * (away[p + 2] + away[q + 2]) > 0)) turned += 1;
  }
  const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let p = 0; p < positions.length; p += 3) {
    for (let k = 0; k < 3; k += 1) {
      min[k] = Math.min(min[k], positions[p + k]);
      max[k] = Math.max(max[k], positions[p + k]);
    }
    const radius = Math.sqrt(positions[p] ** 2 + positions[p + 1] ** 2);
    leastRadius = Math.min(leastRadius, radius);
    mostRadius = Math.max(mostRadius, radius);
  }
  return { volume: six / 6, leastArea: Math.sqrt(least) / 2, turned, box: { min, max }, leastRadius, mostRadius };
}

/**
 * The two faces of a ring that is cut open, held against the points of its first and its last row.
 * @returns {{count: number, turned: number, beside: number, areas: number[], sections: number[]}} how many triangles they have
 *   and how many of these are turned over, how far the outlines for the hatching lie beside those points at the most, and
 *   the area of either face beside that of the metal as it is cut there
 */
export function facesOf({ rows, along, positions, indices, capStart, outline, far }, { width, diameter }) {
  const caps = indices.subarray(capStart);
  const count = caps.length / 3;
  const areas = [0, 0];
  let turned = 0;
  for (let t = 0; t < count; t += 1) {
    const [nx] = crossOf(cornersOf(positions, caps, t));
    if (!(nx < 1e-6)) turned += 1;
    areas[t < along - 2 ? 0 : 1] -= nx / 2;
  }
  let beside = 0;
  const sections = [outline, far].map((shape, end) => {
    const at = (v) => {
      const p = 3 * ((end === 0 ? 0 : (rows - 1) * along) + (v % along));
      return [positions[p + 2] - width / 2, Math.hypot(positions[p], positions[p + 1]) - diameter / 2];
    };
    let twice = 0;
    for (let v = 0; v < along; v += 1) {
      const [[x, y], [nextX, nextY]] = [at(v), at(v + 1)];
      beside = Math.max(beside, Math.abs(shape[2 * v] - x), Math.abs(shape[2 * v + 1] - y));
      twice += x * nextY - nextX * y;
    }
    return twice / 2;
  });
  return { count, turned, beside, areas, sections };
}

/**
 * The first two of these straight pieces that go through each other, by their numbers, or null. Pieces that touch at an end do not.
 * @param {number[][]} pieces from x, y to x, y in millimetres
 */
export function crossingOf(pieces) {
  const side = ([ax, ay, bx, by], x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
  // Two pieces of one straight line lie on neither side of each other, and then rounding would decide.
  const areApart = (a, b, c, d) => Math.max(a, b) < Math.min(c, d) || Math.max(c, d) < Math.min(a, b);
  for (let i = 0; i < pieces.length; i += 1) {
    const p = pieces[i];
    for (let k = i + 1; k < pieces.length; k += 1) {
      const q = pieces[k];
      if (areApart(p[0], p[2], q[0], q[2]) || areApart(p[1], p[3], q[1], q[3])) continue;
      if (side(p, q[0], q[1]) * side(p, q[2], q[3]) < 0 && side(q, p[0], p[1]) * side(q, p[2], p[3]) < 0) return [i, k];
    }
  }
  return null;
}

/** The points of a ring: how far round it each lies, as a share of the circle from the top, how far from the middle of the band, and how far out from the inside. */
export function readMesh({ around, along, positions, normals }, { width, diameter }) {
  return {
    around,
    along,
    at(u, v) {
      const p = 3 * (u * along + v);
      const [x, y] = [positions[p], positions[p + 1]];
      return { turn: Math.atan2(y, x) / (2 * Math.PI) - 0.25, x: positions[p + 2] - width / 2, y: Math.hypot(x, y) - diameter / 2 };
    },
    direction: (u, v) => normals.subarray(3 * (u * along + v), 3 * (u * along + v) + 3),
  };
}

/**
 * How many triangles face inward. The band's outline bulges outward everywhere, so a
 * triangle faces outward when its normal points away from the middle of the outline, in the
 * plane through the axis in which the triangle lies.
 * @param {(t: number) => number[]} [normalOf] the normal to judge; the triangle's own by default
 */
export function inwardFacing(positions, indices, { diameter, width, thickness }, normalOf) {
  const middleRadius = diameter / 2 + thickness / 2;
  let inward = 0;
  for (let t = 0; t < indices.length / 3; t++) {
    const c = cornersOf(positions, indices, t);
    const [nx, ny, nz] = normalOf ? normalOf(t) : crossOf(c);
    const x = (c[0] + c[3] + c[6]) / 3;
    const y = (c[1] + c[4] + c[7]) / 3;
    const z = (c[2] + c[5] + c[8]) / 3;
    const radius = Math.hypot(x, y);
    const away = (radius - middleRadius) * ((nx * x + ny * y) / radius) + (z - width / 2) * nz;
    if (!(away > 0)) inward += 1;
  }
  return inward;
}

/**
 * Reads a binary STL.
 * @param {Uint8Array} bytes
 * @returns {{header: Uint8Array, count: number, normals: Float32Array, corners: Float32Array, attributes: number[]}}
 *   `corners` holds nine numbers per triangle, `normals` three
 */
export function readStl(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(80, true);
  const normals = new Float32Array(3 * count);
  const corners = new Float32Array(9 * count);
  const attributes = [];
  for (let t = 0; t < count; t++) {
    const at = 84 + 50 * t;
    for (let k = 0; k < 3; k++) normals[3 * t + k] = view.getFloat32(at + 4 * k, true);
    for (let k = 0; k < 9; k++) corners[9 * t + k] = view.getFloat32(at + 12 + 4 * k, true);
    attributes.push(view.getUint16(at + 48, true));
  }
  return { header: bytes.subarray(0, 80), count, normals, corners, attributes };
}

/**
 * Makes one mesh of loose triangles: corners with exactly the same three numbers are one point.
 * @param {Float32Array} corners nine numbers per triangle
 * @returns {{positions: number[], indices: Uint32Array}}
 */
export function weld(corners) {
  const known = new Map();
  const positions = [];
  const indices = new Uint32Array(corners.length / 3);
  for (let c = 0; c < corners.length / 3; c++) {
    const x = corners[3 * c];
    const y = corners[3 * c + 1];
    const z = corners[3 * c + 2];
    const key = `${x},${y},${z}`;
    let index = known.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      known.set(key, index);
      positions.push(x, y, z);
    }
    indices[c] = index;
  }
  return { positions, indices };
}

/**
 * Takes a mesh apart into the pieces that hang together, in the order in which they start.
 * @param {ArrayLike<number>} positions
 * @param {ArrayLike<number>} indices
 * @returns {{positions: number[], indices: Uint32Array}[]} each piece as a mesh of its own
 */
export function piecesOf(positions, indices) {
  const parent = Int32Array.from({ length: positions.length / 3 }, (_, index) => index);
  const find = (a) => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  for (let t = 0; t < indices.length; t += 3) {
    parent[find(indices[t + 1])] = find(indices[t]);
    parent[find(indices[t + 2])] = find(indices[t]);
  }
  const pieces = new Map(); // the root of a piece → its points and triangles
  for (let k = 0; k < indices.length; k++) {
    const root = find(indices[k]);
    let piece = pieces.get(root);
    if (!piece) pieces.set(root, piece = { known: new Map(), positions: [], indices: [] });
    let index = piece.known.get(indices[k]);
    if (index === undefined) {
      index = piece.positions.length / 3;
      piece.known.set(indices[k], index);
      piece.positions.push(positions[3 * indices[k]], positions[3 * indices[k] + 1], positions[3 * indices[k] + 2]);
    }
    piece.indices.push(index);
  }
  return [...pieces.values()].map((piece) => ({ positions: piece.positions, indices: Uint32Array.from(piece.indices) }));
}
