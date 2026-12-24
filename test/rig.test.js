// How a ring stands in a picture (design document, section 34, "Views"). three.js places its
// objects without a graphics card, so the places are tested here; the look is judged by eye.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HALF, loadLibrary, loadScene, withoutBorders } from './helpers/library.js';
import { beads, grooves, ringWith, step } from './helpers/lines.js';
import { hammered, sparkle } from './helpers/pattern.js';
import { buildPicture } from '../core/band.js';
import { createCutFaces } from '../render/cutface.js';
import { createRig } from '../render/rig.js';
import { Group, Raycaster, Vector3 } from '../vendor/three-r188/three.module.js';

const library = loadLibrary();
const scene = loadScene();

/** Shadows and cut faces that draw nothing. */
const nothing = { make: () => new Group(), fit() {}, fill() {} };

/** A rig with one ring in it. Gives back where a point of the core's mesh stands, once the ring stands as `figure` says. */
function ringIn({ width }) {
  const rig = createRig({ name: 'test', materials: { of: () => null }, shadows: nothing, cutFaces: nothing, keep: scene.views.cut.keep });
  const [slot] = rig.slots;
  const mesh = { positions: new Float32Array(9), normals: new Float32Array(9), indices: new Uint32Array(3), places: null };
  rig.put(slot, mesh, { width, surface: { type: 'polished' } }, 'rest');
  return (figure, point) => {
    rig.place([{ ring: 0, twin: false, cut: false, patches: null, ...figure }], [0, 0, 0], 0);
    rig.group.updateMatrixWorld(true);
    return slot.mesh.localToWorld(new Vector3(...point)).toArray().map((value) => Math.round(value * 1e9) / 1e9 + 0);
  };
}

// The core's mesh rests on z = 0 with the left side of the band's outline; its axis lies along z.
test('a ring lies down on the right side of its band, with the left side on top and its outside towards the viewer', () => {
  const [width, outer] = [5, 10];
  const at = ringIn({ width });
  const lying = { position: [0, width / 2, 0], turn: 0, lying: true };
  assert.deepEqual(at(lying, [0, outer, 0]), [0, width, outer], 'the left edge, where the outside is nearest');
  assert.deepEqual(at(lying, [0, outer, width]), [0, 0, outer], 'the right edge lies on the floor');
  assert.deepEqual(at(lying, [outer, 0, 0]), [outer, width, 0], 'the right of the ring stays at the right');
});

test('a standing ring turns about the vertical through its middle: its right side goes away from the viewer', () => {
  const [width, outer] = [5, 10];
  const at = ringIn({ width });
  // A quarter turn: what was at the right stands at the back, and what was at the back stands at the left.
  assert.deepEqual(at({ position: [3, outer, 0], turn: Math.PI / 2 }, [outer, 0, 0]), [3 - width / 2, outer, -outer]);
});

test('the same rig stands a ring up again after it lay', () => {
  const [width, outer] = [5, 10];
  const at = ringIn({ width });
  const standing = { position: [0, outer, 0], turn: 0 };
  const top = [0, 2 * outer, -width / 2];
  assert.deepEqual(at(standing, [0, outer, 0]), top);
  at({ position: [0, width / 2, 0], turn: 0, lying: true }, [0, outer, 0]);
  assert.deepEqual(at(standing, [0, outer, 0]), top);
});

// ── The meshes of the worker on show ────────────────────────────────────────

const drawing = () => createRig({ name: 'test', materials: { of: () => null }, shadows: nothing, cutFaces: nothing, keep: scene.views.cut.keep });

test('the sphere round a ring holds every point of it and not much more, whole and cut open, also after the ring has changed', () => {
  // The renderer sorts by it and a tap starts from it. It follows from the measures of the ring, so nobody has to go through all the points of
  // every new mesh for it.
  const rig = drawing();
  const [slot] = rig.slots;
  for (const [width, thickness, details] of [[5, 1.8, {}], [7, 2.2, {}], [4, 1.7, { edges: beads() }]]) {
    const ring = ringWith(library, 'court', width, thickness, details);
    for (const arc of [undefined, HALF]) {
      const mesh = buildPicture(ring, 'drag', library, arc);
      rig.put(slot, mesh, ring, 'drag');
      const { center, radius } = (arc ? slot.cut : slot.whole).boundingSphere;
      let most = 0;
      for (let p = 0; p < mesh.positions.length; p += 3) most = Math.max(most, Math.hypot(mesh.positions[p] - center.x, mesh.positions[p + 1] - center.y, mesh.positions[p + 2] - center.z));
      assert.ok(most <= radius + 1e-6 && most > 0.94 * radius, `${width} × ${thickness}: ${most} of ${radius}`);
    }
  }
});

test('a ring keeps its triangles while it is dragged, and one with beads gets those of its new mesh', () => {
  const rig = drawing();
  const [slot] = rig.slots;
  const put = (details, width) => {
    const ring = ringWith(library, 'court', width, 1.8, details);
    const mesh = buildPicture(ring, 'drag', library);
    rig.put(slot, mesh, ring, 'drag');
    return [mesh, slot.whole];
  };
  const [first, second] = [put({}, 5), put({}, 5.1)].map(([, geometry]) => geometry.id); // not the geometries: Node would write them out whole
  assert.equal(first, second);
  // A tenth wider the band has as many points, but some cells at the feet of the beads are cut another way.
  const [[narrow], [wide, shown]] = [put({ edges: beads() }, 5), put({ edges: beads() }, 5.1)];
  assert.equal(narrow.positions.length, wide.positions.length);
  assert.notEqual(Buffer.compare(Buffer.from(narrow.indices.buffer), Buffer.from(wide.indices.buffer)), 0);
  assert.equal(Buffer.compare(Buffer.from(shown.index.array.buffer), Buffer.from(wide.indices.buffer)), 0);
  assert.equal(Buffer.compare(Buffer.from(shown.getAttribute('position').array.buffer), Buffer.from(wide.positions.buffer)), 0);
});

test('hammered and sparkle get the triangles of their new mesh too, and no ring takes over theirs', () => {
  const rig = drawing();
  const [slot] = rig.slots;
  const put = (details, thickness = 1.8) => {
    const ring = ringWith(library, 'flat', 5, thickness, details);
    const [mesh, open] = [undefined, HALF].map((arc) => buildPicture(ring, 'drag', library, arc));
    for (const [one, part] of [[mesh, 'whole'], [open, 'cut']]) {
      rig.put(slot, one, ring, 'drag');
      const shown = slot[part];
      // Whatever was there before, the ring on show is this one, whole and cut open.
      for (const [mine, theirs] of [[shown.index.array, one.indices], [shown.getAttribute('position').array, one.positions], [shown.getAttribute('normal').array, one.normals]]) {
        assert.equal(Buffer.compare(Buffer.from(mine.buffer), Buffer.from(theirs.buffer)), 0, `${JSON.stringify(details)}, ${part}`);
      }
    }
    return Buffer.from(mesh.indices.buffer);
  };
  // Dents that are 0.05 mm larger lie on a grid of the same size, but some of its cells are cut another way (section 33).
  const [small, large] = [1.2, 1.25].map((size) => put({ surface: hammered(size) }));
  assert.equal(small.length, large.length);
  assert.notEqual(Buffer.compare(small, large), 0);
  put({ surface: sparkle() });
  put({ surface: sparkle() }, 2.2); // more columns
  put({});
  put({ edges: beads(), surface: sparkle() });
  put({ edges: beads(0.45), surface: sparkle() });
  put({ surface: sparkle() });
});

test('a ring with beads and one without never take over each other\'s triangles, also when they have as many points', () => {
  // At rest a narrow band with 84 large beads has 84 × 10 columns of 114 points, and a wide one with four lines 360 of 266: 95,760 both.
  // The feet of the beads add some points, and with those it takes chance to find such a pair. So here they add none.
  const numbers = withoutBorders(library);
  const rig = drawing();
  const [slot] = rig.slots;
  const [narrow, wide] = [ringWith(library, 'flat', 3, 1, { edges: beads(0.6), diameter: 14 }), ringWith(library, 'flat', 10, 2, { edges: step(1.1), middle: grooves(0.8) })];
  assert.deepEqual([narrow, wide, narrow].map((ring) => {
    const mesh = buildPicture(ring, 'rest', numbers);
    rig.put(slot, mesh, ring, 'rest');
    return [mesh.around, mesh.along, Buffer.compare(Buffer.from(slot.whole.index.array.buffer), Buffer.from(mesh.indices.buffer))];
  }), [[840, 114, 0], [360, 266, 0], [840, 114, 0]]);
});

test('with the band cut open no whole ring is in view, once the cut one is there; in every other picture the ones it shows are', () => {
  // With sparkle the whole rings are at rest up to 0.6 s after the one cut open. The stage asks this, and then leaves the finished picture alone.
  const rig = drawing();
  const rings = [5, 4].map((width) => ringWith(library, 'court', width, 1.8));
  rig.slots.forEach((slot, index) => rig.put(slot, buildPicture(rings[index], 'drag', library), rings[index], 'drag'));
  const inView = () => rig.slots.map((slot) => rig.showsWhole(slot));
  const show = (...figures) => {
    rig.place(figures.map((figure) => ({ position: [0, 10, 0], turn: 0, twin: false, cut: false, patches: null, ...figure })), [0, 0, 0], 0);
    return inView();
  };
  assert.deepEqual(inView(), [false, false], 'before the first picture');
  assert.deepEqual(show({ ring: 0 }, { ring: 1 }), [true, true]);
  assert.deepEqual(show({ ring: 1, twin: true }), [false, true], 'its second showing in Real size is a whole ring too');
  assert.deepEqual(show({ ring: 0, cut: true }), [true, false], 'until the cut mesh is in, the whole ring stands there');
  rig.put(rig.slots[0], buildPicture(rings[0], 'drag', library, HALF), rings[0], 'drag');
  assert.deepEqual(inView(), [false, false]);
  assert.deepEqual(show({ ring: 0, cut: true }, { ring: 0, twin: true }), [true, false]);
  assert.deepEqual(show({ ring: 0 }, { ring: 1 }), [true, true], 'back in the pair');
  show({ ring: 0, cut: true });
  rig.dropCut(rig.slots[0]);
  assert.deepEqual(inView(), [true, false], 'the cut mesh is no longer its ring\'s, and the whole ring stands in for it');
});

test('cut open, both faces are drawn after their own end of the ring: one goes through a bead, the other through a gap', () => {
  // 133 beads of 0.5 go round this band, so opposite the bead at the top there is a gap: 0.23 mm lower in the middle (test/beads.test.js).
  const ring = ringWith(library, 'flat', 5, 1.8, { middle: beads() });
  const mesh = buildPicture(ring, 'rest', library, HALF);
  const cutFaces = createCutFaces(scene.cut);
  const group = cutFaces.make();
  cutFaces.fill(group, mesh, [HALF.from, HALF.to]);
  const [face, edge] = group.children.map(({ geometry }) => geometry);
  const highest = [0, 0];
  for (let end = 0; end < 2; end += 1) {
    const shape = Array.from({ length: mesh.along }, (_, v) => {
      const k = end * mesh.along + v;
      const [x, y, z] = [0, 1, 2].map((axis) => face.getAttribute('position').array[3 * k + axis]);
      const point = [z - 2.5, Math.hypot(x, y) - 8.75];
      // The hatching goes by the place of a point on the outline, which is where the point is.
      const place = face.getAttribute('place').array.subarray(2 * k, 2 * k + 2);
      assert.ok(Math.hypot(place[0] - point[0], place[1] - point[1]) < 2e-6, `end ${end}, point ${v}: ${place}, not ${point}`);
      return point;
    });
    highest[end] = shape.reduce((best, [x, y]) => (Math.abs(x) < 1e-6 && y > 1 ? y : best), 0);
    // The line round the face is laid on its inside: a hair that way from every point there is metal.
    const isInside = ([x, y]) => shape.reduce((odd, [ax, ay], v) => {
      const [bx, by] = shape[(v + 1) % shape.length];
      return (ay > y) !== (by > y) && x < ax + ((y - ay) * (bx - ax)) / (by - ay) ? !odd : odd;
    }, false);
    const turn = 2 * Math.PI * [HALF.from, HALF.to][end];
    shape.forEach(([x, y], v) => {
      const inward = edge.getAttribute('inward').array.subarray(3 * (2 * (end * mesh.along + v) + 1)).subarray(0, 3);
      const [across, out] = [inward[2], inward[0] * Math.cos(turn) + inward[1] * Math.sin(turn)];
      assert.ok(Math.abs(Math.hypot(across, out) - 1) < 1e-6, `end ${end}, point ${v}`);
      assert.ok(isInside([x + 1e-3 * across, y + 1e-3 * out]), `end ${end}: the line at ${x}, ${y} lies outside the metal`);
      // And it is square to the line there: it leans to one side of the edge before the point and to the other side of the edge after it.
      const leans = ([ax, ay], [bx, by]) => (across * (bx - ax) + out * (by - ay)) / Math.hypot(bx - ax, by - ay);
      assert.ok(leans(shape.at(v - 1), [x, y]) * leans([x, y], shape[(v + 1) % shape.length]) < 1e-6, `end ${end}: the line at ${x}, ${y} is laid askew`);
    });
  }
  assert.ok(Math.abs(highest[0] - 1.57) < 1e-3 && Math.abs(highest[1] - 1.8) < 1e-5, `${highest}`); // the bottom, and the top
});

test('the hatching falls from the upper left to the lower right, one line every 0.24 mm, as in the approved pictures', () => {
  // A line lies where the distance across the lines is a whole number of steps. The outline's x runs from left to right on the screen.
  const { across: { value: [x, y] }, every } = createCutFaces(scene.cut).make().children[0].material.uniforms;
  assert.ok(Math.abs(x * 1 + y * -1) < 1e-12, 'one to the right and one down is on the same line');
  assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-12 && every.value === 0.24);
});

// ── A tap ───────────────────────────────────────────────────────────────────

test('a tap finds the ring under it among few triangles, also through the hole of the ring in front', () => {
  // "The stage brings the chosen ring to the front and keeps the other behind it. Tapping the other ring switches too" (section 3.5), within
  // 50 ms (section 12). Going through every triangle of two rings with beads took 210 ms with the page held four times slower.
  const rig = drawing();
  // The one behind sparkles: that has as many triangles as beads, and a tap needs none of its facets.
  const rings = [{ edges: beads(), middle: beads() }, { edges: beads(), surface: sparkle('all') }].map((details) => ringWith(library, 'court', 7, 1.8, details));
  rig.slots.forEach((slot, index) => rig.put(slot, buildPicture(rings[index], 'drag', library), rings[index], 'drag'));
  const show = (...figures) => {
    rig.place(figures.map((figure) => ({ twin: false, cut: false, patches: null, turn: 0, ...figure })), [0, 0, 0], 0);
    rig.group.updateMatrixWorld(true);
    return rig.targets(library);
  };
  const at = (targets, x, y = 10) => new Raycaster(new Vector3(x, y, 100), new Vector3(0, 0, -1)).intersectObjects(targets, false)[0]?.object.userData.ring;

  // Seen along the finger both have metal from 8.75 to 10.55 mm from their middle. Ring B stands behind ring A and 9 mm to its right.
  const pair = show({ ring: 0, position: [0, 10, 0] }, { ring: 1, position: [9, 10, -20] });
  assert.deepEqual([-10.65, -10.5, -9, -1.65, -1.5, 0.2, 5, 9.5, 11, 17.8, 19.5, 19.65].map((x) => at(pair, x)), [undefined, 0, 0, undefined, 1, 1, undefined, 0, undefined, 1, 1, undefined]);
  assert.ok(pair.reduce((sum, { geometry }) => sum + geometry.index.count / 3, 0) < 15_000);

  // All the way round its edge is within a twentieth of a millimetre of where it is on show.
  for (let k = 0; k < 96; k += 1) {
    const [cos, sin] = [Math.cos((Math.PI * k) / 48), Math.sin((Math.PI * k) / 48)];
    assert.deepEqual([10.5, 10.6].map((radius) => at([pair[0]], radius * cos, 10 + radius * sin)), [0, undefined], `${3.75 * k}°`);
  }

  // One ring that is drawn twice is the same ring in both places.
  const twice = show({ ring: 0, position: [0, 10, 0] }, { ring: 0, twin: true, position: [30, 10, 0] });
  assert.deepEqual([-9.5, 20.5, 39.5].map((x) => at(twice, x)), [0, 0, 0]);
});
