// Hammered and sparkle on a ring (design document, section 33, "Where a pattern stops" and "The grid";
// section 27 for what carries them; section 34 for the light). The heights themselves are held against
// the table in test/pattern.test.js; here they are laid on the band, by hand: where a point of the mesh
// has to be, and which way it has to look. The solid is in test/pattern-solid.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, copyOf, loadLibrary } from './helpers/library.js';
import { beads, bevel, groove, grooves, named, raised, ringWith, step } from './helpers/lines.js';
import { lowerAt, plainBand } from './helpers/plain.js';
import { checkDiagonals, readMesh } from './helpers/solid.js';
import { buildBand, buildCutBand, buildPicture } from '../core/band.js';
import { patternOf } from '../core/pattern.js';
import { linedOutline } from '../core/profile.js';

const library = loadLibrary();
// At rest the points of a pattern go on to the borders of its dents and facets, and others are added there: test/borders.test.js.
// Here they stand where the grid has them, so that each can be held against its own place.
const still = copyOf(library);
delete still.rules.relief.borders;
const DETAILS = ['rest', 'drag'];
// "At most 0.06 mm apart for beads and sparkle and 0.10 mm for hammering, at rest and in the file; twice that while dragging."
const APART = { sparkle: { rest: 0.06, drag: 0.12 }, hammered: { rest: 0.1, drag: 0.2 } };
const SPARKLE = { type: 'sparkle', where: 'between' };
const HAMMERED = { type: 'hammered', size: 1.25, where: 'between' };
const BOTH = [SPARKLE, HAMMERED];
const all = (surface) => ({ ...surface, where: 'all' });
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);
/** From 0 to 1, level at both ends: how a pattern comes up from nothing. */
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

const roundOf = ({ diameter, thickness }) => 2 * Math.PI * (diameter / 2 + thickness);
const read = (subject, detail, numbers = still) => readMesh(buildBand(subject, detail, numbers), subject);
/** The pattern of a ring as a sheet round it, tested in test/pattern.test.js. A height at `turn`, a share of the circle from the top, and `y` mm from the middle. */
function sheetOf(subject, numbers = library) {
  const round = roundOf(subject);
  const pattern = patternOf(subject.surface, round, 7, numbers);
  return { round, number: pattern.number, at: (turn, y) => structuredClone(pattern.at(turn * round, y)), height: (turn, y) => pattern.at(turn * round, y).height };
}

/** The outside of a ring before the pattern is cut into it: the points of its outline between the two inside corners, from the right. */
function outsideOf(subject, detail, numbers = library) {
  const { count, points, normals } = linedOutline(subject, detail, numbers);
  const { corner, face } = library.rules.outline[detail];
  return Array.from({ length: count - face - 2 * corner }, (_, k) => k + corner)
    .map((v) => ({ v, x: points[2 * v], y: points[2 * v + 1], nx: normals[2 * v], ny: normals[2 * v + 1] }));
}
const between = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

// ── The grid ────────────────────────────────────────────────────────────────

test('the columns lie at most 0.06 mm apart under sparkle and 0.10 under hammering, twice that while dragging, and no closer than that asks', () => {
  for (const surface of [...BOTH, { ...HAMMERED, size: 1 }]) {
    for (const [diameter, thickness] of [[14, 1.5], [17.5, 1.8], [20.3, 2.1], [24, 3]]) {
      const subject = ring('court', 5, thickness, { surface, diameter });
      const round = roundOf(subject);
      for (const detail of DETAILS) {
        const { around, start, positions } = buildBand(subject, detail, library);
        const most = APART[surface.type][detail];
        // Four quarters alike, so that the ring can be cut open at the top and at the bottom.
        assert.equal(around, 4 * Math.ceil(round / most / 4), `${named(subject)}, ${detail}`);
        assert.ok(round / around <= most && around >= { rest: 360, drag: 192 }[detail]);
        // The first column stands on the side, as on a plain band.
        assert.equal(start, undefined);
        near(positions[1], 0, 0);
      }
    }
  }
  // 66.288 ÷ 0.06 = 1104.8 and ÷ 0.1 = 662.9
  assert.deepEqual([SPARKLE, HAMMERED].map((surface) => buildBand(ring('flat', 5, 1.8, { surface }), 'rest', library).around), [1108, 664]);
  // Nor are there ever fewer than on a plain band. With the numbers of today none comes near that: 1.5 mm thick on 14.0 has 268, a plain band 192.
  const numbers = copyOf(library);
  numbers.rules.mesh.drag = 999;
  assert.equal(buildBand(ring('flat', 5, 1.5, { surface: HAMMERED, diameter: 14 }), 'drag', library).around, 268);
  assert.equal(buildBand(ring('flat', 5, 1.5, { surface: HAMMERED, diameter: 14 }), 'drag', numbers).around, 1000);
  assert.equal(buildBand(ring('flat', 5, 1.8, { surface: HAMMERED, edges: beads(0.5) }), 'drag', numbers).around, 133 * 8); // 133 beads: 999 ÷ 133 = 7.5
});

test('with beads the columns follow the beads, and lie close enough for both', () => {
  for (const surface of BOTH) {
    for (const pair of [{ edges: beads(0.5) }, { middle: beads(0.6) }]) {
      for (const detail of DETAILS) {
        const polished = buildBand(ring('court', 6, 1.9, pair), detail, library);
        const shaped = buildBand(ring('court', 6, 1.9, { ...pair, surface }), detail, library);
        assert.deepEqual([shaped.around, shaped.start], [polished.around, polished.start]);
      }
    }
  }
  // Where the pattern asks for closer columns than the beads do, it gets them.
  const numbers = copyOf(library);
  numbers.rules.relief.apart.sparkle.rest = 0.04;
  const { around } = buildBand(ring('flat', 5, 1.8, { edges: beads(0.5), surface: SPARKLE }), 'rest', numbers);
  assert.equal(around, 133 * 14); // 133 beads; 66.288 ÷ 133 ÷ 0.04 = 12.5, and an even number to a bead
});

const RINGS = [
  ['flat', 5, 1.8], ['court', 4, 1.7], ['d-shape', 5, 1.8], ['half-round', 3, 2], ['flat-court', 6, 2], ['knife-edge', 4, 2],
  ['flat', 1.5, 1.5], ['half-round', 1.5, 1.5], ['court', 10, 3],
];
const DETAILED = [
  {}, { edges: bevel() }, { edges: step(1.1) }, { edges: beads(0.6) }, { middle: groove(0.5, 0.33) }, { middle: grooves(0.8) }, { middle: beads(0.5) },
  { edges: bevel(0.5), middle: groove(1.2, 0.6) }, { edges: raised(0.5), middle: groove(0.5, 0.4) },
];
/** Every pattern beside every kind of line on a few bands, with the parts that carry it: on a band that is half a millimetre thicker where 0.8 mm would not stay under it between raised edges (D218). */
const many = () => RINGS.flatMap(([type, width, thickness]) => DETAILED.flatMap((pair) => BOTH.flatMap((surface) => [surface, all(surface)].map((one) => {
  const made = (thick) => ring(type, width, thick, { ...pair, surface: one, diameter: 14 + (width * 7) % 10 });
  const subject = made(thickness);
  return subject.edges.level === 'raised' && subject.surface.type === 'polished' ? made(thickness + 0.5) : subject;
}))))
  .filter((subject) => subject.surface.type !== 'polished');

test('under a pattern the rows lie as close as the columns; elsewhere the band keeps its points', () => {
  for (const subject of many()) {
    for (const detail of DETAILS) {
      const name = `${named(subject)}, ${detail}:`;
      const outside = outsideOf(subject, detail);
      const most = APART[subject.surface.type][detail];
      let covered = 0;
      outside.slice(1).forEach((q, k) => {
        const p = outside[k];
        const long = between(p, q);
        assert.ok(long > 1e-5, `${name} two points ${long} mm apart at ${p.x}`);
        const x = (p.x + q.x) / 2;
        if (!subject.strips.some((strip) => !strip.bright && x > strip.from + 1e-6 && x < strip.to - 1e-6)) return;
        covered += 1;
        assert.ok(long <= most + 1e-9, `${name} ${long} mm without a point at ${x}`);
      });
      assert.ok(covered > 0, name);
      // "Rows lie exactly on the border between a bright part and a surface": where the rounding of the line, or the channel, ends.
      for (const { from, to, bright } of subject.strips) {
        if (bright) continue;
        for (const border of [from, to]) assert.ok(outside.some(({ x }) => Math.abs(x - border) < 0.081), `${name} the border at ${border}`);
      }
      const polished = outsideOf({ ...subject, surface: { type: 'polished' }, strips: [{ from: -subject.width / 2, to: subject.width / 2, bright: true }] }, detail);
      const isBright = ({ x }) => !subject.strips.some((strip) => !strip.bright && x > strip.from - 0.081 && x < strip.to + 0.081);
      const flat = (list) => list.filter(isBright).map(({ x, y, nx, ny }) => [x, y, nx, ny]);
      assert.deepEqual(flat(outside), flat(polished), `${name} the bright parts`);
    }
  }
});

test('the rows stand at whole steps from the middle, measured along the outline, so that they stay put while a width or a line is dragged', () => {
  const radius = (subject) => (subject.profile.type === 'flat' ? null : (4 + 0.612 ** 2) / (2 * 0.612)); // the arc of the court of 4.0 × 1.7 mm
  const rowsOf = (subject, detail) => {
    const arc = radius(subject);
    return outsideOf(subject, detail).filter(({ x, y }) => y > 1 && Math.abs(x) < 1.499).map(({ x }) => (arc ? arc * Math.asin(x / arc) : x));
  };
  for (const surface of BOTH) {
    for (const detail of DETAILS) {
      const most = APART[surface.type][detail];
      for (const subject of [ring('flat', 5, 1.8, { surface }), ring('flat', 5.3, 1.8, { surface }), ring('court', 4, 1.7, { surface }), ring('flat', 5, 1.8, { edges: bevel(0.55), surface })]) {
        const rows = rowsOf(subject, detail);
        assert.equal(rows.length, 2 * Math.floor((radius(subject) ? 1.541 : 1.499) / most) + 1, `${named(subject)}, ${detail}`); // 1.499 on the court is 1.541 along its arc
        for (const row of rows) near(row / most, Math.round(row / most), 1e-6, `${named(subject)}, ${detail}:`);
      }
      // Beside a groove that moves, only the rows at its own ends come and go.
      const places = [0.4, 0.41, 0.42].map((place) => rowsOf(ring('flat', 5, 1.8, { middle: groove(0.5, place), surface: all(surface) }), detail).filter((x) => x > 0.1));
      assert.deepEqual(places[1], places[0]);
      assert.deepEqual(places[2], places[0]);
    }
  }
});

test('a rounded edge keeps its points under a pattern: at least 8, and 4 while dragging', () => {
  for (const surface of BOTH) {
    for (const edge of [0, 0.2, 1]) {
      const reach = 0.02 + edge * (0.45 * 1.8 - 0.02);
      for (const [detail, points] of [['rest', 8], ['drag', 4]]) {
        const curve = outsideOf(ring('flat', 5, 1.8, { surface, tuning: { edge } }), detail).filter(({ x, y }) => x >= 2.5 - reach - 1e-9 && y >= 1.8 - reach - 1e-9);
        // The curve of section 16 is at most twice its reach long.
        assert.ok(curve.length >= points && curve.length <= Math.max(points, (2 * reach) / APART[surface.type][detail] + 2), `rounded ${reach}, ${detail}: ${curve.length} points`);
      }
    }
  }
});

test('under dents and facets a cell is cut along its shorter diagonal, so that their borders are clean; every other cell as section 16 says', () => {
  const COLUMNS = 160; // from the side of the ring on: at least 9 mm of its outside
  // Where a point of the outside is moved, by its place on the band as it was. Without a line that is down to the sides, along the rounded edges.
  const within = (half) => (x) => Math.abs(x) < half - 1e-9;
  const places = [
    [['flat', 5, 1.8], {}, within(2.5)],
    [['half-round', 3, 2], {}, within(1.5)],
    [['knife-edge', 5, 2.4], {}, within(2.5)],
    // Beside a line it begins where the rounding of that line ends, 0.08 mm from it.
    [['flat', 5, 1.8], { edges: bevel(0.8) }, within(1.62)],
    [['flat', 5, 1.8], { edges: raised(0.8) }, within(1.62)],
    // A groove at a third lies at (0.33 - 0.5) x 5 = -0.85 and ends at -0.60. The narrower side beside it stays bright.
    [['flat', 5, 1.8], { middle: groove(0.5, 0.33) }, (x) => x > -0.52 + 1e-9 && x < 2.5 - 1e-9],
    // A row of beads lies at 2.5 - 0.17 - 0.25 = 2.08 and its channel reaches 0.475. A ball reaches 0.25, and its light half a cell of 0.06 or 0.12 mm further.
    [['flat', 5, 1.8], { edges: beads(0.5) }, (x, y, detail) => Math.abs(x) < 1.605 - 1e-9 || Math.hypot(Math.abs(x) - 2.08, y - 1.8) < 0.25 + { rest: 0.03, drag: 0.06 }[detail]],
  ];
  for (const surface of BOTH) {
    for (const [band, pair, isMoved] of places) {
      const subject = ring(...band, { ...pair, surface });
      for (const detail of DETAILS) {
        const name = `${named(subject)}, ${detail}:`;
        const mesh = buildBand(subject, detail, still);
        const { around, along, start = 0, indices } = mesh;
        assert.equal(indices.length / 3, 2 * around * along, `${name} two triangles per point`);
        const moved = new Set(outsideOf(subject, detail).filter(({ x, y }) => isMoved(x, y, detail)).map(({ v }) => v));
        const { under, other } = checkDiagonals(mesh, (v) => moved.has(v) || moved.has((v + 1) % along), name, COLUMNS);
        assert.ok(under > 15 * COLUMNS && other > under / 10, `${name} ${other} of ${under} cells cut the other way`);

        // Cut open, a ring has the cells it has whole.
        const cut = buildCutBand(subject, detail, still, HALF);
        for (let row = 0; row < cut.rows - 1; row += 1) {
          const u = (HALF.from * around - start + row) % around;
          for (let v = 0; v < along; v += 1) {
            // The second corner of a cell lies in its own column where it is cut the other way, and otherwise in the next one.
            const [open, whole] = [cut.indices[6 * (row * along + v) + 1] - row * along, indices[6 * (u * along + v) + 1] - u * along].map((corner) => corner >= 0 && corner < along);
            assert.equal(open, whole, `${name} column ${u}, point ${v}, cut open`);
          }
        }
      }
    }
  }
  // A ring without beads, dents or facets keeps the cut of section 16 all over, with lines and with a fine surface too.
  for (const [pair, surface] of [[{}, { type: 'polished' }], [{ edges: step(), middle: groove() }, { type: 'polished' }], [{ edges: bevel() }, { type: 'matte', where: 'between' }]]) {
    for (const detail of DETAILS) assert.equal(checkDiagonals(buildBand(ring('court', 5, 1.8, { ...pair, surface }), detail, library), () => false, JSON.stringify(pair)).other, 0);
  }
});

// ── The heights on the band ─────────────────────────────────────────────────

test('on a flat band every point lies as deep as the table says, from the top of the ring and from the middle of the band', () => {
  for (const surface of [...BOTH, { ...HAMMERED, size: 1.6 }]) {
    for (const [diameter, thickness] of [[17.5, 1.8], [14, 1.5]]) {
      const subject = ring('flat', 5, thickness, { surface, diameter });
      const sheet = sheetOf(subject);
      // The edge is rounded over 0.02 + 0.2 × (0.45 × T − 0.02).
      const face = 2.5 - (0.02 + 0.2 * (0.45 * thickness - 0.02));
      for (const detail of DETAILS) {
        const mesh = read(subject, detail);
        let [held, deep] = [0, 0];
        for (const { v, x } of outsideOf(subject, detail)) {
          if (Math.abs(x) > face - 1e-9) continue;
          for (let u = 0; u < mesh.around; u += 1) {
            const point = mesh.at(u, v);
            near(point.x, x, 1e-6);
            const height = sheet.height(point.turn, x);
            near(point.y - thickness, height, 1e-5, `${named(subject)}, ${detail}: ${point.turn} from the top, ${x} from the middle:`);
            held += 1;
            deep = Math.min(deep, height);
          }
        }
        assert.ok(held > 5000 && deep < (surface.type === 'sparkle' ? -0.2 : -0.119), `${held} points, down to ${deep}`);
      }
    }
  }
});

test('on a dome the heights are taken square to the outline, and the rows are measured along it', () => {
  // The outside of a court of 4.0 × 1.7 mm is an arc 0.612 high: its radius is (2² + 0.612²) ÷ 1.224. A High dome of 3.0 × 2.0 is 1.5 high at most: a half circle of 1.5.
  for (const [band, radius] of [[['court', 4, 1.7], (4 + 0.612 ** 2) / 1.224], [['half-round', 3, 2], 1.5]]) {
    for (const surface of BOTH) {
      const subject = ring(...band, { surface });
      const sheet = sheetOf(subject);
      const { half, outer } = plainBand(subject, library);
      for (const detail of DETAILS) {
        const mesh = read(subject, detail);
        let held = 0;
        for (const { v, x } of outsideOf(subject, detail)) {
          const angle = Math.asin(x / radius);
          // Before the rounded edge begins, `outer` along the arc from the corner.
          if (Math.abs(angle) * radius > Math.asin(half / radius) * radius - outer + 1e-9) continue;
          for (let u = 0; u < mesh.around; u += 1) {
            const point = mesh.at(u, v);
            const out = radius + sheet.height(point.turn, angle * radius);
            near(point.x, out * Math.sin(angle), 1e-5, `${named(subject)}, ${detail}, at ${x}:`);
            near(point.y, subject.thickness - radius + out * Math.cos(angle), 1e-5, `${named(subject)}, ${detail}, at ${x}:`);
            held += 1;
          }
        }
        assert.ok(held > 5000, `${held}`);
      }
    }
  }
});

test('between raised edges a pattern lies on the lower outside, square to it and as deep as on the band itself', () => {
  // The same arcs 0.35 mm lower, between walls at 1.5 and 1.0 from the middle. Along the arc a wall ends the outside, its corner takes 0.08 mm and the pattern runs out over
  // the next 0.15. As many dents or facets go round as on the plain band: they are counted on the outside of the ring (section 33, the reading of M2).
  for (const [band, radius, wall] of [[['court', 4, 2.2], (4 + 0.792 ** 2) / 1.584, 1.5], [['half-round', 3, 3], 1.5, 1]]) {
    for (const surface of BOTH) {
      const subject = ring(...band, { edges: raised(0.5), surface });
      assert.deepEqual([subject.edges.depth, subject.surface.type], [0.35, surface.type]);
      const sheet = sheetOf(subject);
      const [middle, whole] = [subject.thickness - 0.35 - radius, radius * Math.asin(wall / radius) - 0.23];
      for (const detail of DETAILS) {
        const mesh = read(subject, detail);
        let [held, deep] = [0, 0];
        for (const { v, x, y } of outsideOf(subject, detail)) {
          const angle = Math.asin(x / radius);
          if (Math.abs(x) > wall - 1e-9) {
            // The wall and the edge beyond it are bright: all round they stay where they are.
            for (let u = 0; u < mesh.around; u += 31) near(Math.hypot(mesh.at(u, v).x - x, mesh.at(u, v).y - y), 0, 1e-6, `${named(subject)}, ${detail}, the edge at ${x}:`);
            continue;
          }
          if (Math.abs(angle) * radius > whole) continue;
          for (let u = 0; u < mesh.around; u += 1) {
            const point = mesh.at(u, v);
            const height = sheet.height(point.turn, angle * radius);
            near(point.x, (radius + height) * Math.sin(angle), 1e-5, `${named(subject)}, ${detail}, at ${x}:`);
            near(point.y, middle + (radius + height) * Math.cos(angle), 1e-5, `${named(subject)}, ${detail}, at ${x}:`);
            held += 1;
            deep = Math.min(deep, height);
          }
        }
        assert.ok(held > 2000 && deep < (surface.type === 'sparkle' ? -0.2 : -0.11), `${held}, down to ${deep}`);
      }
    }
  }
});

test('at the sides a pattern runs out along the rounded edge, and the sides stay as they are', () => {
  for (const surface of BOTH) {
    for (const edge of [0.2, 0.6, 1]) {
      const subject = ring('flat', 5, 1.8, { surface, tuning: { edge } });
      const sheet = sheetOf(subject);
      const reach = 0.02 + edge * (0.45 * 1.8 - 0.02);
      const mesh = read(subject, 'rest');
      const outside = outsideOf(subject, 'rest');
      const curve = outside.filter(({ x, y }) => x >= 2.5 - reach - 1e-9 && y >= 1.8 - reach - 1e-9); // from the side to the outside
      let deepest = 0;
      curve.forEach(({ v, x, y, nx, ny }, k) => {
        const share = k / (curve.length - 1); // equal steps of the curve of section 16, which is 2 × its reach long at most
        const across = 2.5 - reach + (1 - share) * 2 * reach;
        for (let u = 0; u < mesh.around; u += 1) {
          const point = mesh.at(u, v);
          let height = smooth(share) * sheet.height(point.turn, across);
          // Where the edge is rounder than the pattern is deep, no point stops short (test/pattern-solid.test.js has the others).
          if (edge === 0.2) height = Math.max(height, -0.9 * roomOf(outside, v));
          near(point.x, x + height * nx, 1e-5, `${surface.type}, ${edge}, ${share} along the curve:`);
          near(point.y, y + height * ny, 1e-5, `${surface.type}, ${edge}, ${share} along the curve:`);
          if (k < curve.length - 1) deepest = Math.min(deepest, height);
        }
      });
      assert.ok(deepest < -0.05, `${deepest}`);
      // The side has its 9 points in every column, up to where the rounding begins.
      for (let u = 0; u < mesh.around; u += 101) {
        const side = Array.from({ length: mesh.along }, (_, v) => mesh.at(u, v)).filter(({ x }) => Math.abs(x - 2.5) < 1e-6);
        assert.equal(side.length, 9);
        near(side.at(-1).y, 1.8 - reach, 1e-5);
      }
    }
  }
});

/** How deep a point can go before the way of a neighbour, which looks another way, crosses its own. */
function roomOf(outside, v) {
  const k = outside.findIndex((p) => p.v === v);
  return Math.min(...[outside[k - 1], outside[k + 1]].filter(Boolean).map((q) => between(outside[k], q) / (Math.hypot(outside[k].nx - q.nx, outside[k].ny - q.ny) || 1e-12)));
}

test('beside a bright part a pattern runs out to nothing over 0.15 mm, from where the rounding of the line ends', () => {
  // On a flat band of 5.0 mm. The rounding of a corner reaches 0.08 mm, so beside a bevel or a step of 0.8 the pattern begins at 1.7 − 0.08 = 1.62
  // and is whole from 1.47 on. A groove of 0.5 in the middle has it from 0.25 + 0.08 = 0.33, whole at 0.48; the channel of beads of 0.5 along the
  // edges ends 0.17 + 0.25 + 0.475 = 0.895 from the side, so at 1.605, whole at 1.455, and that of a bead line at 0.475, whole at 0.625.
  for (const surface of BOTH) {
    let half = 0;
    for (const [pair, ends] of [
      [{ edges: bevel(0.8) }, [-1.62, 1.62]],
      [{ edges: step(0.8) }, [-1.62, 1.62]],
      [{ edges: beads(0.5) }, [-1.605, 1.605]],
      [{ edges: step(0.8), middle: groove(0.5) }, [0.33, 1.62]],
      [{ edges: bevel(0.8), middle: beads(0.5) }, [0.475, 1.62]],
      // Between raised edges of 0.8 it lies 0.35 lower, and the corner at the foot of the wall reaches as far.
      [{ edges: raised(0.8) }, [-1.62, 1.62]],
      [{ edges: raised(0.8), middle: groove(0.5) }, [0.33, 1.62]],
      [{ edges: raised(0.8), middle: beads(0.5) }, [0.475, 1.62]],
    ]) {
      const subject = ring('flat', 5, 1.8, { ...pair, surface });
      const outside = 1.8 - lowerAt(subject)(0);
      const sheet = sheetOf(subject);
      for (const detail of DETAILS) {
        const mesh = read(subject, detail);
        const name = `${named(subject)}, ${detail}:`;
        let full = 0;
        for (const { v, x } of outsideOf(subject, detail)) {
          if (x < ends[0] - 1e-9 || x > ends[1] + 1e-9) continue;
          const share = smooth(Math.min(x - ends[0], ends[1] - x) / 0.15);
          if (share > 0.2 && share < 0.8) half += 1;
          if (share === 1) full += 1;
          for (let u = 0; u < mesh.around; u += 3) {
            const point = mesh.at(u, v);
            near(point.y - outside, share * sheet.height(point.turn, x), 1e-5, `${name} at ${x}, where ${share} of it is left:`);
          }
        }
        assert.ok(full > 3, `${name} ${full} rows past it`);
      }
    }
    assert.ok(half > 3, `${half} rows on the way`);
  }
});

test('"between" stops at the lines, "one side of the line" too, and "all of the outside" also covers the strips; bevels, steps and grooves stay as they are', () => {
  // The parts of a flat band of 6 × 2 mm that are at least 0.05 mm deep somewhere, from left to right, without the gaps of more than a fifth of a millimetre.
  const covered = (subject) => {
    const mesh = read(subject, 'rest');
    const outside = [2, 2 - lowerAt(subject)(0)]; // on the edges, and between them
    const places = outsideOf(subject, 'rest').filter(({ v, y }) => outside.includes(y) && Array.from({ length: mesh.around }, (_, u) => mesh.at(u, v).y).some((at) => at < y - 0.05)).map(({ x }) => x);
    const parts = [];
    for (const x of places.reverse()) if (parts.length && x - parts.at(-1)[1] < 0.2) parts.at(-1)[1] = x; else parts.push([x, x]);
    return parts;
  };
  /** The pattern lies between these borders and nowhere else: from where the rounding of a line ends, 0.08 mm on, and at the latest 0.25 mm on. */
  const lies = (surface, where, pair, ...borders) => {
    const subject = ring('flat', 6, 2, { ...pair, surface: { ...surface, where } });
    const parts = covered(subject);
    assert.equal(parts.length, borders.length, `${named(subject)}: ${JSON.stringify(parts)}`);
    parts.forEach((part, k) => part.forEach((x, end) => {
      const inside = (end ? -1 : 1) * (x - borders[k][end]);
      assert.ok(inside >= 0.08 && inside <= 0.25, `${named(subject)}, ${where}: ${JSON.stringify(parts)}, not ${JSON.stringify(borders)}`);
    }));
  };
  for (const surface of BOTH) {
    // Bevels and steps of 0.8 end at 2.2; the free outside is 4.4 wide, so two grooves of 0.5 lie 0.28 × 4.4 = 1.232 from its middle. Raised edges stay bright too, on
    // "all of the outside" as well: "the switch works as for a lowered step".
    for (const edges of [bevel(), step(), raised()]) {
      lies(surface, 'between', { edges }, [-2.2, 2.2]);
      lies(surface, 'all', { edges }, [-2.2, 2.2]);
      lies(surface, 'between', { edges, middle: grooves() }, [-0.982, 0.982]);
      lies(surface, 'all', { edges, middle: grooves() }, [-2.2, -1.482], [-0.982, 0.982], [1.482, 2.2]);
    }
    // A groove at a third of the 6 mm lies at −1.02: the narrower side beside it stays bright. The edge of the band is rounded over 0.196.
    lies(surface, 'between', { middle: groove(0.5, 0.33) }, [-0.77, 3]);
    lies(surface, 'all', { middle: groove(0.5, 0.33) }, [-3, -1.27], [-0.77, 3]);
    // One in the middle has it on both sides.
    lies(surface, 'between', { middle: groove(0.5) }, [-3, -0.25], [0.25, 3]);
  }
  // The lines themselves are those of a polished ring, point for point.
  for (const pair of [{ edges: bevel() }, { edges: step(1.1), middle: grooves() }, { edges: raised(1.1), middle: grooves() }, { middle: groove(1.2, 0.33) }]) {
    for (const surface of BOTH) {
      const subject = ring('flat', 6, 2, { ...pair, surface: all(surface) });
      const plain = read(ring('flat', 6, 2, pair), 'rest');
      const rows = new Map(outsideOf(ring('flat', 6, 2, pair), 'rest').map(({ v, x, y, nx }) => [`${x} ${y} ${nx}`, v]));
      const mesh = read(subject, 'rest');
      let held = 0;
      for (const { v, x, y, nx } of outsideOf(subject, 'rest')) {
        // Where there is no line at the side the pattern runs out along the rounded edge.
        const isStrip = y > 2 - lowerAt(subject)(x) - 1e-9 && (Math.abs(x) < 1.9 || !lowerAt(subject)(0)); // it can carry the pattern; a raised edge does not
        if (isStrip || (!pair.edges && Math.abs(x) > 2.8 && Math.abs(x) < 3) || !rows.has(`${x} ${y} ${nx}`)) continue;
        for (let u = 0; u < mesh.around; u += 37) {
          near(mesh.at(u, v).x, plain.at(0, rows.get(`${x} ${y} ${nx}`)).x, 1e-6);
          near(mesh.at(u, v).y, plain.at(0, rows.get(`${x} ${y} ${nx}`)).y, 2e-6);
        }
        held += 1;
      }
      assert.ok(held > 25, `${named(subject)}: ${held} points of the lines`);
    }
  }
});

test('a pattern lies still while the width, the edges or the place of a line change, and from its top on also with the size', () => {
  const heights = (subject, x) => {
    const mesh = read(subject, 'rest');
    const { v } = outsideOf(subject, 'rest').find((p) => Math.abs(p.x - x) < 1e-9 && p.y === subject.thickness);
    return Array.from({ length: mesh.around }, (_, u) => mesh.at(u, v).y - subject.thickness);
  };
  for (const [surface, x] of [[SPARKLE, 0.9], [HAMMERED, 0.9]]) {
    const usual = heights(ring('flat', 5, 1.8, { surface }), x);
    assert.ok(Math.min(...usual) < -0.1);
    for (const subject of [
      ring('flat', 6.2, 1.8, { surface }), ring('flat', 5, 1.8, { surface, tuning: { edge: 0.9 } }), ring('flat', 5, 1.8, { edges: bevel(1), surface }),
      ring('flat', 5, 1.8, { middle: groove(0.5, 0.33), surface }), ring('flat', 5, 1.8, { middle: groove(0.5, 0.41), surface: all(surface) }),
    ]) {
      const other = heights(subject, x);
      assert.equal(other.length, usual.length);
      other.forEach((height, u) => near(height, usual[u], 2e-6, `${named(subject)}, column ${u}:`));
    }
  }
});

test('on a Ridge the pattern lies on both slopes, as deep as the table says, and neither crosses to the other side', () => {
  // On the last one between raised edges of 0.5: there the ridge and its slopes lie 0.35 lower, and the pattern is whole from 0.23 mm along the slope from the wall.
  for (const [width, thickness, tuning, edges] of [[4, 2, {}], [6, 2.4, { dome: 0.4 }], [1.5, 3, { dome: 0.7, inside: 0 }], [2.5, 2.5, { edge: 0 }], [3.5, 3, {}, raised(0.5)]]) {
    for (const surface of BOTH) {
      const subject = ring('knife-edge', width, thickness, { surface, tuning, edges });
      assert.deepEqual([subject.edges.depth, subject.surface.type], [edges && 0.35, surface.type]);
      const sheet = sheetOf(subject);
      const dome = Math.min(subject.profile.dome * thickness, thickness - Math.min(subject.profile.inside * thickness, width / 2) - 0.25);
      const long = Math.hypot(width / 2, dome + 0.02);
      const [sine, cosine] = [(dome + 0.02) / long, width / 2 / long]; // the slope runs from the corner up to a point 0.02 mm above the band
      for (const detail of DETAILS) {
        const mesh = read(subject, detail);
        let held = 0;
        for (const { v, x, nx } of outsideOf(subject, detail)) {
          if (Math.abs(Math.abs(nx) - sine) > 1e-9) continue; // the rounded edges and the sides
          // The ridge itself, rounded from 0.02 mm under the top on, and where the rounded edge begins.
          const end = edges ? width / 2 - edges.width - 0.23 * cosine : width / 2 - plainBand(subject, library).outer * cosine;
          if (Math.abs(x) < (width / 2) * (0.04 / (dome + 0.02)) + 1e-9 || Math.abs(x) > end - 1e-9) continue;
          const side = Math.sign(x);
          let isThrough = false;
          for (let u = 0; u < mesh.around; u += 1) {
            const point = mesh.at(u, v);
            // How far it lies under the plane of its slope is the height of its own place, x ÷ cos of the slope from the middle.
            const under = (point.y - (thickness + 0.02 - lowerAt(subject)(0))) * cosine + side * point.x * sine;
            // The ridge is rounded over a few hundredths of a millimetre, so along the outline it is up to 0.002 less.
            near(under, sheet.height(point.turn, x / cosine), 2e-3, `${named(subject)}, ${detail}, at ${x}:`);
            if (!(side * point.x > 0)) isThrough = true;
            // Well away from the ridge it went down square to the slope.
            if (Math.abs(x) > 0.34 * sine) near(point.x, x + side * under * sine, 1e-5, `${named(subject)}, ${detail}, at ${x}:`);
            held += 1;
          }
          assert.ok(!isThrough, `${named(subject)}, ${detail}: the slope at ${x} crosses the middle`);
        }
        assert.ok(held > 3000, `${named(subject)}, ${detail}: ${held}`);
      }
    }
  }
});

test('beside a line at least half of the metal stays: on a steep dome no point goes further than halfway to the wall of a groove', () => {
  // On a D-shape of 4.1 × 2.1 mm with two grooves of 1.2, at 0.28 × 4.1 = 1.148 from the middle, the strips outside them are 0.302 wide.
  // The dome falls by up to 59° there, so what goes down square to it goes towards the groove.
  for (const surface of [all(SPARKLE), all(HAMMERED)]) {
    const subject = ring('d-shape', 4.1, 2.1, { middle: grooves(1.2), surface });
    const wall = 0.28 * 4.1 + 0.6;
    for (const detail of DETAILS) {
      const mesh = read(subject, detail);
      let [held, halfway] = [0, 0];
      for (const { v, x, y } of outsideOf(subject, detail)) {
        if (Math.abs(x) < wall + 1e-6) continue;
        const room = Math.abs(x) - wall;
        let aside = 0;
        for (let u = 0; u < mesh.around; u += 1) aside = Math.max(aside, Math.abs(x) - Math.abs(mesh.at(u, v).x));
        assert.ok(aside <= room / 2 + 1e-6, `${surface.type}, ${detail}, at ${x}, ${y}: ${aside} of the ${room} mm to the groove`);
        if (aside > room / 2 - 1e-5) halfway += 1;
        held += 1;
      }
      assert.ok(held > 8 && (detail === 'drag' || surface.type === 'hammered' || halfway > 4), `${surface.type}, ${detail}: ${halfway} of ${held}`);
    }
  }
});

test('beads and a pattern on one ring: each as it is by itself', () => {
  for (const surface of BOTH) {
    const pair = { edges: beads(0.5), middle: beads(0.4) };
    const subject = ring('flat', 6, 2, { ...pair, surface });
    for (const detail of DETAILS) {
      const [mesh, polished] = [read(subject, detail), read(ring('flat', 6, 2, pair), detail)];
      const other = outsideOf(ring('flat', 6, 2, pair), detail);
      let held = 0;
      for (const { v, x, y } of outsideOf(subject, detail)) {
        // The channels: 0.475 either side of the rows at 3 − 0.17 − 0.25 = 2.58, and 0.38 round the middle.
        if (!(Math.abs(Math.abs(x) - 2.58) < 0.474 || Math.abs(x) < 0.379) || y !== 2) continue;
        const twin = other.reduce((best, p) => (Math.hypot(p.x - x, p.y - y) < Math.hypot(best.x - x, best.y - y) ? p : best));
        near(twin.x, x, 1e-9);
        for (let u = 0; u < mesh.around; u += 5) near(mesh.at(u, v).y, polished.at(u, twin.v).y, 1e-6, `${surface.type}, ${detail}, at ${x}:`);
        held += 1;
      }
      assert.ok(held > 15, `${held}`);
    }
  }
});

// ── The light ───────────────────────────────────────────────────────────────
// Section 34: "For the picture their directions come from the height function itself, so a facet is flat and its ridges are sharp."

/** The plain outside at `y` mm from the middle, measured along it, and `deep` under it, on an arc of this radius or on a flat band. */
function placeOn(subject, radius, turn, y, height) {
  const angle = radius ? y / radius : 0;
  const x = radius ? (radius + height) * Math.sin(angle) : y;
  const out = subject.diameter / 2 + subject.thickness - lowerAt(subject)(0) + (radius ? (radius + height) * Math.cos(angle) - radius : height);
  const theta = 2 * Math.PI * (turn + 0.25);
  return [out * Math.cos(theta), out * Math.sin(theta), x];
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const less = (a, b) => a.map((one, k) => one - b[k]);
const unit = (a) => a.map((one) => one / Math.hypot(...a));
/** The angle between two directions, in degrees. */
const angleOf = (a, b) => (Math.atan2(Math.hypot(...cross(a, b)), a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * 180) / Math.PI;
const BANDS = [[['flat', 5, 1.8], null], [['court', 4, 1.7], (4 + 0.612 ** 2) / 1.224], [['half-round', 3, 2], 1.5], [['flat', 5, 1.8, { edges: raised(0.8) }], null]];
/**
 * Such a band with a pattern, and how far from the middle that is whole, measured along the outline: up to the rounded edge, or 0.23 mm from the wall of a raised one. There
 * one row of points less, at most 0.2 mm: a point takes how the pattern runs out from its two neighbours.
 */
function whole([[type, width, thickness, details], radius], surface) {
  const subject = ring(type, width, thickness, { ...details, surface });
  const { half, outer } = plainBand(subject, library);
  return [subject, details ? half - subject.edges.width - 0.43 : (radius ? radius * Math.asin(half / radius) : half) - outer];
}

test('a dent is lit as the hollow it is: each point looks square to the surface there', () => {
  for (const [band, radius] of BANDS) {
    const [subject, face] = whole([band, radius], HAMMERED);
    const sheet = sheetOf(subject);
    const mesh = read(subject, 'rest');
    let [held, tilted] = [0, 0];
    for (const { v, x } of outsideOf(subject, 'rest')) {
      const y = radius ? radius * Math.asin(x / radius) : x;
      if (Math.abs(y) > face - 1e-6) continue;
      for (let u = 0; u < mesh.around; u += 5) {
        const { turn } = mesh.at(u, v);
        const on = (du, dy) => placeOn(subject, radius, turn + du / sheet.round, y + dy, sheet.height(turn + du / sheet.round, y + dy));
        const [ahead, back, right, left] = [on(1e-4, 0), on(-1e-4, 0), on(0, 1e-4), on(0, -1e-4)];
        const middle = on(0, 0);
        // On a ridge between two dents the surface has no one direction.
        if (angleOf(less(ahead, middle), less(middle, back)) > 0.02 + 0.01 || angleOf(less(right, middle), less(middle, left)) > 0.02 + 0.01) continue;
        const square = unit(cross(less(right, left), less(ahead, back)));
        const angle = Math.min(angleOf(square, mesh.direction(u, v)), angleOf(square.map((one) => -one), mesh.direction(u, v)));
        assert.ok(angle < 0.2, `${named(subject)}, ${turn} from the top, ${y} from the middle: ${angle}° off`);
        if (Math.hypot(sheet.at(turn, y).along, sheet.at(turn, y).across) > 0.15) tilted += 1;
        held += 1;
      }
    }
    assert.ok(held > 1500 && tilted > 300, `${named(subject)}: ${held}, of which ${tilted} on a slope`);
  }
});

test('a facet is flat: every point on one of its planes looks the same way, as the plane does in its middle', () => {
  for (const [band, radius] of BANDS) {
    const [subject, face] = whole([band, radius], SPARKLE);
    const sheet = sheetOf(subject);
    const outside = subject.diameter / 2 + subject.thickness - lowerAt(subject)(0);
    for (const detail of DETAILS) {
      const mesh = read(subject, detail);
      let [held, sharp] = [0, 0];
      let before = null;
      for (const { v, x } of outsideOf(subject, detail)) {
        const y = radius ? radius * Math.asin(x / radius) : x;
        if (Math.abs(y) > face - 1e-6) continue;
        before = null;
        for (let u = 0; u < mesh.around; u += 1) {
          const { turn } = mesh.at(u, v);
          const { along, across, facet } = sheet.at(turn, y);
          // The plane at the middle of its facet: square to the band there, less its two slopes.
          const [angle, theta] = [radius ? (y - facet.v) / radius : 0, 2 * Math.PI * (turn - facet.u / sheet.round + 0.25)];
          const [cos, sin] = [Math.cos(theta), Math.sin(theta)];
          const out = radius ? outside - radius + radius * Math.cos(angle) : outside;
          const outward = Math.cos(angle) + across * Math.sin(angle);
          const round = along * ((subject.diameter / 2 + subject.thickness) / out);
          const expected = unit([outward * cos + round * sin, outward * sin - round * cos, Math.sin(angle) - across * Math.cos(angle)]);
          const off = angleOf(expected, mesh.direction(u, v));
          assert.ok(off < 0.05, `${named(subject)}, ${detail}, ${turn} from the top, ${y} from the middle: ${off}° off`);
          // From one plane to the next the light turns within one cell.
          const key = `${along} ${across}`;
          if (before && before.key !== key && angleOf(before.direction, mesh.direction(u, v)) > 20) sharp += 1;
          if (before && before.key === key) assert.ok(angleOf(before.direction, mesh.direction(u, v)) < 0.05, `${named(subject)}, ${detail}: a plane that is not flat`);
          before = { key, direction: [...mesh.direction(u, v)] };
          held += 1;
        }
      }
      assert.ok(held > 8000 && sharp > 500, `${named(subject)}, ${detail}: ${held}, ${sharp}`);
    }
  }
});

test('where a pattern runs out a point still looks square to the surface, which comes up steeply there', () => {
  // Beside a step of 0.8 on a flat band of 5.0 mm, from 1.62 to 1.47 mm from the middle: there the height is s(t) of that of the pattern, with
  // t = (1.62 - |x|) / 0.15 and s = 3t² - 2t³. So it rises by s of what the pattern rises, and by 6t(1 - t) / 0.15 of its height towards the line:
  // of a dent of 0.1 mm that is a slope of 1, or 45 degrees. The points lie 0.02 mm apart here, so that some lie in between.
  for (const surface of BOTH) {
    const close = copyOf(still);
    close.rules.relief.apart[surface.type].rest = 0.02;
    const subject = ring('flat', 5, 1.8, { edges: step(0.8), surface });
    const mesh = read(subject, 'rest', close);
    const sheet = sheetOf(subject);
    const degrees = (slope) => (-Math.atan(slope) * 180) / Math.PI;
    let [steep, held] = [0, 0];
    for (const { v, x } of outsideOf(subject, 'rest', close)) {
      const t = (1.62 - Math.abs(x)) / 0.15;
      if (t < 1e-6 || t > 1 - 1e-6) continue;
      for (let u = 0; u < mesh.around; u += 7) {
        const { turn } = mesh.at(u, v);
        const { height, along, across } = sheet.at(turn, x);
        const rise = smooth(t) * across - Math.sign(x) * ((6 * t * (1 - t)) / 0.15) * height;
        const [cos, sin] = [Math.cos(2 * Math.PI * (turn + 0.25)), Math.sin(2 * Math.PI * (turn + 0.25))];
        const [a, b, c] = mesh.direction(u, v);
        const tilts = [c, b * cos - a * sin].map((one) => (Math.atan2(one, a * cos + b * sin) * 180) / Math.PI);
        near(tilts[0], degrees(rise), 2, `${surface.type}, ${turn} from the top, at ${x}: the tilt across, in degrees:`);
        // A facet looks the way it does in its middle, which is up to 2 degrees round the ring from here. That fades with the pattern.
        if (surface.type === 'hammered' || smooth(t) < 0.25) near(tilts[1], degrees(smooth(t) * along), 0.6, `${surface.type}, ${turn} from the top, at ${x}: the tilt the way round:`);
        if (Math.abs(rise) > 0.7) steep += 1;
        held += 1;
      }
    }
    assert.ok(steep > 500, `${surface.type}: ${steep} of ${held}`);
  }
});

test('a point that is held back, so as not to go too far, is lit as the even surface it lies on there', () => {
  // The strips beside the grooves on the steep D-shape above: a point goes at most halfway to the wall. Where it goes that far, and those on
  // either side of it too, they lie on one curve that is the same all the way round there, whatever facet or dent would lie deeper. The points
  // of a rounded edge lie closer on one side than on the other: that is worth a degree.
  const subject = ring('d-shape', 4.1, 2.1, { middle: grooves(1.2), surface: all(SPARKLE) });
  const wall = 0.28 * 4.1 + 0.6;
  const mesh = read(subject, 'rest');
  const rows = outsideOf(subject, 'rest').filter(({ x }) => Math.abs(x) > wall + 1e-6);
  let held = 0;
  for (let k = 1; k < rows.length - 1; k += 1) {
    const three = rows.slice(k - 1, k + 2);
    const { v } = three[1];
    if (three[0].v !== v - 1 || three[2].v !== v + 1) continue;
    for (let u = 0; u < mesh.around; u += 1) {
      if (three.some((row) => Math.abs(row.x) - Math.abs(mesh.at(u, row.v).x) < (Math.abs(row.x) - wall) / 2 - 1e-6)) continue;
      const [right, left] = [mesh.at(u, v - 1), mesh.at(u, v + 1)];
      const theta = 2 * Math.PI * (mesh.at(u, v).turn + 0.25);
      const [across, down] = unit([right.x - left.x, left.y - right.y]);
      const angle = angleOf([across * Math.cos(theta), across * Math.sin(theta), down], mesh.direction(u, v));
      assert.ok(angle < 2, `${mesh.at(u, v).turn} from the top, at ${three[1].x}: ${angle}° off`);
      held += 1;
    }
  }
  assert.ok(held > 200, `${held}`);
});

test('where a pattern runs out the light goes over into that of the band, and every direction has length 1', () => {
  // One in five: every band, every kind of line and both patterns come by.
  for (const subject of many().filter((_, k) => k % 5 === 0)) {
    const outside = outsideOf(subject, 'drag');
    const mesh = read(subject, 'drag');
    for (const { v, x, nx, ny } of outside) {
      const isBright = !subject.strips.some((strip) => !strip.bright && x > strip.from - 1e-9 && x < strip.to + 1e-9) || Math.abs(x) === subject.width / 2;
      const isUnderBeads = [subject.edges, subject.middle].some(({ type }) => type === 'beads');
      for (let u = 0; u < mesh.around; u += 47) {
        const [a, b, c] = mesh.direction(u, v);
        near(Math.hypot(a, b, c), 1, 1e-6, named(subject));
        if (!isBright || isUnderBeads) continue;
        const theta = 2 * Math.PI * (mesh.at(u, v).turn + 0.25);
        assert.ok(angleOf([ny * Math.cos(theta), ny * Math.sin(theta), nx], [a, b, c]) < 0.01, `${named(subject)}, at ${x}: a bright part has the light of the band`);
      }
    }
  }
});

// ── Cut open, in the picture, and the numbers ───────────────────────────────

test('cut open at the top and the bottom, each face has the shape of the pattern there', () => {
  for (const surface of BOTH) {
    for (const pair of [{}, { edges: bevel() }, { edges: beads() }]) {
      const subject = ring('flat', 5, 1.8, { ...pair, surface });
      const sheet = sheetOf(subject);
      for (const detail of DETAILS) {
        const cut = buildCutBand(subject, detail, library, HALF);
        const whole = read(subject, detail);
        assert.equal(cut.start === undefined, pair.edges?.type !== 'beads');
        // The bottom, half a ring from the top, and then the top.
        for (const [shape, turn] of [[cut.outline, 0.5], [cut.far, 0]]) {
          let deep = 0;
          for (const { v, x } of outsideOf(subject, detail)) {
            if (Math.abs(x) > 1.4) continue;
            near(shape[2 * v], x, 1e-6);
            near(shape[2 * v + 1] - 1.8, sheet.height(turn, x), 1e-6, `${surface.type}, ${detail}, ${turn} from the top, at ${x}:`);
            deep = Math.min(deep, shape[2 * v + 1] - 1.8);
          }
          assert.ok(deep < -0.05, `${deep}`);
        }
        assert.equal(cut.along, whole.along);
      }
    }
  }
});

test('in the picture the strips that carry a pattern are the second part, and the ring closes', () => {
  for (const surface of BOTH) {
    const subject = ring('court', 5, 1.8, { edges: step(), surface });
    const band = buildBand(subject, 'drag', library);
    const picture = buildPicture(subject, 'drag', library);
    assert.equal(picture.indices.length, band.indices.length);
    assert.ok(picture.split > 0 && picture.split < picture.indices.length);
    assert.deepEqual(Buffer.compare(Buffer.from(picture.positions.buffer, 0, band.positions.byteLength), Buffer.from(band.positions.buffer)), 0);
    // The points once more at the end are the first ones. Before them come those for the light of a facet: a dent has none.
    assert.deepEqual([...picture.positions.subarray(-3 * band.along)], [...band.positions.subarray(0, 3 * band.along)]);
    assert.equal(picture.positions.length > band.positions.length + 3 * band.along, surface.type === 'sparkle');
  }
});

test('the same design gives the same bytes, and every figure of the grid is read from the library', () => {
  for (const surface of BOTH) {
    const subject = ring('d-shape', 4.5, 1.8, { edges: beads(0.4), surface });
    const [one, again] = [buildBand(subject, 'rest', library), buildBand(structuredClone(subject), 'rest', copyOf(library))];
    for (const key of ['positions', 'normals', 'indices']) assert.equal(Buffer.compare(Buffer.from(one[key].buffer), Buffer.from(again[key].buffer)), 0, key);
    const numbers = copyOf(still);
    Object.assign(numbers.rules.relief, { out: 0.4 });
    numbers.rules.relief.apart[surface.type] = { rest: 0.05, drag: 0.15 };
    const flat = ring('flat', 5, 1.8, { edges: bevel(), surface });
    const mesh = read(flat, 'rest', numbers);
    assert.equal(mesh.around, 4 * Math.ceil(66.288 / 0.05 / 4));
    assert.equal(read(flat, 'drag', numbers).around, 4 * Math.ceil(66.288 / 0.15 / 4));
    // 0.2 from the end of the rounding, at 1.42, it is half as deep now: rows lie at every 0.05.
    const sheet = sheetOf(flat);
    const { points, count } = linedOutline(flat, 'rest', numbers);
    const v = Array.from({ length: count }, (_, k) => k).find((k) => Math.abs(points[2 * k] - 1.4) < 1e-9 && points[2 * k + 1] > 1);
    for (let u = 0; u < mesh.around; u += 7) near(mesh.at(u, v).y - 1.8, smooth(0.22 / 0.4) * sheet.height(mesh.at(u, v).turn, 1.4), 1e-5);
  }
});
