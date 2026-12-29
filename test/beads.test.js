// Rows of beads (design document, section 33, "Beads, hammering and sparkle are heights" and "The
// grid"; section 34 for the light). What is expected is worked out here from the table of section 33,
// and held against the points of the grid: the mesh of a drag, and what the mesh at rest is made from. There the
// points beside the foot of a bead move onto it (D155): test/bead-feet.test.js. The solid is in test/beads-solid.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, copyOf, loadLibrary, withoutBorders } from './helpers/library.js';
import { BEAD_KINDS, beadSpots, beads, bevel, named, raised, ringWith, shapesOf, step } from './helpers/lines.js';
import { lowerAt, plainBand } from './helpers/plain.js';
import { checkDiagonals, measuresOf, readMesh } from './helpers/solid.js';
import { buildBand, buildCutBand } from '../core/band.js';
import { buildOutline, linedOutline } from '../core/profile.js';

const library = loadLibrary();
const gridOnly = withoutBorders(library); // the grid at rest, before any point moves
const DETAILS = ['rest', 'drag'];
const APART = { rest: 0.06, drag: 0.12 }; // "at most 0.06 mm apart for beads …, at rest and in the file; twice that while dragging"
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

/**
 * The table of section 33: the height at `along` mm round the ring and `across` mm over the band from the middle of the nearest bead.
 * "A bead is a half ball: −s/2 + √((s/2)² − r²) at the distance r from its centre. Between and beside the beads the channel lies at
 * −s/2, out to 0.55 s from the row's middle line, and rises smoothly to 0 at 0.95 s." Smoothly: level at both ends, and as much
 * above half its height as below it. `end` is where it is at 0.
 */
function heightOf(s, along, across, end = 0.95 * s) {
  const r = Math.hypot(along, across);
  if (r < s / 2) return -s / 2 + Math.sqrt((s / 2) ** 2 - r ** 2);
  const t = Math.min(1, Math.max(0, (across - 0.55 * s) / (end - 0.55 * s)));
  return (-s / 2) * (1 - t * t * (3 - 2 * t));
}

const read = (subject, detail, numbers = gridOnly) => readMesh(buildBand(subject, detail, numbers), subject);

/** The rows of a ring, by hand: "The row lies 0.17 mm + s/2 from the side, or in the middle." */
const rowsOf = ({ width, edges, middle }) => [
  ...(edges.type === 'beads' ? [1, -1].map((side) => ({ x: side * (width / 2 - 0.17 - edges.size / 2), s: edges.size })) : []),
  ...(middle.type === 'beads' ? [{ x: 0, s: middle.size }] : []),
];

/** The outside of a ring before the beads are cut into it: the points of its outline between the two inside corners, from the right. */
function outsideOf(subject, detail) {
  const { count, points, normals } = linedOutline(subject, detail, library);
  const { corner, face } = library.rules.outline[detail];
  return Array.from({ length: count - face - 2 * corner }, (_, k) => k + corner)
    .map((v) => ({ v, x: points[2 * v], y: points[2 * v + 1], nx: normals[2 * v], ny: normals[2 * v + 1] }));
}
const between = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const nearest = (outside, x) => outside.reduce((best, p) => (Math.abs(p.x - x) < Math.abs(best.x - x) ? p : best));

/** How many beads stand on a line round the ring: how often it is higher than on both sides. */
function tops(mesh, v) {
  const line = Array.from({ length: mesh.around }, (_, u) => mesh.at(u, v).y);
  return line.filter((y, u) => y > line.at(u - 1) && y >= line[(u + 1) % line.length]).length;
}

// ── How many ────────────────────────────────────────────────────────────────

test('the number of beads is the circumference at the row ÷ s, rounded', () => {
  for (const [band, details, diameter, ...numbers] of [
    // On a flat band the outside is the same everywhere: 2π × 10.55 = 66.29 mm is 132.6 beads of 0.5, 165.7 of 0.4 and 110.5 of 0.6.
    [['flat', 5, 1.8], { edges: beads(0.5) }, 17.5, 133, 133],
    [['flat', 5, 1.8], { edges: beads(0.4), middle: beads(0.6) }, 17.5, 166, 166, 110],
    // The outside of a court of 4.0 × 1.7 mm is an arc 0.612 high, with a radius of 3.574. At 1.58 from the middle it lies 1.3318 above
    // the inside: 2π × 10.0818 = 63.35 mm, 126.7 beads. In the middle it is 2π × 10.45 = 65.66 mm, 131.3 beads.
    [['court', 4, 1.7], { edges: beads(0.5) }, 17.5, 127, 127],
    [['court', 4, 1.7], { middle: beads(0.5) }, 17.5, 131],
    // 2π × 8.6 = 54.04 mm is 135.1 beads of 0.4; 2π × 13.6 = 85.45 mm is 142.4 of 0.6.
    [['flat', 4, 1.6], { middle: beads(0.4) }, 14, 135],
    [['flat', 4, 1.6], { middle: beads(0.6) }, 24, 142],
    // Between raised edges the row lies 0.35 lower: 2π × 10.2 = 64.09 mm is 128.2 beads of 0.5, 160.2 of 0.4 and 106.8 of 0.6; on the court 2π × 10.1 = 63.46 mm, 126.9.
    [['flat', 5, 1.8], { edges: raised(), middle: beads(0.5) }, 17.5, 128],
    [['flat', 5, 1.8], { edges: raised(), middle: beads(0.4) }, 17.5, 160],
    [['flat', 5, 1.8], { edges: raised(1.1), middle: beads(0.6) }, 17.5, 107],
    [['court', 4, 1.7], { edges: raised(0.5), middle: beads(0.5) }, 17.5, 127],
  ]) {
    const subject = ring(...band, { ...details, diameter });
    for (const detail of DETAILS) {
      const mesh = read(subject, detail);
      const outside = outsideOf(subject, detail);
      assert.deepEqual(rowsOf(subject).map(({ x }) => tops(mesh, nearest(outside, x).v)), numbers, `${named(subject)}, ${detail}`);
    }
  }
});

test('on every size from 14.0 to 24.0 mm a whole number of beads goes round, all as wide', () => {
  const sizes = [0.4, 0.45, 0.5, 0.55, 0.6];
  for (let tenths = 140; tenths <= 240; tenths += 1) {
    const subject = ring('court', 4, 1.7, { edges: beads(sizes[tenths % 5]), middle: beads(sizes[(tenths + 2) % 5]), diameter: tenths / 10 });
    const mesh = read(subject, 'drag');
    const outside = outsideOf(subject, 'drag');
    const { top } = plainBand(subject, library);
    assert.equal(rowsOf(subject).length, 3);
    for (const { x, s } of rowsOf(subject)) {
      const { v } = nearest(outside, x);
      const number = Math.round((2 * Math.PI * (tenths / 20 + top(x))) / s);
      assert.equal(tops(mesh, v), number, `${s} at ${tenths / 10}`);
      if (x === 0) continue;
      // In the rows along the edges each bead has the same columns, so one bead further round it is just as high.
      const columns = mesh.around / number;
      assert.ok(Number.isInteger(columns), `${mesh.around} columns for ${number} beads`);
      for (let u = 0; u < mesh.around; u += 7) near(mesh.at(u, v).y, mesh.at((u + columns) % mesh.around, v).y, 2e-5, `${s} at ${tenths / 10}, column ${u}:`);
    }
  }
});

// ── One bead and its channel, on a flat band ────────────────────────────────

test('a bead line on a flat band: every point has the height of section 33', () => {
  // 133 beads of 0.5 on 66.288 mm lie 0.4984 apart. "At most 0.06 mm apart", with a column in the middle of every bead and of every gap,
  // so an even number: ten of 0.0498 (eight would be 0.0623); while dragging six of 0.0831 (four would be 0.1246).
  const subject = ring('flat', 5, 1.8, { middle: beads(0.5) });
  const apart = (2 * Math.PI * 10.55) / 133;
  for (const [detail, columns] of [['rest', 1330], ['drag', 798]]) {
    const mesh = read(subject, detail);
    assert.equal(mesh.around, columns);
    let held = 0;
    for (const { v, x } of outsideOf(subject, detail)) {
      if (Math.abs(x) > 2.3) continue; // the rounded edges of the band
      for (let u = 0; u < columns; u += 1) {
        const point = mesh.at(u, v);
        const beadsOn = point.turn * 133;
        const along = (beadsOn - Math.round(beadsOn)) * apart;
        const height = heightOf(0.5, along, Math.abs(x));
        near(point.x, x, 1e-6, `${detail}: at ${x}`);
        // Where the ball ends its flank stands upright, and a hair to the side is a good deal lower.
        near(point.y - 1.8, height, Math.abs(Math.hypot(along, x) - 0.25) < 1e-4 ? 0.01 : 2e-5, `${detail}: ${along} along and ${x} across:`);
        if (Math.abs(x) < 0.475 - 1e-6) held += 1;
      }
    }
    // Half a bead takes 5 rows of at most 0.06 mm, the 0.025 beside it one, and the 0.2 to the end of the channel 4: 19 rows lie inside it.
    // While dragging these are 3, 1 and 2: 11 rows.
    assert.equal(held, columns * { rest: 19, drag: 11 }[detail], detail);
  }
});

test('between raised edges a bead line lies on the lower outside: every point has the height of section 33, counted from there', () => {
  // The lower part of 5.0 × 1.8 mm lies at 1.45. 128 beads on 2π × 10.2 = 64.088 mm lie 0.5007 apart, and the outside of the ring is 66.288 mm round: at
  // most 0.06 mm apart takes ten columns to a bead (eight would be 0.0647), and while dragging six of 0.0863 (four would be 0.1295).
  const subject = ring('flat', 5, 1.8, { edges: raised(), middle: beads(0.5) });
  const apart = (2 * Math.PI * 10.2) / 128;
  for (const [detail, columns, rows] of [['rest', 1280, 19], ['drag', 768, 11]]) {
    const mesh = read(subject, detail);
    assert.equal(mesh.around, columns);
    let [held, beside] = [0, 0];
    for (const { v, x } of outsideOf(subject, detail)) {
      if (Math.abs(x) > 1.62 + 1e-9) continue; // the corner at the foot of either wall
      for (let u = 0; u < columns; u += 1) {
        const point = mesh.at(u, v);
        const beadsOn = point.turn * 128;
        const along = (beadsOn - Math.round(beadsOn)) * apart;
        near(point.x, x, 1e-6, `${detail}: at ${x}`);
        near(point.y - 1.45, heightOf(0.5, along, Math.abs(x)), Math.abs(Math.hypot(along, x) - 0.25) < 1e-4 ? 0.01 : 2e-5, `${detail}: ${along} along and ${x} across:`);
        if (Math.abs(x) < 0.475 - 1e-6) held += 1;
        else beside += 1;
      }
    }
    assert.equal(held, columns * rows, detail);
    assert.ok(beside >= columns * 2 * (1.145 / library.rules.lines.apart[detail]), `${detail}: the outside between raised edges is a new part, with a point every 0.1 or 0.2 mm`);
  }
  // The edges themselves stay at 1.8, all the way round.
  const mesh = read(subject, 'rest');
  for (const { v, x, y } of outsideOf(subject, 'rest')) if (Math.abs(x) > 1.78 && y > 1.7) for (let u = 0; u < mesh.around; u += 97) near(mesh.at(u, v).y, y, 1e-6, `the edge at ${x}:`);
});

test('the figures of one bead of 0.5 mm: its height at a few distances, the floor and the end of its channel', () => {
  const subject = ring('flat', 5, 1.8, { middle: beads(0.5) });
  const mesh = read(subject, 'rest');
  const outside = outsideOf(subject, 'rest');
  const at = (u, x) => mesh.at(u, nearest(outside, x).v).y - 1.8;
  // 3 : 4 : 5, so 0.15 from its middle a ball of 0.25 is 0.2 high and 0.2 from it 0.15.
  for (const [x, height] of [[0, 0], [0.15, -0.05], [0.2, -0.1], [0.25, -0.25], [0.275, -0.25], [0.375, -0.125], [0.475, 0], [1, 0]]) {
    // The first column goes through the middle of a bead, and there are ten to a bead.
    for (const u of [0, 10, 1320]) for (const side of [1, -1]) near(at(u, side * x), height, 1e-5, `${x} from the middle:`);
  }
  // Halfway to the next bead, 0.2492 from the middle of either, they nearly touch: 0.25 − √(0.25² − 0.2492²) = 0.23 deep.
  near(at(5, 0), -0.23, 0.001);
  for (const x of [0.05, 0.1, 0.25]) near(at(5, x), -0.25, 1e-5, `in the gap, ${x} from the middle line:`);
});

test('beads along the edges of a flat band: the same row, 0.17 mm + s/2 from the side, on both edges', () => {
  for (const [s, columns] of [[0.4, 166 * 8], [0.5, 133 * 10], [0.6, 110 * 12]]) {
    const subject = ring('flat', 5, 1.8, { edges: beads(s) });
    const mesh = read(subject, 'rest');
    assert.equal(mesh.around, columns, `${s}`);
    const number = Math.round((2 * Math.PI * 10.55) / s);
    const row = 2.5 - 0.17 - s / 2;
    for (const { v, x } of outsideOf(subject, 'rest')) {
      // From where the rounded edge begins, 0.178 from the side, to past the channel.
      if (Math.abs(x) > 2.5 - 0.178 + 1e-9 || Math.abs(x) < 1) continue;
      for (let u = 0; u < columns; u += 3) {
        const point = mesh.at(u, v);
        const along = (point.turn * number - Math.round(point.turn * number)) * ((2 * Math.PI * 10.55) / number);
        const across = Math.abs(Math.abs(x) - row);
        near(point.y - 1.8, heightOf(s, along, across), Math.abs(Math.hypot(along, across) - s / 2) < 1e-4 ? 0.01 : 2e-5, `${s}: ${along} along, ${x}:`);
      }
    }
  }
});

test('at the side the channel runs out along the rounded edge, and the side stays where it is', () => {
  // Flat, 5.0 × 1.8: the edge is rounded from (2.322, 1.8) to (2.5, 1.622).
  for (const [s, end] of [
    [0.4, 0.38], // 0.95 s: from the row at 2.13 that is on the curve, whose own end lies √(0.37² + 0.178²) = 0.4106 away
    [0.5, Math.hypot(0.42, 0.178)], // 0.4562, where the curve ends: less than 0.475
    [0.6, Math.hypot(0.47, 0.178)], // 0.5026, less than 0.57
  ]) {
    const subject = ring('flat', 5, 1.8, { edges: beads(s) });
    const mesh = read(subject, 'rest');
    const middle = { x: 2.5 - 0.17 - s / 2, y: 1.8 };
    let [before, last] = [-s / 2, 0];
    for (const p of outsideOf(subject, 'rest').filter(({ x, y }) => x > middle.x && y > 0).reverse()) {
      const { x, y } = mesh.at(mesh.around / 2, p.v);
      const depth = Math.hypot(x - p.x, y - p.y);
      const away = between(p, middle);
      if (away >= end - 1e-9) assert.ok(depth < 1e-6, `${s}: ${depth} deep at ${away} from the row, past the end at ${end}`);
      else if (away > 0.55 * s + 1e-9) {
        assert.ok(depth > 1e-4 && -depth > before, `${s}: ${depth} deep at ${away} from the row`);
        before = -depth;
        last = away;
      }
    }
    assert.ok(last > end - 0.06, `${s}: the channel ends at ${last}`);
    // The straight side has its 9 points in every column.
    for (let u = 0; u < mesh.around; u += 101) {
      const side = Array.from({ length: mesh.along }, (_, v) => mesh.at(u, v)).filter(({ x }) => Math.abs(x - 2.5) < 1e-6);
      assert.equal(side.length, 9);
      near(side[0].y, 0.178, 1e-5);
      near(side.at(-1).y, 1.622, 1e-5);
    }
  }
});

// ── The grid ────────────────────────────────────────────────────────────────

/** Every ring the tests of a grid look at: the kinds on a few bands, and the places where it is most likely to go wrong. */
const many = () => {
  const rings = [
    ...[['court', 5, 1.8, 17.5], ['flat', 10, 3, 24], ['d-shape', 4.1, 1.7, 14], ['half-round', 5, 2.2, 20], ['knife-edge', 7, 2.6, 18.3]]
      .flatMap(([type, width, thickness, diameter]) => BEAD_KINDS.map((pair) => ring(type, width, thickness, { ...pair, diameter }))),
    ...Object.values(beadSpots(library)),
  ].filter((subject) => rowsOf(subject).length);
  assert.ok(rings.length > 55, `${rings.length} rings`);
  return rings;
};

test('the columns lie at most 0.06 mm apart, 0.12 while dragging, and are a multiple of the beads in the edge rows, or else in the line', () => {
  for (const subject of many()) {
    for (const detail of DETAILS) {
      const name = `${named(subject)}, ${detail}:`;
      const { around } = buildBand(subject, detail, library);
      const outside = 2 * Math.PI * (subject.diameter / 2 + subject.thickness);
      assert.ok(outside / around <= APART[detail] + 1e-9, `${name} ${outside / around} mm apart`);
      // Not much closer than they have to be: the next even number to a bead fewer would be too far apart.
      const [{ x, s }] = rowsOf(subject);
      const number = Math.round((2 * Math.PI * (subject.diameter / 2 + plainBand(subject, library).top(x) - lowerAt(subject)(x))) / s);
      assert.ok(around % number === 0 && (around / number) % 2 === 0, `${name} ${around} columns for ${number} beads`);
      assert.ok(outside / (around - 2 * number) > APART[detail], `${name} ${around} columns are more than it needs`);
      // "The number of columns is at least that of section 16."
      assert.ok(around >= { rest: 360, drag: 192 }[detail], name);
    }
  }
});

test('under the beads the rows lie at most 0.06 mm apart, 0.12 while dragging, with one on the middle line and one on the border of the free outside', () => {
  for (const subject of many()) {
    for (const detail of DETAILS) {
      const name = `${named(subject)}, ${detail}:`;
      const outside = outsideOf(subject, detail);
      // Beside the channels the outside keeps the points of the plain band, "at least one every 0.1 mm" on the parts of a line.
      const plain = buildOutline(subject, detail, library);
      const onBand = Array.from({ length: plain.count }, (_, v) => ({ x: plain.points[2 * v], y: plain.points[2 * v + 1] })).filter(({ y }) => y > subject.thickness / 2);
      const spacing = 1.001 * Math.max(...onBand.slice(1).map((q, k) => between(onBand[k], q)).filter((long) => long < 1));
      const { top } = plainBand(subject, library);
      const isNew = (p, q) => Math.min(top(p.x) - p.y, top(q.x) - q.y) > 0.01 && Math.abs(p.x) < subject.width / 2 - 0.3;
      for (const { x, s } of rowsOf(subject)) {
        const middle = nearest(outside, x);
        near(middle.x, x, 1e-9, `${name} the middle line:`);
        outside.slice(1).forEach((q, k) => {
          const p = outside[k];
          const long = between(p, q);
          assert.ok(long > 1e-5, `${name} two points ${long} mm apart at ${p.x}`);
          if (Math.min(between(p, middle), between(q, middle)) < 0.95 * s - 1e-6 && Math.abs(p.x + q.x) / 2 < subject.width / 2 - 1e-9) {
            assert.ok(long <= APART[detail] + 1e-9, `${name} ${long} mm without a point at ${p.x}`);
          } else if (isNew(p, q)) assert.ok(long <= library.rules.lines.apart[detail] + 1e-9, `${name} ${long} mm without a point in a line, at ${p.x}`);
          else if (Math.abs(p.x) < subject.width / 2) assert.ok(long <= spacing, `${name} ${long} mm without a point at ${p.x}, where a plain band has ${spacing}`);
        });
        // The border of section 28, measured along the finger as the row itself: 0.95 s from the middle line.
        for (const border of x === 0 ? [0.95 * s, -0.95 * s] : [x - Math.sign(x) * 0.95 * s]) near(nearest(outside, border).x, border, 5e-4, `${name} the border:`);
      }
    }
  }
});

test('a rounded edge keeps its points under a channel: at least 8, and 4 while dragging', () => {
  // Section 16. The crispest edge is 0.02 mm round: a point every 0.06 or 0.12 mm would leave nothing of it.
  for (const edge of [0, 0.2, 0.5]) {
    const subject = ring('flat', 5, 1.8, { edges: beads(0.6), tuning: { edge } });
    const reach = 0.02 + edge * (0.45 * 1.8 - 0.02);
    for (const [detail, points] of [['rest', 8], ['drag', 4]]) {
      const curve = outsideOf(subject, detail).filter(({ x, y }) => x >= 2.5 - reach - 1e-9 && y >= 1.8 - reach - 1e-9);
      assert.ok(curve.length >= points, `rounded ${reach}, ${detail}: ${curve.length} points`);
    }
  }
});

test('under the beads a cell is cut along its shorter diagonal, so that the foot of a bead is round; elsewhere as section 16 says', () => {
  for (const detail of DETAILS) {
    const subject = ring('flat', 5, 1.8, { middle: beads(0.5) });
    const { points } = linedOutline(subject, detail, library);
    // A ball reaches 0.25 from the middle line, and its light half a cell further.
    const isUnder = (v) => Math.min(Math.abs(points[2 * v]), Math.abs(points[(2 * v + 2) % points.length])) < 0.25 + APART[detail] / 2 && points[2 * v + 1] > 1;
    const { other } = checkDiagonals(buildBand(subject, detail, gridOnly), isUnder, `${detail}:`, 40);
    assert.ok(other > 40, `${detail}: ${other} cells`);
  }
});

test('the beads are cut into the plain band, or into the band with its lines: more points lie on it and it has the same light', () => {
  for (const subject of many()) {
    const { top, half } = plainBand(subject, library);
    const { edges, middle } = subject;
    const [isHigh, lower] = [edges.level === 'raised', lowerAt(subject)];
    const isCut = edges.type === 'bevel' || (edges.type === 'step' && !isHigh);
    const inGroove = (x) => middle.type.startsWith('groove') && middle.at.some((at) => Math.abs(x - at) < middle.width / 2 + 0.09);
    for (const detail of DETAILS) {
      for (const { x, y, nx, ny } of outsideOf(subject, detail)) {
        const name = `${named(subject)}, ${detail}, at ${x}:`;
        near(Math.hypot(nx, ny), 1, 1e-12, name);
        if (Math.abs(x) > half - 1e-6 || (isCut && Math.abs(x) > half - edges.width - 0.09) || inGroove(x)) continue;
        if (isHigh && Math.abs(Math.abs(x) - half + edges.width) < 0.09) continue;
        near(y, top(x) - lower(x), 1e-8, name);
        // The direction square to it: from how steep the band is just there.
        const slope = (top(x + 1e-6) - top(x - 1e-6)) / 2e-6;
        if (Math.abs(x) > 1e-3 && half - Math.abs(x) > 1e-3) near(Math.atan2(nx, ny), Math.atan(-slope), 2e-4 * (1 + slope ** 2), name);
      }
    }
  }
});

// ── On a round band, on a slope and on a rounded edge ───────────────────────

/** Holds every point of the outside against section 33: the band without beads, lower by the height at that place, along the direction square to its outline. */
function checkHeights(subject, detail) {
  const name = `${named(subject)}, ${detail}:`;
  const mesh = read(subject, detail);
  const outside = outsideOf(subject, detail);
  const { width, diameter } = subject;
  let [held, limited] = [0, 0];
  const rows = rowsOf(subject).map(({ x, s }) => {
    const middle = nearest(outside, x);
    const round = 2 * Math.PI * (diameter / 2 + middle.y);
    // "At the sides … the channel of the beads run[s] out along the corner curve", which ends on the straight side.
    const corner = x === 0 ? null : outside.filter((p) => p.x === (Math.sign(x) * width) / 2).reduce((high, p) => (p.y > high.y ? p : high));
    return { x, s, middle, corner, number: Math.round(round / s), round };
  });
  outside.forEach((p, k) => {
    const row = rows.find(({ middle, s, corner }) => {
      if (between(p, middle) >= 0.95 * s - 1e-9) return false;
      return !corner || Math.abs(p.x) < width / 2 || p === corner;
    });
    const end = row && Math.min(0.95 * row.s, row.corner && Math.abs(p.x) > Math.abs(row.x) ? between(row.corner, row.middle) : Infinity);
    // Two neighbours that look different ways would meet where both are pushed this deep: no point goes further than nine tenths of it.
    const room = Math.min(...[outside[k - 1], outside[k + 1]].filter(Boolean).map((q) => between(p, q) / (Math.hypot(p.nx - q.nx, p.ny - q.ny) || 1e-12)));
    for (let u = 0; u < mesh.around; u += row && row.x === 0 ? 3 : Math.max(1, Math.floor(mesh.around / 40) + 1)) {
      const { turn, x, y } = mesh.at(u, p.v);
      let [height, within] = [0, 2e-5];
      if (row) {
        const beadsOn = turn * row.number;
        const along = (beadsOn - Math.round(beadsOn)) * (row.round / row.number);
        const across = between(p, row.middle);
        height = heightOf(row.s, along, across, end);
        if (Math.abs(Math.hypot(along, across) - row.s / 2) < 1e-4) within = 0.01;
        if (Math.hypot(along, across) >= row.s / 2 && -height > 0.9 * room) {
          height = -0.9 * room;
          limited += 1;
        }
        held += 1;
      }
      near(x, p.x + height * p.nx, within, `${name} the place at ${p.x}, ${p.y}, column ${u}:`);
      near(y, p.y + height * p.ny, within, `${name} the height at ${p.x}, ${p.y}, column ${u}:`);
    }
  });
  assert.ok(held > 0, name);
  return limited;
}

test('on every shape the heights of section 33 are taken along the direction square to the outline', () => {
  for (const subject of many()) for (const detail of DETAILS) checkHeights(subject, detail);
});

test('the places where it is most likely to go wrong are what their names say', () => {
  const spots = beadSpots(library);
  const spot = (name) => spots[name] ?? assert.fail(name);
  for (const [name, subject] of Object.entries(spots)) assert.ok(rowsOf(subject).length > 0, name);
  const slope = (subject, x) => (Math.atan(-(plainBand(subject, library).top(x + 1e-6) - plainBand(subject, library).top(x - 1e-6)) / 2e-6) * 180) / Math.PI;
  // How steep the outside is at the row: far from straight up.
  assert.ok(slope(spot('a row on the steepest D-shape'), 1.03) > 40);
  assert.ok(slope(spot('a row on the steepest High dome'), 1.38) > 50);
  assert.ok(slope(spot('a row on the steepest Ridge'), 1.13) > 50);
  // The softest edges: the row lies on the rounding itself, which begins 0.45 × 3 = 1.35 mm from the side.
  assert.ok(slope(spot('large beads on the softest edges'), 1.03) > 25);
  const groove = spot('a groove 0.3 mm from the channel of a row').middle;
  near(2 - 0.17 - 0.25 - 0.475 - (Math.abs(groove.at[0]) + groove.width / 2), 0.3, 0.003);
  // Nothing is left off or made smaller on the way.
  assert.deepEqual([spot('the largest finger').edges.size, spot('the largest finger').middle.size], [0.6, 0.4]);
  // Where a channel is deeper than the edge is round, points would pass each other, and the limit is at work. On the narrowest band the
  // edge is rounded over 0.16: a quarter along that curve its radius is 0.158, while a channel of 0.6 beads would be 0.235 deep there.
  assert.ok(checkHeights(spot('the largest beads on the narrowest band'), 'rest') > 0);
  // The softest edge is rounder than that, and the crispest one (0.02) so small that the channel has all but run out before it.
  assert.equal(checkHeights(spot('large beads on the softest edges'), 'rest'), 0);
  assert.equal(checkHeights(spot('large beads on the crispest edges'), 'rest'), 0);
});

// ── How much metal ──────────────────────────────────────────────────────────

test('on a flat band a row takes away what the figures of section 33 say, to about a percent', () => {
  for (const s of [0.4, 0.5, 0.6]) {
    const outer = 10.55; // the outside of 5.0 × 1.8 mm at 17.5
    // The channel across: 0.55 s deep down on either side, and 0.4 s in which it rises smoothly, on average half as deep. With
    // S = 3t² − 2t³ the mean of (1 − S) is 1/2 and that of (1 − S)² is 13/35.
    const area = 2 * (0.55 * s + 0.4 * s * (1 / 2)) * (s / 2);
    const squares = 2 * (0.55 * s + 0.4 * s * (13 / 35)) * (s / 2) ** 2;
    near(area, 0.75 * s ** 2, 1e-12);
    // Turned round (Pappus): what lies h deep lies h nearer to the axis.
    const channel = 2 * Math.PI * (outer * area - squares / 2);
    // "A half ball of size s has a volume of π s³ ÷ 12." Its centre of gravity lies 3/8 of its radius above its foot, so 0.3125 s deep.
    const number = Math.round((2 * Math.PI * outer) / s);
    const balls = number * ((Math.PI * s ** 3) / 12) * (1 - (0.3125 * s) / outer);
    const taken = channel - balls;

    const volume = (subject, numbers) => {
      const { positions, indices, around } = buildBand(subject, 'rest', numbers);
      // Flat steps round the ring hold this share of the round one.
      return measuresOf(positions, indices).volume / (Math.sin((2 * Math.PI) / around) / ((2 * Math.PI) / around));
    };
    const plain = volume(ring('flat', 5, 1.8), gridOnly);
    const found = plain - volume(ring('flat', 5, 1.8, { middle: beads(s) }), gridOnly);

    // The mesh has flat triangles between its points, and these lie inside the ball: most of all at its foot, where it stands upright.
    // What they hold of it follows from the points alone: `columns` to a bead and `rows` to half of one, each cell cut along the foot.
    // The beads lie `apart`, a hair more or less than s, because a whole number of them goes round.
    const [columns, rows] = { 0.4: [8, 4], 0.5: [10, 5], 0.6: [12, 5] }[s];
    const apart = (2 * Math.PI * outer) / number;
    let held = 0;
    for (let i = 0; i < columns / 2; i += 1) {
      for (let j = 0; j < rows; j += 1) {
        const [a, b, c, d] = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(([p, q]) => s / 2 + heightOf(s, (p * apart) / columns, (q * s) / 2 / rows));
        held += (4 * (apart / columns) * (s / 2 / rows) * ((a + b + c) + (b + c + d))) / 6; // a quarter of the ball
      }
    }
    const share = held / ((Math.PI * s ** 3) / 12);
    assert.ok(share > 0.96 && share < 0.99, `${s}: ${share} of a half ball`);
    near(found, taken + (1 - share) * balls, 0.002 * taken, `${s}:`);
    near(found / taken, 1, 0.022, `${s}:`);

    // On a finer grid the difference goes away.
    const fine = copyOf(gridOnly);
    fine.rules.relief.apart.beads.rest = 0.02;
    near((plain - volume(ring('flat', 5, 1.8, { middle: beads(s) }), fine)) / taken, 1, 0.006, `${s}, finer:`);
  }
});

// ── The light ───────────────────────────────────────────────────────────────

const angle = (a, b) => (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI;

test('the light of a bead is that of a ball, and beside the channel that of the band', () => {
  const subject = ring('flat', 5, 1.8, { middle: beads(0.5) });
  const mesh = read(subject, 'rest');
  let [onBall, atFoot, onFoot, onWall] = [0, 0, 0, 0];
  for (const { v, x } of outsideOf(subject, 'rest')) {
    if (Math.abs(x) > 2.3) continue;
    for (let u = 0; u < 60; u += 1) {
      const found = mesh.direction(u, v);
      const name = `at ${x}, column ${u}:`;
      near(Math.hypot(...found), 1, 1e-6, `the length ${name}`);
      // The surface of a bead: ρ = 10.3 + √(0.25² − r²) from the axis, with r from the turn × 10.55 and x. What is square to it follows
      // from how fast ρ rises both ways: (√(0.25² − r²), along × 10.55 ÷ ρ, x) outward, round the ring and across. The app takes the
      // ball as round, without the 10.55 ÷ ρ, which is at most 0.7° off.
      const along = (u / 10 - Math.round(u / 10)) * ((2 * Math.PI * 10.55) / 133);
      const r = Math.hypot(along, x);
      const turn = 2 * Math.PI * (0.25 + u / 1330);
      const outward = [Math.cos(turn), Math.sin(turn), 0];
      if (r < 0.219) {
        const high = Math.sqrt(0.25 ** 2 - r ** 2);
        const round = (along * 10.55) / (10.3 + high);
        const long = Math.hypot(high, round, x);
        const expected = [high * outward[0] - round * outward[1], high * outward[1] + round * outward[0], x].map((value) => value / long);
        assert.ok(angle(found, expected) < 0.7, `the ball ${name} ${angle(found, expected)}°`);
        onBall += 1;
      } else if (r > 0.281 && Math.abs(x) <= 0.25 + 1e-9) {
        assert.ok(angle(found, outward) < 0.02, `the floor ${name} ${angle(found, outward)}°`);
      } else if (r < 0.281) {
        // Within half a cell of the foot it lies between the two, and never below the floor: there a sharp line would show the grid.
        const up = found[0] * outward[0] + found[1] * outward[1];
        assert.ok(up > -1e-6 && up < 1 + 1e-6, `the foot ${name} ${up}`);
        atFoot += 1;
        if (Math.abs(r - 0.25) > 1e-3) continue;
        // On the foot itself the ball stands upright and the floor lies flat: the light is halfway. Where two beads touch it leans to neither.
        near(angle(found, outward), Math.abs(along) > 0.24 ? 0 : 45, 1.5, `on the foot ${name}`);
        onFoot += 1;
      } else if (Math.abs(x) >= 0.475 - 1e-9) {
        assert.ok(angle(found, outward) < 0.02, `beside the channel ${name}`);
      } else if (Math.abs(x) > 0.275 + 1e-9) {
        // The wall rises by 0.25 × (3t² − 2t³) over 0.2 mm, so its slope is 7.5 × t (1 − t): 62° halfway. It looks to the row. The app takes
        // the slope between the two points beside it, 0.1 mm apart, which is up to 3.4° less.
        const t = (Math.abs(x) - 0.275) / 0.2;
        const slope = Math.atan(7.5 * t * (1 - t));
        const expected = [Math.cos(slope) * outward[0], Math.cos(slope) * outward[1], -Math.sign(x) * Math.sin(slope)];
        assert.ok(angle(found, expected) < 3.5, `the wall ${name} ${angle(found, expected)}°`);
        onWall += 1;
      }
    }
  }
  // Eleven points to a bead lie on its foot: 0.25 across the band, 3 or 4 columns round the ring and 0.2 or 0.15 across, and where it touches the next.
  assert.ok(onBall > 200 && atFoot > 50 && onFoot === 6 * 11 && onWall === 6 * 60, `${onBall}, ${atFoot}, ${onFoot} and ${onWall} points`);
});

test('on a steep outside a bead stands square to it, and so does its light', () => {
  // Which way is out follows from the metal: from the points on both sides, round the ring and over the band. Further out than 0.6 of a bead its
  // surface bends too fast for that. The app takes the ball as standing on a flat outside, so its light lags by what the outside turns under it.
  const spots = beadSpots(library);
  for (const name of ['a row on the steepest D-shape', 'a row on the steepest court', 'a row on the steepest High dome', 'a row on a Ridge', 'a row on the steepest Ridge']) {
    const subject = spots[name];
    const { around, along, positions, normals } = buildBand(subject, 'rest', library);
    const [{ x, s }] = rowsOf(subject);
    const outside = outsideOf(subject, 'rest');
    const row = nearest(outside, x);
    assert.ok(row.ny < 0.91, `${name}: it leans ${angle([row.nx, row.ny, 0], [0, 1, 0])}°`);
    const columns = around / Math.round((2 * Math.PI * (subject.diameter / 2 + row.y)) / s);
    const step = (from, to) => [0, 1, 2].map((k) => positions[3 * to + k] - positions[3 * from + k]);
    let count = 0;
    for (let u = 0; u < columns; u += 1) {
      for (const point of outside) {
        if (Math.hypot((u / columns - Math.round(u / columns)) * s, between(point, row)) > 0.3 * s) continue;
        const p = u * along + point.v;
        const [round, over] = [step(((u + around - 1) % around) * along + point.v, p + along), step(p - 1, p + 1)];
        const out = [over[1] * round[2] - over[2] * round[1], over[2] * round[0] - over[0] * round[2], over[0] * round[1] - over[1] * round[0]];
        const off = angle(normals.subarray(3 * p, 3 * p + 3), out.map((value) => value / Math.hypot(...out)));
        const turned = angle([point.nx, point.ny, 0], [row.nx, row.ny, 0]);
        assert.ok(off < turned + 2.5, `${name}, column ${u} at ${point.x}: ${off}°, while the outside turns ${turned}°`);
        count += 1;
      }
    }
    assert.ok(count > 20, `${name}: ${count} points`);
  }
});

test('the light of a bead is the same on both sides, and between two beads it leans to neither', () => {
  for (const detail of DETAILS) {
    const subject = ring('flat', 5, 1.8, { middle: beads(0.5) });
    const mesh = read(subject, detail);
    const columns = mesh.around / 133;
    const outside = outsideOf(subject, detail).filter(({ x }) => Math.abs(x) < 0.45);
    const lean = (u, v) => {
      const turn = 2 * Math.PI * (0.25 + u / mesh.around);
      const [x, y, z] = mesh.direction(u, v);
      return [x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn), z];
    };
    for (const { v, x } of outside) {
      const { v: other } = nearest(outside, -x);
      for (let u = 0; u <= columns; u += 1) {
        const [out, round, across] = lean(u, v);
        const mirrored = lean(columns - u, other);
        near(mirrored[0], out, 1e-5, `${detail}, column ${u} at ${x}:`);
        near(mirrored[1], -round, 1e-5, `${detail}, column ${u} at ${x}, round the ring:`);
        near(mirrored[2], -across, 1e-5, `${detail}, column ${u} at ${x}, across:`);
        if (u === columns / 2) near(round, 0, 1e-6, `${detail}, between two beads at ${x}:`);
      }
    }
  }
});

test('along the foot of a bead the cells of the grid are cut the way the foot runs', () => {
  const subject = ring('flat', 5, 1.8, { middle: beads(0.5) });
  for (const [detail, columns] of [['rest', 10], ['drag', 6]]) {
    const { along, indices, around } = buildBand(subject, detail, gridOnly);
    const outside = outsideOf(subject, detail);
    let count = 0;
    for (let u = 0; u < 3 * columns; u += 1) {
      for (const [k, { v, x }] of outside.slice(0, -1).entries()) {
        // The middle of the cell, seen from the middle of its bead.
        const turned = (u + 0.5) / columns;
        const [round, across] = [(turned - Math.round(turned)) * 0.4984, (x + outside[k + 1].x) / 2];
        const r = Math.hypot(round, across);
        const cell = 0.4984 / columns;
        if (r < 0.25 - cell || r > 0.25 + cell / 2 || Math.min(Math.abs(round), Math.abs(across)) < 0.3 * r) continue;
        // One column on and one point on along the outline, where x falls: that way the foot runs where both are on the same side of zero.
        const isOther = round * across < 0;
        const at = 6 * (u * along + v);
        const [first, next] = [u * along + v, ((u + 1) % around) * along + v];
        const expected = isOther ? [first, first + 1, next, next, first + 1, next + 1] : [first, next + 1, next, first, first + 1, next + 1];
        assert.deepEqual([...indices.subarray(at, at + 6)], expected, `${detail}: ${round}, ${across}`);
        count += 1;
      }
    }
    assert.ok(count >= 12, `${detail}: ${count} cells`);
  }
});

// ── The numbers are the library's ───────────────────────────────────────────

test('how far apart the points lie, where a row lies and how wide its channel is are numbers of the library', () => {
  const tuned = copyOf(library);
  tuned.rules.relief.apart.beads.rest = 0.03;
  const subject = ring('flat', 5, 1.8, { edges: beads(0.5) });
  // 0.4984 ÷ 0.03 = 16.6: eighteen to a bead.
  assert.equal(buildBand(subject, 'rest', tuned).around, 133 * 18);
  const other = copyOf(library);
  Object.assign(other.details.edges.find(({ id }) => id === 'beads'), { inset: 0.3, channel: { floor: 0.6, rim: 0.8 } });
  const mesh = read(subject, 'rest', other);
  const at = (x) => {
    const heights = Array.from({ length: mesh.along }, (_, v) => mesh.at(0, v)).filter((point) => Math.abs(point.x - x) < 1e-6 && point.y > 1);
    return heights.length ? heights[0].y - 1.8 : assert.fail(`no point at ${x}`);
  };
  for (const [x, height] of [[1.95, 0], [1.65, -0.25], [1.55, 0]]) near(at(x), height, 1e-5, `at ${x}:`);
});

// ── Cut open ────────────────────────────────────────────────────────────────

test('cut open, every column and every triangle is that of the whole ring, and the cut at the top goes through the middle of a bead', () => {
  // With an odd number of beads the cut at the bottom goes through a gap, with an even number through a bead.
  for (const [diameter, number, isGap] of [[17.5, 133, true], [17.4, 132, false]]) {
    const subject = ring('flat', 5, 1.8, { edges: beads(0.5), diameter });
    assert.equal(Math.round((2 * Math.PI * (diameter / 2 + 1.8)) / 0.5), number);
    for (const detail of DETAILS) {
      const [whole, cut] = [buildBand(subject, detail, gridOnly), buildCutBand(subject, detail, gridOnly, HALF)];
      assert.equal(cut.rows, whole.around / 2 + 1);
      // The whole ring starts at the top, the half that is kept at the bottom: half a round further.
      const { around, along } = whole;
      for (const key of ['positions', 'normals']) {
        const expected = new Float32Array(3 * cut.rows * along);
        for (let row = 0; row < cut.rows; row += 1) {
          const from = 3 * along * ((around / 2 + row) % around);
          expected.set(whole[key].subarray(from, from + 3 * along), 3 * along * row);
        }
        assert.ok(Buffer.compare(Buffer.from(cut[key].buffer), Buffer.from(expected.buffer)) === 0, `${detail}: ${key}`);
      }
      // Its points have the numbers of the whole ring, half a round on, and the first column comes after the last.
      const half = (around / 2) * along;
      assert.equal(cut.capStart, 6 * half);
      const expected = whole.indices.subarray(6 * half).map((index) => (index + half) % (2 * half));
      assert.ok(Buffer.compare(Buffer.from(cut.indices.buffer, 0, 4 * cut.capStart), Buffer.from(expected.buffer)) === 0, `${detail}: indices`);
      const { v } = nearest(outsideOf(subject, detail), 2.08);
      const height = (row) => Math.hypot(...cut.positions.subarray(3 * (row * cut.along + v), 3 * (row * cut.along + v) + 2)) - diameter / 2 - 1.8;
      near(height(0), isGap ? -0.23 : 0, 0.005, 'the cut at the bottom:');
      near(height(cut.rows - 1), 0, 1e-6, 'the cut at the top:');
    }
  }
});

test('a cut that does not fall on a column of the beads is refused', () => {
  const subject = ring('flat', 5, 1.8, { edges: beads(0.5) });
  assert.throws(() => buildCutBand(subject, 'rest', library, { from: 0.25, to: 0.7501 }), RangeError);
  assert.throws(() => buildCutBand(subject, 'rest', library, { from: 0.2501, to: 0.75 }), RangeError);
  assert.throws(() => buildBand(subject, 'fine', library), RangeError);
});

test('a ring without beads has the columns it had', () => {
  for (const pair of [{}, { edges: bevel() }, { edges: step() }, { edges: raised(0.5) }]) {
    for (const type of shapesOf(library)) {
      assert.deepEqual(DETAILS.map((detail) => buildBand(ring(type, 6.5, 2.5, pair), detail, library).around), [360, 192]);
    }
  }
});
