// A ring with a bevel, a step, lowered or raised, or grooves as a solid (design document, sections 16, 33 and 34): one
// closed piece that measures what the design says. Its outline is held against section 33 in
// test/lines.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, loadLibrary } from './helpers/library.js';
import { KINDS, bevel, groove, grooves, named, raised, ringWith, shapesOf, smallestBand, step, troubleSpots } from './helpers/lines.js';
import { plainBand } from './helpers/plain.js';
import { cornersOf, crossOf, isGrid, measuresOf, topologyOf } from './helpers/solid.js';
import { buildBand, buildCutBand } from '../core/band.js';
import { outlineArea, outlineVolume } from '../core/measure.js';
import { buildOutline, linedOutline } from '../core/profile.js';

const library = loadLibrary();
const DETAILS = ['rest', 'drag'];
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

// ── The volume, without the mesh (Pappus) ───────────────────────────────────
// The area of the cross-section times the way its centre of gravity goes round the axis. The
// cross-section is a polygon, written out here from the table of section 33.

/** @param {number[][]} corners anticlockwise */
function swept(corners, diameter) {
  let [twice, moment] = [0, 0];
  corners.forEach(([x, y], k) => {
    const [nx, ny] = corners[(k + 1) % corners.length];
    const cross = x * ny - nx * y;
    twice += cross;
    moment += (y + ny) * cross;
  });
  const area = twice / 2;
  const centre = moment / (6 * area);
  return 2 * Math.PI * (diameter / 2 + centre) * area;
}

/**
 * What rounding a corner takes from the volume. Between a corner that turns by an angle and the
 * curve of section 16, which reaches r along both parts, lies r² × sin(angle) ÷ 6. The curve is
 * drawn in 7 straight steps, or 3 while dragging, which take one 49th, or one 9th, of twice that more.
 */
const roundedOff = (r, sine, height, steps, diameter) => 2 * Math.PI * (diameter / 2 + height) * r ** 2 * sine * (1 / 6 + 1 / (3 * steps ** 2));

/** A ring of U flat steps holds this share of the solid that is round. */
const flatSteps = (around) => Math.sin((2 * Math.PI) / around) / ((2 * Math.PI) / around);

test('a flat band of 5.0 × 1.8 mm with a bevel and a groove holds what its cross-section says', () => {
  const subject = ring('flat', 5, 1.8, { edges: bevel(), middle: groove() });
  // A bevel of 0.8 × 0.6 on both sides, a groove of 0.5 × 0.5 in the middle.
  const section = [[2.5, 0], [2.5, 1.2], [1.7, 1.8], [0.25, 1.8], [0.25, 1.3], [-0.25, 1.3], [-0.25, 1.8], [-1.7, 1.8], [-2.5, 1.2], [-2.5, 0]];
  for (const [detail, around, steps] of [['rest', 360, 7], ['drag', 192, 3]]) {
    const off = (r, sine, height) => 2 * roundedOff(r, sine, height, steps, 17.5);
    // The two inside corners reach 0.02 + 0.2 × (0.45 × 1.8 − 0.02) = 0.178 and turn by a right angle. The new ones reach 0.08:
    // the bevel turns by 53.13° at its foot and 36.87° at its top, a groove by a right angle, and in its floor a corner adds metal.
    const corners = off(0.178, 1, 0) + off(0.08, 0.8, 1.2) + off(0.08, 0.6, 1.8) + off(0.08, 1, 1.8) - off(0.08, 1, 1.3);
    const { positions, indices } = buildBand(subject, detail, library);
    const { volume } = measuresOf(positions, indices);
    const sharp = swept(section, 17.5) * flatSteps(around);
    // All the corners together take less than 1 mm³ of 498, and the new ones less than 0.3 of that.
    assert.ok(corners < 1 && corners - off(0.178, 1, 0) < 0.3, `${corners}`);
    // The curve of a corner has its own centre of gravity a little beside the corner: 0.02 mm³ for all of them.
    near(volume, sharp - corners, 0.02, `${detail}:`);
  }
});

test('a flat band with a step and two grooves holds what its cross-section says', () => {
  const subject = ring('flat', 6, 2, { edges: step(1.1), middle: grooves(0.6), diameter: 21 });
  // Steps of 1.1 × 0.35. Between them lies 3.8 mm, so the grooves are 0.28 × 3.8 = 1.064 from the middle; 0.6 wide is 0.5 deep.
  const [out, by] = [1.364, 0.764];
  const right = [[3, 0], [3, 1.65], [1.9, 1.65], [1.9, 2], [out, 2], [out, 1.5], [by, 1.5], [by, 2]];
  const section = [...right, ...right.map(([x, y]) => [-x, y]).reverse()];
  const { positions, indices } = buildBand(subject, 'rest', library);
  const { volume } = measuresOf(positions, indices);
  const off = (r, height) => 2 * roundedOff(r, 1, height, 7, 21);
  // 0.02 + 0.2 × (0.45 × 2 − 0.02) = 0.196 inside, and as much at the outer corner of a step, which keeps the rounding of the shape.
  // The foot of a step adds metal, its top takes it away; so do the two corners of each wall of a groove.
  const corners = off(0.196, 0) + off(0.196, 1.65) - off(0.08, 1.65) + off(0.08, 2) + 2 * (off(0.08, 2) - off(0.08, 1.5));
  near(volume, swept(section, 21) * flatSteps(360) - corners, 0.03);
});

test('a flat band of 5.0 × 1.8 mm with raised edges and a groove holds what its cross-section says', () => {
  const subject = ring('flat', 5, 1.8, { edges: raised(), middle: groove() });
  // Between edges of 0.8 mm the outside lies at 1.45, and a groove of 0.5 × 0.5 in the middle goes down to 0.95.
  const right = [[2.5, 0], [2.5, 1.8], [1.7, 1.8], [1.7, 1.45], [0.25, 1.45], [0.25, 0.95]];
  const section = [...right, ...right.map(([x, y]) => [-x, y]).reverse()];
  // What is cut away: 3.4 × 0.35 mm with its middle at 8.75 + 1.625 from the axis, and the groove with its middle at 8.75 + 1.2. Together 93.2 mm³.
  near(swept([[2.5, 0], [2.5, 1.8], [-2.5, 1.8], [-2.5, 0]], 17.5) - swept(section, 17.5), 2 * Math.PI * (10.375 * 3.4 * 0.35 + 9.95 * 0.5 * 0.5), 1e-9);
  for (const [detail, around, steps] of [['rest', 360, 7], ['drag', 192, 3]]) {
    const off = (r, height) => 2 * roundedOff(r, 1, height, steps, 17.5);
    // All four corners of the band are rounded over 0.178. The top of a wall takes metal away and its foot adds some, at a raised edge and at the groove alike.
    const corners = off(0.178, 0) + off(0.178, 1.8) + off(0.08, 1.8) - off(0.08, 1.45) + off(0.08, 1.45) - off(0.08, 0.95);
    const { positions, indices } = buildBand(subject, detail, library);
    const { volume } = measuresOf(positions, indices);
    near(volume, swept(section, 17.5) * flatSteps(around) - corners, 0.02, `${detail}:`);
  }
});

test('a court of 4.0 × 1.7 mm with a step and a groove at a third holds what its cross-section says', () => {
  const subject = ring('court', 4, 1.7, { edges: step(), middle: groove(0.5, 0.33) });
  // The outside is an arc 0.612 high over 4 mm, the inside one of 0.374. Each is written out here in steps so fine that they are round.
  const arc = (rise) => (4 + rise ** 2) / (2 * rise);
  const [above, below] = [arc(0.612), arc(0.374)];
  const top = (x) => 1.7 - above + Math.sqrt(above ** 2 - x ** 2);
  const bottom = (x) => below - Math.sqrt(below ** 2 - x ** 2);
  const along = (from, to, height) => Array.from({ length: 401 }, (_, k) => from + ((to - from) * k) / 400).map((x) => [x, height(x)]);
  // Steps of 0.8 × 0.35. Between them lies 2.4 mm: the groove is 0.17 × 2.4 = 0.408 left of the middle, 0.5 wide and 0.5 deep.
  const [near0, far0] = [-0.158, -0.658];
  const section = [
    ...along(-2, 2, bottom),
    ...along(2, 1.2, (x) => top(x) - 0.35), ...along(1.2, near0, top), ...along(near0, far0, (x) => top(x) - 0.5),
    ...along(far0, -1.2, top), ...along(-1.2, -2, (x) => top(x) - 0.35),
  ];
  const { positions, indices } = buildBand(subject, 'rest', library);
  const { volume } = measuresOf(positions, indices);
  const off = (r, sine, height) => roundedOff(r, sine, height, 7, 17.5);
  // How steep the arcs are where the corners lie, as sines: at the sides, at 1.2 and at the walls of the groove.
  const slope = (radius, x) => x / radius;
  const square = (sine) => Math.sqrt(1 - sine ** 2); // the sine of the angle between a wall and a slope
  // The inside corners reach 0.20078 (section 14). Outside, a step has 0.9 × 0.16322 along the side and 0.20078 along the outside.
  const [r, under] = [0.20078, 0.9 * 0.16322];
  const wall = (x, foot) => off(0.08, square(slope(above, x)), top(x)) - off(0.08, square(slope(above, x)), foot);
  const corners = 2 * off(r, square(slope(below, 2)), 0.374) + 2 * off(Math.sqrt(r * under), square(slope(above, 2)), 0.738)
    + 2 * wall(1.2, top(1.2) - 0.35) + wall(near0, top(near0) - 0.5) + wall(far0, top(far0) - 0.5);
  // The straight steps between the points lie inside the arcs: length × step² ÷ 12 ÷ radius. The inside has 26 of them, by section 16;
  // the outside steps of 0.1 mm at the most, so it takes between nothing and this.
  const inside = 2 * below * Math.asin(2 / below) - 2 * r;
  const chords = (length, one, radius, height) => (2 * Math.PI * (8.75 + height) * length * one ** 2) / 12 / radius;
  const most = chords(4, 0.1, above, 1.5);
  const expected = swept(section, 17.5) * flatSteps(360) - corners - chords(inside, inside / 26, below, 0.1);
  assert.ok(most < 0.07, `${most}`);
  near(volume, expected - most / 2, most / 2 + 0.03);
});

test('a court of 4.0 × 1.7 mm with raised edges and a groove at a third holds what its cross-section says', () => {
  const subject = ring('court', 4, 1.7, { edges: raised(), middle: groove(0.5, 0.33) });
  const arc = (rise) => (4 + rise ** 2) / (2 * rise);
  const [above, below] = [arc(0.612), arc(0.374)];
  const top = (x) => 1.7 - above + Math.sqrt(above ** 2 - x ** 2);
  const bottom = (x) => below - Math.sqrt(below ** 2 - x ** 2);
  const along = (from, to, height) => Array.from({ length: 401 }, (_, k) => from + ((to - from) * k) / 400).map((x) => [x, height(x)]);
  // The edges are 0.8 wide, so the groove lies where it does between lowered ones: 0.17 × 2.4 = 0.408 left of the middle. Everything between the walls lies
  // 0.35 lower. At the far side of the groove 1.6389 − 0.0393 − 0.35 = 1.2496 mm of metal is left, so with 0.8 under it the groove goes 0.4496 deep, and
  // 0.0012 less because the metal is measured between straight pieces of 0.146 and 0.14 mm, which lie 0.146² ÷ 8 ÷ 3.57 and 0.14² ÷ 8 ÷ 5.53 inside the arcs.
  const [near0, far0] = [-0.158, -0.658];
  const { depth } = subject.middle;
  near(depth, top(far0) - bottom(far0) - 0.35 - 0.8 - 0.0006, 0.0007);
  const [low, floor] = [0.35, 0.35 + depth].map((down) => (x) => top(x) - down);
  const section = [
    ...along(-2, 2, bottom), ...along(2, 1.2, top), ...along(1.2, near0, low), ...along(near0, far0, floor), ...along(far0, -1.2, low), ...along(-1.2, -2, top),
  ];
  const { positions, indices } = buildBand(subject, 'rest', library);
  const { volume } = measuresOf(positions, indices);
  const off = (r, sine, height) => roundedOff(r, sine, height, 7, 17.5);
  const slope = (radius, x) => x / radius;
  const square = (sine) => Math.sqrt(1 - sine ** 2);
  // The four corners of the band keep their 0.20078. A corner of 0.08 at the top of every wall takes metal away, and one at its foot adds some.
  const r = 0.20078;
  const wall = (x, high, foot) => off(0.08, square(slope(above, x)), high(x)) - off(0.08, square(slope(above, x)), foot(x));
  const corners = 2 * off(r, square(slope(below, 2)), 0.374) + 2 * off(r, square(slope(above, 2)), 1.088) + 2 * wall(1.2, top, low) + wall(near0, low, floor) + wall(far0, low, floor);
  // The straight steps between the points, as above: 26 along the inside, and at most 0.1 mm long on the outside.
  const inside = 2 * below * Math.asin(2 / below) - 2 * r;
  const chords = (length, one, radius, height) => (2 * Math.PI * (8.75 + height) * length * one ** 2) / 12 / radius;
  const most = chords(4, 0.1, above, 1.3);
  const expected = swept(section, 17.5) * flatSteps(360) - corners - chords(inside, inside / 26, below, 0.1);
  assert.ok(most < 0.07, `${most}`);
  near(volume, expected - most / 2, most / 2 + 0.03);
});

// ── One closed solid ────────────────────────────────────────────────────────

function checkSolid(subject, detail) {
  const name = `${named(subject)}, ${detail}:`;
  const { around, along, positions, normals, indices } = buildBand(subject, detail, library);
  const outline = linedOutline(subject, detail, library);
  assert.equal(along, outline.count, name);
  assert.ok(isGrid(indices, around, along), `${name} the grid`);

  const { volume, leastArea, box, leastRadius, mostRadius } = measuresOf(positions, indices);
  assert.ok(leastArea > 1e-7, `${name} an empty triangle (${leastArea} mm²)`);
  // Every triangle looks the way its three corners do, away from the metal.
  let inward = 0;
  for (let t = 0; t < indices.length / 3; t += 1) {
    const [nx, ny, nz] = crossOf(cornersOf(positions, indices, t));
    for (let k = 0; k < 3; k += 1) {
      const p = 3 * indices[3 * t + k];
      if (!(nx * normals[p] + ny * normals[p + 1] + nz * normals[p + 2] > 0)) inward += 1;
    }
  }
  assert.equal(inward, 0, `${name} triangles that face inward`);

  // The size and the width are what the design says. No line makes the ring thicker, and where the middle is whole it is as thick as it says.
  near(leastRadius, subject.diameter / 2, 1e-6, `${name} the inside radius:`);
  near(box.min[2], 0, 0, `${name} below:`);
  near(box.max[2], subject.width, 1e-6, `${name} above:`);
  const outer = subject.diameter / 2 + subject.thickness;
  assert.ok(mostRadius <= outer + 1e-6, `${name} ${mostRadius} is more than ${outer}`);
  const isWhole = (subject.middle.at ?? [1]).every((at) => Math.abs(at) > (subject.middle.width ?? 0) / 2 + 0.08);
  if (subject.edges.level === 'raised') {
    // Its highest place is the top of a wall, or of the part that was cut lower: its middle, or beside a groove there. On a slope the corner of 0.08 takes a little
    // off either. On a flat band that is the whole thickness.
    const { half, top } = plainBand(subject, library);
    const { edges, middle } = subject;
    const beside = isWhole ? 0 : Math.min(...middle.at.flatMap((at) => [at - middle.width / 2, at + middle.width / 2]).map(Math.abs));
    const highest = (off) => subject.diameter / 2 + Math.max(top(half - edges.width + off), top(isWhole ? 0 : beside + off) - edges.depth);
    const [least, most] = [highest(0.08), highest(0)];
    assert.ok(mostRadius > least - 1e-6 && mostRadius < most + 1e-6, `${name} the outside radius: ${mostRadius}, not from ${least} to ${most}`);
  } else if (isWhole) near(mostRadius, outer, 1e-6, `${name} the outside radius:`);

  const exact = outlineVolume(outline, subject.diameter);
  near(volume / (exact * flatSteps(around)), 1, 1e-6, `${name} the volume:`);
  // "the weight of the plain band is never less than that of the ring as designed"
  assert.ok(exact < outlineVolume(buildOutline(subject, 'rest', library), subject.diameter), `${name} more metal than the plain band`);
  return { around, along, indices };
}

test('every kind of edge with every kind of middle, on every shape at the ends of width, thickness and size', () => {
  let count = 0;
  for (const type of shapesOf(library)) {
    for (const [width, thickness] of [[2.5, 1.5], [2.5, 3], [10, 1.5], [10, 3]]) {
      for (const pair of KINDS) {
        const diameter = count % 2 === 0 ? 14 : 24;
        const subject = ring(type, width, thickness, { ...pair, diameter });
        if (subject.edges.type === 'none' && subject.middle.type === 'none') continue;
        checkSolid(subject, 'drag');
        count += 1;
      }
    }
  }
  assert.ok(count > 170, `${count} rings`);
});

test('the smallest band of every shape for every pair, at the spacing of the file', () => {
  for (const type of shapesOf(library)) {
    for (const pair of KINDS) {
      const subject = smallestBand(library, type, pair);
      if (subject) checkSolid(subject, 'rest');
    }
  }
});

test('the places where it is most likely to go wrong, at both spacings', () => {
  for (const subject of Object.values(troubleSpots(library))) for (const detail of DETAILS) checkSolid(subject, detail);
});

test('every edge occurs once in each direction; points − edges + triangles = 0; one piece', () => {
  for (const pair of KINDS) {
    const { around, along, indices } = checkSolid(ring('court', 5, 1.8, pair), 'drag');
    const topology = topologyOf(indices, around * along);
    assert.deepEqual([topology.closed, topology.pieces, topology.used, around * along - topology.edges + indices.length / 3], [true, 1, around * along, 0], JSON.stringify(pair));
  }
});

test('the largest ring with lines stays far under 1,000,000 triangles', () => {
  // Section 33: "Every ring the app can make stays under 1,000,000 triangles and 50 MB."
  const { indices } = buildBand(ring('half-round', 10, 3, { middle: grooves(1.2), diameter: 24 }), 'rest', library);
  assert.ok(indices.length / 3 < 250_000, `${indices.length / 3}`);
  for (const edges of [step(1.1), raised(1.1)]) {
    const wide = buildBand(ring('court', 10, 3, { edges, middle: grooves(1.2), diameter: 24 }), 'rest', library);
    assert.ok(wide.indices.length / 3 < 250_000, `${wide.indices.length / 3}`);
  }
});

// ── Cut open ────────────────────────────────────────────────────────────────

function checkCut(subject, detail) {
  const name = `${named(subject)}, ${detail}, cut open:`;
  const cut = buildCutBand(subject, detail, library, HALF);
  const outline = linedOutline(subject, detail, library);
  // Two faces with the shape of the outline, each cut into triangles that all look to the open side and fill it exactly.
  const caps = cut.indices.subarray(cut.capStart);
  assert.equal(caps.length, 3 * 2 * (outline.count - 2), name);
  const areas = [0, 0];
  for (let t = 0; t < caps.length / 3; t += 1) {
    const [nx] = crossOf(cornersOf(cut.positions, caps, t));
    assert.ok(nx < 1e-6, `${name} triangle ${t} of the cut faces is turned over`); // some are thinner than 32 bits can tell (test/earclip.test.js)
    areas[t < outline.count - 2 ? 0 : 1] -= nx / 2;
  }
  for (const area of areas) near(area, outlineArea(outline), 1e-5, `${name} a cut face:`);
  assert.ok(Buffer.compare(Buffer.from(cut.outline.buffer), Buffer.from(Float32Array.from(outline.points).buffer)) === 0, `${name} the outline for the hatching`);
  return cut;
}

test('cut open, the faces are the outline with its lines, whatever they are', () => {
  for (const type of shapesOf(library)) {
    for (const [width, thickness] of [[2.5, 1.8], [5, 1.8], [10, 3]]) {
      for (const pair of KINDS) for (const detail of DETAILS) checkCut(ring(type, width, thickness, pair), detail);
    }
  }
  for (const subject of Object.values(troubleSpots(library))) for (const detail of DETAILS) checkCut(subject, detail);
});

test('cut open it is closed too, in one piece, and half the ring holds half the metal', () => {
  for (const pair of KINDS) {
    const subject = ring('court', 5, 1.8, pair);
    const cut = checkCut(subject, 'drag');
    const points = cut.rows * cut.along;
    const topology = topologyOf(cut.indices, points);
    assert.deepEqual([topology.closed, topology.pieces, topology.used, points - topology.edges + cut.indices.length / 3], [true, 1, points, 2], JSON.stringify(pair));
    const expected = 0.5 * outlineVolume(linedOutline(subject, 'drag', library), 17.5) * flatSteps(192);
    near(measuresOf(cut.positions, cut.indices).volume / expected, 1, 1e-6, JSON.stringify(pair));
  }
});
