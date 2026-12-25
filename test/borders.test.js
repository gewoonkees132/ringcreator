// The borders of dents and facets in a mesh at rest (design document, section 33, "The grid"): its triangles follow them. Here that is held
// on a piece of the sheet that a pattern is worked out on, where everything can be counted. Rings are in test/borders-ring.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { hammered, sparkle } from './helpers/pattern.js';
import { randomSource } from './helpers/random.js';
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
 * as many as `out`, the pattern has run out. `push` says how many mm further up the band than on the sheet a point lies on the metal: one that
 * was added, or one of the grid that moved.
 * @returns {object} what followBorders gives, with `cells`, the corners of the triangles of all cells, three by three, `owners`, the cell of each,
 *   and `rounds`, how many times it did everything
 */
function sheet(surface, { wide = ROUND, most = 1e5, out = 1, rules = borders, push = () => 0 } = {}) {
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
  let [first, rounds] = [NaN, 0];
  const lay = (p, { x, y }) => {
    first ||= p; // the first point that moves does so once every round
    if (p === first) rounds += 1;
    if (rounds > 9) throw new Error('there is no end to it');
    places[2 * p] = y[p] + push(x[p], y[p], p >= size);
  };
  const found = followBorders(pattern, { faces, across, from: 0, step, isClosed, most }, { places, ups, lay }, rules);
  const [cells, owners] = [[], []];
  let next = 0;
  for (let u = 0; u < (isClosed ? columns : columns - 1); u += 1) {
    for (let v = 0; v < along - 1; v += 1) {
      const [a, c] = [u * along + v, ((u + 1) % columns) * along + v];
      if (found.counts[a]) for (let k = 0; k < found.counts[a]; k += 1) cells.push(found.corners[next++]);
      else cells.push(a, c + 1, c, a, a + 1, c + 1);
      while (owners.length < cells.length / 3) owners.push(a);
    }
  }
  /** From p to q along the sheet, the short way round. */
  const over = (p, q) => { const far = found.x[q] - found.x[p]; return isClosed ? far - ROUND * Math.round(far / ROUND) : far; };
  return { ...found, pattern, across, faces, places, along, columns, size, step, cells, owners, rounds, over };
}

/** How many sides of triangles have none beside them. A side that is there twice the same way round is a fault. */
function rimOf({ cells, count }, name) {
  const sides = new Set();
  for (let k = 0; k < cells.length; k += 1) {
    const side = cells[k] * count + cells[k % 3 === 2 ? k - 2 : k + 1];
    assert.ok(!sides.has(side), `${name} a side twice`);
    sides.add(side);
  }
  return [...sides].filter((side) => !sides.has((side % count) * count + Math.floor(side / count))).length;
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
        const followed = sheet(surface, { wide, most });
        const { cells, x, y, over, count, size, along, columns, step } = followed;
        const name = `${JSON.stringify(surface)}, ${wide} mm, at most ${most} more:`;
        assert.ok(count - size <= most, `${name} ${count - size} points added`);
        // Two triangles for every cell, and two for every point more.
        const number = (wide === ROUND ? columns : columns - 1) * (along - 1);
        assert.equal(cells.length / 3, 2 * number + 2 * (count - size), name);
        let [sum, least] = [0, Infinity];
        for (let t = 0; t < cells.length; t += 3) {
          const [a, b, c] = [cells[t], cells[t + 1], cells[t + 2]];
          const twice = over(a, b) * (y[c] - y[a]) - over(a, c) * (y[b] - y[a]);
          sum += twice / 2;
          least = Math.min(least, twice / 2);
        }
        // As large together as the sheet, and each larger than nothing: so nowhere do two lie over each other. Of a cell of 0.06 × 0.06 mm the
        // smallest is a thousandth.
        near(sum, wide * TALL, 1e-9 * number, `${name} mm²:`);
        assert.ok(least > step ** 2 / 1000, `${name} a triangle of ${least} mm²`);
        // Only at the rim does a side have one triangle, and there no point was added.
        assert.equal(rimOf(followed, name), wide === ROUND ? 2 * columns : 2 * (columns - 1) + 2 * (along - 1), `${name} sides at the rim`);
      }
    }
  }
});

test('a cell is cut along the shorter of its two diagonals when both lie on one facet', () => {
  const { cells, counts, along, columns, x, y, kin, over, pattern, step } = sheet(sparkle());
  /** How far the line from p to q, which is straight, lies from the surface at most. On one facet that is nothing. */
  const off = (p, q) => Math.max(...[0.25, 0.5, 0.75].map((share) => {
    const [one, other] = [p, q].map((k) => pattern.at(x[k], y[k]).height);
    return Math.abs(pattern.at(x[p] + share * over(p, q), y[p] + share * (y[q] - y[p])).height - one - share * (other - one));
  }));
  /** How far r lies to the left of the line from p to q. */
  const leftOf = (p, q, r) => (over(p, q) * (y[r] - y[p]) - over(p, r) * (y[q] - y[p])) / Math.hypot(over(p, q), y[q] - y[p]);
  let [seen, next] = [0, 0];
  for (let cell = 0; cell < columns * along; cell += 1) {
    if (cell % along === along - 1) continue;
    const three = cells.slice(next, next + 6);
    next += counts[cell] || 6;
    const [a, b, c] = [cell, cell + 1, (cell + along) % (columns * along)];
    const d = c + 1;
    if (counts[cell] !== 6 || [a, b, c, d].some((p) => kin[3 * p] <= ANY)) continue;
    const isFalling = three.filter((p) => p === a).length === 2; // cut from a to d, and not from b to c
    const [other, one] = isFalling ? [[b, c, a, d], [a, d]] : [[a, d, c, b], [b, c]]; // with the corner to its left first
    const [long, short] = [one, other].map(([p, q]) => Math.hypot(over(p, q), y[q] - y[p]));
    if (long < short + 1e-9 || off(...other) > 1e-9 || off(...one) > 1e-9) { seen += long < short; continue; }
    // The other one is shorter and lies on a facet too: then a corner lies on the wrong side of it, or closer than 0.05 of a cell.
    const [p, q, left, right] = other;
    assert.ok(Math.min(leftOf(p, q, left), -leftOf(p, q, right)) < 0.0501 * step, `cell ${cell % along} of column ${Math.floor(cell / along)}: ${long}, and ${short} would do`);
  }
  assert.ok(seen > 1000, `${seen}`);
});

/** The points that were added to the sides of cells, by their place: for each the two cells that have it, and for each cell its points. */
function onSides({ cells, owners, x, y, size }) {
  const [having, points] = [new Map(), new Map()];
  cells.forEach((p, k) => { if (p >= size) having.set(p, (having.get(p) ?? new Set()).add(owners[Math.floor(k / 3)])); });
  const sides = new Map();
  for (const [p, own] of having) {
    if (own.size < 2) continue; // a corner of three faces inside a cell
    sides.set(`${x[p]} ${y[p]}`, [...own]);
    for (const cell of own) points.set(cell, [...(points.get(cell) ?? []), `${x[p]} ${y[p]}`]);
  }
  return { sides, points };
}

/** How many triangles are turned over on the metal, as it looks from straight above. */
function turnedOf({ cells, places, over }) {
  let turned = 0;
  for (let t = 0; t < cells.length; t += 3) {
    const [a, b, c] = [cells[t], cells[t + 1], cells[t + 2]];
    if (over(a, b) * (places[2 * c] - places[2 * a]) - over(a, c) * (places[2 * b] - places[2 * a]) <= 0) turned += 1;
  }
  return turned;
}

test('where a triangle would be turned over on the metal the sides of its cell do without points, and all others keep theirs', () => {
  const plain = sheet(sparkle(), { wide: 24 });
  const { sides, points } = onSides(plain);
  assert.equal(plain.rounds, 1);
  // Every seventh point lies two and a half cells further up or down on the metal. That is past the far side of a cell: it is one high, and the
  // points that make it lie at most half a cell from their places. So one of the two cells beside such a point cannot be cut right, or both.
  const pushed = new Set([...sides.keys()].filter((_, k) => k % 7 === 3));
  for (const way of [2.5, -2.5]) {
    const found = sheet(sparkle(), { wide: 24, push: (px, py) => (pushed.has(`${px} ${py}`) ? way * plain.step : 0) });
    assert.equal(turnedOf(found), 0, `${way} cells: triangles turned over`);
    const left = onSides(found).sides;
    for (const key of pushed) assert.ok(sides.get(key).some((cell) => points.get(cell).every((point) => !left.has(point))), `${way} cells, beside ${key}`);
    const lost = [...sides.keys()].filter((point) => !left.has(point));
    for (const point of lost) assert.ok(sides.get(point).some((cell) => points.get(cell).some((key) => pushed.has(key))), `${way} cells: ${point} is gone too`);
    assert.ok([...left.keys()].every((point) => sides.has(point)) && pushed.size > 50 && lost.length > pushed.size, `${pushed.size} pushed, ${lost.length} lost`);
  }
});

test('a triangle that stands almost upright on the metal counts as one that is turned over', () => {
  const plain = sheet(sparkle(), { wide: 24 });
  const { x, y, along, step } = plain;
  const { sides, points } = onSides(plain);
  for (const [high, isLeft] of [[0.003, false], [0.008, true]]) {
    // Where a side leans over a cell on its way down, to the right over the one on its left and the other way round, the point on it comes down until
    // it lies `high` cells above the lower side of that cell, from b to d. Then the triangle of these three is as high as that. On a real cell of
    // 0.06 mm where it lies 0.03 mm deeper than the others it stands 0.3 or 0.9 degrees from upright.
    const pushed = new Map();
    const leans = new Set();
    for (const [key, cells] of sides) {
      const [before, after] = cells.sort((p, q) => p - q);
      const lean = x[after + 1] - x[after];
      const cell = lean > 0 ? before : after;
      if (after - before !== along || points.get(cell).length > 1 || Math.abs(lean) < 0.2 * step) continue;
      leans.add(Math.sign(lean));
      const [b, d] = [cell + 1, cell + along + 1];
      const [px, py] = key.split(' ').map(Number);
      const slope = (y[d] - y[b]) / (x[d] - x[b]);
      pushed.set(key, y[b] + slope * (px - x[b]) + high * step * Math.hypot(1, slope) - py);
    }
    const left = onSides(sheet(sparkle(), { wide: 24, push: (px, py) => pushed.get(`${px} ${py}`) ?? 0 })).sides;
    assert.ok(pushed.size > 20 && leans.size === 2, `${pushed.size}`);
    for (const key of pushed.keys()) assert.equal(left.has(key), isLeft, `${high} cells high, at ${key}`);
  }
});

test('however far the added points lie from their places on the metal, in the end no triangle is turned over and every side has two', () => {
  const random = randomSource(1);
  let most = 0;
  for (const surface of SURFACES) for (const far of [1, 2.5]) {
    const by = new Map(); // how far each lies up or down: every round the same
    const push = (px, py, isAdded) => {
      if (!isAdded) return 0;
      const key = `${px} ${py}`;
      if (!by.has(key)) by.set(key, far * APART[surface.type] * (2 * random.next() - 1));
      return by.get(key);
    };
    const found = sheet(surface, { wide: 24, push });
    const { cells, count, size, along, columns } = found;
    const name = `${JSON.stringify(surface)}, up to ${far} cells:`;
    assert.equal(turnedOf(found), 0, `${name} triangles turned over`);
    assert.equal(cells.length / 3, 2 * (columns - 1) * (along - 1) + 2 * (count - size), `${name} triangles`);
    assert.equal(rimOf(found, name), 2 * (columns - 1) + 2 * (along - 1), `${name} sides at the rim`);
    most = Math.max(most, found.rounds);
  }
  assert.ok(most > 2, 'none of these had a cell that went wrong only when the one beside it had lost its points');
});

test('where the grid itself is turned over on the metal there is nothing to take away, and that is the end of it', () => {
  const plain = sheet(sparkle(), { wide: 24 });
  // The points of the grid that moved to a corner of three faces, every hundredth of them two and a half cells further up.
  const pushed = new Set(Array.from({ length: plain.size }, (_, p) => p).filter((p) => plain.kin[3 * p + 2] > ANY).filter((_, k) => k % 100 === 50).map((p) => `${plain.x[p]} ${plain.y[p]}`));
  const found = sheet(sparkle(), { wide: 24, push: (px, py, isAdded) => (!isAdded && pushed.has(`${px} ${py}`) ? 2.5 * plain.step : 0) });
  assert.ok(pushed.size > 3 && turnedOf(found) >= pushed.size && found.rounds < 4, `${pushed.size} pushed, ${turnedOf(found)} turned over, ${found.rounds} rounds`);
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
