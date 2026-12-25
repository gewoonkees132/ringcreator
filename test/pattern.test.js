// Hammered and sparkle as heights on a sheet that is laid round the ring (design document, section 33,
// the table and "Whole numbers", "The random part is fixed"). Nothing is asked of the code but heights:
// every dent and every facet is worked out from them, by hand, and held against the table. How the sheet
// lies on a ring is in test/relief.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyOf, loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { patternOf } from '../core/pattern.js';

const library = loadLibrary();
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

/** The way round the outside of a band of this size and thickness. */
const roundOf = (diameter, thickness) => 2 * Math.PI * (diameter / 2 + thickness);
const ROUND = roundOf(17.5, 1.8); // 66.288 mm
const SIZES = Array.from({ length: 21 }, (_, k) => 14 + k / 2);

const hammered = (size = 1.25, round = ROUND, reach = 4, numbers = library) => patternOf({ type: 'hammered', size, where: 'between' }, round, reach, numbers);
const sparkle = (round = ROUND, reach = 3, numbers = library) => patternOf({ type: 'sparkle', where: 'between' }, round, reach, numbers);

/** How high a pattern lies at a place, and how fast it rises both ways, from the heights beside it. */
function slopeAt(pattern, x, y, step = 1e-5) {
  const at = (dx, dy) => pattern.at(x + dx, y + dy).height;
  return [at(0, 0), (at(step, 0) - at(-step, 0)) / (2 * step), (at(0, step) - at(0, -step)) / (2 * step)];
}

/** The shortest way from one place to another round a ring. */
const wrapped = (long, round) => long - round * Math.round(long / round);

// ── Hammered ────────────────────────────────────────────────────────────────

/**
 * Every dent, from the heights. "The height at the distance r from the nearest dent is −0.12 mm × (1 − 3 k (r/m)²)", so it rises by
 * 0.72 k r/m² there, straight away from the middle of the dent. With the height h and the slope s of one place that gives
 * k = s² m² ÷ (1.44 (h + 0.12)), and the middle lies s m² ÷ (0.72 k) down the slope.
 * @returns {{dents: {x: number, y: number, k: number, row: number, place: number}[], samples: [number, number, number][]}}
 */
function dentsOf(pattern, m, round, reach) {
  const found = new Map();
  const samples = [];
  const across = 0.86 * m;
  const p = round / pattern.number;
  for (let x = 0.03; x < round; x += 0.09) {
    for (let y = -reach + 0.013; y < reach; y += 0.09) {
      const [h, sx, sy] = slopeAt(pattern, x, y);
      samples.push([x, y, h]);
      const s = Math.hypot(sx, sy);
      if (h > -1e-6 || s < 1e-3) continue;
      const k = (s * m) ** 2 / (1.44 * (h + 0.12));
      const [cx, cy] = [x - (sx * m ** 2) / (0.72 * k), y - (sy * m ** 2) / (0.72 * k)];
      // Half a step beside a ridge the slope is that of both sides: there the sum gives nothing.
      if (Math.abs(pattern.at(x + 2e-5, y).height + pattern.at(x - 2e-5, y).height - 2 * h) > 1e-9 || Math.abs(pattern.at(x, y + 2e-5).height + pattern.at(x, y - 2e-5).height - 2 * h) > 1e-9) continue;
      const row = Math.round(cy / across);
      const off = Math.abs(row % 2) / 2; // "on a staggered grid"
      const place = ((Math.round(cx / p - off) % pattern.number) + pattern.number) % pattern.number;
      const key = `${row} ${place}`;
      const known = found.get(key);
      if (!known) found.set(key, { x: cx, y: cy, k, row, place });
      else {
        // Wherever in a dent it is worked out, it is the same dent: so it has the shape of the table everywhere.
        near(wrapped(cx - known.x, round), 0, 2e-4, `the middle of ${key} along the band, from ${x}, ${y}:`);
        near(cy, known.y, 2e-4, `the middle of ${key} across, from ${x}, ${y}:`);
        near(k, known.k, 5e-4, `k of ${key}, from ${x}, ${y}:`);
      }
    }
  }
  return { dents: [...found.values()], samples };
}

test('a dent of every size has the shape of section 33: 0.12 deep in its middle, and higher by 0.36 k (r/m)²', () => {
  for (const m of [1, 1.25, 1.6]) {
    const pattern = hammered(m);
    const { dents, samples } = dentsOf(pattern, m, ROUND, 3);
    for (const { x, y, k } of dents) {
      if (Math.abs(y) > 3) continue;
      assert.ok(k >= 0.8 - 1e-3 && k <= 1.3 + 1e-3, `${m}: k is ${k}`);
      near(pattern.at(x, y).height, -0.12, 1e-6, `${m}: the middle of a dent:`);
    }
    // By hand, for one of the usual size: a quarter of a mark from the middle, 1.25 / 4, it is 0.36 k ÷ 16 = 0.0225 k higher.
    // And "the dents meet in soft ridges": everywhere the lowest of the dents counts, and nowhere is it higher than the plain band.
    for (const [x, y, height] of samples.filter((_, k) => k % 7 === 0)) {
      const lowest = dents.reduce((low, dent) => Math.min(low, -0.12 * (1 - (3 * dent.k * (wrapped(x - dent.x, ROUND) ** 2 + (y - dent.y) ** 2)) / m ** 2)), 0);
      if (Math.abs(y) < 2) near(height, lowest, 1e-5, `${m}: at ${x}, ${y}:`);
    }
    // "With k between 0.8 and 1.3 per dent": each has its own, over all of that.
    const steepness = dents.map(({ k }) => k);
    assert.ok(Math.min(...steepness) < 0.83 && Math.max(...steepness) > 1.27, `${m}: k only from ${Math.min(...steepness)} to ${Math.max(...steepness)}`);
    near(steepness.reduce((sum, k) => sum + k, 0) / steepness.length, 1.05, 0.04, `${m}: k on average:`);
  }
});

test('the middle of a dent, halfway to the next one, and where it ends', () => {
  const pattern = hammered();
  const { dents } = dentsOf(pattern, 1.25, ROUND, 3);
  let [halfway, ends] = [0, 0];
  for (const { x, y, k } of dents) {
    if (Math.abs(y) > 2) continue;
    // At half a mark, 0.625 mm: −0.12 (1 − 0.75 k), so 0.048 deep for the flattest dent and 0.003 for the steepest. It ends where 3 k (r/m)² is 1.
    const end = 1.25 / Math.sqrt(3 * k);
    assert.ok(end > 0.632 && end < 0.807, `${end}`);
    for (let turn = 0; turn < 16; turn += 1) {
      const at = (r) => pattern.at(x + r * Math.cos((turn * Math.PI) / 8), y + r * Math.sin((turn * Math.PI) / 8)).height;
      // Where no other dent is lower.
      if (Math.abs(at(0.625) + 0.12 * (1 - 0.75 * k)) < 1e-4) halfway += 1;
      else assert.ok(at(0.625) < -0.12 * (1 - 0.75 * k), 'higher than its own dent');
      if (at(end) === 0 && at(end - 0.01) < 0 && at(end + 0.01) === 0) ends += 1;
    }
  }
  assert.ok(halfway > 200 && ends > 50, `${halfway} halfway, ${ends} ends`);
});

test('the dents lie m apart along the band and 0.86 m across, every other row half a mark further, each moved by up to 0.35 of that both ways', () => {
  for (const m of [1, 1.25, 1.6]) {
    const pattern = hammered(m);
    const { dents } = dentsOf(pattern, m, ROUND, 3.6);
    const p = ROUND / pattern.number;
    near(p, m, (m * 0.5) / 40, `${m}:`);
    const rows = Math.floor((3.6 - 0.35 * 0.86 * m) / (0.86 * m)); // as many on either side as lie within reach wherever they were moved to
    const moved = [];
    for (let row = -rows; row <= rows; row += 1) {
      const here = dents.filter((dent) => dent.row === row);
      assert.equal(here.length, pattern.number, `${m}: dents in row ${row}`);
      for (const { x, y, place } of here) {
        const along = wrapped(x - (place + Math.abs(row % 2) / 2) * p, ROUND) / p;
        moved.push([along, y / (0.86 * m) - row]);
        assert.ok(Math.max(...moved.at(-1).map(Math.abs)) <= 0.35 + 1e-3, `${m}: dent ${place} of row ${row} is moved by ${moved.at(-1)}`);
      }
    }
    // Both ways, and by all of it: of a few hundred dents some come close to either end.
    for (const way of [0, 1]) {
      const all = moved.map((move) => move[way]);
      assert.ok(Math.min(...all) < -0.32 && Math.max(...all) > 0.32, `${m}: from ${Math.min(...all)} to ${Math.max(...all)}`);
      near(all.reduce((sum, one) => sum + one, 0) / all.length, 0, 0.04, `${m}: no way is favoured:`);
    }
  }
});

test('the surface never jumps where one dent hands over to the next', () => {
  // By the distance alone two dents with another k would lie at two heights where they are equally far. The deepest of all dents has no such place.
  // A dent rises by 0.72 k r/m² at most, where it ends: r = m ÷ √(3k), so by 0.4157 √k ÷ m, and k is 1.3 at most.
  for (const m of [1, 1.6]) {
    const pattern = hammered(m);
    const steepest = (0.4157 * Math.sqrt(1.3)) / m;
    for (let x = 0; x < ROUND; x += 0.37) {
      let before = pattern.at(x, -2).height;
      for (let y = -2 + 0.004; y < 2; y += 0.004) {
        const height = pattern.at(x, y).height;
        assert.ok(Math.abs(height - before) <= 0.004 * steepest + 1e-9, `${m}: a jump of ${height - before} at ${x}, ${y}`);
        before = height;
      }
    }
  }
});

// ── Sparkle ─────────────────────────────────────────────────────────────────
// "A facet is a plane that slopes by up to 0.42 both ways, cut off by six flanks with a slope of 0.78." Its middle lies 0.17 mm high.
// The table does not say where the flanks begin: they come down from 0.2635 mm above the middle, as in the pictures the owner chose from,
// so a level facet ends (0.2635 − 0.17) ÷ 0.78 = 0.12 mm from its middle.

const [ROW, HIGH, TIP, FLANK, SLOPE] = [0.5, 0.17, 0.2635, 0.78, 0.42];
/**
 * By how much the whole pattern is lowered. A facet that slopes both ways as far as it can, by √2 × 0.42 = 0.594, is highest where it
 * meets two flanks at once: straight up the slope, and there a flank falls by 0.78 × cos 30° = 0.6755. So 0.17 + 0.594 r = 0.2635 − 0.6755 r,
 * which is r = 0.07365 and 0.21375 mm.
 */
const LOWERED = HIGH + ((TIP - HIGH) * (Math.SQRT2 * SLOPE)) / (Math.SQRT2 * SLOPE + FLANK * Math.cos(Math.PI / 6));

/** One facet, from the heights: its plane, its flanks and where its middle is, or a failure that says what is not as the table has it. */
function facetAt(pattern, p, row, place) {
  const name = `facet ${place} of row ${row}:`;
  const [x0, y0] = [(place + Math.abs(row % 2) / 2) * p, row * ROW];
  // The middle is at most 8 % away, 0.064 mm, and the plane reaches at least 0.0935 ÷ (0.594 + 0.78) = 0.068 mm from there.
  const [h0, gx, gy] = slopeAt(pattern, x0, y0, 1e-6);
  const seen = [];
  for (let turn = 0; turn < 36; turn += 1) {
    const [dx, dy] = [Math.cos((turn * Math.PI) / 18), Math.sin((turn * Math.PI) / 18)];
    const isPlane = (r) => Math.abs(pattern.at(x0 + r * dx, y0 + r * dy).height - (h0 + r * (gx * dx + gy * dy))) < 1e-9;
    let [low, high] = [0, 0.45];
    for (let k = 0; k < 40; k += 1) {
      const middle = (low + high) / 2;
      if (isPlane(middle)) low = middle;
      else high = middle;
    }
    const [x, y] = [x0 + (high + 2e-4) * dx, y0 + (high + 2e-4) * dy];
    const [h, sx, sy] = slopeAt(pattern, x, y, 1e-6);
    // Past the edge of the plane a flank goes down: one of its own, or now and then one of a neighbour that lies higher.
    if (sx * dx + sy * dy > 0 || Math.abs(Math.hypot(sx, sy) - FLANK) > 1e-4) continue;
    if (seen.some((flank) => Math.hypot(flank.sx - sx, flank.sy - sy) < 1e-3)) continue;
    // A flank says how far away the middle (u, v) of its facet is, seen from the place in the grid: it has come down to h from 0.2635 − lowered
    // over the middle, so sx·(x − u) + sy·(y − v) = h − (0.2635 − lowered).
    seen.push({ sx, sy, to: sx * (x - x0) + sy * (y - y0) - (h - (TIP - LOWERED)) });
  }
  // Its own flanks have one middle, the others do not. Two flanks give a middle; the one on which most agree, near its place, is that of the facet.
  let best = { flanks: [] };
  for (const a of seen) {
    for (const b of seen) {
      const cross = a.sx * b.sy - a.sy * b.sx;
      if (cross < 0.3) continue;
      const [u, v] = [(a.to * b.sy - b.to * a.sy) / cross, (b.to * a.sx - a.to * b.sx) / cross];
      const flanks = seen.filter((flank) => Math.abs(flank.sx * u + flank.sy * v - flank.to) < 1e-4);
      if (Math.hypot(u, v) < 0.07 && flanks.length > best.flanks.length) best = { u, v, flanks };
    }
  }
  const { u, v, flanks } = best;
  assert.ok(flanks.length >= 3, `${name} ${flanks.length} flanks with one middle`);
  // Six flanks 60 degrees apart.
  const angles = flanks.map(({ sx, sy }) => ((Math.atan2(-sy, -sx) * 180) / Math.PI + 360) % 60);
  for (const angle of angles) near(((angle - angles[0] + 90) % 60) - 30, 0, 0.02, `${name} the angle between two flanks`);
  near(h0 + gx * u + gy * v, HIGH - LOWERED, 1e-4, `${name} its middle:`);
  return { cx: x0 + u, cy: y0 + v, gx, gy, angle: (angles[0] * Math.PI) / 180, move: [u / p, v / ROW] };
}

/** The height of a facet at a place, from the table. */
function facetHeight({ cx, cy, gx, gy, angle }, x, y, round) {
  const [u, v] = [wrapped(x - cx, round), y - cy];
  let height = HIGH + gx * u + gy * v;
  for (let k = 0; k < 6; k += 1) height = Math.min(height, TIP - FLANK * (u * Math.cos(angle + (k * Math.PI) / 3) + v * Math.sin(angle + (k * Math.PI) / 3)));
  return height - LOWERED;
}

test('every facet is a plane with six flanks of 0.78, slopes by up to 0.42 both ways, and lies where the grid has it, to 8 %', () => {
  near(LOWERED, 0.21375, 5e-6);
  const pattern = sparkle();
  // 66.288 ÷ 0.62 = 106.9
  assert.equal(pattern.number, 107);
  const p = ROUND / 107;
  const facets = [];
  for (let row = -5; row <= 5; row += 1) for (let place = 0; place < 107; place += 1) facets.push({ row, place, ...facetAt(pattern, p, row, place) });
  const within = (name, list, most) => {
    const [low, high] = [Math.min(...list), Math.max(...list)];
    assert.ok(low >= -most - 1e-3 * most && high <= most + 1e-3 * most, `${name}: from ${low} to ${high}`);
    // Both ways and by all of it, and no way is favoured.
    assert.ok(low < -0.97 * most && high > 0.97 * most, `${name}: only from ${low} to ${high}`);
    near(list.reduce((sum, one) => sum + one, 0) / list.length, 0, 0.06 * most, `${name}, on average:`);
  };
  within('the slope along the band', facets.map(({ gx }) => gx), 0.42);
  within('the slope across', facets.map(({ gy }) => gy), 0.42);
  within('moved along the band', facets.map(({ move }) => move[0]), 0.08);
  within('moved across', facets.map(({ move }) => move[1]), 0.08);
  // The flanks stand another way on every facet: over the 60 degrees after which they are the same again.
  const tenths = new Set(facets.map(({ angle }) => Math.floor((angle * 180) / Math.PI / 6)));
  assert.equal(tenths.size, 10, `${[...tenths]}`);

  // "The highest one counts": at every place the height is that of the highest facet, worked out from the table.
  const random = randomSource(6);
  for (let k = 0; k < 6000; k += 1) {
    const [x, y] = [random.next() * ROUND, (random.next() - 0.5) * 4.2];
    const highest = facets.reduce((high, facet) => (Math.abs(facet.cy - y) < 0.8 ? Math.max(high, facetHeight(facet, x, y, ROUND)) : high), -Infinity);
    near(pattern.at(x, y).height, highest, 1e-5, `at ${x}, ${y}:`);
  }
});

test('however a facet is moved and turned, it stays under the plain band, and the valley between three of them is at most 0.27 mm deep', () => {
  // The highest: a facet that slopes as far as it can, with a corner of its six flanks straight up the slope (LOWERED). Turned any other way it is lower.
  for (let turn = 0; turn < 60; turn += 1) {
    const facet = { cx: 0, cy: 0, gx: SLOPE, gy: SLOPE, angle: (turn * Math.PI) / 180 };
    for (let r = 0; r < 0.3; r += 0.0005) {
      for (const at of [40, 45, 50]) assert.ok(facetHeight(facet, r * Math.cos((at * Math.PI) / 180), r * Math.sin((at * Math.PI) / 180), 1e9) < 1e-9);
    }
  }
  // The deepest: three neighbours, each moved 8 % away from the valley, and each with its plane or one of its flanks sloping down straight to it.
  // Round the smallest ring (14.0 × 1.5 mm) lie 86 facets on 53.407 mm: 0.6210 apart.
  const p = roundOf(14, 1.5) / 86;
  const lowest = (x, y) => Math.max(...[[0, 0], [p, 0], [p / 2, ROW], [p / 2, -ROW]].map(([cx, cy]) => {
    const [u, v] = [Math.abs(x - cx) + 0.08 * p, Math.abs(y - cy) + 0.08 * ROW];
    return Math.min(HIGH - SLOPE * (u + v), TIP - FLANK * Math.hypot(u, v));
  })) - LOWERED;
  let deepest = 0;
  for (let x = 0; x <= p; x += 0.002) for (let y = 0; y <= ROW; y += 0.002) deepest = Math.min(deepest, lowest(x, y));
  assert.ok(deepest > -0.27 && deepest < -0.26, `${deepest}`);
});

// ── Both ────────────────────────────────────────────────────────────────────

test('on every size a whole number of dents or facets goes round, and the pattern closes', () => {
  for (const diameter of SIZES) {
    for (const thickness of [1.5, 1.8, 3]) {
      const round = roundOf(diameter, thickness);
      for (const [pattern, apart] of [[sparkle(round), 0.62], ...[1, 1.05, 1.25, 1.6].map((m) => [hammered(m, round), m])]) {
        assert.equal(pattern.number, Math.round(round / apart), `${apart} at ${diameter}`);
        // As far on as the ring is round it is the same again, and halfway at the bottom it meets itself.
        for (let k = 0; k < 40; k += 1) {
          const [x, y] = [(k * 7.3) % round, ((k * 1.7) % 5) - 2.5];
          near(pattern.at(x - round, y).height, pattern.at(x, y).height, 1e-9, `${apart} at ${diameter}, ${x}, ${y}:`);
          near(pattern.at(round / 2 + 1e-9, y).height, pattern.at(round / 2 - 1e-9, y).height, 1e-7, `${apart} at ${diameter}, the bottom, ${y}:`);
        }
      }
    }
  }
});

test('nothing stands above the plain band, and nothing is deeper than 0.12 or 0.3 mm, on every size', () => {
  for (const diameter of SIZES) {
    const round = roundOf(diameter, 1.8);
    for (const [pattern, deepest, usual] of [[sparkle(round), 0.3, 0.2], [hammered(1, round), 0.12, 0.119], [hammered(1.6, round), 0.12, 0.119]]) {
      let [low, high] = [0, -1];
      for (let x = 0; x < round; x += 0.083) {
        for (let y = -2.9; y < 2.9; y += 0.083) {
          const { height } = pattern.at(x, y);
          if (height < low) low = height;
          if (height > high) high = height;
        }
      }
      assert.ok(high <= 0 && low >= -deepest, `at ${diameter}: from ${low} to ${high}`);
      // It uses that room: the ridges reach the plain band, or nearly, and the valleys go most of the way down.
      assert.ok(high > -0.02 && low < -usual, `at ${diameter}: only from ${low} to ${high}`);
    }
  }
});

test('the random part is fixed: the same every time, and a ring of another size has the same dents and facets from its top on, both ways', () => {
  for (const [make, row] of [[(round) => hammered(1.25, round), 0.86 * 1.25], [(round) => sparkle(round), 0.5]]) {
    const [one, again] = [make(ROUND), make(ROUND)];
    for (let k = 0; k < 500; k += 1) assert.equal(one.at(k * 0.131, (k % 50) / 10 - 2.5).height, again.at(k * 0.131, (k % 50) / 10 - 2.5).height);
    // Three sizes further. Place and row name a dent, counted from the top, so what stretches is only the way between them.
    const larger = make(roundOf(20.5, 1.8));
    const [p, q] = [ROUND / one.number, roundOf(20.5, 1.8) / larger.number];
    for (let k = -200; k <= 200; k += 1) {
      const [turns, y] = [k / 20, ((k + 200) % 40) / 10 - 2];
      near(larger.at(turns * q, y).height, one.at(turns * p, y).height, 0.012, `${turns} places from the top, ${y}:`);
    }
    // Two places, two rows, or the two sides of the top are not alike.
    let same = 0;
    for (let k = 0; k < 200; k += 1) if (Math.abs(one.at((k + 0.4) * p, 0.1).height - one.at((k + 1.4) * p, 0.1).height) < 1e-6 || Math.abs(one.at(k * p, 0).height - one.at(-k * p, 0).height) < 1e-6) same += 1;
    assert.ok(same < 6, `${same} are the same`); // of the dents a few are at 0 both times
    // Nor are the rows on either side of the middle, or the one that lies two rows further.
    for (const other of [-1, 3]) {
      const alike = Array.from({ length: one.number }, (_, k) => (k + 0.5) * p).filter((x) => Math.abs(one.at(x, row).height - one.at(x, other * row).height) < 1e-6);
      assert.ok(alike.length < 6, `${alike.length} in row 1 are as in row ${other}`);
    }
  }
});

test('the chance of a dent or a facet comes from its row and its place, by whole numbers that never change: a design keeps its look', () => {
  // Written out with numbers as large as they get, so without the 32 bits of the code: the row and the place are mixed into a seed, and
  // mulberry32 gives a number from 0 to 1 every time it is asked.
  const [BITS, WHOLE] = [0xFFFFFFFFn, 2 ** 32];
  const chanceOf = (row, place) => {
    let state = ((BigInt(row) * 0x9E3779B1n) ^ (BigInt(place) * 0x85EBCA6Bn)) & BITS;
    return () => {
      state = (state + 0x6D2B79F5n) & BITS;
      let t = ((state ^ (state >> 15n)) * (state | 1n)) & BITS;
      t ^= (t + (((t ^ (t >> 7n)) * (t | 61n)) & BITS)) & BITS;
      return Number((t ^ (t >> 14n)) & BITS) / WHOLE;
    };
  };
  const both = (next) => 2 * next() - 1;
  // Places are counted from the top of the ring, both ways: of 53 dents 27 on one side, number 0 to 26, and 26 on the other, number -1 to -26.
  const fromTop = (place, number) => (2 * place < number ? place : place - number);

  const pattern = hammered();
  const p = ROUND / pattern.number;
  const { dents } = dentsOf(pattern, 1.25, ROUND, 2.6);
  assert.ok(dents.length > 200);
  for (const { x, y, k, row, place } of dents) {
    const next = chanceOf(row, fromTop(place, pattern.number));
    near(wrapped(x - (place + Math.abs(row % 2) / 2) * p, ROUND) / p, 0.35 * both(next), 1e-3, `dent ${place} of row ${row}, along the band:`);
    near(y / (0.86 * 1.25) - row, 0.35 * both(next), 1e-3, `dent ${place} of row ${row}, across:`);
    near(k, 0.8 + 0.5 * next(), 1e-3, `dent ${place} of row ${row}, k:`);
  }

  const facets = sparkle();
  for (let row = -3; row <= 3; row += 1) {
    for (let place = 0; place < facets.number; place += 1) {
      const next = chanceOf(row, fromTop(place, facets.number));
      const { move, gx, gy, angle } = facetAt(facets, ROUND / facets.number, row, place);
      near(move[0], 0.08 * both(next), 1e-3, `facet ${place} of row ${row}, along the band:`);
      near(move[1], 0.08 * both(next), 1e-3, `facet ${place} of row ${row}, across:`);
      near(gx, 0.42 * both(next), 1e-5, `facet ${place} of row ${row}, its slope along the band:`);
      near(gy, 0.42 * both(next), 1e-5, `facet ${place} of row ${row}, its slope across:`);
      near((((angle * 180) / Math.PI - 360 * next() + 390) % 60) - 30, 0, 0.02, `facet ${place} of row ${row}, how its flanks are turned:`);
    }
  }
});

test('the slope it gives beside a height is the slope of the heights, and a facet has one all over', () => {
  for (const pattern of [hammered(), sparkle()]) {
    let [held, planes] = [0, 0];
    for (let k = 0; k < 4000; k += 1) {
      const [x, y] = [k * 0.0161, (k % 97) / 20 - 2.4];
      const { along, across, facet } = structuredClone(pattern.at(x, y)); // it fills the same object every time
      const [, sx, sy] = slopeAt(pattern, x, y);
      const isRidge = Math.abs(pattern.at(x + 2e-5, y).height + pattern.at(x - 2e-5, y).height - 2 * pattern.at(x, y).height) > 1e-8 || Math.abs(pattern.at(x, y + 2e-5).height + pattern.at(x, y - 2e-5).height - 2 * pattern.at(x, y).height) > 1e-8;
      if (isRidge) continue;
      near(along, sx, 1e-4, `along the band at ${x}, ${y}:`);
      near(across, sy, 1e-4, `across at ${x}, ${y}:`);
      held += 1;
      if (!facet) continue;
      // How far the place lies from the middle of its facet: a little further on, on the same facet, that much more, and the slope is the same.
      const on = pattern.at(x + 1e-4, y + 2e-4);
      if (on.along === along && on.across === across) {
        near(on.facet.u, facet.u + 1e-4, 1e-9);
        near(on.facet.v, facet.v + 2e-4, 1e-9);
        planes += 1;
      }
    }
    assert.ok(held > 3800, `${held}`);
    assert.ok(pattern.number === 107 ? planes > 3500 : planes === 0, `${planes}`); // a dent is hollow: its light follows the hollow
  }
});

test('every figure of the table is read from the library', () => {
  const tuned = (id, change) => {
    const other = copyOf(library);
    change(other.details.surface.find((choice) => choice.id === id));
    return other;
  };
  const deep = hammered(1.25, ROUND, 4, tuned('hammered', (choice) => { choice.depth = 0.2; }));
  const { dents } = dentsOf(hammered(), 1.25, ROUND, 2);
  for (const { x, y } of dents.slice(0, 20)) near(deep.at(x, y).height, -0.2, 1e-6);
  const straight = hammered(1.25, ROUND, 4, tuned('hammered', (choice) => { choice.move = 0; }));
  for (let place = 0; place < straight.number; place += 1) near(straight.at((place + 0.5) * (ROUND / straight.number), 0.86 * 1.25).height, -0.12, 1e-9);
  const rows = hammered(1.25, ROUND, 4, tuned('hammered', (choice) => { Object.assign(choice, { move: 0, across: 0.7 }); }));
  near(rows.at(0, 2 * 0.7 * 1.25).height, -0.12, 1e-9);
  // With k always 1, and nothing moved: at half a mark along the band, −0.12 × 0.25.
  const even = hammered(1.25, ROUND, 4, tuned('hammered', (choice) => { Object.assign(choice, { move: 0, k: { min: 1, max: 1 } }); }));
  near(even.at(0.625, 0).height, -0.03, 2e-4);
  const flatter = hammered(1.25, ROUND, 4, tuned('hammered', (choice) => { Object.assign(choice, { move: 0, k: { min: 1, max: 1 }, fall: 2 }); }));
  near(flatter.at(0.625, 0).height, -0.06, 2e-4);

  // Level facets, not moved: nothing slopes, so nothing has to be lowered by more than their own height.
  const level = sparkle(ROUND, 3, tuned('sparkle', (choice) => { Object.assign(choice, { move: 0, slope: 0 }); }));
  for (let place = 0; place < 107; place += 1) near(level.at((place * ROUND) / 107, 0).height, 0, 1e-12);
  const higher = sparkle(ROUND, 3, tuned('sparkle', (choice) => { Object.assign(choice, { move: 0, slope: 0, height: 0.2, tip: 0.2 }); }));
  // Without a level part it is a tip with six flanks: 0.1 from the middle it lies 0.078 × cos of at most 30 degrees lower.
  for (let turn = 0; turn < 12; turn += 1) {
    const { height } = higher.at(0.1 * Math.cos(turn), 0.1 * Math.sin(turn));
    assert.ok(height <= -0.0675 + 1e-6 && height >= -0.078 - 1e-6, `${height}`);
  }
  const steep = sparkle(ROUND, 3, tuned('sparkle', (choice) => { Object.assign(choice, { move: 0, slope: 0, flank: 1 }); }));
  near(slopeAt(steep, 0.2, 0.02, 1e-6).slice(1).reduce((sum, one) => Math.hypot(sum, one), 0), 1, 1e-4);
  assert.equal(sparkle(ROUND, 3, tuned('sparkle', (choice) => { choice.apart = 0.9; })).number, 74); // 66.288 ÷ 0.9 = 73.7
  const wide = sparkle(ROUND, 3, tuned('sparkle', (choice) => { Object.assign(choice, { move: 0, slope: 0, rows: 0.7 }); }));
  near(wide.at(0, 1.4).height, 0, 1e-12);
  // "No point lies more than 0.3 mm deep", also with facets that lie so far apart that the valley between them would.
  const apart = sparkle(ROUND, 3, tuned('sparkle', (choice) => { Object.assign(choice, { apart: 1.2, rows: 1 }); }));
  let low = 0;
  for (let x = 0; x < ROUND; x += 0.05) for (let y = -2; y < 2; y += 0.05) low = Math.min(low, apart.at(x, y).height);
  assert.equal(low, -0.3);
});

// ── One dent or facet by itself ─────────────────────────────────────────────

test('a place knows which dent, plane or flank it lies on, and that goes on past its borders in the same shape', () => {
  const random = randomSource(7);
  for (const [name, pattern] of [['hammered 1', hammered(1)], ['hammered 1.6', hammered(1.6)], ['sparkle', sparkle()]]) {
    const seen = new Set();
    for (let n = 0; n < 4000; n += 1) {
      const [x, y] = [random.next() * ROUND, (random.next() - 0.5) * 5];
      const { height, along, across, face } = pattern.at(x, y);
      seen.add(face);
      // On the spot it is the surface itself.
      const here = structuredClone(pattern.on(face, x, y));
      near(here.height, height, 1e-12, `${name}, at ${x}, ${y}:`);
      near(Math.hypot(here.along - along, here.across - across), 0, 1e-12, `${name}, the slopes at ${x}, ${y}:`);
      near(here.over, 0, 1e-12, `${name}, over its own facet at ${x}, ${y}:`);
      // Somewhere else, up to 0.7 mm away and past any border: a plane goes on by its slopes, and a dent also by 0.36 k r² ÷ m².
      const [dx, dy] = [random.next() - 0.5, random.next() - 0.5];
      const there = pattern.on(face, x + dx, y + dy);
      near(there.height, height + along * dx + across * dy + here.bend * (dx ** 2 + dy ** 2), 1e-12, `${name}, ${dx}, ${dy} from ${x}, ${y}:`);
      const bends = name === 'sparkle' || face === -1 ? [0, 0] : [0.36 * 0.8, 0.36 * 1.3].map((bend) => bend / (name === 'hammered 1' ? 1 : 1.6 ** 2));
      assert.ok(there.bend >= bends[0] - 1e-9 && there.bend <= bends[1] + 1e-9, `${name}: it bends by ${there.bend}, not from ${bends[0]} to ${bends[1]}`);
      // The same once more round the ring.
      near(pattern.on(face, x + dx + ROUND, y + dy).height, there.height, 1e-9, `${name}, a round further:`);
    }
    // 66.288 × 5 mm hold some 530 dents of 0.86 mm² or 120 of 2.2 mm², and where the band is flat between them is one more; facets have seven faces each.
    assert.ok(seen.size > { 'hammered 1': 300, 'hammered 1.6': 100, sparkle: 1500 }[name], `${name}: ${seen.size} faces`);
  }
});

test('a plane ends at its own flanks: how far it lies above its facet past them is what "over" gives', () => {
  const pattern = sparkle();
  const random = randomSource(8);
  let [under, past] = [0, 0];
  for (let n = 0; n < 4000; n += 1) {
    const [x, y] = [random.next() * ROUND, (random.next() - 0.5) * 5];
    const { face } = pattern.at(x, y);
    if (face === -1) continue; // the floor
    // A facet has its plane and six flanks, with numbers one after the other: it is the lowest of the seven.
    const plane = face - (face % 10);
    const [px, py] = [x + random.next() - 0.5, y + random.next() - 0.5];
    const faces = [0, 1, 2, 3, 4, 5, 6].map((k) => structuredClone(pattern.on(plane + k, px, py)));
    const lowest = Math.min(...faces.map(({ height }) => height));
    faces.forEach(({ height, over }, k) => near(over, height - lowest, 1e-12, `face ${k} at ${px}, ${py}:`));
    // The surface is the highest of all facets, so it lies nowhere under this one.
    assert.ok(pattern.at(px, py).height >= lowest - 1e-12, `the facet stands above the surface at ${px}, ${py}`);
    if (faces[0].height === lowest) under += 1;
    else past += 1;
  }
  assert.ok(under > 200 && past > 1000, `${under} on the plane, ${past} past it`);
});
