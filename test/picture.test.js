// The mesh of a ring for the picture (design document, section 34, "Two materials per
// ring"): the grid of core/band.js drawn in two parts, what is polished and what carries the
// surface, with the place of the grain at every point. The file has no part in it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyOf, loadLibrary } from './helpers/library.js';
import { standardDetail, standardProfile } from '../core/library.js';
import { firstDesign, ringDesign } from '../core/design.js';
import { pictureRing } from '../core/details.js';
import { applyOperation } from '../core/ops.js';
import { ringOf } from '../core/profile.js';
import { buildBand, buildCutBand, buildPicture } from '../core/band.js';

const library = loadLibrary();
const { tile } = library.rules.grain;
const HALF = { from: 0.25, to: 0.75 };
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

test('the picture gets the shape and the sizes of a ring, its surface as it is built and where the outside carries it', () => {
  const design = applyOperation(firstDesign(library), 'setSurface', { surface: MATTE }, library).design;
  assert.deepEqual(pictureRing(ringDesign(design, 0), design.rings[0].size.diameter, library), {
    ...ringOf(design, 0), surface: MATTE, strips: [{ from: -2, to: 2, bright: false }],
  });
});

test('hammered and sparkle on a band under 1.5 mm are not built, so the ring is polished', () => {
  // Section 28: "Hammered and Sparkle: from 1.5 mm thick".
  for (const type of ['hammered', 'sparkle']) {
    const surface = standardDetail(library, 'surface', type);
    assert.deepEqual(ring('court', 4, 1.4, surface).surface, { type: 'polished' }, type);
    assert.deepEqual(ring('court', 4, 1.5, surface).surface, surface, type);
  }
});

test('a line that a link made by hand holds is not drawn yet, so it leaves no bright place either', () => {
  const design = { ...ringDesign(firstDesign(library), 0), middle: { type: 'groove', width: 0.5, place: 0.33 }, surface: MATTE };
  assert.deepEqual(pictureRing(design, 17.5, library).strips, [{ from: -2, to: 2, bright: false }]);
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
  for (const detail of ['rest', 'drag']) {
    for (const [label, old, mesh] of [
      ['whole', buildBand(classic, detail, library), buildPicture(classic, detail, library)],
      ['cut open', buildCutBand(classic, detail, library, HALF), buildPicture(classic, detail, library, HALF)],
      ['one step of the grid', ...[buildCutBand, buildPicture].map((build) => build(classic, detail, library, { from: 0, to: 1 / library.rules.mesh[detail] }))],
    ]) {
      const where = `${label}, ${detail}`;
      assert.equal(mesh.indices.length, old.indices.length, where);
      assert.ok(mesh.split > 0 && mesh.split < (mesh.capStart ?? mesh.indices.length) && mesh.split % 3 === 0, `${where}: ${mesh.split}`);
      const [found, expected] = [triangles(mesh).sort(), triangles(old).sort()];
      const other = found.findIndex((text, k) => text !== expected[k]);
      assert.equal(other, -1, `${where}: ${found[other]}`);
    }
  }
});

test('the caps of a cut ring stay last, and the cut face finds its points where they were', () => {
  const [old, mesh] = [buildCutBand(classic, 'rest', library, HALF), buildPicture(classic, 'rest', library, HALF)];
  assert.equal(mesh.capStart, old.capStart);
  same(mesh.indices.subarray(mesh.capStart), old.indices.subarray(old.capStart), 'the caps');
  for (const key of ['positions', 'normals', 'outline']) same(mesh[key], old[key], key);
  assert.deepEqual([mesh.rows, mesh.along], [old.rows, old.along]);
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

test('a bright strip stays polished, and the surface goes on at either side of it', () => {
  // Section 27: "A surface stops at the lines by itself." 1.5 mm of the outside is bright, off the middle.
  const strips = [{ from: -2.5, to: -0.5, bright: false }, { from: -0.5, to: 1, bright: true }, { from: 1, to: 2.5, bright: false }];
  const subject = { ...ring('flat', 5, 1.8), strips };
  for (const arc of [undefined, HALF]) {
    const mesh = buildPicture(subject, 'rest', library, arc);
    const seen = { left: 0, bright: 0, right: 0 };
    // A step of the outside goes by its middle, and the middle of a triangle lies a sixth of a step
    // beside that: 0.03 mm.
    walk(mesh, subject, mesh.split, mesh.capStart ?? mesh.indices.length, (x) => {
      assert.ok(x < -0.5 + 0.04 || x > 1 - 0.04, `the surface at ${x}`);
      seen[x < 0 ? 'left' : 'right'] += 1;
    });
    walk(mesh, subject, 0, mesh.split, (x, y) => {
      if (y < 1.7 || Math.abs(x) > 2) return; // the inside, the sides and the edges
      assert.ok(x > -0.5 - 0.04 && x < 1 + 0.04, `polished at ${x}`);
      seen.bright += 1;
    });
    assert.ok(Math.min(...Object.values(seen)) > 0, JSON.stringify(seen));
  }
});

// ── The place of the grain ──────────────────────────────────────────────────

/** The place of the grain at row r, step v of the outline, in millimetres. */
const placeOf = ({ places, along }, r, v) => [places[2 * (r * along + v)] * tile, places[2 * (r * along + v) + 1] * tile];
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
    same(cut.places, rest.places.slice(2 * 90 * 96, 2 * 271 * 96), `${direction}, cut open`);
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

test('the numbers of the picture that are not a file: buildBand gives what it gave', () => {
  const design = applyOperation(firstDesign(library), 'setSurface', { surface: MATTE }, library).design;
  const plain = ringOf(design, 0);
  const [file, asked] = [buildBand(plain, 'rest', library), buildBand(pictureRing(ringDesign(design, 0), 17.5, library), 'rest', library)];
  for (const key of ['positions', 'normals', 'indices']) same(asked[key], file[key], key);
});
