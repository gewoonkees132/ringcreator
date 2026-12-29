// The mesh of a ring for the picture (design document, section 34, "Two materials per
// ring"): the grid of core/band.js drawn in two parts, what is polished and what carries the
// surface, with the place of the grain at every point. The file has no part in it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, copyOf, loadLibrary } from './helpers/library.js';
import { BEAD_KINDS, KINDS, NONE, beads, bevel, groove, grooves, named, raised, ringWith, shapesOf, step, tunings } from './helpers/lines.js';
import { standardDetail, standardProfile } from '../core/library.js';
import { firstDesign, ringDesign } from '../core/design.js';
import { pictureRing } from '../core/details.js';
import { applyOperation } from '../core/ops.js';
import { linedOutline, ringOf } from '../core/profile.js';
import { buildBand, buildCutBand, buildPicture } from '../core/band.js';

const library = loadLibrary();
const { tile } = library.rules.grain;
const MATTE = { type: 'matte', where: 'between' };
const brushed = (direction) => ({ type: 'brushed', direction, where: 'between' });
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

/** A ring as the stage hands it to the worker: plain but for its surface. */
const ring = (type, width, thickness, surface = MATTE, diameter = 17.5, tuning = {}) => pictureRing({
  profile: { ...standardProfile(library, type), ...tuning }, width, thickness, metal: 'gold-yellow-14k',
  edges: { type: 'none' }, middle: { type: 'none' }, surface,
}, diameter, library);
const classic = ring('court', 4, 1.7);

/** Two lists of numbers are the same, number for number. */
const same = (found, expected, message) => assert.ok(
  found.constructor === expected.constructor && Buffer.compare(Buffer.from(found.buffer, found.byteOffset, found.byteLength), Buffer.from(expected.buffer, expected.byteOffset, expected.byteLength)) === 0,
  `${message}: other numbers`,
);

/** Every triangle as text, by the places of its corners, so that two meshes can be compared whatever the order. */
function triangles({ positions, indices }, from = 0, to = indices.length) {
  const list = [];
  for (let t = from; t < to; t += 3) {
    let text = '';
    for (let k = 0; k < 3; k += 1) {
      const p = 3 * indices[t + k];
      text += `${positions[p]} ${positions[p + 1]} ${positions[p + 2]} | `;
    }
    list.push(text);
  }
  return list;
}

/** Calls back for every triangle of a part with the middle of it, as (x along the finger from the middle, y outward from the inside), and its corners. */
function walk(mesh, subject, from, to, visit) {
  for (let t = from; t < to; t += 3) {
    let [x, y] = [0, 0];
    const corners = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]];
    for (const index of corners) {
      x += (mesh.positions[3 * index + 2] - subject.width / 2) / 3;
      y += (Math.hypot(mesh.positions[3 * index], mesh.positions[3 * index + 1]) - subject.diameter / 2) / 3;
    }
    visit(x, y, corners);
  }
}

// ── What the picture needs of a ring ────────────────────────────────────────

test('the picture gets the shape and the sizes of a ring, its details as they are built and where the outside carries the surface', () => {
  const design = applyOperation(firstDesign(library), 'setSurface', { surface: MATTE }, library).design;
  assert.deepEqual(pictureRing(ringDesign(design, 0), design.rings[0].size.diameter, library), {
    ...ringOf(design, 0), edges: NONE, middle: NONE, surface: MATTE, strips: [{ from: -2, to: 2, bright: false }],
  });
  // On 4.0 × 1.7 mm a bevel goes 0.46 deep. Between two of 0.8 lie 2.4 mm, so a groove at 0.33 of that is 0.17 × 2.4 = 0.408 left of the
  // middle, and the narrower strip, on its left, stays bright (section 27).
  const lined = pictureRing({ ...ringDesign(design, 0), edges: bevel(), middle: groove(0.5, 0.33) }, 17.5, library);
  assert.deepEqual([lined.edges, lined.middle.at, lined.middle.depth], [{ type: 'bevel', width: 0.8, depth: 0.464 }, [-0.408], 0.5]);
  assert.deepEqual(lined.strips, [{ from: -2, to: -0.158, bright: true }, { from: -0.158, to: 1.2, bright: false }, { from: 1.2, to: 2, bright: true }]);
});

test('hammered and sparkle on a band under 1.5 mm are not built, so the ring is polished', () => {
  // Section 28: "Hammered and Sparkle: from 1.5 mm thick".
  for (const type of ['hammered', 'sparkle']) {
    const surface = standardDetail(library, 'surface', type);
    assert.deepEqual(ring('court', 4, 1.4, surface).surface, { type: 'polished' }, type);
    assert.deepEqual(ring('court', 4, 1.5, surface).surface, surface, type);
  }
});

test('a row of beads is a bright strip as wide as its channel, and what is built of it goes to the picture', () => {
  const subject = ringWith(library, 'flat', 5, 1.8, { edges: beads(0.5), middle: beads(0.4), surface: MATTE });
  // The rows along the edges lie at 2.5 − 0.17 − 0.25 = 2.08, and their channels end 0.95 × 0.5 = 0.475 from there; that of the line 0.38 from the middle.
  const strips = [
    { from: -2.5, to: -1.605, bright: true }, { from: -1.605, to: -0.38, bright: false }, { from: -0.38, to: 0.38, bright: true },
    { from: 0.38, to: 1.605, bright: false }, { from: 1.605, to: 2.5, bright: true },
  ];
  assert.deepEqual(subject.strips, strips);
  assert.deepEqual(subject.edges, { type: 'beads', size: 0.5, depth: 0.25 });
  assert.deepEqual([subject.middle.type, subject.middle.size, subject.middle.at], ['beads', 0.4, [0]]);
  // "Beads are always bright", on all of the outside too.
  assert.deepEqual(ringWith(library, 'flat', 5, 1.8, { edges: beads(0.5), middle: beads(0.4), surface: { ...MATTE, where: 'all' } }).strips, strips);
});

// ── Two parts ───────────────────────────────────────────────────────────────

test('a polished ring is the mesh as it was, in one part', () => {
  for (const detail of ['rest', 'drag']) {
    const polished = ring('court', 4, 1.7, { type: 'polished' });
    const [whole, cut] = [buildPicture(polished, detail, library), buildPicture(polished, detail, library, HALF)];
    for (const [found, expected] of [[whole, buildBand(polished, detail, library)], [cut, buildCutBand(polished, detail, library, HALF)]]) {
      assert.deepEqual(Object.keys(found), Object.keys(expected), 'nothing is added');
      for (const key of ['positions', 'normals', 'indices']) same(found[key], expected[key], `${detail} ${key}`);
    }
  }
});

test('the two parts of a ring together are the old mesh: the same triangles, each once', () => {
  const [lined, high] = [step(), raised()].map((edges) => ringWith(library, 'court', 5, 1.8, { edges, middle: groove(0.5, 0.33), surface: MATTE }));
  const beaded = ringWith(library, 'court', 5, 1.8, { edges: beads(), middle: beads(0.4), surface: MATTE });
  for (const [subject, detail] of [[classic, 'rest'], [classic, 'drag'], [lined, 'drag'], [high, 'drag'], [beaded, 'drag']]) {
    for (const [label, old, mesh] of [
      ['whole', buildBand(subject, detail, library), buildPicture(subject, detail, library)],
      ['cut open', buildCutBand(subject, detail, library, HALF), buildPicture(subject, detail, library, HALF)],
      ...(subject === beaded ? [] : [['one step of the grid', ...[buildCutBand, buildPicture].map((build) => build(subject, detail, library, { from: 0, to: 1 / library.rules.mesh[detail] }))]]),
    ]) {
      const where = `${named(subject)}, ${label}, ${detail}`;
      assert.equal(mesh.indices.length, old.indices.length, where);
      assert.ok(mesh.split > 0 && mesh.split < (mesh.capStart ?? mesh.indices.length) && mesh.split % 3 === 0, `${where}: ${mesh.split}`);
      const [found, expected] = [triangles(mesh).sort(), triangles(old).sort()];
      const other = found.findIndex((text, k) => text !== expected[k]);
      assert.equal(other, -1, `${where}: ${found[other]}`);
    }
  }
});

test('the caps of a cut ring stay last, and the cut face finds its points where they were', () => {
  const beaded = ringWith(library, 'flat', 5, 1.8, { edges: beads(), surface: MATTE });
  for (const [subject, keys] of [[classic, ['positions', 'normals', 'outline']], [beaded, ['positions', 'normals', 'outline', 'far']]]) {
    const [old, mesh] = [buildCutBand(subject, 'rest', library, HALF), buildPicture(subject, 'rest', library, HALF)];
    assert.equal(mesh.capStart, old.capStart);
    same(mesh.indices.subarray(mesh.capStart), old.indices.subarray(old.capStart), 'the caps');
    for (const key of keys) same(mesh[key].subarray(0, old[key].length), old[key], key);
    // On the foot of a bead a point comes once more in the light of the floor, behind all others (D155).
    assert.equal(mesh.positions.length > old.positions.length, subject === beaded);
    assert.deepEqual([mesh.rows, mesh.along, mesh.far === undefined], [old.rows, old.along, subject === classic]);
  }
});

test('the inside and the two sides are polished; the outside carries the surface up to the rounding of its edges (D116)', () => {
  for (const [type, width, thickness, edge] of [['court', 4, 1.7, 0.5], ['flat', 5, 1.8, 0], ['flat', 2, 1.5, 1], ['half-round', 6, 2, 1], ['knife-edge', 4, 2, 0.3], ['court', 1.5, 0.8, 1]]) {
    const subject = ring(type, width, thickness, MATTE, 17.5, { edge });
    for (const detail of ['rest', 'drag']) {
      for (const arc of [undefined, HALF]) {
        const mesh = buildPicture(subject, detail, library, arc);
        const label = `${type} ${width} × ${thickness}, ${detail}`;
        // The two parts meet where the rounding of the edge has come `bright` of the way from
        // the side to the outside, to the nearest step of the curve.
        const counts = library.rules.outline[detail];
        const { points } = outlineOf(subject, detail);
        const border = counts.corner + counts.side + Math.round(library.rules.edge.bright * (counts.corner - 1));
        const reach = points[2 * border]; // how far from the middle of the band the surface comes
        let [most, least] = [0, Infinity];
        walk(mesh, subject, mesh.split, mesh.capStart ?? mesh.indices.length, (x, y) => {
          assert.ok(Math.abs(x) < reach + 1e-6, `${label}: the surface at ${x}, past ${reach}`);
          most = Math.max(most, Math.abs(x));
          least = Math.min(least, y);
        });
        assert.ok(least > points[2 * border + 1] - thickness * 0.2, `${label}: the surface comes down to ${least}`);
        assert.ok(most > reach - 0.35, `${label}: the surface stops at ${most} of ${reach}`);
        walk(mesh, subject, 0, mesh.split, (x, y) => {
          // Of the outside only what lies past the border is polished; everything else is side or inside.
          if (Math.abs(x) < reach - 1e-6) assert.ok(y < thickness / 2, `${label}: polished at ${x}, ${y}`);
        });
      }
    }
  }
});

/** The outline of a ring as the mesh has it: the first row of the grid. */
function outlineOf(subject, detail) {
  const { positions, along } = buildBand(subject, detail, library);
  const points = [];
  for (let v = 0; v < along; v += 1) {
    points.push(positions[3 * v + 2] - subject.width / 2, Math.hypot(positions[3 * v], positions[3 * v + 1]) - subject.diameter / 2);
  }
  return { points, along };
}

test('where the surface ends is a number of the library', () => {
  const amounts = [0, 0.5, 1].map((bright) => {
    const tuned = copyOf(library);
    tuned.rules.edge.bright = bright;
    return buildPicture(classic, 'rest', tuned).split / 6 / 360;
  });
  // Of the 96 steps of the outline the surface takes 25 + 1 on the outside, and on either
  // side what is left of the 7 steps of the rounding: all, the nearer half, or none.
  assert.deepEqual(amounts, [96 - 26 - 14, 96 - 26 - 2 * 3, 96 - 26]);
});

// ── Beside a line ───────────────────────────────────────────────────────────

/** The stretches of the outline that carry the surface, from the right: where each begins and ends. */
function stretches(subject, detail, arc) {
  const mesh = buildPicture(subject, detail, library, arc);
  const { carries, along } = mesh;
  const { points, count } = linedOutline(subject, detail, library);
  assert.equal(carries.length, count);
  // The triangles of the second part are those of these steps, and there are as many as it takes: two for every cell, and at rest two for
  // every point that the borders of a pattern add; what the feet of beads add belongs to the first part. Those come after the points of the grid,
  // then points that come once more for the light of another facet or of the floor beside a bead, and then the first row once more.
  const [end, rows] = arc ? [mesh.capStart, mesh.rows] : [mesh.indices.length, mesh.around + 1];
  const grid = arc ? rows * along : (rows - 1) * along;
  const added = (arc ? buildCutBand(subject, detail, library, arc) : buildBand(subject, detail, library)).positions.length / 3 - grid;
  const more = mesh.positions.length / 3 - rows * along;
  const [isSparkle, isRest] = [subject.surface.type === 'sparkle', detail === 'rest'];
  const isBeaded = subject.edges.type === 'beads' || subject.middle.type === 'beads';
  assert.ok(!(isSparkle && isBeaded), 'one of the two adds points here');
  assert.equal(end - mesh.split, 6 * ((rows - 1) * [...carries].filter((one) => one === '1').length + (isSparkle ? added : 0)));
  const isMore = isSparkle || (isBeaded && isRest);
  assert.deepEqual([added > 0, more > added, more > 0], [isMore && isRest, isMore, isMore], `${added} points added, ${more} more in the picture`);
  const isCarried = Array.from(carries, (one) => one === '1');
  for (let t = mesh.split; t < end; t += 3) {
    let [held, least] = [0, along];
    for (let k = t; k < t + 3; k += 1) {
      const p = mesh.indices[k];
      if (p >= grid && p < grid + more) continue;
      const v = (p < grid ? p : p - more) % along;
      if (!isCarried[v] && !isCarried[v - 1]) assert.fail(`the triangle ${t / 3}`);
      held += 1;
      least = Math.min(least, v);
    }
    if (held === 3 && !isCarried[least]) assert.fail(`the triangle ${t / 3}`);
  }
  const at = (v) => [points[2 * v], points[2 * v + 1]];
  return Array.from(carries.matchAll(/1+/g), ({ index, 0: run }) => [at(index), at(index + run.length)]);
}

/** A corner of section 33: the curve reaches `before` along the part that comes from p, and `after` along the one to r. Its point at t. */
function onCorner([px, py], [qx, qy], [rx, ry], before, after, t) {
  const [a, b] = [before / Math.hypot(px - qx, py - qy), after / Math.hypot(rx - qx, ry - qy)];
  return [[px, qx, rx], [py, qy, ry]].map(([p, q, r]) => (1 - t) ** 2 * (q + (p - q) * a) + 2 * (1 - t) * t * q + t ** 2 * (q + (r - q) * b));
}

test('a surface stops at the lines, on the rounding of each: 0.7 of it from the line stays bright (section 27)', () => {
  // On a flat band of 5.0 × 1.8 mm, all by hand. A corner is named by what lies before it, the corner itself and what lies after it, from
  // right to left. New corners reach 0.08 mm, those of the band 0.02 + 0.2 × (0.45 × 1.8 − 0.02) = 0.178.
  const top = 1.8;
  const corners = {
    edge: [[2.5, 0], [2.5, top], [0, top], 0.178, 0.178],
    foot: [[2.5, 0], [2.5, 1.2], [1.7, top], 0.08, 0.08], // of a bevel of 0.8 × 0.6
    bevel: [[2.5, 1.2], [1.7, top], [0, top], 0.08, 0.08],
    tread: [[2.5, 0], [2.5, 1.45], [1.7, 1.45], 0.178, 0.178], // of a step of 0.8 × 0.35
    step: [[1.7, 1.45], [1.7, top], [0, top], 0.08, 0.08],
    raised: [[1.7, top], [1.7, 1.45], [0, 1.45], 0.08, 0.08], // the foot of a wall of 0.35 at a raised edge of 0.8
    into: (x, down = 0) => [[x + 1, top - down], [x, top - down], [x, 1.3 - down], 0.08, 0.08], // the wall of a groove at x, from the outside down
    out: (x, down = 0) => [[x, 1.3 - down], [x, top - down], [x - 1, top - down], 0.08, 0.08], // and up again
    rim: (x, down = 0) => [[x + 1, top - down], [x, top - down], [x - 1, top - down], 0, 0], // the end of a channel of beads, which has no corner
  };
  const { edge, foot, tread, into, out, rim } = corners;
  const left = ([p, q, r, before, after]) => [...[r, q, p].map(([x, y]) => [-x, y]), after, before];
  const all = (type) => ({ type, where: 'all' });
  const rows = [
    [{ edges: bevel() }, MATTE, [corners.bevel, left(corners.bevel)]],
    [{ edges: step() }, MATTE, [corners.step, left(corners.step)]],
    // "A single groove in the middle … the surface on both sides."
    [{ middle: groove() }, MATTE, [edge, into(0.25), out(-0.25), left(edge)]],
    // "The narrower side beside a groove that is off the middle": 0.17 × 5 = 0.85 to the left, so the left one.
    [{ middle: groove(0.5, 0.33) }, MATTE, [edge, into(-0.6)]],
    [{ middle: groove(0.5, 0.67) }, MATTE, [out(0.6), left(edge)]],
    // "The strips outside two grooves": 1.4 from the middle.
    [{ middle: grooves() }, MATTE, [out(1.15), into(-1.15)]],
    // Between two bevels lie 3.4 mm: 0.28 × 3.4 = 0.952.
    [{ edges: bevel(), middle: grooves() }, MATTE, [out(0.702), into(-0.702)]],
    [{ edges: step(), middle: groove() }, MATTE, [corners.step, into(0.25), out(-0.25), left(corners.step)]],
    // "Of a raised step the two edges stay bright and the surface lies on the lower part between them."
    [{ edges: raised() }, MATTE, [corners.raised, left(corners.raised)]],
    [{ edges: raised(), middle: groove() }, MATTE, [corners.raised, into(0.25, 0.35), out(-0.25, 0.35), left(corners.raised)]],
    // "All of the outside": over bevels, steps, grooves and every strip.
    [{ edges: bevel(), middle: groove() }, all('matte'), [foot, left(foot)]],
    [{ edges: step(), middle: grooves() }, all('sandblasted'), [tread, left(tread)]],
    // "The switch works as for a lowered step": over the raised edges too, up to the rounding of the band.
    [{ edges: raised(), middle: grooves() }, all('matte'), [edge, left(edge)]],
    [{ middle: groove(0.5, 0.33) }, all('matte'), [edge, left(edge)]],
    // "Hammered and sparkle also cover every strip, but leave bevels, steps and grooves as they are."
    [{ edges: bevel(), middle: grooves() }, all('sparkle'), [corners.bevel, into(1.202), out(0.702), into(-0.702), out(-1.202), left(corners.bevel)]],
    // A raised edge stays bright under them, as a lowered one does, and the lower outside carries them.
    [{ edges: raised(), middle: grooves() }, all('sparkle'), [corners.raised, into(1.202, 0.35), out(0.702, 0.35), into(-0.702, 0.35), out(-1.202, 0.35), left(corners.raised)]],
    // Beside beads it begins where their channel ends (section 33): 0.95 s from the row, which lies 0.17 + s/2 from the side.
    [{ edges: beads() }, MATTE, [rim(1.605), rim(-1.605)]],
    [{ middle: beads(0.6) }, MATTE, [edge, rim(0.57), rim(-0.57), left(edge)]],
    [{ edges: bevel(), middle: beads() }, MATTE, [corners.bevel, rim(0.475), rim(-0.475), left(corners.bevel)]],
    [{ edges: raised(), middle: beads() }, MATTE, [corners.raised, rim(0.475, 0.35), rim(-0.475, 0.35), left(corners.raised)]],
    // Between two rows of 0.4 lie 2 × 1.75 mm; 0.17 of that to the left is 0.595, and the strip beyond the groove is the narrower one.
    [{ edges: beads(0.4), middle: groove(0.5, 0.33) }, MATTE, [rim(1.75), into(-0.345)]],
    // "Beads are always bright."
    [{ edges: beads(), middle: beads(0.4) }, all('matte'), [rim(1.605), rim(0.38), rim(-0.38), rim(-1.605)]],
    [{ edges: beads(), middle: groove() }, all('matte'), [rim(1.605), rim(-1.605)]],
    [{ edges: step(), middle: beads() }, all('brushed'), [tread, rim(0.475), rim(-0.475), left(tread)]],
  ];
  for (const [details, surface, borders] of rows) {
    const subject = ringWith(library, 'flat', 5, 1.8, { ...details, surface });
    for (const [detail, share] of [['rest', 5 / 7], ['drag', 2 / 3]]) { // to the nearest step of the curve: 5 of 7, or 2 of 3
      for (const arc of [undefined, HALF]) {
        const found = stretches(subject, detail, arc).flat();
        const name = `${named(subject)}, ${surface.type} ${surface.where}, ${detail}`;
        assert.equal(found.length, borders.length, name);
        // The first of each two is where the surface begins, the second where it ends.
        borders.forEach((corner, k) => {
          const expected = onCorner(...corner, k % 2 === 0 ? share : 1 - share);
          assert.ok(Math.hypot(found[k][0] - expected[0], found[k][1] - expected[1]) < 1e-9, `${name}: ${found[k]}, not ${expected}`);
        });
      }
    }
  }
});

test('a surface stops at the lines on round bands and soft edges too, and leaves the inside and the sides alone', () => {
  for (const [type, width, thickness, tuning] of [['court', 5, 1.8, {}], ['half-round', 4, 2.6, {}], ['knife-edge', 6.5, 2.5, {}], ['flat', 4.1, 3, { edge: 1 }], ['d-shape', 4.1, 1.8, { edge: 0 }]]) {
    for (const pair of [...KINDS, ...BEAD_KINDS]) {
      for (const where of ['between', 'all']) {
        const subject = ringWith(library, type, width, thickness, { ...pair, tuning, surface: { type: 'matte', where } });
        const { edges, middle } = subject;
        // Where a channel of beads ends there is a point of the outline, to half a thousandth of a millimetre.
        const rims = [...(edges.type === 'beads' ? [width / 2 - 0.17 - 1.45 * edges.size] : []), ...(middle.type === 'beads' ? [0.95 * middle.size] : [])];
        const isRim = (x) => rims.some((rim) => Math.abs(Math.abs(x) - rim) < 1e-6);
        for (const detail of rims.length ? ['drag'] : ['rest', 'drag']) { // with beads the mesh at rest has ten times the triangles
          const name = `${named(subject)}, ${where}, ${detail}`;
          const expected = subject.strips.filter(({ bright }) => !bright).reverse();
          const found = stretches(subject, detail);
          assert.equal(found.length, expected.length, name);
          found.forEach(([[from], [to]], k) => {
            // Within the strip, and at the most the rounding of a corner short of its end: half the reach of a new one; the edge of the band has its own.
            const [right, left] = [expected[k].to - from, to - expected[k].from];
            const reach = (x) => (Math.abs(x) === width / 2 ? 0.3 * linedOutline(subject, detail, library).rounding[1] + 0.35 : 0.08);
            for (const [gap, x] of [[right, expected[k].to], [left, expected[k].from]]) {
              assert.ok(isRim(x) ? Math.abs(gap) < 5e-4 : gap > 0 && gap < reach(x), `${name}: ${gap} beside ${x}`);
            }
          });
        }
      }
    }
  }
});

test('on all of the outside a surface goes from side to side, on every shape at the ends of its ranges', () => {
  // The softest edges of a flat band of 1.5 mm thick are rounded over 0.675 mm, and a bevel is 0.6 deep: it then ends on the rounding, not on the side.
  let count = 0;
  for (const type of shapesOf(library)) {
    for (const tuning of tunings(library, type)) {
      for (const [width, thickness] of [[2.5, 1.5], [2.5, 3], [6.5, 1.5]]) {
        for (const edges of [NONE, bevel(0.5), bevel(1.1), step(0.5), step(1.1), raised(0.5), raised(1.1)]) {
          const subject = ringWith(library, type, width, thickness, { edges, tuning, surface: { type: 'matte', where: 'all' } });
          const [[[from, high], [to, low]], ...more] = stretches(subject, 'drag');
          const name = `${named(subject)}: from ${from}, ${high} to ${to}, ${low}`;
          assert.equal(more.length, 0, name);
          near(from + to, 0, 1e-9, name);
          near(high - low, 0, 1e-9, name);
          // It begins at the step nearest to 0.7 of a curve, that of the edge of the band or the one of 0.08 mm that a bevel has: 2 of 3, or 4 of 5
          // for a long one. Of how far a curve reaches from its corner, at the most 0.8² is then left to the side.
          const { rounding: [, r], shape } = linedOutline(subject, 'drag', library);
          const taken = subject.edges.level === 'raised' ? 0 : subject.edges.depth ?? 0; // a raised edge takes nothing of the side
          const [reach, corner] = [Math.max(r, 0.08), shape.inside + shape.side - taken];
          assert.ok(from <= width / 2 && from > width / 2 - 0.65 * reach && high > corner - reach, name);
          count += 1;
        }
      }
    }
  }
  assert.ok(count > 500, `${count} rings`);
});

// ── The place of the grain ──────────────────────────────────────────────────

/** The place of the grain at row r, step v of the outline, in millimetres. */
function placeOf({ places, along, around }, r, v) {
  const at = 2 * (r === around ? places.length / 2 - along + v : r * along + v); // the first row once more comes behind all other points
  return [places[at] * tile, places[at + 1] * tile];
}
const MIDDLE = { rest: 35, drag: 21 }; // the middle of the outside

test('the grid goes round without a double column; the picture adds one, so the grain does not run back in the last', () => {
  for (const detail of ['rest', 'drag']) {
    const [old, mesh] = [buildBand(classic, detail, library), buildPicture(classic, detail, library)];
    const { around, along } = old;
    assert.deepEqual([mesh.around, mesh.along], [around, along]);
    assert.equal(mesh.positions.length, 3 * (around + 1) * along);
    assert.equal(mesh.places.length, 2 * (around + 1) * along);
    for (const key of ['positions', 'normals']) {
      same(mesh[key].subarray(0, old[key].length), old[key], `${detail} ${key}`);
      same(mesh[key].subarray(old[key].length), old[key].subarray(0, 3 * along), `${detail}, the last column's ${key}`);
    }
    // No triangle takes more of the grain than the steps of the grid are long.
    const step = (2 * Math.PI * (17.5 / 2 + 1.7)) / around;
    walk(mesh, classic, 0, mesh.indices.length, (x, y, corners) => {
      const [a, b, c] = corners.map((index) => [mesh.places[2 * index] * tile, mesh.places[2 * index + 1] * tile]);
      for (const [p, q] of [[a, b], [b, c], [c, a]]) assert.ok(Math.abs(p[0] - q[0]) < 1.1 * step, `${detail}: the grain runs from ${p} to ${q}`);
    });
  }
});

test('a pattern puts points of its own before the last column, which lies where the first one does and is once round the ring further', () => {
  const sparkling = ring('court', 4, 1.7, { type: 'sparkle', where: 'between' });
  for (const detail of ['rest', 'drag']) { // at rest on the borders of its facets, and while dragging for their light
    const { around, along, positions, normals, places } = buildPicture(sparkling, detail, library);
    const [grid, all] = [around * along, places.length / 2];
    assert.ok(all - along > grid, `${detail}: ${all} points on a grid of ${grid}`);
    for (const [name, list] of Object.entries({ positions, normals })) same(list.slice(3 * (all - along)), list.slice(0, 3 * along), `${detail}, the last column's ${name}`);
    const round = places[2 * (all - along)] - places[0];
    near(round, Math.max(1, Math.round(round)), 1e-5, `${detail}: once round is a whole number of pictures,`);
    for (let v = 0; v < along; v += 1) {
      near(places[2 * (all - along + v)], places[2 * v] + round, 1e-5, `${detail}, point ${v}, round the ring:`);
      near(places[2 * (all - along + v) + 1], places[2 * v + 1], 0, `${detail}, point ${v}, across the band:`);
    }
  }
});

test('the grain closes round the ring on every size, whichever way it runs', () => {
  for (const diameter of [14, 17.35, 20, 24]) {
    for (const [thickness, direction] of [[0.8, 'along'], [1.7, 'across'], [2.3, 'slanted'], [3, 'along'], [3, 'slanted']]) {
      const mesh = buildPicture(ring('court', 4, thickness, brushed(direction), diameter), 'rest', library);
      for (const v of [0, MIDDLE.rest, 80]) {
        const [from, to] = [placeOf(mesh, 0, v), placeOf(mesh, mesh.around, v)];
        const [x, y] = [(to[0] - from[0]) / tile, (to[1] - from[1]) / tile];
        near(x, Math.round(x), 1e-5, `${diameter} ${direction}, along the lines:`);
        near(y, Math.round(y), 1e-5, `${diameter} ${direction}, across the lines:`);
        assert.ok(Math.round(x) !== 0 || Math.round(y) !== 0, 'and it does go round');
      }
    }
  }
});

test('the grain has its true size: 8 mm of the picture is 8 mm of metal, but for the bit that makes it close', () => {
  for (const [diameter, thickness] of [[14, 0.8], [17.5, 1.7], [24, 3]]) {
    const around = 2 * Math.PI * (diameter / 2 + thickness);
    for (const direction of ['along', 'across', 'slanted']) {
      const subject = ring('court', 4, thickness, brushed(direction), diameter);
      const mesh = buildPicture(subject, 'rest', library);
      const middle = MIDDLE.rest;
      // Round the ring: a whole number of pictures, so at the worst half of one too many or too few.
      const pictures = around / (direction === 'slanted' ? tile * Math.SQRT2 : tile);
      const [a, b] = [placeOf(mesh, 0, middle), placeOf(mesh, 1, middle)];
      const step = around / mesh.around;
      near(Math.hypot(b[0] - a[0], b[1] - a[1]) / step, 1, 0.5 / pictures + 1e-4, `${direction}, round a ring of ${diameter}:`);
      // Across the band: the length along the outline, exactly.
      for (const v of [23, 30, 40, 46]) {
        const [p, q] = [placeOf(mesh, 5, v), placeOf(mesh, 5, v + 1)];
        const [from, to] = [3 * v, 3 * (v + 1)];
        const metal = Math.hypot(...[0, 1, 2].map((k) => mesh.positions[from + k] - mesh.positions[to + k]));
        near(Math.hypot(p[0] - q[0], p[1] - q[1]), metal, 2e-5, `${direction}, across the band at ${v}:`);
      }
    }
  }
});

test('brushed lines run round the ring, across it, or at 45 degrees (section 27)', () => {
  // The lines run along the first of the two places. How far a step round the ring, and one
  // across the band, takes the grain along the lines and across them.
  const wayOf = (direction) => {
    const mesh = buildPicture(ring('flat', 5, 1.8, brushed(direction)), 'rest', library);
    const [start, round, up] = [placeOf(mesh, 0, 35), placeOf(mesh, 1, 35), placeOf(mesh, 0, 36)];
    const unit = ([x, y]) => [x / Math.hypot(x, y), y / Math.hypot(x, y)].map((value) => Math.abs(value));
    return { round: unit([round[0] - start[0], round[1] - start[1]]), up: unit([up[0] - start[0], up[1] - start[1]]) };
  };
  const [along, across, slanted] = ['along', 'across', 'slanted'].map(wayOf);
  const close = (found, expected, label) => found.forEach((value, k) => near(value, expected[k], 1e-4, `${label}:`));
  close(along.round, [1, 0], 'along, round the ring');
  close(along.up, [0, 1], 'along, across the band');
  close(across.round, [0, 1], 'across, round the ring');
  close(across.up, [1, 0], 'across, across the band');
  close(slanted.round, [Math.SQRT1_2, Math.SQRT1_2], 'slanted, round the ring');
  close(slanted.up, [Math.SQRT1_2, Math.SQRT1_2], 'slanted, across the band');
});

test('the grain goes on over the middle of the band: slanted lines do not turn back there', () => {
  for (const [type, width, thickness] of [['flat', 5, 1.8], ['court', 4, 1.7], ['knife-edge', 4, 2]]) {
    for (const direction of ['along', 'across', 'slanted']) {
      const mesh = buildPicture(ring(type, width, thickness, brushed(direction)), 'rest', library);
      // The 24 steps of the outside, from one edge of the band to the other: each goes the same way through the grain.
      const ways = Array.from({ length: 24 }, (_, k) => {
        const [from, to] = [placeOf(mesh, 0, 23 + k), placeOf(mesh, 0, 24 + k)];
        const [x, y] = [to[0] - from[0], to[1] - from[1]];
        return [x / Math.hypot(x, y), y / Math.hypot(x, y)];
      });
      for (const [k, way] of ways.entries()) way.forEach((value, i) => near(value, ways[0][i], 0.01, `${type}, ${direction}, step ${k + 1}:`));
    }
  }
});

test('the grain lies in the same place in the cut ring and in the lighter mesh, and stays put when the band gets wider', () => {
  for (const direction of ['along', 'across', 'slanted']) {
    const subject = ring('court', 4, 1.7, brushed(direction));
    const rest = buildPicture(subject, 'rest', library);
    const cut = buildPicture(subject, 'rest', library, HALF);
    // From the bottom, three quarters round, to the top. Past the last column of the whole ring the grain runs on.
    same(cut.places.slice(0, 2 * 91 * 96), rest.places.slice(2 * 270 * 96), `${direction}, cut open, up to where the ring closes`);
    for (const row of [91, 135, 180]) {
      const steps = [0, 1].map((k) => cut.places[2 * (96 * row + MIDDLE.rest) + k] - rest.places[2 * (96 * (row - 90) + MIDDLE.rest) + k]);
      for (const step of steps) near(step, Math.round(step), 1e-5, `${direction}, cut open, ${row}:`);
    }
    const drag = buildPicture(subject, 'drag', library);
    const wider = buildPicture(ring('court', 6, 1.7, brushed(direction)), 'rest', library);
    // An eighth of the way round, in the middle of the outside.
    for (const [mesh, r, v] of [[drag, 24, MIDDLE.drag], [wider, 45, MIDDLE.rest]]) {
      const [found, expected] = [placeOf(mesh, r, v), placeOf(rest, 45, MIDDLE.rest)];
      near(found[0], expected[0], 1e-5, `${direction}:`);
      near(found[1], expected[1], 1e-5, `${direction}:`);
    }
  }
});

test('beads leave the grain where it was: on the whole ring, which then starts at the top, and on the cut one', () => {
  for (const direction of ['along', 'across', 'slanted']) {
    const [plain, beaded] = [{}, { edges: beads() }].map((pair) => ringWith(library, 'court', 5, 1.8, { ...pair, surface: brushed(direction) }));
    const [before, after] = [plain, beaded].map((subject) => buildPicture(subject, 'rest', library));
    const { points } = linedOutline(beaded, 'rest', library);
    const middle = Array.from({ length: after.along }, (_, v) => v).find((v) => points[2 * v] === 0 && points[2 * v + 1] > 1);
    // At the top, at the bottom, and all the way round, where it is some whole pictures on.
    for (const share of [0, 0.5, 1]) {
      const [found, expected] = [placeOf(after, share * after.around, middle), placeOf(before, (90 + share * 360) % 360, MIDDLE.rest)];
      found.forEach((value, k) => {
        const pictures = (value - expected[k]) / tile;
        near(pictures, share === 1 ? Math.round(pictures) : 0, 1e-5, `${direction}, ${share} from the top:`);
      });
    }
    // The second half of the columns, and the first one once more: that comes behind all other points.
    const cut = buildPicture(beaded, 'rest', library, HALF);
    const [half, column] = [after.around * after.along, 2 * after.along];
    same(cut.places.slice(0, half), after.places.slice(half, 2 * half), `${direction}, cut open: from the bottom on`);
    same(cut.places.slice(half, half + column), after.places.slice(-column), `${direction}, cut open: at the top`);
  }
});

test('the grain runs on over a bevel, a step and a groove, as long as the metal is', () => {
  for (const pair of KINDS) {
    const subject = ringWith(library, 'court', 5, 1.8, { ...pair, surface: { ...brushed('along'), where: 'all' } });
    const mesh = buildPicture(subject, 'rest', library);
    // From the inside corner on the right to that on the left: the inside of 25 points comes last.
    for (let v = 0; v < mesh.along - 26; v += 1) {
      const [p, q] = [placeOf(mesh, 3, v), placeOf(mesh, 3, v + 1)];
      const [from, to] = [3 * v, 3 * (v + 1)];
      const metal = Math.hypot(...[0, 1, 2].map((k) => mesh.positions[from + k] - mesh.positions[to + k]));
      near(q[1] - p[1], metal, 2e-5, `${named(subject)}, at ${v}:`);
    }
  }
});

test('the grain on either side of a groove stays where it is while the groove moves', () => {
  for (const direction of ['along', 'across', 'slanted']) {
    const [first, ...others] = [0.3, 0.42, 0.5, 0.7].map((place) => {
      const subject = ringWith(library, 'flat', 5, 1.8, { middle: groove(0.5, place), surface: { ...brushed(direction), where: 'all' } });
      const mesh = buildPicture(subject, 'rest', library);
      const { points } = linedOutline(subject, 'rest', library);
      // Where the rounding of either edge ends: 0.178 from the side, on top.
      return [2.322, -2.322].map((x) => {
        const v = Array.from({ length: mesh.along }, (_, k) => k).find((k) => Math.abs(points[2 * k] - x) < 1e-9 && points[2 * k + 1] === 1.8);
        return placeOf(mesh, 7, v);
      });
    });
    for (const other of others) other.flat().forEach((value, k) => near(value, first.flat()[k], 2e-5, `${direction}:`));
  }
});

test('the numbers of the picture that are not a file: buildBand gives what it gave', () => {
  const design = applyOperation(firstDesign(library), 'setSurface', { surface: MATTE }, library).design;
  const plain = ringOf(design, 0);
  const [file, asked] = [buildBand(plain, 'rest', library), buildBand(pictureRing(ringDesign(design, 0), 17.5, library), 'rest', library)];
  for (const key of ['positions', 'normals', 'indices']) same(asked[key], file[key], key);
});
