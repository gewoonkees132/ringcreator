// The outline of the band: the cross-section as a closed polygon (design document,
// section 14 "Resolving a shape" and section 16 "The outline, exactly").
//
// x runs along the finger from −W/2 to W/2 and y outward from the smallest inside radius.
// The sharp outline has four corners and four parts and runs anticlockwise:
//
//   C1 (W/2, i) ── right side ── C2 (W/2, T − d) ── outside ── C3 (−W/2, T − d)
//      ── left side ── C4 (−W/2, i) ── inside ── C1
//
// Each corner is replaced by a quadratic Bézier curve. Every number comes from the library:
// what belongs to a shape from profiles.json, the rounding, the ridge and the number of
// points from rules.json. Sine, cosine and arctangent are the core's own (core/math.js).

import { ringDesign } from './design.js';
import { findDetail, findProfile, isRaised } from './library.js';
import { datan2, dcos, dsin } from './math.js';

/**
 * What the geometry needs of one ring. The one for wax has `extra`: how much further out its outside and its
 * two sides lie, to be polished away (section 33, "The three files").
 * @typedef {{profile: {type: string, dome: number, inside: number, edge: number}, width: number, thickness: number, diameter: number, extra?: number}} Ring
 */

/**
 * The shape in millimetres. The dome height and the inside rise are the stored proportions
 * times the thickness, each at most half the width (D99); the ridge of a knife-edge has no
 * such cap. A dome and a ridge also leave the band its least side (D112). The stored
 * proportions are left as they are.
 * @param {Ring} ring
 * @returns {{type: string, outside: 'curve'|'ridge', width: number, thickness: number, dome: number, side: number, inside: number, edge: number, domeCapped: boolean, insideCapped: boolean}}
 *   `dome` is the height of the outside curve, or of the ridge; `side` the straight part of the
 *   band's side before rounding; `inside` the rise of the inside curve
 */
export function resolveProfile(ring, library) {
  const profile = findProfile(library, ring.profile.type);
  if (!profile) throw new RangeError(`Unknown shape: ${ring.profile.type}`);
  const { width, thickness } = ring;
  const { least } = library.rules.side;
  const half = width / 2;
  const [domeAsked, insideAsked] = [ring.profile.dome * thickness, ring.profile.inside * thickness];
  const inside = Math.min(insideAsked, half);
  const room = thickness - inside - least;
  const dome = Math.min(domeAsked, room, profile.outside === 'ridge' ? room : half);
  return {
    type: profile.id, outside: profile.outside, width, thickness, dome,
    // Written down as such where it is the least: what is left of the thickness can be a hair off.
    side: dome === room ? least : thickness - dome - inside,
    inside, edge: ring.profile.edge, domeCapped: dome < domeAsked, insideCapped: inside < insideAsked,
  };
}

// ── Parts ───────────────────────────────────────────────────────────────────
// A part of the sharp outline, from corner to corner. `at(s)` gives the point at the
// distance s from its start, measured along the part, with the direction of travel there.

/** A straight part from (ax, ay) to (bx, by). */
function line(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.sqrt(dx * dx + dy * dy);
  const tx = dx / length;
  const ty = dy / length;
  return {
    length,
    at: (s) => ({ x: ax + dx * (s / length), y: ay + dy * (s / length), tx, ty }),
  };
}

/**
 * The circular arc through (half, base), (0, base + sign × rise) and (−half, base), run from
 * the right to the left for the outside (sign +1) and from the left to the right for the
 * inside (sign −1). On an arc, equal distances are equal angles.
 */
function arc(half, base, rise, sign) {
  const radius = (half * half + rise * rise) / (2 * rise);
  const centre = base + sign * (rise - radius);
  const reach = datan2(half, radius - rise); // the angle from the middle of the arc to its end
  return {
    length: 2 * radius * reach,
    at: (s) => {
      // The angle from the middle, falling from +reach to −reach on the outside and rising on the inside.
      const angle = sign * (reach - s / radius);
      const sin = dsin(angle);
      const cos = dcos(angle);
      return { x: radius * sin, y: centre + sign * radius * cos, tx: -sign * cos, ty: sin };
    },
  };
}

const curved = (half, base, rise, sign) => (rise > 0 ? arc(half, base, rise, sign) : line(sign * half, base, -sign * half, base));
const straight = (p, q) => line(p.x, p.y, q.x, q.y);

// ── For wax ─────────────────────────────────────────────────────────────────
// Everything is laid out as designed. What moves for wax has points with a `lift`: how much further out
// they come to lie, square to the outline.

/** A part whose points move. */
const lifted = (part, lift) => (lift ? { ...part, at: (s) => ({ ...part.at(s), lift }) } : part);

/** A point in its place. */
function placed(p) {
  if (!p.lift) return p;
  const length = Math.sqrt(p.tx * p.tx + p.ty * p.ty);
  return { ...p, x: p.x + (p.lift * p.ty) / length, y: p.y - (p.lift * p.tx) / length, lift: 0 };
}

/** What a part as designed is of the same part in its place, which is longer by the angle it turns times its lift. */
function shareOf(part) {
  const [p, q] = [part.at(0), part.at(part.length)];
  const turn = Math.abs(datan2(p.tx * q.ty - p.ty * q.tx, p.tx * q.tx + p.ty * q.ty));
  return part.length / (part.length + (p.lift ?? 0) * turn);
}

// ── Curves ──────────────────────────────────────────────────────────────────

/** Where the line through p with p's direction meets the line through q with q's direction. */
function meet(p, q) {
  const cross = p.tx * q.ty - p.ty * q.tx;
  const reach = ((q.x - p.x) * q.ty - (q.y - p.y) * q.tx) / cross;
  return { x: p.x + reach * p.tx, y: p.y + reach * p.ty };
}

/** The point at the parameter t of the quadratic Bézier curve from p0 over the control point p1 to p2. Its ends both move, and then it moves too, or neither does. */
function onCurve(p0, p1, p2, t) {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    tx: u * (p1.x - p0.x) + t * (p2.x - p1.x),
    ty: u * (p1.y - p0.y) + t * (p2.y - p1.y),
    lift: p0.lift,
  };
}

/**
 * The curve from p to q, in the direction of either, as a part. Equal distances along it are equal
 * steps of its parameter, and at least as long as they really are.
 */
function bend(p, q, control = meet(p, q)) {
  const length = 2 * Math.max(straight(p, control).length, straight(control, q).length);
  return { length, at: (s) => onCurve(p, control, q, s / length) };
}

/**
 * The curve between a side and a line that meets it, the inside or the floor of a step, from p to q: its first point, its
 * control point and its last. For wax the side moves and the line stays. The curve then leaves the line where it does as
 * designed, goes on the way the line goes there, and ends on the new side as high as it did. Where the line comes too high for
 * that the end goes along: the line goes up no more than the side goes out, and takes at most `share` of what is `free` of the side.
 */
function sideCorner(p, q, free, { least, share }) {
  if (!p.lift === !q.lift) return [p, meet(p, q), q];
  const [line, end] = p.lift ? [q, p] : [p, q];
  const { y: level } = meet(line, end);
  const way = Math.sign(end.y - level); // up from the inside, down from the floor of a step
  const reach = Math.abs(end.y - level);
  const most = reach + share * free;
  const leg = Math.min(least, most / 2);
  const rise = Math.min(end.lift * Math.abs(line.ty / line.tx), Math.max(reach - leg, Math.min(end.lift, most - leg)));
  const { x, ...rest } = placed(end);
  const moved = { ...rest, x, y: end.y + way * Math.max(rise + leg - reach, 0) };
  const control = { x, y: level + way * rise };
  return p.lift ? [moved, control, q] : [p, control, moved];
}

/**
 * A sink for points: each in its place, with the direction square to the outline, pointing away from the metal, its `across`,
 * if it has one, and in `bed` its place as designed.
 */
function collector() {
  const points = [];
  const normals = [];
  const across = [];
  const bed = [];
  return {
    points,
    normals,
    across,
    bed,
    get index() { return points.length / 2; },
    /** A point with its direction of travel (tx, ty), which need not have length 1. */
    add(p) {
      const { x, y, tx, ty, across: from = NaN } = placed(p);
      const length = Math.sqrt(tx * tx + ty * ty);
      points.push(x, y);
      bed.push(p.x, p.y);
      across.push(from);
      // Anticlockwise, so the outside is to the right of the direction of travel.
      normals.push(ty / length + 0, -tx / length + 0);
    },
  };
}

/**
 * `count` points of the quadratic Bézier curve from p0 over the control point p1 to p2, at equal steps of its parameter, both ends included.
 * @returns {[number, number]} the index of the first and of the last
 */
function addCurve(out, p0, p1, p2, count) {
  for (let k = 0; k < count; k++) out.add(onCurve(p0, p1, p2, k / (count - 1)));
  return [out.index - count, out.index - 1];
}

/** `count` points at equal distances along a part, strictly between the distances `from` and `to`. */
function addBetween(out, part, from, to, count) {
  for (let k = 1; k <= count; k++) out.add(part.at(from + (to - from) * (k / (count + 1))));
}

/** The points within a part that lie a whole number of steps from the middle of the band. */
function addSteps(out, part, step) {
  const { across } = part.at(0);
  for (let k = Math.ceil((across - SHRED) / step) - 1; across - k * step < part.length - SHRED; k--) out.add(part.at(across - k * step));
}

// ── The outline ─────────────────────────────────────────────────────────────

/** The sharp outline: its four parts, each from corner to corner, and the rounding r of the corners C1 to C4. For wax all but the inside moves. */
function sharpOutline(ring, library) {
  const shape = resolveProfile(ring, library);
  const { least, share } = library.rules.edge;
  const { rise } = library.rules.ridge;
  const half = shape.width / 2;
  const T = shape.thickness;
  const top = T - shape.dome; // the height of C2 and C3
  const bottom = shape.inside; // the height of C1 and C4
  const isRidge = shape.outside === 'ridge';

  // On a knife-edge the outside is two slopes, each measured up to V, and the ridge between them.
  const moving = (part) => lifted(part, ring.extra);
  const right = moving(line(half, bottom, half, top));
  const left = moving(line(-half, top, -half, bottom));
  const inside = curved(half, bottom, shape.inside, -1);
  const up = moving(isRidge ? line(half, top, 0, T + rise) : curved(half, top, shape.dome, 1));
  const down = isRidge ? moving(line(0, T + rise, -half, top)) : up;
  // Each slope stops where it reaches the height T − rise.
  const slope = isRidge ? up.length * ((shape.dome - rise) / (shape.dome + rise)) : null;

  // The rounding of a corner: from the crispest edge to 45 % of the shorter of its two parts.
  const roundingOf = (before, after) => {
    const most = share * Math.min(before.length, after.length);
    return most < least ? most : least + shape.edge * (most - least);
  };
  const rounding = [roundingOf(inside, right), roundingOf(right, up), roundingOf(down, left), roundingOf(left, inside)];
  return { shape, right, left, inside, up, down, slope, rounding };
}

/**
 * The outline of a ring's plain band.
 * @param {Ring} ring
 * @param {'rest'|'drag'} detail 'rest' is the 96-point outline of the file and of the picture at rest
 * @param {number} [free] for wax: how much of the side stays straight, where a bevel or a step takes some of it
 * @returns {{count: number, points: Float64Array, normals: Float64Array, curves: [number, number][], rounding: number[], shape: object}}
 *   `points` holds x, y per point, in millimetres, anticlockwise from the curve at C1;
 *   `normals` the direction square to the outline at each point, of length 1, away from the metal;
 *   `curves` the first and the last point of every curve between the two sides, from the right;
 *   `rounding` the r of the corners C1 to C4; `shape` is resolveProfile's answer
 */
export function buildOutline(ring, detail, library, free) {
  const counts = library.rules.outline[detail];
  if (!counts) throw new RangeError(`Unknown level of detail: ${detail}`);
  const { shape, right, left, inside, up, down, slope, rounding } = sharpOutline(ring, library);
  const [r1, r2, r3, r4] = rounding;
  const T = shape.thickness;
  const out = collector();

  // A corner: the curve starts on the part before it, r before the corner, and ends on the
  // part after it, r after the corner. Its control point is where the two tangents meet.
  const addCorner = (before, after, r) => {
    const curve = sideCorner(before.at(before.length - r), after.at(r), free ?? right.length - r1 - r2, library.rules.edge);
    return addCurve(out, ...curve, counts.corner);
  };

  addCorner(inside, right, r1);
  const higher = out.points.at(-1) - right.at(r1).y; // for wax a side may begin a little higher
  addBetween(out, right, r1 + higher, right.length - r2, counts.side);
  const curves = [addCorner(right, up, r2)];

  const middleOutside = out.index + (counts.face - 1) / 2;
  if (slope) {
    // Between the two slopes the ridge is a curve with V as its control point, so its top is (0, T).
    addBetween(out, up, r2, slope, counts.slope);
    addCurve(out, up.at(slope), { x: 0, y: T + library.rules.ridge.rise }, down.at(down.length - slope), counts.ridge);
    addBetween(out, down, down.length - slope, down.length - r3, counts.slope);
  } else {
    addBetween(out, up, r2, up.length - r3, counts.face);
  }

  curves.push(addCorner(down, left, r3));
  addBetween(out, left, r3, left.length - r4 - higher, counts.side);
  addCorner(left, inside, r4);

  const middleInside = out.index + (counts.face - 1) / 2;
  addBetween(out, inside, r4, inside.length - r1, counts.face);

  // The middle of the outside and of the inside: written down as such, not computed, so the
  // solid measures its size and its thickness exactly.
  setPoint(out, middleOutside, 0, T + (ring.extra ?? 0), 0, 1);
  setPoint(out, middleInside, 0, 0, 0, -1);
  // The straight sides need no such help: a point of a line from (W/2, ·) to (W/2, ·) has
  // x = W/2 exactly, and a curve gives its end point exactly at the ends of its parameter.

  return { ...taken(out), curves, rounding, shape };
}

function setPoint(out, index, x, y, nx, ny) {
  out.points[2 * index] = x;
  out.points[2 * index + 1] = y;
  out.normals[2 * index] = nx;
  out.normals[2 * index + 1] = ny;
}

const taken = ({ index, points, normals }) => ({ count: index, points: Float64Array.from(points), normals: Float64Array.from(normals) });

// ── Edges and grooves ───────────────────────────────────────────────────────
// A bevel, a step and a groove replace stretches of the plain outline (section 33). Between its
// two inside corners the outline is then a list of rows, with a new corner between each two. A
// row is a list of parts that run into each other without a bend. A side has its own number of
// `steps`, and a curve takes `least` that many. A raised step is cut the other way round: its edges
// are the outline itself, and all between them is worked on in a copy of it that lies lower.

const SHRED = 0.0005; // mm: a piece of a part that is shorter is left out
const lengthOf = (row) => row.reduce((sum, { length }) => sum + length, 0);

/** The point at the distance s along a row. */
function pointOn(row, s) {
  let k = 0;
  for (; s > row[k].length && k < row.length - 1; k++) s -= row[k].length;
  return row[k].at(s);
}

/** What lies between two distances along a row, `down` lower. */
function cut(row, from, to, down = 0) {
  let start = 0;
  return row.flatMap((part) => {
    const [a, b] = [Math.max(from - start, 0), Math.min(to - start, part.length)];
    start += part.length;
    const at = (s) => {
      const p = part.at(a + s);
      return down ? { ...p, y: p.y - down, lift: 0 } : p; // a floor stays where it is
    };
    return b - a > SHRED ? { ...part, length: b - a, at, apart: down ? undefined : part.apart } : [];
  });
}

/** The same row `down` lower, with points at most `most` apart: the outside between raised edges. It is no floor, so for wax it moves as it did (D214). */
const sunk = (row, down, most) => row.map((part) => ({
  ...part,
  at: (s) => {
    const p = part.at(s);
    return { ...p, y: p.y - down };
  },
  apart: Math.min(part.apart ?? Infinity, shareOf(part) * most),
}));

/** A row with a point at each of these rising distances, and points `apart` between the first and the last. */
function split(row, stops, apart, most) {
  let start = 0;
  return row.flatMap((part) => {
    const from = start;
    start += part.length;
    const ends = [from, ...stops.filter((s) => s > from + SHRED && s < start - SHRED), start];
    // A piece of a curve keeps its spacing, but no surface stops on it.
    const own = part.apart ?? Math.min(part.length / part.least, shareOf(part) * most);
    return ends.slice(1).flatMap((end, k) => {
      const middle = (ends[k] + end) / 2;
      const isFine = middle > stops[0] && middle < stops.at(-1);
      if (!isFine && !ends[2]) return part;
      return cut([part], ends[k] - from, end - from).map((piece) => ({ ...piece, least: undefined, apart: isFine ? Math.min(own, shareOf(piece) * apart) : own }));
    });
  });
}

/** The same row on the other side of the band. */
const mirrored = (row) => row.map((part) => ({
  ...part,
  at: (s) => {
    const { x, y, tx, ty, lift } = part.at(part.length - s);
    return { x: 0 - x, y, tx, ty: -ty, lift };
  },
})).reverse();

/** How far along a row something starts to hold that then holds to its end. */
function where(row, holds) {
  let [low, high] = [0, lengthOf(row)];
  for (let k = 0; k < 60; k++) {
    const middle = (low + high) / 2;
    if (holds(pointOn(row, middle))) high = middle;
    else low = middle;
  }
  return high;
}

/** The strips of a ring that carry hammering or sparkle: a surface with a shape of its own. */
export const shapedStrips = ({ surface, strips = [] }, library) => (findDetail(library, 'surface', surface?.type)?.shaped ? strips.filter(({ bright }) => !bright) : []);

/** Whether a ring has beads, hammering or sparkle: what core/relief.js cuts into it. Its mesh at rest takes a while. */
export const hasRelief = (ring, library) => [ring.edges, ring.middle].some((choice) => choice?.type === 'beads') || shapedStrips(ring, library).length > 0;

/**
 * The outline of a ring with its bevel, step or grooves, as fitDetails (core/details.js) gives
 * them, with their depth and their places. A ring without these has the plain one. Beads, hammering
 * and sparkle are cut into it by core/relief.js: here they get their points.
 * @param {Ring & {edges?: object, middle?: object, surface?: object, strips?: object[]}} ring
 * @returns {ReturnType<typeof buildOutline> & {beads?: {at: number, size: number, floor: number, rim: number}[], across?: Float64Array, corner?: number, bed?: Float64Array}}
 *   `beads` has the point on the middle line of every row, and how far from it the floor and the channel reach.
 *   `across` is how far each point of the outside lies from the middle of the band, measured along the plain
 *   outline and positive on the right, and `corner` how long the curve at either side is, measured that way.
 *   `bed` is where each point lies as designed, which for wax is not where it is; a new corner between something that
 *   moves and something that stays has its own place there
 */
export function linedOutline(ring, detail, library) {
  const { edges, middle, surface, extra } = ring;
  const shaped = shapedStrips(ring, library);
  const isHigh = isRaised(edges); // the edges are the plain outline, side and all, and what lies between them is cut lower
  const isStep = edges?.type === 'step' && !isHigh;
  const isCut = isStep || edges?.type === 'bevel';
  const grooves = middle?.type.startsWith('groove') ? [...middle.at].reverse() : [];
  const channels = Object.entries({ edges, middle }).filter(([, choice]) => choice?.type === 'beads').map(([place, { size }]) => {
    const { inset, channel } = findDetail(library, place, 'beads');
    return { x: place === 'edges' ? ring.width / 2 - inset - size / 2 : 0, size, floor: channel.floor * size, rim: channel.rim * size };
  });
  const { lines, relief, edge: rounded, edge: { share } } = library.rules;
  const { shape, right, up, slope, rounding: [r1, r2] } = sharpOutline(ring, library);
  // How much of the side the rounding of its upper corner takes: that of a step as far as there is room for it, and a bevel has none.
  const under = isStep ? Math.min(r2, 2 * share * (right.length - edges.depth - r1)) : isCut ? 0 : r2;
  const free = right.length - (isCut ? edges.depth : 0) - under - r1;
  const plain = buildOutline(ring, detail, library, free);
  if (!isCut && !isHigh && !grooves.length && !channels.length && !shaped.length) return plain;

  const { corner, side, face, ridge } = library.rules.outline[detail];
  const half = shape.width / 2;

  // The plain outline from the curve at C1 to the middle of the outside, and on to the curve at C4.
  const upright = (from, to) => cut([{ ...right, steps: side + 1 }], from, to);
  const round = (from, to) => ({ ...bend(from, to), least: corner - 1 });
  const top = { x: 0, y: shape.thickness, tx: -1, ty: 0, lift: extra };
  const reach = slope ?? up.length / 2;
  let climb = [
    ...upright(r1, right.length - r2),
    round(right.at(right.length - r2), up.at(r2)),
    // Beside beads the points of the outside lie as far apart as on a plain band.
    ...cut([{ ...up, apart: channels.length ? (2 * (reach - r2)) / (face + 1) : undefined }], r2, reach),
    ...(slope ? [{ ...bend(up.at(slope), top), least: (ridge - 1) / 2 }] : []),
  ];
  const last = climb.pop();
  climb.push({ ...last, at: (s) => (s < last.length - 1e-9 ? last.at(s) : top) });
  const curve = climb[1].length;
  // A row has points on its middle line, at the foot of its balls, and where its channel rises and ends, at the latest at the
  // side; and one where the free outside begins.
  for (const { x, size, floor, rim } of channels) {
    const { y } = pointOn(climb, where(climb, (p) => p.x <= x));
    const away = (p) => straight(p, { x, y }).length;
    const stops = [0, size / 2, floor, rim].flatMap((r) => [where(climb, (p) => p.x <= x || away(p) <= r), where(climb, (p) => p.x <= x && away(p) >= r)]);
    stops.push(where(climb, (p) => p.x <= Math.abs(x - rim)));
    climb = split(climb, stops.map((s) => Math.max(s, climb[0].length)).sort((a, b) => a - b), relief.apart.beads[detail], lines.apart[detail]);
  }
  let from = lengthOf(climb); // how far from the middle of the band the next part begins
  const way = [...climb, ...mirrored(climb)].map((part) => {
    const start = from;
    from -= part.length;
    return { ...part, at: (s) => ({ ...part.at(s), across: start - s }) };
  });
  const inner = isHigh ? sunk(way, edges.depth, lines.apart[detail]) : way; // the outside between the edges, into which a line is cut
  const across = (x) => where(way, (p) => p.x <= x);
  // Where a wall ends the outside. A wall stays where it is, so for wax that is where the moved outside stands above it.
  const meets = extra ? (x) => where(way, (p) => placed(p).x <= x) : across;
  const heightAt = (s) => placed(pointOn(inner, s)).y;

  // The right edge: what comes before the free outside, which begins at `start`.
  const edge = [];
  let start = 0;
  if (isHigh) {
    // The wall goes from the one outside down to the other, and for wax both have moved: it stands where they come to it.
    const x = half - edges.width;
    start = meets(x);
    edge.push(cut(way, 0, start), [line(x, placed(pointOn(way, start)).y, x, heightAt(start))]);
  } else if (isCut) {
    const x = half - edges.width;
    start = across(x);
    const { y } = pointOn(way, start);
    if (isStep) {
      // The outer corner keeps its rounding.
      const turned = Math.min(lengthOf(climb.slice(0, 2)), start);
      const tread = cut([
        ...upright(r1 + edges.depth, right.length - under),
        round(right.at(right.length - under), pointOn(way, turned)),
        ...cut(way, turned, start),
      ], 0, Infinity, edges.depth);
      if (extra) {
        // The floor stays, and goes on to the side that has moved.
        const [p, control, q] = sideCorner(right.at(right.length - under - edges.depth), tread[1].at(tread[1].length), free, rounded);
        tread.splice(0, 2, ...upright(r1, p.y - shape.inside), { ...bend(p, q, control), least: corner - 1 });
      }
      start = meets(x);
      edge.push(tread, [line(x, y - edges.depth, x, heightAt(start))]);
    } else {
      const foot = where(cut(way, 0, start), (p) => p.y >= shape.inside + shape.side - edges.depth);
      edge.push(cut(way, 0, foot), [lifted(straight(pointOn(way, foot), { x, y }), extra)]);
    }
  }

  const rows = [...edge];
  from = start;
  for (const at of grooves) {
    const [a, b] = [at + middle.width / 2, at - middle.width / 2];
    const [p, q] = [across(a), across(b)];
    const [above, beyond] = [pointOn(inner, p).y, pointOn(inner, q).y];
    const end = meets(a);
    const next = meets(b);
    rows.push(
      cut(inner, from, end), [line(a, heightAt(end), a, above - middle.depth)],
      cut(inner, p, q, middle.depth), [line(b, beyond - middle.depth, b, heightAt(next))],
    );
    from = next;
  }
  rows.push(cut(inner, from, lengthOf(way) - start), ...edge.map(mirrored).reverse());

  const out = collector();
  const take = (a, b) => {
    for (const key of ['points', 'normals']) out[key].push(...plain[key].subarray(2 * a, 2 * b));
    out.bed.push(...plain.points.subarray(2 * a, 2 * b));
    out.across.push(...new Array(b - a).fill(NaN));
  };
  // At most 45 % of a row, and twice that of the first and the last: they have one new corner.
  const room = (k) => share * (k === 0 || k === rows.length - 1 ? 2 : 1) * lengthOf(rows[k]);
  const curves = [];
  const higher = plain.points[2 * corner - 1] - right.at(r1).y; // for wax both sides may begin a little higher
  let before = higher;
  take(0, corner);
  rows.forEach((row, k) => {
    const next = rows[k + 1];
    const reach = next ? Math.min(lines.reach, room(k), room(k + 1)) : higher;
    const end = lengthOf(row) - reach;
    cut(row, before, end).forEach((part, n, { length }) => {
      const first = out.index - 1;
      const { x } = part.at(part.length / 2);
      const isShaped = shaped.some((strip) => x > strip.from && x < strip.to);
      const apart = isShaped ? relief.apart[surface.type][detail] : part.apart ?? shareOf(part) * lines.apart[detail];
      // Under a pattern the points keep their places while a width or a line is dragged.
      if (isShaped && !part.least) addSteps(out, part, apart);
      else addBetween(out, part, 0, part.length, (part.steps ?? Math.max(part.least ?? 1, Math.ceil(part.length / apart - 1e-9))) - 1);
      if (part.least) curves.push([first, out.index]);
      if (n < length - 1) out.add(part.at(part.length));
    });
    if (!next) return;
    // Where only one of the two moves, the curve lies between the two as they come to lie.
    const ends = [pointOn(row, end), pointOn(next, reach)];
    const [p, q] = !ends[0].lift === !ends[1].lift ? ends : ends.map(placed);
    curves.push(addCurve(out, p, meet(p, q), q, corner));
    curves.at(-1).forEach((v, side) => { out.across[v] = ends[side].across ?? NaN; });
    before = reach;
  });
  const nearest = (x) => {
    let best = corner;
    for (let v = corner; v < out.index; v++) if (Math.abs(out.bed[2 * v] - x) < Math.abs(out.bed[2 * best] - x)) best = v;
    return best;
  };
  const beads = channels.flatMap(({ x, ...row }) => (x ? [x, -x] : [x]).map((place) => ({ at: nearest(place), ...row })));
  // Where a channel ends there is no corner: the surface begins at that very point.
  for (const { x, rim } of channels) for (const side of [1, -1]) curves.push([0, 0].fill(nearest(side * Math.abs(x - rim))));
  take(plain.count - corner - face, plain.count);
  const [measured, bed] = [out.across, out.bed].map((numbers) => Float64Array.from(numbers));
  return { ...plain, ...taken(out), curves: curves.sort((a, b) => a[0] - b[0]), beads, across: measured, corner: curve, bed };
}

const NEAR = 0.001; // mm: how far beside the end of a strip its curve may begin

/** The curves at both ends of a strip of the outside, the right one first. A strip begins and ends on one, or where a channel ends. */
export function curvesBeside({ points, curves }, { from, to }) {
  return [curves.filter(([first]) => points[2 * first] > to - NEAR).at(-1), curves.find(([, last]) => points[2 * last] < from + NEAR)];
}

/**
 * What the geometry needs of one ring of a design: what the ring shows, and its size.
 * @param {number} index 0 for ring A, 1 for ring B
 * @returns {Ring}
 */
export function ringOf(design, index) {
  const { profile, width, thickness } = ringDesign(design, index);
  return { profile, width, thickness, diameter: design.rings[index].size.diameter };
}
