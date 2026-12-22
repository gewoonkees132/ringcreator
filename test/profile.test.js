// The outline of the band (design document, section 14 "Resolving a shape" and section 16
// "The outline, exactly"). Every expected value is worked out here from the document's own
// construction; none is copied from the code.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, copyOf } from './helpers/library.js';
import { standardProfile } from '../core/library.js';
import { resolveProfile, buildOutline } from '../core/profile.js';

const library = loadLibrary();
const SHAPES = library.profiles.map((profile) => profile.id);

/** A ring as the geometry takes it. */
const ring = (type, width, thickness, tuning = {}, diameter = 17.5) => ({
  profile: { ...standardProfile(library, type), ...tuning }, width, thickness, diameter,
});
const near = (actual, expected, tolerance, message) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected} within ${tolerance}`,
);
const pointOf = (outline, index) => [outline.points[2 * index], outline.points[2 * index + 1]];
const normalOf = (outline, index) => [outline.normals[2 * index], outline.normals[2 * index + 1]];
const nearPoint = (outline, index, [x, y], tolerance = 1e-9) => {
  const [px, py] = pointOf(outline, index);
  near(px, x, tolerance, `x of point ${index}:`);
  near(py, y, tolerance, `y of point ${index}:`);
};

// ── Resolving a shape (section 14) ──────────────────────────────────────────

test('dome height and inside rise are the proportions times the thickness', () => {
  const shape = resolveProfile(ring('court', 4, 1.7), library);
  near(shape.dome, 0.36 * 1.7, 1e-12);
  near(shape.inside, 0.22 * 1.7, 1e-12);
  assert.equal(shape.width, 4);
  assert.equal(shape.thickness, 1.7);
  assert.equal(shape.domeCapped, false);
  assert.equal(shape.insideCapped, false);
});

test('a curve is never higher than half the width (D99)', () => {
  // Section 20: "a half-round of 2.0 × 1.5 mm, where the dome is held at half the width".
  const high = resolveProfile(ring('half-round', 2, 1.5), library);
  assert.equal(high.dome, 1); // 0.9 × 1.5 = 1.35 would be higher than half of 2.0
  assert.equal(high.domeCapped, true);
  // Both curves of a narrow, thick court: 0.55 × 3 = 1.65 and 0.35 × 3 = 1.05, half the width is 0.75.
  const narrow = resolveProfile(ring('court', 1.5, 3, { dome: 0.55, inside: 0.35 }), library);
  assert.equal(narrow.dome, 0.75);
  assert.equal(narrow.inside, 0.75);
  assert.equal(narrow.insideCapped, true);
});

test('the ridge of a knife-edge is not held at half the width; its inside curve is', () => {
  const ridge = resolveProfile(ring('knife-edge', 1.5, 3, { dome: 0.7, inside: 0.2 }), library);
  near(ridge.dome, 2.1, 1e-12); // 0.7 × 3, far over half of 1.5
  assert.equal(ridge.domeCapped, false);
  near(ridge.inside, 0.6, 1e-12);
  const wide = resolveProfile(ring('knife-edge', 1.5, 3, { dome: 0.4, inside: 0.2 }, 17.5), copyOf(library));
  assert.equal(wide.insideCapped, false);
  // With a library in which the knife-edge may curve further inside, the cap shows.
  const tuned = copyOf(library);
  tuned.profiles.find((profile) => profile.id === 'knife-edge').inside.max = 0.3;
  const capped = resolveProfile(ring('knife-edge', 1.5, 3, { dome: 0.4, inside: 0.3 }), tuned);
  assert.equal(capped.inside, 0.75); // 0.3 × 3 = 0.9
  assert.equal(capped.insideCapped, true);
});

test('every shape keeps 0.25 mm of side: a dome that would leave less is built lower (D112)', () => {
  // Section 33: d is the smallest of dome × T, W/2 and T − i − 0.25 mm.
  // Bold, a High dome of 6.0 × 2.3 mm: 0.90 × 2.3 = 2.07 would leave 0.23, so 2.3 − 0.25 = 2.05.
  const bold = resolveProfile(ring('half-round', 6, 2.3), library);
  near(bold.dome, 2.05, 1e-12);
  assert.equal(bold.side, 0.25);
  assert.equal(bold.domeCapped, true);
  // From 2.5 mm thick on nothing is lower: 0.90 × 2.5 = 2.25 leaves exactly 0.25.
  const thicker = resolveProfile(ring('half-round', 6, 2.5), library);
  near(thicker.dome, 2.25, 1e-12);
  near(thicker.side, 0.25, 1e-12);
  assert.equal(thicker.domeCapped, false);
  // The thinnest court with the highest curves: 0.35 × 0.8 = 0.28 inside leaves 0.8 − 0.28 − 0.25 = 0.27
  // for the dome, not 0.55 × 0.8 = 0.44. The inside curve stays what it is.
  const thin = resolveProfile(ring('court', 6, 0.8, { dome: 0.55, inside: 0.35 }), library);
  near(thin.dome, 0.27, 1e-12);
  near(thin.inside, 0.28, 1e-12);
  assert.equal(thin.side, 0.25);
  assert.equal(thin.insideCapped, false);
});

test('of the two caps on a dome the lower one counts', () => {
  // A High dome of 1.5 mm thick wants 1.35 and may be 1.25 for its side. At 2.0 mm wide half the
  // width, 1.0, is lower still; at 3.0 mm, 1.5, it is not.
  const narrow = resolveProfile(ring('half-round', 2, 1.5), library);
  assert.equal(narrow.dome, 1);
  near(narrow.side, 0.5, 1e-12);
  const wide = resolveProfile(ring('half-round', 3, 1.5), library);
  near(wide.dome, 1.25, 1e-12);
  assert.equal(wide.side, 0.25);
});

test('the ridge of a knife-edge keeps the 0.25 mm of side too', () => {
  // The thinnest, with the highest ridge and inside: 0.7 × 0.8 = 0.56 and 0.2 × 0.8 = 0.16 would
  // leave 0.08, so the ridge is 0.8 − 0.16 − 0.25 = 0.39.
  const shape = resolveProfile(ring('knife-edge', 4, 0.8, { dome: 0.7, inside: 0.2 }), library);
  near(shape.dome, 0.39, 1e-12);
  assert.equal(shape.side, 0.25);
  assert.equal(shape.domeCapped, true);
});

test('the least side comes from the library', () => {
  const tuned = copyOf(library);
  tuned.rules.side.least = 0.4;
  near(resolveProfile(ring('half-round', 6, 2.3), tuned).dome, 1.9, 1e-12);
  assert.equal(resolveProfile(ring('half-round', 6, 2.3), tuned).side, 0.4);
});

test('resolving leaves the stored proportions as they are', () => {
  const input = Object.freeze({ ...ring('half-round', 2, 1.5), profile: Object.freeze(standardProfile(library, 'half-round')) });
  resolveProfile(input, library);
  buildOutline(input, 'rest', library);
  assert.equal(input.profile.dome, 0.9);
});

// ── The points (section 16, the table "Points") ─────────────────────────────

test('96 points in the file and at rest, 64 while dragging', () => {
  for (const type of SHAPES) {
    const rest = buildOutline(ring(type, 4, 2), 'rest', library);
    const drag = buildOutline(ring(type, 4, 2), 'drag', library);
    assert.equal(rest.count, 96, type);
    assert.equal(rest.points.length, 192, type);
    assert.equal(rest.normals.length, 192, type);
    assert.equal(drag.count, 64, type);
    assert.equal(drag.points.length, 128, type);
  }
});

test('the middle of the outside is (0, T) and the middle of the inside (0, 0), written down as such', () => {
  for (const type of SHAPES) {
    for (const [width, thickness] of [[4, 2], [1.5, 0.8], [10, 3], [2.5, 1.5], [4.3, 1.7]]) {
      const rest = buildOutline(ring(type, width, thickness), 'rest', library);
      assert.deepEqual(pointOf(rest, 35), [0, thickness], `${type} ${width} × ${thickness}, index 35`);
      assert.deepEqual(pointOf(rest, 83), [0, 0], `${type}, index 83`);
      const drag = buildOutline(ring(type, width, thickness), 'drag', library);
      assert.deepEqual(pointOf(drag, 21), [0, thickness], `${type}, index 21 while dragging`);
      assert.deepEqual(pointOf(drag, 53), [0, 0], `${type}, index 53 while dragging`);
    }
  }
});

test('the straight sides lie exactly at half the width, their points at equal distances between the curves', () => {
  for (const type of SHAPES) {
    const W = 4.3;
    const outline = buildOutline(ring(type, W, 1.7), 'rest', library);
    // Right side: indices 8–14, between the end of the curve at C1 (7) and the start of the curve at C2 (15).
    const [, y7] = pointOf(outline, 7);
    const [, y15] = pointOf(outline, 15);
    assert.ok(y15 > y7, `${type}: the right side runs upward`);
    for (let k = 1; k <= 7; k++) {
      const [x, y] = pointOf(outline, 7 + k);
      assert.equal(x, W / 2, `${type}: point ${7 + k}`);
      near(y, y7 + (y15 - y7) * (k / 8), 1e-12, `${type}: point ${7 + k}`);
    }
    // Left side: indices 56–62, between 55 and 63, running downward.
    const [, y55] = pointOf(outline, 55);
    const [, y63] = pointOf(outline, 63);
    assert.ok(y63 < y55, `${type}: the left side runs downward`);
    for (let k = 1; k <= 7; k++) {
      const [x, y] = pointOf(outline, 55 + k);
      assert.equal(x, -W / 2, `${type}: point ${55 + k}`);
      near(y, y55 + (y63 - y55) * (k / 8), 1e-12, `${type}: point ${55 + k}`);
    }
    // The ends of the four curves that lie on a side are on it exactly.
    for (const index of [7, 15]) assert.equal(pointOf(outline, index)[0], W / 2, `${type}: point ${index}`);
    for (const index of [55, 63]) assert.equal(pointOf(outline, index)[0], -W / 2, `${type}: point ${index}`);
  }
});

test('while dragging: the right side is 4–6 and the left side 36–38', () => {
  const outline = buildOutline(ring('court', 4, 1.7), 'drag', library);
  for (const index of [3, 4, 5, 6, 7]) assert.equal(pointOf(outline, index)[0], 2, `point ${index}`);
  for (const index of [35, 36, 37, 38, 39]) assert.equal(pointOf(outline, index)[0], -2, `point ${index}`);
  const [, y3] = pointOf(outline, 3);
  const [, y7] = pointOf(outline, 7);
  near(pointOf(outline, 5)[1], (y3 + y7) / 2, 1e-12);
});

// ── A flat band: straight parts and square corners ──────────────────────────

test('a flat band of 5.0 × 1.6 mm, edges 0.2: every point by hand', () => {
  // Each corner joins a side of T = 1.6 and a face of W = 5: c = 45 % of 1.6 = 0.72,
  // r = 0.02 + 0.2 × (0.72 − 0.02) = 0.16.
  const outline = buildOutline(ring('flat', 5, 1.6), 'rest', library);
  for (const r of outline.rounding) near(r, 0.16, 1e-12);
  // The curve at C1 = (2.5, 0) starts on the inside, 0.16 before the corner, and ends on the
  // right side, 0.16 after it. Between two straight parts the control point is the corner.
  nearPoint(outline, 0, [2.34, 0]);
  nearPoint(outline, 7, [2.5, 0.16]);
  // At t = 1/7: (1 − t)² P0 + 2 (1 − t) t P1 + t² P2, with weights 36/49, 12/49 and 1/49.
  nearPoint(outline, 1, [(36 * 2.34 + 12 * 2.5 + 1 * 2.5) / 49, (36 * 0 + 12 * 0 + 1 * 0.16) / 49]);
  // At t = 4/7: weights 9/49, 24/49 and 16/49.
  nearPoint(outline, 4, [(9 * 2.34 + 24 * 2.5 + 16 * 2.5) / 49, (16 * 0.16) / 49]);
  // The right side runs from (2.5, 0.16) to (2.5, 1.44): seven points, an eighth of 1.28 apart.
  nearPoint(outline, 8, [2.5, 0.32]);
  nearPoint(outline, 14, [2.5, 1.28]);
  // The curve at C2 = (2.5, 1.6).
  nearPoint(outline, 15, [2.5, 1.44]);
  nearPoint(outline, 22, [2.34, 1.6]);
  // The outside runs from (2.34, 1.6) to (−2.34, 1.6): 25 points, 4.68 / 26 = 0.18 apart.
  nearPoint(outline, 23, [2.16, 1.6]);
  nearPoint(outline, 34, [0.18, 1.6]);
  nearPoint(outline, 47, [-2.16, 1.6]);
  // The curve at C3 = (−2.5, 1.6), the left side, the curve at C4 = (−2.5, 0).
  nearPoint(outline, 48, [-2.34, 1.6]);
  nearPoint(outline, 55, [-2.5, 1.44]);
  nearPoint(outline, 56, [-2.5, 1.28]);
  nearPoint(outline, 62, [-2.5, 0.32]);
  nearPoint(outline, 63, [-2.5, 0.16]);
  nearPoint(outline, 70, [-2.34, 0]);
  // The inside runs from (−2.34, 0) to (2.34, 0).
  nearPoint(outline, 71, [-2.16, 0]);
  nearPoint(outline, 95, [2.16, 0]);
});

test('a flat band while dragging: the same curves with four points, the faces with 21', () => {
  const outline = buildOutline(ring('flat', 5, 1.6), 'drag', library);
  nearPoint(outline, 0, [2.34, 0]);
  // At t = 1/3: weights 4/9, 4/9 and 1/9.
  nearPoint(outline, 1, [(4 * 2.34 + 4 * 2.5 + 2.5) / 9, 0.16 / 9]);
  nearPoint(outline, 3, [2.5, 0.16]);
  // Right side: three points between 0.16 and 1.44, a quarter of 1.28 apart.
  nearPoint(outline, 4, [2.5, 0.48]);
  nearPoint(outline, 6, [2.5, 1.12]);
  nearPoint(outline, 7, [2.5, 1.44]);
  nearPoint(outline, 10, [2.34, 1.6]);
  // Outside: 21 points, 4.68 / 22 apart.
  nearPoint(outline, 11, [2.34 - 4.68 / 22, 1.6]);
  nearPoint(outline, 31, [-2.34 + 4.68 / 22, 1.6]);
  nearPoint(outline, 32, [-2.34, 1.6]);
  nearPoint(outline, 43, [-2.34 + 4.68 / 22, 0]);
});

// ── A court: two arcs ───────────────────────────────────────────────────────

/** The numbers of the Classic ring, 4.0 × 1.7 mm, dome 0.36, inside 0.22, edges 0.6. */
function classic() {
  const half = 2;
  const T = 1.7;
  const d = 0.36 * T; // 0.612
  const i = 0.22 * T; // 0.374
  const side = T - d - i; // 0.714, shorter than either arc
  const r = 0.02 + 0.6 * (0.45 * side - 0.02); // 0.20078
  const Ro = (half * half + d * d) / (2 * d); // the circle through (±2, T − d) and (0, T)
  const Ri = (half * half + i * i) / (2 * i); // the circle through (±2, i) and (0, 0)
  return { half, T, d, i, side, r, Ro, Ri, centreOut: [0, T - Ro], centreIn: [0, Ri] };
}

test('the Classic court: the rounding, and where each curve starts and ends', () => {
  const c = classic();
  near(c.r, 0.20078, 1e-9);
  const outline = buildOutline(ring('court', 4, 1.7), 'rest', library);
  for (const r of outline.rounding) near(r, c.r, 1e-12);
  // On the right side, a distance r from each corner.
  nearPoint(outline, 7, [2, c.i + c.r]);
  nearPoint(outline, 15, [2, c.T - c.d - c.r]);
  // On the inside arc, a distance r before C1, measured along the arc.
  const [x0, y0] = pointOf(outline, 0);
  near(Math.hypot(x0 - c.centreIn[0], y0 - c.centreIn[1]), c.Ri, 1e-9, 'point 0 lies on the inside arc:');
  const angleC1 = Math.atan2(c.half, c.Ri - c.i); // from the lowest point of the arc
  const angle0 = Math.atan2(x0, c.Ri - y0);
  near((angleC1 - angle0) * c.Ri, c.r, 1e-9, 'point 0 is r before C1 along the arc:');
  // On the outside arc, a distance r after C2.
  const [x22, y22] = pointOf(outline, 22);
  near(Math.hypot(x22, y22 - c.centreOut[1]), c.Ro, 1e-9, 'point 22 lies on the outside arc:');
  const angleC2 = Math.atan2(c.half, c.Ro - c.d); // from the top of the arc
  const angle22 = Math.atan2(x22, y22 - c.centreOut[1]);
  near((angleC2 - angle22) * c.Ro, c.r, 1e-9, 'point 22 is r after C2 along the arc:');
});

test('the Classic court: the points of both arcs lie on their circle, at equal angles', () => {
  const c = classic();
  const outline = buildOutline(ring('court', 4, 1.7), 'rest', library);
  const angleC2 = Math.atan2(c.half, c.Ro - c.d);
  const first = angleC2 - c.r / c.Ro; // where the curve at C2 ends
  for (let k = 1; k <= 25; k++) {
    const [x, y] = pointOf(outline, 22 + k);
    if (k !== 13) near(Math.hypot(x, y - c.centreOut[1]), c.Ro, 1e-9, `point ${22 + k} lies on the outside arc:`);
    // From +first to −first in 26 equal steps of the angle.
    near(Math.atan2(x, y - c.centreOut[1]), first - (2 * first * k) / 26, 1e-9, `the angle of point ${22 + k}:`);
  }
  const angleC1 = Math.atan2(c.half, c.Ri - c.i);
  const firstIn = angleC1 - c.r / c.Ri;
  for (let k = 1; k <= 25; k++) {
    const [x, y] = pointOf(outline, 70 + k);
    near(Math.hypot(x, y - c.Ri), c.Ri, 1e-9, `point ${70 + k} lies on the inside arc:`);
    near(Math.atan2(x, c.Ri - y), -firstIn + (2 * firstIn * k) / 26, 1e-9, `the angle of point ${70 + k}:`);
  }
});

test('a curve leaves each part without a bend: its control point is where the two tangents meet', () => {
  const c = classic();
  const outline = buildOutline(ring('court', 4, 1.7), 'rest', library);
  // The curve at C1 runs from point 0 (on the inside arc) to point 7 (on the right side).
  // Its control point lies on the tangent to the arc at point 0 and on the line of the side, x = 2.
  const [x0, y0] = pointOf(outline, 0);
  const tangent = [(c.Ri - y0) / c.Ri, x0 / c.Ri]; // square to the radius, towards C1
  const reach = (c.half - x0) / tangent[0];
  const control = [c.half, y0 + reach * tangent[1]];
  assert.ok(control[1] < c.i && control[1] > y0, 'the control point lies a little off the corner, on the line of the side');
  const [x7, y7] = pointOf(outline, 7);
  for (const k of [1, 3, 6]) {
    const t = k / 7;
    nearPoint(outline, k, [
      (1 - t) ** 2 * x0 + 2 * (1 - t) * t * control[0] + t ** 2 * x7,
      (1 - t) ** 2 * y0 + 2 * (1 - t) * t * control[1] + t ** 2 * y7,
    ]);
  }
});

// ── Normals ─────────────────────────────────────────────────────────────────

test('each point carries the direction square to the outline: of its arc, its line or its curve', () => {
  const c = classic();
  for (const detail of ['rest', 'drag']) {
    const outline = buildOutline(ring('court', 4, 1.7), detail, library);
    for (let index = 0; index < outline.count; index++) {
      const [nx, ny] = normalOf(outline, index);
      near(Math.hypot(nx, ny), 1, 1e-12, `the length of normal ${index}:`);
    }
  }
  const outline = buildOutline(ring('court', 4, 1.7), 'rest', library);
  const nearNormal = (index, [x, y]) => {
    const [nx, ny] = normalOf(outline, index);
    near(nx, x, 1e-9, `x of normal ${index}:`);
    near(ny, y, 1e-9, `y of normal ${index}:`);
  };
  nearNormal(35, [0, 1]);
  nearNormal(83, [0, -1]);
  for (const index of [7, 8, 11, 14, 15]) nearNormal(index, [1, 0]);
  for (const index of [55, 56, 62, 63]) nearNormal(index, [-1, 0]);
  // On an arc the normal is the radius, pointing away from the metal. Where a curve starts
  // on an arc it has the arc's normal: there is no bend.
  for (const index of [22, 23, 30, 47, 48]) {
    const [x, y] = pointOf(outline, index);
    nearNormal(index, [x / c.Ro, (y - c.centreOut[1]) / c.Ro]);
  }
  for (const index of [63 + 7, 71, 80, 95, 0]) {
    const [x, y] = pointOf(outline, index);
    nearNormal(index, [x / c.Ri, (y - c.Ri) / c.Ri]);
  }
});

// ── Every shape ─────────────────────────────────────────────────────────────

/**
 * The ends of every range, in every combination: each fine-tuning value a shape uses at its
 * lowest and its highest, the narrowest and the widest, the thinnest and the thickest.
 */
function* extremes() {
  const ends = (slider) => (slider === null ? [0] : [slider.min, slider.max]);
  for (const profile of library.profiles) {
    for (const dome of ends(profile.dome)) {
      for (const inside of ends(profile.inside)) {
        for (const edge of ends(profile.edge)) {
          for (const width of [library.rules.width.min, library.rules.width.max]) {
            for (const thickness of [library.rules.thickness.min, library.rules.thickness.max]) {
              yield {
                label: `${profile.id} dome ${dome} inside ${inside} edge ${edge}, ${width} × ${thickness}`,
                ring: ring(profile.id, width, thickness, { dome, inside, edge }),
              };
            }
          }
        }
      }
    }
  }
}

test('every outline is mirrored in the middle of the band', () => {
  for (const { label, ring: r } of extremes()) {
    for (const [detail, upper, lower] of [['rest', 70, 166], ['drag', 42, 106]]) {
      const outline = buildOutline(r, detail, library);
      for (let index = 0; index < outline.count; index++) {
        // The curve at C1 mirrors the curve at C4, the right side the left, C2 the curve at C3;
        // the outside and the inside mirror themselves.
        const mirror = index <= upper ? upper - index : lower - index;
        const [x, y] = pointOf(outline, index);
        const [mx, my] = pointOf(outline, mirror);
        near(mx, -x, 1e-12, `${label}, ${detail}: point ${index} against ${mirror}, x:`);
        near(my, y, 1e-12, `${label}, ${detail}: point ${index} against ${mirror}, y:`);
      }
    }
  }
});

test('every outline runs anticlockwise, bulges outward everywhere and stays within width and thickness', () => {
  for (const { label, ring: r } of extremes()) {
    for (const detail of ['rest', 'drag']) {
      const outline = buildOutline(r, detail, library);
      const n = outline.count;
      let doubleArea = 0;
      for (let index = 0; index < n; index++) {
        const [ax, ay] = pointOf(outline, index);
        const [bx, by] = pointOf(outline, (index + 1) % n);
        const [cx, cy] = pointOf(outline, (index + 2) % n);
        doubleArea += ax * by - bx * ay;
        assert.ok(Math.hypot(bx - ax, by - ay) > 1e-5, `${label}, ${detail}: points ${index} and ${index + 1} fall together`);
        // Anticlockwise and convex: no turn to the right.
        const turn = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
        assert.ok(turn > -1e-12, `${label}, ${detail}: a turn to the right at point ${index + 1} (${turn})`);
        assert.ok(Math.abs(ax) <= r.width / 2, `${label}: point ${index} is wider than the band`);
        assert.ok(ay >= 0 && ay <= r.thickness, `${label}: point ${index} is outside the thickness`);
        // The normal points away from the metal: to the left of the direction of travel it would point in.
        const [nx, ny] = normalOf(outline, index);
        const [px, py] = pointOf(outline, (index + n - 1) % n);
        assert.ok(nx * (by - py) - ny * (bx - px) > 0, `${label}, ${detail}: normal ${index} points into the metal`);
      }
      assert.ok(doubleArea > 0, `${label}: the outline runs clockwise`);
    }
  }
});

test('every ring has a side of 0.25 mm or more, and a tenth of it or more stays straight', () => {
  for (const { label, ring: r } of extremes()) {
    const outline = buildOutline(r, 'rest', library);
    const shape = resolveProfile(r, library);
    const side = shape.thickness - shape.dome - shape.inside;
    assert.ok(side >= 0.25 - 1e-12, `${label}: a side of ${side}`);
    near(shape.side, side, 1e-12, `${label}, the side:`);
    const straight = pointOf(outline, 15)[1] - pointOf(outline, 7)[1];
    assert.ok(straight >= side / 10 - 1e-12, `${label}: ${straight} of ${side} stays straight`);
  }
});

// ── The rounding ────────────────────────────────────────────────────────────

test('edge 0 is the crispest edge, 0.02 mm; edge 1 the largest that fits, 45 % of the shorter part', () => {
  // A flat band of 4 × 2: the side, 2 mm, is the shorter part at every corner.
  const crisp = buildOutline(ring('flat', 4, 2, { edge: 0 }), 'rest', library);
  for (const r of crisp.rounding) near(r, 0.02, 1e-12);
  const soft = buildOutline(ring('flat', 4, 2, { edge: 1 }), 'rest', library);
  for (const r of soft.rounding) near(r, 0.9, 1e-12);
  const half = buildOutline(ring('flat', 4, 2, { edge: 0.5 }), 'rest', library);
  for (const r of half.rounding) near(r, 0.02 + 0.5 * (0.9 - 0.02), 1e-12);
});

test('the lengths of parts are measured along the arc, and the four corners can differ', () => {
  // A flat court of 1.5 × 3.0 with the inside at 0.1 and edges 0.3. The side is 2.7 long.
  // Outside: a line of 1.5. Inside: an arc through (±0.75, 0.3) and (0, 0), longer than 1.5.
  const i = 0.3;
  const Ri = (0.75 * 0.75 + i * i) / (2 * i); // 1.0875
  const arc = 2 * Ri * Math.atan2(0.75, Ri - i);
  assert.ok(arc > 1.5 && arc < 2.7);
  const outline = buildOutline(ring('flat-court', 1.5, 3, { inside: 0.1, edge: 0.3 }), 'rest', library);
  const top = 0.02 + 0.3 * (0.45 * 1.5 - 0.02); // C2 and C3: the outside is the shorter part
  const bottom = 0.02 + 0.3 * (0.45 * arc - 0.02); // C1 and C4: the inside arc is
  near(outline.rounding[0], bottom, 1e-9, 'C1:');
  near(outline.rounding[1], top, 1e-12, 'C2:');
  near(outline.rounding[2], top, 1e-12, 'C3:');
  near(outline.rounding[3], bottom, 1e-9, 'C4:');
});

test('should 45 % of the shorter part ever be under the crispest edge, the rounding is that 45 %', () => {
  // Within the ranges it never is. With the crispest edge tuned to 0.15 mm it is, on the
  // thinnest court with the highest curves: its side is the 0.25 mm of D112, and c = 0.1125.
  const tuned = copyOf(library);
  tuned.rules.edge.least = 0.15;
  for (const edge of [0, 0.5, 1]) {
    const outline = buildOutline(ring('court', 6, 0.8, { dome: 0.55, inside: 0.35, edge }), 'rest', tuned);
    for (const r of outline.rounding) near(r, 0.45 * 0.25, 1e-12, `edge ${edge}:`);
  }
});

test('the 45 % and the 0.02 mm come from the library', () => {
  const tuned = copyOf(library);
  tuned.rules.edge = { least: 0.04, share: 0.3 };
  const outline = buildOutline(ring('flat', 4, 2, { edge: 0.5 }), 'rest', tuned);
  for (const r of outline.rounding) near(r, 0.04 + 0.5 * (0.3 * 2 - 0.04), 1e-12);
});

// ── The knife-edge ──────────────────────────────────────────────────────────

/** The Ridge design: 4.0 × 2.0 mm, ridge 0.62, inside 0.14, edges 0.7. */
function ridgeNumbers() {
  const T = 2;
  const d = 0.62 * T; // 1.24
  const i = 0.14 * T; // 0.28
  const V = [0, T + 0.02];
  const C2 = [2, T - d];
  const slope = Math.hypot(2, d + 0.02); // from C2 up to V
  const side = T - d - i; // 0.48, the shorter part at every corner
  const r = 0.02 + 0.7 * (0.45 * side - 0.02); // 0.1572
  // The slope reaches the height T − 0.02 at the share (d − 0.02) / (d + 0.02) of its length.
  const share = (d - 0.02) / (d + 0.02);
  const ridgeStart = [2 - 2 * share, T - 0.02]; // x = 2 × 0.04 / 1.26
  return { T, d, i, V, C2, slope, side, r, ridgeStart };
}

test('the Ridge: two slopes towards V = (0, T + 0.02), and a ridge curve between them', () => {
  const k = ridgeNumbers();
  near(k.r, 0.1572, 1e-12);
  near(k.ridgeStart[0], 0.08 / 1.26, 1e-12);
  const outline = buildOutline(ring('knife-edge', 4, 2), 'rest', library);
  for (const r of outline.rounding) near(r, k.r, 1e-12);
  // The curve at C2 ends on the slope, a distance r from C2 towards V.
  const along = (distance) => [k.C2[0] + ((k.V[0] - k.C2[0]) * distance) / k.slope, k.C2[1] + ((k.V[1] - k.C2[1]) * distance) / k.slope];
  nearPoint(outline, 22, along(k.r));
  // The ridge curve: indices 32–38, at equal steps of its parameter, both ends included.
  nearPoint(outline, 32, k.ridgeStart);
  nearPoint(outline, 38, [-k.ridgeStart[0], k.T - 0.02]);
  assert.deepEqual(pointOf(outline, 35), [0, 2]);
  // At t = 1/6: weights 25/36, 10/36 and 1/36, with V as the control point.
  nearPoint(outline, 33, [(25 * k.ridgeStart[0] - k.ridgeStart[0]) / 36, (25 * 1.98 + 10 * 2.02 + 1.98) / 36]);
  // At t = 2/6: weights 16/36, 16/36 and 4/36.
  nearPoint(outline, 34, [(16 * k.ridgeStart[0] - 4 * k.ridgeStart[0]) / 36, (16 * 1.98 + 16 * 2.02 + 4 * 1.98) / 36]);
  // Nine points on each slope, at equal distances strictly between the corner curve and the ridge curve.
  const [x22, y22] = pointOf(outline, 22);
  for (let n = 1; n <= 9; n++) {
    nearPoint(outline, 22 + n, [x22 + ((k.ridgeStart[0] - x22) * n) / 10, y22 + ((k.ridgeStart[1] - y22) * n) / 10]);
    nearPoint(outline, 48 - n, [-(x22 + ((k.ridgeStart[0] - x22) * n) / 10), y22 + ((k.ridgeStart[1] - y22) * n) / 10]);
  }
});

test('the Ridge while dragging: eight points on each slope and five on the ridge', () => {
  const k = ridgeNumbers();
  const outline = buildOutline(ring('knife-edge', 4, 2), 'drag', library);
  // Outside 11–31: slope 11–18, ridge 19–23, slope 24–31.
  nearPoint(outline, 19, k.ridgeStart);
  nearPoint(outline, 23, [-k.ridgeStart[0], 1.98]);
  assert.deepEqual(pointOf(outline, 21), [0, 2]);
  // At t = 1/4: weights 9/16, 6/16 and 1/16.
  nearPoint(outline, 20, [(9 * k.ridgeStart[0] - k.ridgeStart[0]) / 16, (9 * 1.98 + 6 * 2.02 + 1.98) / 16]);
  const [x10, y10] = pointOf(outline, 10);
  for (let n = 1; n <= 8; n++) {
    nearPoint(outline, 10 + n, [x10 + ((k.ridgeStart[0] - x10) * n) / 9, y10 + ((k.ridgeStart[1] - y10) * n) / 9]);
  }
});

test('the tip of the ridge is rounded with a radius of 0.01 × W² ÷ (d + 0.02)²: 0.10 mm on the Ridge design', () => {
  const outline = buildOutline(ring('knife-edge', 4, 2), 'rest', library);
  // The radius of the circle through the top and the points beside it, three points close
  // together on the curve: (x² + h²) / (2 h) for a point x beside the top and h below it.
  const [x, y] = pointOf(outline, 34);
  const h = 2 - y;
  const radius = (x * x + h * h) / (2 * h);
  near(0.01 * 16 / (1.26 * 1.26), 0.1008, 0.0001);
  near(radius, 0.1008, 0.002);
});

test('the rise of the ridge comes from the library', () => {
  const tuned = copyOf(library);
  tuned.rules.ridge.rise = 0.05;
  const outline = buildOutline(ring('knife-edge', 4, 2), 'rest', tuned);
  assert.deepEqual(pointOf(outline, 35), [0, 2]);
  near(pointOf(outline, 32)[1], 1.95, 1e-12);
  near(pointOf(outline, 32)[0], 2 * 0.1 / 1.29, 1e-12);
});

// ── A dome that is a full half circle ───────────────────────────────────────

test('a High dome of 2.0 × 1.5 mm is a full half circle on a short straight side', () => {
  const outline = buildOutline(ring('half-round', 2, 1.5), 'rest', library);
  // d = 1.0: the arc through (±1, 0.5) and (0, 1.5) has its centre at (0, 0.5) and radius 1.
  for (let index = 23; index <= 47; index++) {
    const [x, y] = pointOf(outline, index);
    near(Math.hypot(x, y - 0.5), 1, 1e-9, `point ${index}:`);
  }
  // The side is 0.5 long and the shorter part at every corner; edges 0.6: r = 0.02 + 0.6 × (0.225 − 0.02).
  for (const r of outline.rounding) near(r, 0.143, 1e-12);
  // The corner is rounded by the same rule although the arc meets the side without a bend:
  // the curve at C2 starts 0.143 under the corner and ends 0.143 along the arc.
  nearPoint(outline, 15, [1, 0.5 - 0.143]);
  nearPoint(outline, 22, [Math.cos(0.143), 0.5 + Math.sin(0.143)]);
  // It changes the shape very little: every point of the curve stays close to the circle or the side.
  for (let index = 16; index <= 21; index++) {
    const [x, y] = pointOf(outline, index);
    assert.ok(x <= 1 && x > 0.985, `point ${index}`);
  }
});

// ── Input ───────────────────────────────────────────────────────────────────

test('an unknown shape or level of detail is a mistake of the caller', () => {
  assert.throws(() => buildOutline({ ...ring('court', 4, 1.7), profile: { type: 'oval', dome: 0, inside: 0, edge: 0 } }, 'rest', library), RangeError);
  assert.throws(() => buildOutline(ring('court', 4, 1.7), 'fine', library), RangeError);
});
