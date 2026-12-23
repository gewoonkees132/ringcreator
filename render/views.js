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
 * @param {object} library
 * @param {{turn: number, gap: object}} [view] how far they turn and how far apart they stand
 * @returns {{
 *   rings: {position: number[], turn: number, side: number, front: number, outer: number,
 *     patches: {kind: string, along: number, across: number, opacity: number}[]}[],
 *   box: {min: number[], max: number[]},
 * }} `position` is the middle of each ring; `box` holds the rings and their shadows
 */
export function pairLayout(rings, layout, scene, library, view = scene.views.pair) {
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
 * @returns {{position: number[], target: number[], distance: number, fieldOfView: number, near: number, far: number,
 *   reach: number, radius: number, frame: number[]}} `reach` is half of what the picture shows
 *   from top to bottom at the target; `radius` how far the box reaches from its middle;
 *   `frame` the share of the picture that the box times the margin takes, across and down:
 *   one of the two is 1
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
  // What the fitted box takes of the picture: a still is cut to this frame (section 2).
  const frame = [0, 0];
  for (const x of [box.min[0], box.max[0]]) {
    for (const y of [box.min[1], box.max[1]]) {
      for (const z of [box.min[2], box.max[2]]) {
        const corner = [(x - target[0]) * margin, (y - target[1]) * margin, (z - target[2]) * margin];
        const dot = (axis) => corner[0] * axis[0] + corner[1] * axis[1] + corner[2] * axis[2];
        const depth = distance - dot(away);
        frame[0] = Math.max(frame[0], Math.abs(dot(right)) / (depth * tanSide));
        frame[1] = Math.max(frame[1], Math.abs(dot(above)) / (depth * tanUp));
      }
    }
  }
  return {
    position: target.map((value, k) => value + away[k] * distance),
    target,
    distance,
    reach: distance * tanUp,
    radius,
    frame,
    fieldOfView,
    // Round the box however the pair is turned, with room to spare.
    near: Math.max(distance / 100, distance - 1.5 * radius),
    far: distance + 1.5 * radius,
  };
}

/** The eight corners of a box, each moved away from a middle by a factor. */
function cornersOf(box, middle, margin) {
  const corners = [];
  for (const x of [box.min[0], box.max[0]]) {
    for (const y of [box.min[1], box.max[1]]) {
      for (const z of [box.min[2], box.max[2]]) {
        corners.push([middle[0] + (x - middle[0]) * margin, middle[1] + (y - middle[1]) * margin, middle[2] + (z - middle[2]) * margin]);
      }
    }
  }
  return corners;
}

/**
 * Where the camera stands to show several boxes that lie at different depths, each with
 * its own corners: what they take of the picture is brought to its middle, and the
 * camera stands at the distance at which they, times the margin, just fit. One box round
 * them all would hold a great deal of empty room, and push the camera far back.
 * @param {{min: number[], max: number[]}[]} boxes
 * @param {number[]} focus the point whose depth the aim is taken at: the chosen ring's middle
 * @param {{fieldOfView: number, elevation: number, margin: number, aspect: number}} view
 * @returns {{target: number[], reach: number, radius: number, frame: number[]}} the target
 *   lies in the middle of the picture, as deep as the focus
 */
export function fitCameraToBoxes(boxes, focus, { fieldOfView, elevation, margin, aspect }) {
  const whole = emptyBox();
  for (const box of boxes) grow(whole, box.min, box.max);
  const middle = [0, 1, 2].map((k) => (whole.min[k] + whole.max[k]) / 2);
  const up = elevation * RAD;
  const away = [0, Math.sin(up), Math.cos(up)];
  const right = [1, 0, 0];
  const above = [0, Math.cos(up), -Math.sin(up)];
  const dot = (p, axis) => p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2];
  // Every corner in the camera's own directions: across, up the picture, and towards the camera.
  const corners = boxes.flatMap((box) => cornersOf(box, middle, margin)).map((p) => [dot(p, right), dot(p, above), dot(p, away)]);
  const tanUp = Math.tan((fieldOfView / 2) * RAD);
  const tan = [tanUp * aspect, tanUp];
  const nearest = Math.max(...corners.map((corner) => corner[2]));

  /** With the camera this far back: where it stands across and up so the corners lie evenly round the middle, and what they take. */
  const centred = (depth) => {
    const at = [0, 0];
    const takes = [0, 0];
    for (let k = 0; k < 2; k++) {
      const spread = (shift) => {
        let low = Infinity;
        let high = -Infinity;
        for (const corner of corners) {
          const value = (corner[k] - shift) / (depth - corner[2]);
          low = Math.min(low, value);
          high = Math.max(high, value);
        }
        return [low, high];
      };
      // Moving the camera one way moves every corner the other way: halve the range until both sides are equal.
      let from = Math.min(...corners.map((corner) => corner[k]));
      let to = Math.max(...corners.map((corner) => corner[k]));
      for (let step = 0; step < 60; step++) {
        const shift = (from + to) / 2;
        const [low, high] = spread(shift);
        if (high + low > 0) from = shift;
        else to = shift;
      }
      at[k] = (from + to) / 2;
      takes[k] = spread(at[k])[1] / tan[k];
    }
    return { at, takes };
  };

  // Further back everything takes less: halve the range until the larger of the two is the whole picture.
  const size = Math.max(...[0, 1, 2].map((k) => whole.max[k] - whole.min[k])) * margin;
  let close = nearest + 1e-6;
  let far = nearest + (100 * size) / Math.min(tan[0], tan[1]);
  for (let step = 0; step < 60; step++) {
    const depth = (close + far) / 2;
    if (Math.max(...centred(depth).takes) > 1) close = depth;
    else far = depth;
  }
  const depth = (close + far) / 2;
  const { at, takes } = centred(depth);
  const distance = depth - dot(focus, away);
  const camera = [0, 1, 2].map((k) => right[k] * at[0] + above[k] * at[1] + away[k] * depth);
  const target = camera.map((value, k) => value - away[k] * distance);
  const radius = Math.max(...boxes.flatMap((box) => cornersOf(box, middle, 1)).map((p) => Math.hypot(p[0] - target[0], p[1] - target[1], p[2] - target[2])));
  return { target, reach: distance * tanUp, radius, frame: takes };
}

// ── Views ───────────────────────────────────────────────────────────────────
// A shot is everything a picture needs: which rings stand where, and where the camera is.
//
// A figure is one ring as it shows: `ring` is its number in the list, `twin` marks its
// second showing (Real size shows every ring from the front and from the side),
// `position` is its middle, `turn` its turn about the vertical axis in radians, `lying`
// whether it lies on its side instead of standing, `cut` whether it is cut open, and
// `patches` its shadows, or null where it has none.
//
// An aim is the camera without a picture size: `kind` is 'perspective' or 'parallel';
// it looks at `target` from `round` degrees to the side and `up` degrees above the
// horizon; `reach` is half of what the picture shows from top to bottom at the target, in
// millimetres; `radius` is how far from the target the things on show reach.

/**
 * @typedef {{ring: number, twin: boolean, position: number[], turn: number, lying?: boolean,
 *   outer: number, cut: boolean, patches: object[] | null}} Figure
 * @typedef {{kind: 'perspective'|'parallel', target: number[], round: number, up: number,
 *   fieldOfView: number, reach: number, radius: number}} Aim
 * @typedef {{figures: Figure[], aim: Aim, frame: number[], size?: number[]}} Shot
 */

const figureOf = (placed, ring, extra = {}) => ({
  ring, twin: false, position: placed.position, turn: placed.turn, outer: placed.outer, cut: false, patches: placed.patches, ...extra,
});

/** The aim that fitCamera's answer stands for. */
const aimOf = (fitted, view, round = 0) => ({
  kind: 'perspective', target: fitted.target, round, up: view.elevation, fieldOfView: fitted.fieldOfView, reach: fitted.reach, radius: fitted.radius,
});

/** The camera of the pair, or of a view that stands as the pair does, fitted to a box. */
function pairShot(placed, margin, aspect, scene, view = scene.views.pair) {
  const fitted = fitCamera(placed.box, { fieldOfView: view.fieldOfView, elevation: view.elevation, margin, aspect });
  return { figures: placed.rings.map((ring, index) => figureOf(ring, index)), aim: aimOf(fitted, view), frame: fitted.frame };
}

/** The pair turned further, so that the outside of both rings shows (section 34). */
function detailsShot(rings, layout, aspect, scene, library) {
  const view = { ...scene.views.pair, ...scene.views.details };
  return pairShot(pairLayout(rings, layout, scene, library, view), view.margin[layout], aspect, scene, view);
}

/** The chosen ring in front, turned this far, the other behind it and to the left, both whole in the picture. */
function eachShot(rings, front, frontTurn, layout, aspect, scene, library) {
  const pair = scene.views.pair;
  const view = scene.views.each;
  const placed = rings.map((ring, index) => {
    const turn = (index === front ? frontTurn : view.turn) * RAD;
    const reach = reachOf(ring, turn, library);
    // The other ring stands behind the chosen one and to its left.
    const position = index === front ? [0, reach.outer, 0] : [-view.left, reach.outer, -view.behind];
    return { position, turn, ...reach, patches: patchesOf(reach.outer, ring.width, scene.shadows) };
  });
  // The camera of the pair, at the distance at which both rings fit (D129).
  const boxes = placed.map((ring) => {
    const own = emptyBox();
    growByRing(own, ring);
    return own;
  });
  const fitted = fitCameraToBoxes(boxes, placed[front].position, { fieldOfView: pair.fieldOfView, elevation: pair.elevation, margin: pair.margin[layout], aspect });
  return {
    figures: placed.map((ring, index) => figureOf(ring, index)),
    aim: { kind: 'perspective', target: fitted.target, round: 0, up: pair.elevation, fieldOfView: pair.fieldOfView, reach: fitted.reach, radius: fitted.radius },
    frame: fitted.frame,
  };
}

/**
 * One ring cut open: half of it kept, the cut faces at the top and the bottom. The camera
 * is aimed at the cut face at the top, and the band's width takes `share` of the picture's width.
 * The ring stands half a turn round, so that what is left in its cross-section shows at the left (section 32).
 */
function cutShot(ring, index, view, share, aspect) {
  const outer = ring.diameter / 2 + ring.thickness;
  const round = view.round;
  // The band's width as the camera sees it, from this far round to the side.
  const seen = ring.width * Math.abs(Math.sin(round * RAD));
  return {
    figures: [{ ring: index, twin: false, position: [0, outer, 0], turn: Math.PI, outer, cut: true, patches: null }],
    aim: {
      kind: 'perspective',
      // The middle of the cut face at the top: halfway through the metal, above the ring's middle.
      target: [0, outer + ring.diameter / 2 + ring.thickness / 2, 0],
      round,
      up: view.up,
      fieldOfView: view.fieldOfView,
      reach: seen / share / aspect / 2,
      radius: 2 * outer + ring.width,
    },
    frame: [1, 1],
  };
}

/**
 * One ring lying down, seen from outside and close by. The camera looks at the middle of the
 * band, where it is nearest, and so many millimetres of it fit across the picture, or down it
 * where the picture is low. On a wide band it looks lower: the lower edge stays in the picture.
 */
function detailCardShot(ring, view, aspect) {
  const outer = ring.diameter / 2 + ring.thickness;
  return {
    figures: [{ ring: 0, twin: false, position: [0, ring.width / 2, 0], turn: 0, lying: true, outer, cut: false, patches: null }],
    aim: {
      kind: 'perspective',
      target: [0, Math.min(ring.width / 2, view.highest), outer],
      round: view.round,
      up: view.up,
      fieldOfView: view.fieldOfView,
      reach: Math.max(view.across / aspect, view.down) / 2,
      radius: 2 * outer + ring.width,
    },
    frame: [1, 1],
  };
}

/**
 * Real size: every ring from the front and from the side, flat. Side by side on a laptop,
 * each ring on its own row on a phone. True to size, nothing can be made to fit: a row that is
 * too wide for the picture becomes two, and where those leave no room for the words above and
 * below them only the chosen ring shows. A parallel camera, level with the rings.
 */
function realShot(rings, chosen, layout, pixelsPerMm, width, height, scene) {
  const view = scene.views.real;
  const all = rings.map((ring, index) => index);
  const outerOf = (ring) => ring.diameter / 2 + ring.thickness;
  const rowHeight = (row) => 2 * Math.max(...row.map((index) => outerOf(rings[index])));
  const rowWidth = (row) => row.reduce((sum, index) => sum + 2 * outerOf(rings[index]) + view.gap + rings[index].width, 0) + view.between * (row.length - 1);
  const heightOf = (list) => list.reduce((sum, row) => sum + rowHeight(row), 0) + view.rows * (list.length - 1);
  let rows = [all];
  if (layout === 'phone' || rowWidth(all) * pixelsPerMm > width) rows = all.map((index) => [index]);
  if (rows.length > 1 && heightOf(rows) * pixelsPerMm > height - view.clear) rows = [[chosen]];
  const wholeHeight = heightOf(rows);
  const figures = [];
  let top = wholeHeight / 2;
  for (const row of rows) {
    const y = top - rowHeight(row) / 2;
    let x = -rowWidth(row) / 2;
    for (const index of row) {
      const ring = rings[index];
      const outer = outerOf(ring);
      figures.push({ ring: index, twin: false, position: [x + outer, y, 0], turn: 0, outer, cut: false, patches: null });
      x += 2 * outer + view.gap;
      // From the side: a quarter turn, so the band's width lies across the picture.
      figures.push({ ring: index, twin: true, position: [x + ring.width / 2, y, 0], turn: Math.PI / 2, outer, cut: false, patches: null });
      x += ring.width + view.between;
    }
    top -= rowHeight(row) + view.rows;
  }
  const wholeWidth = Math.max(...rows.map(rowWidth));
  return {
    figures,
    aim: { kind: 'parallel', target: [0, 0, 0], round: 0, up: 0, fieldOfView: 0, reach: height / pixelsPerMm / 2, radius: Math.hypot(wholeWidth, wholeHeight) },
    frame: [1, 1],
    size: [wholeWidth, wholeHeight],
  };
}

/** One ring from the front or from the side, for the sheet: a parallel camera, the picture a little larger than the ring. */
function printShot(ring, index, side, scene) {
  const outer = ring.diameter / 2 + ring.thickness;
  const { pad } = scene.views.real;
  const size = [(side ? ring.width : 2 * outer) + 2 * pad, 2 * outer + 2 * pad];
  return {
    figures: [{ ring: index, twin: false, position: [0, 0, 0], turn: side ? Math.PI / 2 : 0, outer, cut: false, patches: null }],
    aim: { kind: 'parallel', target: [0, 0, 0], round: 0, up: 0, fieldOfView: 0, reach: size[1] / 2, radius: 2 * outer + ring.width },
    frame: [1, 1],
    size,
  };
}

/**
 * The shot of a view (the tables of views in sections 17 and 34).
 * @param {'pair'|'details'|'each'|'eachDetails'|'cut'|'real'|'designCard'|'metalRow'|'shapeCard'|'detailCard'|'front'|'side'} name
 *   `eachDetails` is Each ring while its row Details is open: the outside of the chosen ring shows
 * @param {{rings: import('../core/profile.js').Ring[], front?: number, layout: 'laptop'|'phone',
 *   aspect: number, pixelsPerMm?: number, height?: number}} options `rings` holds one or two,
 *   ring A first; `front` is the chosen ring; `aspect` the picture's width over its height;
 *   Real size also takes the screen's pixels per millimetre and the picture's height in pixels
 * @param {object} scene library/scene.json
 * @returns {Shot} `frame` is the share of the picture, across and down, that the fitted
 *   box takes; `size` the millimetres a flat view shows, across and down
 */
export function composeView(name, { rings, front = 0, layout, aspect, pixelsPerMm, height }, scene, library) {
  const views = scene.views;
  const chosen = Math.min(front, rings.length - 1);
  switch (name) {
    case 'pair':
      return pairShot(pairLayout(rings, layout, scene, library), views.pair.margin[layout], aspect, scene);
    case 'details':
      return detailsShot(rings, layout, aspect, scene, library);
    case 'designCard':
      return pairShot(pairLayout(rings, 'laptop', scene, library), views.designCard.margin, aspect, scene);
    case 'metalRow': {
      const turn = views.metalRow.turn * RAD;
      const reach = reachOf(rings[0], turn, library);
      const placed = { position: [0, reach.outer, 0], turn, ...reach, patches: patchesOf(reach.outer, rings[0].width, scene.shadows) };
      const box = emptyBox();
      growByRing(box, placed);
      return pairShot({ rings: [placed], box }, views.metalRow.margin, aspect, scene);
    }
    case 'each':
    case 'eachDetails':
      return rings.length === 1
        ? pairShot(pairLayout(rings, layout, scene, library), views.pair.margin[layout], aspect, scene)
        : eachShot(rings, chosen, (name === 'each' ? views.each : views.details).turn, layout, aspect, scene, library);
    case 'cut':
      return cutShot(rings[chosen], chosen, views.cut, views.cut.bandShare[layout], aspect);
    case 'shapeCard':
      return cutShot(rings[0], 0, views.shapeCard, 1 / views.shapeCard.bandWidthsAcross, aspect);
    case 'detailCard':
      return detailCardShot(rings[0], views.detailCard, aspect);
    case 'real':
      return realShot(rings, chosen, layout, pixelsPerMm, height * aspect, height, scene);
    case 'front':
    case 'side':
      return printShot(rings[chosen], chosen, name === 'side', scene);
    default:
      throw new RangeError(`Unknown view: ${name}`);
  }
}

// ── The camera of an aim ────────────────────────────────────────────────────

/** How the user has moved the picture: `turn` in radians, `raise` in degrees, `zoom` as a factor. */
export const ownPose = () => ({ turn: 0, raise: 0, zoom: 1 });

export const isOwnPose = (pose) => pose.turn === 0 && pose.raise === 0 && pose.zoom === 1;

/**
 * The limits of section 9 on a pose: the camera stays between the lowest and the highest
 * angle above the floor, and the zoom within its two ends. A view that itself looks from
 * outside those angles (Real size, level with the ring) can be left, not returned to.
 * @param {{turn: number, raise: number, zoom: number}} pose
 * @param {Aim} aim
 * @param {{elevation: {min: number, max: number}, zoom: {min: number, max: number}}} motion
 */
export function limitPose(pose, aim, motion) {
  const least = Math.min(motion.elevation.min, aim.up) - aim.up;
  const most = Math.max(motion.elevation.max, aim.up) - aim.up;
  return {
    turn: pose.turn,
    raise: Math.min(most, Math.max(least, pose.raise)),
    zoom: Math.min(motion.zoom.max, Math.max(motion.zoom.min, pose.zoom)),
  };
}

/**
 * Where the camera stands for an aim, once the user has raised it and zoomed.
 * @param {Aim} aim
 * @param {{raise: number, zoom: number}} pose
 * @returns {{kind: string, position: number[], target: number[], fieldOfView: number,
 *   halfHeight: number, distance: number, near: number, far: number}} `halfHeight` is half
 *   of what a parallel camera shows from top to bottom
 */
export function cameraOf(aim, pose = ownPose()) {
  const up = (aim.up + pose.raise) * RAD;
  const side = aim.round * RAD;
  const reach = aim.reach / pose.zoom;
  const away = [Math.sin(side) * Math.cos(up), Math.sin(up), Math.cos(side) * Math.cos(up)];
  // A parallel camera shows the same from any distance: it stands clear of everything.
  const distance = aim.kind === 'parallel' ? 2 * aim.radius + 1 : reach / Math.tan((aim.fieldOfView / 2) * RAD);
  return {
    kind: aim.kind,
    position: aim.target.map((value, k) => value + away[k] * distance),
    target: aim.target,
    fieldOfView: aim.fieldOfView,
    halfHeight: reach,
    distance,
    near: Math.max(distance / 100, distance - 1.5 * aim.radius),
    far: distance + 1.5 * aim.radius,
  };
}

// ── Moving ──────────────────────────────────────────────────────────────────

/** Slow at both ends: the share of a move that is done at the share t of its time. */
export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

const mix = (a, b, t) => a + (b - a) * t;

/**
 * The aim at the share t of a move from one aim to another. The size of the picture
 * changes by equal factors in equal times, so a move between a wide and a narrow angle of
 * view does not swing.
 */
export function mixAims(from, to, t) {
  return {
    kind: to.kind,
    target: to.target.map((value, k) => mix(from.target[k], value, t)),
    round: mix(from.round, to.round, t),
    up: mix(from.up, to.up, t),
    fieldOfView: mix(from.fieldOfView, to.fieldOfView, t),
    reach: from.reach * (to.reach / from.reach) ** t,
    radius: Math.max(from.radius, to.radius),
  };
}

/** The figures at the share t of a move: a ring that both shots show moves, another is where it ends. */
export function mixFigures(from, to, t) {
  return to.map((figure) => {
    const before = from.find((other) => other.ring === figure.ring && other.twin === figure.twin);
    if (!before) return figure;
    return {
      ...figure,
      position: figure.position.map((value, k) => mix(before.position[k], value, t)),
      turn: mix(before.turn, figure.turn, t),
      outer: mix(before.outer, figure.outer, t),
    };
  });
}

export const mixPoses = (from, to, t) => ({ turn: mix(from.turn, to.turn, t), raise: mix(from.raise, to.raise, t), zoom: from.zoom * (to.zoom / from.zoom) ** t });

/**
 * The idle sway of section 9: so many degrees each way, once in a period, for a while.
 * @param {number} seconds since the sway began
 * @param {{sway: number, period: number, stopAfter: number}} idle the `motion.idle` of library/scene.json
 * @returns {number | null} the turn in degrees, or null once the sway has ended
 */
export function swayAt(seconds, idle) {
  if (seconds >= idle.stopAfter) return null;
  return idle.sway * Math.sin((2 * Math.PI * seconds) / idle.period);
}
