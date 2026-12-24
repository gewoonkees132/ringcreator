// The borders of dents and facets in a mesh at rest (design document, section 33, "The grid"): its triangles follow them. First
// on a piece of the sheet that a pattern is worked out on, where everything can be counted, and then on rings, where every point has to
// lie on the shape that the table of section 33 gives. That such a ring is one closed solid is in test/helpers/pattern.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, copyOf, loadLibrary } from './helpers/library.js';
import { beads, bevel, groove, named, ringWith } from './helpers/lines.js';
import { hammered, sparkle, withoutBorders } from './helpers/pattern.js';
import { isWhole, readMesh } from './helpers/solid.js';
import { buildBand, buildCutBand, buildPicture } from '../core/band.js';
import { ANY, followBorders } from '../core/borders.js';
import { patternOf } from '../core/pattern.js';

const library = loadLibrary();
const { borders } = library.rules.relief;
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);
const APART = { sparkle: 0.06, hammered: 0.1 };
const SURFACES = [sparkle(), hammered(1), hammered(1.25), hammered(1.6)];

// ── On the sheet ────────────────────────────────────────────────────────────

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
      assert.ok(Math.max(Math.abs(dx), Math.abs(dy)) <= 0.49 * step + 1e-12, `${JSON.stringify(surface)}, point ${v} of column ${u} went ${dx}, ${dy}`);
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
      // A tenth of a micrometre away, all the way round: as many different slopes as faces meet, and none jumps.
      const slopes = new Set();
      for (let turn = 0; turn < 64; turn += 1) {
        const there = pattern.at(x[p] + 1e-4 * Math.cos((turn * Math.PI) / 32), y[p] + 1e-4 * Math.sin((turn * Math.PI) / 32));
        near(there.height, height, 1e-4 * 0.8, `${JSON.stringify(surface)}, beside ${x[p]}, ${y[p]}:`);
        slopes.add(surface.type === 'sparkle' ? `${there.along} ${there.across}` : there.face);
      }
      if (own.length === 3 && slopes.size >= 3) corners += 1;
      if (own.length === 2 && slopes.size >= 2) borderline += 1;
      assert.ok(slopes.size >= 2, `${JSON.stringify(surface)}, ${x[p]}, ${y[p]}: no border of ${own}`);
    }
    assert.ok(borderline > 300 && corners > 20, `${JSON.stringify(surface)}: ${borderline} on a border, ${corners} on a corner`);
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
  for (let p = size; p < count; p += 1) assert.ok(y[p] < across[4] + 1e-12 && y[p] > across[along - 5] - 1e-12 && kin[3 * p] > ANY && home[p] >= 4, `a point at ${y[p]}`);
});

test('the first and the last column of a ring that is cut open stay as they are', () => {
  const { x, y, cells, size, along, columns, step, across } = sheet(sparkle(), { wide: 12 });
  for (const u of [0, columns - 1]) for (let v = 0; v < along; v += 1) assert.deepEqual([x[u * along + v], y[u * along + v]], [u * step, across[v]]);
  // Nor is there a point more on them: each of their sides belongs to one triangle.
  const own = new Set();
  for (let t = 0; t < cells.length; t += 3) for (let k = 0; k < 3; k += 1) own.add(`${cells[t + k]} ${cells[t + ((k + 1) % 3)]}`);
  for (let v = 0; v < along - 1; v += 1) assert.ok(own.has(`${v} ${v + 1}`) && own.has(`${size - along + v + 1} ${size - along + v}`), `step ${v}`);
});

// ── On a ring ───────────────────────────────────────────────────────────────

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Every point of a mesh by its place: how far round from the top, how far along the finger from the middle, how far out from the inside, and its light. */
function* pointsOf(mesh, subject) {
  const { at, direction } = readMesh({ ...mesh, around: 1, along: mesh.positions.length / 3 }, subject);
  for (let p = 0; p < mesh.positions.length / 3; p += 1) yield { p, ...at(0, p), light: direction(0, p) };
}

test('wherever a point went, it lies as deep as the table says there', () => {
  // On a flat band the place on the sheet is the one along the finger, and on the arc of a court of 4.0 × 1.7 mm, 0.612 high, or a High dome of
  // 3.0 × 2.0, a half circle of 1.5, it is measured along that. A point beside the pattern lies between the rows of the grid, 0.06 or 0.1 mm
  // apart: on their straight line, which is (0.1 ÷ 2)² ÷ (2 × 1.5) = 0.0008 mm inside the arc at the most.
  for (const [band, radius, face] of [[['flat', 5, 1.8], 0, 2.3], [['court', 4, 1.7], (4 + 0.612 ** 2) / 1.224, 1.7], [['half-round', 3, 2], 1.5, 1.9]]) {
    for (const surface of [sparkle(), hammered(1), hammered(1.6)]) {
      const subject = ring(...band, { surface });
      const mesh = buildBand(subject, 'rest', library);
      const round = 2 * Math.PI * (subject.diameter / 2 + subject.thickness);
      const pattern = patternOf(surface, round, 7, library);
      let [held, added] = [0, 0];
      for (const { p, turn, x, y } of pointsOf(mesh, subject)) {
        const down = subject.thickness - radius; // the middle of the arc
        const [place, height] = radius ? [radius * Math.atan2(x, y - down), Math.hypot(x, y - down) - radius] : [x, y - subject.thickness];
        if (y < subject.thickness / 2 || Math.abs(place) > face) continue;
        near(height, pattern.at(turn * round, place).height, radius ? 1e-3 : 1e-5, `${named(subject)}, ${turn} from the top, ${place} from the middle:`);
        held += 1;
        if (p >= mesh.around * mesh.along) added += 1;
      }
      assert.ok(held > 15_000 && added > 50, `${named(subject)}: ${held} points, ${added} of them added`);
    }
  }
});

test('a pattern runs out along its borders too: a point between two rows has the share of its own place', () => {
  // Beside a bevel of 0.8 on a flat band of 5.0 mm the pattern begins at 1.62 from the middle and is whole at 1.47.
  for (const surface of [sparkle(), hammered(1)]) {
    const subject = ring('flat', 5, 1.8, { edges: bevel(0.8), surface });
    const mesh = buildBand(subject, 'rest', library);
    const round = 2 * Math.PI * 10.55;
    const pattern = patternOf(surface, round, 7, library);
    let between = 0;
    for (const { turn, x, y } of pointsOf(mesh, subject)) {
      const share = smooth((1.62 - Math.abs(x)) / 0.15);
      if (share === 0 || share === 1 || y < 1.4) continue;
      near(y - 1.8, share * pattern.at(turn * round, x).height, 1e-5, `${named(subject)}, ${turn} from the top, at ${x}:`);
      between += 1;
    }
    assert.ok(between > 1000, `${between}`);
  }
});

test('in the picture a facet is flat and a ridge is sharp: every triangle has the light of the face it lies on', () => {
  // On a flat band of 21.1 mm across, away from where the pattern runs out. A plane or a flank is lit all over as in the middle of its facet: 0.5 mm
  // from there at most, where the band has turned 0.5 ÷ 10.55 = 2.7 degrees. A dent of 1.0 mm is lit as it rises: its slope changes by
  // 2 × 0.36 × 1.3 = 0.94 a millimetre, which is 0.09, or 5 degrees, from the middle of a triangle to its furthest corner, 0.1 mm.
  for (const [surface, within] of [[sparkle(), 3], [hammered(1), 6]]) {
    const subject = ring('flat', 5, 1.8, { surface });
    for (const arc of [undefined, HALF]) {
      const { positions, normals, indices, capStart = indices.length } = buildPicture(subject, 'rest', library, arc);
      let [all, off, uneven] = [0, 0, 0]; // mm²
      for (let t = 0; t < capStart; t += 3) {
        const three = [indices[t], indices[t + 1], indices[t + 2]];
        const [a, b, c] = three.map((p) => positions.subarray(3 * p, 3 * p + 3));
        if (three.some((p) => Math.abs(positions[3 * p + 2] - 2.5) > 2.2 || Math.hypot(positions[3 * p], positions[3 * p + 1]) < 10)) continue;
        const [u, v] = [b, c].map((q) => q.map((one, k) => one - a[k]));
        const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const twice = Math.hypot(...out);
        const lights = three.map((p) => normals.subarray(3 * p, 3 * p + 3));
        all += twice / 2;
        if (lights.some((light) => out.reduce((sum, one, k) => sum + (one * light[k]) / twice, 0) < Math.cos((within * Math.PI) / 180))) off += twice / 2;
        if (lights.some((light) => light.some((one, k) => Math.abs(one - lights[0][k]) > 1e-3))) uneven += twice / 2; // 0.05 degrees
      }
      const name = `${named(subject)}, ${arc ? 'cut open' : 'whole'}:`;
      // At least what a smooth band has there at the depth of the deepest point, 0.3 mm, less a row of triangles on both sides.
      assert.ok(all > 4.2 * 2 * Math.PI * 10.25 * (arc ? 0.5 : 1), `${name} ${all} mm² looked at`);
      // But for the few triangles that lie on no one face: one part in two hundred at the most. They are at the cut too, where no point moves.
      assert.ok(off < 0.005 * all, `${name} ${((100 * off) / all).toFixed(2)} % is lit another way than it lies`);
      if (surface.type === 'sparkle') assert.ok(uneven < 0.005 * all, `${name} ${((100 * uneven) / all).toFixed(2)} % does not have one light`);
    }
  }
});

test('the picture has no crack either: a point that it has more than once lies in one place, to the last bit', () => {
  for (const surface of [sparkle(), hammered(1)]) {
    const subject = ring('court', 4, 1.7, { surface });
    const file = buildBand(subject, 'rest', library);
    const picture = buildPicture(subject, 'rest', library);
    const place = (mesh, p) => `${mesh.positions[3 * p]} ${mesh.positions[3 * p + 1]} ${mesh.positions[3 * p + 2]}`;
    const points = new Map(Array.from({ length: file.positions.length / 3 }, (_, p) => [place(file, p), p]));
    assert.equal(points.size, file.positions.length / 3, 'every point of the file has a place of its own');
    const indices = Uint32Array.from(picture.indices, (p) => points.get(place(picture, p)) ?? NaN);
    assert.equal(indices.length, file.indices.length);
    assert.ok(isWhole(indices, points.size), named(subject));
  }
});

test('beads and lines beside a pattern stay as they are without the borders', () => {
  for (const pair of [{ edges: beads(0.5) }, { edges: bevel(), middle: groove() }]) {
    const subject = ring('court', 6, 2, { ...pair, surface: sparkle() });
    const [mesh, before] = [buildBand(subject, 'rest', library), buildBand(subject, 'rest', withoutBorders(library))];
    assert.equal(mesh.around, before.around);
    // Whatever does not lie under the facets: every point there is the one of the grid, and has its light.
    const isBright = (x) => subject.strips.some(({ from, to, bright }) => bright && x > from - 1e-6 && x < to + 1e-6);
    let held = 0;
    for (let p = 0; p < before.positions.length / 3; p += 1) {
      if (!isBright(before.positions[3 * p + 2] - 3)) continue;
      for (const key of ['positions', 'normals']) for (let k = 3 * p; k < 3 * p + 3; k += 1) assert.equal(mesh[key][k], before[key][k], `${named(subject)}, point ${p}`);
      held += 1;
    }
    assert.ok(held > 50_000, `${held}`);
  }
});

test('while dragging the grid stays as it is, and without the numbers for the borders at rest too', () => {
  const subject = ring('court', 5, 1.8, { surface: sparkle() });
  const [drag, other] = [library, withoutBorders(library)].map((numbers) => buildBand(subject, 'drag', numbers));
  for (const key of ['positions', 'normals', 'indices']) assert.equal(Buffer.compare(Buffer.from(drag[key].buffer), Buffer.from(other[key].buffer)), 0, key);
  assert.equal(drag.indices.length, 6 * drag.around * drag.along);
  const rest = buildBand(subject, 'rest', withoutBorders(library));
  assert.equal(rest.indices.length, 6 * rest.around * rest.along);
});

test('cut open, a ring follows the borders too, and is closed', () => {
  for (const surface of [sparkle(), hammered(1)]) {
    const subject = ring('court', 4, 1.7, { surface });
    const cut = buildCutBand(subject, 'rest', library, HALF);
    const count = cut.positions.length / 3;
    assert.ok(count > cut.rows * cut.along && isWhole(cut.indices, count), named(subject));
    // Two triangles for every cell and every point more, and two caps of two less than an outline has points.
    assert.equal(cut.indices.length / 3, 2 * (cut.rows - 1) * cut.along + 2 * (count - cut.rows * cut.along) + 2 * (cut.along - 2));
  }
});

test('with less room for points a ring gets fewer of them, and is as closed', () => {
  const subject = ring('court', 3, 1.6, { surface: sparkle() });
  const counts = [0.06, 0.01, 0].map((spare) => {
    const tuned = copyOf(library);
    tuned.rules.relief.borders.spare = spare;
    const { positions, indices, around, along } = buildBand(subject, 'rest', tuned);
    assert.ok(isWhole(indices, positions.length / 3), `${spare}`);
    return positions.length / 3 - around * along;
  });
  assert.ok(counts[0] > counts[1] && counts[1] > 0 && counts[2] === 0, `${counts}`);
});
