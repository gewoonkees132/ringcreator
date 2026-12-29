// The largest rings and files (design document, section 33): "Every ring the app can make stays under 1,000,000 triangles and 50 MB; a
// test builds the largest."

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { NONE, beads, grooves, named, raised, ringWith, shapesOf, step, tunings } from './helpers/lines.js';
import { checkPattern, sparkle } from './helpers/pattern.js';
import { isWhole } from './helpers/solid.js';
import { buildBand } from '../core/band.js';
import { linedOutline } from '../core/profile.js';
import { writeStl } from '../core/stl.js';

const library = loadLibrary();
const ring = (...band) => ringWith(library, ...band);

test('every ring stays under 1,000,000 triangles and 50 MB: the largest get fewer columns, still an even number to a bead', () => {
  // Section 33. By a count over everything a couple can set (.scratch/6/largest.mjs) the most points along the outline and round the
  // ring come together on a flat court of 10 × 3 mm with the softest edges, beads along them, two of the finest grooves and sparkle all over.
  let largest = null;
  let over = 0;
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const edges of [NONE, step(1.1), raised(0.5), raised(1.1), ...[0.4, 0.5, 0.6].map(beads)]) {
        for (const middle of [NONE, grooves(0.3), grooves(1.2), beads(0.6)]) {
          for (const diameter of [23.9, 24]) {
            const subject = ring(type, 10, 3, { edges, middle, tuning, diameter, surface: sparkle('all') });
            const { points, count, beads: rows } = linedOutline(subject, 'rest', library);
            // The number of columns by hand: at most 0.06 mm apart, four quarters or the beads of a row alike.
            const round = 2 * Math.PI * (diameter / 2 + 3);
            const group = rows.length ? 2 * Math.round((2 * Math.PI * (diameter / 2 + points[2 * rows[0].at + 1])) / rows[0].size) : 4;
            const asked = group * Math.ceil(round / group / 0.06 - 1e-9);
            if (2 * asked * count >= 1_000_000) over += 1;
            if (!largest || asked * count > largest.asked * largest.count) largest = { subject, asked, count, group, round };
          }
        }
      }
    }
  }
  const { subject, asked, count, group, round } = largest;
  const name = named(subject);
  assert.ok(over > 20, `${over} rings that ask for more`);
  assert.equal(2 * asked * count, 1_197_840, name); // 155 beads of 12 columns, and 322 points along the outline
  const mesh = checkPattern(subject, 'rest', library);
  // 10 columns to a bead make 998,200 triangles, and the borders of the facets and the feet of the beads add 2 for each of their points: more than there is room for.
  // So it gets 8, and these make 798,560.
  assert.deepEqual([group, mesh.along, mesh.around], [310, 322, 1240], name);
  const added = mesh.indices.length / 3 - 798_560;
  assert.ok(added > 0 && added <= 0.03 * 798_560, `${name} ${added} triangles more`); // "… together add at most about 3 % to the triangles of a ring"
  assert.ok(round / mesh.around < 0.0758, `${round / mesh.around} mm apart`);
  assert.ok(writeStl(mesh).length < 50e6);
});

test('the largest files of all: with the points that follow borders and feet they stay under the limit too', () => {
  // By the same count, now with the room for those points: 6 for every 100 points of a column under facets or beads (.scratch/d155/most.mjs).
  for (const [type, width, diameter, details, grid] of [
    // A D-shape of 10 × 3 mm, as round as it goes, with a narrow step, two of the widest grooves and sparkle all over: 324 points along the outline, of
    // which 111 under the facets. It asks for 94.09 ÷ 0.06 columns, in fours 1,572, and has room for 1,000,000 ÷ 2 ÷ (324 + 0.06 × 111) = 1,512.1.
    ['d-shape', 10, 23.95, { edges: step(0.5), middle: grooves(1.2), tuning: { dome: 0.65, inside: 0, edge: 0 }, surface: sparkle('all') }, [324, 1512]],
    // And with beads: a court of 9.5 × 3 mm with 224 of 0.4 mm along its softest edges, two of the widest grooves and sparkle between. The 93.62 mm round
    // its outside take 4 times 2 × 224 columns to lie at most 0.06 mm apart, and there is just room for them.
    ['court', 9.5, 23.8, { edges: beads(0.4), middle: grooves(1.2), tuning: { dome: 0.2, inside: 0.1, edge: 1 }, surface: sparkle('between') }, [274, 1792]],
  ]) {
    const subject = ring(type, width, 3, { ...details, diameter });
    const mesh = buildBand(subject, 'rest', library);
    assert.deepEqual([mesh.along, mesh.around], grid, named(subject));
    const count = mesh.positions.length / 3;
    assert.equal(mesh.indices.length / 3, 2 * count);
    assert.ok(count > grid[0] * grid[1] && 2 * count > 990_000 && 2 * count < 1_000_000, `${2 * count} triangles`);
    assert.ok(isWhole(mesh.indices, count));
    assert.ok(writeStl(mesh).length < 50e6);
  }
});

test('only a ring that would go over the limit has its columns further apart, whatever the limit is', () => {
  const subject = ring('court', 5, 1.8, { edges: beads(0.5), surface: sparkle() });
  const usual = buildBand(subject, 'rest', library);
  const tuned = loadLibrary();
  // What it may come to: two triangles for every point, and for every 100 points of a column under the facets and the beads 6 more, for the borders and
  // the feet. The beads stand on a row 2.08 from the middle, and the floor beside them goes on to 0.55 of 0.5 mm from it. The facets lie between the
  // two channels, which end at 1.605.
  const { count, points, beads: [{ at }] } = linedOutline(subject, 'rest', library);
  assert.ok(Math.abs(points[2 * at] - 2.08) < 1e-9);
  const isUnder = (x, y) => Math.abs(x) < 1.605 - 1e-6 || Math.hypot(Math.abs(x) - 2.08, y - points[2 * at + 1]) < 0.275 + 1e-9;
  const under = Array.from({ length: count }, (_, v) => v).filter((v) => points[2 * v + 1] > 1 && isUnder(points[2 * v], points[2 * v + 1])).length;
  const asks = 2 * usual.around * (count + 0.06 * under);
  assert.ok(under > 50 && usual.indices.length / 3 < asks, `${usual.indices.length / 3} of ${asks}`);
  // Room for a triangle more than that: nothing changes. For one less: two columns to a bead less.
  const number = usual.around / 10;
  for (const [most, around] of [[asks + 1, 10 * number], [asks - 1, 8 * number], [asks / 2, 4 * number]]) {
    tuned.rules.mesh.most = most;
    const mesh = buildBand(subject, 'rest', tuned);
    assert.deepEqual([mesh.around, mesh.along], [around, usual.along], `${most}`);
  }
  // While dragging a ring has a quarter of that, and without beads four quarters stay alike.
  tuned.rules.mesh.most = 100_000;
  const bare = buildBand(ring('court', 5, 1.8, { surface: sparkle() }), 'rest', tuned);
  assert.ok(bare.around % 4 === 0 && bare.indices.length / 3 < 100_000 && bare.indices.length / 3 > 100_000 / 1.06, `${bare.around}, ${bare.indices.length / 3}`);
});
