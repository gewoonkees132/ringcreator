// Where the rings stand and where the camera is (design document, section 17, "Camera and
// views"). render/views.js works these out from the outline; the tests here check them
// the long way round: on the points of the mesh, placed as the stage places them, and by
// projecting the corners of the box as a camera does.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTING, STARTING_M1 } from './helpers/designs.js';
import { HALF, loadLibrary, loadScene } from './helpers/library.js';
import { pictureRing } from '../core/details.js';
import { ringDesign } from '../core/design.js';
import { ringOf } from '../core/profile.js';
import { buildBand } from '../core/band.js';
import {
  cameraOf, composeView, ease, fitCamera, isOwnPose, limitPose, mixAims, mixFigures, mixPoses, ownPose, pairLayout, reachOf, swayAt,
} from '../render/views.js';

const library = loadLibrary();
const scene = loadScene();
const RAD = Math.PI / 180;

const near = (actual, expected, tolerance, message) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected} within ${tolerance}`,
);

/** The rings of a starting design of M1: a court, two D-shapes of different widths, a wide half-round and a knife-edge. */
const pairOf = (id) => [0, 1].map((index) => ringOf(STARTING_M1[id], index));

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

// ── The other views (build step 4b) ─────────────────────────────────────────

const classicPair = pairOf('classic'); // 4.0 × 1.7 at 17.5 and at 20.0 mm
const softPair = pairOf('soft'); // 3.0 and 5.0 mm wide
const outerOf = (ring) => ring.diameter / 2 + ring.thickness;

/** Where a point lands in a picture of an aim: from −1 to 1 both ways, and how deep. */
function seen(point, aim, aspect, pose) {
  const camera = cameraOf(aim, pose);
  if (camera.kind === 'perspective') return project(point, camera, aspect);
  // A parallel camera that looks level and straight: x across, y up.
  return [(point[0] - camera.target[0]) / (camera.halfHeight * aspect), (point[1] - camera.target[1]) / camera.halfHeight, camera.distance];
}

test('the pair as a shot: the figures of pairLayout and the camera of fitCamera', () => {
  for (const layout of ['laptop', 'phone']) {
    const placed = pairLayout(classicPair, layout, scene, library);
    const fitted = fitCamera(placed.box, { fieldOfView: 20, elevation: 13, margin: layout === 'laptop' ? 1.2 : 1.1, aspect: 1.3 });
    const shot = composeView('pair', { rings: classicPair, layout, aspect: 1.3 }, scene, library);
    assert.deepEqual(shot.figures.map((figure) => [figure.ring, figure.twin, figure.cut]), [[0, false, false], [1, false, false]]);
    shot.figures.forEach((figure, index) => {
      assert.deepEqual(figure.position, placed.rings[index].position);
      assert.equal(figure.turn, placed.rings[index].turn);
      assert.deepEqual(figure.patches, placed.rings[index].patches);
    });
    const camera = cameraOf(shot.aim);
    camera.position.forEach((value, k) => near(value, fitted.position[k], 1e-9, `${layout}: the camera stands where fitCamera puts it`));
    assert.deepEqual(camera.target, fitted.target);
    near(camera.near, fitted.near, 1e-9);
    near(camera.far, fitted.far, 1e-9);
  }
});

test('the frame of a fitted camera is what the box times the margin takes of the picture', () => {
  const { box } = pairLayout(classicPair, 'laptop', scene, library);
  for (const aspect of [2.5, 1, 0.45]) {
    const camera = fitCamera(box, { fieldOfView: 20, elevation: 13, margin: 1.2, aspect });
    const corners = cornersOf(box, 1.2).map((corner) => project(corner, camera, aspect));
    near(camera.frame[0], Math.max(...corners.map((p) => Math.abs(p[0]))), 1e-9, `aspect ${aspect}, across:`);
    near(camera.frame[1], Math.max(...corners.map((p) => Math.abs(p[1]))), 1e-9, `aspect ${aspect}, down:`);
    near(Math.max(...camera.frame), 1, 1e-9);
  }
});

test('each ring: the chosen ring turned 34° in front, the other 80 mm behind it and 30 mm to the left', () => {
  for (const front of [0, 1]) {
    const shot = composeView('each', { rings: softPair, front, layout: 'laptop', aspect: 1 }, scene, library);
    const chosen = shot.figures.find((figure) => figure.ring === front);
    const other = shot.figures.find((figure) => figure.ring !== front);
    assert.deepEqual(chosen.position, [0, outerOf(softPair[front]), 0]);
    assert.deepEqual(other.position, [-30, outerOf(softPair[1 - front]), -80]);
    near(chosen.turn, 34 * RAD, 1e-12);
    near(other.turn, 34 * RAD, 1e-12);
    assert.ok(chosen.patches && other.patches, 'both stand on their shadows');
    // "As the pair": 20°, 13° up, straight in front.
    assert.equal(shot.aim.fieldOfView, 20);
    assert.equal(shot.aim.up, 13);
    assert.equal(shot.aim.round, 0);
    // D129: the chosen ring stands right of and below the middle, the other left of and above it.
    const [x, y] = seen(chosen.position, shot.aim, 1);
    const [otherX, otherY] = seen(other.position, shot.aim, 1);
    assert.ok(x > 0 && y < 0, `the chosen ring at ${x}, ${y}`);
    assert.ok(otherX < 0 && otherY > 0, `the other ring at ${otherX}, ${otherY}`);
  }
});

test('each ring with the row Details open: the chosen ring turned 62° instead of 34°, and all else as it was (section 29)', () => {
  for (const front of [0, 1]) {
    const options = { rings: softPair, front, layout: 'laptop', aspect: 1 };
    const open = composeView('eachDetails', options, scene, library);
    const shut = composeView('each', options, scene, library);
    near(open.figures[front].turn, 62 * RAD, 1e-12);
    near(open.figures[1 - front].turn, 34 * RAD, 1e-12, 'the other ring stays as it stood:');
    assert.deepEqual(open.figures.map((figure) => figure.position), shut.figures.map((figure) => figure.position));
    assert.deepEqual([open.aim.fieldOfView, open.aim.up, open.aim.round], [20, 13, 0]);
  }
  // A ring by itself is never turned on Each ring: there is no row Details without a pair.
  const one = { rings: [classicPair[0]], layout: 'phone', aspect: 1 };
  assert.deepEqual(composeView('eachDetails', one, scene, library), composeView('pair', one, scene, library));
});

test('each ring: the other ring shows at about two thirds of the size, and lies between near and far', () => {
  for (const [layout, aspect] of [['laptop', 1], ['phone', 0.9]]) {
    const shot = composeView('each', { rings: classicPair, front: 1, layout, aspect }, scene, library);
    const camera = cameraOf(shot.aim);
    const depth = (figure) => seen(figure.position, shot.aim, aspect)[2];
    const [other, chosen] = shot.figures;
    const share = depth(chosen) / depth(other);
    assert.ok(share > 0.57 && share < 0.77, `${layout}: the other ring shows at ${share} of the size`);
    assert.ok(depth(other) + outerOf(classicPair[0]) < camera.far && depth(chosen) - outerOf(classicPair[1]) > camera.near);
  }
});

test('each ring with one ring is the ring alone', () => {
  const [ring] = classicPair;
  assert.deepEqual(
    composeView('each', { rings: [ring], layout: 'phone', aspect: 1 }, scene, library),
    composeView('pair', { rings: [ring], layout: 'phone', aspect: 1 }, scene, library),
  );
});

test('cut open: one ring cut, 2° wide, 78° round and 8° up, aimed at the cut face at the top', () => {
  const shot = composeView('cut', { rings: softPair, front: 1, layout: 'laptop', aspect: 1.2 }, scene, library);
  const ring = softPair[1];
  assert.equal(shot.figures.length, 1, 'the other ring is not shown');
  assert.deepEqual(shot.figures[0], { ring: 1, twin: false, position: [0, outerOf(ring), 0], turn: Math.PI, outer: outerOf(ring), cut: true, patches: null });
  assert.equal(shot.aim.fieldOfView, 2);
  assert.equal(shot.aim.round, 78);
  assert.equal(shot.aim.up, 8);
  // The cut face at the top reaches from the inside radius to the outside radius above the
  // ring's middle, which stands its outside radius above the floor: 11.7 + 10 + 0.85.
  near(shot.aim.target[0], 0, 1e-12);
  near(shot.aim.target[1], 11.7 + 10 + 0.85, 1e-9);
  near(shot.aim.target[2], 0, 1e-12);
  // Without a chosen ring it is ring A.
  assert.equal(composeView('cut', { rings: softPair, layout: 'laptop', aspect: 1 }, scene, library).figures[0].ring, 0);
});

test('cut open: the band\'s width takes 36 % of the picture\'s width, 44 % on a phone', () => {
  for (const [layout, share, aspect] of [['laptop', 0.36, 1], ['laptop', 0.36, 1.6], ['phone', 0.44, 0.9]]) {
    for (const ring of softPair) {
      const shot = composeView('cut', { rings: [ring], layout, aspect }, scene, library);
      // The two ends of the band's width, on the cut face: half the width to either side
      // along the ring's axis, which points at the viewer before the camera goes round.
      const [, y] = shot.aim.target;
      const left = seen([0, y, ring.width / 2], shot.aim, aspect);
      const right = seen([0, y, -ring.width / 2], shot.aim, aspect);
      // The picture is 2 wide in these numbers.
      near(Math.abs(right[0] - left[0]) / 2, share, 2e-4, `${layout} at ${aspect}, ${ring.width} mm:`);
      // The middle of the cut face is the middle of the picture.
      const middle = seen(shot.aim.target, shot.aim, aspect);
      near(middle[0], 0, 1e-9);
      near(middle[1], 0, 1e-9);
    }
  }
});

test('cut open, the left of the cross-section shows at the left, and the half that is kept lies behind the cut', () => {
  // "`place` is a share of the free outside, counted from the left of the cross-section as it is drawn" (section 32): a groove at one third
  // stands at one third in this view too, as it does on the sheet.
  for (const view of ['cut', 'shapeCard']) {
    for (const layout of ['laptop', 'phone']) {
      const { figures: [{ position, turn }], aim } = composeView(view, { rings: classicPair, layout, aspect: 1.2 }, scene, library);
      const [ring] = classicPair;
      // A point of the ring where the stage puts it: x along the finger from the middle of the band, y outward from the inside, at a share of the circle.
      const at = (x, y, share) => {
        const [across, up] = [Math.cos(2 * Math.PI * share), Math.sin(2 * Math.PI * share)].map((value) => value * (ring.diameter / 2 + y));
        const standing = [across * Math.cos(turn) + x * Math.sin(turn), up, x * Math.cos(turn) - across * Math.sin(turn)];
        return seen(standing.map((value, k) => value + position[k]), aim, 1.2);
      };
      const [left, right] = [-2, 2].map((x) => at(x, 0.8, HALF.to));
      assert.ok(left[0] < -0.3 && right[0] > 0.3, `${view}, ${layout}: ${left[0]} and ${right[0]}`);
      // The third number is how far a point lies from the camera: what is kept lies behind the cut, by a good part of the ring.
      for (const share of [0.3, 0.5, 0.7]) assert.ok(at(0, 0, HALF.from + share * (HALF.to - HALF.from))[2] > left[2] + 4, `${view}, ${layout}: ${share}`);
    }
  }
});

test('the shape card: cut open, 20° wide, 74° round and 14° up, twice the band\'s width across', () => {
  const ring = { ...classicPair[0], width: 5 };
  const shot = composeView('shapeCard', { rings: [ring], layout: 'laptop', aspect: 173 / 72 }, scene, library);
  assert.equal(shot.figures[0].cut, true);
  assert.deepEqual([shot.aim.fieldOfView, shot.aim.round, shot.aim.up], [20, 74, 14]);
  const [, y] = shot.aim.target;
  const left = seen([0, y, 2.5], shot.aim, 173 / 72);
  const right = seen([0, y, -2.5], shot.aim, 173 / 72);
  // The camera is close, so the near end of the width shows a little larger than the far end.
  near(Math.abs(right[0] - left[0]) / 2, 0.5, 0.01);
});

test('the small pair, in the dialog of a link and at the head of the sheet, is the pair with a margin of 1.22; a metal row ring A alone, turned 32°, margin 1.25', () => {
  const card = composeView('pairCard', { rings: softPair, layout: 'phone', aspect: 173 / 72 }, scene, library);
  const placed = pairLayout(softPair, 'laptop', scene, library);
  const fitted = fitCamera(placed.box, { fieldOfView: 20, elevation: 13, margin: 1.22, aspect: 173 / 72 });
  near(card.aim.reach, fitted.reach, 1e-9);
  assert.equal(card.figures.length, 2);
  near(card.figures[0].turn, 34 * RAD, 1e-12);
  // One picture for both layouts: the rings lie 2.4 mm apart, as in the view of the pair on a laptop, on a phone too.
  const reaches = softPair.map((ring) => reachOf(ring, 34 * RAD, library).side);
  near(card.figures[1].position[0] - card.figures[0].position[0], reaches[0] + 2.4 + reaches[1], 1e-9);

  const row = composeView('metalRow', { rings: softPair, layout: 'laptop', aspect: 78 / 70 }, scene, library);
  assert.equal(row.figures.length, 1);
  assert.equal(row.figures[0].ring, 0);
  near(row.figures[0].turn, 32 * RAD, 1e-12);
  // The box of ring A and its shadows, times 1.25, just fits.
  const reach = reachOf(softPair[0], 32 * RAD, library);
  const one = { position: [0, reach.outer, 0], turn: 32 * RAD, ...reach, patches: row.figures[0].patches };
  const corners = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, 2 * reach.outer]) corners.push([x * reach.side, y, z * reach.front]);
  const far = corners.map((corner) => seen([corner[0] * 1.25, reach.outer + (corner[1] - reach.outer) * 1.25, corner[2] * 1.25], row.aim, 78 / 70));
  assert.ok(Math.max(...far.flatMap((p) => [Math.abs(p[0]), Math.abs(p[1])])) <= 1 + 1e-9, 'the ring times its margin fits');
  assert.ok(one.patches.length === 2);
});

// ── Details (section 34, "Views") ───────────────────────────────────────────

/** The pair in a view that turns the rings further than the pair does: `turn` and −`turn`, `gap` apart, both on the floor, seen from `up` above the horizon. Gives the boxes of the rings too. */
function standsTurned(name, rings, layout, aspect, { turn, up, gap }) {
  const shot = composeView(name, { rings, layout, aspect }, scene, library);
  assert.deepEqual(shot.figures.map((figure) => [figure.ring, figure.twin, figure.cut]), [[0, false, false], [1, false, false]]);
  near(shot.figures[0].turn, turn * RAD, 1e-12);
  near(shot.figures[1].turn, -turn * RAD, 1e-12);
  const [a, b] = shot.figures.map((figure) => boxOfPlaced(rings[figure.ring], figure));
  near(b.min[0] - a.max[0], gap, 0.002, `${name}, ${layout}, between the rings:`);
  near(a.min[1], 0, 1e-5, 'ring A on the floor');
  near(b.min[1], 0, 1e-5, 'ring B on the floor');

  const camera = cameraOf(shot.aim);
  const away = camera.position.map((value, k) => value - camera.target[k]);
  near(away[0], 0, 1e-9, 'straight in front');
  near(Math.atan2(away[1], away[2]) / RAD, up, 1e-9, 'above the horizon');
  assert.equal(camera.fieldOfView, 20, 'as the pair');
  return { shot, boxes: [a, b] };
}

/**
 * Where standing rings land in a picture, from −1 to 1 both ways. `band` is every ring as two circles, the outside of the band at
 * its two sides. `shade` is the wide shadow at 0.7 of the way to its end, where it is as good as white: 0.2 × e^(−4.2 × 0.49) × (1 − 0.24) = 0.019 of black.
 */
function landing({ figures, aim }, rings, aspect) {
  /** x and z along the floor and y up, before the figure is turned and placed. */
  const land = ({ position, turn }, points) => points.map(([x, y, z]) => seen(
    [x * Math.cos(turn) + z * Math.sin(turn) + position[0], y + position[1], -x * Math.sin(turn) + z * Math.cos(turn) + position[2]], aim, aspect));
  const round = (point) => Array.from({ length: 90 }, (_, k) => point(Math.cos(4 * k * RAD), Math.sin(4 * k * RAD)));
  return {
    band: figures.flatMap((figure, index) => [-1, 1].flatMap((side) => land(figure, round((cos, sin) => [figure.outer * cos, figure.outer * sin, (side * rings[index].width) / 2])))),
    shade: figures.flatMap((figure) => land({ ...figure, position: [figure.position[0], 0, figure.position[2]] },
      round((cos, sin) => [0.35 * figure.patches[0].along * cos, 0, 0.35 * figure.patches[0].across * sin]))),
  };
}

test('details: the pair turned 62° and −62°, as far apart as the pair, seen from 16° above the horizon, margin 1.12 (1.08 on a phone)', () => {
  const [cos, sin] = [Math.cos(62 * RAD), Math.sin(62 * RAD)];
  for (const [layout, gap, margin, aspect] of [['laptop', 2.4, 1.12, 1.1], ['laptop', 2.4, 1.12, 2], ['phone', 1.6, 1.08, 0.7]]) {
    const { shot, boxes: [a, b] } = standsTurned('details', softPair, layout, aspect, { turn: 62, up: 16, gap });
    // The box round both rings and their shadows, times the margin, just fits. The wide shadow is
    // an ellipse of 2.3 × the outside radius by 3.2 × the width, turned with its ring.
    const box = { min: [Infinity, 0, Infinity], max: [-Infinity, Math.max(a.max[1], b.max[1]), -Infinity] };
    [a, b].forEach((ringBox, index) => {
      const ring = softPair[index];
      const middle = shot.figures[index].position;
      const [along, across] = [1.15 * outerOf(ring), 1.6 * ring.width];
      const shadow = [Math.hypot(along * cos, across * sin), 0, Math.hypot(along * sin, across * cos)];
      for (const k of [0, 2]) {
        box.min[k] = Math.min(box.min[k], ringBox.min[k], middle[k] - shadow[k]);
        box.max[k] = Math.max(box.max[k], ringBox.max[k], middle[k] + shadow[k]);
      }
    });
    const reach = cornersOf(box, margin).map((corner) => seen(corner, shot.aim, aspect));
    near(Math.max(...reach.flatMap((p) => [Math.abs(p[0]), Math.abs(p[1])])), 1, 2e-4, `${layout} at ${aspect}: the box touches the edge`);
  }
});

test('the card of a starting design: the pair turned 58° and −58°, seen from 16° above the horizon, whole and as large as it can be in every slot of the app', () => {
  // The picture of a card in CSS pixels, by app.css: in the panel of the laptop (in a tall window, in most, and in those where a row would
  // end just above the foot), on a phone on its side, and in the strip of a narrow phone, of most phones and of a wide window.
  const slots = [[193, 80], [193, 70], [193, 60], [139, 52], [126, 70], [102, 70], [110, 70]];
  for (const [id, design] of Object.entries(STARTING)) {
    const rings = [0, 1].map((index) => ringOf(design, index));
    const detailed = [0, 1].map((index) => pictureRing(ringDesign(design, index), design.rings[index].size.diameter, library));
    for (const [width, height] of slots) {
      const [layout, aspect] = [width < 130 ? 'phone' : 'laptop', width / height];
      const { shot } = standsTurned('designCard', rings, layout, aspect, { turn: 58, up: 16, gap: 2.4 });
      // What is cut into a band moves neither the rings nor the camera: a card stands as the plain pair would.
      assert.deepEqual(composeView('designCard', { rings: detailed, layout, aspect }, scene, library), shot);
      const alone = composeView('designCard', { rings: [rings[0]], layout, aspect }, scene, library);
      for (const [one, on, said] of [[shot, rings, `${id}, a pair`], [alone, [rings[0]], `${id}, one ring`]]) {
        const { band, shade } = landing(one, on, aspect);
        const [across, up] = [0, 1].map((k) => band.map((point) => point[k]));
        const room = Math.min((1 - Math.max(...across.map(Math.abs))) * width, (1 - Math.max(...up.map(Math.abs))) * height) / 2;
        assert.ok(room > 2, `${said} at ${width} × ${height}: ${room} px round the rings`);
        assert.ok((Math.max(...up) - Math.min(...up)) / 2 > 0.8, `${said} at ${width} × ${height}: more than 80 % of the height`);
        assert.ok(shade.every((point) => Math.abs(point[0]) < 1 && Math.abs(point[1]) < 1), `${said} at ${width} × ${height}: with their shadows`);
      }
      // With one ring it is ring A by itself, turned the same.
      assert.equal(alone.figures.length, 1);
      near(alone.figures[0].turn, 58 * RAD, 1e-12);
      assert.deepEqual(alone.figures[0].position, [0, outerOf(rings[0]), 0]);
    }
  }
});

test('details with one ring: it stands alone in the middle, turned as ring A', () => {
  const [ring] = classicPair;
  const { figures } = composeView('details', { rings: [ring], layout: 'laptop', aspect: 1 }, scene, library);
  assert.equal(figures.length, 1);
  near(figures[0].turn, 62 * RAD, 1e-12);
  assert.deepEqual(figures[0].position, [0, outerOf(ring), 0]);
});

test('page 2 of the sheet: the pair as on Details, so close by that the rings fill the picture, and whole at every size', () => {
  const aspect = 86 / 46; // the paper that print.css gives a picture
  const profile = classicPair[0].profile;
  const ringsOf = (widths, thickness, diameters) => diameters.map((diameter, index) => ({ profile, width: widths[index], thickness, diameter }));
  const pairs = [classicPair, softPair, [classicPair[0]]];
  for (const widths of [[2, 2], [10, 10], [2, 10], [10, 2]]) for (const thickness of [1, 3]) for (const diameters of [[14, 14], [24, 24], [14, 24], [24, 14]]) pairs.push(ringsOf(widths, thickness, diameters));
  for (const rings of pairs) {
    const shot = composeView('optionPair', { rings, layout: 'laptop', aspect }, scene, library);
    const onDetails = composeView('details', { rings, layout: 'laptop', aspect }, scene, library);
    assert.deepEqual(shot.figures, onDetails.figures, 'the rings stand as on Details');
    assert.deepEqual([shot.aim.up, shot.aim.round, shot.aim.fieldOfView], [onDetails.aim.up, onDetails.aim.round, onDetails.aim.fieldOfView]);

    const said = rings.map(({ width, thickness, diameter }) => `${width} × ${thickness}, ø ${diameter}`).join(' and ');
    const { band, shade } = landing(shot, rings, aspect);
    assert.ok(band.every(([across, up]) => Math.abs(across) < 0.99 && Math.abs(up) < 0.97), `${said}: whole`);
    assert.ok(shade.every(([across, up]) => Math.abs(across) < 1 && Math.abs(up) < 1), `${said}: with their shadows`);
    if (rings === classicPair) assert.ok(Math.max(...band.map(([, up]) => up)) - Math.min(...band.map(([, up]) => up)) > 1.65, 'the rings take more than 82 % of the height');
  }
});

test('the card of a choice: one ring lying down, seen from outside, 20° up and 14° to the side, 12.5 mm of the band in view', () => {
  const aspect = 127 / 56;
  for (const ring of [classicPair[0], softPair[0], softPair[1]]) {
    const shot = composeView('detailCard', { rings: [ring], layout: 'laptop', aspect }, scene, library);
    // Lying, the ring's axis points up and the band stands on its side: its middle is half its width high.
    assert.deepEqual(shot.figures, [{ ring: 0, twin: false, position: [0, ring.width / 2, 0], turn: 0, lying: true, outer: outerOf(ring), cut: false, patches: null }]);
    const camera = cameraOf(shot.aim);
    assert.equal(camera.kind, 'perspective');
    assert.equal(camera.fieldOfView, 20, 'as the other views, but for the cut');
    // It looks at the middle of the outside, where the ring is nearest to the viewer.
    assert.deepEqual(camera.target, [0, ring.width / 2, outerOf(ring)]);
    const away = camera.position.map((value, k) => value - camera.target[k]);
    near(Math.asin(away[1] / camera.distance) / RAD, 20, 1e-9, 'up');
    near(Math.abs(Math.atan2(away[0], away[2])) / RAD, 14, 1e-9, 'to the side');
    // 12.5 mm across, at the depth of that point: from one side of the picture to the other.
    const right = [away[2], 0, -away[0]].map((value) => value / Math.hypot(away[0], away[2]));
    for (const side of [-1, 1]) {
      const [x, y] = seen(camera.target.map((value, k) => value + side * 6.25 * right[k]), shot.aim, aspect);
      near(x, side, 1e-9, 'the edge of the picture');
      near(y, 0, 1e-9);
    }
    // As in the approved pictures: the band ends inside the picture at the right and runs out of it at the left.
    const across = [];
    for (let degrees = 0; degrees < 360; degrees += 1) {
      const point = [outerOf(ring) * Math.sin(degrees * RAD), ring.width / 2, outerOf(ring) * Math.cos(degrees * RAD)];
      across.push(seen(point, shot.aim, aspect)[0]);
    }
    assert.ok(Math.max(...across) > 0.7 && Math.max(...across) < 1, `the end at the right: ${Math.max(...across)}`);
    assert.ok(Math.min(...across) < -1, 'the left');
    // Both edges of a band this wide are in view.
    for (const height of [0, ring.width]) assert.ok(Math.abs(seen([0, height, outerOf(ring)], shot.aim, aspect)[1]) < 1, `${ring.width} mm wide`);
  }
  // Of a pair it shows ring A.
  const card = (rings) => composeView('detailCard', { rings, layout: 'laptop', aspect }, scene, library);
  assert.deepEqual(card(softPair), card([softPair[0]]));
  assert.notDeepEqual(card(softPair), card([softPair[1]]));
});

test('the card of a choice on a wide band: the camera looks no higher than halfway a band of 5 mm, so the lower edge stays in view', () => {
  for (const [width, height] of [[1.5, 0.75], [5, 2.5], [6, 2.5], [10, 2.5]]) {
    const ring = { ...classicPair[0], width };
    const { figures, aim } = composeView('detailCard', { rings: [ring], layout: 'laptop', aspect: 2.3 }, scene, library);
    assert.deepEqual(aim.target, [0, height, outerOf(ring)], `${width} mm`);
    assert.deepEqual(figures[0].position, [0, width / 2, 0], 'it lies on the floor all the same');
    const lower = [];
    for (let degrees = -20; degrees <= 60; degrees += 1) {
      lower.push(seen([outerOf(ring) * Math.sin(degrees * RAD), 0, outerOf(ring) * Math.cos(degrees * RAD)], aim, 2.3)[1]);
    }
    assert.ok(Math.min(...lower) > -1, `${width} mm: the lower edge at ${Math.min(...lower)}`);
  }
});

test('the card of a choice in a low slot: both edges of a band of 5 mm stay in view', () => {
  const ring = { ...classicPair[0], width: 5 };
  // On Each ring on a phone a picture is 106 by 31 pixels: 12.5 mm across would leave 3.7 mm of height.
  // 5.05 mm it is: 20° from above 5 mm of band are 4.7, and the upper edge is nearer by 0.9 of 14 mm.
  for (const aspect of [106 / 31, 4, 6]) {
    const { aim } = composeView('detailCard', { rings: [ring], layout: 'phone', aspect }, scene, library);
    const camera = cameraOf(aim);
    // 5.05 mm along the picture's own upright, at the depth of the point it looks at.
    const away = camera.position.map((value, k) => (value - camera.target[k]) / camera.distance);
    const flat = Math.hypot(away[0], away[2]);
    const upright = [-away[0] * away[1] / flat, flat, -away[2] * away[1] / flat];
    for (const side of [-1, 1]) near(seen(camera.target.map((value, k) => value + side * 2.525 * upright[k]), aim, aspect)[1], side, 1e-9, `${aspect}: the edge of the picture`);
    for (const height of [0, 5]) assert.ok(Math.abs(seen([0, height, outerOf(ring)], aim, aspect)[1]) < 1, `${aspect}: ${height} mm`);
  }
  // In every other slot nothing changes: a picture of up to 2.46 times its height still has 12.5 mm across.
  for (const aspect of [2.3, 2.46]) {
    assert.equal(composeView('detailCard', { rings: [ring], layout: 'phone', aspect }, scene, library).aim.reach, 12.5 / aspect / 2);
  }
});

test('real size: every ring from the front and from the side, a millimetre as many pixels as the screen has', () => {
  // A stage of 740 × 744 pixels on a screen of 6 pixels to the millimetre.
  const width = 740;
  const height = 744;
  const shot = composeView('real', { rings: classicPair, layout: 'laptop', aspect: width / height, pixelsPerMm: 6, height }, scene, library);
  assert.equal(shot.aim.kind, 'parallel');
  assert.deepEqual([shot.aim.round, shot.aim.up], [0, 0], 'level with the rings, straight in front');
  assert.deepEqual(shot.figures.map((figure) => [figure.ring, figure.twin]), [[0, false], [0, true], [1, false], [1, true]]);
  const pixel = (point) => {
    const [x, y] = seen(point, shot.aim, width / height);
    return [(x + 1) * width / 2, (1 - y) * height / 2];
  };
  for (const figure of shot.figures) {
    const ring = classicPair[figure.ring];
    assert.equal(figure.patches, null, 'no shadows: the rings lie flat');
    assert.equal(figure.cut, false);
    // From the front the ring faces the viewer; from the side it is turned a quarter.
    near(figure.turn, figure.twin ? Math.PI / 2 : 0, 1e-12);
    // The outside diameter, measured in the picture from the top to the bottom of the ring.
    const [, top] = pixel([figure.position[0], figure.position[1] + outerOf(ring), 0]);
    const [, bottom] = pixel([figure.position[0], figure.position[1] - outerOf(ring), 0]);
    near(bottom - top, 2 * outerOf(ring) * 6, 1e-9, 'the outside diameter in pixels:');
  }
  // One row: the middles on one line, front before side, ring A before ring B, nothing touching.
  const [aFront, aSide, bFront, bSide] = shot.figures;
  for (const figure of shot.figures) assert.equal(figure.position[1], 0);
  near(aSide.position[0] - 2 - (aFront.position[0] + outerOf(classicPair[0])), scene.views.real.gap, 1e-9, 'between front and side:');
  near(bFront.position[0] - outerOf(classicPair[1]) - (aSide.position[0] + 2), scene.views.real.between, 1e-9, 'between the rings:');
  // The whole row stands in the middle of the picture.
  near(aFront.position[0] - outerOf(classicPair[0]), -(bSide.position[0] + 2), 1e-9);
  near(shot.size[0], 2 * 10.45 + 4 + 4 + 14 + 2 * 11.7 + 4 + 4, 1e-9, 'the row is this wide in millimetres:');
  near(shot.size[1], 2 * 11.7, 1e-9);
});

test('real size on a phone: each ring on its own row, ring A on top', () => {
  const shot = composeView('real', { rings: classicPair, layout: 'phone', aspect: 412 / 500, pixelsPerMm: 6, height: 500 }, scene, library);
  const [aFront, aSide, bFront, bSide] = shot.figures;
  assert.equal(aFront.position[1], aSide.position[1]);
  assert.equal(bFront.position[1], bSide.position[1]);
  // Between the bottom of ring A and the top of ring B.
  near((aFront.position[1] - 10.45) - (bFront.position[1] + 11.7), scene.views.real.rows, 1e-9);
  near(aFront.position[1] + 10.45, -(bFront.position[1] - 11.7), 1e-9, 'the two rows stand in the middle');
  // Each row stands in the middle too.
  near(aFront.position[0] - 10.45, -(aSide.position[0] + 2), 1e-9);
  // One ring is one row in either layout.
  const one = composeView('real', { rings: [classicPair[0]], layout: 'phone', aspect: 1, pixelsPerMm: 6, height: 500 }, scene, library);
  assert.equal(one.figures.length, 2);
  assert.equal(one.figures[0].position[1], 0);
});

test('real size never cuts a ring off: a row that is too wide becomes two, and what is too high becomes the chosen ring', () => {
  // The row is 74.3 mm wide (above): 445.8 pixels at 6 to the millimetre. Two rows are
  // 20.9 + 5 + 23.4 = 49.3 mm high: 295.8 pixels, and 90 more keep them clear of the words.
  const real = (width, height, front = 0) => composeView('real', { rings: classicPair, front, layout: 'laptop', aspect: width / height, pixelsPerMm: 6, height }, scene, library);
  const rowsOf = (shot) => new Set(shot.figures.map((figure) => figure.position[1])).size;
  assert.equal(rowsOf(real(446, 400)), 1);
  assert.equal(rowsOf(real(445, 400)), 2);
  assert.equal(real(445, 386).figures.length, 4);
  for (const front of [0, 1]) {
    const one = real(340, 385, front);
    assert.deepEqual(one.figures.map((figure) => [figure.ring, figure.twin]), [[front, false], [front, true]]);
    assert.equal(one.figures[0].position[1], 0);
  }
});

test('for the sheet: one ring from the front or from the side, the picture half a millimetre larger all round', () => {
  const [ring] = classicPair;
  const front = composeView('front', { rings: classicPair, layout: 'laptop', aspect: 1 }, scene, library);
  assert.deepEqual(front.size, [2 * 10.45 + 1, 2 * 10.45 + 1]);
  near(front.aim.reach, 10.45 + 0.5, 1e-12);
  assert.equal(front.figures[0].turn, 0);
  const side = composeView('side', { rings: classicPair, front: 1, layout: 'laptop', aspect: 1 }, scene, library);
  assert.deepEqual(side.size, [5, 2 * 11.7 + 1].map((value, k) => (k === 0 ? ring.width + 1 : value)));
  assert.equal(side.figures[0].ring, 1);
  near(side.figures[0].turn, Math.PI / 2, 1e-12);
  assert.equal(side.aim.kind, 'parallel');
});

test('an unknown view is refused', () => {
  assert.throws(() => composeView('above', { rings: classicPair, layout: 'laptop', aspect: 1 }, scene, library), RangeError);
});

// ── Turning, zooming, moving (section 9) ────────────────────────────────────

test('zooming in twice shows half as much; raising the camera keeps its distance and its aim', () => {
  const { aim } = composeView('pair', { rings: classicPair, layout: 'laptop', aspect: 1 }, scene, library);
  const own = cameraOf(aim);
  const zoomed = cameraOf(aim, { turn: 0, raise: 0, zoom: 2 });
  near(zoomed.distance, own.distance / 2, 1e-9);
  assert.deepEqual(zoomed.target, own.target);
  const raised = cameraOf(aim, { turn: 0, raise: 20, zoom: 1 });
  near(raised.distance, own.distance, 1e-9);
  const away = raised.position.map((value, k) => value - raised.target[k]);
  near(Math.asin(away[1] / raised.distance) / RAD, 13 + 20, 1e-9, 'above the horizon:');
});

test('the camera stays between 5° and 60° above the floor, the zoom between 0.6 and 2.5', () => {
  const { aim } = composeView('pair', { rings: classicPair, layout: 'laptop', aspect: 1 }, scene, library);
  // The pair is seen from 13°: 8° down to the lowest, 47° up to the highest.
  assert.deepEqual(limitPose({ turn: 1, raise: -30, zoom: 0.1 }, aim, scene.motion), { turn: 1, raise: -8, zoom: 0.6 });
  assert.deepEqual(limitPose({ turn: -7, raise: 80, zoom: 9 }, aim, scene.motion), { turn: -7, raise: 47, zoom: 2.5 });
  assert.deepEqual(limitPose({ turn: 0, raise: 10, zoom: 2 }, aim, scene.motion), { turn: 0, raise: 10, zoom: 2 });
  // Real size is seen level, from 0°: it can be left alone, and raised to 60°.
  const level = { ...aim, up: 0 };
  assert.deepEqual(limitPose({ turn: 0, raise: -5, zoom: 1 }, level, scene.motion), { turn: 0, raise: 0, zoom: 1 });
  assert.deepEqual(limitPose({ turn: 0, raise: 70, zoom: 1 }, level, scene.motion), { turn: 0, raise: 60, zoom: 1 });
  assert.ok(isOwnPose(ownPose()) && !isOwnPose({ turn: 0, raise: 0, zoom: 1.1 }));
});

test('a move between two views starts at the one, ends at the other and is slow at both ends', () => {
  const pair = composeView('pair', { rings: classicPair, layout: 'laptop', aspect: 1 }, scene, library);
  const cut = composeView('cut', { rings: classicPair, layout: 'laptop', aspect: 1 }, scene, library);
  const start = mixAims(pair.aim, cut.aim, 0);
  const end = mixAims(pair.aim, cut.aim, 1);
  for (const key of ['round', 'up', 'fieldOfView', 'reach']) {
    near(start[key], pair.aim[key], 1e-9, `${key} at the start:`);
    near(end[key], cut.aim[key], 1e-9, `${key} at the end:`);
  }
  assert.deepEqual(end.target, cut.aim.target);
  // Halfway the picture shows the mean of the two sizes in the way of a zoom: √(a × b).
  near(mixAims(pair.aim, cut.aim, 0.5).reach, Math.sqrt(pair.aim.reach * cut.aim.reach), 1e-9);
  assert.deepEqual([ease(0), ease(0.5), ease(1), ease(-1), ease(2)], [0, 0.5, 1, 0, 1]);
  assert.ok(ease(0.1) < 0.1 && ease(0.9) > 0.9, 'slow at both ends');

  // Ring A moves from its place in the pair to the middle; ring B is not in the cut view.
  const figures = mixFigures(pair.figures, cut.figures, 0.5);
  assert.equal(figures.length, 1);
  near(figures[0].position[0], pair.figures[0].position[0] / 2, 1e-12);
  near(figures[0].turn, (34 + 180) / 2 * RAD, 1e-12);
  assert.equal(figures[0].cut, true);
  // Back again, ring B is where it ends from the start.
  assert.deepEqual(mixFigures(cut.figures, pair.figures, 0.5)[1], pair.figures[1]);
  assert.deepEqual(mixPoses({ turn: 1, raise: 10, zoom: 2 }, ownPose(), 1), ownPose());
  near(mixPoses({ turn: 1, raise: 10, zoom: 4 }, ownPose(), 0.5).zoom, 2, 1e-12);
});

test('the idle sway: 8° each way, once in 12 s, over after 60 s', () => {
  const { idle } = scene.motion;
  assert.equal(swayAt(0, idle), 0);
  near(swayAt(3, idle), 8, 1e-12, 'a quarter of the way, furthest to one side:');
  near(swayAt(6, idle), 0, 1e-12);
  near(swayAt(9, idle), -8, 1e-12, 'three quarters of the way, furthest to the other:');
  near(swayAt(59.9, idle), 8 * Math.sin((2 * Math.PI * 59.9) / 12), 1e-12);
  assert.equal(swayAt(60, idle), null);
  assert.equal(swayAt(75, idle), null);
});

for (const view of ['each', 'eachDetails']) test(`${view}: both rings fit, evenly round the middle, and one side touches`, () => {
  for (const [layout, aspect, margin] of [['laptop', 1, 1.2], ['laptop', 1.6, 1.2], ['phone', 0.9, 1.1]]) {
    for (const front of [0, 1]) {
      const shot = composeView(view, { rings: softPair, front, layout, aspect }, scene, library);
      // The rings stand where the document puts them.
      assert.deepEqual(shot.figures[front].position, [0, outerOf(softPair[front]), 0]);
      assert.deepEqual(shot.figures[1 - front].position, [-30, outerOf(softPair[1 - front]), -80]);
      assert.deepEqual([shot.aim.fieldOfView, shot.aim.up, shot.aim.round], [20, 13, 0]);
      // The corners of each ring's own box (the ring on the floor with its shadows), times the margin about the middle of them all.
      const boxes = shot.figures.map((figure) => {
        const cos = Math.cos(figure.turn);
        const sin = Math.sin(figure.turn);
        const reach = reachOf(softPair[figure.ring], figure.turn, library);
        let x = reach.side;
        let z = reach.front;
        for (const patch of figure.patches) {
          x = Math.max(x, Math.sqrt((patch.along / 2 * cos) ** 2 + (patch.across / 2 * sin) ** 2));
          z = Math.max(z, Math.sqrt((patch.along / 2 * sin) ** 2 + (patch.across / 2 * cos) ** 2));
        }
        const [px, , pz] = figure.position;
        return { min: [px - x, 0, pz - z], max: [px + x, 2 * figure.outer, pz + z] };
      });
      const middle = [0, 1, 2].map((k) => (Math.min(...boxes.map((b) => b.min[k])) + Math.max(...boxes.map((b) => b.max[k]))) / 2);
      const seenCorners = boxes.flatMap((box) => cornersOf(box)).map((corner) => seen(corner.map((value, k) => middle[k] + (value - middle[k]) * margin), shot.aim, aspect));
      const xs = seenCorners.map((p) => p[0]);
      const ys = seenCorners.map((p) => p[1]);
      near(Math.max(...xs), -Math.min(...xs), 1e-6, `${layout} ${aspect}: as far to the right as to the left`);
      near(Math.max(...ys), -Math.min(...ys), 1e-6, `${layout} ${aspect}: as far up as down`);
      near(Math.max(...xs, ...ys), 1, 1e-6, `${layout} ${aspect}: the rings touch an edge`);
      near(shot.frame[0], Math.max(...xs), 1e-6);
      near(shot.frame[1], Math.max(...ys), 1e-6);
      // The target is as deep as the chosen ring: zooming and turning happen about it.
      const depth = (point) => seen(point, shot.aim, aspect)[2];
      near(depth(shot.aim.target), depth(shot.figures[front].position), 1e-6);
    }
  }
});
