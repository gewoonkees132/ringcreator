// Test rings to print in plastic (design document, section 31 for the sets and section 33 for
// the solids; D73 to D75 and D121). The solids are measured in the bytes of the file, read
// back: what the couple's printer gets. Every expected size is one of those two sections, or
// worked out from them here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { crossOf, cornersOf, measuresOf, piecesOf, readStl, topologyOf, weld } from './helpers/solid.js';
import { standardProfile } from '../core/library.js';
import { STL_HEADER } from '../core/stl.js';
import { buildTestRings, nearestIn, offeredSet, setSizes, testRingsName, testRingsStl } from '../core/testrings.js';

const library = loadLibrary();
const near = (actual, expected, tolerance, message) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected} within ${tolerance}`,
);
const ring = (type, width, thickness, tuning = {}) => ({
  profile: { ...standardProfile(library, type), ...tuning }, width, thickness, diameter: 17.5,
});
const classic = ring('court', 4, 1.7);

/** The numbers of section 33, written down once more. */
const WALL = 2;
const TAB = { thick: 1.5, deep: 8, reach: 1, wider: 3 };
const DIGIT = { tall: 5, stroke: 0.9, above: 0.6 };
const OVERLAP = 0.3;
const APART = 3;
/** 32-bit floats: the digits of a number on a plate of 100 mm end at about 0.00001 mm. */
const HAIR = 2e-5;

// ── The sets (section 31) ───────────────────────────────────────────────────

test('the fine set: five rings, 0.25 mm apart, round the present size of the ring as it is', () => {
  assert.deepEqual(setSizes('fine', 17.5, library), [17, 17.25, 17.5, 17.75, 18]);
  assert.deepEqual(setSizes('fine', 20.25, library), [19.75, 20, 20.25, 20.5, 20.75]);
  // US 8 is 18.14 mm.
  assert.deepEqual(setSizes('fine', 18.14, library), [17.64, 17.89, 18.14, 18.39, 18.64]);
});

test('the wide set: nine rings, 0.5 mm apart, round the nearest half millimetre; a tie goes up', () => {
  assert.deepEqual(setSizes('wide', 17.5, library), [15.5, 16, 16.5, 17, 17.5, 18, 18.5, 19, 19.5]);
  assert.deepEqual(setSizes('wide', 20, library), [18, 18.5, 19, 19.5, 20, 20.5, 21, 21.5, 22]);
  assert.deepEqual(setSizes('wide', 18.14, library), [16, 16.5, 17, 17.5, 18, 18.5, 19, 19.5, 20]); // round 18.0
  assert.deepEqual(setSizes('wide', 17.24, library)[4], 17); // 0.24 from 17.0, 0.26 from 17.5
  assert.deepEqual(setSizes('wide', 17.25, library)[4], 17.5); // as far from the one as from the other
  assert.deepEqual(setSizes('wide', 17.74, library)[4], 17.5);
  assert.deepEqual(setSizes('wide', 17.75, library)[4], 18);
});

test('a set moves up or down where it would leave 14.0 to 24.0 mm, and no further than it has to', () => {
  const ends = (set, diameter) => { const sizes = setSizes(set, diameter, library); return [sizes[0], sizes.at(-1)]; };
  for (const [diameter, first, last] of [
    [14, 14, 15], [14.25, 14, 15], [14.14, 14, 15], [14.49, 14, 15], [14.5, 14, 15], [14.51, 14.01, 15.01], [14.75, 14.25, 15.25],
    [24, 23, 24], [23.75, 23, 24], [23.86, 23, 24], [23.5, 23, 24], [23.49, 22.99, 23.99], [23.25, 22.75, 23.75],
  ]) assert.deepEqual(ends('fine', diameter), [first, last], `fine, ${diameter}`);
  for (const [diameter, first, last] of [
    [14, 14, 18], [15.75, 14, 18], [16, 14, 18], [16.24, 14, 18], [16.25, 14.5, 18.5],
    [24, 20, 24], [22, 20, 24], [21.75, 20, 24], [21.74, 19.5, 23.5], [22.4, 20, 24],
  ]) assert.deepEqual(ends('wide', diameter), [first, last], `wide, ${diameter}`);
});

test('for every size there is: the right number of rings, evenly apart, inside the range, in whole hundredths', () => {
  for (let hundredths = 1400; hundredths <= 2400; hundredths += 1) {
    const diameter = hundredths / 100;
    for (const [set, count, step, off] of [['fine', 5, 25, 0], ['wide', 9, 50, 25]]) {
      const sizes = setSizes(set, diameter, library);
      const whole = sizes.map((size) => Math.round(size * 100));
      assert.equal(sizes.length, count);
      sizes.forEach((size, n) => assert.equal(size, whole[n] / 100, `${set} round ${diameter}: ${size}`));
      whole.slice(1).forEach((size, n) => assert.equal(size - whole[n], step, `${set} round ${diameter}`));
      assert.ok(whole[0] >= 1400 && whole.at(-1) <= 2400, `${set} round ${diameter}: ${sizes}`);
      // The middle ring is the size itself, or the half millimetre nearest to it, unless an end is in the way.
      const middle = whole[(count - 1) / 2];
      if (whole[0] > 1400 && whole.at(-1) < 2400) assert.ok(Math.abs(middle - hundredths) <= off, `${set} round ${diameter}: ${middle}`);
      assert.ok(whole[0] <= hundredths && whole.at(-1) >= hundredths, `${set} round ${diameter} has it in between`);
    }
  }
});

test('an unknown set is an error', () => {
  assert.throws(() => setSizes('small', 17.5, library), (error) => error instanceof RangeError && /small/.test(error.message));
});

test('the wide set comes first while the size is not measured, otherwise the fine one', () => {
  assert.equal(offeredSet('average'), 'wide');
  for (const method of ['known', 'screen', 'ruler', 'print', 'testring']) assert.equal(offeredSet(method), 'fine', method);
});

test('the ring asked about first is the one nearest to the present size, the larger of two', () => {
  const choice = (set, diameter) => { const sizes = setSizes(set, diameter, library); return sizes[nearestIn(sizes, diameter)]; };
  assert.equal(choice('fine', 17.5), 17.5);
  assert.equal(choice('fine', 18.14), 18.14);
  assert.equal(choice('wide', 18.14), 18); // 0.14 from 18.0, 0.36 from 18.5
  assert.equal(choice('wide', 17.25), 17.5); // as far from 17.0: between two sizes the larger one is right (section 5)
  assert.equal(choice('fine', 14.14), 14.25); // the set has moved to 14.0, 14.25, …: 0.11 from the one, 0.14 from the other
  assert.equal(choice('fine', 14.1), 14);
  assert.equal(choice('wide', 24), 24);
  assert.equal(choice('fine', 14), 14);
  // Worked out in whole hundredths: 18.39 lies in the middle of 18.14 and 18.64, though 18.39 − 18.14 is a hair less in floating point.
  assert.equal(nearestIn([18.14, 18.64], 18.39), 1);
});

test('the file carries the ring of the pair and the ends of the set, with a decimal point', () => {
  assert.equal(testRingsName(0, setSizes('fine', 17.5, library)), 'test-rings-a-17.0-to-18.0.stl'); // section 31
  assert.equal(testRingsName(1, setSizes('wide', 20, library)), 'test-rings-b-18.0-to-22.0.stl');
  assert.equal(testRingsName(0, setSizes('fine', 17.75, library)), 'test-rings-a-17.25-to-18.25.stl');
  assert.equal(testRingsName(1, setSizes('fine', 18.14, library)), 'test-rings-b-17.64-to-18.64.stl');
});

// ── Reading a file back ─────────────────────────────────────────────────────

const boxOf = ({ positions, indices }) => {
  const { min, max } = measuresOf(positions, indices).box;
  return { min, max, size: max.map((value, k) => value - min[k]) };
};

/**
 * The pieces of a file, sorted out by what they measure: a ring has 2 × 96 × 180 triangles, a
 * plate or a stroke of a digit twelve; the plate lies on the bed, a stroke stands on it.
 * @returns {{pieces: object[], units: {ring: object, tab: object, strokes: object[]}[]}} a unit
 *   is a ring with its tab and its digits, in the order of the file
 */
function readSet(bytes) {
  const { corners, count, header } = readStl(bytes);
  assert.equal(bytes.length, 84 + 50 * count);
  assert.equal(String.fromCharCode(...header.subarray(0, STL_HEADER.length)), 'Ringcreator STL, millimetres');
  const mesh = weld(corners);
  const pieces = piecesOf(mesh.positions, mesh.indices).map((piece) => ({ ...piece, triangles: piece.indices.length / 3, box: boxOf(piece) }));
  const units = [];
  for (const piece of pieces) {
    if (piece.triangles > 12) units.push({ ring: piece, tab: null, strokes: [] });
    else if (piece.box.min[2] === 0) units.at(-1).tab = piece;
    else units.at(-1).strokes.push(piece);
  }
  for (const unit of units) {
    const { min, max } = unit.ring.box;
    unit.centre = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2];
    // Every point of the ring as a distance from the middle and a height above the bed.
    unit.points = [];
    for (let p = 0; p < unit.ring.positions.length; p += 3) {
      const [x, y, z] = unit.ring.positions.slice(p, p + 3);
      unit.points.push({ radius: Math.hypot(x - unit.centre[0], y - unit.centre[1]), z, angle: Math.atan2(y - unit.centre[1], x - unit.centre[0]) });
    }
  }
  return { pieces, units };
}

const fine = readSet(testRingsStl(classic, setSizes('fine', 17.5, library), library));
const wide = readSet(testRingsStl(classic, setSizes('wide', 20, library), library));

// ── Solids (section 33) ─────────────────────────────────────────────────────

test('a set is its rings and the check ring, each with a tab and digits', () => {
  assert.equal(fine.units.length, 5 + 1);
  assert.equal(wide.units.length, 9 + 1);
  for (const { units } of [fine, wide]) {
    for (const { tab, strokes } of units) {
      assert.ok(tab, 'a tab');
      assert.ok(strokes.length > 0, 'digits');
    }
  }
});

test('every piece is a closed solid of its own, with its triangles facing outward', () => {
  for (const { pieces } of [fine, wide]) {
    for (const { positions, indices, triangles } of pieces) {
      const { closed, pieces: parts, edges, used } = topologyOf(indices, positions.length / 3);
      assert.equal(closed, true);
      assert.equal(parts, 1);
      // Points − edges + triangles is 2 for a plain block and 0 for a ring, which has a hole.
      assert.equal(used - edges + triangles, triangles > 12 ? 0 : 2);
      const { volume, leastArea } = measuresOf(positions, indices);
      assert.ok(volume > 0, 'inside out');
      assert.ok(leastArea > 1e-5, `an empty triangle (${leastArea} mm²)`);
    }
  }
});

test('every triangle of a block faces away from the middle of the block', () => {
  for (const { tab, strokes } of fine.units) {
    for (const { positions, indices, box } of [tab, ...strokes]) {
      const middle = box.min.map((value, k) => (value + box.max[k]) / 2);
      for (let t = 0; t < indices.length / 3; t++) {
        const c = cornersOf(positions, indices, t);
        const normal = crossOf(c);
        const away = [0, 1, 2].reduce((sum, k) => sum + normal[k] * ((c[k] + c[k + 3] + c[k + 6]) / 3 - middle[k]), 0);
        assert.ok(away > 0);
      }
    }
  }
});

test('a test ring measures its size inside and 2.0 mm of plastic, and has the width of the real ring', () => {
  for (const [{ units }, sizes] of [[fine, [17, 17.25, 17.5, 17.75, 18]], [wide, [18, 18.5, 19, 19.5, 20, 20.5, 21, 21.5, 22]]]) {
    sizes.forEach((size, n) => {
      const { points, ring: { box } } = units[n];
      const radii = points.map(({ radius }) => radius);
      near(2 * Math.min(...radii), size, 1e-4, 'the inside diameter:');
      near(Math.max(...radii) - Math.min(...radii), WALL, 1e-4, 'the plastic in the middle:');
      near(box.min[2], 0, HAIR, 'it lies on the bed:');
      near(box.size[2], 4, HAIR, 'its width:');
    });
  }
});

test('a test ring has 180 steps round and the 96 points of the outline', () => {
  const { points, ring: { triangles } } = fine.units[0];
  assert.equal(triangles, 2 * 96 * 180);
  const degrees = new Set(points.map(({ angle }) => (Math.round((angle * 180) / Math.PI) + 360) % 360));
  assert.deepEqual([...degrees].sort((a, b) => a - b), Array.from({ length: 180 }, (_, k) => 2 * k)); // every 2°
});

test('its outside is flat, and its inside has the curve of the real ring in millimetres', () => {
  // The rise of the inside curve is its share times the thickness, at most half the width (D99).
  for (const [what, real, inside] of [
    ['Classic', classic, 0.22 * 1.7],
    ['a flat court', ring('flat-court', 5, 1.8), 0.26 * 1.8],
    ['the deepest inside curve', ring('flat-court', 10, 3, { inside: 0.4 }), 1.2],
    ['a knife-edge', ring('knife-edge', 4, 2), 0.14 * 2],
    ['a narrow thick band, capped at half its width', ring('flat-court', 1.5, 3, { inside: 0.4 }), 0.75],
    ['a D-shape, which is flat inside', ring('d-shape', 3, 1.7), 0],
    ['a flat band', ring('flat', 5, 1.6), 0],
    ['a half-round', ring('half-round', 6, 2.3), 0],
  ]) {
    const { units: [{ points }] } = readSet(testRingsStl(real, [17.5], library));
    const half = real.width / 2;
    // The circle through the middle of the inside and its two ends, and what lies on it.
    const radius = inside > 0 ? (half * half + inside * inside) / (2 * inside) : Infinity;
    const rise = (x) => (inside > 0 ? radius - Math.sqrt(radius * radius - x * x) : 0);
    const onInside = points.filter(({ radius: r, z }) => Math.abs(r - 8.75 - rise(z - half)) < 1e-4);
    // 25 points of the 96 lie on the inside between its corners, and the ends of the two corner curves.
    assert.equal(onInside.length, 27 * 180, `${what}: the inside`);
    assert.equal(points.filter(({ radius: r }) => Math.abs(r - 10.75) < 1e-4).length, 27 * 180, `${what}: the outside`);
    // From side to side it rises as far as the corner's rounding leaves of it.
    const reach = Math.max(...onInside.map(({ z }) => Math.abs(z - half)));
    assert.ok(reach > 0.5 * half, what);
  }
});

test('the tab: 1.5 mm thick on the bed, 8 mm deep, from 1.0 mm inside the outside of the ring, straight below it', () => {
  for (const { units } of [fine, wide]) {
    for (const { tab: { box }, centre, points } of units) {
      const outside = Math.max(...points.map(({ radius }) => radius));
      near(box.min[2], 0, 0, 'on the bed:');
      near(box.size[2], TAB.thick, HAIR, 'its thickness:');
      near(box.size[1], TAB.deep, HAIR, 'its depth:');
      near(box.max[1], centre[1] - outside + TAB.reach, HAIR, 'where it starts:');
      near((box.min[0] + box.max[0]) / 2, centre[0], HAIR, 'its middle:');
    }
  }
});

test('where the inside curve is deep the tab starts less deep: at least 0.3 mm in the ring, and nothing in the hole', () => {
  const triangles = 2 * 96 * 180; // of the ring; the twelve of its tab come after them
  let shallow = 0;
  for (const width of [1.5, 2.5, 4, 6, 10]) {
    for (const thickness of [0.8, 1.7, 2.4, 3]) {
      for (const type of ['flat-court', 'court', 'knife-edge']) {
        const { min, max } = library.profiles.find(({ id }) => id === type).inside;
        for (const inside of [min, max]) {
          const what = `${type} ${inside}, ${width} × ${thickness}`;
          const { corners } = readStl(testRingsStl(ring(type, width, thickness, { inside }), [14], library));
          // The ring from left to right and from front to back, and its middle.
          const [from, to] = [[Infinity, Infinity], [-Infinity, -Infinity]];
          for (let p = 0; p < 9 * triangles; p += 3) {
            for (const k of [0, 1]) {
              if (corners[p + k] < from[k]) from[k] = corners[p + k];
              if (corners[p + k] > to[k]) to[k] = corners[p + k];
            }
          }
          const [across, middle] = [0, 1].map((k) => (from[k] + to[k]) / 2);
          near(middle - from[1], 7 + WALL, HAIR, what);
          const back = Math.max(...corners.subarray(9 * triangles, 9 * (triangles + 12)).filter((_, k) => k % 3 === 1));
          // How far inside the outside of the ring the tab starts.
          const reach = back - from[1];
          assert.ok(reach >= OVERLAP && reach <= TAB.reach + HAIR, `${what}: ${reach}`);
          if (reach < TAB.reach - HAIR) shallow += 1;
          // On the bed the hole is at its widest: no point of the tab lies nearer to the middle than the plastic there.
          let plastic = Infinity;
          for (let p = 0; p < 9 * triangles; p += 3) {
            if (corners[p + 2] === 0) plastic = Math.min(plastic, Math.hypot(corners[p] - across, corners[p + 1] - middle));
          }
          assert.ok(middle - back >= plastic - HAIR, `${what}: the tab starts at ${middle - back}, the plastic at ${plastic}`);
        }
      }
    }
  }
  assert.ok(shallow > 0, 'there is a ring for which it matters');
});

test('the digits stand 0.6 mm above the tab, are 5 mm tall and leave 1.5 mm of tab on either side', () => {
  for (const { units } of [fine, wide]) {
    for (const { tab, strokes, centre, points } of units) {
      const from = [0, 1].map((k) => Math.min(...strokes.map(({ box }) => box.min[k])));
      const to = [0, 1].map((k) => Math.max(...strokes.map(({ box }) => box.max[k])));
      near(to[1] - from[1], DIGIT.tall, HAIR, 'as tall as asked:');
      near(tab.box.size[0], to[0] - from[0] + TAB.wider, HAIR, 'the tab is 3 mm wider than its digits:');
      near(from[0] - tab.box.min[0], TAB.wider / 2, HAIR, 'in the middle of it:');
      for (const { box } of strokes) {
        near(box.max[2], TAB.thick + DIGIT.above, HAIR, 'above the tab:');
        assert.ok(box.min[2] <= TAB.thick - OVERLAP, `in the tab for at least 0.3 mm, from ${box.min[2]}`);
        assert.ok(box.min[2] > 0, 'and not on the bed');
      }
      // Clear of the ring above them and of the edge below: in the middle of what sticks out.
      const outside = Math.max(...points.map(({ radius }) => radius));
      near(centre[1] - outside - to[1], from[1] - tab.box.min[1], 2 * HAIR, 'as far from the ring as from the edge:');
    }
  }
});

test('a digit is made of straight strokes 0.9 mm wide, and every stroke overlaps another by at least 0.3 mm', () => {
  for (const { units } of [fine, wide]) {
    for (const { strokes } of units) {
      for (const { box, triangles } of strokes) {
        assert.equal(triangles, 12);
        near(Math.min(box.size[0], box.size[1]), DIGIT.stroke, HAIR);
      }
    }
  }
  // The strokes of one digit hang together: from any of them the others are reached over overlaps.
  const { strokes } = fine.units[1]; // 17.25
  const overlap = (a, b) => Math.min(...[0, 1].map((k) => Math.min(a.box.max[k], b.box.max[k]) - Math.max(a.box.min[k], b.box.min[k])));
  const groups = [];
  for (const stroke of strokes) {
    const touching = groups.filter((group) => group.some((other) => overlap(stroke, other) >= OVERLAP));
    const joined = [stroke, ...touching.flat()];
    for (const group of touching) groups.splice(groups.indexOf(group), 1);
    groups.push(joined);
  }
  assert.equal(groups.length, 5, 'four digits and a point');
  // Two characters stand apart, by what a printer can leave open.
  for (const [n, group] of groups.entries()) {
    for (const other of groups.slice(n + 1)) {
      for (const a of group) for (const b of other) assert.ok(overlap(a, b) <= -0.8, `${-overlap(a, b)} mm between two characters`);
    }
  }
});

// ── What the tabs say ───────────────────────────────────────────────────────

/** Each character as three columns of five, looked at in the middle of its strokes and of the gaps between them. */
const LOOKS = {
  0: '### #.# #.# #.# ###', 1: '# # # # #', 2: '### ..# ### #.. ###', 3: '### ..# ### ..# ###', 4: '#.# #.# ### ..# ..#',
  5: '### #.. ### ..# ###', 6: '### #.. ### #.# ###', 7: '### ..# ..# ..# ..#', 8: '### #.# ### #.# ###', 9: '### #.# ### ..# ###',
};

/** Reads a tab from left to right: the strokes in the order of the row, a new character at every gap. */
function readTab({ strokes }) {
  const bottom = Math.min(...strokes.map(({ box }) => box.min[1]));
  const groups = [];
  for (const { box } of [...strokes].sort((a, b) => a.box.min[0] - b.box.min[0])) {
    const last = groups.at(-1);
    if (last && box.min[0] < last.to) {
      last.boxes.push(box);
      last.to = Math.max(last.to, box.max[0]);
    } else groups.push({ boxes: [box], from: box.min[0], to: box.max[0] });
  }
  return groups.map(({ boxes, from, to }, n) => {
    const filled = (x, y) => boxes.some(({ min, max }) => x > min[0] && x < max[0] && y > min[1] && y < max[1]);
    const top = Math.max(...boxes.map(({ max }) => max[1])) - bottom;
    const columns = to - from < 1 ? [0.45] : [0.45, (to - from) / 2, to - from - 0.45];
    // Bottom, middle and top stroke of a digit of 5 mm, and half-way between them.
    const look = [4.55, 3.525, 2.5, 1.475, 0.45].map((y) => columns.map((x) => (filled(from + x, bottom + y) ? '#' : '.')).join('')).join(' ');
    return { look, top, gap: n > 0 ? from - groups[n - 1].to : 0, width: to - from };
  });
}

/** What a tab says, as a person reads it. */
const read = (unit) => readTab(unit).map(({ look, top }) => {
  if (Math.abs(top - 0.9) < HAIR) return '.'; // a square on the line
  return Object.keys(LOOKS).find((digit) => LOOKS[digit] === look) ?? `[${look}]`;
}).join('');

test('each tab carries the size of its ring, with a point and at least one decimal', () => {
  assert.deepEqual(fine.units.slice(0, 5).map(read), ['17.0', '17.25', '17.5', '17.75', '18.0']);
  assert.deepEqual(wide.units.slice(0, 9).map(read), ['18.0', '18.5', '19.0', '19.5', '20.0', '20.5', '21.0', '21.5', '22.0']);
  // Between them these have the ten digits.
  const { units } = readSet(testRingsStl(classic, [14.36, 18.97, 20.25], library));
  assert.deepEqual(units.slice(0, 3).map(read), ['14.36', '18.97', '20.25']);
});

test('the check ring for the coin comes last: 20.0 mm inside, 3.0 mm wide, flat, marked "10 ct"', () => {
  for (const { units } of [fine, wide]) {
    const check = units.at(-1);
    const radii = check.points.map(({ radius }) => radius);
    near(2 * Math.min(...radii), 20, 1e-4, 'the inside diameter:');
    near(Math.max(...radii) - Math.min(...radii), WALL, 1e-4, 'the plastic:');
    near(check.ring.box.size[2], 3, HAIR, 'its width:');
    assert.equal(check.points.filter(({ radius }) => Math.abs(radius - 10) < 1e-4).length, 27 * 180, 'flat inside');
    // A 10 cent coin is 19.75 mm across: it goes through with an eighth of a millimetre all round.
    near(Math.min(...radii) - 19.75 / 2, 0.125, 1e-4);

    const [one, zero, c, t, ...rest] = readTab(check);
    assert.deepEqual(rest, []);
    assert.deepEqual([one.look, zero.look], [LOOKS[1], LOOKS[0]]);
    // The letters are lower case: the c is three strokes, lower than a digit; the t is taller, with a bar.
    assert.ok(c.top < 4 && c.top > 2.5, `the c is ${c.top} mm tall`);
    assert.ok(t.top > c.top + 0.8 && t.top <= 5 + HAIR, `the t is ${t.top} mm tall`);
    assert.ok(c.gap > 1.5 * zero.gap, 'a space between the number and the letters');
    near(t.gap, zero.gap, HAIR);
  }
});

// ── On the bed ──────────────────────────────────────────────────────────────

test('the rings lie three to a row and 3 mm apart, the smallest first, from the corner of the bed', () => {
  for (const { units } of [fine, wide]) {
    const around = units.map(({ ring: { box }, tab }) => ({
      left: Math.min(box.min[0], tab.box.min[0]), right: Math.max(box.max[0], tab.box.max[0]), low: tab.box.min[1], high: box.max[1],
    }));
    const rows = [];
    for (let n = 0; n < around.length; n += 3) rows.push(around.slice(n, n + 3));
    for (const row of rows) {
      row.slice(1).forEach((unit, n) => near(unit.left - row[n].right, APART, 2 * HAIR, 'between two neighbours:'));
      // The tabs of a row lie on one line, so their sizes read as one.
      for (const { low } of row) near(low, row[0].low, HAIR);
      near(row[0].left, 0, HAIR, 'from the left:');
    }
    rows.slice(1).forEach((row, n) => near(rows[n][0].low - Math.max(...row.map(({ high }) => high)), APART, 2 * HAIR, 'between two rows:'));
    near(rows.at(-1)[0].low, 0, HAIR, 'from the front:');
  }
});

test('the largest set goes on a small printer: 88.5 by 140.5 mm', () => {
  // Round 24.0 mm the wide set runs from 20.0 to 24.0. A ring is 4 mm wider than its size, and 7 mm of its tab sticks out.
  // Across: 27 + 27.5 + 28 and two gaps of 3 mm. From back to front: 25 + 26.5 + 28 + 24 for the largest ring of
  // each row (the check ring is alone in the last one), four times 7 for the tabs, and three gaps.
  const { positions } = buildTestRings(classic, setSizes('wide', 24, library), library);
  const [across, deep] = [0, 1].map((k) => positions.reduce((most, value, n) => (n % 3 === k && value > most ? value : most), 0));
  near(across, 27 + 27.5 + 28 + 2 * 3, HAIR, 'across:');
  near(deep, 25 + 26.5 + 28 + 24 + 4 * 7 + 3 * 3, HAIR, 'from back to front:');
});

// ── With other numbers in the library ───────────────────────────────────────

/** The library after someone has tuned the numbers of the test rings. */
const tuned = (changes) => ({ ...library, sizes: { ...library.sizes, testRings: { ...library.sizes.testRings, ...changes } } });

test('with wider digits a tab can be wider than its ring, and then the distance counts from the tab', () => {
  // 14.36 with digits of 4 mm: 0.9 + 4 + 0.9 + 4 + 4 and four gaps of 0.9 make 17.4 mm, and the tab is 3 mm
  // wider. The ring is 18.36 mm across.
  const wider = tuned({ digits: { ...library.sizes.testRings.digits, width: 4 } });
  const { units: [first, second] } = readSet(testRingsStl(classic, [14.36, 14.46], wider));
  near(first.tab.box.size[0], 20.4, HAIR, 'the tab:');
  near(first.ring.box.size[0], 18.36, HAIR, 'the ring:');
  near(first.tab.box.min[0], 0, HAIR, 'from the left:');
  near(second.tab.box.min[0] - first.tab.box.max[0], APART, 2 * HAIR, 'between two neighbours:');
});

test('with less plastic the tab still reaches 0.3 mm into the ring', () => {
  // Beside an inside curve of 1.2 mm, 1.5 mm of plastic leaves 0.3 mm, and the rounded edge takes some of that.
  const deep = ring('flat-court', 10, 3, { inside: 0.4 });
  const { units: [{ tab, points, centre }] } = readSet(testRingsStl(deep, [17.5], tuned({ thickness: 1.5 })));
  const outside = Math.max(...points.map(({ radius }) => radius));
  near(outside, 8.75 + 1.5, 1e-4, 'half of the ring:');
  near(tab.box.max[1] - (centre[1] - outside), OVERLAP, HAIR, 'how far in the tab starts:');
});

test('the same ring and sizes give the same bytes, and the size of the ring itself plays no part', () => {
  const sizes = setSizes('fine', 17.5, library);
  const first = testRingsStl(classic, sizes, library);
  assert.ok(first instanceof Uint8Array);
  // Not deepEqual: writing out the difference of two files of 10 MB takes minutes.
  assert.equal(Buffer.compare(testRingsStl({ ...classic, diameter: 21 }, sizes, library), first), 0);
});
