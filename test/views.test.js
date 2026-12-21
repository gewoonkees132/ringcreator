// Where the rings stand and where the camera is (design document, section 17, "Camera and
// views"). render/views.js works these out from the outline; the tests here check them
// the long way round: on the points of the mesh, placed as the stage places them, and by
// projecting the corners of the box as a camera does.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, loadScene } from './helpers/library.js';
import { firstDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { ringOf } from '../core/profile.js';
import { buildBand } from '../core/band.js';
import { fitCamera, pairLayout, reachOf } from '../render/views.js';

const library = loadLibrary();
const scene = loadScene();
const RAD = Math.PI / 180;

const near = (actual, expected, tolerance, message) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected} within ${tolerance}`,
);

const pairOf = (id) => {
  const { design } = applyOperation(firstDesign(library), 'startFrom', { design: id }, library);
  return [ringOf(design, 0), ringOf(design, 1)];
};

/**
 * The box round the mesh of a ring as the stage shows it: the core's mesh has its axis
 * along z and rests on z = 0, so it is moved half its width back, turned about the
 * vertical axis and put at its place.
 */
function boxOfPlaced(ring, placed) {
  const { positions } = buildBand(ring, 'rest', library);
  const cos = Math.cos(placed.turn);
  const sin = Math.sin(placed.turn);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let p = 0; p < positions.length; p += 3) {
    const x = positions[p];
    const y = positions[p + 1];
    const z = positions[p + 2] - ring.width / 2;
    // A turn about y, as three.js does it: x' = x cos + z sin, z' = −x sin + z cos.
    const point = [x * cos + z * sin + placed.position[0], y + placed.position[1], -x * sin + z * cos + placed.position[2]];
    for (let k = 0; k < 3; k++) {
      if (point[k] < min[k]) min[k] = point[k];
      if (point[k] > max[k]) max[k] = point[k];
    }
  }
  return { min, max };
}

test('the reach of a turned ring is that of its mesh', () => {
  for (const id of ['classic', 'bold', 'ridge']) {
    const [ring] = pairOf(id);
    for (const degrees of [0, 34, -34, 90]) {
      const reach = reachOf(ring, degrees * RAD, library);
      const box = boxOfPlaced(ring, { turn: degrees * RAD, position: [0, 0, 0] });
      // The mesh has 360 flat steps; its sideways reach falls short of the round ring's by
      // at most r (1 − cos 0.5°) = 0.0005 mm on these rings.
      near(box.max[0], reach.side, 0.001, `${id} at ${degrees}°, sideways:`);
      near(box.max[2], reach.front, 0.001, `${id} at ${degrees}°, to the front:`);
      near(reach.outer, ring.diameter / 2 + ring.thickness, 1e-12, `${id}: the outside radius`);
    }
  }
});

test('the pair: each ring turned 34° towards the other, the gap between them, both on the floor', () => {
  for (const [id, layout, gap] of [['classic', 'laptop', 2.4], ['classic', 'phone', 1.6], ['soft', 'laptop', 2.4], ['bold', 'phone', 1.6]]) {
    const rings = pairOf(id);
    const placed = pairLayout(rings, layout, scene, library).rings;
    assert.equal(placed.length, 2);
    // Ring A at the left turned 34° about the vertical axis, ring B turned −34°.
    near(placed[0].turn, 34 * RAD, 1e-12);
    near(placed[1].turn, -34 * RAD, 1e-12);
    assert.ok(placed[0].position[0] < placed[1].position[0], 'ring A stands at the left');
    const a = boxOfPlaced(rings[0], placed[0]);
    const b = boxOfPlaced(rings[1], placed[1]);
    near(b.min[0] - a.max[0], gap, 0.002, `${id} on a ${layout}, between the rings:`);
    // The rings stand on y = 0. The mesh has a point straight under the axis.
    near(a.min[1], 0, 1e-5, `${id}: ring A on the floor`);
    near(b.min[1], 0, 1e-5, `${id}: ring B on the floor`);
    // Both stand on one line across the picture.
    assert.equal(placed[0].position[2], 0);
    assert.equal(placed[1].position[2], 0);
  }
});

test('one ring stands alone in the middle, turned as ring A', () => {
  const [ring] = pairOf('classic');
  const { rings: placed } = pairLayout([ring], 'laptop', scene, library);
  assert.equal(placed.length, 1);
  near(placed[0].turn, 34 * RAD, 1e-12);
  assert.deepEqual(placed[0].position, [0, ring.diameter / 2 + ring.thickness, 0]);
});

test('the shadows: two patches under each ring, sized by its outside radius and its width', () => {
  const rings = pairOf('soft'); // 3 and 5 mm wide
  const { rings: placed } = pairLayout(rings, 'laptop', scene, library);
  rings.forEach((ring, index) => {
    const outer = ring.diameter / 2 + ring.thickness;
    // "The wide one measures 2.3 × the outside radius along the ring's diameter and 3.2 × the
    // width along its axis … The one at the contact point measures 0.9 × the outside radius by 1.5 × the width"
    assert.deepEqual(placed[index].patches, [
      { kind: 'wide', along: 2.3 * outer, across: 3.2 * ring.width, opacity: 0.2 },
      { kind: 'contact', along: 0.9 * outer, across: 1.5 * ring.width, opacity: 0.42 },
    ]);
  });
});

test('the box holds the rings and their shadows', () => {
  const rings = pairOf('classic');
  const { rings: placed, box } = pairLayout(rings, 'laptop', scene, library);
  const a = boxOfPlaced(rings[0], placed[0]);
  const b = boxOfPlaced(rings[1], placed[1]);
  for (const ringBox of [a, b]) {
    for (let k = 0; k < 3; k++) {
      assert.ok(box.min[k] <= ringBox.min[k] + 1e-3 && box.max[k] >= ringBox.max[k] - 1e-3, `axis ${k}`);
    }
  }
  assert.equal(box.min[1], 0, 'the floor');
  near(box.max[1], 2 * (rings[1].diameter / 2 + rings[1].thickness), 1e-12, 'the top of the larger ring');
  // The wide patch of ring B reaches further to the right than the ring itself: half of
  // 2.3 × the outside radius along the diameter and half of 3.2 × the width along the axis,
  // turned 34° with the ring. The box of a turned ellipse reaches √((a cos)² + (b sin)²).
  const outer = rings[1].diameter / 2 + rings[1].thickness;
  const reach = Math.sqrt((1.15 * outer * Math.cos(34 * RAD)) ** 2 + (1.6 * rings[1].width * Math.sin(34 * RAD)) ** 2);
  near(box.max[0], placed[1].position[0] + reach, 1e-9, 'the right edge is the wide shadow of ring B');
  assert.ok(box.max[0] > b.max[0]);
});

/** Projects a point as a camera does: its place in the picture, from −1 to 1 both ways. */
function project(point, camera, aspect) {
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const unit = (p) => { const l = Math.sqrt(dot(p, p)); return [p[0] / l, p[1] / l, p[2] / l]; };
  const forward = unit(sub(camera.target, camera.position));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const seen = sub(point, camera.position);
  const depth = dot(seen, forward);
  const tan = Math.tan((camera.fieldOfView / 2) * RAD);
  return [dot(seen, right) / (depth * tan * aspect), dot(seen, up) / (depth * tan), depth];
}

const cornersOf = ({ min, max }, margin = 1) => {
  const centre = [0, 1, 2].map((k) => (min[k] + max[k]) / 2);
  const corners = [];
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) {
    corners.push([x, y, z].map((value, k) => centre[k] + (value - centre[k]) * margin));
  }
  return corners;
};

test('the camera: 13° above the horizon, straight in front, aimed at the middle of the box', () => {
  const { box } = pairLayout(pairOf('classic'), 'laptop', scene, library);
  const camera = fitCamera(box, { fieldOfView: 20, elevation: 13, margin: 1.2, aspect: 1.5 });
  assert.deepEqual(camera.target, [0, 1, 2].map((k) => (box.min[k] + box.max[k]) / 2));
  const away = camera.position.map((value, k) => value - camera.target[k]);
  near(away[0], 0, 1e-9, 'straight in front');
  assert.ok(away[2] > 0, 'on the side of the viewer');
  near(Math.atan2(away[1], away[2]) / RAD, 13, 1e-9, 'above the horizon');
  near(Math.sqrt(away[0] ** 2 + away[1] ** 2 + away[2] ** 2), camera.distance, 1e-9);
  assert.equal(camera.fieldOfView, 20);
});

test('the camera: the box times the margin just fits the picture, in both directions', () => {
  const { box } = pairLayout(pairOf('classic'), 'laptop', scene, library);
  // A wide picture is filled from top to bottom, a tall one from side to side.
  for (const [aspect, touches] of [[2.5, 1], [0.45, 0], [1, null]]) {
    for (const margin of [1.2, 1.1]) {
      const camera = fitCamera(box, { fieldOfView: 20, elevation: 13, margin, aspect });
      const seen = cornersOf(box, margin).map((corner) => project(corner, camera, aspect));
      const reach = [0, 1].map((k) => Math.max(...seen.map((p) => Math.abs(p[k]))));
      assert.ok(reach[0] <= 1 + 1e-9 && reach[1] <= 1 + 1e-9, `aspect ${aspect}: nothing falls outside (${reach})`);
      near(Math.max(...reach), 1, 1e-9, `aspect ${aspect}: the box touches the edge`);
      if (touches !== null) near(reach[touches], 1, 1e-9, `aspect ${aspect}: the direction that fills`);
      // Everything lies between the near and the far plane, also once the pair is turned round.
      const radius = Math.sqrt([0, 1, 2].reduce((sum, k) => sum + ((box.max[k] - box.min[k]) / 2) ** 2, 0));
      assert.ok(camera.near > 0 && camera.near <= camera.distance - radius && camera.far >= camera.distance + radius);
    }
  }
});

test('the camera: turned round and raised, it still looks at the middle', () => {
  const { box } = pairLayout(pairOf('classic'), 'laptop', scene, library);
  const camera = fitCamera(box, { fieldOfView: 20, elevation: 14, round: 74, margin: 1, aspect: 1 });
  const away = camera.position.map((value, k) => value - camera.target[k]);
  near(Math.asin(away[1] / camera.distance) / RAD, 14, 1e-9, 'up');
  near(Math.atan2(away[0], away[2]) / RAD, 74, 1e-9, 'round to the side');
  const reach = cornersOf(box).map((corner) => project(corner, camera, 1));
  near(Math.max(...reach.flatMap((p) => [Math.abs(p[0]), Math.abs(p[1])])), 1, 1e-9);
});
