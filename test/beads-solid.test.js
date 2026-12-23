// A ring with beads as a solid (design document, sections 16, 33 and 34): one closed piece that never
// comes out larger than the plain band, however the beads, the lines and the edges meet. The
// heights of its points are held against section 33 in test/beads.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { BEAD_KINDS, NONE, beadSpots, beads, bevel, groove, grooves, named, ringWith, shapesOf, smallestBand, step, tunings } from './helpers/lines.js';
import { cornersOf, crossOf, isGrid, surveyOf, topologyOf } from './helpers/solid.js';
import { buildBand, buildCutBand } from '../core/band.js';
import { outlineVolume } from '../core/measure.js';
import { buildOutline, linedOutline } from '../core/profile.js';
import { writeStl } from '../core/stl.js';

const library = loadLibrary();
const DETAILS = ['rest', 'drag'];
const HALF = { from: 0.25, to: 0.75 };
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);
const hasBeads = ({ edges, middle }) => edges.type === 'beads' || middle.type === 'beads';

/** Which way is out at every point of a grid: the direction square to the band before the beads are cut into it. */
function outward(subject, detail, around, along) {
  const { normals } = linedOutline(subject, detail, library);
  const away = new Float32Array(3 * around * along);
  for (let u = 0; u < around; u += 1) {
    const theta = 2 * Math.PI * (0.25 + u / around); // the first column stands at the top
    const [cos, sin] = [Math.cos(theta), Math.sin(theta)];
    for (let v = 0; v < along; v += 1) away.set([normals[2 * v + 1] * cos, normals[2 * v + 1] * sin, normals[2 * v]], 3 * (u * along + v));
  }
  return away;
}

function checkSolid(subject, detail) {
  const name = `${named(subject)}, ${detail}:`;
  const { around, along, positions, indices } = buildBand(subject, detail, library);
  assert.equal(along, linedOutline(subject, detail, library).count, name);
  assert.ok(isGrid(indices, around, along, true), `${name} the grid`);
  assert.ok(indices.length / 3 < 1_000_000, `${name} ${indices.length / 3} triangles`);

  const { volume, leastArea, turned, box, leastRadius, mostRadius } = surveyOf(positions, indices, outward(subject, detail, around, along), along);
  assert.ok(leastArea > 1e-7, `${name} an empty triangle (${leastArea} mm²)`);
  assert.equal(turned, 0, `${name} triangles that are inside out`);
  // The size, the width and the thickness are what the design says: nothing stands above the plain band (D125), and the sides stay.
  near(leastRadius, subject.diameter / 2, 1e-6, `${name} the inside radius:`);
  near(box.min[2], 0, 0, `${name} below:`);
  near(box.max[2], subject.width, 1e-6, `${name} above:`);
  // Only a groove in the middle takes the highest place of a dome away; a bead line leaves the tops of its beads there.
  const outer = subject.diameter / 2 + subject.thickness;
  assert.ok(mostRadius <= outer + 1e-6, `${name} ${mostRadius} is more than ${outer}`);
  const isWhole = !subject.middle.type.startsWith('groove') || subject.middle.at.every((at) => Math.abs(at) > subject.middle.width / 2 + 0.08);
  if (isWhole) near(mostRadius, outer, 1e-6, `${name} the outside radius:`);
  // The beads take metal away, and no more than their channels.
  const plain = outlineVolume(linedOutline({ ...subject, edges: subject.edges.type === 'beads' ? NONE : subject.edges, middle: subject.middle.type === 'beads' ? NONE : subject.middle }, 'rest', library), subject.diameter);
  const channels = [subject.edges, subject.edges, subject.middle].filter(({ type }) => type === 'beads').reduce((sum, { size }) => sum + 0.75 * size ** 2, 0);
  const most = 2 * Math.PI * outer * channels;
  assert.ok(volume < plain && volume > plain - most, `${name} ${volume} mm³, against ${plain} without beads and ${most} of channels`);
  assert.ok(volume < outlineVolume(buildOutline(subject, 'rest', library), subject.diameter), `${name} more metal than the plain band`);
  return { around, along, indices };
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
  assert.ok(count > 90, `${count} rings`);
});

test('beads of every size on every shape at the ends of its fine-tuning', () => {
  let count = 0;
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const [width, thickness, pair] of [[3, 1.8, { edges: beads(0.6) }], [6.5, 3, { edges: beads(0.4), middle: beads(0.6) }], [4, 1.5, { edges: step(0.8), middle: beads(0.5) }]]) {
        const subject = ring(type, width, thickness, { ...pair, tuning });
        if (!hasBeads(subject)) continue;
        checkSolid(subject, 'drag');
        count += 1;
      }
    }
  }
  assert.ok(count > 50, `${count} rings`);
});

test('the smallest band of every shape for every pair, at the spacing of the file', () => {
  // A row of beads along the edges never fits a High dome of its own thickness, and a line never a Ridge; everything else has a band.
  const found = shapesOf(library).map((type) => BEAD_KINDS.map((pair) => {
    const subject = smallestBand(library, type, pair);
    if (subject) checkSolid(subject, 'rest');
    return subject !== null;
  }));
  assert.deepEqual(found.map((row) => row.filter(Boolean).length), [7, 7, 7, 7, 7, 1]);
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
      for (const edges of [NONE, bevel(1.1), step(1.1), ...[0.4, 0.45, 0.5, 0.55, 0.6].map(beads)]) {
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
  assert.equal(mesh.indices.length / 3, largest.triangles, named(largest.subject));
  assert.ok(largest.triangles > 800_000 && largest.triangles < 1_000_000, `${largest.triangles} triangles: ${named(largest.subject)}`);
  assert.ok(writeStl(mesh).length < 50e6);
});

// ── Cut open ────────────────────────────────────────────────────────────────

function checkCut(subject, detail) {
  const name = `${named(subject)}, ${detail}, cut open:`;
  const { rows, along, positions, indices, capStart, outline, far } = buildCutBand(subject, detail, library, HALF);
  const caps = indices.subarray(capStart);
  assert.equal(caps.length, 3 * 2 * (along - 2), name);
  const areas = [0, 0];
  for (let t = 0; t < caps.length / 3; t += 1) {
    const [nx] = crossOf(cornersOf(positions, caps, t));
    assert.ok(nx > -1e-6, `${name} triangle ${t} of the cut faces is turned over (${nx})`);
    areas[t < along - 2 ? 0 : 1] += nx / 2;
  }
  // Each face has the shape of its own row of points: the metal as it is cut there, with its bead or its gap.
  [outline, far].forEach((shape, end) => {
    const first = 3 * (end === 0 ? 0 : (rows - 1) * along);
    let twice = 0;
    for (let v = 0; v < along; v += 1) {
      const [p, q] = [first + 3 * v, first + 3 * ((v + 1) % along)];
      const [x, y] = [positions[p + 2] - subject.width / 2, Math.hypot(positions[p], positions[p + 1]) - subject.diameter / 2];
      const [nextX, nextY] = [positions[q + 2] - subject.width / 2, Math.hypot(positions[q], positions[q + 1]) - subject.diameter / 2];
      near(shape[2 * v], x, 2e-6, `${name} the outline for the hatching, point ${v}:`);
      near(shape[2 * v + 1], y, 2e-6, `${name} the outline for the hatching, point ${v}:`);
      twice += x * nextY - nextX * y;
    }
    near(areas[end], twice / 2, 2e-5, `${name} the cut face ${end}:`);
  });
  return { rows, along, indices, positions };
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
