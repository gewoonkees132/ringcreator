// Rings with hammering or sparkle for the tests, and what their solid has to be, whatever lies beside the
// pattern (design document, sections 16, 27, 28 and 33). Where its points lie is in test/relief.test.js.

import assert from 'node:assert/strict';
import { buildBand } from '../../core/band.js';
import { outlineVolume } from '../../core/measure.js';
import { linedOutline } from '../../core/profile.js';
import { withoutBorders } from './library.js';
import { beads, bevel, groove, grooves, named, raised, ringWith, rowsOf, step } from './lines.js';
import { checkFollowed, crossingOf, floorsOf, isGrid, reachOf, surveyOf } from './solid.js';

export const sparkle = (where = 'between') => ({ type: 'sparkle', where });
export const hammered = (size = 1.25, where = 'between') => ({ type: 'hammered', size, where });
/** Both patterns, on what they cover from the start and on all of the outside, with the smallest and the largest dents. */
export const PATTERNS = [sparkle(), hammered(1.6, 'all'), sparkle('all'), hammered(1)];
const DEEPEST = { sparkle: 0.3, hammered: 0.12 }; // mm, section 33

const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message} ${value}, not ${expected} ± ${within}`);

/**
 * Holds the mesh of a ring with a pattern against sections 16 and 33: one closed solid, in which every point
 * went from its place on the band straight into the metal, no deeper than it may, and past nothing else. At rest that holds
 * for the grid from which the mesh is made, and then for the mesh itself, whose points lie on the borders of dents and facets and on the
 * feet of beads beside them.
 * @param {number} [below] mm: how much deeper a point may lie than those beside it where the ways down come together
 * @returns {{around: number, along: number, positions: Float32Array, indices: Uint32Array, taken: number, covered: number}} the mesh as the app has it;
 *   `taken` is how many mm³ the pattern takes away, `covered` how many mm² of the outside carry it
 */
export function checkPattern(subject, detail, library, below = 3e-6) {
  const name = `${named(subject)}, ${detail}:`;
  const { type } = subject.surface;
  assert.ok(DEEPEST[type], `${name} no pattern`);
  const mesh = buildBand(subject, detail, withoutBorders(library));
  const { around, along, positions, indices } = mesh;
  const outline = linedOutline(subject, detail, library);
  const { count, points, normals } = outline;
  assert.equal(along, count, name);
  // A bright strip beside a pattern, a line and the sides keep the cut of section 16.
  assert.ok(isGrid(indices, around, along, reachOf(mesh, outline, subject)), `${name} the grid`);
  assert.ok(indices.length / 3 < 1_000_000, `${name} ${indices.length / 3} triangles`);

  // The deepest place of every row of points, on the cross-section.
  const [half, inner] = [subject.width / 2, subject.diameter / 2];
  const deep = points.slice();
  const depth = new Float64Array(along);
  const section = new Float64Array(2 * around * along); // x and y of every point, as the outline has them
  for (let u = 0, p = 0; u < around; u += 1) {
    for (let v = 0; v < along; v += 1, p += 1) {
      const x = section[2 * p] = positions[3 * p + 2] - half;
      const y = section[2 * p + 1] = Math.sqrt(positions[3 * p] ** 2 + positions[3 * p + 1] ** 2) - inner;
      const far = Math.sqrt((x - points[2 * v]) ** 2 + (y - points[2 * v + 1]) ** 2);
      if (far <= depth[v]) continue;
      depth[v] = far;
      deep[2 * v] = x;
      deep[2 * v + 1] = y;
    }
  }
  const { corner, face } = library.rules.outline[detail];
  const isOutside = (v) => v >= corner && v < along - corner - face;
  const isShaped = (v) => isOutside(v) && subject.strips.some(({ from, to, bright }) => !bright && points[2 * v] > from && points[2 * v] < to);
  // On a Ridge the points beside the middle go down at a slant. They go further than they lie under their slope, and a point beside
  // them that stays is looked at from that side too.
  const isRidge = subject.profile.type === 'knife-edge';
  const back = normals.slice(); // the way back from the deepest place, or square to a point that stays
  for (let v = 0; v < along; v += 1) if (depth[v] > 1e-3) for (const k of [2 * v, 2 * v + 1]) back[k] = (points[k] - deep[k]) / depth[v];
  const outward = back.slice();
  let covered = 0;
  for (let v = 0; v < along; v += 1) {
    if (!isOutside(v)) continue;
    const moved = isRidge && depth[v] <= 1e-3 ? [v - 1, v + 1].find((w) => depth[w] > 1e-3) : undefined;
    if (moved !== undefined) for (const k of [0, 1]) outward[2 * v + k] = back[2 * moved + k];
    if (!isShaped(v)) continue;
    if (!isRidge) assert.ok(depth[v] <= DEEPEST[type] + 3e-6, `${name} ${depth[v]} mm deep`);
    covered += Math.hypot(points[2 * v] - points[2 * v - 2], points[2 * v + 1] - points[2 * v - 1]);
  }
  const away = new Float32Array(3 * around * along);
  let [above, beside] = [0, 0];
  for (let u = 0, p = 0; u < around; u += 1) {
    for (let v = 0; v < along; v += 1, p += 1) {
      const bx = back[2 * v];
      const by = back[2 * v + 1];
      const dx = section[2 * p] - points[2 * v];
      const dy = section[2 * p + 1] - points[2 * v + 1];
      above = Math.max(above, dx * bx + dy * by);
      if (depth[v] > 1e-3) beside = Math.max(beside, Math.abs(dx * by - dy * bx));
      const out = section[2 * p + 1] + inner;
      away[3 * p] = (outward[2 * v + 1] * positions[3 * p]) / out;
      away[3 * p + 1] = (outward[2 * v + 1] * positions[3 * p + 1]) / out;
      away[3 * p + 2] = outward[2 * v];
    }
  }
  assert.ok(above < 3e-6, `${name} a point stands ${above} mm above the band`);
  assert.ok(beside < 4e-6, `${name} a point lies ${beside} mm beside its way down`);

  // The band, with every way down as a piece of its own: none of these goes through another.
  const ways = [];
  for (let v = 0; v < along; v += 1) if (depth[v] > 1e-5) ways.push([points[2 * v], points[2 * v + 1], deep[2 * v], deep[2 * v + 1]]);
  const sides = Array.from({ length: along }, (_, v) => [points[2 * v], points[2 * v + 1], points[(2 * v + 2) % (2 * along)], points[(2 * v + 3) % (2 * along)]]);
  assert.equal(crossingOf([...ways, ...sides]), null, `${name} two ways down cross`);
  for (const u of [0, 1, 2, 3, 4].map((k) => Math.floor((k * around) / 5) + k)) {
    const at = (v) => 2 * (u * along + (v % along));
    assert.equal(crossingOf(Array.from({ length: along }, (_, v) => [section[at(v)], section[at(v) + 1], section[at(v + 1)], section[at(v + 1) + 1]])), null, `${name} the cross-section at column ${u} crosses itself`);
  }

  const outer = inner + subject.thickness;
  // The pattern takes metal away, and no more than its depth all over. On strips of 0.3 mm it can run out before it begins.
  const channels = [subject.edges, subject.edges, subject.middle].filter((one) => one.type === 'beads').reduce((sum, { size }) => sum + 0.75 * size ** 2, 0);
  const most = 2 * Math.PI * outer * (covered * DEEPEST[type] + channels);
  const isWide = subject.strips.some(({ from, to, bright }) => !bright && to - from > 0.6);
  const plain = outlineVolume(linedOutline({ ...subject, surface: { type: 'polished' } }, detail, library), subject.diameter);
  /** Holds a mesh of this ring against what every solid has to be, and gives how much its pattern takes away. */
  function checkSolid(one, ways) {
    const { volume, leastArea, turned, box, leastRadius, mostRadius } = surveyOf(one.positions, one.indices, ways, along, one.starts);
    assert.ok(leastArea > 1e-7, `${name} an empty triangle (${leastArea} mm²)`);
    assert.equal(turned, 0, `${name} triangles that are inside out`);
    near(leastRadius, inner, 1e-6, `${name} the inside radius:`);
    near(box.min[2], 0, 0, `${name} below:`);
    near(box.max[2], subject.width, 1e-6, `${name} above:`);
    assert.ok(mostRadius <= outer + 1e-6, `${name} ${mostRadius} is more than ${outer}`);
    const flatSteps = Math.sin((2 * Math.PI) / one.around) / ((2 * Math.PI) / one.around);
    const taken = plain * flatSteps - volume;
    assert.ok(taken > (isWide ? 0 : -1e-4) && taken < most, `${name} ${taken} mm³ taken away, of ${most}`);
    return taken;
  }
  const taken = checkSolid(mesh, away);
  covered *= 2 * Math.PI * outer;
  if (detail === 'drag') return { around, along, positions, indices, taken, covered };

  // At rest: the same ring, with points on the borders and on the feet of its beads.
  const followed = buildBand(subject, detail, library);
  const size = followed.around * along;
  const floors = floorsOf(outline, rowsOf(subject)); // per cell the size of the beads that stand there
  // Where the ways down of neighbours come together, a point stops before the pattern does. Those of one row then lie equally deep. That is no dent
  // and no facet, so there a point stays where the grid has it, but for a few that their own dent or facet brings just as deep.
  const [stops, moved] = [new Uint32Array(along), new Uint32Array(along)];
  for (let p = 0; p < section.length / 2 && followed.around === around; p += 1) {
    const v = p % along;
    if (floors[v] || floors[(v + along - 1) % along] || depth[v] < 1e-3 || depth[v] > DEEPEST[type] - 1e-3) continue;
    if (Math.sqrt((section[2 * p] - points[2 * v]) ** 2 + (section[2 * p + 1] - points[2 * v + 1]) ** 2) < depth[v] - 2e-6) continue;
    stops[v] += 1;
    if ([0, 1, 2].some((k) => followed.positions[3 * p + k] !== positions[3 * p + k])) moved[v] += 1;
  }
  const isStop = (v) => stops[v] > 9;
  // From one row to the next both the way down and how far it goes run evenly. So halfway a point can lie a quarter of the one difference times the other
  // past the straight line between the two rows.
  const bows = Array.from({ length: along - 1 }, (_, v) => (Math.abs(depth[v] - depth[v + 1]) * Math.hypot(back[2 * v] - back[2 * v + 2], back[2 * v + 1] - back[2 * v + 3])) / 4);
  for (let v = 0; v < along; v += 1) if (isStop(v)) assert.ok(moved[v] <= Math.max(1, stops[v] / 100), `${name} ${moved[v]} of ${stops[v]} points moved that stop short, at ${points[2 * v]}`);
  // A bright strip beside a pattern, a line and the sides keep the points and the cut of section 16.
  const deepest = Array.from({ length: along }, (_, v) => (isShaped(v) || isShaped((v + 1) % along) ? DEEPEST[type] : floors[v] / 2));
  checkFollowed(followed, mesh, (v) => deepest[v], name);
  const wayOut = new Float32Array(3 * size);
  for (let p = 0; p < size; p += 1) {
    const v = p % along;
    const px = followed.positions[3 * p];
    const py = followed.positions[3 * p + 1];
    const out = Math.sqrt(px * px + py * py);
    wayOut[3 * p] = (outward[2 * v + 1] * px) / out;
    wayOut[3 * p + 1] = (outward[2 * v + 1] * py) / out;
    wayOut[3 * p + 2] = outward[2 * v];
  }
  // Whatever a point did, it did not leave the metal: it lies under the plain outline, or on it, and no deeper than it may.
  let cell = 0;
  for (let t = 0; t < followed.indices.length; t += 1) {
    while (followed.starts[cell + 1] <= t) cell += 1;
    const v = cell % along;
    const p = followed.indices[t];
    if (!deepest[v]) continue;
    const x = followed.positions[3 * p + 2] - half;
    const y = Math.sqrt(followed.positions[3 * p] ** 2 + followed.positions[3 * p + 1] ** 2) - inner;
    let least = Infinity;
    let height = 0;
    for (let w = Math.max(v - 1, 0); w < Math.min(v + 2, along - 1); w += 1) {
      const dx = points[2 * w + 2] - points[2 * w];
      const dy = points[2 * w + 3] - points[2 * w + 1];
      const long = dx * dx + dy * dy;
      const share = Math.max(0, Math.min(1, ((x - points[2 * w]) * dx + (y - points[2 * w + 1]) * dy) / long));
      const ox = x - points[2 * w] - share * dx;
      const oy = y - points[2 * w + 1] - share * dy;
      const far = ox * ox + oy * oy;
      if (!(far < least)) continue;
      least = far;
      height = (ox * dy - oy * dx) / Math.sqrt(long);
    }
    if (height > 3e-6) assert.fail(`${name} a point stands ${height} mm above the band, at ${x}`);
    if (!isRidge && least > (deepest[v] + 3e-6) ** 2) assert.fail(`${name} a point lies ${Math.sqrt(least)} mm deep, at ${x}`);
    if (!isStop(v) || !isStop(v + 1)) continue;
    // Between two rows where points stop short none goes deeper than they do, but for that bow.
    least = Infinity;
    for (let w = v - 1; w < v + 2; w += 1) {
      const dx = deep[2 * w + 2] - deep[2 * w];
      const dy = deep[2 * w + 3] - deep[2 * w + 1];
      const long = dx * dx + dy * dy;
      const share = Math.max(0, Math.min(1, ((x - deep[2 * w]) * dx + (y - deep[2 * w + 1]) * dy) / long));
      const ox = x - deep[2 * w] - share * dx;
      const oy = y - deep[2 * w + 1] - share * dy;
      const far = ox * ox + oy * oy;
      if (!(far < least)) continue;
      least = far;
      height = isStop(w) && isStop(w + 1) ? (ox * dy - oy * dx) / Math.sqrt(long) + bows[w] : 0;
    }
    if (height < -below) assert.fail(`${name} a point lies ${-height} mm deeper than those beside it that stop short, at ${x}`);
  }
  return { ...followed, taken: checkSolid(followed, wayOut), covered };
}

/** The first of these bands on which the pattern is there: between raised edges it needs 0.8 mm of metal under it (D218). @param {[number, number, ...*][]} bands width and thickness, and what else `wish` takes */
export function firstWithPattern(library, type, bands, wish) {
  for (const [width, thickness, ...more] of bands) {
    const ring = ringWith(library, type, width, thickness, typeof wish === 'function' ? wish(...more) : wish);
    if (ring.surface.type !== 'polished') return ring;
  }
  throw new Error(`No band of ${type} here has room for a pattern`);
}

/** The places where a pattern is most likely to go wrong. Each has a name that says why. */
export const patternSpots = (library) => {
  const ring = (...band) => ringWith(library, ...band);
  return {
    'sparkle on the narrowest and thinnest band': ring('flat', 1.5, 1.5, { surface: sparkle() }),
    'the smallest dents on the narrowest and thinnest band': ring('flat', 1.5, 1.5, { surface: hammered(1) }),
    'the largest dents on the narrowest and thinnest band': ring('court', 1.5, 1.5, { surface: hammered(1.6) }),
    'sparkle on the crispest edges': ring('flat', 5, 1.8, { surface: sparkle(), tuning: { edge: 0 } }),
    'dents on the crispest edges': ring('flat', 5, 1.8, { surface: hammered(), tuning: { edge: 0 } }),
    'sparkle on the crispest edges of the steepest D-shape': ring('d-shape', 3, 2, { surface: sparkle(), tuning: { dome: 0.65, edge: 0 } }),
    'sparkle on the softest edges of a thick band': ring('flat', 3, 3, { surface: sparkle(), tuning: { edge: 1 } }),
    'dents on the softest edges of a thick band': ring('flat', 3, 3, { surface: hammered(1.6), tuning: { edge: 1 } }),
    'sparkle on the softest edges of the narrowest band': ring('flat', 1.5, 3, { surface: sparkle(), tuning: { edge: 1 } }),
    'sparkle on the steepest High dome': ring('half-round', 1.5, 3, { surface: sparkle() }),
    'dents on the steepest High dome': ring('half-round', 1.5, 3, { surface: hammered(1) }),
    'sparkle on the steepest court': ring('court', 3, 1.8, { surface: sparkle(), tuning: { dome: 0.55, inside: 0.1, edge: 0 } }),
    'sparkle on the sharpest Ridge': ring('knife-edge', 1.5, 3, { surface: sparkle(), tuning: { dome: 0.7, inside: 0, edge: 0 } }),
    'dents on the sharpest Ridge': ring('knife-edge', 1.5, 3, { surface: hammered(1), tuning: { dome: 0.7, inside: 0, edge: 1 } }),
    'sparkle on the flattest Ridge': ring('knife-edge', 10, 1.5, { surface: sparkle(), tuning: { dome: 0.15 } }),
    'sparkle beside bevels on a Ridge': ring('knife-edge', 6.5, 2.5, { edges: bevel(), surface: sparkle('all') }),
    'sparkle beside steps on the narrowest Ridge': ring('knife-edge', 2.5, 2.5, { edges: step(1.1), surface: sparkle() }),
    'sparkle beside beads on a Ridge': ring('knife-edge', 6.5, 2.5, { edges: beads(0.6), surface: sparkle() }),
    'dents beside beads on a Ridge': ring('knife-edge', 6.5, 2.5, { edges: beads(0.4), surface: hammered(1) }),
    'sparkle on 0.3 mm between a bevel and a groove': ring('flat', 3.8, 1.8, { edges: bevel(), middle: groove(0.5, 0.25), surface: sparkle('all') }),
    'sparkle on 0.3 mm between steps and two grooves': ring('d-shape', 4.1, 1.8, { edges: step(), middle: grooves(), surface: sparkle('all') }),
    'dents on 0.3 mm between beads and a groove': ring('flat', 4, 1.6, { edges: beads(), middle: groove(0.5, 0.25), surface: hammered(1, 'all') }),
    'sparkle between the widest steps on the narrowest band': ring('court', 2.5, 1.8, { edges: step(1.1), surface: sparkle() }),
    'sparkle between the widest raised edges on the narrowest band': ring('court', 2.5, 1.8, { edges: raised(1.1), surface: sparkle() }),
    'sparkle on 0.3 mm between a raised edge and a groove': ring('flat', 3.8, 1.8, { edges: raised(), middle: groove(0.5, 0.25), surface: sparkle('all') }),
    'sparkle where the wall of a raised edge stands on the softest rounding': ring('flat', 3, 3, { edges: raised(0.5), surface: sparkle(), tuning: { edge: 1 } }),
    'sparkle between raised edges on the steepest High dome': ring('half-round', 3, 3, { edges: raised(0.5), surface: sparkle() }),
    'sparkle between raised edges on the steepest Ridge': ring('knife-edge', 2.5, 3, { edges: raised(0.5), surface: sparkle(), tuning: { dome: 0.7, inside: 0 } }),
    'dents between raised edges on the steepest Ridge': ring('knife-edge', 2.5, 3, { edges: raised(0.5), surface: hammered(1), tuning: { dome: 0.7, inside: 0 } }),
    'dents between raised edges and a line of beads': ring('d-shape', 5, 2, { edges: raised(), middle: beads(0.6), surface: hammered(1, 'all') }),
    'sparkle on the side of a groove where the edge is softest': ring('flat', 2.5, 3, { middle: groove(0.3, 0.25), surface: sparkle('all'), tuning: { edge: 1 } }),
    'sparkle where a corner of a cell lies on the wrong side of a cut': ring('half-round', 6.6, 1.6, { surface: sparkle(), tuning: { dome: 0.9, inside: 0, edge: 0.6 } }),
    'sparkle where a point between two rows is seen past its upper end': ring('court', 3.5, 2.2, { surface: sparkle(), tuning: { edge: 0.1 }, diameter: 15 }),
    'sparkle where a point between two rows is seen past its lower end': ring('flat', 3.5, 1.6, { surface: sparkle(), tuning: { edge: 0.19 }, diameter: 16.5 }),
    'sparkle where a point between two rows is seen right beside its lower end': ring('flat-court', 1.8, 2.5, { surface: sparkle(), tuning: { inside: 0.3, edge: 0.24 }, diameter: 16.8 }),
    'sparkle where every line through a cell has a corner on its wrong side': ring('flat', 3.5, 1.5, { surface: sparkle(), tuning: { edge: 0.3 }, diameter: 15.5 }),
    'sparkle where a point on a row is seen past the side of its cell beside it': ring('d-shape', 1.9, 2.9, { surface: sparkle(), tuning: { dome: 0.6, edge: 0.737 }, diameter: 14.7 }),
    'sparkle on the smallest finger': ring('court', 10, 3, { surface: sparkle(), diameter: 14 }),
    'dents on the largest finger': ring('half-round', 10, 3, { surface: hammered(1.6), diameter: 24 }),
  };
};
