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
import { findProfile } from './library.js';
import { datan2, dcos, dsin } from './math.js';

/**
 * What the geometry needs of one ring.
 * @typedef {{profile: {type: string, dome: number, inside: number, edge: number}, width: number, thickness: number, diameter: number}} Ring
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

// ── Curves ──────────────────────────────────────────────────────────────────

/** Where the line through p with p's direction meets the line through q with q's direction. */
function meet(p, q) {
  const cross = p.tx * q.ty - p.ty * q.tx;
  const reach = ((q.x - p.x) * q.ty - (q.y - p.y) * q.tx) / cross;
  return { x: p.x + reach * p.tx, y: p.y + reach * p.ty };
}

/** A sink for points: each with the direction square to the outline, pointing away from the metal. */
function collector(count) {
  const points = new Float64Array(2 * count);
  const normals = new Float64Array(2 * count);
  let index = 0;
  return {
    points,
    normals,
    get index() { return index; },
    /** A point with its direction of travel (tx, ty), which need not have length 1. */
    add(x, y, tx, ty) {
      const length = Math.sqrt(tx * tx + ty * ty);
      points[2 * index] = x;
      points[2 * index + 1] = y;
      // Anticlockwise, so the outside is to the right of the direction of travel.
      normals[2 * index] = ty / length + 0;
      normals[2 * index + 1] = -tx / length + 0;
      index += 1;
    },
  };
}

/** `count` points of the quadratic Bézier curve from p0 over the control point p1 to p2, at equal steps of its parameter, both ends included. */
function addCurve(out, p0, p1, p2, count) {
  for (let k = 0; k < count; k++) {
    const t = k / (count - 1);
    const u = 1 - t;
    out.add(
      u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
      u * (p1.x - p0.x) + t * (p2.x - p1.x),
      u * (p1.y - p0.y) + t * (p2.y - p1.y),
    );
  }
}

/** `count` points at equal distances along a part, strictly between the distances `from` and `to`. */
function addBetween(out, part, from, to, count) {
  for (let k = 1; k <= count; k++) {
    const p = part.at(from + (to - from) * (k / (count + 1)));
    out.add(p.x, p.y, p.tx, p.ty);
  }
}

// ── The outline ─────────────────────────────────────────────────────────────

/**
 * The outline of a ring's band.
 * @param {Ring} ring
 * @param {'rest'|'drag'} detail 'rest' is the 96-point outline of the file and of the picture at rest
 * @returns {{count: number, points: Float64Array, normals: Float64Array, rounding: number[], shape: object}}
 *   `points` holds x, y per point, in millimetres, anticlockwise from the curve at C1;
 *   `normals` the direction square to the outline at each point, of length 1, away from the metal;
 *   `rounding` the r of the corners C1 to C4; `shape` is resolveProfile's answer
 */
export function buildOutline(ring, detail, library) {
  const counts = library.rules.outline[detail];
  if (!counts) throw new RangeError(`Unknown level of detail: ${detail}`);
  const shape = resolveProfile(ring, library);
  const { least, share } = library.rules.edge;
  const half = shape.width / 2;
  const T = shape.thickness;
  const top = T - shape.dome; // the height of C2 and C3
  const bottom = shape.inside; // the height of C1 and C4
  const isRidge = shape.outside === 'ridge';
  const rise = library.rules.ridge.rise;

  // The four parts, each from corner to corner. On a knife-edge the outside is two slopes,
  // each measured up to V, and the ridge between them.
  const right = line(half, bottom, half, top);
  const left = line(-half, top, -half, bottom);
  const inside = curved(half, bottom, shape.inside, -1);
  const slopeUp = isRidge ? line(half, top, 0, T + rise) : null;
  const slopeDown = isRidge ? line(0, T + rise, -half, top) : null;
  const outside = isRidge ? null : curved(half, top, shape.dome, 1);
  const afterC2 = isRidge ? slopeUp : outside;
  const beforeC3 = isRidge ? slopeDown : outside;

  // The rounding of a corner: from the crispest edge to 45 % of the shorter of its two parts.
  const roundingOf = (before, after) => {
    const most = share * Math.min(before.length, after.length);
    return most < least ? most : least + shape.edge * (most - least);
  };
  const r1 = roundingOf(inside, right);
  const r2 = roundingOf(right, afterC2);
  const r3 = roundingOf(beforeC3, left);
  const r4 = roundingOf(left, inside);

  const total = 4 * counts.corner + 2 * counts.side + 2 * counts.face;
  const out = collector(total);

  // A corner: the curve starts on the part before it, r before the corner, and ends on the
  // part after it, r after the corner. Its control point is where the two tangents meet.
  const addCorner = (before, after, r) => {
    const p0 = before.at(before.length - r);
    const p2 = after.at(r);
    addCurve(out, p0, meet(p0, p2), p2, counts.corner);
  };

  addCorner(inside, right, r1);
  addBetween(out, right, r1, right.length - r2, counts.side);
  addCorner(right, afterC2, r2);

  const middleOutside = out.index + (counts.face - 1) / 2;
  if (isRidge) {
    // Each slope stops where it reaches the height T − rise; between them the ridge is a
    // curve with V as its control point, so its top is (0, T).
    const reach = slopeUp.length * ((shape.dome - rise) / (shape.dome + rise));
    addBetween(out, slopeUp, r2, reach, counts.slope);
    addCurve(out, slopeUp.at(reach), { x: 0, y: T + rise }, slopeDown.at(slopeDown.length - reach), counts.ridge);
    addBetween(out, slopeDown, slopeDown.length - reach, slopeDown.length - r3, counts.slope);
  } else {
    addBetween(out, outside, r2, outside.length - r3, counts.face);
  }

  addCorner(beforeC3, left, r3);
  addBetween(out, left, r3, left.length - r4, counts.side);
  addCorner(left, inside, r4);

  const middleInside = out.index + (counts.face - 1) / 2;
  addBetween(out, inside, r4, inside.length - r1, counts.face);

  // The middle of the outside and of the inside: written down as such, not computed, so the
  // solid measures its size and its thickness exactly.
  setPoint(out, middleOutside, 0, T, 0, 1);
  setPoint(out, middleInside, 0, 0, 0, -1);
  // The straight sides need no such help: a point of a line from (W/2, ·) to (W/2, ·) has
  // x = W/2 exactly, and a curve gives its end point exactly at the ends of its parameter.

  return { count: total, points: out.points, normals: out.normals, rounding: [r1, r2, r3, r4], shape };
}

function setPoint(out, index, x, y, nx, ny) {
  out.points[2 * index] = x;
  out.points[2 * index + 1] = y;
  out.normals[2 * index] = nx;
  out.normals[2 * index + 1] = ny;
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
