// The file for wax, by hand (design document, sections 30 and 33, "The three files"): "the outside line
// and the two sides are moved outward by 0.1 mm, square to themselves, and the inside line is continued
// to the new sides, so the size stays what it is; bevels and hammering move with the outside; the floors
// of grooves, steps and channels and the walls of grooves and steps stay where they are; beads keep their
// floor and stand 0.1 mm higher". What is expected is worked out here from those words and from the sizes
// of the band. Every combination is in test/wax-solid.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waxOf } from './helpers/files.js';
import { copyOf, loadLibrary } from './helpers/library.js';
import { beads, bevel, groove, grooves, ringWith, step } from './helpers/lines.js';
import { has, list, rounds } from './helpers/outline.js';
import { hammered } from './helpers/pattern.js';
import { readMesh } from './helpers/solid.js';
import { buildBand } from '../core/band.js';
import { patternOf } from '../core/pattern.js';
import { buildOutline, linedOutline } from '../core/profile.js';

const library = loadLibrary();
const DETAILS = [['rest', 8], ['drag', 4]]; // and how many points a corner has
const ring = (...band) => ringWith(library, ...band);
const waxed = (subject, detail = 'rest', numbers = library) => linedOutline(waxOf(numbers, subject), detail, numbers);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);
const mirrored = ([x, y]) => [-x, y];
/** From 0 to 1, level at both ends. */
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** The rounding of a flat band of 1.8 mm thick, section 16: 0.02 + 0.2 × (0.45 × 1.8 − 0.02). */
const R = 0.178;

/** An arc of section 16: `half` wide to either side and `rise` high, with its highest point `top` up; for the inside `sign` is −1 and its lowest point is at 0. */
function arcOf(half, rise, top, sign = 1) {
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const centre = sign > 0 ? top - radius : radius;
  return {
    radius,
    height: (x, out = 0) => centre + sign * Math.sqrt((radius + sign * out) ** 2 - x ** 2),
    /** The point at `along` mm of arc from its end on the right, and how steeply the arc falls there towards that end. */
    from: (along) => {
      const angle = Math.asin(half / radius) - along / radius;
      return { x: radius * Math.sin(angle), y: centre + sign * radius * Math.cos(angle), slope: -sign * Math.tan(angle) };
    },
  };
}
/** Where the line on from a point, the way it goes there, comes to x. */
const onTo = ({ x, y, slope }, to) => [to, y + slope * (to - x)];

// ── The band itself ─────────────────────────────────────────────────────────

test('a flat band of 5.0 × 1.8 mm: the top and both sides lie 0.1 mm further out, and the inside is as it was', () => {
  for (const [detail, corner] of DETAILS) {
    const subject = ring('flat', 5, 1.8);
    const outline = waxed(subject, detail);
    const plain = list(buildOutline(subject, detail, library));
    // The outer corner is the same curve, each point 0.1 mm further out, square to it.
    rounds(outline, corner, [2.5, 1.8 - R], [2.5, 1.8], [2.5 - R, 1.8], 'the outer corner:', 0.1);
    rounds(outline, corner, [-2.5 + R, 1.8], [-2.5, 1.8], [-2.5, 1.8 - R], 'the other outer corner:', 0.1);
    // The inner corner leaves the inside where it did, and reaches the new side as high as it did.
    rounds(outline, corner, [2.5 - R, 0], [2.6, 0], [2.6, R], 'the inner corner:');
    rounds(outline, corner, [-2.6, R], [-2.6, 0], [-2.5 + R, 0], 'the other inner corner:');
    const all = list(outline);
    assert.equal(all.length, plain.length, 'as many points as the plain band');
    all.forEach(([x, y, nx, ny], v) => {
      const [px, py, qx, qy] = plain[v];
      if (py >= R || Math.abs(px) <= 2.5 - R) near(Math.hypot(nx - qx, ny - qy), 0, 1e-12, `the direction at ${px}, ${py}:`); // but in the inner corners
      if (py === 0 && Math.abs(px) <= 2.5 - R + 1e-9) assert.deepEqual([x, y], [px, py], 'the inside');
      if (Math.abs(px) === 2.5 && Math.abs(py - 0.9) < 0.9 - R + 1e-9) assert.deepEqual([x, y], [Math.sign(px) * 2.6, py], 'a side');
      if (py === 1.8) near(Math.hypot(x - px, y - 1.9), 0, 1e-12, `the top at ${px}:`);
    });
    has(outline, [0, 1.9], [0, 1], 'the middle of the top:');
    has(outline, [0, 0], [0, -1], 'the middle of the inside:');
  }
});

test('a court of 4.0 × 1.7 mm: the dome becomes an arc of a radius 0.1 mm larger round the same middle, not the same arc higher', () => {
  // The dome is 0.612 high, the inside curve 0.374 and the side 0.714: the corners are rounded over 0.02 + 0.6 × (0.45 × 0.714 − 0.02) = 0.20078.
  const r = 0.20078;
  const [over, under] = [arcOf(2, 0.612, 1.7), arcOf(2, 0.374, 0, -1)];
  near(over.radius, 3.57397, 1e-5);
  for (const [detail, corner] of DETAILS) {
    const outline = waxed(ring('court', 4, 1.7), detail);
    const end = over.from(r);
    rounds(outline, corner, [2, 1.088 - r], onTo(end, 2), [end.x, end.y], 'the outer corner:', 0.1);
    let held = 0;
    for (const [x, y] of list(outline)) {
      if (Math.abs(x) > (end.x * (over.radius + 0.1)) / over.radius + 1e-9 || y < 1) continue;
      near(y, over.height(x, 0.1), 1e-9, `the dome at ${x}:`);
      held += 1;
    }
    assert.ok(held > 20, `${held}`);
    // The same arc 0.1 mm higher would lie lower at the sides: that is 0.1 mm more upwards, and not square to it.
    assert.ok(over.height(1.8, 0.1) - (over.height(1.8) + 0.1) > 0.015);

    // The inside goes on the way it goes where its corner begins, up to the new side. Its own curve would come 0.4138 high there, and this 0.4048.
    const start = under.from(r);
    const [, level] = onTo(start, 2.1);
    near(under.height(2.1), 0.4138, 1e-4);
    near(level, 0.4048, 1e-4);
    rounds(outline, corner, [start.x, start.y], [2.1, level], [2.1, 0.374 + r], 'the inner corner:');
    rounds(outline, corner, [-2.1, 0.374 + r], [-2.1, level], [-start.x, start.y], 'the other inner corner:');
    has(outline, [0, 1.8], [0, 1], 'the top:');
    has(outline, [0, 0], [0, -1], 'the inside, so the size stays:');
  }
});

test('a Ridge of 6.5 × 2.5 mm: both slopes move square to themselves, and the ridge between them stays as round', () => {
  // The upper corner of the side lies at 0.95, and the slope runs from there to (0, 2.52). The ridge begins where it is 2.48 high.
  const slope = 1.57 / 3.25;
  const long = Math.hypot(1, slope);
  const line = (x) => 0.95 + slope * (3.25 - x) + 0.1 * long;
  const outline = waxed(ring('knife-edge', 6.5, 2.5));
  const at = 0.04 / slope;
  rounds(outline, 7, [at, 2.48], [0, 2.52], [-at, 2.48], 'the ridge:', 0.1);
  has(outline, [0, 2.6], [0, 1], 'the top:');
  // From where the ridge begins to where the corner does: section 16 rounds it over 0.02 + 0.7 × (0.45 × 0.6 − 0.02) = 0.195.
  let held = 0;
  for (const [x, y, nx] of list(outline)) {
    if (Math.abs(x) < at + (0.1 * slope) / long - 1e-9 || Math.abs(x) > 3.25 - 0.195 / long + (0.1 * slope) / long + 1e-9 || y < 1) continue;
    near(y, line(Math.abs(x)), 1e-9, `the slope at ${x}:`);
    near(nx, (Math.sign(x) * slope) / long, 1e-9);
    held += 1;
  }
  assert.equal(held, 2 * 11, 'nine points on either slope, with both its ends');
});

// ── The lines ───────────────────────────────────────────────────────────────

test('a bevel moves with the outside: square to itself, corners and all', () => {
  // 0.8 wide and 0.6 deep, so it looks (0.6, 0.8) and moves by (0.06, 0.08). Its line then meets the side at 1.25 and the top at 1.7333.
  for (const [detail, corner] of DETAILS) {
    const outline = waxed(ring('flat', 5, 1.8, { edges: bevel() }), detail);
    rounds(outline, corner, [2.5, 1.12], [2.5, 1.2], [2.436, 1.248], 'below:', 0.1);
    rounds(outline, corner, [1.764, 1.752], [1.7, 1.8], [1.62, 1.8], 'above:', 0.1);
    has(outline, [2.6, 1.12], [1, 0]);
    has(outline, [2.496, 1.328], [0.6, 0.8]);
    has(outline, [1.824, 1.832], [0.6, 0.8]);
    has(outline, [1.62, 1.9], [0, 1]);
    for (const [x, y, nx] of list(outline)) if (Math.abs(nx - 0.6) < 1e-9) near(y, 1.25 + 0.75 * (2.6 - x), 1e-9, `at ${x}:`);
    rounds(outline, corner, [-1.62, 1.8], [-1.7, 1.8], [-1.764, 1.752], 'above on the left:', 0.1);
    rounds(outline, corner, [-2.436, 1.248], [-2.5, 1.2], [-2.5, 1.12], 'below on the left:', 0.1);
  }
});

test('a groove keeps its floor and its walls, so it gets 0.1 mm deeper and no wider', () => {
  for (const [detail, corner] of DETAILS) {
    const outline = waxed(ring('flat', 5, 1.8, { middle: groove() }), detail);
    // The floor stays at 1.3 and the walls at ±0.25; these now go up to 1.9.
    rounds(outline, corner, [0.33, 1.9], [0.25, 1.9], [0.25, 1.82]);
    rounds(outline, corner, [0.25, 1.38], [0.25, 1.3], [0.17, 1.3]);
    rounds(outline, corner, [-0.17, 1.3], [-0.25, 1.3], [-0.25, 1.38]);
    rounds(outline, corner, [-0.25, 1.82], [-0.25, 1.9], [-0.33, 1.9]);
    has(outline, [0, 1.3], [0, 1]);
    for (const [x, y] of list(outline)) if (Math.abs(x) < 0.25 - 1e-9 && y > 1) assert.ok(y < 1.39, `metal in the groove at ${x}, ${y}`);
  }
});

test('a step keeps its floor and its wall, and the floor goes on to the new side', () => {
  for (const [detail, corner] of DETAILS) {
    const outline = waxed(ring('flat', 5, 1.8, { edges: step() }), detail);
    // The floor stays at 1.45 and the wall at 1.7. The outer corner leaves the floor where it did and reaches the side as low as it did.
    rounds(outline, corner, [2.6, 1.45 - R], [2.6, 1.45], [2.5 - R, 1.45], 'the outer corner:');
    rounds(outline, corner, [1.78, 1.45], [1.7, 1.45], [1.7, 1.53], 'the foot of the wall:');
    rounds(outline, corner, [1.7, 1.82], [1.7, 1.9], [1.62, 1.9], 'the top of the wall:');
    rounds(outline, corner, [-2.5 + R, 1.45], [-2.6, 1.45], [-2.6, 1.45 - R], 'the outer corner on the left:');
    for (const [x, y] of list(outline)) if (x > 1.78 + 1e-9 && x < 2.5 - R - 1e-9 && y > 1) near(y, 1.45, 1e-12, `the floor at ${x}:`);
  }
});

test('on a dome the floor of a groove stays, and each wall goes up to where the moved outside stands above it', () => {
  // A High dome of 2.5 × 2.4 mm is half a circle of 1.25 round (0, 1.15), so for wax one of 1.35. A groove of 0.3 at a quarter ends at −0.475 and −0.775.
  const outline = waxed(ring('half-round', 2.5, 2.4, { middle: groove(0.3, 0.25) }));
  const [before, after] = [1.25, 1.35].map((radius) => (x) => 1.15 + Math.sqrt(radius ** 2 - x ** 2));
  const all = list(outline);
  for (const [wall, looks] of [[-0.475, -1], [-0.775, 1]]) {
    const ys = all.filter(([x, , nx]) => Math.abs(x - wall) < 1e-12 && nx === looks).map(([, y]) => y);
    near(Math.max(...ys), after(wall) - 0.08, 1e-9, `the wall at ${wall}, above:`);
    near(Math.min(...ys), before(wall) - 0.3 + 0.08, 1e-9, `the wall at ${wall}, below:`);
  }
  near(after(-0.775) - before(-0.775), 0.1246, 1e-4, 'a wall on a slope gets more than 0.1 mm higher:');
  let [floor, outside] = [0, 0];
  for (const [x, y] of all) {
    if (y < 1.5) continue;
    if (x < -0.475 - 0.08 && x > -0.775 + 0.05) {
      near(y, before(x) - 0.3, 1e-9, `the floor at ${x}:`);
      floor += 1;
    } else if (x > -0.4 && x < 1) {
      near(y, after(x), 1e-9, `the outside at ${x}:`);
      outside += 1;
    }
  }
  assert.ok(floor > 1 && outside > 10, `${floor}, ${outside}`);
});

test('on a dome the floor of a step runs down to the new side, the way it goes where its corner begins', () => {
  // A court of 4.0 × 1.7: 0.714 − 0.35 − 0.20078 = 0.16322 stays above the inside corner, and the corner of the step has nine tenths of that along the side.
  const over = arcOf(2, 0.612, 1.7);
  const end = over.from(0.20078);
  const low = (y) => y - 0.35;
  const outline = waxed(ring('court', 4, 1.7, { edges: step() }));
  const [, level] = onTo(end, 2.1);
  near(low(level), 0.6849, 1e-4);
  rounds(outline, 8, [2.1, low(1.088) - 0.9 * 0.16322], [2.1, low(level)], [end.x, low(end.y)]);
  has(outline, [1.2, low(over.height(1.2)) + 0.08], [1, 0], 'the foot of the wall:');
  has(outline, [1.2, over.height(1.2, 0.1) - 0.08], [1, 0], 'the top of the wall:');
});

// ── Where the inside is steep ───────────────────────────────────────────────

test('where the inside comes higher than its corner did, the side begins 0.02 mm above it', () => {
  // The crispest edges of a court of 4.0 × 1.7 are rounded over 0.02 mm, and the inside rises almost 0.04 on its way to the new side.
  const under = arcOf(2, 0.374, 0, -1);
  const start = under.from(0.02);
  const [, level] = onTo(start, 2.1);
  near(level, 0.4123, 1e-4);
  const outline = waxed(ring('court', 4, 1.7, { tuning: { edge: 0 } }));
  rounds(outline, 8, [start.x, start.y], [2.1, level], [2.1, level + 0.02]);
});

test('it never rises more than it goes out: past 45 degrees it goes on at 45', () => {
  // The narrowest and thinnest court with the most comfort fit: 0.525 of rise over 0.75, so the inside stands at 70 degrees where it ends.
  const under = arcOf(0.75, 0.525, 0, -1);
  const start = under.from(0.02);
  assert.ok(start.slope > 2.5 && start.slope < 2.6, `${start.slope}`);
  const [, level] = onTo(start, 0.75);
  const outline = waxed(ring('court', 1.5, 1.5, { tuning: { inside: 0.35, edge: 0 } }));
  rounds(outline, 8, [start.x, start.y], [0.85, level + 0.1], [0.85, level + 0.12]);
});

test('where hardly any side is left between two corners, each takes at most 45 % of it', () => {
  // The softest edges of a court of 4.0 × 1.7 are rounded over 0.45 × 0.714 = 0.3213. Under a step 0.714 − 0.35 − 0.3213 = 0.0427 of side is left,
  // of which the corner of the step has nine tenths: 0.00427 stays straight.
  const over = arcOf(2, 0.612, 1.7);
  const end = over.from(0.3213);
  const [, level] = onTo(end, 2); // where the floor of the step comes to the side as designed
  const [low, foot] = [level - 0.35, 1.088 - 0.35 - 0.9 * 0.0427];
  // For wax the floor would come 0.055 lower at the new side, and that is under where the corner ended. It may come 0.02 above it, and that end 0.45 × 0.00427 lower.
  const lowest = foot - 0.45 * 0.00427;
  assert.ok(low + 0.1 * end.slope < lowest + 0.02, `${low + 0.1 * end.slope}`);
  const outline = waxed(ring('court', 4, 1.7, { edges: step(), tuning: { edge: 1 } }));
  // The curve is longer than 7 steps of 0.1 mm: at the most twice its longer leg, of 0.42.
  rounds(outline, 10, [2.1, lowest], [2.1, lowest + 0.02], [end.x, end.y - 0.35]);
});

// ── Beads ───────────────────────────────────────────────────────────────────

/**
 * How high a bead line stands for wax above the plain band as designed, at `along` mm round the ring and `across` mm over the band from the
 * middle of the nearest bead of size s. The half ball stands on the same floor and is 0.1 mm higher, so it is stretched: at the distance r
 * from its middle (s/2 + 0.1) × √(1 − (r ÷ s/2)²) above that floor. The channel stays at −s/2 and rises to the outside, that is now at 0.1.
 */
function heightOf(s, along, across, end = 0.95 * s) {
  const r = Math.hypot(along, across);
  const ball = r < s / 2 ? (s / 2 + 0.1) * Math.sqrt(1 - (r / (s / 2)) ** 2) : 0;
  return Math.max(ball, (s / 2 + 0.1) * smooth((across - 0.55 * s) / (end - 0.55 * s))) - s / 2;
}

test('the figures of one bead of 0.5 mm: on the same floor, 0.1 mm higher and no wider', () => {
  near(heightOf(0.5, 0, 0), 0.1, 1e-12, 'its top:');
  near(heightOf(0.5, 0, 0.15), 0.03, 1e-12, '0.35 × √(1 − 0.36) = 0.28 above the floor:');
  near(heightOf(0.5, 0.2, 0), -0.04, 1e-12, '0.35 × √(1 − 0.64) = 0.21 above the floor:');
  near(heightOf(0.5, 0.25, 0), -0.25, 1e-12, 'its foot:');
  near(heightOf(0.5, 0.25, 0.375), -0.075, 1e-12, 'halfway up the side of the channel:');
  near(heightOf(0.5, 0.25, 0.475), 0.1, 1e-12, 'where the channel ends:');
});

test('a bead line on a flat band: as many beads in the same places, each point as high as the figures say', () => {
  for (const [s, diameter] of [[0.5, 17.5], [0.4, 21.3], [0.6, 14]]) {
    const wax = waxOf(library, ring('flat', 5, 1.8, { middle: beads(s), diameter }));
    // Counted on the outside of the band as designed: on that of the wax, 0.1 mm further out, there could be one more.
    const round = 2 * Math.PI * (diameter / 2 + 1.8);
    const number = Math.round(round / s);
    const mesh = readMesh(buildBand(wax, 'rest', library), { width: 5.2, diameter });
    assert.equal(mesh.around % (2 * number), 0, `${s}: ${mesh.around} columns for ${number} beads`);
    let [held, most, least] = [0, -1, 1];
    for (let v = 0; v < mesh.along; v += 1) {
      if (mesh.at(0, v).y < 1 || Math.abs(mesh.at(0, v).x) > 2.3) continue;
      for (let u = 0; u < mesh.around; u += 1) {
        const { turn, x, y } = mesh.at(u, v);
        const beside = turn * number;
        const along = ((beside - Math.round(beside)) * round) / number;
        const height = heightOf(s, along, Math.abs(x));
        // Near its foot a ball goes almost straight up. A mesh holds a place to about a millionth of a millimetre, so there a height is less sure.
        const unsure = Math.abs(heightOf(s, along * (1 - 4e-6), Math.abs(x) * (1 - 4e-6)) - height);
        near(y - 1.8, height, 3e-6 + unsure, `${s}: ${turn} from the top, ${x} from the middle:`);
        held += 1;
        most = Math.max(most, height);
        least = Math.min(least, height);
      }
    }
    assert.ok(held > 20_000, `${held}`);
    near(most, 0.1, 1e-9, 'the tops and the outside:');
    near(least, -s / 2, 1e-9, 'the floor:');
  }
});

test('beads along the edges: the channel runs out along the rounded edge, which lies 0.1 mm further out', () => {
  const s = 0.5;
  const at = 2.5 - 0.17 - s / 2;
  const subject = ring('flat', 5, 1.8, { edges: beads(s) });
  const mesh = readMesh(buildBand(waxOf(library, subject), 'rest', library), { width: 5.2, diameter: 17.5 });
  const number = Math.round((2 * Math.PI * (8.75 + 1.8)) / s);
  // Halfway between two beads, which stand a hair closer than they are wide.
  const between = (Math.PI * (8.75 + 1.8)) / number;
  // On the side of the band the channel has 0.456 mm: as far as where the rounding of the edge begins there.
  const end = Math.hypot(2.5 - at, R);
  assert.ok(end < 0.95 * s);
  // The rounded edge as designed, in steps so small that it is round, and each step where the channel puts it for wax.
  const edge = Array.from({ length: 4001 }, (_, k) => k / 4000).map((t) => {
    const [x, y] = [2.5 - R * t * t, 1.8 - R * (1 - t) ** 2];
    const [nx, ny] = [(1 - t) / Math.hypot(1 - t, t), t / Math.hypot(1 - t, t)];
    const height = heightOf(s, between, Math.hypot(x - at, y - 1.8), end);
    return [x + height * nx, y + height * ny];
  });
  let [held, floor] = [0, 0];
  for (let u = 0; u < mesh.around; u += 1) {
    const beside = mesh.at(u, 0).turn * number;
    if (Math.abs(Math.abs(beside - Math.round(beside)) - 0.5) > 1e-6) continue;
    for (let v = 0; v < mesh.along; v += 1) {
      const { x, y } = mesh.at(u, v);
      if (y < 1 || x < at - 0.27) continue;
      if (Math.abs(x - at) < 0.23) {
        near(y, 1.8 + heightOf(s, between, Math.abs(x - at)), 1e-5, `the floor at ${x}:`);
        floor += 1;
      } else if (x > 2.42 && y > 1.8 - R) {
        const beside2 = Math.min(...edge.map(([px, py]) => Math.hypot(px - x, py - y)));
        assert.ok(beside2 < 1e-4, `${beside2} mm beside the edge at ${x}, ${y}`);
        held += 1;
      }
    }
  }
  assert.ok(held > 500 && floor > 500, `${held}, ${floor}`);
});

// ── Hammering ───────────────────────────────────────────────────────────────

test('hammering moves with the outside: the same dents in the same places, 0.1 mm further out', () => {
  for (const size of [1, 1.25, 1.6]) {
    const subject = ring('flat', 5, 1.8, { surface: hammered(size) });
    // The dents are counted on the ring as designed. At 1.25 mm that is 53; round the wax itself there would be 54.
    const round = 2 * Math.PI * (8.75 + 1.8);
    const pattern = patternOf(subject.surface, round, 7, library);
    if (size === 1.25) assert.deepEqual([pattern.number, Math.round((2 * Math.PI * (8.75 + 1.9)) / 1.25)], [53, 54]);
    const mesh = readMesh(buildBand(waxOf(library, subject), 'rest', library), { width: 5.2, diameter: 17.5 });
    let [held, deep] = [0, 0];
    for (let v = 0; v < mesh.along; v += 1) {
      if (mesh.at(0, v).y < 1 || Math.abs(mesh.at(0, v).x) > 2.5 - R - 1e-6) continue;
      for (let u = 0; u < mesh.around; u += 1) {
        const { turn, x, y } = mesh.at(u, v);
        const { height } = pattern.at(turn * round, x);
        near(y - 1.9, height, 1e-5, `${size}: ${turn} from the top, ${x} from the middle:`);
        held += 1;
        deep = Math.min(deep, height);
      }
    }
    assert.ok(held > 20_000 && deep < -0.119, `${held}, ${deep}`);
  }
});

test('on a dome the dents lie where they did along the outline as designed, and go as deep', () => {
  const { radius } = arcOf(2, 0.612, 1.7);
  const subject = ring('court', 4, 1.7, { surface: hammered() });
  const round = 2 * Math.PI * (8.75 + 1.7);
  const pattern = patternOf(subject.surface, round, 7, library);
  const mesh = readMesh(buildBand(waxOf(library, subject), 'rest', library), { width: 4.2, diameter: 17.5 });
  const { count, points, normals } = waxed(subject);
  let held = 0;
  for (let v = 0; v < count; v += 1) {
    const [x, y] = [points[2 * v], points[2 * v + 1]];
    const angle = Math.asin(normals[2 * v]);
    // The dome before its rounded edges.
    if (y < 1 || Math.abs(Math.hypot(x, y - 1.7 + radius) - radius - 0.1) > 1e-9 || Math.abs(angle) * radius > Math.asin(2 / radius) * radius - 0.2008) continue;
    for (let u = 0; u < mesh.around; u += 1) {
      const point = mesh.at(u, v);
      const out = radius + 0.1 + pattern.at(point.turn * round, angle * radius).height;
      near(point.x, out * Math.sin(angle), 1e-5, `at ${x}:`);
      near(point.y, 1.7 - radius + out * Math.cos(angle), 1e-5, `at ${x}:`);
      held += 1;
    }
  }
  assert.ok(held > 10_000, `${held}`);
});

test('beside a groove on a dome the dents run out where they did, and before the wall of the wax', () => {
  // A High dome of 4.0 × 2.4 mm is half a circle of 2 round (0, 0.4). A groove of 0.8 at a quarter has its walls at −0.6 and −1.4, and one of 1.15 at −0.425 and −1.575.
  const held = [0, 0, 0, 0];
  for (const width of [0.8, 1.15]) {
    const [a, b] = [-1 + width / 2, -1 - width / 2];
    const subject = ring('half-round', 4, 2.4, { middle: groove(width, 0.25), surface: hammered(1.25, 'all') });
    const round = 2 * Math.PI * (8.75 + 2.4);
    const pattern = patternOf(subject.surface, round, 7, library);
    const wax = waxOf(library, subject);
    const mesh = readMesh(buildBand(wax, 'rest', library), { width: 4.2, diameter: 17.5 });
    const { count, points, normals } = linedOutline(wax, 'rest', library);
    // How far along the outline as designed the corner of a wall ends that stands at x under an outside of this radius: 0.08 further on.
    const stop = (x, radius) => 2 * Math.asin(x / radius) + 0.08;
    // To the right of the groove the wax reaches further to the left than the ring does, and to its left further to the right.
    const [right, left] = [[stop(a, 2), stop(a, 2.1)], [stop(b, 2) - 0.16, stop(b, 2.1) - 0.16]];
    assert.ok(right[1] - right[0] > 0.02 && left[1] - left[0] > 0.08, `${right} ${left}`);
    for (let v = 0; v < count; v += 1) {
      const [x, y] = [points[2 * v], points[2 * v + 1]];
      if (Math.abs(Math.hypot(x, y - 0.4) - 2.1) > 1e-9) continue;
      const along = 2 * Math.asin(normals[2 * v]);
      if (along > 1 || along < -2.6) continue; // the rounded edges come from 0.116 before the side, at 3.14
      const isRight = x > a;
      const ease = isRight ? smooth((along - Math.max(...right)) / 0.15) : smooth((Math.min(...left) - along) / 0.15);
      // On this steep side a dent goes at most halfway to the wall of the groove, as designed. The wax also has metal above that wall: no dent there, and no bump.
      const most = isRight ? 1 : (0.5 * (b - 2 * Math.sin(along / 2))) / Math.sin(-along / 2);
      for (let u = 0; u < mesh.around; u += 7) {
        const point = mesh.at(u, v);
        const deep = 2.1 - Math.hypot(point.x, point.y - 0.4);
        const height = pattern.at(point.turn * round, along).height;
        near(deep, Math.min(-ease * height, Math.max(most, 0)), 1e-5, `${isRight ? 'right' : 'left'} of the groove of ${width}, ${along} along:`);
        held[most < 0 ? 3 : ease === 0 ? 0 : isRight ? 1 : 2] += 1;
      }
    }
  }
  assert.ok(held.every((number) => number > 90), `${held}`);
});

// ── The points ──────────────────────────────────────────────────────────────

test('the points lie as close as on the ring itself, measured on the wax, which is larger', () => {
  const apart = (subject, most, holds) => {
    const all = list(waxed(subject)).filter((point) => holds(...point));
    const longest = Math.max(...all.slice(1).map(([x, y], k) => Math.hypot(x - all[k][0], y - all[k][1])));
    assert.ok(all.length > 5 && longest <= most + 1e-9, `${longest} mm, not ${most}`);
  };
  // Half a circle of 1.25 becomes one of 1.35: 8 % longer.
  apart(ring('half-round', 2.5, 2.4, { middle: groove(0.3) }), 0.1, (x, y) => x > 0.24 && x < 1.2 && y > 1.45);
  apart(ring('half-round', 2.5, 2.4, { surface: hammered() }), 0.1, (x, y) => Math.abs(x) < 1.2 && y > 1.45);
  apart(ring('half-round', 4, 2.4, { middle: beads() }), 0.06, (x, y) => Math.abs(x) < 0.27 && y > 1.45);
  // The softest edges of a flat band of 3.0 mm thick are rounded over 0.45 × 3 = 1.35 mm. The channel takes the upper part of that, and below it the edge goes on.
  apart(ring('flat', 5, 3, { edges: beads(0.6), tuning: { edge: 1 } }), 0.1, (x, y, nx, ny) => x > 0 && nx > 1e-9 && ny > -1e-9);

  // The columns: 0.06 mm apart round the outside of the wax, with an even number to each bead. At size 17.2 five to every half of the 109 beads of 0.6 mm
  // would do for the ring as designed, and on the wax, 0.1 mm further out, they would lie 0.0605 mm apart.
  for (const [size, diameter, number] of [[0.5, 17.5, 133], [0.6, 17.2, 109]]) {
    const { around } = buildBand(waxOf(library, ring('flat', 5, 1.8, { edges: beads(size), diameter })), 'rest', library);
    const between = (columns) => (2 * Math.PI * (diameter / 2 + 1.9)) / columns;
    assert.equal(around % (2 * number), 0);
    assert.ok(between(around) <= 0.06 + 1e-9 && between(around - 2 * number) > 0.06, `${between(around)} mm between two columns`);
  }
  // Under dents they lie 0.10 mm apart, and without beads their number is a multiple of 4.
  const { around } = buildBand(waxOf(library, ring('flat', 5, 1.8, { surface: hammered() })), 'rest', library);
  const round = 2 * Math.PI * (8.75 + 1.9);
  assert.equal(around % 4, 0);
  assert.ok(round / around <= 0.1 + 1e-9 && round / (around - 4) > 0.1, `${around} columns under dents`);
});

test('a rounded edge gets no more points than its length asks for', () => {
  // The crispest edges of a flat band are rounded over 0.02 mm: 0.033 mm of curve, in the 7 steps of section 16. In the wax that is a quarter of a circle
  // of 0.1 mm longer, 0.19 mm in all, for which 4 steps of 0.06 would do: 7 are enough. Nothing else on a flat band gets longer.
  for (const surface of [undefined, hammered()]) {
    const crisp = ring('flat', 5, 1.8, { edges: beads(), surface, tuning: { edge: 0 } });
    assert.equal(waxed(crisp).count, linedOutline(crisp, 'rest', library).count);
  }
  // The standard ones are rounded over 0.178 mm, all of it in the channel: from the middle line of the row to the side it is 0.456 mm, and the channel is 0.475 wide.
  // The curve is 0.289 mm, and in its middle it bends √2 ÷ R: at 0.06 mm that takes 0.289 × (1 + 0.1 × √2 ÷ 0.178) ÷ 0.06 = 8.6 steps, and two places divide it.
  const curve = list(waxed(ring('flat', 5, 1.8, { edges: beads() }))).filter(([x, , nx, ny]) => x > 0 && nx > 1e-9 && ny > 1e-9);
  const apart = curve.slice(1).map(([x, y], k) => Math.hypot(x - curve[k][0], y - curve[k][1]));
  assert.ok(Math.max(...apart) <= 0.06 + 1e-9 && curve.length >= 7 && curve.length <= 9 + 2, `${curve.length} points, at most ${Math.max(...apart)} mm apart`);
});

test('how much is left to polish away is a number of the library, and so is what is not cast', () => {
  const tuned = copyOf(library);
  tuned.rules.wax.extra = 0.25;
  const subject = ring('flat', 5, 1.8, { middle: groove() });
  const outline = waxed(subject, 'rest', tuned);
  has(outline, [0.33, 2.05], [0, 1]);
  assert.equal(Math.max(...list(outline).map(([x]) => x)), 2.75);
  has(outline, [0, 1.3], [0, 1]);
  // A surface that is cut into the finished ring is marked as such.
  const shown = { ...subject, surface: hammered() };
  assert.equal(waxOf(library, shown).surface.type, 'hammered');
  tuned.details.surface.find(({ id }) => id === 'hammered').wax = false;
  assert.equal(waxOf(tuned, shown).surface.type, 'polished');
});

test('the mesh of the wax stands on its side like any other: 0.1 mm of it below and 0.1 above', () => {
  for (const subject of [ring('flat', 5, 1.8), ring('court', 4, 1.7, { edges: beads(), middle: groove() }), ring('d-shape', 6, 2, { edges: bevel(), middle: grooves(), surface: hammered() })]) {
    const { positions } = buildBand(waxOf(library, subject), 'rest', library);
    let [low, high, inner, outer] = [Infinity, -Infinity, Infinity, 0];
    for (let p = 0; p < positions.length; p += 3) {
      const far = Math.hypot(positions[p], positions[p + 1]);
      [low, high, inner, outer] = [Math.min(low, positions[p + 2]), Math.max(high, positions[p + 2]), Math.min(inner, far), Math.max(outer, far)];
    }
    // "The wax solid measures W + 0.2 and T + 0.1 mm with the same inside diameter."
    assert.equal(low, 0);
    near(high, subject.width + 0.2, 1e-6, 'its width:');
    near(2 * inner, 17.5, 2e-6, 'its size:');
    if (!subject.middle.type.startsWith('groove') || subject.middle.at.length === 2) near(outer - inner, subject.thickness + 0.1, 2e-6, 'its thickness:');
  }
});
