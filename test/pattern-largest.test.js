// The largest rings and files (design document, section 33): "Every ring the app can make stays under 1,000,000 triangles and 50 MB; a
// test builds the largest."

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { NONE, beads, grooves, named, ringWith, shapesOf, step, tunings } from './helpers/lines.js';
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
      for (const edges of [NONE, step(1.1), ...[0.4, 0.5, 0.6].map(beads)]) {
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
  // 10 columns to a bead make 998,200 triangles, and the borders of the facets add 2 for each of their points: more than there is room for.
  // So it gets 8, and these make 798,560.
  assert.deepEqual([group, mesh.along, mesh.around], [310, 322, 1240], name);
  const added = mesh.indices.length / 3 - 798_560;
  assert.ok(added > 0 && added <= 0.03 * 798_560, `${name} ${added} triangles more`); // "That adds at most about 3 % to the triangles of a ring"
  assert.ok(round / mesh.around < 0.0758, `${round / mesh.around} mm apart`);
  assert.ok(writeStl(mesh).length < 50e6);
});

test('the largest file of all is that of a ring that just has room for every column it asks for', () => {
  // By the same count, now with the room for the points that the borders of the facets add: a flat court of 9.5 × 3 mm with the softest edges, beads of
  // 0.4 mm along them, two of the widest grooves and sparkle between. The beads stand on a circle of 93.71 mm, which has 234 of them, and the 94.25 mm
  // round the outside take 4 times 2 × 234 columns to lie at most 0.06 mm apart.
  const subject = ring('flat-court', 9.5, 3, { edges: beads(0.4), middle: grooves(1.2), tuning: { inside: 0.4, edge: 1 }, diameter: 24, surface: sparkle('between') });
  const mesh = buildBand(subject, 'rest', library);
  assert.deepEqual([mesh.along, mesh.around], [264, 1872]);
  const count = mesh.positions.length / 3;
  assert.equal(mesh.indices.length / 3, 2 * count); // 988,416 for the points of the grid, and 2 for each that was added
  assert.ok(count > 264 * 1872 && 2 * count < 1_000_000, `${count} points`);
  assert.ok(isWhole(mesh.indices, count));
  assert.ok(writeStl(mesh).length < 50e6);
});

test('only a ring that would go over the limit has its columns further apart, whatever the limit is', () => {
  const subject = ring('court', 5, 1.8, { edges: beads(0.5), surface: sparkle() });
  const usual = buildBand(subject, 'rest', library);
  const tuned = loadLibrary();
  // What it may come to: two triangles for every point, and for every 100 points of a column under the facets 6 more, for the borders. The
  // facets lie between the two channels of beads, which end at 1.605 from the middle.
  const { count, points } = linedOutline(subject, 'rest', library);
  const under = Array.from({ length: count }, (_, v) => v).filter((v) => points[2 * v + 1] > 1 && Math.abs(points[2 * v]) < 1.605 - 1e-6).length;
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
