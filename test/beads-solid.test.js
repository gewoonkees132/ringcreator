// A ring with beads as a solid (design document, sections 16, 33 and 34): one closed piece that never
// comes out larger than the plain band, however the beads, the lines and the edges meet. The
// heights of its points are held against section 33 in test/beads.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, loadLibrary, withoutBorders } from './helpers/library.js';
import { BEAD_KINDS, NONE, beadSpots, beads, bevel, groove, grooves, named, raised, ringWith, rowsOf, shapesOf, smallestBand, step, tunings } from './helpers/lines.js';
import { highestOf, plainBand } from './helpers/plain.js';
import { checkFollowed, facesOf, floorsOf, isGrid, reachOf, surveyOf, topologyOf, waysOut } from './helpers/solid.js';
import { buildBand, buildCutBand } from '../core/band.js';
import { outlineVolume } from '../core/measure.js';
import { buildOutline, linedOutline } from '../core/profile.js';
import { writeStl } from '../core/stl.js';

const library = loadLibrary();
const DETAILS = ['rest', 'drag'];
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);
const hasBeads = ({ edges, middle }) => edges.type === 'beads' || middle.type === 'beads';

/** Holds the mesh of a ring with beads: the grid that section 33 describes, and at rest, where the triangles follow the feet of the beads, that mesh too. */
function checkSolid(subject, detail) {
  const name = `${named(subject)}, ${detail}:`;
  const outline = linedOutline(subject, detail, library);
  const grid = buildBand(subject, detail, withoutBorders(library));
  assert.equal(grid.along, outline.count, name);
  assert.ok(isGrid(grid.indices, grid.around, grid.along, reachOf(grid, outline, subject)), `${name} the grid`);
  assert.ok(grid.indices.length / 3 < 1_000_000, `${name} ${grid.indices.length / 3} triangles`);
  checkSize(grid, outline, subject, name);
  if (detail === 'drag') return grid;
  const mesh = buildBand(subject, detail, library);
  const floors = floorsOf(outline, rowsOf(subject));
  checkFollowed(mesh, grid, (v) => floors[v], name);
  checkSize(mesh, outline, subject, name);
  return mesh;
}

/** That a mesh has no triangle that is empty or inside out, and measures what the design says. */
function checkSize(mesh, outline, subject, name) {
  const { volume, leastArea, turned, box, leastRadius, mostRadius } = surveyOf(mesh.positions, mesh.indices, waysOut(mesh, outline), mesh.along, mesh.starts);
  assert.ok(leastArea > 1e-7, `${name} an empty triangle (${leastArea} mm²)`);
  assert.equal(turned, 0, `${name} triangles that are inside out`);
  // The size, the width and the thickness are what the design says: nothing stands above the plain band (D125), and the sides stay.
  near(leastRadius, subject.diameter / 2, 1e-6, `${name} the inside radius:`);
  near(box.min[2], 0, 0, `${name} below:`);
  near(box.max[2], subject.width, 1e-6, `${name} above:`);
  // Only a groove in the middle or raised edges take the highest place of a dome away; a bead line leaves the tops of its beads there.
  const outer = subject.diameter / 2 + subject.thickness;
  assert.ok(mostRadius <= outer + 1e-6, `${name} ${mostRadius} is more than ${outer}`);
  const [least, most] = highestOf(subject, plainBand(subject, library).top);
  assert.ok(mostRadius >= least - 1e-6 && mostRadius <= most + 1e-6, `${name} the outside radius: ${mostRadius}, not from ${least} to ${most}`);
  // The beads take metal away, and no more than their channels.
  const plain = outlineVolume(linedOutline({ ...subject, edges: subject.edges.type === 'beads' ? NONE : subject.edges, middle: subject.middle.type === 'beads' ? NONE : subject.middle }, 'rest', library), subject.diameter);
  const channels = [subject.edges, subject.edges, subject.middle].filter(({ type }) => type === 'beads').reduce((sum, { size }) => sum + 0.75 * size ** 2, 0);
  const taken = 2 * Math.PI * outer * channels;
  assert.ok(volume < plain && volume > plain - taken, `${name} ${volume} mm³, against ${plain} without beads and ${taken} of channels`);
  assert.ok(volume < outlineVolume(buildOutline(subject, 'rest', library), subject.diameter), `${name} more metal than the plain band`);
}

test('beads with every kind of edge and middle, on every shape at the ends of width, thickness and size', () => {
  let count = 0;
  for (const type of shapesOf(library)) {
    for (const [width, thickness] of [[3, 1.6], [4.1, 3], [10, 1.5], [10, 3]]) {
      for (const pair of BEAD_KINDS) {
        const subject = ring(type, width, thickness, { ...pair, diameter: count % 2 === 0 ? 14 : 24 });
        if (!hasBeads(subject)) continue;
        checkSolid(subject, 'drag');
        count += 1;
      }
    }
  }
  assert.ok(count > 105, `${count} rings`);
});

test('beads of every size on every shape at the ends of its fine-tuning', () => {
  let count = 0;
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const [width, thickness, pair] of [[3, 1.8, { edges: beads(0.6) }], [6.5, 3, { edges: beads(0.4), middle: beads(0.6) }], [4, 1.5, { edges: step(0.8), middle: beads(0.5) }], [4, 1.8, { edges: raised(), middle: beads(0.5) }]]) {
        const subject = ring(type, width, thickness, { ...pair, tuning });
        if (!hasBeads(subject)) continue;
        checkSolid(subject, 'drag');
        count += 1;
      }
    }
  }
  assert.ok(count > 70, `${count} rings`);
});

test('the smallest band of every shape for every pair, at the spacing of the file', () => {
  // A row of beads along the edges never fits a High dome of its own thickness, and a line never a Ridge; everything else has a band.
  const found = shapesOf(library).map((type) => BEAD_KINDS.map((pair) => {
    const subject = smallestBand(library, type, pair);
    if (subject) checkSolid(subject, 'rest');
    return subject !== null;
  }));
  assert.deepEqual(found.map((row) => row.filter(Boolean).length), [8, 8, 8, 8, 8, 1]);
});

test('the places where it is most likely to go wrong, at both spacings', () => {
  for (const subject of Object.values(beadSpots(library))) for (const detail of DETAILS) checkSolid(subject, detail);
});

test('every edge occurs once in each direction; points − edges + triangles = 0; one piece', () => {
  for (const pair of [{ edges: beads(0.6) }, { edges: beads(0.5), middle: beads(0.4) }]) {
    const { around, along, indices } = checkSolid(ring('court', 5, 1.8, pair), 'drag');
    const topology = topologyOf(indices, around * along);
    assert.deepEqual([topology.closed, topology.pieces, topology.used, around * along - topology.edges + indices.length / 3], [true, 1, around * along, 0], JSON.stringify(pair));
  }
});

test('the largest ring with beads stays under 1,000,000 triangles and 50 MB', () => {
  // Section 33. The columns follow the size of the beads, the rows how many rows of beads there are and how long the outside is.
  let largest = null;
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const edges of [NONE, bevel(1.1), step(1.1), raised(0.5), raised(1.1), ...[0.4, 0.45, 0.5, 0.55, 0.6].map(beads)]) {
        for (const middle of [NONE, groove(1.2), grooves(1.2), ...[0.4, 0.45, 0.5, 0.55, 0.6].map(beads)]) {
          const subject = ring(type, 10, 3, { edges, middle, tuning, diameter: 24 });
          if (!hasBeads(subject)) continue;
          // The number of columns by hand (test/beads.test.js holds it against the mesh).
          const { points, count } = linedOutline(subject, 'rest', library);
          const s = edges.type === 'beads' ? edges.size : middle.size;
          const row = edges.type === 'beads' ? 5 - 0.17 - s / 2 : 0;
          const at = Array.from({ length: count - 25 }, (_, v) => v).find((v) => v > 8 && Math.abs(points[2 * v] - row) < 1e-9);
          const number = Math.round((2 * Math.PI * (12 + points[2 * at + 1])) / s);
          const around = 2 * Math.ceil((2 * Math.PI * 15) / number / 0.12 - 1e-9) * number;
          const triangles = 2 * around * count;
          if (!largest || triangles > largest.triangles) largest = { subject, triangles };
        }
      }
    }
  }
  const mesh = buildBand(largest.subject, 'rest', library);
  assert.equal(2 * mesh.around * mesh.along, largest.triangles, named(largest.subject));
  // And what the feet of its beads add.
  const triangles = mesh.indices.length / 3;
  assert.ok(triangles > largest.triangles && largest.triangles > 800_000 && triangles < 1_000_000, `${triangles} triangles: ${named(largest.subject)}`);
  assert.ok(writeStl(mesh).length < 50e6);
});

// ── Cut open ────────────────────────────────────────────────────────────────

function checkCut(subject, detail) {
  const name = `${named(subject)}, ${detail}, cut open:`;
  const cut = buildCutBand(subject, detail, library, HALF);
  const { count, turned, beside, areas, sections } = facesOf(cut, subject);
  assert.equal(count, 2 * (cut.along - 2), name);
  assert.equal(turned, 0, `${name} triangles of the cut faces that are turned over`);
  // Each face has the shape of its own row of points: the metal as it is cut there, with its bead or its gap.
  assert.ok(beside < 2e-6, `${name} the outline for the hatching lies ${beside} mm off`);
  areas.forEach((area, end) => near(area, sections[end], 2e-5, `${name} the cut face ${end}:`));
  return cut;
}

test('cut open, each face has the shape of its own column', () => {
  for (const type of shapesOf(library)) {
    for (const [width, thickness] of [[3, 1.7], [5, 1.8], [10, 3]]) {
      for (const pair of BEAD_KINDS) {
        const subject = ring(type, width, thickness, pair);
        if (hasBeads(subject)) for (const detail of DETAILS) checkCut(subject, detail);
      }
    }
  }
  for (const subject of Object.values(beadSpots(library))) for (const detail of DETAILS) checkCut(subject, detail);
});

test('cut open it is closed too, in one piece', () => {
  for (const pair of [{ edges: beads(0.5) }, { edges: beads(0.6), middle: beads(0.4) }]) {
    const { rows, along, indices } = checkCut(ring('court', 5, 1.8, pair), 'drag');
    const topology = topologyOf(indices, rows * along);
    assert.deepEqual([topology.closed, topology.pieces, topology.used, rows * along - topology.edges + indices.length / 3], [true, 1, rows * along, 2], JSON.stringify(pair));
  }
});
