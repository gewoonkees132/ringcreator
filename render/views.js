// Where the rings stand and where the camera is (design document, section 17, "Camera and
// views"). Plain numbers, no three.js: the stage turns the answers into objects, and the
// tests run in Node. Scene units are millimetres, y is up, the rings stand on y = 0 and the
// viewer is on the side of +z. Every number comes from library/scene.json.

import { buildOutline } from '../core/profile.js';

const RAD = Math.PI / 180;

/**
 * How far a standing ring reaches once it is turned about the vertical axis. A ring stands
 * with its axis towards the viewer; a turn swings the axis to the side.
 * @param {import('../core/profile.js').Ring} ring
 * @param {number} turn in radians
 * @returns {{side: number, front: number, outer: number}} the reach from the ring's middle
 *   to either side and towards the viewer, and the outside radius, in millimetres
 */
export function reachOf(ring, turn, library) {
  // The outline at rest, also while dragging: the camera must not move with the level of detail.
  const { count, points } = buildOutline(ring, 'rest', library);
  const inner = ring.diameter / 2;
  const cos = Math.abs(Math.cos(turn));
  const sin = Math.abs(Math.sin(turn));
  let side = 0;
  let front = 0;
  let outer = 0;
  for (let v = 0; v < count; v++) {
    // A point of the outline is a circle round the axis: its radius, and how far along the axis.
    const along = Math.abs(points[2 * v]);
    const radius = inner + points[2 * v + 1];
    side = Math.max(side, radius * cos + along * sin);
    front = Math.max(front, radius * sin + along * cos);
    outer = Math.max(outer, radius);
  }
  return { side, front, outer };
}

/** The two dark patches under a standing ring: their sizes on the floor, in millimetres. */
function patchesOf(outer, width, shadows) {
  return ['wide', 'contact'].map((kind) => ({
    kind,
    along: shadows[kind].along * outer,
    across: shadows[kind].across * width,
    opacity: shadows[kind].opacity,
  }));
}

/** A box that holds nothing yet. */
const emptyBox = () => ({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });

function grow(box, min, max) {
  for (let k = 0; k < 3; k++) {
    box.min[k] = Math.min(box.min[k], min[k]);
    box.max[k] = Math.max(box.max[k], max[k]);
  }
}

/** Adds a standing ring and its patches to the box. */
function growByRing(box, placed) {
  const [x, y, z] = placed.position;
  grow(box, [x - placed.side, 0, z - placed.front], [x + placed.side, y + placed.outer, z + placed.front]);
  const cos = Math.cos(placed.turn);
  const sin = Math.sin(placed.turn);
  for (const patch of placed.patches) {
    // An ellipse on the floor, turned with the ring: half its length lies along the ring's
    // diameter and half its breadth along the axis.
    const a = patch.along / 2;
    const b = patch.across / 2;
    const reachX = Math.sqrt((a * cos) ** 2 + (b * sin) ** 2);
    const reachZ = Math.sqrt((a * sin) ** 2 + (b * cos) ** 2);
    grow(box, [x - reachX, 0, z - reachZ], [x + reachX, 0, z + reachZ]);
  }
}

/**
 * The pair: both rings standing side by side, each turned towards the other. One ring
 * stands alone in the middle, turned as ring A.
 * @param {import('../core/profile.js').Ring[]} rings one or two, ring A first
 * @param {'laptop'|'phone'} layout
 * @param {object} scene library/scene.json
 * @returns {{
 *   rings: {position: number[], turn: number, side: number, front: number, outer: number,
 *     patches: {kind: string, along: number, across: number, opacity: number}[]}[],
 *   box: {min: number[], max: number[]},
 * }} `position` is the middle of each ring; `box` holds the rings and their shadows
 */
export function pairLayout(rings, layout, scene, library) {
  const view = scene.views.pair;
  const turn = view.turn * RAD;
  const placed = rings.map((ring, index) => {
    // Ring A at the left turns its face to the right, ring B to the left.
    const angle = index === 0 ? turn : -turn;
    const reach = reachOf(ring, angle, library);
    return { position: [0, reach.outer, 0], turn: angle, ...reach, patches: patchesOf(reach.outer, ring.width, scene.shadows) };
  });
  if (placed.length === 2) {
    const [a, b] = placed;
    const whole = 2 * a.side + view.gap[layout] + 2 * b.side;
    a.position[0] = -whole / 2 + a.side;
    b.position[0] = whole / 2 - b.side;
  }
  const box = emptyBox();
  for (const ring of placed) growByRing(box, ring);
  return { rings: placed, box };
}

/**
 * Where the camera stands to show a box. It looks at the middle of the box, from the
 * distance at which the box, times the margin, just fits the picture in both directions.
 * @param {{min: number[], max: number[]}} box
 * @param {{fieldOfView: number, elevation: number, round?: number, margin: number, aspect: number}} view
 *   `fieldOfView` from top to bottom, `elevation` above the horizon and `round` to the side
 *   in degrees; `aspect` is the picture's width over its height
 * @returns {{position: number[], target: number[], distance: number, fieldOfView: number, near: number, far: number}}
 */
export function fitCamera(box, { fieldOfView, elevation, round = 0, margin, aspect }) {
  const target = [0, 1, 2].map((k) => (box.min[k] + box.max[k]) / 2);
  const up = elevation * RAD;
  const side = round * RAD;
  // From the target towards the camera.
  const away = [Math.sin(side) * Math.cos(up), Math.sin(up), Math.cos(side) * Math.cos(up)];
  // The camera's own axes: to its right, and up in the picture.
  const right = [Math.cos(side), 0, -Math.sin(side)];
  const above = [-Math.sin(side) * Math.sin(up), Math.cos(up), -Math.cos(side) * Math.sin(up)];
  const tanUp = Math.tan((fieldOfView / 2) * RAD);
  const tanSide = tanUp * aspect;

  let distance = 0;
  let radius = 0;
  for (const x of [box.min[0], box.max[0]]) {
    for (const y of [box.min[1], box.max[1]]) {
      for (const z of [box.min[2], box.max[2]]) {
        const corner = [(x - target[0]) * margin, (y - target[1]) * margin, (z - target[2]) * margin];
        const dot = (axis) => corner[0] * axis[0] + corner[1] * axis[1] + corner[2] * axis[2];
        // A corner this far towards the camera needs the camera that much further back.
        const towards = dot(away);
        distance = Math.max(distance, Math.abs(dot(right)) / tanSide + towards, Math.abs(dot(above)) / tanUp + towards);
        radius = Math.max(radius, Math.sqrt(dot(corner)) / margin);
      }
    }
  }
  return {
    position: target.map((value, k) => value + away[k] * distance),
    target,
    distance,
    fieldOfView,
    // Round the box however the pair is turned, with room to spare.
    near: Math.max(distance / 100, distance - 1.5 * radius),
    far: distance + 1.5 * radius,
  };
}
