// The borders of dents and facets in a mesh at rest (design document, section 33, "The grid"): its triangles follow them. Here that is held
// on a piece of the sheet that a pattern is worked out on, where everything can be counted. Rings are in test/borders-ring.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { hammered, sparkle } from './helpers/pattern.js';
import { ANY, followBorders } from '../core/borders.js';
import { patternOf } from '../core/pattern.js';

const library = loadLibrary();
const { borders } = library.rules.relief;
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);
const APART = { sparkle: 0.06, hammered: 0.1 };
const SURFACES = [sparkle(), hammered(1), hammered(1.25), hammered(1.6)];

const ROUND = 62.4; // mm: 1040 cells of sparkle and 624 of hammering, so that the sheet closes
const TALL = 3.6; // mm across, the middle in the middle

/**
 * A piece of the sheet as a grid whose points follow the borders: `wide` mm of it, or all the way round. In its first and its last rows,
 * as many as `out`, the pattern has run out.
 * @returns {object} what followBorders gives, with `cells`, the corners of the triangles of all cells, three by three
 */
function sheet(surface, { wide = ROUND, most = 1e5, out = 1, rules = borders } = {}) {
  const step = APART[surface.type];
  const isClosed = wide === ROUND;
  const [columns, along] = [Math.round(wide / step) + (isClosed ? 0 : 1), Math.round(TALL / step) + 1];
  const pattern = patternOf(surface, ROUND, 3, library);
  const across = Float64Array.from({ length: along }, (_, v) => TALL / 2 - v * step);
  const size = columns * along;
  const isOut = (v) => v < out || v >= along - out;
  const faces = Int32Array.from({ length: size }, (_, p) => (isOut(p % along) ? ANY : pattern.at(Math.floor(p / along) * step, across[p % along]).face));
  // The metal is a flat band here: the place across is the one along the finger, and "up" leads that way.
  const places = Float64Array.from({ length: 2 * (size + most) }, (_, k) => (k % 2 || k >= 2 * size ? 0 : across[(k / 2) % along]));
  const ups = Float64Array.from({ length: 2 * along }, (_, k) => (k % 2 ? 0 : 1));
  const found = followBorders(pattern, { faces, across, from: 0, step, isClosed, most }, { places, ups, lay: (p, { y }) => { places[2 * p] = y[p]; } }, rules);
  const cells = [];
  let next = 0;
  for (let u = 0; u < (isClosed ? columns : columns - 1); u += 1) {
    for (let v = 0; v < along - 1; v += 1) {
      const [a, c] = [u * along + v, ((u + 1) % columns) * along + v];
      if (found.counts[a]) for (let k = 0; k < found.counts[a]; k += 1) cells.push(found.corners[next++]);
      else cells.push(a, c + 1, c, a, a + 1, c + 1);
    }
  }
  /** From p to q along the sheet, the short way round. */
  const over = (p, q) => { const far = found.x[q] - found.x[p]; return isClosed ? far - ROUND * Math.round(far / ROUND) : far; };
  return { ...found, pattern, across, faces, along, columns, size, step, cells, over };
}

test('a point goes to a border in its own part of the sheet, which ends short of halfway to its neighbours', () => {
  for (const surface of SURFACES) {
    const { x, y, kin, size, along, step, across, columns } = sheet(surface);
    let [moved, corners] = [0, 0];
    for (let p = 0; p < size; p += 1) {
      const [u, v] = [Math.floor(p / along), p % along];
      const [dx, dy] = [x[p] - u * step, y[p] - across[v]];
      if (!(Math.max(Math.abs(dx), Math.abs(dy)) <= 0.49 * step + 1e-12)) assert.fail(`${JSON.stringify(surface)}, point ${v} of column ${u} went ${dx}, ${dy}`);
      if (dx || dy) moved += 1;
      if (kin[3 * p + 2] > ANY) corners += 1;
    }
    // Halfway to the neighbours on every side the parts together are the whole sheet, so about as many points move as there are parts that a
    // border runs through. The least there can be: a facet is 0.62 by 0.5 mm, 10 by 8 cells, and its plane alone ends 0.0935 / 0.78 = 0.12 mm,
    // two cells, short of its tip on every side.
    assert.ok(moved > (surface.type === 'sparkle' ? 0.4 : 0.1) * columns * along, `${JSON.stringify(surface)}: ${moved} of ${size} points moved`);
    assert.ok(corners > 100, `${JSON.stringify(surface)}: ${corners} points on a corner`);
  }
});

test('where a point lies on a border the surface has another slope on either side of it', () => {
  for (const surface of SURFACES) {
    const { x, y, kin, count, pattern } = sheet(surface, { wide: 12 });
    let [borderline, corners] = [0, 0];
    for (let p = 0; p < count; p += 1) {
      const own = [0, 1, 2].map((k) => kin[3 * p + k]).filter((face) => face > ANY);
      if (own.length < 2) continue;
      const { height } = pattern.at(x[p], y[p]);
      const name = `${JSON.stringify(surface)}, beside ${x[p]}, ${y[p]}:`;
      // A tenth of a micrometre away, all the way round: as many different slopes as faces meet, and none jumps.
      const slopes = new Set();
      for (let turn = 0; turn < 64; turn += 1) {
        const there = pattern.at(x[p] + 1e-4 * Math.cos((turn * Math.PI) / 32), y[p] + 1e-4 * Math.sin((turn * Math.PI) / 32));
        near(there.height, height, 1e-4 * 0.8, name);
        slopes.add(surface.type === 'sparkle' ? `${there.along} ${there.across}` : there.face);
      }
      if (own.length === 3 && slopes.size >= 3) corners += 1;
      if (own.length === 2 && slopes.size >= 2) borderline += 1;
      assert.ok(slopes.size >= 2, `${name} no border of ${own}`);
    }
    assert.ok(borderline > 300 && corners > 20, `${JSON.stringify(surface)}: ${borderline} on a border, ${corners} on a corner`);
  }
});

test('a point that moved or was added lies on the surface: never above it, so never above the metal', () => {
  for (const surface of SURFACES) {
    const { x, y, kin, size, count, pattern } = sheet(surface, { wide: 12 });
    let [added, off] = [0, 0];
    for (let p = 0; p < count; p += 1) {
      if (kin[3 * p + 1] <= ANY) continue;
      // The height of the first of its faces, which is the one it gets on the metal, and that of the surface at the same place.
      const own = pattern.on(kin[3 * p], x[p], y[p]).height;
      off = Math.max(off, Math.abs(own - pattern.at(x[p], y[p]).height));
      if (p >= size) added += 1;
    }
    assert.ok(added > 5, `${JSON.stringify(surface)}: ${added} points added`);
    // Two faces count as equally high from 0.000000001 mm.
    assert.ok(off < 3e-9, `${JSON.stringify(surface)}: a point lies ${off} mm off the surface`);
  }
});

test('the triangles lie side by side over all of the sheet: none is turned over, none is empty, and every side has two', () => {
  for (const surface of SURFACES) {
    for (const wide of [ROUND, 12]) {
      for (const most of wide === ROUND ? [1e5] : [1e5, 40, 0]) {
        const { cells, x, y, over, count, size, along, columns, step } = sheet(surface, { wide, most });
        const name = `${JSON.stringify(surface)}, ${wide} mm, at most ${most} more:`;
        assert.ok(count - size <= most, `${name} ${count - size} points added`);
        // Two triangles for every cell, and two for every point more.
        const number = (wide === ROUND ? columns : columns - 1) * (along - 1);
        assert.equal(cells.length / 3, 2 * number + 2 * (count - size), name);
        let [sum, least] = [0, Infinity];
        const sides = new Set();
        for (let t = 0; t < cells.length; t += 3) {
          const [a, b, c] = [cells[t], cells[t + 1], cells[t + 2]];
          const twice = over(a, b) * (y[c] - y[a]) - over(a, c) * (y[b] - y[a]);
          sum += twice / 2;
          least = Math.min(least, twice / 2);
          for (const [p, q] of [[a, b], [b, c], [c, a]]) {
            assert.ok(!sides.has(p * count + q), `${name} a side twice`);
            sides.add(p * count + q);
          }
        }
        // As large together as the sheet, and each larger than nothing: so nowhere do two lie over each other. Of a cell of 0.06 × 0.06 mm the
        // smallest is a thousandth.
        near(sum, wide * TALL, 1e-9 * number, `${name} mm²:`);
        assert.ok(least > step ** 2 / 1000, `${name} a triangle of ${least} mm²`);
        const rim = [...sides].filter((key) => !sides.has((key % count) * count + Math.floor(key / count))).length;
        // Only at the rim does a side have one triangle, and there no point was added.
        assert.equal(rim, wide === ROUND ? 2 * columns : 2 * (columns - 1) + 2 * (along - 1), `${name} sides at the rim`);
      }
    }
  }
});

/** The share of a sheet where a triangle that is shown flat looks more than 10 degrees another way than the surface under it. The rows at the rim, where the pattern has run out, do not count. */
function wrongOf({ cells, x, y, over, pattern, step }) {
  let [wrong, all] = [0, 0];
  const height = (p) => pattern.at(x[p], y[p]).height;
  for (let t = 0; t < cells.length; t += 3) {
    const [a, b, c] = [cells[t], cells[t + 1], cells[t + 2]];
    if ([a, b, c].some((p) => Math.abs(y[p]) > TALL / 2 - 1.4 * step)) continue;
    const [bx, by, bh, cx, cy, ch] = [over(a, b), y[b] - y[a], height(b) - height(a), over(a, c), y[c] - y[a], height(c) - height(a)];
    const twice = bx * cy - by * cx;
    const [rise, up] = [(bh * cy - by * ch) / twice, (bx * ch - bh * cx) / twice];
    // In the middles of its four quarters.
    for (const [p, q] of [[1 / 3, 1 / 3], [2 / 3, 1 / 6], [1 / 6, 2 / 3], [1 / 6, 1 / 6]]) {
      const { along, across } = pattern.at(x[a] + p * bx + q * cx, y[a] + p * by + q * cy);
      const cosine = (1 + rise * along + up * across) / Math.sqrt((1 + rise ** 2 + up ** 2) * (1 + along ** 2 + across ** 2));
      if (cosine < Math.cos(Math.PI / 18)) wrong += twice / 8;
      all += twice / 8;
    }
  }
  return wrong / all;
}

test('hardly a triangle runs across a border: shown flat, the sheet looks as the table of section 33 has it', () => {
  // How much more points may cost: the owner asked for "a small triangle increase".
  for (const [surface, more] of [[sparkle(), 0.06], [hammered(1), 0.02], [hammered(1.25), 0.02], [hammered(1.6), 0.02]]) {
    const name = JSON.stringify(surface);
    const followed = sheet(surface);
    assert.ok(followed.count - followed.size < more * followed.size, `${name}: ${followed.count - followed.size} points more on ${followed.size}`);
    const share = wrongOf(followed);
    assert.ok(share < 0.0015, `${name}: ${(100 * share).toFixed(2)} % looks another way`);
    // The same without a point more, and a grid that stays where it is: with that, one cell in four of sparkle lies across a border.
    const moved = wrongOf(sheet(surface, { most: 0 }));
    const stays = wrongOf(sheet(surface, { most: 0, rules: { ...borders, box: 0 } }));
    assert.ok(share < moved / 4 && moved < stays / 5, `${name}: ${share}, ${moved} without points more, ${stays} on the grid`);
  }
});

test('where a pattern has run out, or a point is held back, nothing moves, and no point is added beside it', () => {
  const { x, y, kin, home, count, size, along, step, across } = sheet(sparkle(), { out: 5 });
  for (let p = 0; p < size; p += 1) {
    const v = p % along;
    if (v >= 5 && v < along - 5) continue;
    assert.deepEqual([x[p], y[p]], [Math.floor(p / along) * step, across[v]]);
  }
  // The first row with a pattern can go halfway to the last one without. Whatever is added stands in or beyond it, and not on the way between the two.
  for (let p = size; p < count; p += 1) {
    assert.ok(y[p] < across[4] - step / 2 && y[p] > across[along - 5] + step / 2 && kin[3 * p] > ANY && home[p] >= 4, `a point at ${y[p]}, beside ${across[4]}`);
  }
});

test('a triangle lies on the face that its corners share, whichever comes first, and a corner without a pattern leaves that to the others', () => {
  for (const surface of SURFACES) {
    const { corners, kin, faceOf } = sheet(surface, { wide: 12, out: 3 });
    let beside = 0;
    for (let t = 0; t < corners.length; t += 3) {
      const three = [corners[t], corners[t + 1], corners[t + 2]];
      const own = three.filter((p) => kin[3 * p] !== ANY).map((p) => [0, 1, 2].map((k) => kin[3 * p + k]).filter((face) => face > ANY));
      if (own.length === 0) continue;
      const shared = own[0].filter((face) => own.every((faces) => faces.includes(face)));
      const face = faceOf(...three);
      assert.ok(shared.length ? shared.includes(face) : face <= ANY, `${JSON.stringify(surface)}: ${face} for ${JSON.stringify(own)}`);
      if (own.length < 3) beside += 1;
    }
    assert.ok(beside > 100, `${JSON.stringify(surface)}: ${beside} triangles beside where it has run out`);
  }
});

test('the first and the last column of a ring that is cut open stay as they are', () => {
  const { x, y, cells, size, along, columns, step, across } = sheet(sparkle(), { wide: 12 });
  for (const u of [0, columns - 1]) for (let v = 0; v < along; v += 1) assert.deepEqual([x[u * along + v], y[u * along + v]], [u * step, across[v]]);
  // Nor is there a point more on them: each of their sides belongs to one triangle.
  const own = new Set();
  for (let t = 0; t < cells.length; t += 3) for (let k = 0; k < 3; k += 1) own.add(`${cells[t + k]} ${cells[t + ((k + 1) % 3)]}`);
  for (let v = 0; v < along - 1; v += 1) assert.ok(own.has(`${v} ${v + 1}`) && own.has(`${size - along + v + 1} ${size - along + v}`), `step ${v}`);
});
