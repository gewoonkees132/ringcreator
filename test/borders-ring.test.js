// The borders of dents and facets on a ring at rest (design document, sections 33, "The grid", and 34): every point lies on the shape that
// the table of section 33 gives, and every triangle of the picture has the light of the face it lies on. How the points and the triangles
// are found is in test/borders.test.js. That such a ring is one closed solid is in checkPattern of test/helpers/pattern.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, copyOf, loadLibrary, withoutBorders } from './helpers/library.js';
import { beads, bevel, groove, named, raised, ringWith, rowsOf } from './helpers/lines.js';
import { hammered, sparkle } from './helpers/pattern.js';
import { lowerAt } from './helpers/plain.js';
import { floorsOf, isWhole, reachOf, readMesh } from './helpers/solid.js';
import { buildBand, buildCutBand, buildPicture } from '../core/band.js';
import { patternOf } from '../core/pattern.js';
import { linedOutline } from '../core/profile.js';

const library = loadLibrary();
const ring = (...band) => ringWith(library, ...band);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Every point of a mesh by its place: how far round from the top, how far along the finger from the middle, how far out from the inside, and its light. */
function* pointsOf(mesh, subject) {
  const { at, direction } = readMesh({ ...mesh, around: 1, along: mesh.positions.length / 3 }, subject);
  for (let p = 0; p < mesh.positions.length / 3; p += 1) yield { p, ...at(0, p), light: direction(0, p) };
}

test('wherever a point went, it lies as deep as the table says there', () => {
  // On a flat band the place on the sheet is the one along the finger, and on the arc of a court of 4.0 × 1.7 mm, 0.612 high, or a High dome of
  // 3.0 × 2.0, a half circle of 1.5, it is measured along that. A point beside the pattern lies between the rows of the grid, 0.06 or 0.1 mm
  // apart: on their straight line, which is (0.1 ÷ 2)² ÷ (2 × 1.5) = 0.0008 mm inside the arc at the most.
  // Between raised edges of 0.8 on the flat band the pattern lies 0.35 mm lower, and is whole up to 1.7 − 0.08 − 0.15 = 1.47 from the middle.
  for (const [band, radius, face, edges] of [[['flat', 5, 1.8], 0, 2.3], [['court', 4, 1.7], (4 + 0.612 ** 2) / 1.224, 1.7], [['half-round', 3, 2], 1.5, 1.9], [['flat', 5, 1.8], 0, 1.47, raised(0.8)]]) {
    for (const surface of edges ? [sparkle()] : [sparkle(), hammered(1), hammered(1.6)]) {
      const subject = ring(...band, { surface, edges });
      const outside = subject.thickness - lowerAt(subject)(0);
      const mesh = buildBand(subject, 'rest', library);
      const round = 2 * Math.PI * (subject.diameter / 2 + subject.thickness);
      const pattern = patternOf(surface, round, 7, library);
      let [held, added] = [0, 0];
      for (const { p, turn, x, y } of pointsOf(mesh, subject)) {
        const down = subject.thickness - radius; // the middle of the arc
        const [place, height] = radius ? [radius * Math.atan2(x, y - down), Math.hypot(x, y - down) - radius] : [x, y - outside];
        if (y < subject.thickness / 2 || Math.abs(place) > face) continue;
        near(height, pattern.at(turn * round, place).height, radius ? 1e-3 : 1e-5, `${named(subject)}, ${turn} from the top, ${place} from the middle:`);
        held += 1;
        if (p >= mesh.around * mesh.along) added += 1;
      }
      assert.ok(held > 15_000 && added > 50, `${named(subject)}: ${held} points, ${added} of them added`);
    }
  }
});

test('a pattern runs out along its borders too: a point between two rows has the share of its own place, and its light', () => {
  // Beside a bevel of 0.8 on a flat band of 5.0 mm the pattern begins at 1.62 from the middle and is whole at 1.47.
  for (const surface of [sparkle(), hammered(1)]) {
    const subject = ring('flat', 5, 1.8, { edges: bevel(0.8), surface });
    const [mesh, before] = [buildBand(subject, 'rest', library), buildBand(subject, 'rest', withoutBorders(library))];
    const round = 2 * Math.PI * 10.55;
    const pattern = patternOf(surface, round, 7, library);
    /** Square to the surface at a place `s` round the ring and `x` along the finger: to the left, outward and back round. Its height is that of the pattern times its share, so it falls with both. */
    const lightAt = (s, x) => {
      const t = (1.62 - Math.abs(x)) / 0.15;
      const { height, along, across } = pattern.at(s, x);
      const [rise, ahead] = [smooth(t) * across - Math.sign(x) * ((6 * t * (1 - t)) / 0.15) * height, (smooth(t) * along * 10.55) / (10.55 + smooth(t) * height)];
      const long = Math.hypot(rise, 1, ahead);
      return [-rise / long, 1 / long, -ahead / long];
    };
    let [between, steep] = [0, 0];
    for (const { p, turn, x, y, light } of pointsOf(mesh, subject)) {
      const share = smooth((1.62 - Math.abs(x)) / 0.15);
      if (share === 0 || share === 1 || y < 1.4) continue;
      const name = `${named(subject)}, ${turn} from the top, at ${x}:`;
      near(y - 1.8, share * pattern.at(turn * round, x).height, 1e-5, name);
      between += 1;
      if (before.positions[3 * p] === mesh.positions[3 * p] && before.positions[3 * p + 1] === mesh.positions[3 * p + 1]) continue; // on the grid: test/relief.test.js
      // On a border it has the light of one of the faces that meet there: those lie around it, a tenth of a micrometre away.
      const theta = 2 * Math.PI * (turn + 0.25);
      const [out, ahead] = [light[0] * Math.cos(theta) + light[1] * Math.sin(theta), light[1] * Math.cos(theta) - light[0] * Math.sin(theta)];
      let least = 180;
      for (let k = 0; k < 16; k += 1) {
        const [a, b, c] = lightAt(turn * round + 1e-4 * Math.cos((k * Math.PI) / 8), x + 1e-4 * Math.sin((k * Math.PI) / 8));
        least = Math.min(least, (Math.acos(Math.min(1, a * light[2] + b * out + c * ahead)) * 180) / Math.PI);
      }
      // A facet looks the way it does in its middle, up to 2.7 degrees round the ring from here.
      assert.ok(least < (surface.type === 'sparkle' ? 3 : 1), `${name} lit ${least} degrees another way than any face there lies`);
      if (out < 0.9) steep += 1;
    }
    assert.ok(between > 1000 && steep > 40, `${between} points, ${steep} that moved lean more than 25 degrees`);
  }
});

test('in the picture a facet is flat and a ridge is sharp: every triangle has the light of the face it lies on', () => {
  // On a flat band of 21.1 mm across, away from where the pattern runs out. A plane or a flank is lit all over as in the middle of its facet: 0.5 mm
  // from there at most, where the band has turned 0.5 ÷ 10.55 = 2.7 degrees. A dent of 1.0 mm is lit as it rises: its slope changes by
  // 2 × 0.36 × 1.3 = 0.94 a millimetre, which is 0.09, or 5 degrees, from the middle of a triangle to its furthest corner, 0.1 mm.
  for (const [surface, within] of [[sparkle(), 3], [hammered(1), 6]]) {
    const subject = ring('flat', 5, 1.8, { surface });
    for (const arc of [undefined, HALF]) {
      const { positions, normals, indices, capStart = indices.length } = buildPicture(subject, 'rest', library, arc);
      let [all, off, uneven] = [0, 0, 0]; // mm²
      for (let t = 0; t < capStart; t += 3) {
        const three = [indices[t], indices[t + 1], indices[t + 2]];
        const [a, b, c] = three.map((p) => positions.subarray(3 * p, 3 * p + 3));
        if (three.some((p) => Math.abs(positions[3 * p + 2] - 2.5) > 2.2 || Math.hypot(positions[3 * p], positions[3 * p + 1]) < 10)) continue;
        const [u, v] = [b, c].map((q) => q.map((one, k) => one - a[k]));
        const out = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const twice = Math.hypot(...out);
        const lights = three.map((p) => normals.subarray(3 * p, 3 * p + 3));
        all += twice / 2;
        if (lights.some((light) => out.reduce((sum, one, k) => sum + (one * light[k]) / twice, 0) < Math.cos((within * Math.PI) / 180))) off += twice / 2;
        if (lights.some((light) => light.some((one, k) => Math.abs(one - lights[0][k]) > 1e-3))) uneven += twice / 2; // 0.05 degrees
      }
      const name = `${named(subject)}, ${arc ? 'cut open' : 'whole'}:`;
      // At least what a smooth band has there at the depth of the deepest point, 0.3 mm, less a row of triangles on both sides.
      assert.ok(all > 4.2 * 2 * Math.PI * 10.25 * (arc ? 0.5 : 1), `${name} ${all} mm² looked at`);
      // But for the few triangles that lie on no one face: one part in two hundred at the most. They are at the cut too, where no point moves.
      assert.ok(off < 0.005 * all, `${name} ${((100 * off) / all).toFixed(2)} % is lit another way than it lies`);
      if (surface.type === 'sparkle') assert.ok(uneven < 0.005 * all, `${name} ${((100 * uneven) / all).toFixed(2)} % does not have one light`);
    }
  }
});

test('while dragging a facet is flat too: a triangle has the light of the one that two of its corners lie on', () => {
  // Section 34: "a facet is flat and its ridges are sharp". In the light mesh the points stay on the grid and a cell runs across a border. If its
  // light did that too, sparkle would look soft as long as a hand drags. On a flat band the place along the finger is the one on the sheet.
  // The pattern runs out over 0.3 mm beside a side, and over 0.15 beside beads: 0.5 mm large their channel ends at 2.5 - 0.17 - 0.25 - 0.475 =
  // 1.605 from the middle. There no two points of a facet are lit alike, so only their places count. A bead is round: the light runs on there.
  for (const [details, whole, beadsFrom] of [[{}, 2.2, Infinity], [{ edges: beads(0.5) }, 1.45, 1.6]]) {
    const subject = ring('flat', 5, 1.8, { ...details, surface: sparkle() });
    const round = 2 * Math.PI * 10.55;
    const pattern = patternOf(subject.surface, round, 7, library);
    const beside = [[0, 0], [1e-5, 0], [-1e-5, 0], [0, 1e-5], [0, -1e-5]]; // so close to a border a mesh cannot tell which side a point is on
    const faceAt = (s, x) => beside.map(([a, b]) => pattern.at(s + a, x + b).face).reduce((one, face) => (one === face ? one : NaN));
    const closed = [undefined, true].map((isPicture) => buildBand(subject, 'drag', library, undefined, isPicture));
    const open = [undefined, true].map((isPicture) => buildCutBand(subject, 'drag', library, HALF, isPicture));
    const reached = reachOf(closed[0], linedOutline(subject, 'drag', library), subject);
    const BARE = -9;
    for (const [grid, picture] of [closed, open]) {
      const { indices, along, capStart = indices.length } = grid;
      assert.equal(picture.indices.length, indices.length);
      const isBareAt = (v, x) => !reached[v] || Math.abs(x) > beadsFrom;
      const faces = Array.from(pointsOf(grid, subject), ({ p, turn, x }) => (isBareAt(p % along, x) ? BARE : Math.abs(x) < whole ? faceAt(turn * round, x) : NaN));
      const three = (list, p) => list.subarray(3 * p, 3 * p + 3);
      let odds = 0;
      for (let t = 0; t < indices.length; t += 3) {
        const corners = indices.subarray(t, t + 3);
        const [f, g, h] = Array.from(corners, (p) => faces[p]);
        const isBare = t >= capStart || [f, g, h].includes(BARE); // the band itself, the beads, and the last row of facets beside them, whose light runs into theirs
        const odd = isBare ? -1 : f === g && h !== f ? 2 : g === h && f !== g ? 0 : f === h && g !== f ? 1 : -1;
        const isKnown = isBare || !Number.isNaN(f + g + h);
        if (isKnown && odd >= 0) odds += 1;
        for (let k = 0; k < 3; k += 1) {
          const [p, q] = [corners[k], picture.indices[t + k]];
          const from = k === odd ? corners[(k + 1) % 3] : p;
          const name = `${named(subject)}, corner ${k} of triangle ${t / 3}`;
          if (three(picture.positions, q).some((value, n) => value !== grid.positions[3 * p + n])) assert.fail(`${name} lies somewhere else`);
          if (isKnown && three(picture.normals, q).some((value, n) => Math.abs(value - grid.normals[3 * from + n]) > 1e-3)) assert.fail(`${name} is lit ${three(picture.normals, q)}, not ${three(grid.normals, from)}`);
        }
      }
      // A facet takes 0.62 × 0.5 mm of the 4.4 or 2.9 × 66.3 looked at. Its border is longer than that of a round one, 1.97 mm, and is that of a
      // neighbour too, so it runs through at least 1.97 ÷ 2 ÷ (0.12 × √2) = 5.8 cells of its own.
      const facets = ((2 * whole * round) / (0.62 * 0.5)) * (grid === closed[0] ? 1 : 0.5);
      assert.ok(odds > 5.8 * facets, `${odds} triangles across a border, with ${facets} facets`);
    }
  }
});

test('while dragging the light of a dent runs on: hammering has one point for every place', () => {
  const subject = ring('court', 5, 1.8, { surface: hammered(1) });
  const [grid, picture] = [undefined, true].map((isPicture) => buildBand(subject, 'drag', library, undefined, isPicture));
  for (const key of ['positions', 'normals', 'indices']) assert.equal(Buffer.compare(Buffer.from(picture[key].buffer), Buffer.from(grid[key].buffer)), 0, key);
});

test('the picture has no crack either: a point that it has once for every face lies in one place, to the last bit', () => {
  for (const surface of [sparkle(), hammered(1)]) {
    const subject = ring('court', 4, 1.7, { surface });
    const file = buildBand(subject, 'rest', library);
    const picture = buildPicture(subject, 'rest', library);
    const place = (mesh, p) => `${mesh.positions[3 * p]} ${mesh.positions[3 * p + 1]} ${mesh.positions[3 * p + 2]}`;
    const points = new Map(Array.from({ length: file.positions.length / 3 }, (_, p) => [place(file, p), p]));
    assert.equal(points.size, file.positions.length / 3, 'every point of the file has a place of its own');
    // Nor does it have one twice in the same light, but for the first row, which is there once more at the end: there the grain has gone round.
    const lights = new Set(Array.from({ length: picture.positions.length / 3 }, (_, p) => `${place(picture, p)} ${picture.normals.subarray(3 * p, 3 * p + 3)}`));
    assert.equal(lights.size, picture.positions.length / 3 - picture.along);
    const indices = Uint32Array.from(picture.indices, (p) => points.get(place(picture, p)) ?? NaN);
    assert.equal(indices.length, file.indices.length);
    assert.ok(isWhole(indices, points.size), named(subject));
  }
});

test('lines beside a pattern, and channels past the feet of their beads, stay as they are without the borders', () => {
  for (const pair of [{ edges: beads(0.5) }, { edges: bevel(), middle: groove() }]) {
    const subject = ring('court', 6, 2, { ...pair, surface: sparkle() });
    const [mesh, before] = [buildBand(subject, 'rest', library), buildBand(subject, 'rest', withoutBorders(library))];
    assert.equal(mesh.around, before.around);
    // Whatever does not lie under the facets or on the floor of a channel: every point there is the one of the grid, and has its light.
    const { along } = mesh;
    const outline = linedOutline(subject, 'rest', library);
    const floors = floorsOf(outline, rowsOf(subject));
    const isBare = Array.from({ length: along }, (_, v) => {
      const x = outline.points[2 * v];
      return !(floors[v] && floors[(v + along - 1) % along]) && subject.strips.some(({ from, to, bright }) => bright && x > from - 1e-6 && x < to + 1e-6);
    });
    let held = 0;
    for (let p = 0; p < before.positions.length / 3; p += 1) {
      if (!isBare[p % along]) continue;
      for (const key of ['positions', 'normals']) for (let k = 3 * p; k < 3 * p + 3; k += 1) if (mesh[key][k] !== before[key][k]) assert.fail(`${named(subject)}, point ${p}: ${mesh[key][k]}, not ${before[key][k]}`);
      held += 1;
    }
    assert.ok(held > 50_000, `${held}`);
  }
});

test('while dragging the grid stays as it is, and without the numbers for the borders at rest too', () => {
  const subject = ring('court', 5, 1.8, { surface: sparkle() });
  const [drag, other] = [library, withoutBorders(library)].map((numbers) => buildBand(subject, 'drag', numbers));
  for (const key of ['positions', 'normals', 'indices']) assert.equal(Buffer.compare(Buffer.from(drag[key].buffer), Buffer.from(other[key].buffer)), 0, key);
  assert.equal(drag.indices.length, 6 * drag.around * drag.along);
  const rest = buildBand(subject, 'rest', withoutBorders(library));
  assert.equal(rest.indices.length, 6 * rest.around * rest.along);
});

test('cut open, a ring follows the borders too, and is closed', () => {
  for (const surface of [sparkle(), hammered(1)]) {
    const subject = ring('court', 4, 1.7, { surface });
    const cut = buildCutBand(subject, 'rest', library, HALF);
    const count = cut.positions.length / 3;
    assert.ok(count > cut.rows * cut.along && isWhole(cut.indices, count), named(subject));
    // Two triangles for every cell and every point more, and two caps of two less than an outline has points.
    assert.equal(cut.indices.length / 3, 2 * (cut.rows - 1) * cut.along + 2 * (count - cut.rows * cut.along) + 2 * (cut.along - 2));
  }
});

test('with less room for points a ring gets fewer of them, and is as closed', () => {
  const subject = ring('court', 3, 1.6, { surface: sparkle() });
  const counts = [0.06, 0.01, 0].map((spare) => {
    const tuned = copyOf(library);
    tuned.rules.relief.borders.spare = spare;
    const { positions, indices, around, along } = buildBand(subject, 'rest', tuned);
    assert.ok(isWhole(indices, positions.length / 3), `${spare}`);
    return positions.length / 3 - around * along;
  });
  assert.ok(counts[0] > counts[1] && counts[1] > 0 && counts[2] === 0, `${counts}`);
});
