// The small stage of the Ring guide (docs/design/ring-guide.md, section 9): it draws the scene of an article. It is made of
// the parts of the app's own stage, and has what that one has no place for: a tube, a line, a row of rings.
//
// A scene is a module of its own, guide/scenes/<id>.js, that imports nothing. It gets this stage and gives back what it shows:
//
//   export async function build(stage, figures) {
//     const ring = stage.ring({ metal: 'gold-yellow-18k', width: 4 });
//     return {
//       show(position) { ring.body.rotation.y = position === 'side' ? 1.2 : 0; },
//       labels: [{ name: 'gold', at: ring.at(0.25, { out: 2 }), side: 'right' }],
//     };
//   }
//
// Millimetres, with the floor at y = 0: x runs to the right, y up and z to the reader. `show` says how things stand in a
// position, and nothing about the way there: the same position always gives the same picture. The stage makes the way. What
// moved, moves; what changed otherwise fades; with "reduce motion", and on a slider, the next picture is there at once. It
// draws only while something changes. The camera stands still: far enough to hold everything that stands there in any position.

import * as three from '../vendor/three-r188/three.module.js';
import { buildBand, buildPicture } from '../core/band.js';
import { startValues } from '../core/design.js';
import { pictureRing } from '../core/details.js';
import { drawGrain } from '../core/grain.js';
import { LIBRARY_FILES, PLACES, findDesign, findFinish, findMetal, findProfile, standardDetail, standardProfile } from '../core/library.js';
import { sizeIn } from '../core/sizes.js';
import { suggestThickness } from '../core/suggest.js';
import { SHIFTS, createBlender, createFader } from '../render/blend.js';
import { createCutFaces } from '../render/cutface.js';
import { createMaterials } from '../render/materials.js';
import { viewportOf } from '../render/quality.js';
import { createShadows } from '../render/shadows.js';
import { bakeTents } from '../render/tent.js';

/** What the core takes for a ring; the rest of the library is of no use here. */
const FILES = ['rules', 'profiles', 'metals', 'finishes', 'details', 'designs', 'sizes'];

/** Starting values. How long a picture takes to go over into the next, in seconds. */
const TIME = { fade: 0.35, move: 0.7 };
/** A line, in pixels of the page: how thick it is, and of a dotted one how long a dot is and how far they stand apart. */
const LINE = { thick: 1.5, dot: 2, every: 6 };
/** How a scene names a metal that the app has no rings of. */
const COLOUR = /^#[0-9a-f]{6}$/i;
/** The camera where a scene says nothing: that of the app's pair, with a little room at every side. */
const LOOK = { up: 13, round: 0, lens: 20, room: { top: 0.06, right: 0.06, bottom: 0.06, left: 0.06 }, hold: null };
/** The steps round a ring in parts: a quarter of a percent each. */
const STEPS = 400;
/** So much of a shadow can be seen; further out it is too faint. */
const SEEN = 0.75;
/** From this width on a shadow grows no faster than what throws it: a tube is no wide ring. */
const WIDEST = 10;

const RAD = Math.PI / 180;

// ── Where the camera stands ─────────────────────────────────────────────────

/**
 * Where the camera stands so that these points just fill the picture, but for the room that stays free at its sides.
 * @param {number[][]} points
 * @param {{ up: number, round: number, lens: number, room: { top: number, right: number, bottom: number, left: number } }} look
 *   in degrees: how high above the horizon it stands, how far to the right, and what it takes in from top to bottom;
 *   `room` is in shares of the picture
 * @param {number} aspect the width of the picture over its height
 * @returns {{ position: number[], away: number[], distance: number }} `away` points from the things to the camera, and
 *   `distance` is how far from it the middle of the things lies
 */
export function cameraFor(points, { up, round, lens, room }, aspect) {
  const [sinUp, cosUp, sinSide, cosSide] = [Math.sin(up * RAD), Math.cos(up * RAD), Math.sin(round * RAD), Math.cos(round * RAD)];
  const away = [sinSide * cosUp, sinUp, cosSide * cosUp];
  const tall = Math.tan((lens / 2) * RAD);
  const along = (axis) => points.map((point) => point[0] * axis[0] + point[1] * axis[1] + point[2] * axis[2]);
  const [least, most] = [Math.min, Math.max].map((pick) => (values) => values.reduce((one, other) => pick(one, other)));
  const depths = along(away);
  // Of a point at the depth z, with the camera at d, the edge of the picture lies (d − z) × tan × edge from its middle. So for
  // each edge one point decides, whatever d is.
  const sides = [
    { axis: [cosSide, 0, -sinSide], tan: tall * aspect, from: 2 * room.left - 1, to: 1 - 2 * room.right },
    { axis: [-sinSide * sinUp, cosUp, -cosSide * sinUp], tan: tall, from: 2 * room.bottom - 1, to: 1 - 2 * room.top },
  ].map((side) => {
    const places = along(side.axis);
    return {
      ...side,
      low: least(places.map((place, k) => place + side.from * side.tan * depths[k])),
      high: most(places.map((place, k) => place + side.to * side.tan * depths[k])),
    };
  });
  const depth = most(sides.map(({ tan, from, to, low, high }) => (high - low) / ((to - from) * tan)));
  const position = away.map((value) => value * depth);
  for (const { axis, tan, from, to, low, high } of sides) {
    // As much to spare at the one edge as at the other.
    const middle = (low + high - (from + to) * tan * depth) / 2;
    axis.forEach((value, k) => { position[k] += value * middle; });
  }
  return { position, away, distance: depth - (least(depths) + most(depths)) / 2 };
}

// ── A ring in parts ─────────────────────────────────────────────────────────

/**
 * Which steps of a mesh the parts of a ring take. A share runs clockwise from the top, as the reader sees it. The steps run
 * the other way, and begin at the right.
 * @param {number[]} shares one after the other
 * @param {number} around the steps round the ring
 * @returns {number[][][]} for each part the runs of steps, `[from, to]`: two for a part that lies over the right side
 */
export function stepsOf(shares, around) {
  let done = 0;
  return shares.map((share) => {
    const to = around / 4 - Math.round(done * around);
    done += share;
    const from = around / 4 - Math.round(done * around);
    const runs = from >= 0 ? [[from, to]] : to <= 0 ? [[from + around, to + around]] : [[from + around, around], [0, to]];
    return runs.filter(([first, last]) => last > first);
  });
}

// ── A line ──────────────────────────────────────────────────────────────────

// A ribbon that lies along its points and keeps its thickness on screen. The graphics card draws lines of a single pixel.
const LINE_VERTEX = /* glsl */ `
  attribute vec3 before;
  attribute vec3 after;
  attribute float side;
  attribute float run;
  uniform vec2 pixels;
  uniform float thick;
  varying float vRun;
  vec2 seen(vec3 point) {
    vec4 place = projectionMatrix * modelViewMatrix * vec4(point, 1.0);
    return place.xy / place.w * pixels;
  }
  void main() {
    vec2 way = normalize(seen(after) - seen(before));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position.xy += vec2(-way.y, way.x) * side * thick / pixels * gl_Position.w;
    vRun = run;
  }
`;

// The colour is written as it is, past the tone curve: a line is drawn on the picture, it is not in the light.
const LINE_FRAGMENT = /* glsl */ `
  uniform vec3 colour;
  uniform vec2 dots;
  varying float vRun;
  void main() {
    if (dots.y > 0.0 && mod(vRun, dots.y) > dots.x) discard;
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

// ── The world of a scene ────────────────────────────────────────────────────

/**
 * What a ring looks like. What is not named is that of the starting design `design`, by itself Classic. Without `thickness`
 * a ring of another `width` or `profile` has the thickness that the app suggests. Of `edges`, `middle` and `surface` only the
 * `type` has to be there.
 * @typedef {{ design?: string, profile?: string | object, width?: number, thickness?: number, diameter?: number, metal?: string,
 *   edges?: object, middle?: object, surface?: object, open?: [number, number] | null, fine?: boolean, shadow?: boolean }} Look
 *   `diameter` is the inside; `open` is the part that is kept of a ring cut open, as shares of the circle clockwise from the
 *   top; `fine: false` is for a ring that is small in the picture, one of many
 */

/**
 * @typedef {{
 *   body: three.Group, shape: object, set: (changes: Look) => Ring,
 *   parts: (parts: { share: number, material: object }[] | null) => Ring,
 *   at: (share: number, place?: { out?: number, along?: number }) => number[], middle: () => number[],
 * }} Ring
 *   `body` is where it stands: move it with `body.position.x` and `.z`, turn it with `body.rotation.y`, hide it with
 *   `body.visible`. Its shadow goes with it. `shape` has its measures as they came out. `parts` gives parts of the circle a
 *   material of their own, clockwise from the top. `at` is a point on the outside, that same way round, `out` millimetres
 *   from the metal and `along` the band from its back (-1) to its front (1)
 */

/**
 * @typedef {{
 *   three: object, library: object, world: three.Scene,
 *   ring: (look?: Look) => Ring,
 *   line: (points: number[][], how?: { dotted?: boolean, thick?: number, colour?: string }) => { body: three.Mesh, through: (points: number[][]) => void },
 *   shadow: (along: number, across: number) => three.Group,
 *   metal: (id: string, surface?: string) => object, plain: (colour: string, roughness?: number) => object,
 *   size: (diameter: number, system: 'nl'|'eu'|'us'|'uk') => string,
 *   look: (look: { up?: number, round?: number, lens?: number, room?: number | object, hold?: number[][] | null }) => void,
 * }} Stage what a scene gets. `world` is for objects of its own, made with `three`. `metal` and `plain` are what they can be
 *   made of: a metal of the app, with one of its surfaces, or something that is no metal. A metal that the app has no rings
 *   of goes by its colour, for a ring too: `metal('#D98C6A')` is much like copper. `shadow` lies under them, so long
 *   from left to right and from back to front. `size` is a ring size as the app shows it. `look` sets the camera: `up` and
 *   `round` in degrees, `room` as the share of the picture that stays free for labels, at every side or at `top`, `right`,
 *   `bottom` and `left`, and `hold` as the points that have to stay in view, where that is not simply everything
 */

/**
 * @typedef {{ name: string, at: number[] | null, side?: string, value?: number | string, unit?: string, small?: boolean, oneLine?: boolean }} Label
 *   the words of `label-<name>` at a point in space. They stand with their middle on it, or at a `side` of it: 'left',
 *   'right', 'above', 'below', or two of these. `value` stands large below the words: a figure, with its `unit`. A `small`
 *   one names a thing, the others are the title of what they stand on. A small one breaks at every space, unless it is to stay
 *   on `oneLine`: so three of them can stand under each other. Without `at` it is not there. `show` may change all but the name
 */

/**
 * The things of a scene, and the camera that holds them, without a graphics card.
 * @param {object} library the files of library/ that FILES names
 * @param {object} settings library/scene.json
 * @param {{ sharpest?: number, prepare?: (material: object) => Promise<unknown> }} [card] what the graphics card can do
 */
export function createWorld(library, settings, { sharpest = 1, prepare = async () => {} } = {}) {
  const world = new three.Scene();
  const camera = new three.PerspectiveCamera();
  // What things can be made of: the metals of the app, and the colours that this scene asks for.
  const known = { ...library, metals: [...library.metals] };
  const materials = createMaterials(known, settings, { grain: async (surface) => drawGrain(surface, library), sharpest, prepare });
  const shadows = createShadows(settings.shadows);
  const cutFaces = createCutFaces(settings.cut);
  const shapes = new Map(); // what a ring looks like → its mesh, and how many rings have it
  const plains = new Map();
  const rings = [];
  const lines = [];
  const surfaces = new Map(); // each surface in use → when it can be shown
  const look = { ...LOOK };
  const pixels = new three.Vector2(1, 1);
  const point = new three.Vector3();
  let held = false;
  let maps = {};
  let holds = [];

  // ── What things are made of ──

  function metal(id, surface = 'polished') {
    if (COLOUR.test(id) && !findMetal(known, id)) known.metals.push({ id, colour: new three.Color(id).toArray(), tent: 'warm' });
    if (!findMetal(known, id)) throw new RangeError(`The app has no metal "${id}": it has ${library.metals.map((each) => each.id).join(', ')}`);
    if (!findFinish(library, surface)) throw new RangeError(`The app has no surface "${surface}": it has ${library.finishes.map((each) => each.id).join(', ')}`);
    if (!surfaces.has(surface)) surfaces.set(surface, materials.ready(surface));
    return [materials.of(id, surface)].flat().at(-1);
  }

  function plain(colour, roughness = 0.62) {
    const key = `${colour} ${roughness}`;
    if (!plains.has(key)) plains.set(key, new three.MeshPhysicalMaterial({ color: new three.Color(colour), metalness: 0, roughness, envMap: maps.neutral ?? null, envMapIntensity: settings.renderer.environmentIntensity }));
    return plains.get(key);
  }

  function shadow(along, across) {
    const group = shadows.make();
    group.userData.isShadow = true;
    shadows.fit(group, [settings.shadows.wide, settings.shadows.contact].map((kind) => ({ ...kind, along: kind.along * (along / 2), across: kind.across * Math.min(across, WIDEST) + Math.max(0, across - WIDEST) })));
    return group;
  }

  // ── Rings ──

  /** The measures of a ring: those of a starting design with these over it. */
  function shapeOf({ design = library.designs.default, profile, width, thickness, diameter = library.sizes.average[0], ...own }) {
    if (!findDesign(library, design)) throw new RangeError(`The app has no starting design "${design}": it has ${library.designs.designs.map((each) => each.id).join(', ')}`);
    const { base } = startValues(library, design);
    if (typeof profile === 'string' && !findProfile(library, profile)) throw new RangeError(`The app has no shape "${profile}": it has ${library.profiles.map((each) => each.id).join(', ')}`);
    const shape = { ...base, diameter, width: width ?? base.width, profile: typeof profile === 'string' ? standardProfile(library, profile) : profile ?? base.profile };
    if (own.metal !== undefined) shape.metal = own.metal;
    // Of a choice a scene says what it wants, such as how wide a bevel is. The rest is as the app starts with it.
    for (const place of PLACES) if (own[place] !== undefined) shape[place] = { ...standardDetail(library, place, own[place].type), ...own[place] };
    shape.thickness = thickness ?? (width === undefined && profile === undefined ? base.thickness : suggestThickness(shape.profile.type, shape.width, library));
    return shape;
  }

  /** The mesh of a ring as three.js takes it. The caps of a ring cut open are drawn apart, as a drawing. */
  function meshOf(shape, { detail, shares, open }) {
    if (shares && open) throw new RangeError('A ring stands there cut open or in parts, not both');
    const ring = pictureRing(shape, shape.diameter, library);
    // The core counts the circle from the right and anticlockwise.
    const arc = open && { from: 0.25 - open[1] + (open[1] > 0.25 ? 1 : 0), to: 0.25 - open[0] + (open[1] > 0.25 ? 1 : 0) };
    const mesh = shares ? buildBand(ring, detail, library, STEPS) : buildPicture(ring, detail, library, arc ?? undefined);
    if (shares && mesh.bumps) throw new RangeError('A ring with beads, hammering or sparkle cannot be shown in parts');
    const geometry = new three.BufferGeometry();
    geometry.setAttribute('position', new three.BufferAttribute(mesh.positions, 3));
    geometry.setAttribute('normal', new three.BufferAttribute(mesh.normals, 3));
    if (mesh.places) geometry.setAttribute('uv', new three.BufferAttribute(mesh.places, 2));
    geometry.setIndex(new three.BufferAttribute(mesh.indices, 1));
    const end = mesh.capStart ?? mesh.indices.length;
    geometry.setDrawRange(0, end);
    if (mesh.places) {
      geometry.addGroup(0, mesh.split, 0);
      geometry.addGroup(mesh.split, end - mesh.split, 1);
    } else if (shares) {
      // The triangles go round step by step, so a part is a run of them.
      const step = mesh.indices.length / mesh.around;
      stepsOf(shares, mesh.around).forEach((runs, part) => { for (const [from, to] of runs) geometry.addGroup(from * step, (to - from) * step, part); });
    }
    return { geometry, users: 0, mesh: arc && mesh, arc };
  }

  function leave(key) {
    const shape = shapes.get(key);
    if (!shape || (shape.users -= 1)) return;
    shape.geometry.dispose();
    shapes.delete(key);
  }

  function ring(asked = {}) {
    const wanted = {};
    const body = new three.Group();
    // Its axis lies along z, and the core's mesh rests on z = 0.
    const standing = new three.Group();
    const band = new three.Mesh();
    band.frustumCulled = false;
    const faces = cutFaces.make();
    faces.name = 'faces';
    standing.add(band, faces);
    body.add(standing);
    world.add(body);
    let patches = null;
    let parts = null;
    let key = null;

    /** Gives the ring its mesh and its material, as they have to be at this moment. */
    function dress() {
      const { shape } = each;
      const { metal: id, ...measures } = shape;
      const open = wanted.open ?? null;
      const like = { detail: held || wanted.fine === false ? 'drag' : 'rest', shares: parts?.map(({ share }) => share) ?? null, open };
      const next = JSON.stringify([measures, like]);
      if (next !== key) {
        if (!shapes.has(next)) shapes.set(next, meshOf(shape, like));
        const own = shapes.get(next);
        own.users += 1;
        leave(key);
        key = next;
        band.geometry = own.geometry;
        if (own.arc) cutFaces.fill(faces, own.mesh, [own.arc.from, own.arc.to]);
        faces.visible = Boolean(own.arc);
        standing.position.y = shape.diameter / 2 + shape.thickness;
        band.position.z = -shape.width / 2;
        faces.position.z = -shape.width / 2;
        if (patches) body.remove(patches);
        patches = wanted.shadow === false || open ? null : shadow(2 * standing.position.y, shape.width);
        if (patches) body.add(patches);
      }
      const surface = shape.surface.type;
      const found = metal(id, surface);
      band.material = parts ? parts.map(({ material }) => material) : band.geometry.getAttribute('uv') ? [metal(id), found] : metal(id);
    }

    const each = {
      body,
      shape: null,
      set(changes) {
        Object.assign(wanted, changes);
        each.shape = shapeOf(wanted);
        dress();
        return each;
      },
      parts(list) {
        const sum = (list ?? []).reduce((all, { share }) => all + share, 0);
        if (list && Math.abs(sum - 1) > 1e-6) throw new RangeError(`The parts of a ring add up to 1, not to ${sum}`);
        parts = list;
        dress();
        return each;
      },
      at(share, { out = 0, along = 0 } = {}) {
        const radius = standing.position.y + out;
        const turn = 2 * Math.PI * share;
        body.updateWorldMatrix(true, false);
        return body.localToWorld(point.set(radius * Math.sin(turn), standing.position.y + radius * Math.cos(turn), (along * each.shape.width) / 2)).toArray();
      },
      middle: () => each.at(0, { out: -standing.position.y }),
    };
    rings.push({ dress });
    return each.set(asked);
  }

  // ── Lines ──

  function line(points, { dotted = false, thick = LINE.thick, colour = settings.cut.outline } = {}) {
    const body = new three.Mesh(new three.BufferGeometry(), new three.ShaderMaterial({
      uniforms: { pixels: { value: pixels }, thick: { value: thick }, colour: { value: new three.Color(colour) }, dots: { value: dotted ? [LINE.dot, LINE.every] : [0, 0] } },
      vertexShader: LINE_VERTEX, fragmentShader: LINE_FRAGMENT, side: three.DoubleSide,
    }));
    body.frustumCulled = false;
    let own = [];
    function through(next) {
      if (next.length < 2) throw new RangeError('A line goes through two points at the least');
      own = next.map((each) => [...each]);
      const { geometry } = body;
      const twice = (list) => new three.Float32BufferAttribute(list.flatMap((each) => [...each, ...each]), 3);
      geometry.dispose();
      geometry.setAttribute('position', twice(own));
      geometry.setAttribute('before', twice(own.map((each, k) => own[k - 1] ?? each)));
      geometry.setAttribute('after', twice(own.map((each, k) => own[k + 1] ?? each)));
      geometry.setAttribute('side', new three.Float32BufferAttribute(own.flatMap(() => [1, -1]), 1));
      geometry.setAttribute('run', new three.Float32BufferAttribute(own.flatMap(() => [0, 0]), 1));
      geometry.setIndex(own.slice(1).flatMap((_, k) => [2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 2, 2 * k + 1, 2 * k + 3]));
      geometry.boundingBox = null;
    }
    through(points);
    world.add(body);
    /** How far along the line each point lies on screen: there the dots stand evenly, however near the camera is. */
    const measure = () => {
      const run = body.geometry.getAttribute('run');
      let [far, last] = [0, null];
      own.forEach((each, k) => {
        point.set(...each).applyMatrix4(body.matrixWorld).project(camera);
        const place = [(point.x * pixels.x) / 2, (point.y * pixels.y) / 2];
        far += last ? Math.hypot(place[0] - last[0], place[1] - last[1]) : 0;
        last = place;
        run.setX(2 * k, far);
        run.setX(2 * k + 1, far);
      });
      run.needsUpdate = true;
    };
    if (dotted) lines.push(measure);
    return { body, through };
  }

  // ── What the camera holds ──

  const isShown = (object) => { for (let at = object; at; at = at.parent) if (!at.visible) return false; return true; };

  /** The corners of everything that stands there now. */
  function corners() {
    const found = [];
    world.updateMatrixWorld(true);
    world.traverse((object) => {
      if (!object.geometry?.getAttribute('position') || !isShown(object)) return;
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      const { min, max } = object.geometry.boundingBox;
      const share = object.parent?.userData.isShadow ? SEEN : 1;
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) found.push(point.set(x * share, y * share, z * share).applyMatrix4(object.matrixWorld).toArray());
    });
    return found;
  }

  /** Everything as it stands now, and what it looks like. */
  function stateOf() {
    const state = new Map();
    const note = (object) => state.set(object, {
      position: object.position.clone(), quaternion: object.quaternion.clone(), scale: object.scale.clone(),
      isShown: isShown(object), looks: [object.geometry?.uuid, ...[object.material ?? []].flat().map((material) => material.uuid)].join(),
    });
    world.traverse(note);
    note(camera);
    return state;
  }

  return {
    world,
    camera,

    /** @type {Stage} */
    stage: {
      three, library, world, ring, line, metal, plain,
      shadow: (along, across) => { const group = shadow(along, across); world.add(group); return group; },
      size: (diameter, system) => sizeIn(diameter, system, library).text,
      look({ room, ...changes }) {
        Object.assign(look, changes);
        if (room !== undefined) look.room = typeof room === 'number' ? { top: room, right: room, bottom: room, left: room } : { ...look.room, ...room };
      },
    },

    /** Resolves once every surface that a ring has can be shown. */
    ready: () => Promise.all(surfaces.values()),

    /** Hands over the light of the tents. */
    setMaps(next) {
      maps = next;
      materials.setMaps(maps);
      for (const material of plains.values()) { material.envMap = maps.neutral; material.needsUpdate = true; }
    },

    /** Puts things as `show` says. While the hand holds the slider the rings get a lighter mesh, and the fine one after it. */
    put(show, isHeld = false) {
      held = isHeld;
      show();
      if (!held) for (const { dress } of rings) dress();
    },

    /**
     * Goes by every position and notes what stands there, so that the camera can hold all of it. A slider has many, so it
     * does that with light meshes: the next `put` gives the rings what they need.
     */
    hold(positions, show) {
      holds = [];
      held = true;
      for (const position of positions) {
        show(position);
        holds.push(...corners());
      }
    },

    /**
     * Aims the camera for a picture of this shape.
     * @param {number} aspect
     * @param {{ width: number, height: number, ratio: number }} [size] of the picture, in pixels of the page, and how many of the screen each has
     */
    aim(aspect, { width, height, ratio } = { width: aspect, height: 1, ratio: 1 }) {
      const points = look.hold ?? holds;
      if (!points.length) throw new Error('There is nothing in this scene to look at');
      const view = cameraFor(points, look, aspect);
      camera.fov = look.lens;
      camera.aspect = aspect;
      const depth = view.position.reduce((sum, value, k) => sum + value * view.away[k], 0);
      camera.near = depth / 100;
      camera.far = depth * 10;
      camera.position.set(...view.position);
      camera.lookAt(...view.position.map((value, k) => value - view.away[k]));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      world.updateMatrixWorld(true);
      pixels.set(width, height);
      cutFaces.scale((2 * view.distance * Math.tan((look.lens / 2) * RAD)) / (height * ratio), ratio);
      for (const measure of lines) measure();
      return view;
    },

    /** Where labels stand in the picture: `x` from its left and `y` from its top, as shares of its sides. */
    places: (labels) => labels.map(({ at, ...label }) => {
      if (!at) return { ...label, x: null, y: null };
      point.set(...at).project(camera);
      return { ...label, x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
    }),

    stateOf,

    /**
     * The way from an earlier state to how things stand now, or null when nothing on show has changed.
     * @returns {{ moves: boolean, fades: boolean, go: (share: number) => void } | null} `go` puts everything that moved at
     *   a share of its way: 1 is where it belongs
     */
    wayFrom(before) {
      const now = stateOf();
      const moved = [];
      let fades = [...before].some(([object, from]) => from.isShown && !now.has(object));
      for (const [object, to] of now) {
        const from = before.get(object);
        if (object !== camera && !to.isShown && !from?.isShown) continue;
        if (!from || from.isShown !== to.isShown || from.looks !== to.looks) fades = true;
        if (from && (object === camera || to.isShown) && !(from.position.equals(to.position) && from.quaternion.equals(to.quaternion) && from.scale.equals(to.scale))) moved.push({ object, from, to });
      }
      if (!fades && !moved.length) return null;
      return {
        moves: moved.length > 0,
        fades,
        go(share) {
          for (const { object, from, to } of moved) {
            object.position.lerpVectors(from.position, to.position, share);
            object.quaternion.slerpQuaternions(from.quaternion, to.quaternion, share);
            object.scale.lerpVectors(from.scale, to.scale, share);
            if (share === 1) for (const key of ['position', 'quaternion', 'scale']) object[key].copy(to[key]);
          }
          if (moved.some(({ object }) => object === camera)) camera.updateMatrixWorld(true);
        },
      };
    },

    dispose() {
      for (const { geometry } of shapes.values()) geometry.dispose();
      for (const material of plains.values()) material.dispose();
      materials.dispose();
      shadows.dispose();
      cutFaces.dispose();
    },
  };
}

// ── The scene on a canvas ───────────────────────────────────────────────────

async function load(name) {
  const address = new URL(`../library/${name}`, import.meta.url);
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`${address} answers ${answer.status}`);
  return answer.json();
}

/** Slow at both ends. */
const ease = (share) => share * share * (3 - 2 * share);

/**
 * Opens a scene on a canvas. Nothing is drawn before it has a size.
 * @param {{ canvas: HTMLCanvasElement, context?: WebGL2RenderingContext, build: (stage: Stage, figures: object) => Promise<object>,
 *   figures: Record<string, number>, positions: (string | number)[], onEnd?: (error: Error) => void }} options `positions` are all
 *   that the control knows, on a slider every step; `onEnd` hears that the scene cannot go on
 */
export async function openScene({ canvas, context, build, figures, positions, onEnd = () => {} }) {
  const [settings, ...files] = await Promise.all(['scene.json', ...FILES.map((key) => LIBRARY_FILES[key])].map(load));
  const library = Object.fromEntries(FILES.map((key, index) => [key, files[index]]));
  const renderer = new three.WebGLRenderer({ canvas, context, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = three.NeutralToneMapping;
  renderer.toneMappingExposure = settings.renderer.exposure;
  renderer.setClearColor(0x000000, 0);
  const own = createWorld(library, settings, { sharpest: renderer.capabilities.getMaxAnisotropy() });
  const { world, camera } = own;
  const tents = bakeTents(renderer, settings);
  own.setMaps(tents.maps);
  const blender = createBlender(renderer);
  const fader = createFader(renderer);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const buffer = new three.Vector2();
  const waiting = []; // who waits for the picture at rest
  const wanted = blender ? SHIFTS.length : 1; // the frames of a picture at rest

  let size = null;
  let labels = [];
  let way = null; // what is on its way: { began, moves, fades, go, share }, with how far the fade is
  let held = false;
  let frames = 0; // in the picture on the canvas
  let blended = 0; // and how many of them the blender has
  let asked = false;
  let isClosed = false;

  const scene = await build(own.stage, figures);
  if (typeof scene?.show !== 'function') throw new Error('build() of the scene gives back an object with show(position)');
  // Which labels have a value in some position: these keep room for it in every other.
  const valued = new Set();
  own.hold(positions, (position) => {
    scene.show(position);
    for (const { name, value } of scene.labels ?? []) if (value !== undefined) valued.add(name);
  });
  await own.ready();

  // ── Drawing ──

  function end(error) {
    if (isClosed) return;
    api.close();
    onEnd(error);
  }

  /** Draws the next frame of the picture: at rest each is shifted by part of a pixel, and they are blended into one. */
  function draw() {
    const blends = blender && !held && !way;
    if (blends) {
      const [x, y] = SHIFTS[frames];
      renderer.getDrawingBufferSize(buffer);
      camera.setViewOffset(buffer.x, buffer.y, x, y, buffer.x, buffer.y);
    }
    renderer.setRenderTarget(null);
    renderer.render(world, camera);
    if (blends) {
      blender.take(frames);
      camera.clearViewOffset();
    }
    frames += 1;
    blended = blends ? frames : 0;
  }

  /** Puts the picture as it is at this moment on the canvas once more, which the browser may have emptied. */
  function again() {
    if (blender?.show(blended)) return;
    renderer.setRenderTarget(null);
    renderer.render(world, camera);
    if (way?.fades) fader.over(way.share);
  }

  /** Brings what is on its way one step on. */
  function go(now) {
    way.began ??= now;
    const seconds = (now - way.began) / 1000;
    if (way.moves) way.go(ease(Math.min(1, seconds / TIME.move)));
    way.share = ease(Math.min(1, seconds / TIME.fade));
    frames = 0;
    if (seconds >= Math.max(way.moves ? TIME.move : 0, way.fades ? TIME.fade : 0)) { way = null; fader.drop(); }
    draw();
    if (way?.fades) fader.over(way.share);
  }

  const isStill = () => isClosed || (!way && !asked && size !== null && frames >= (held ? 1 : wanted));

  function schedule() {
    if (asked || isClosed || !size) return;
    asked = true;
    requestAnimationFrame((now) => {
      asked = false;
      if (isClosed) return;
      try {
        if (way) go(now);
        else if (frames < (held ? 1 : wanted)) draw();
      } catch (error) { end(error); return; }
      if (way || frames < (held ? 1 : wanted)) schedule();
      else for (const done of waiting.splice(0)) done();
    });
  }

  /** The camera and the labels for how things stand now. */
  function settle() {
    own.aim(size.width / size.height, size);
    labels = own.places(scene.labels ?? []).map((label) => ({ ...label, hasRoom: valued.has(label.name) }));
  }

  const onLost = (event) => { event.preventDefault(); end(new Error('The browser took the 3D away')); };
  canvas.addEventListener('webglcontextlost', onLost);

  const api = {
    /**
     * Shows a position.
     * @param {string | number} position
     * @param {{ held?: boolean, softly?: boolean }} [how] `held` while the slider is being moved; `softly` when the reader sees how it comes about
     */
    show(position, { held: isHeld = false, softly = false } = {}) {
      if (isClosed) return;
      const before = softly && !calm.matches && frames > 0 ? own.stateOf() : null;
      if (before) {
        // The picture as it is stays, to fade out over the next.
        again();
        fader.keep();
      }
      way?.go(1);
      held = isHeld;
      own.put(() => scene.show(position), held);
      if (!size) return;
      settle();
      const next = before && own.wayFrom(before);
      if (!next?.fades) fader.drop();
      way = next && { ...next, began: null, share: 0 };
      if (way?.moves) way.go(0);
      frames = 0;
      schedule();
    },

    /** Where the labels stand, for the position on show. */
    labels: () => labels,

    /**
     * The picture has another size. It is drawn at once, because the canvas is empty now.
     * @param {number} width in pixels of the page
     * @param {number} height
     * @param {number} ratio how many pixels of the canvas each of those has
     */
    resize(width, height, ratio) {
      way?.go(1);
      way = null;
      fader.drop();
      size = { width, height, ratio };
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      renderer.setViewport(0, 0, ...viewportOf(width, height, ratio));
      settle();
      frames = 0;
      draw();
      schedule();
    },

    /** Resolves once the picture is finished and nothing is drawn any more, also when that is because the scene has ended. */
    whenStill: () => (isStill() ? Promise.resolve() : new Promise((done) => { waiting.push(done); schedule(); })),

    /** The finished picture on a canvas of its own. */
    async picture() {
      await api.whenStill();
      again();
      const copy = document.createElement('canvas');
      [copy.width, copy.height] = [canvas.width, canvas.height];
      copy.getContext('2d').drawImage(canvas, 0, 0);
      return copy;
    },

    close() {
      if (isClosed) return;
      isClosed = true;
      canvas.removeEventListener('webglcontextlost', onLost);
      own.dispose();
      tents.dispose();
      blender?.dispose();
      fader.dispose();
      renderer.dispose();
      for (const done of waiting.splice(0)) done();
    },
  };
  // The card makes its programs beside the page, which would stand still otherwise.
  await renderer.compileAsync(world, camera);
  return api;
}
