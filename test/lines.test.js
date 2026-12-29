// The outline of a band with a bevel, a step, lowered or raised, or grooves (design document, section 33, "Edges
// and grooves are part of the outline"). The expected values are worked out here: from that section,
// from the sizes of what is built, and from the plain band of section 16 as test/helpers/plain.js
// has it. The solid is in test/lines-solid.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyOf, loadLibrary } from './helpers/library.js';
import { DEEP, KINDS, NONE, PAIRS, bevel, groove, grooves, named, raised, ringWith, shapesOf, smallestBand, step, troubleSpots, tunings } from './helpers/lines.js';
import { has, list, rounds } from './helpers/outline.js';
import { lowerAt, plainBand } from './helpers/plain.js';
import { buildOutline, linedOutline } from '../core/profile.js';

const library = loadLibrary();
const DETAILS = ['rest', 'drag'];
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);
const same = (found, expected) => Buffer.compare(Buffer.from(found.buffer, found.byteOffset, found.byteLength), Buffer.from(expected.buffer, expected.byteOffset, expected.byteLength)) === 0;

const mirrored = ([x, y]) => [-x, y];

// ── A ring without lines ────────────────────────────────────────────────────

test('a ring without lines has the outline it had, to the last bit', () => {
  for (const type of shapesOf(library)) {
    for (const detail of DETAILS) {
      const subject = ring(type, 4, 1.7);
      const { profile, width, thickness, diameter } = subject;
      const expected = buildOutline({ profile, width, thickness, diameter }, detail, library);
      // As the stage hands it over, and as a file does: without a word about lines.
      for (const found of [linedOutline(subject, detail, library), linedOutline({ profile, width, thickness, diameter }, detail, library)]) {
        assert.equal(found.count, expected.count);
        assert.ok(same(found.points, expected.points) && same(found.normals, expected.normals), `${type}, ${detail}`);
      }
    }
  }
});

// ── Each line by hand, on a flat band of 5.0 × 1.8 mm ───────────────────────

test('a bevel: a straight line from the outside at b from the side, to the side at e below its upper corner', () => {
  // 0.8 wide and 0.6 deep: from (1.7, 1.8) to (2.5, 1.2), a line of exactly 1 mm. A corner reaches
  // 0.08 mm along both its parts, so 0.064 and 0.048 along the bevel.
  const subject = ring('flat', 5, 1.8, { edges: bevel() });
  const slant = [0.6, 0.8];
  for (const [detail, corner] of [['rest', 8], ['drag', 4]]) {
    const outline = linedOutline(subject, detail, library);
    has(outline, [2.5, 1.12], [1, 0]);
    has(outline, [2.436, 1.248], slant);
    has(outline, [1.764, 1.752], slant);
    has(outline, [1.62, 1.8], [0, 1]);
    rounds(outline, corner, [2.5, 1.12], [2.5, 1.2], [2.436, 1.248]);
    rounds(outline, corner, [1.764, 1.752], [1.7, 1.8], [1.62, 1.8]);
    // Between the two corners it is flat, and has the light of a flat face.
    const between = list(outline).filter(([x, y]) => x > 1.764 - 1e-9 && x < 2.436 + 1e-9 && y > 1);
    for (const [x, y, nx, ny] of between) {
      near(y, 1.2 + 0.75 * (2.5 - x), 1e-9, `at ${x}:`);
      near(nx, slant[0], 1e-9);
      near(ny, slant[1], 1e-9);
    }
    // "the left edge as the mirror image of the right"
    rounds(outline, corner, mirrored([1.62, 1.8]), mirrored([1.7, 1.8]), mirrored([1.764, 1.752]));
    rounds(outline, corner, mirrored([2.436, 1.248]), mirrored([2.5, 1.2]), mirrored([2.5, 1.12]));
  }
});

test('as deep as was asked for: a steeper bevel, and the walls of a step, of raised edges and of a groove as high as each is deep', () => {
  for (const [detail, corner] of [['rest', 8], ['drag', 4]]) {
    const outline = (details) => linedOutline(ring('flat', 5, 1.8, details), detail, library);
    // 0.75 wide and 1.0 deep: from (1.75, 1.8) to (2.5, 0.8), a line of exactly 1.25 mm. 0.08 mm along it is 0.048 and 0.064.
    const steep = outline({ edges: bevel(0.75, 1) });
    rounds(steep, corner, [2.5, 0.72], [2.5, 0.8], [2.452, 0.864]);
    rounds(steep, corner, [1.798, 1.736], [1.75, 1.8], [1.67, 1.8]);
    has(steep, [2.452, 0.864], [0.8, 0.6]);
    // A step of 0.6: the tread at 1.2, and the rounding of the shape at its outer corner, 0.178.
    const low = outline({ edges: step(0.8, 'lowered', 0.6) });
    rounds(low, corner, [2.5, 1.2 - 0.178], [2.5, 1.2], [2.5 - 0.178, 1.2]);
    rounds(low, corner, [1.78, 1.2], [1.7, 1.2], [1.7, 1.28]);
    rounds(low, corner, [1.7, 1.72], [1.7, 1.8], [1.62, 1.8]);
    // Raised edges of 0.6, and in the lower outside a groove of 0.8 that is 0.3 deep: from 1.2 down to 0.9.
    const high = outline({ edges: raised(0.8, 0.6), middle: groove(0.8, 0.5, 0.3) });
    rounds(high, corner, [1.78, 1.8], [1.7, 1.8], [1.7, 1.72]);
    rounds(high, corner, [1.7, 1.28], [1.7, 1.2], [1.62, 1.2]);
    rounds(high, corner, [0.48, 1.2], [0.4, 1.2], [0.4, 1.12]);
    rounds(high, corner, [0.4, 0.98], [0.4, 0.9], [0.32, 0.9]);
    // Two grooves of 0.8 that are 0.4 deep, at 1.4 from the middle.
    const two = outline({ middle: grooves(0.8, 0.4) });
    for (const [out, inn] of [[1.8, 1.72], [1, 1.08]]) for (const side of [1, -1]) has(two, [side * inn, 1.4], [0, 1], `the floor beside the wall at ${side * out}:`);
    rounds(two, corner, [1.8, 1.48], [1.8, 1.4], [1.72, 1.4]);
  }
});

test('a step: straight down by 0.35 mm at b from the side, then along the outside 0.35 lower, to the side', () => {
  const subject = ring('flat', 5, 1.8, { edges: step() });
  // "The outer corner of a step keeps the rounding of the shape": 0.02 + 0.2 × (0.45 × 1.8 − 0.02).
  const r = 0.178;
  for (const [detail, corner] of [['rest', 8], ['drag', 4]]) {
    const outline = linedOutline(subject, detail, library);
    rounds(outline, corner, [2.5, 1.45 - r], [2.5, 1.45], [2.5 - r, 1.45]);
    rounds(outline, corner, [1.78, 1.45], [1.7, 1.45], [1.7, 1.53]);
    rounds(outline, corner, [1.7, 1.72], [1.7, 1.8], [1.62, 1.8]);
    // The wall looks to the side of the band, the tread straight up.
    has(outline, [1.7, 1.53], [1, 0]);
    has(outline, [1.7, 1.72], [1, 0]);
    has(outline, [1.78, 1.45], [0, 1]);
    has(outline, [2.5 - r, 1.45], [0, 1]);
    for (const [x, y] of list(outline)) if (x > 1.78 + 1e-9 && x < 2.5 - r - 1e-9 && y > 1) near(y, 1.45, 1e-12, `the tread at ${x}:`);
    has(outline, [-1.7, 1.53], [-1, 0]);
    has(outline, [-2.5, 1.45 - r], [-1, 0]);
  }
});

test('a raised step: the band itself up to b from the side, straight down by g, and between the two walls the outside g lower', () => {
  // 0.8 wide on 1.8 mm, so 0.35 deep: the walls stand at ±1.7 and go down to 1.45. "The side and its two corners are those of the plain band."
  const subject = ring('flat', 5, 1.8, { edges: raised() });
  const r = 0.178;
  for (const [detail, corner] of [['rest', 8], ['drag', 4]]) {
    const outline = linedOutline(subject, detail, library);
    rounds(outline, corner, [2.5, 1.8 - r], [2.5, 1.8], [2.5 - r, 1.8], 'the edge of the band:');
    rounds(outline, corner, [1.78, 1.8], [1.7, 1.8], [1.7, 1.72], 'the top of the wall:');
    rounds(outline, corner, [1.7, 1.53], [1.7, 1.45], [1.62, 1.45], 'its foot:');
    rounds(outline, corner, [-1.62, 1.45], [-1.7, 1.45], [-1.7, 1.53], 'the foot on the left:');
    rounds(outline, corner, [-1.7, 1.72], [-1.7, 1.8], [-1.78, 1.8], 'the top on the left:');
    // The walls look at each other, and what lies between them straight up.
    has(outline, [1.7, 1.72], [-1, 0]);
    has(outline, [1.7, 1.53], [-1, 0]);
    has(outline, [-1.7, 1.53], [1, 0]);
    has(outline, [2.5 - r, 1.8], [0, 1]);
    has(outline, [1.62, 1.45], [0, 1]);
    has(outline, [0, 1.45], [0, 1]);
    for (const [x, y] of list(outline)) {
      if (y < 1 || Math.abs(x) > 2.5 - r - 1e-9) continue;
      if (Math.abs(x) < 1.62 + 1e-9) near(y, 1.45, 1e-12, `between the walls, at ${x}:`);
      if (Math.abs(x) > 1.78 - 1e-9) near(y, 1.8, 1e-12, `on the edge, at ${x}:`);
    }
  }
});

test('a groove between raised edges is cut into the lower outside, as into a plain one', () => {
  // 0.5 wide and 0.5 deep, from 1.45 down to 0.95: 0.8 mm of metal would allow 0.65.
  for (const [detail, corner] of [['rest', 8], ['drag', 4]]) {
    const outline = linedOutline(ring('flat', 5, 1.8, { edges: raised(), middle: groove() }), detail, library);
    rounds(outline, corner, [0.33, 1.45], [0.25, 1.45], [0.25, 1.37]);
    rounds(outline, corner, [0.25, 1.03], [0.25, 0.95], [0.17, 0.95]);
    rounds(outline, corner, [-0.17, 0.95], [-0.25, 0.95], [-0.25, 1.03]);
    rounds(outline, corner, [-0.25, 1.37], [-0.25, 1.45], [-0.33, 1.45]);
    has(outline, [0, 0.95], [0, 1]);
    rounds(outline, corner, [1.7, 1.53], [1.7, 1.45], [1.62, 1.45], 'the foot of the wall:');
  }
  // "0.3 mm of surface between them": on 3.8 mm a groove at a quarter of the 2.2 between the walls ends at −0.8, and the wall stands at −1.1.
  // Of the strip between the two the corners take 0.08 on either side.
  const close = list(linedOutline(ring('flat', 3.8, 1.8, { edges: raised(), middle: groove(0.5, 0.25) }), 'rest', library));
  const strip = close.filter(([x, y, , ny]) => x < -0.8 + 1e-9 && x > -1.1 - 1e-9 && y > 1.45 - 1e-9 && ny > 1 - 1e-12);
  near(strip[0][0], -0.88, 1e-9);
  near(strip.at(-1)[0], -1.02, 1e-9);
  for (const [x, y] of strip) near(y, 1.45, 1e-12, `at ${x}:`);
});

test('a groove: straight down by g, along the outside g lower, and straight up', () => {
  // 0.5 wide in the middle, so 0.5 deep: walls at 0.25 and −0.25, the floor at 1.3.
  for (const [detail, corner] of [['rest', 8], ['drag', 4]]) {
    const outline = linedOutline(ring('flat', 5, 1.8, { middle: groove() }), detail, library);
    rounds(outline, corner, [0.33, 1.8], [0.25, 1.8], [0.25, 1.72]);
    rounds(outline, corner, [0.25, 1.38], [0.25, 1.3], [0.17, 1.3]);
    rounds(outline, corner, [-0.17, 1.3], [-0.25, 1.3], [-0.25, 1.38]);
    rounds(outline, corner, [-0.25, 1.72], [-0.25, 1.8], [-0.33, 1.8]);
    // The walls look at each other, the floor straight up.
    has(outline, [0.25, 1.72], [-1, 0]);
    has(outline, [0.25, 1.38], [-1, 0]);
    has(outline, [-0.25, 1.38], [1, 0]);
    has(outline, [0.17, 1.3], [0, 1]);
    has(outline, [0, 1.3], [0, 1]);
  }
});

test('a groove off the middle and two grooves stand where section 27 puts them', () => {
  const walls = (subject) => [...new Set(list(linedOutline(subject, 'rest', library))
    .filter(([x, y, nx]) => Math.abs(nx) > 1 - 1e-12 && y > 1.32 && Math.abs(x) < 2.4)
    .map(([x, , nx]) => `${nx > 0 ? 'right' : 'left'} at ${x.toFixed(6)}`))];
  // "counted from the left of the cross-section": a third of 5 mm is 0.17 × 5 = 0.85 left of the middle.
  assert.deepEqual(walls(ring('flat', 5, 1.8, { middle: groove(0.5, 0.33) })), ['left at -0.600000', 'right at -1.100000']);
  // "at 0.22 and 0.78 of the free outside": 0.28 × 5 = 1.4 from the middle.
  assert.deepEqual(walls(ring('flat', 5, 1.8, { middle: grooves() })), ['left at 1.650000', 'right at 1.150000', 'left at -1.150000', 'right at -1.650000']);
  // Between two bevels of 0.8 the free outside is 3.4 mm: 0.28 × 3.4 = 0.952.
  assert.deepEqual(walls(ring('flat', 5, 1.8, { edges: bevel(), middle: grooves() })), ['left at 1.202000', 'right at 0.702000', 'left at -0.702000', 'right at -1.202000']);
});

// ── On a round band ─────────────────────────────────────────────────────────

test('a court of 4.0 × 1.7 mm: the bevel goes 0.46 deep, and what stays of the side is shared with the inside corner', () => {
  // The dome is 0.612, the inside curve 0.374 and the side 0.714 mm. The upper corner lies at 1.088.
  const outline = linedOutline(ring('court', 4, 1.7, { edges: bevel() }), 'rest', library);
  const [foot, line] = [1.088 - 0.464, 1.2]; // 0.714 − 0.25 = 0.464 deep, 0.8 wide
  const radius = (4 + 0.612 ** 2) / (2 * 0.612);
  const top = 1.7 - radius + Math.sqrt(radius ** 2 - line ** 2);
  // Both inside corners keep their 0.20078, so of the 0.25 mm of side 0.04922 is left. A tenth of that
  // stays straight, and the new corner has the rest instead of 0.08.
  const r = 0.9 * (0.25 - 0.20078);
  const long = Math.hypot(0.8, top - foot);
  const way = [-0.8 / long, (top - foot) / long];
  const slant = [way[1], -way[0]];
  has(outline, [2, foot - r], [1, 0]);
  rounds(outline, 8, [2, foot - r], [2, foot], [2 + r * way[0], foot + r * way[1]]);
  has(outline, [2 + r * way[0], foot + r * way[1]], slant);
  has(outline, [line - 0.08 * way[0], top - 0.08 * way[1]], slant, 'the upper corner has its 0.08:');
  has(outline, [2, 0.374 + 0.20078], [1, 0], 'the inside corner:');
});

test('a step on a court keeps the rounding of the shape along the outside, and has what is left of it along the side', () => {
  const outline = linedOutline(ring('court', 4, 1.7, { edges: step() }), 'rest', library);
  // 0.714 − 0.35 − 0.20078 = 0.16322 stays above the inside corner, and a tenth of it straight.
  const under = 0.9 * (0.364 - 0.20078);
  has(outline, [2, 1.088 - 0.35 - under], [1, 0]);
  // The curve ends 0.20078 along the arc, 0.35 lower than on the plain band.
  const radius = (4 + 0.612 ** 2) / (2 * 0.612);
  const angle = Math.atan2(2, radius - 0.612) - 0.20078 / radius;
  has(outline, [radius * Math.sin(angle), 1.7 - radius + radius * Math.cos(angle) - 0.35], [Math.sin(angle), Math.cos(angle)]);
});

test('raised edges on a court: the side and its two corners stay as they are, and between the walls the dome lies 0.35 lower', () => {
  // 4.0 × 1.7 mm. An arc through (2, 1.088) and (0, 1.7); 1.5 from the middle there is 1.163 mm of metal, so there is room for the 0.35.
  const subject = ring('court', 4, 1.7, { edges: raised() });
  const radius = (4 + 0.612 ** 2) / (2 * 0.612);
  const height = (x) => 1.7 - radius + Math.sqrt(radius ** 2 - x ** 2);
  for (const [detail, { corner, side }] of Object.entries(library.rules.outline)) {
    const [found, plain] = [linedOutline(subject, detail, library), buildOutline(subject, detail, library)].map(list);
    // From the inside corner up to where the rounding of the edge ends, and on the other side the same way down.
    const count = 2 * corner + side;
    const down = found.length - (plain.length - (2 * corner + side + library.rules.outline[detail].face)); // where that begins on the left
    for (const [from, to] of [[0, 0], [down, 2 * corner + side + library.rules.outline[detail].face]]) {
      for (let v = 0; v < count; v += 1) assert.ok(Math.hypot(...found[from + v].map((value, k) => value - plain[to + v][k])) < 1e-12, `${detail}, point ${v}: ${found[from + v]}, not ${plain[to + v]}`);
    }
    for (const [x, y, nx, ny] of found) {
      if (y < 1 || Math.abs(Math.abs(x) - 1.2) < 0.08) continue;
      if (Math.abs(x) > 1.8) continue; // the rounding of the edge, held above
      near(y, height(x) - (Math.abs(x) < 1.2 ? 0.35 : 0), 1e-9, `${detail}, at ${x}:`);
      near(Math.hypot(nx - x / radius, ny - Math.sqrt(1 - (x / radius) ** 2)), 0, 1e-9, `${detail}, the direction at ${x}:`);
    }
    // The wall is as high as the edge is deep, less 0.08 for the corner at either end.
    const wall = found.filter(([x, , nx]) => x === 1.2 && nx === -1).map(([, y]) => y);
    near(Math.max(...wall), height(1.2) - 0.08, 1e-9);
    near(Math.min(...wall), height(1.2) - 0.35 + 0.08, 1e-9);
    assert.ok(found.some(([x, y]) => x === 0 && y === 1.7 - 0.35), 'the middle of the outside, exactly');
  }
});

test('raised edges on a High dome: the wall goes straight down, and the lower outside rises from its foot towards the middle', () => {
  // 2.5 × 2.4 mm is half a circle of 1.25 round (0, 1.15). At 0.75 from the middle, 0.5 from the side, it lies 1.0 above that: 2.15, and 0.35 lower 1.8.
  const subject = ring('half-round', 2.5, 2.4, { edges: raised(0.5) });
  assert.deepEqual([subject.edges.width, subject.edges.depth], [0.5, 0.35]);
  const turned = Math.asin(0.6);
  /** The point of the outside, or of the lower part, at an angle from the middle, and where the line on from there, the way it goes, comes to the wall. */
  const at = (angle, down) => {
    const [x, y] = [1.25 * Math.sin(angle), 1.15 - down + 1.25 * Math.cos(angle)];
    return { point: [x, y], meets: [0.75, y - (0.75 - x) * Math.tan(angle)] };
  };
  for (const [detail, corner] of [['rest', 8], ['drag', 4]]) {
    const outline = linedOutline(subject, detail, library);
    const [above, below] = [at(turned + 0.08 / 1.25, 0), at(turned - 0.08 / 1.25, 0.35)];
    rounds(outline, corner, above.point, above.meets, [0.75, 2.07], 'the top of the wall:');
    rounds(outline, corner, [0.75, 1.88], below.meets, below.point, 'its foot:');
    has(outline, [0, 2.05], [0, 1], 'the middle:');
  }
});

test('on a dome the floor follows the outside, and both walls are as high as the groove is deep', () => {
  // A High dome of 2.5 × 2.4 mm is half a circle of 1.25 mm; a groove of 0.3 at a quarter ends 0.775 from its middle.
  const subject = ring('half-round', 2.5, 2.4, { middle: groove(0.3, 0.25) });
  assert.deepEqual([subject.middle.at, subject.middle.depth], [[-0.625], 0.3]);
  const height = (x) => 1.15 + Math.sqrt(1.25 ** 2 - x ** 2);
  const all = list(linedOutline(subject, 'rest', library));
  for (const [wall, looks] of [[-0.475, -1], [-0.775, 1]]) {
    // Between its two corners a wall is straight: from 0.08 under the outside to 0.08 over the floor.
    const ys = all.filter(([x, , nx]) => Math.abs(x - wall) < 1e-12 && nx === looks).map(([, y]) => y);
    near(Math.max(...ys), height(wall) - 0.08, 1e-9, `the wall at ${wall}, above:`);
    near(Math.min(...ys), height(wall) - 0.3 + 0.08, 1e-9, `the wall at ${wall}, below:`);
  }
  // The two stand at different heights: the outer one 0.175 mm lower.
  near(height(-0.475) - height(-0.775), 0.1755, 1e-4);
  // The floor between its corners: 0.08 along the arc from either wall.
  const [near0, far0] = [[0.475, 0.08], [0.775, -0.08]].map(([x, along]) => -1.25 * Math.sin(Math.asin(x / 1.25) + along / 1.25));
  const floor = all.filter(([x, y]) => x < near0 + 1e-9 && x > far0 - 1e-9 && y > 1);
  near(floor[0][0], near0, 1e-9);
  near(floor.at(-1)[0], far0, 1e-9);
  assert.ok(floor.length > 2);
  for (const [x, y] of floor) near(y, height(x) - 0.3, 1e-9, `the floor at ${x}:`);
});

test('a bevel and a step on a Ridge, where the outside is a straight slope', () => {
  // 6.5 × 2.5 mm: the ridge is 1.55 high and the inside curve 0.35, so the upper corner lies at 0.95 and the slope runs to (0, 2.52).
  const slope = 1.57 / 3.25;
  const height = (x) => 0.95 + slope * (3.25 - x);
  const long = Math.hypot(1, slope);
  const bevelled = linedOutline(ring('knife-edge', 6.5, 2.5, { edges: bevel() }), 'rest', library);
  // 0.6 of side less 0.25: 0.35 deep. The upper corner ends 0.08 up the slope.
  has(bevelled, [2.45 - 0.08 / long, height(2.45) + (0.08 * slope) / long], [slope / long, 1 / long]);
  const stepped = linedOutline(ring('knife-edge', 6.5, 2.5, { edges: step() }), 'rest', library);
  has(stepped, [2.45, height(2.45) - 0.08], [1, 0]);
  has(stepped, [2.45, height(2.45) - 0.35 + 0.08], [1, 0]);
  has(stepped, [2.45 + 0.08 / long, height(2.45) - 0.35 - (0.08 * slope) / long], [slope / long, 1 / long]);
  has(stepped, [0, 2.5], [0, 1], 'the ridge stays:');
});

// ── Where the edges are at their softest ────────────────────────────────────

test('on a thick band with the softest edges a bevel starts and ends on the rounding, and stays within it', () => {
  // Flat, 3.0 × 3.0 mm: the corner is rounded over 0.45 × 3 = 1.35 mm, so at the distance s from the side the
  // outside lies (√1.35 − √s)² under the top, and as far from the side as it is s under it. A bevel of 0.5 starts
  // there at x = 1.0, and 0.6 under the top, where the side of the plain band would be, the outside is at
  // s = (√1.35 − √0.6)² = 0.15: x = 1.35.
  const outline = linedOutline(ring('flat', 3, 3, { edges: bevel(0.5), tuning: { edge: 1 } }), 'rest', library);
  const [px, py] = [1, 3 - (Math.sqrt(1.35) - Math.sqrt(0.5)) ** 2];
  const [qx, qy] = [1.35, 2.4];
  const long = Math.hypot(qx - px, qy - py);
  const slant = [(py - qy) / long, (qx - px) / long];
  has(outline, [px + 0.08 * slant[1], py - 0.08 * slant[0]], slant);
  has(outline, [qx - 0.08 * slant[1], qy + 0.08 * slant[0]], slant);
});

test('where the rounding of the edge is wider than a raised edge, the wall stands on it and the rounding goes on below', () => {
  // The same band: the outside lies (√1.35 − √s)² under the top at the distance s from the side, up to 1.35. A raised edge of 0.5 ends at x = 1, and the
  // rounding at x = 0.15.
  const outline = linedOutline(ring('flat', 3, 3, { edges: raised(0.5), tuning: { edge: 1 } }), 'rest', library);
  const height = (x) => 3 - (Math.abs(x) < 0.15 ? 0 : (Math.sqrt(1.35) - Math.sqrt(1.5 - Math.abs(x))) ** 2);
  near(height(1), 2.7932, 1e-4);
  let [edge, onRounding, flat] = [0, 0, 0];
  for (const [x, y, nx] of list(outline)) {
    if (y < 1.65 - 1e-9 || Math.abs(Math.abs(x) - 1) < 0.08) continue;
    near(y, height(x) - (Math.abs(x) < 1 ? 0.35 : 0), 1e-9, `at ${x}:`);
    if (Math.abs(x) > 1) edge += 1;
    else if (Math.abs(x) > 0.15) onRounding += 1;
    else flat += 1;
    if (Math.abs(x) < 0.15) near(nx, 0, 1e-12, `the direction at ${x}:`);
  }
  assert.ok(edge > 14 && onRounding > 14 && flat > 2, `${edge}, ${onRounding}, ${flat}`);
  const wall = list(outline).filter(([x, , nx]) => x === 1 && nx === -1).map(([, y]) => y);
  near(Math.max(...wall), height(1) - 0.08, 1e-9);
  near(Math.min(...wall), height(1) - 0.35 + 0.08, 1e-9);
});

// ── The points ──────────────────────────────────────────────────────────────

test('new parts have a point every 0.1 mm at the least, 0.2 while dragging, with both ends of every part', () => {
  for (const [detail, apart, side] of [['rest', 0.1, 7], ['drag', 0.2, 3]]) {
    const outline = linedOutline(ring('flat', 5, 1.8, { edges: bevel(), middle: groove() }), detail, library);
    const all = list(outline);
    // The straight stretches between the corners, 0.08 shorter at both ends, and how many steps they take at the least.
    for (const [name, length, at] of [
      ['bevel', 0.84, ([x, y]) => x > 1.763 && x < 2.437 && y > 1],
      ['wall', 0.34, ([x, , nx]) => x === 0.25 && nx === -1],
      ['floor', 0.34, ([x, y]) => y < 1.3 + 1e-9 && y > 1.29 && Math.abs(x) < 0.171],
    ]) {
      const part = all.filter(at);
      const steps = part.slice(1).map((point, k) => Math.hypot(point[0] - part[k][0], point[1] - part[k][1]));
      near(steps.reduce((sum, one) => sum + one, 0), length, 1e-9, `${detail}, ${name}:`);
      assert.ok(Math.max(...steps) <= apart + 1e-9, `${detail}, ${name}: ${Math.max(...steps)} mm apart`);
      assert.ok(steps.length <= Math.ceil(length / apart) + 1, `${detail}, ${name}: ${steps.length} steps are more than it needs`);
    }
    // "The inside and the sides keep the points of section 16."
    assert.equal(all.filter(([x, , nx]) => x === 2.5 && nx === 1).length, side + 2, `${detail}: a side, with the ends of its two curves`);

    // The outside between raised edges is a new part as well: 1.62 to −1.62, and a wall of 0.35 less its two corners.
    const high = list(linedOutline(ring('flat', 5, 1.8, { edges: raised() }), detail, library));
    for (const [name, length, at] of [['between the walls', 3.24, ([, y]) => Math.abs(y - 1.45) < 1e-9], ['the wall', 0.19, ([x, , nx]) => x === 1.7 && nx === -1]]) {
      const part = high.filter(at);
      const steps = part.slice(1).map((point, k) => Math.hypot(point[0] - part[k][0], point[1] - part[k][1]));
      near(steps.reduce((sum, one) => sum + one, 0), length, 1e-9, `${detail}, ${name}:`);
      assert.ok(Math.max(...steps) <= apart + 1e-9 && steps.length <= Math.ceil(length / apart) + 1, `${detail}, ${name}: ${steps.length} steps, ${Math.max(...steps)} mm apart`);
    }
    assert.equal(high.filter(([x, , nx]) => x === 2.5 && nx === 1).length, side + 2, `${detail}: the side under a raised edge`);
  }
});

// ── Every pair on every shape ───────────────────────────────────────────────

/** What section 33 makes of the outside: the height of the metal at x, and where the new corners lie. */
function expectedOutside(subject, plain) {
  const { edges, middle } = subject;
  const { half, upper, top } = plain;
  const line = half - (edges.width ?? 0);
  const lower = lowerAt(subject)(0);
  const inner = (x) => top(x) - lower; // between the edges
  const corners = [];
  let edge = top;
  if (edges.type === 'bevel') {
    const foot = upper - edges.depth;
    // To the side, or to the rounding of the edge where that comes lower than the bevel.
    let [low, high] = [line, half];
    if (edges.depth >= plain.outer) low = half;
    for (let k = 0; k < 60 && low < half; k += 1) {
      const x = (low + high) / 2;
      if (top(x) > foot) low = x;
      else high = x;
    }
    edge = (x) => (x > low ? top(x) : foot + ((top(line) - foot) * (low - x)) / (low - line)); // under its foot the rounding is still there
    corners.push([low, foot], [line, top(line)]);
  }
  if (lower) corners.push([line, inner(line)], [line, top(line)]);
  else if (edges.type === 'step') {
    edge = plain.tread(line, edges.depth, Math.min(plain.outer, 0.9 * (plain.side - edges.depth - plain.inner)));
    corners.push([line, edge(line)], [line, top(line)]);
  }
  const walls = (middle.at ?? []).flatMap((at) => [at - middle.width / 2, at + middle.width / 2]);
  return {
    height: (x) => {
      if (Math.abs(x) > line) return edge(Math.abs(x));
      return inner(x) - ((middle.at ?? []).some((at) => Math.abs(x - at) < middle.width / 2) ? middle.depth : 0);
    },
    walls: [...(edges.type === 'step' ? [-line, line] : []), ...walls],
    corners: [...corners, ...corners.map(mirrored), ...walls.flatMap((x) => [[x, inner(x)], [x, inner(x) - middle.depth]])],
  };
}

const angleBetween = ([ax, ay], [bx, by]) => (Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180) / Math.PI;

function checkOutline(subject, detail) {
  const name = `${named(subject)}, ${detail}:`;
  const outline = linedOutline(subject, detail, library);
  const all = list(outline);
  const { count } = outline;
  const plain = plainBand(subject, library);
  const old = buildOutline(subject, detail, library);
  const { corner, side, face } = library.rules.outline[detail];
  const { half, top, bottom } = plain;

  // "The two inside corners do not change", nor does the inside: the curve at C1 at the start, the one at C4 and the inside at the end.
  const last = count - corner - face; // where the curve at C4 begins
  for (const key of ['points', 'normals']) {
    assert.ok(same(outline[key].subarray(0, 2 * corner), old[key].subarray(0, 2 * corner)), `${name} the first inside corner`);
    assert.ok(same(outline[key].subarray(2 * last), old[key].subarray(2 * (old.count - corner - face))), `${name} the inside`);
  }
  // Both sides are there, so the ring is as wide as it says. The height is exact where the middle is whole.
  for (const [from, x] of [[corner, half], [last - side, -half]]) {
    for (let v = from; v < from + side; v += 1) assert.deepEqual(all[v].slice(0, 1).concat(all[v].slice(2)), [x, Math.sign(x), 0], `${name} the side at ${v}`);
  }
  const { height, walls, corners } = expectedOutside(subject, plain);
  assert.ok(all.some(([x, y]) => x === 0 && y === 0), `${name} the middle of the inside`);
  const lower = lowerAt(subject)(0);
  const wall = half - (subject.edges.width ?? 0);
  if (walls.every((x) => Math.abs(x) > 0.08) && height(0) === top(0) - lower) assert.ok(all.some(([x, y]) => x === 0 && y === subject.thickness - lower), `${name} the middle of the outside`);

  // From the right side over the outside to the left. It never turns back, and the metal under it is never gone, so no edge crosses another.
  const apart = { rest: 0.1, drag: 0.2 }[detail];
  let onLine = 0;
  for (let v = corner - 1; v <= last; v += 1) {
    const [x, y, nx, ny] = all[v];
    assert.ok(Math.abs(x) <= half && y <= top(x) + 1e-9 && y >= bottom(x) - 1e-9, `${name} the point ${x}, ${y} lies outside the plain band`);
    // "At least 0.8 mm of metal stays under the middle that is cut lower" (D213), and under a groove in it too.
    if (lower && Math.abs(x) <= wall) assert.ok(y - bottom(x) > 0.8 - 1e-6, `${name} ${y - bottom(x)} mm of metal at ${x}`);
    near(Math.hypot(nx, ny), 1, 1e-12, `${name} the direction at ${v}:`);
    if (v === last) break;
    const [bx, by, mx, my] = all[v + 1];
    const long = Math.hypot(bx - x, by - y);
    assert.ok(bx <= x, `${name} it turns back at ${x}`);
    assert.ok(long > 1e-5, `${name} two points ${long} mm apart at ${x}, ${y}`);
    if (v > corner + side && v < last - side - 1) assert.ok(long <= apart + 1e-9, `${name} ${long} mm without a point at ${x}, ${y}`);
    // The light: the face between two points looks no other way than its ends do, and these do not differ by more than a step of
    // a square corner. So a flat face is flat up to its corner, and a corner is never spread over a face. Only a face too short
    // to see may turn more: in a sharper corner, or where a corner has far less room along one of its parts, such as the side under a step.
    const face2 = [(by - y) / long, (x - bx) / long];
    const turn = angleBetween([nx, ny], [mx, my]);
    near(angleBetween(face2, [nx, ny]) + angleBetween(face2, [mx, my]), turn, 1e-4, `${name} the light at ${x}, ${y}:`);
    assert.ok(turn < { rest: 17, drag: 38 }[detail] || long < { rest: 0.04, drag: 0.07 }[detail], `${name} the light turns ${turn} degrees over ${long} mm at ${x}, ${y}`);
    // Away from the new corners it is exactly where section 33 puts it.
    if (v <= corner + side || v >= last - side) continue;
    if (corners.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 0.1)) continue;
    if (walls.some((wall) => Math.abs(x - wall) < 1e-9)) continue;
    near(y, height(x), 1e-8, `${name} at ${x}:`);
    onLine += 1;
  }
  assert.ok(onLine > 0 || half < 1.6, `${name} nothing was compared`);

  // "the left edge as the mirror image of the right"
  if (!subject.middle.at || subject.middle.at.length === 2 || subject.middle.at[0] === 0) {
    for (let v = 0; v <= last + corner - 1; v += 1) {
      const [x, y, nx, ny] = all[v];
      const [ox, oy, mx, my] = all[last + corner - 1 - v];
      assert.ok(Math.hypot(x + ox, y - oy) < 1e-12 && Math.hypot(nx + mx, ny - my) < 1e-9, `${name} the other side of ${x}, ${y}`);
    }
  }
  return outline;
}

test('every pair of an edge and a middle, at its smallest and largest, on every shape at the ends of its ranges', () => {
  let count = 0;
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const [width, thickness] of [[2.5, 1.5], [2.5, 3], [4.1, 1.8], [10, 0.8], [10, 3]]) {
        for (const pair of PAIRS) {
          const subject = ring(type, width, thickness, { ...pair, tuning });
          if (subject.edges.type === 'none' && subject.middle.type === 'none') continue;
          for (const detail of DETAILS) checkOutline(subject, detail);
          count += 1;
        }
      }
    }
  }
  assert.ok(count > 4100, `${count} rings`);
});

test('every kind of edge with every kind of middle, on the smallest band of each shape that has room for both', () => {
  const found = shapesOf(library).map((type) => [...KINDS, ...DEEP].map((pair) => {
    const subject = smallestBand(library, type, pair);
    if (!subject) return null;
    for (const detail of DETAILS) checkOutline(subject, detail);
    return `${subject.width} × ${subject.thickness}`;
  }));
  // A line in the middle of a Ridge is left off (section 28); everything else has a band.
  assert.deepEqual(found.map((row) => row.filter((band) => band !== null).length), [15, 15, 15, 15, 15, 4]);
});

test('the places where it is most likely to go wrong', () => {
  const spots = troubleSpots(library);
  for (const [name, subject] of Object.entries(spots)) {
    assert.ok(subject.edges.type !== 'none' || subject.middle.type !== 'none', name);
    for (const detail of DETAILS) checkOutline(subject, detail);
  }
  // They are what their names say.
  const spot = (name) => spots[name] ?? assert.fail(name);
  const beside = ({ width, edges, middle }) => width / 2 - edges.width - Math.max(...middle.at.map(Math.abs)) - middle.width / 2;
  near(beside(spot('a groove with 0.3 mm to a bevel')), 0.3, 1e-9);
  near(beside(spot('two grooves with 0.3 mm to a step')), 0.3, 1e-9);
  assert.equal(spot('two grooves of 1.2 mm on the narrowest band that holds them').middle.width, 1.2);
  assert.ok(ring('flat', 4, 1.8, { middle: grooves(1.2) }).middle.width < 1.2);
  assert.equal(spot('a groove that got shallower').middle.depth, 0.4);
  near(plainBand(spot('a bevel on a court with 0.6 mm of side'), library).side, 0.6, 1e-9);
  // Raised edges: nothing between a wall and a groove but 0.3 mm, the rounding of the band past the wall, and the least depth and metal of section 28.
  near(beside(spot('a groove with 0.3 mm to a raised edge')), 0.3, 1e-9);
  near(beside(spot('two grooves with 0.3 mm to a raised edge')), 0.3, 1e-9);
  assert.ok(plainBand(spot('raised edges narrower than the softest edges are round'), library).outer > 2 * 0.5);
  near(plainBand(spot('the widest raised edges with a hair of the rounding between them'), library).outer - 1.1, 0.025, 1e-9);
  assert.deepEqual([spot('raised edges that got less deep on the thinnest band').edges.depth, spot('raised edges that got less deep on the thinnest band').edges.under], [0.3, 0.8]);
  assert.equal(spot('raised edges and a groove, with 0.8 mm under it').middle.under, 0.8);
  const steep = (subject) => { const { top, half } = plainBand(subject, library); const x = half - subject.edges.width; return (Math.atan((top(x - 1e-6) - top(x + 1e-6)) / 2e-6) * 180) / Math.PI; };
  assert.ok(steep(spot('raised edges on a High dome')) > 40 && steep(spot('raised edges on the steepest Ridge')) > 59);
  const { half, over } = plainBand(spot('raised edges on the ridge itself'), library);
  assert.ok(half - 1.1 < over.tip, 'the wall stands on the rounded ridge');
  // The deepest there are, each as deep as its name says. Section 28: 0.42 × 2.0 of side less 0.25 is 0.59.
  const depthOf = (name, place = 'edges') => spot(name)[place].depth;
  assert.deepEqual([depthOf('the deepest bevels'), depthOf('the steepest bevels on the narrowest band'), depthOf('the deepest steps, with 0.25 mm of side')], [1, 1, 0.59]);
  // Where the inside corner is rounded over more than that, a hair of side stays above it: on 0.42 × 3.0 = 1.26 mm of side 0.02 + 0.6 × (0.45 × 1.26 − 0.02).
  near(depthOf('the deepest bevels on a dome'), 1.26 - 0.3482 - 0.01, 1e-6);
  near(depthOf('the deepest bevels, with a hair of side above the softest inside corner'), 1.7 - 0.45 * 1.7 - 0.01, 1e-6); // 0.925
  assert.deepEqual([depthOf('the deepest steps on the thinnest band for them'), depthOf('the deepest steps on the softest edges'), depthOf('the deepest raised edges'), depthOf('raised edges that are deeper than they are wide'), depthOf('the deepest raised edges on the softest edges'), depthOf('the deepest raised edges on a High dome')], [0.6, 0.6, 0.6, 0.6, 0.6, 0.6]);
  assert.deepEqual([depthOf('the deepest raised edges with a groove that got shallower', 'middle'), depthOf('the shallowest raised edges and grooves'), depthOf('the shallowest raised edges and grooves', 'middle')], [0.4, 0.3, 0.3]);
});

// ── The numbers are the library's ───────────────────────────────────────────

test('how far a corner reaches and how far apart the points lie are numbers of the library', () => {
  const tuned = copyOf(library);
  tuned.rules.lines.reach = 0.05;
  tuned.rules.lines.apart.rest = 0.03;
  const subject = ring('flat', 5, 1.8, { edges: bevel(), middle: groove() });
  const outline = linedOutline(subject, 'rest', tuned);
  rounds(outline, 8, [2.5, 1.15], [2.5, 1.2], [2.46, 1.23]);
  const steps = list(outline).filter(([x, y]) => x > 1.8 && x < 2.4 && y > 1);
  near(Math.hypot(steps[1][0] - steps[0][0], steps[1][1] - steps[0][1]), 0.9 / 30, 1e-9);
  // "at most 45 % of the shorter part": the walls are 0.5 mm high, so 0.225, and a tenth of them stays straight.
  tuned.rules.lines.reach = 0.4;
  const large = linedOutline(subject, 'rest', tuned);
  rounds(large, 8, [0.475, 1.8], [0.25, 1.8], [0.25, 1.575]);
  rounds(large, 8, [0.25, 1.525], [0.25, 1.3], [0.025, 1.3]);
});

test('an unknown level of detail is a mistake of the caller', () => {
  assert.throws(() => linedOutline(ring('flat', 5, 1.8, { edges: bevel() }), 'fine', library), RangeError);
});
