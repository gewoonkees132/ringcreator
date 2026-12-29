// The three files of a ring (design document, section 30, "Three files per ring", and section 33, "The
// three files"): which there are for a design, what each of them holds and what it is called. The shape
// of the one for wax is held against sums in test/wax.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { STARTING_M1 } from './helpers/designs.js';
import { loadLibrary } from './helpers/library.js';
import { NONE, beads, bevel, groove, grooves, raised, step } from './helpers/lines.js';
import { hammered, sparkle } from './helpers/pattern.js';
import { buildBand, buildPicture } from '../core/band.js';
import { firstDesign, ringDesign } from '../core/design.js';
import { pictureRing } from '../core/details.js';
import { FILE_KINDS, fileKinds, fileNames, fileRing } from '../core/files.js';
import { applyOperation } from '../core/ops.js';
import { ringOf } from '../core/profile.js';
import { ringStl } from '../core/stl.js';

const library = loadLibrary();
const FINE = [{ type: 'matte', where: 'between' }, { type: 'brushed', direction: 'along', where: 'all' }, { type: 'ice-matte', where: 'all' }, { type: 'sandblasted', where: 'between' }];
/** Every detail with a shape. "Edges, grooves, beads, hammering and sparkle." */
const SHAPED = [
  ...[bevel(), step(), raised(), beads()].map((value) => ['edges', value]),
  ...[groove(), grooves(), beads()].map((value) => ['middle', value]),
  ...[hammered(), sparkle()].map((value) => ['surface', value]),
];

const apply = (design, ...steps) => steps.reduce((now, [name, args]) => applyOperation(now, name, args, library).design, design);
const set = (place, value) => [`set${place[0].toUpperCase()}${place.slice(1)}`, { [place]: value }];
const own = (property, value) => ['overrideRing', { ring: 1, property, value }];
const name = (ring, text) => ['setName', { ring, name: text }];
const size = (ring, diameter) => ['setSize', { ring, diameter, method: 'known' }];

const classic = firstDesign(library);
const single = firstDesign(library, 1);
const ALL = ['as-designed', 'plain', 'for-wax'];
const TWO = ['plain', 'for-wax'];
const same = (found, expected) => Buffer.compare(Buffer.from(found.buffer, found.byteOffset, found.byteLength), Buffer.from(expected.buffer, expected.byteOffset, expected.byteLength)) === 0;

// ── Which there are ─────────────────────────────────────────────────────────

test('a ring has three files: as designed, plain, and for wax', () => {
  assert.deepEqual(FILE_KINDS, ALL);
  for (const [place, value] of SHAPED) {
    for (const design of [classic, single]) assert.deepEqual(fileKinds(apply(design, ['setWidth', { width: 5 }], set(place, value)), library), ALL, value.type);
  }
});

test('where neither ring has a detail with a shape there are two: plain, and for wax', () => {
  // "Where neither ring has a shaped detail, As designed would equal Plain." A fine surface is in no file.
  for (const design of [classic, single]) {
    assert.deepEqual(fileKinds(design, library), TWO);
    for (const surface of FINE) assert.deepEqual(fileKinds(apply(design, set('surface', surface)), library), TWO, surface.type);
  }
  // A detail on one of the two is enough, whichever it is.
  for (const [place, value] of SHAPED) {
    const wide = apply(classic, ['setWidth', { width: 5 }]);
    assert.deepEqual(fileKinds(apply(wide, own(place, value)), library), ALL, `${value.type} on ring B alone`);
    const other = place === 'surface' ? FINE[0] : NONE;
    assert.deepEqual(fileKinds(apply(wide, set(place, value), own(place, other)), library), ALL, `${value.type} on ring A alone`);
  }
});

test('a detail that does not fit its band is in no file', () => {
  // Section 28: beads along the edges from 3.0 mm wide, hammering and sparkle from 1.5 mm thick.
  const narrow = apply(classic, ['setWidth', { width: 2.5 }], set('edges', beads()));
  assert.deepEqual(fileKinds(narrow, library), TWO);
  assert.deepEqual(fileKinds(apply(narrow, own('width', 4)), library), ALL, 'ring B has room for them');
  const thin = apply(classic, ['setThickness', { thickness: 1.4 }], set('surface', hammered()));
  assert.deepEqual(fileKinds(thin, library), TWO);
  assert.deepEqual(fileKinds(apply(thin, ['setThickness', { thickness: 1.5 }]), library), ALL);
  // A raised edge of at least 0.30 mm deep leaves 0.8 mm under it on a court of 4.0 mm wide from 1.7 mm thick, and a lowered one fits there from 1.5.
  const low = apply(classic, ['setThickness', { thickness: 1.6 }], set('edges', raised()));
  assert.deepEqual(fileKinds(low, library), TWO);
  assert.deepEqual(fileKinds(apply(low, set('edges', step())), library), ALL);
  assert.deepEqual(fileKinds(apply(low, ['setThickness', { thickness: 1.7 }]), library), ALL);
});

test('a file of another kind is a mistake of the caller', () => {
  for (const kind of [undefined, null, '', 'wax', 'As designed']) {
    assert.throws(() => fileRing(classic, 0, kind, library), RangeError, `${kind}`);
    assert.throws(() => fileNames(classic, kind), RangeError, `${kind}`);
  }
});

// ── What it is called (sections 3.6 and 30) ─────────────────────────────────

test('the kind of file stands at the end of its name', () => {
  assert.deepEqual(ALL.map((kind) => fileNames(classic, kind)[0]), ['ring-a-size-17.5-as-designed.stl', 'ring-a-size-17.5-plain.stl', 'ring-a-size-17.5-for-wax.stl']);
  assert.deepEqual(fileNames(classic, 'for-wax'), ['ring-a-size-17.5-for-wax.stl', 'ring-b-size-20.0-for-wax.stl']);
  assert.deepEqual(fileNames(single, 'plain'), ['ring-a-size-17.5-plain.stl']);
  assert.deepEqual(fileNames(apply(classic, size(0, 17.25), size(1, 18.14)), 'plain'), ['ring-a-size-17.25-plain.stl', 'ring-b-size-18.14-plain.stl']);
});

test('a name takes the place of ring-a: lower case, letters and digits of any alphabet, one hyphen between', () => {
  const stem = (text) => fileNames(apply(single, name(0, text)), 'as-designed')[0].replace('-size-17.5-as-designed.stl', '');
  assert.equal(fileNames(apply(classic, name(0, 'Sam')), 'plain')[0], 'sam-size-17.5-plain.stl');
  assert.equal(fileNames(apply(classic, name(0, 'Sam')), 'plain')[1], 'ring-b-size-20.0-plain.stl');
  assert.equal(stem('Anne-Marie  de Wit'), 'anne-marie-de-wit');
  assert.equal(stem('  (Zoë & Jan!) '), 'zoë-jan');
  assert.equal(stem('Ωμέγα 2'), 'ωμέγα-2');
  assert.equal(stem('../../etc'), 'etc');
  // The vowel signs of Devanagari are marks on their letters, so they belong to the letters.
  assert.equal(stem('प्रिया'), 'प्रिया');
  // An é of one sign and an é of two are the same name.
  assert.equal(stem('Rene\u0301'), 'ren\u00e9');
  assert.equal(stem('♥ ♥'), 'ring-a', 'nothing is left, so the name is not used');
});

test('two rings that would get the same name are told apart with -a and -b', () => {
  assert.deepEqual(fileNames(apply(classic, name(0, 'Sam'), name(1, 'sam!')), 'for-wax'), ['sam-a-size-17.5-for-wax.stl', 'sam-b-size-20.0-for-wax.stl']);
  assert.deepEqual(fileNames(apply(classic, name(0, 'Ring B')), 'plain'), ['ring-b-a-size-17.5-plain.stl', 'ring-b-b-size-20.0-plain.stl']);
});

// ── What each holds ─────────────────────────────────────────────────────────

/** Designs with every detail on them somewhere, as they fit: the starting design of M1, and what is set on it. */
const DETAILED = [
  ['classic', set('edges', beads()), set('middle', groove()), set('surface', hammered())],
  ['classic', ['setWidth', { width: 6 }], set('edges', step()), set('middle', beads()), set('surface', sparkle())],
  ['slim', set('edges', bevel(0.5)), set('surface', sparkle('all'))],
  ['flat', set('edges', step(1.1)), set('middle', grooves()), set('surface', FINE[1])],
  ['flat', set('edges', raised(1.1)), set('middle', groove(0.8, 0.33)), set('surface', FINE[0])],
  ['soft', own('middle', groove(0.8, 0.33)), own('surface', hammered(1.6, 'all'))],
  ['bold', set('middle', grooves(1.2)), set('surface', sparkle())],
  ['ridge', ['setWidth', { width: 6.5 }], set('edges', bevel(1.1)), own('surface', hammered(1))],
];
const detailed = ([start, ...steps]) => apply(STARTING_M1[start], ...steps);

test('the plain file is that of M1 to the last byte, whatever the rings have on them', () => {
  const { hashes } = JSON.parse(readFileSync(new URL('./golden/stl-hashes.json', import.meta.url), 'utf8'));
  const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
  for (const [id, plain] of Object.entries(STARTING_M1)) {
    for (const [place, value] of [[null], ...SHAPED, ...FINE.map((surface) => ['surface', surface])]) {
      const design = place ? apply(plain, set(place, value)) : plain;
      for (const index of [0, 1]) {
        assert.equal(sha256(ringStl(fileRing(design, index, 'plain', library), library)), hashes[`${id}-${'ab'[index]}`], `${id}, ring ${'AB'[index]}, with ${value?.type ?? 'nothing'}`);
      }
    }
  }
});

test('and it stays that of the plain band where the details stand on another band than a starting one', () => {
  for (const steps of DETAILED) {
    const design = detailed(steps);
    for (const index of [0, 1]) {
      const { profile, width, thickness } = ringDesign(design, index);
      const bare = { profile, width, thickness, diameter: design.rings[index].size.diameter };
      assert.ok(same(ringStl(fileRing(design, index, 'plain', library), library), ringStl(bare, library)), `${steps[0]}, ring ${index}`);
      assert.deepEqual(fileRing(design, index, 'plain', library), ringOf(design, index));
    }
  }
});

/** Every triangle as one number, made of the bits of the places of its corners, and these in order: whatever the order of the triangles or the numbers of the points. */
function trianglesOf({ positions, indices }) {
  const bits = new Int32Array(positions.buffer, positions.byteOffset, positions.length);
  return Float64Array.from({ length: indices.length / 3 }, (_, t) => {
    let [one, other] = [0, 0];
    for (let k = 3 * t; k < 3 * t + 3; k += 1) {
      for (let p = 3 * indices[k]; p < 3 * indices[k] + 3; p += 1) {
        one = Math.imul(one ^ bits[p], 0x01000193);
        other = Math.imul(other + bits[p], 0x5BD1E995) ^ (other >>> 13);
      }
    }
    return (one >>> 0) * 2 ** 20 + (other >>> 12);
  }).sort();
}

test('the file as designed is the picture at rest, point for point and triangle for triangle', () => {
  for (const steps of DETAILED) {
    const design = detailed(steps);
    for (const index of [0, 1]) {
      const what = `${steps[0]}, ring ${index}`;
      const file = buildBand(fileRing(design, index, 'as-designed', library), 'rest', library);
      // What the stage asks the worker for.
      const picture = buildPicture(pictureRing(ringDesign(design, index), design.rings[index].size.diameter, library), 'rest', library);
      const points = file.positions.length / 3; // with those that the borders of a pattern add
      assert.ok(points >= file.around * file.along, what);
      assert.ok(same(picture.positions.subarray(0, 3 * points), file.positions), `${what}: other points`);
      // The picture draws what is polished first, has a point on a border once more for every other side of it, and the first row at the end.
      assert.equal(picture.indices.length, file.indices.length, what);
      assert.ok(same(trianglesOf(picture), trianglesOf(file)), `${what}: other triangles`);
    }
  }
});

test('where a ring has no detail with a shape, its file as designed is the plain one', () => {
  // On a pair where only ring B has one, "As designed" is there for both.
  const design = apply(classic, ['setWidth', { width: 5 }], set('surface', FINE[0]), own('edges', bevel()));
  assert.deepEqual(fileKinds(design, library), ALL);
  const [a, b] = [0, 1].map((index) => ALL.map((kind) => ringStl(fileRing(design, index, kind, library), library)));
  assert.ok(same(a[0], a[1]), 'ring A');
  assert.ok(!same(b[0], b[1]), 'ring B');
});

test('the file for wax has every edge and every middle, and is that of the same ring polished', () => {
  const wide = apply(classic, ['setWidth', { width: 6 }]);
  const wax = (design) => ringStl(fileRing(design, 0, 'for-wax', library), library);
  const files = new Set();
  const others = [sparkle(), sparkle('all'), ...FINE];
  for (const edges of [NONE, bevel(), step(), raised(), beads()]) {
    for (const middle of [NONE, groove(), grooves(), beads()]) {
      const bare = apply(wide, set('edges', edges), set('middle', middle));
      const smooth = wax(bare);
      // The dents are hammered into the finished ring (D153), sparkle "is cut into" it, and a fine surface is a finish, not a shape.
      // The files of the last two take turns; that nothing is left of a pattern holds for all.
      const other = others[files.size % others.length];
      files.add(createHash('sha256').update(smooth).digest('hex'));
      for (const surface of [hammered(), other]) assert.ok(same(wax(apply(bare, set('surface', surface))), smooth), `${edges.type}, ${middle.type}, ${surface.type}`);
      for (const surface of [hammered(1), hammered(1.6, 'all'), sparkle(), sparkle('all')]) {
        assert.deepEqual(...[apply(bare, set('surface', surface)), bare].map((design) => fileRing(design, 0, 'for-wax', library)));
      }
    }
  }
  assert.equal(files.size, 20, 'every edge and every middle gives a file of its own');
});
