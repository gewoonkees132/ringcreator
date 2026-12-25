// The relief of a ring (design document, section 33): beads, hammering and sparkle, as heights that are
// cut into the outside, square to its outline. The points of the grid move and the grid stays, so the
// solid stays closed. A ring for wax has no pattern (D153), only beads. Those are laid out as designed, in the
// outline's `bed`: as many, in the same places. The floor of a channel stays, and what stands above it comes out.
// At rest and in a file the triangles follow the feet of the beads and the borders in the pattern (core/borders.js).

import { ANY, followBorders } from './borders.js';
import { findDetail } from './library.js';
import { TAU, clamp, dcos, dsin, lerp } from './math.js';
import { patternOf } from './pattern.js';
import { curvesBeside, shapedStrips } from './profile.js';

const TOP = 0.25; // a relief is counted from the top of the ring, where the picture cuts it open
const FLOOR = -1; // the face of the floor beside beads; the beads themselves count from 0
const LEVEL = { height: 0, along: 0, across: 0, bend: 0, over: 0, face: FLOOR };

/** How far two pairs of a list, points or directions, lie apart. */
function gap(list, v, w) {
  const [dx, dy] = [list[2 * v] - list[2 * w], list[2 * v + 1] - list[2 * w + 1]];
  return Math.sqrt(dx * dx + dy * dy);
}

/** From 0 to 1, level at both ends. */
function smooth(share) {
  const t = clamp(share, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Where the outline bends sharply, points that go down come together: how deep they can go before a neighbour's way crosses theirs. */
const roomFor = (points, ways, v) => Math.min(...[v - 1, v + 1].map((w) => gap(points, v, w) / gap(ways, v, w)));

/** The two spots of a list between which a place at y across the sheet lies, near spot v, and how far on the way from the one to the other. */
function between(spots, v, y) {
  while (y > spots[v].y) v -= 1;
  while (y < spots[v + 1].y) v += 1;
  const [a, b] = [spots[v], spots[v + 1]];
  return [a, b, (a.y - y) / (a.y - b.y)];
}

/**
 * A row of beads, or the pattern. They lie beside each other on one sheet, which is as long as the outside of the ring.
 * @typedef {object} Part
 * @property {number[]} reach the points of the outline that it moves
 * @property {(slice: object, share: number) => void} cut gives a slice its heights, its light and its faces
 * @property {(y: number) => boolean} [isAt] whether it is there, that far across the sheet; a pattern lies wherever no row of beads does
 * @property {(x: number, y: number) => object} at what lies at a place of the sheet, as in core/pattern.js
 * @property {(face: number, x: number, y: number) => object} on what one face is there
 * @property {(all: object, p: number, v: number, x: number, y: number, face: number) => void} put lays a place of the sheet, near point v
 *   of the outline, on the metal: as point p, in the light of one of its faces
 */

/**
 * The rows of beads. The channels do not change round the ring, so they are cut into `still` once.
 * @param {{points: Float64Array, normals: Float64Array, across: Float64Array}} still
 * @param {number} round how long the sheet is
 * @param {boolean} isFollowed whether the triangles follow the foot of every bead
 * @returns {(Part & {number: number})[]} with how many beads each has
 */
function rowsOfBeads(ring, { bed: points, normals, beads }, still, round, isFollowed, detail, library) {
  const { apart, fold } = library.rules.relief;
  const soft = apart.beads[detail] / 2;
  const { extra = 0 } = ring;
  return beads.map(({ at, size, floor, rim }) => {
    const radius = size / 2;
    const tall = (radius + extra) / radius; // for wax a bead is a half ball that is stretched, on the same floor
    const circle = TAU * (ring.diameter / 2 + points[2 * at + 1]);
    const number = Math.round(circle / size);
    const pitch = circle / number;
    // The middle of the ball.
    const [cx, cy] = [points[2 * at] - radius * normals[2 * at], points[2 * at + 1] - radius * normals[2 * at + 1]];
    // On a dome the circle of a row is shorter than the sheet. So a row is drawn larger there, both ways, and a foot is a circle on the sheet
    // too. Up the wall of its channel that runs out, so that the points beside it still lie in order.
    const scale = round / circle;
    const middle = still.across[at];

    const isInside = (away) => away < rim - 1e-9; // a point at the rim itself lies beside the channel
    const [first, last] = [-1, 1].map((way) => {
      let end = at;
      while (isInside(gap(points, end, at)) && Math.abs(points[2 * end]) < ring.width / 2) end += way;
      return end;
    });
    const spots = []; // per point of the outline between them what lies there
    for (let v = first + 1; v < last; v++) {
      const away = gap(points, v, at);
      const run = smooth((away - floor) / (Math.min(gap(points, v < at ? first : last, at), rim) - floor));
      const depth = Math.min(radius * (1 - run), fold * roomFor(points, normals, v)) - extra * run;
      const [px, py, nx, ny] = [points[2 * v], points[2 * v + 1], normals[2 * v], normals[2 * v + 1]];
      still.points[2 * v] = px - depth * nx;
      still.points[2 * v + 1] = py - depth * ny;
      still.across[v] = middle + (v < at ? away : -away) * lerp(scale, 1, run);
      spots[v] = { v, y: still.across[v], away, depth, px, py, nx, ny, fx: 0, fy: 0 };
    }
    for (let v = first + 1; v < last; v++) {
      const [dx, dy] = [0, 1].map((k) => still.points[2 * v + 2 + k] - still.points[2 * v - 2 + k]);
      const long = Math.sqrt(dx * dx + dy * dy);
      spots[v].fx = still.normals[2 * v] = dy / long;
      spots[v].fy = still.normals[2 * v + 1] = -dx / long;
    }
    const under = spots.filter(({ away }) => away < (isFollowed ? floor + 1e-9 : radius + soft));

    /** Gives points their height, and the light of the face they lie on. All lie `along` round the ring from the middle of a ball. */
    function lay(slice, places, along) {
      // Where the triangles do not follow the foot, the light turns from the ball to the floor over one cell, and leans neither way
      // between two beads: a sharper line would show the grid.
      const lean = isFollowed ? along : along * clamp((pitch / 2 - Math.abs(along)) / soft, 0, 1);
      for (const { v, away, depth, px, py, nx, ny, fx, fy } of places) {
        // A half ball, r from its centre, and the floor of the channel beside it.
        const r = Math.sqrt(away * away + along * along);
        const height = Math.max(tall * Math.sqrt(Math.max(radius * radius - r * r, 0)) - radius, -depth);
        const x = slice.points[2 * v] = px + height * nx;
        const y = slice.points[2 * v + 1] = py + height * ny;
        // The one for wax is lit as if it were not stretched: it is only ever a file, and a file has no light.
        const flat = isFollowed ? Number(slice.faces[v] === FLOOR) : clamp((r - radius) / soft + 1, 0, 2) / 2;
        const ball = (1 - flat) / Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) + along * along);
        setLight(slice, v, ball * (x - cx) + flat * fx, ball * (y - cy) + flat * fy, ball * lean);
      }
    }

    const nearest = (turned) => ((Math.round(turned) % number) + number) % number; // the ball there, counted from the top
    function cut(slice, share) {
      const turned = (share - TOP) * number;
      const along = (turned - Math.round(turned)) * pitch;
      if (isFollowed) {
        const ball = nearest(turned);
        for (const { v, away } of under) slice.faces[v] = away * away + along * along < radius * radius ? ball : FLOOR;
      }
      lay(slice, under, along);
    }

    /** How far round the sheet a place lies from the middle of a ball, the nearest way. */
    function fromBall(x, ball) {
      const far = x - (ball * round) / number;
      return far - round * Math.round(far / round);
    }
    // Where a ball ends is all that followBorders asks. A bowl with the same foot will do: how much nearer to its middle a place lies than that, in squares.
    const wide = radius * scale;
    function on(face, x, y) {
      if (face === FLOOR) return LEVEL;
      const [u, v] = [fromBall(x, face), y - middle];
      return { height: wide * wide - u * u - v * v, along: -2 * u, across: -2 * v, bend: -1, over: 0, face };
    }
    function put(all, p, near, x, y, face) {
      const [a, b, t] = between(spots, near, y);
      const spot = {
        v: p, away: Math.abs(y - middle) / scale, depth: lerp(a.depth, b.depth, t),
        px: lerp(a.px, b.px, t), py: lerp(a.py, b.py, t), nx: lerp(a.nx, b.nx, t), ny: lerp(a.ny, b.ny, t), fx: lerp(a.fx, b.fx, t), fy: lerp(a.fy, b.fy, t),
      };
      all.faces[p] = face;
      lay(all, [spot], face === FLOOR ? radius : fromBall(x, face) / scale); // the floor lies past the foot of every ball
    }
    return {
      number, reach: under.map(({ v }) => v), cut, on, put,
      isAt: (y) => isInside(Math.abs(y - middle)),
      at(x, y) {
        const ball = on(nearest((x * number) / round), x, y);
        return ball.height > 0 ? ball : LEVEL;
      },
    };
  });
}

/** The direction in which a point is lit, brought to length 1; `lean` is how far it leans the way round. */
function setLight(slice, v, x, y, lean) {
  const long = Math.sqrt(x * x + y * y + lean * lean);
  slice.normals[2 * v] = x / long;
  slice.normals[2 * v + 1] = y / long;
  slice.leans[v] = lean / long;
}

/**
 * Hammering or sparkle on the strips that carry it.
 * @returns {Part & {ways: Float64Array, isFaceted: boolean}} with the way each point of the outline goes down, and whether a face is flat
 */
function layPattern(ring, outline, strips, round, library) {
  const { points, normals, across, corner, shape } = outline;
  const { out, fold, lip } = library.rules.relief;
  const { depth: deepest } = findDetail(library, 'surface', ring.surface.type);
  const [half, inner, outer] = [ring.width / 2, ring.diameter / 2, ring.diameter / 2 + ring.thickness];
  const isRidge = shape.outside === 'ridge';
  const bent = isRidge || !shape.dome ? 0 : (2 * shape.dome) / (half * half + shape.dome * shape.dome); // how much a dome turns per millimetre

  // Which way a point goes down: square to the outline. Straight down from both slopes of a Ridge the points would
  // pass each other in the middle. There they go down as a fan, just as deep under their slope, and each stays on its side.
  const ways = normals.slice();
  if (isRidge) {
    const rise = shape.dome + library.rules.ridge.rise;
    const sine = rise / Math.sqrt(half * half + rise * rise);
    for (let v = 0; v < outline.count; v++) {
      const [x, nx] = [points[2 * v], normals[2 * v]];
      if (Number.isNaN(across[v]) || Math.abs(nx) > sine + 1e-9) continue; // the inside, the sides and the rounded edges
      const tilt = Math.min(sine, (fold * Math.abs(x)) / deepest);
      ways[2 * v] = Math.sign(x) * tilt;
      ways[2 * v + 1] = (1 - tilt * sine) / Math.sqrt(1 - sine * sine);
    }
  }

  const rows = []; // per point of the outline what a pattern needs there, with both ends of every strip
  const spots = strips.flatMap((strip) => {
    // Beside a line it runs out from where the rounding of that line ends, at a side of the band along the rounded edge.
    const [[a, b], [c, d]] = curvesBeside(outline, strip);
    const [isRight, isLeft] = [points[2 * a] >= half, points[2 * d] <= -half];
    const [first, last] = [isRight ? a : b, isLeft ? d : c];
    const easeAt = (y) => Math.min(
      smooth((across[first] - y) / (isRight ? corner : out)),
      smooth((y - across[last]) / (isLeft ? corner : out)),
    );
    // On a steep dome a point also goes sideways: at most halfway to the line beside its strip, so that metal stays between them.
    const asideAt = (x, way) => (way ? (way > 0 ? x - strip.from : strip.to - x) / Math.abs(way) : Infinity);
    const limitAt = (v) => Math.min(deepest, fold * roomFor(points, ways, v), lip * asideAt(points[2 * v], ways[2 * v]));
    for (let v = first; v <= last; v++) {
      const long = gap(points, v - 1, v) + gap(points, v, v + 1);
      const change = (of) => (of(v - 1) - of(v + 1)) / long; // per millimetre to the right
      rows[v] = {
        v, y: across[v], easeAt,
        px: points[2 * v], py: points[2 * v + 1], nx: normals[2 * v], ny: normals[2 * v + 1], dx: ways[2 * v], dy: ways[2 * v + 1],
        ex: change((w) => ways[2 * w]), ey: change((w) => ways[2 * w + 1]),
        ease: easeAt(across[v]), easing: change((w) => easeAt(across[w])),
        limit: limitAt(v), limiting: change((w) => (w > first && w < last ? limitAt(w) : 0)),
      };
    }
    return rows.slice(first + 1, Math.max(last, first + 1));
  });
  const furthest = spots.reduce((most, { y }) => Math.max(most, Math.abs(y)), 0);
  const pattern = patternOf(ring.surface, round, furthest, library);

  /** Gives point v of a slice its height and its light: its place on the band, and what the pattern is there. */
  function lay(slice, v, { px, py, nx, ny, dx, dy, ex, ey, ease, easing, limit, limiting }, { height, along, across: over, facet, face }) {
    let h = ease * height;
    let rising = ease * over + easing * height; // to the right
    let ahead = ease * along; // the way round
    let flat = facet ? ease : 0; // how much of it is a facet
    slice.faces[v] = face;
    if (h < -limit) [h, rising, ahead, flat, slice.faces[v]] = [-limit, -limiting, 0, 0, ANY];
    slice.points[2 * v] = px + h * dx;
    slice.points[2 * v + 1] = py + h * dy;

    // The light. A facet is flat: all over it looks the way it does in its middle, where the band has turned a little.
    const [turn, spin] = flat ? [-flat * bent * facet.v, (-flat * facet.u) / outer] : [0, 0];
    const [cos, sin] = turn ? [dcos(turn), dsin(turn)] : [1, 0];
    const [mx, my] = [nx * cos + ny * sin, ny * cos - nx * sin];
    const [wx, wy] = [dx * cos + dy * sin, dy * cos - dx * sin];
    ahead *= outer / (inner + py + (flat ? (facet.v * (nx + mx)) / 2 : h * dy));
    const bend = isRidge ? h : (1 - flat) * h;
    const [right, down] = [my + rising * wx + bend * ex, rising * wy - mx + bend * ey]; // where a step to the right leads
    const lean = ahead * (wx * down - wy * right);
    setLight(slice, v, -down, right - lean * spin, lean + right * spin);
  }

  function cut(slice, share) {
    const x = (share - TOP) * TAU * outer;
    for (const spot of spots) lay(slice, spot.v, spot, pattern.at(x, spot.y));
  }

  /** The place on the band at y, which lies between two points of the outline, near v. */
  function placeAt(v, y) {
    const [a, b, t] = between(rows, v, y);
    const isWhole = a.ease === 1 && b.ease === 1;
    return {
      px: lerp(a.px, b.px, t), py: lerp(a.py, b.py, t), nx: lerp(a.nx, b.nx, t), ny: lerp(a.ny, b.ny, t), dx: lerp(a.dx, b.dx, t), dy: lerp(a.dy, b.dy, t),
      ex: lerp(a.ex, b.ex, t), ey: lerp(a.ey, b.ey, t), limit: lerp(a.limit, b.limit, t), limiting: lerp(a.limiting, b.limiting, t),
      ease: isWhole ? 1 : a.easeAt(y), easing: isWhole ? 0 : (a.easeAt(y + 1e-4) - a.easeAt(y - 1e-4)) / 2e-4,
    };
  }

  const put = (all, p, near, x, y, face) => lay(all, p, placeAt(near, y), pattern.on(face, x, y));
  return { reach: spots.map(({ v }) => v), cut, at: pattern.at, on: pattern.on, put, ways, isFaceted: ring.surface.type === 'sparkle' };
}

/**
 * Makes a mesh follow the feet of beads and the borders of dents and facets.
 * @param {object} relief
 * @param {Part[]} relief.parts the rows of beads first
 * @param {number} relief.round how long their sheet is
 * @param {Float64Array} relief.across where each point of the outline lies across it
 * @param {Float64Array} relief.ways the way each goes down
 * @param {object} relief.rules
 * @param {object} all the points of the mesh as one long slice, column after column, with room behind them for those that are added
 * @param {object} grid
 * @param {number} grid.size how many points it has
 * @param {number} grid.first the step of its first column, of `around` in the circle
 * @param {boolean} grid.isClosed whether it is the whole ring
 * @param {number} grid.most how many points may be added
 * @param {boolean} grid.isPicture whether every triangle needs the light of its own face, so that a facet is flat and a ridge or a foot is sharp:
 *   a point on a border then comes once more for every other face, behind all others
 * @returns {{count: number, added: number, counts: Uint8Array, corners: Int32Array, isMoved: (p: number) => boolean, shareOf: (p: number) => number}}
 *   how many points there are now, how many of them were added, and what followBorders gives of the triangles. `isMoved` says which
 *   points do not lie where the grid had them, or are new, and `shareOf` where in the circle each lies. In `all` these have their new place and light
 */
function follow({ parts, round, across, ways, rules }, all, { size, first, around, isClosed, most, isPicture }) {
  const ups = new Float64Array(ways.length);
  for (let v = 0; v < across.length - 1; v++) {
    const [dx, dy] = [ways[2 * v] + ways[2 * v + 2], ways[2 * v + 1] + ways[2 * v + 3]];
    const long = Math.sqrt(dx * dx + dy * dy);
    ups[2 * v] = dy / long;
    ups[2 * v + 1] = -dx / long;
  }
  function partAt(y) {
    let k = 0;
    while (k < parts.length - 1 && !parts[k].isAt(y)) k++;
    return parts[k];
  }
  const surface = parts.length === 1 ? parts[0] : { at: (x, y) => partAt(y).at(x, y), on: (face, x, y) => partAt(y).on(face, x, y) };
  const layOn = (at, face, p, { x, y, home }) => partAt(y[p]).put(all, at, home[p], x[p], y[p], face);
  const grid = { faces: all.faces.slice(0, size), across, from: (first / around - TOP) * round, step: round / around, isClosed, most };
  const metal = { places: all.points, ups, lay: (p, found) => layOn(p, found.kin[3 * p], p, found) };
  const found = followBorders(surface, grid, metal, rules);
  const { count, x, kin, counts, corners, faceOf } = found;

  const twins = []; // of which points those behind `count` are
  const own = new Int32Array(isPicture ? 3 * count : 0); // the twin of a point for each of its faces
  for (let k = 0, face = ANY; k < corners.length && isPicture; k++) {
    if (k % 3 === 0) face = faceOf(corners[k], corners[k + 1], corners[k + 2]);
    const p = corners[k];
    if (face <= ANY || all.faces[p] === face || all.faces[p] === ANY) continue;
    const at = 3 * p + (kin[3 * p] === face ? 0 : kin[3 * p + 1] === face ? 1 : 2);
    if (!own[at]) {
      own[at] = count + twins.push(p) - 1;
      layOn(own[at], face, p, found);
      all.points.copyWithin(2 * own[at], 2 * p, 2 * p + 2); // the same place, to the last bit
    }
    corners[k] = own[at];
  }
  return {
    count: count + twins.length, added: count - size, counts, corners,
    isMoved: (p) => p >= size || kin[3 * p + 1] > ANY,
    shareOf: (p) => x[p < count ? p : twins[p - count]] / round + TOP,
  };
}

/**
 * What the grid of a ring needs for its relief, or null without one: how many columns, at which step the
 * first one stands, which steps of the outline have a point that it moves, and the outline at a share of the circle.
 * That is one object, filled anew every time; `leans` is how far each direction leans the way round, and `faces` which bead, dent or
 * facet each point lies on; `isFaceted` says whether a face is flat, so that it has one light. At rest there is also `follow`, which makes a
 * mesh of such slices follow the feet of its beads and the borders in its pattern, and `spare`, how many points that may add per column.
 * @returns {{around: number, start: number, bumps: Uint8Array, sliceAt: (share: number) => object, isFaceted?: boolean, spare?: number,
 *   follow?: (all: object, grid: object) => object} | null}
 */
export function reliefOf(ring, outline, detail, library) {
  const { count, points, normals, beads = [] } = outline;
  const strips = shapedStrips(ring, library);
  if (!beads.length && !strips.length) return null;
  const { relief: { apart, borders }, mesh } = library.rules;
  const isFollowed = Boolean(borders) && detail === 'rest';
  const round = TAU * (ring.diameter / 2 + ring.thickness + (ring.extra ?? 0));

  // The outline with the channels, still without the beads, and where each of its points lies across the sheet.
  const still = { points: points.slice(), normals: normals.slice(), across: outline.across.slice() };
  const rows = beads.length ? rowsOfBeads(ring, outline, still, round, isFollowed, detail, library) : [];
  const parts = [...rows, ...(strips.length ? [layPattern(ring, outline, strips, round, library)] : [])];
  const bumps = new Uint8Array(count);
  for (const { reach } of parts) for (const v of reach) bumps[v - 1] = bumps[v] = 1;

  // The columns follow the beads along the edges, or else those in the middle, with an even number to a bead: one in the middle of
  // each, and one between every two. Without beads four quarters are alike, so that the ring can be cut open.
  const group = rows.length ? 2 * rows[0].number : 4;
  const closest = Math.min(rows.length ? apart.beads[detail] : Infinity, strips.length ? apart[ring.surface.type][detail] : Infinity);
  const asked = Math.ceil(Math.max(round / (group * closest), mesh[detail] / group) - 1e-9);
  // Two triangles per point, and two for every point that feet and borders add. The largest rings would have more
  // than a file may hold: their columns lie a little further apart.
  const spare = isFollowed ? borders.spare * parts.reduce((sum, { reach }) => sum + reach.length, 0) : 0;
  const around = group * Math.min(asked, Math.ceil(mesh.most / (2 * (count + spare) * group)) - 1);

  const slice = { count, points: still.points.slice(), normals: still.normals.slice(), leans: new Float64Array(count), faces: new Int32Array(count).fill(ANY) };
  const sliceAt = (share) => {
    for (const { cut } of parts) cut(slice, share);
    return slice;
  };
  const { ways = normals, isFaceted } = parts.at(-1);
  return {
    around, start: rows.length ? around * TOP : 0, bumps, sliceAt, isFaceted,
    ...(isFollowed && { spare, follow: (all, grid) => follow({ parts, round, across: still.across, ways, rules: borders }, all, { ...grid, around }) }),
  };
}
