// The feet of beads in a mesh at rest and in a file (design document, section 33, "How a cell is cut"; D155): the triangles follow the foot
// of each bead, so that it is round. How many beads there are, where a row lies and how deep its channel is follow from the table of section 33
// and are worked out here by hand; the foot itself is read off the triangles. The points of the grid and the light mesh are in
// test/beads.test.js, and that such a ring is one closed solid is in test/beads-solid.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waxOf } from './helpers/files.js';
import { HALF, copyOf, loadLibrary, withoutBorders } from './helpers/library.js';
import { NONE, beads, bevel, groove, grooves, named, raised, ringWith, step } from './helpers/lines.js';
import { hammered, sparkle } from './helpers/pattern.js';
import { isWhole } from './helpers/solid.js';
import { buildBand, buildCutBand, buildPicture } from '../core/band.js';
import { patternOf } from '../core/pattern.js';
import { hasRelief, linedOutline } from '../core/profile.js';

const library = loadLibrary();
const TAU = 2 * Math.PI;
const EDGE = { tuning: { edge: 0 } }; // the crispest edge: 0.02 mm, so that a whole foot lies beside it
const ring = (type, width, thickness, details) => ringWith(library, type, width, thickness, { ...EDGE, ...details });
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

/** Where the points of a mesh lie: how far round from the top, as a share of the circle, and in the cross-section from the middle of the band and from the inside. */
function placesOf({ positions }, { width, diameter, extra = 0 }) {
  const count = positions.length / 3;
  const [turn, x, y] = [new Float64Array(count), new Float64Array(count), new Float64Array(count)];
  for (let p = 0; p < count; p += 1) {
    turn[p] = Math.atan2(positions[3 * p + 1], positions[3 * p]) / TAU - 0.25;
    x[p] = positions[3 * p + 2] - width / 2 - extra;
    y[p] = Math.hypot(positions[3 * p], positions[3 * p + 1]) - diameter / 2;
  }
  return { count, turn, x, y };
}

const apartOf = (a, b) => Math.hypot(...a.map((value, k) => value - b[k]));
const angleOf = (a, b) => 2 * Math.asin(Math.min(1, apartOf(a, b) / 2)); // between two directions of length 1
/** Where on the straight line between two points, 0 to 1, another one comes nearest to it, and how far it lies from there. */
function beside(point, from, to) {
  const share = Math.min(1, Math.max(0, point.reduce((sum, value, k) => sum + (value - from[k]) * (to[k] - from[k]), 0) / apartOf(from, to) ** 2));
  return { share, far: apartOf(point, from.map((value, k) => value + share * (to[k] - value))) };
}
/** The points of a picture, those in the same place together: a point on a border comes once for each face, in the same place to the last bit. */
function copiesOf({ positions }) {
  const places = new Map();
  for (let p = 0; p < positions.length / 3; p += 1) {
    const place = positions.subarray(3 * p, 3 * p + 3).join();
    if (!places.has(place)) places.set(place, []);
    places.get(place).push(p);
  }
  return [...places.values()];
}

/**
 * A row of beads, worked out by hand.
 * @typedef {object} Row
 * @property {number} s the size of its beads
 * @property {number} number how many it has
 * @property {number} circle how far it is round the ring at its middle line
 * @property {(x: number, y: number) => [number, number]} on how far a place of the cross-section lies across the band from the middle line, and how
 *   deep under the band
 * @property {number} within how precisely a place is known
 */
/** One on a flat band, x from its middle: across is along the finger there, and deep straight down. */
const flatRow = (x, s, number, outside, thickness) => ({ s, number, circle: TAU * outside, on: (px, py) => [px - x, thickness - py], within: 1e-5 });
/** One on a dome that is an arc of this radius round a middle on the line through the finger. Between two rows of the grid, 0.05 mm apart, a straight line lies up to 0.05² ÷ 8 ÷ 1.75 = 0.0002 mm inside it. */
function domeRow(x, high, s, number, radius, middle) {
  const turned = Math.asin(x / radius);
  const on = (px, py) => [2 * radius * Math.sin((Math.atan2(px, py - middle) - turned) / 2), radius - Math.hypot(px, py - middle)];
  return { s, number, circle: TAU * (8.75 + high), on, within: 2e-4 };
}

// Round the outside of a flat band of 1.8 mm at 17.5 it is 2π × 10.55 = 66.288 mm: 165.72 beads of 0.4, 132.58 of 0.5 and 110.48 of 0.6, so
// 166, 133 and 110. "The row lies 0.17 mm + s/2 from the side": on 5.0 mm 2.13, 2.08 and 2.03 from the middle.
const both = (x, s, number) => [x, -x].map((one) => flatRow(one, s, number, 10.55, 1.8));
const FLAT = [
  ['small beads along the edges', ring('flat', 5, 1.8, { edges: beads(0.4) }), both(2.13, 0.4, 166)],
  ['beads along the edges', ring('flat', 5, 1.8, { edges: beads(0.5) }), both(2.08, 0.5, 133)],
  ['large beads along the edges', ring('flat', 5, 1.8, { edges: beads(0.6) }), both(2.03, 0.6, 110)],
  ['a line of beads', ring('flat', 5, 1.8, { middle: beads(0.5) }), [flatRow(0, 0.5, 133, 10.55, 1.8)]],
  // The columns follow the rows along the edges, so in the line no two beads lie alike on the grid.
  // Between raised edges the line lies 0.35 lower: 2π × 10.2 = 64.088 mm is 128.18 beads of 0.5.
  ['a line of beads between raised edges', ring('flat', 5, 1.8, { edges: raised(), middle: beads(0.5) }), [flatRow(0, 0.5, 128, 10.2, 1.45)]],
  ['rows of large beads and a line of small ones', ring('flat', 6, 1.8, { edges: beads(0.6), middle: beads(0.4) }), [...both(2.53, 0.6, 110), flatRow(0, 0.4, 166, 10.55, 1.8)]],
];
const BESIDE = [
  ['beads beside sparkle', ring('flat', 5, 1.8, { edges: beads(0.5), surface: sparkle() }), both(2.08, 0.5, 133)],
  ['a line of beads between hammering', ring('flat', 5, 1.8, { middle: beads(0.6), surface: hammered(1) }), [flatRow(0, 0.6, 110, 10.55, 1.8)]],
];
const DOMES = [
  // Court, 4.0 × 1.7: an arc 0.612 high, so its radius is (2² + 0.612²) ÷ 1.224 = 3.57397. The row at 1.58 from the middle lies 1.33183 high:
  // 2π × 10.08183 = 63.346 mm is 126.69 beads of 0.5.
  ['a court', ring('court', 4, 1.7, { edges: beads(0.5) }), [1.58, -1.58].map((x) => domeRow(x, 1.33183, 0.5, 127, 3.57397, -1.87397))],
  // High dome, 3.5 × 2.4: half a circle of 1.75. The row at 1.38 lies 0.65 + √(1.75² − 1.38²) = 1.72613 high, on a slope of 52 degrees:
  // 2π × 10.47613 = 65.823 mm is 164.56 beads of 0.4.
  ['a High dome', ring('half-round', 3.5, 2.4, { edges: beads(0.4) }), [1.38, -1.38].map((x) => domeRow(x, 1.72613, 0.4, 165, 1.75, 0.65))],
];

/**
 * Sorts the triangles over a row by what they lie on, as seen from straight above: a ball, the floor of the channel beside it, or neither.
 * @param {Row} row
 * @returns {{bead: number, kind: 'ball' | 'floor' | 'neither', corners: number[], spots: number[][], area: number}[]} `bead` is the nearest one, and
 *   `spots` where the corners lie, along and across from its middle
 */
function trianglesOf({ indices, capStart = indices.length }, { count, turn, x, y }, { s, number, circle, on, within }) {
  const [radius, pitch] = [s / 2, circle / number];
  const flat = 1e-3; // at its foot a ball stands upright: 0.000001 mm further in, it is √(2 × 0.3 × 0.000001) = 0.0008 mm higher
  const [across, deep] = [new Float64Array(count), new Float64Array(count)];
  for (let p = 0; p < count; p += 1) [across[p], deep[p]] = on(x[p], y[p]);
  const found = [];
  for (let t = 0; t < capStart; t += 3) {
    const corners = [indices[t], indices[t + 1], indices[t + 2]];
    if (corners.some((p) => Math.abs(across[p]) > 0.55 * s + within || deep[p] > radius + flat)) continue;
    const beads = corners.map((p) => turn[p] * number);
    for (const k of [1, 2]) beads[k] -= number * Math.round((beads[k] - beads[0]) / number); // the short way round
    const bead = Math.round((beads[0] + beads[1] + beads[2]) / 3);
    const spots = corners.map((p, k) => [(beads[k] - bead) * pitch, across[p]]);
    const [[ax, ay], [bx, by], [cx, cy]] = spots;
    // Where two beads leave a little room, a ball may begin at the foot of the one beside it.
    const isBall = spots.every((spot) => Math.hypot(...spot) < radius + Math.max(0, pitch - s) + within);
    const isFloor = corners.every((p) => Math.abs(deep[p] - radius) < flat);
    found.push({ bead: (bead + number) % number, kind: isBall ? 'ball' : isFloor ? 'floor' : 'neither', corners, spots, area: Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2 });
  }
  return found;
}

/**
 * Holds the feet of a row: what lies on a ball is for every bead a whole circle of half its size, and the rest is floor.
 * @param {Row} row
 */
function checkFeet(mesh, subject, row, name) {
  const { s, number, circle, within } = row;
  const [radius, pitch] = [s / 2, circle / number];
  const count = mesh.positions.length / 3;
  const areas = { ball: 0, floor: 0, neither: 0 };
  const rims = new Map(); // the sides of what lies on each ball: one between two of its triangles comes twice, there and back, and goes out
  for (const { bead, kind, corners, spots, area } of trianglesOf(mesh, placesOf(mesh, subject), row)) {
    areas[kind] += area;
    if (kind !== 'ball') continue;
    for (const [k, l] of [[0, 1], [1, 2], [2, 0]]) {
      if (!rims.delete((bead * count + corners[l]) * count + corners[k])) rims.set((bead * count + corners[k]) * count + corners[l], [bead, spots[k], spots[l]]);
    }
  }
  const round = new Float64Array(number);
  for (const [bead, from, to] of rims.values()) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    // No longer than a cell of 0.06 × 0.06 mm from corner to corner: so the foot nowhere lies more than 0.0045 mm inside its circle.
    assert.ok(long < 0.06 * Math.SQRT2, `${name}, bead ${bead}: a side of its foot of ${long} mm`);
    for (const [along, across] of [from, to]) {
      // Two beads that touch, or almost, share the point halfway between their middles.
      const isHalfway = Math.abs(across) < within && Math.abs(Math.abs(along) - pitch / 2) < Math.abs(pitch - s) / 2 + within;
      if (!isHalfway) near(Math.hypot(along, across), radius, within, `${name}, bead ${bead}: ${along} along and ${across} across, a corner of its foot lies at`);
    }
    round[bead] += Math.atan2(from[0] * to[1] - from[1] * to[0], from[0] * to[0] + from[1] * to[1]);
  }
  for (let bead = 0; bead < number; bead += 1) near(Math.abs(round[bead]), TAU, 1e-3, `${name}, bead ${bead}: its foot goes round`);
  assert.ok(rims.size / number > (Math.PI * s) / 0.085, `${name}: ${rims.size / number} sides to a foot`); // about one for every cell it runs through
  // Straight sides leave up to 3 % of a circle.
  const circles = number * Math.PI * radius ** 2;
  assert.ok(areas.ball < circles && areas.ball > 0.97 * circles, `${name}: ${areas.ball} mm² of balls in ${circles} mm² of circles`);
  // Between two beads that touch, the floor runs out in a point. 0.06 mm from there it is as wide as two circles of 0.2 mm leave at that height:
  // 2 × (0.2 − √(0.2² − 0.06²)) = 0.0184 mm. That last piece gets one triangle, on both sides of the middle line: 0.0011 mm² of 0.16 for a bead.
  assert.ok(areas.neither < 0.007 * (areas.ball + areas.floor), `${name}: ${areas.neither} mm² lies on neither, of ${areas.ball + areas.floor}`);
}

test('every bead has a round foot: a whole circle of half its size, as many as go round, in their own row', () => {
  for (const [what, subject, rows] of [...FLAT, ...BESIDE]) {
    const mesh = buildBand(subject, 'rest', library);
    for (const row of rows) checkFeet(mesh, subject, row, what);
  }
});

test('on a dome too: half a bead from the middle, measured over the band', () => {
  for (const [what, subject, rows] of DOMES) {
    const mesh = buildBand(subject, 'rest', library);
    for (const row of rows) checkFeet(mesh, subject, row, what);
  }
});

test('the file for wax has the same feet, in the same places', () => {
  // "The floors of … channels … stay where they are; beads keep their floor and stand 0.1 mm higher."
  for (const [what, subject, rows] of FLAT) {
    const wax = waxOf(library, subject);
    const mesh = buildBand(wax, 'rest', library);
    for (const row of rows) checkFeet(mesh, wax, row, `${what}, for wax`);
  }
});

test('halfway between two beads lies the floor, or where they overlap the height at which they meet', () => {
  // 66.28760 mm round. 166 beads of 0.4 lie 0.399323 apart and overlap by 0.0007: halfway, 0.199661 from both, a half ball is √(0.2² − 0.199661²) =
  // 0.011632 high. 133 of 0.5 lie 0.498403 apart: √(0.25² − 0.249202²) = 0.019965. 110 of 0.6 lie 0.602615 apart, and leave 0.0026 of the floor.
  for (const [s, number, deep] of [[0.4, 166, 0.188368], [0.5, 133, 0.230035], [0.6, 110, 0.3]]) {
    const subject = ring('flat', 5, 1.8, { middle: beads(s) });
    const places = placesOf(buildBand(subject, 'rest', library), subject);
    const met = new Set();
    for (let p = 0; p < places.count; p += 1) {
      const beside = places.turn[p] * number - 0.5; // beads from halfway between the first two
      if (Math.abs(places.x[p]) > 1e-6 || places.y[p] < 1.4 || Math.abs(beside - Math.round(beside)) > 0.0027 / s) continue;
      near(1.8 - places.y[p], deep, 1e-5, `${s} mm, beside bead ${Math.round(beside)}:`);
      met.add((Math.round(beside) + number) % number);
    }
    assert.equal(met.size, number);
  }
});

test('every point lies on the shape of the table: a half ball, and the floor of the channel beside it', () => {
  for (const [what, subject, rows] of [...FLAT, ...BESIDE, ...DOMES]) {
    const mesh = buildBand(subject, 'rest', library);
    const { count, turn, x, y } = placesOf(mesh, subject);
    for (const { s, number, circle, on, within } of rows) {
      let [held, added] = [0, 0];
      for (let p = 0; p < count; p += 1) {
        const [across, deep] = on(x[p], y[p]);
        if (Math.abs(across) > 0.55 * s + 1e-6 || deep > 0.4) continue;
        const beadsOn = turn[p] * number;
        const along = (beadsOn - Math.round(beadsOn)) * (circle / number);
        // A mesh holds a place to about 0.000001 mm, and a dome that is cut straight to `within`. Near its foot a ball is steep: that much to the side
        // it is a good deal higher or lower.
        const heightAt = (r) => Math.sqrt(Math.max(0, (s / 2) ** 2 - r ** 2));
        const r = Math.hypot(along, across);
        const unsure = Math.max(...[-1, 1].map((way) => Math.abs(heightAt(r + way * (within / 5 + 1e-6)) - heightAt(r))));
        if (Math.abs(deep - s / 2 + heightAt(r)) > within + unsure) assert.fail(`${what}: ${along} along and ${across} across it is ${deep} deep, not ${s / 2 - heightAt(r)} ± ${within + unsure}`);
        held += 1;
        if (p >= mesh.around * mesh.along) added += 1;
      }
      assert.ok(held > 9 * mesh.around && added > number / 2, `${what}: ${held} points, ${added} of them added`);
    }
  }
});

test('on any edge a foot is round, and lies on the floor of its channel in the light of it, also where a soft edge makes that shallower', () => {
  // On a sharp rounding points that go down come together, so there a channel is less deep (section 33, "Bounds"). What its floor is shows halfway
  // between two beads, in the mesh that stays on the grid: nothing stands there. The last figure of each ring says whether that happens on it.
  const rings = [
    [['flat', 5, 1.8], 0.5, {}, true], [['court', 4, 1.7], 0.5, {}, false], // the edges they start with
    [['flat', 4, 1.8], 0.6, { edge: 0.3 }, true], [['court', 4, 1.7], 0.6, { edge: 1 }, false], [['flat', 3, 3], 0.4, { edge: 1 }, false],
  ];
  for (const [band, size, tuning, isShallow] of rings) {
    const subject = ring(...band, { edges: beads(size), tuning });
    const name = named(subject);
    const [mesh, grid] = [library, withoutBorders(library)].map((numbers) => buildPicture(subject, 'rest', numbers));
    const [places, still] = [mesh, grid].map((one) => placesOf(one, subject));
    const lightOf = ({ normals }, p, turn) => { // outward, round the ring and across the band
      const theta = TAU * (turn + 0.25);
      const [nx, ny, across] = normals.subarray(3 * p, 3 * p + 3);
      return [nx * Math.cos(theta) + ny * Math.sin(theta), ny * Math.cos(theta) - nx * Math.sin(theta), across];
    };
    const { bed, beads: rows } = linedOutline(subject, 'rest', library);
    let [held, least] = [0, size / 2];
    for (const { at } of rows) {
      const awayOf = (v) => Math.hypot(bed[2 * v] - bed[2 * at], bed[2 * v + 1] - bed[2 * at + 1]);
      const circle = TAU * (8.75 + bed[2 * at + 1]);
      const number = Math.round(circle / size);
      const halfway = (grid.around / number / 2) * grid.along; // the column between the first two beads
      const floor = Array.from({ length: grid.along }, (_, v) => v).filter((v) => bed[2 * v + 1] > 0.2 && awayOf(v) < 0.55 * size + 1e-9);
      const spots = floor.map((v) => ({ away: awayOf(v), place: [still.x[halfway + v], still.y[halfway + v]], light: lightOf(grid, halfway + v, still.turn[halfway + v]) }));
      floor.forEach((v, k) => { if (awayOf(v) > 0.05) least = Math.min(least, apartOf([bed[2 * v], bed[2 * v + 1]], spots[k].place)); });
      for (const copies of copiesOf(mesh)) { // a point of a foot comes once with the light of its ball, and once with that of the floor
        const [place, turn] = [[places.x[copies[0]], places.y[copies[0]]], places.turn[copies[0]]];
        if (copies.length < 2 || Math.abs(place[0] - bed[2 * at]) > 0.6 * size || place[1] < 0.2) continue;
        const { a, b, share, far } = spots.slice(1).map((b, k) => ({ a: spots[k], b, ...beside(place, spots[k].place, b.place) })).reduce((nearest, one) => (one.far < nearest.far ? one : nearest));
        const away = a.away + share * (b.away - a.away);
        if (Math.min(a.away, b.away) < 0.15) continue; // two beads may meet above the floor there, and halfway between them the grid has the light of both
        const along = (turn * number - Math.round(turn * number)) * (circle / number);
        near(Math.hypot(along, away), size / 2, 5e-4, `${name}: how far from the middle of its bead a point of a foot lies, at ${place}:`);
        assert.ok(far < 0.002, `${name}: a foot lies ${far} mm from the floor, at ${place}`);
        const off = Math.min(...copies.map((p) => lightOf(mesh, p, turn)).map((light) => angleOf(light, a.light) + angleOf(light, b.light) - angleOf(a.light, b.light)));
        assert.ok(off < 0.005, `${name}: the light of a foot does not lie between that of the two rows of the floor beside it, at ${place}: ${off}`);
        held += 1;
      }
    }
    assert.ok(held > 1000, `${name}: ${held} places`);
    assert.equal(least < 0.95 * (size / 2), isShallow, `${name}: ${least} mm deep`);
  }
});

test('beside beads a pattern lies as deep as it does by itself', () => {
  // The channels of beads of 0.5 along the edges of 5.0 mm end at 1.605 from the middle, and a pattern is whole 0.15 mm further in.
  for (const surface of [sparkle(), hammered(1)]) {
    const subject = ring('flat', 5, 1.8, { edges: beads(0.5), surface });
    const mesh = buildBand(subject, 'rest', library);
    const { count, turn, x, y } = placesOf(mesh, subject);
    const pattern = patternOf(surface, TAU * 10.55, 7, library);
    let [held, added] = [0, 0];
    for (let p = 0; p < count; p += 1) {
      if (y[p] < 1.4 || Math.abs(x[p]) > 1.45) continue;
      near(y[p] - 1.8, pattern.at(turn[p] * TAU * 10.55, x[p]).height, 1e-5, `${named(subject)}, ${turn[p]} from the top, at ${x[p]}:`);
      held += 1;
      if (p >= mesh.around * mesh.along) added += 1;
    }
    assert.ok(held > 25 * mesh.around && added > 100, `${held} points, ${added} of them added`);
  }
});

test('where a channel ends the pattern begins, whichever way the last bit falls', () => {
  // A row of the grid lies just there, and belongs to both. A hair more or less of channel, 10⁻¹² times a bead, may not change one triangle.
  const subject = ring('flat', 5.2, 1.8, { edges: beads(0.4), surface: sparkle() });
  const { indices } = buildBand(subject, 'rest', library);
  for (const hairs of [-2, -1, 1, 2]) {
    const numbers = copyOf(library);
    for (const { channel } of numbers.details.edges) if (channel) channel.rim += hairs * 1e-12;
    const mesh = buildBand(subject, 'rest', numbers);
    assert.equal(Buffer.compare(Buffer.from(mesh.indices.buffer), Buffer.from(indices.buffer)), 0, `${hairs} hairs of channel more: ${mesh.indices.length / 3} triangles, not ${indices.length / 3}`);
  }
});

test('while a hand drags the mesh of a ring with beads stays as it is', () => {
  const same = (a, b, name) => {
    assert.deepEqual(Object.keys(a), Object.keys(b), name);
    for (const key of Object.keys(a)) {
      if (ArrayBuffer.isView(a[key])) assert.equal(Buffer.compare(Buffer.from(a[key].buffer), Buffer.from(b[key].buffer)), 0, `${name} ${key}`);
      else assert.equal(a[key], b[key], `${name} ${key}`);
    }
  };
  for (const [what, subject] of [...FLAT, ...BESIDE, ...DOMES]) {
    const [now, grid] = [library, withoutBorders(library)].map((numbers) => [
      buildBand(subject, 'drag', numbers), buildPicture(subject, 'drag', numbers), buildPicture(subject, 'drag', numbers, HALF),
    ]);
    now.forEach((mesh, k) => same(mesh, grid[k], `${what}, ${['the mesh', 'the picture', 'cut open'][k]}:`));
    assert.equal(now[0].indices.length, 6 * now[0].around * now[0].along);
    assert.equal(now[0].starts, undefined);
  }
});

test('a mesh takes a while at rest where there are beads, hammering or sparkle, and nowhere else: those add points', () => {
  const [polished, matte] = [{ type: 'polished' }, { type: 'matte', where: 'between' }];
  const takesLong = [beads(), hammered(1.6), sparkle('between')].map(({ type }) => type);
  for (const choice of [
    [NONE, NONE, polished], [bevel(), groove(), matte], [step(), grooves(), polished], [beads(), NONE, matte], [NONE, beads(), polished],
    [step(), beads(), matte], [raised(), groove(), matte], [raised(), beads(), polished], [beads(), grooves(), polished], [NONE, NONE, hammered(1.6)], [bevel(), groove(), sparkle('between')], [beads(), beads(), hammered(1.6)],
  ]) {
    const [edges, middle, surface] = choice;
    const subject = ring('court', 6, 2, { edges, middle, surface });
    assert.deepEqual([subject.edges.type, subject.middle.type, subject.surface.type], choice.map(({ type }) => type));
    const isLong = choice.some(({ type }) => takesLong.includes(type));
    assert.equal(hasRelief(subject, library), isLong, named(subject));
    const { positions, around, along } = buildBand(subject, 'rest', library);
    assert.equal(positions.length / 3 > around * along, isLong, named(subject));
  }
});

test('in the picture a bead has the light of a ball up to its foot, and the floor that of the floor', () => {
  const isWithin = (cosine, degrees) => cosine > Math.cos((degrees * Math.PI) / 180);
  for (const [, subject, [row]] of [FLAT[2], FLAT[3]]) {
    const { s, number } = row;
    for (const arc of [undefined, HALF]) {
      const mesh = buildPicture(subject, 'rest', library, arc);
      const places = placesOf(mesh, subject);
      let [all, off, upright] = [0, 0, 0]; // mm², and the last a number of corners
      for (const { kind, corners, spots, area } of trianglesOf(mesh, places, row)) {
        if (spots.some(([, beside]) => Math.abs(beside) > s / 2 + 1e-5)) continue; // there the floor begins to turn into the wall of the channel
        const isLit = kind !== 'neither' && corners.every((p, k) => {
          const theta = TAU * (places.turn[p] + 0.25);
          const [nx, ny, across] = mesh.normals.subarray(3 * p, 3 * p + 3);
          const [out, round] = [nx * Math.cos(theta) + ny * Math.sin(theta), ny * Math.cos(theta) - nx * Math.sin(theta)];
          if (kind === 'floor') return isWithin(out, 0.1);
          // A ball looks away from its middle. The band turns 1.6 degrees under half a bead of 0.6, and the app leaves that out.
          const [along, beside] = spots[k];
          const high = Math.sqrt(Math.max(0, (s / 2) ** 2 - along ** 2 - beside ** 2));
          if (high < 1e-3 && Math.abs(out) < 0.01) upright += 1;
          return isWithin((out * high + round * along + across * beside) / Math.hypot(high, along, beside), 1.6);
        });
        all += area;
        if (!isLit) off += area;
      }
      const name = `${named(subject)}, ${arc ? 'cut open' : 'whole'}:`;
      // Between two beads that leave a little room, two triangles of half a cell, 0.0015 mm² each, begin at the foot of the other one: of the
      // 0.36 mm² for a bead of 0.6 that is 0.8 %.
      assert.ok(off < 0.01 * all, `${name} ${((100 * off) / all).toFixed(2)} % is lit another way than it lies`);
      // All round its foot a ball stands upright: there it looks straight away from its middle, along the floor.
      assert.ok(upright > (20 * number) / (arc ? 2 : 1), `${name} ${upright} upright corners`);
    }
  }
});

test('cut open, a ring with beads follows their feet too, but for the two columns at the cut, and is closed', () => {
  for (const [what, subject] of [...FLAT, ...BESIDE, ...DOMES]) {
    const [cut, grid] = [library, withoutBorders(library)].map((numbers) => buildCutBand(subject, 'rest', numbers, HALF));
    const count = cut.positions.length / 3;
    const { rows, along } = cut;
    assert.ok(count > rows * along && isWhole(cut.indices, count), what);
    assert.equal(cut.indices.length / 3, 2 * (rows - 1) * along + 2 * (count - rows * along) + 2 * (along - 2));
    for (const row of [0, rows - 1]) {
      const at = 3 * row * along;
      assert.deepEqual(cut.positions.subarray(at, at + 3 * along), grid.positions.subarray(at, at + 3 * along), `${what}, column ${row}`);
    }
    assert.deepEqual([cut.outline, cut.far], [grid.outline, grid.far], what);
  }
});

test('with less room for points a foot gets fewer of them, and the ring is as closed', () => {
  const subject = ring('flat', 5, 1.8, { edges: beads(0.5) });
  const counts = [0.06, 0.01, 0].map((spare) => {
    const tuned = copyOf(library);
    tuned.rules.relief.borders.spare = spare;
    const { positions, indices, around, along } = buildBand(subject, 'rest', tuned);
    assert.ok(isWhole(indices, positions.length / 3), `${spare}`);
    return positions.length / 3 - around * along;
  });
  assert.ok(counts[0] > counts[1] && counts[1] > 0 && counts[2] === 0, `${counts}`);
});
