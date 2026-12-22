// How a ring stands in a picture (design document, section 34, "Views"). three.js places its
// objects without a graphics card, so the places are tested here; the look is judged by eye.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRig } from '../render/rig.js';
import { Group, Vector3 } from '../vendor/three-r188/three.module.js';

/** Shadows and cut faces that draw nothing. */
const nothing = { make: () => new Group(), fit() {}, fill() {} };

/** A rig with one ring in it. Gives back where a point of the core's mesh stands, once the ring stands as `figure` says. */
function ringIn({ width }) {
  const rig = createRig({ name: 'test', materials: { of: () => null }, shadows: nothing, cutFaces: nothing, keep: [0.25, 0.75] });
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
