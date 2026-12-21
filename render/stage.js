// The stage: the one place where the rings are drawn in 3D (design document, section 17).
// The interface never touches three.js; main.js hands it this stage object. A frame is
// drawn only when something changes: a design, a size, a mesh that arrives.
//
// Build step 4a holds the pair: both rings side by side in their metals, on their shadows.
// The other views, turning, the small pictures and the still follow in 4b.

import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, NeutralToneMapping, PerspectiveCamera, Scene,
  Vector2, WebGLRenderer,
} from '../vendor/three-r188/three.module.js';
import { ringDesign } from '../core/design.js';
import { ringOf } from '../core/profile.js';
import { SHIFTS, createBlender } from './blend.js';
import { createMaterials } from './materials.js';
import { createQuality } from './quality.js';
import { createShadows } from './shadows.js';
import { bakeTents } from './tent.js';
import { fitCamera, pairLayout } from './views.js';

const SLOTS = ['a', 'b'];

/**
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   library: object,
 *   scene: object,
 *   meshes: {mesh: (slot: string, ring: object, detail: 'rest'|'drag') => Promise<object | null>},
 * }} options `scene` is library/scene.json; `meshes` is the worker's client
 * @throws when the browser cannot start WebGL 2
 */
export function createStage({ canvas, library, scene, meshes }) {
  const listeners = new Map();
  const emit = (name, detail) => { for (const listener of listeners.get(name) ?? []) listener(detail); };

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = scene.renderer.exposure;
  // The canvas is transparent over the page's backdrop.
  renderer.setClearColor(0x000000, 0);

  const quality = createQuality(scene.quality, 1);
  const materials = createMaterials(library, scene);
  const shadows = createShadows(scene.shadows);
  let tents = bakeTents(renderer, scene);
  materials.setMaps(tents.maps);
  const blender = createBlender(renderer);

  const world = new Scene();
  const camera = new PerspectiveCamera();
  // The pair as one: turning (4b) turns this, and the light stays where it is.
  const rig = new Group();
  world.add(rig);

  const slots = SLOTS.map((name) => {
    // The group stands at the ring's middle and is turned with it.
    const group = new Group();
    group.visible = false;
    const mesh = new Mesh();
    mesh.frustumCulled = false;
    const shadow = shadows.make();
    group.add(mesh, shadow);
    rig.add(group);
    return {
      name, group, mesh, shadow,
      geometries: new Map(), // level of detail → its geometry, filled anew with every mesh
      asked: null, // what was last asked of the worker, as text
      ring: null, // the ring of the mesh on show
    };
  });

  let design = null;
  let layout = 'laptop';
  let width = 0;
  let height = 0;
  let waiting = 0; // meshes asked for and not answered yet
  let dirty = true; // something changed since the last frame
  let blended = 0; // frames in the picture on the canvas
  let frameAsked = false;
  let lastFrame = 0;
  let first = true;
  let disposed = false;
  const stillWaiters = [];
  const pixels = new Vector2();

  const active = () => slots.slice(0, design ? design.rings.length : 0);
  // Nothing is drawn until every ring of the design has a mesh: no half pair, no jump.
  const complete = () => design !== null && width > 0 && height > 0 && active().every((slot) => slot.ring !== null);

  /** Puts a mesh from the worker on show for a slot. */
  function put(slot, mesh, ring, detail) {
    let geometry = slot.geometries.get(detail);
    if (!geometry || geometry.getAttribute('position').count !== mesh.around * mesh.along) {
      geometry?.dispose();
      geometry = new BufferGeometry();
      // The grid keeps its size and its triangles; only the points move with the design.
      geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3).setUsage(DynamicDrawUsage));
      geometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3).setUsage(DynamicDrawUsage));
      geometry.setIndex(new BufferAttribute(mesh.indices, 1));
      slot.geometries.set(detail, geometry);
    } else {
      for (const [name, array] of [['position', mesh.positions], ['normal', mesh.normals]]) {
        const attribute = geometry.getAttribute(name);
        attribute.array.set(array);
        attribute.needsUpdate = true;
      }
    }
    slot.mesh.geometry = geometry;
    slot.ring = ring;
  }

  /** Asks the worker for the mesh of a slot, unless that very mesh was asked last. */
  function ask(slot, ring) {
    const detail = quality.detail();
    const asked = `${detail} ${JSON.stringify(ring)}`;
    if (slot.asked === asked) return;
    slot.asked = asked;
    waiting++;
    meshes.mesh(slot.name, ring, detail).then((mesh) => {
      waiting--;
      // Null: a newer request overtook this one. A slot without `asked` lost its ring meanwhile.
      if (mesh && slot.asked !== null && !disposed) {
        put(slot, mesh, ring, detail);
        place();
        invalidate();
      }
      settle();
    }, (error) => {
      waiting--;
      if (slot.asked === asked) slot.asked = null;
      emit('error', error);
      settle();
    });
  }

  /** Stands the rings where the view wants them and aims the camera. */
  function place() {
    if (!complete()) return;
    const shown = active();
    const placed = pairLayout(shown.map((slot) => slot.ring), layout, scene, library);
    shown.forEach((slot, index) => {
      const at = placed.rings[index];
      slot.group.position.set(at.position[0], at.position[1], at.position[2]);
      slot.group.rotation.y = at.turn;
      // The core's mesh rests on z = 0 with its axis along z: the ring's middle goes to the group's.
      slot.mesh.position.z = -slot.ring.width / 2;
      slot.shadow.position.y = -at.outer;
      shadows.fit(slot.shadow, at.patches);
      slot.group.visible = true;
    });
    const view = scene.views.pair;
    const fitted = fitCamera(placed.box, {
      fieldOfView: view.fieldOfView, elevation: view.elevation, margin: view.margin[layout], aspect: width / height,
    });
    camera.fov = fitted.fieldOfView;
    camera.aspect = width / height;
    camera.near = fitted.near;
    camera.far = fitted.far;
    camera.position.set(fitted.position[0], fitted.position[1], fitted.position[2]);
    camera.lookAt(fitted.target[0], fitted.target[1], fitted.target[2]);
    camera.updateProjectionMatrix();
  }

  /** The canvas takes the pixels of the quality of the moment. */
  function size() {
    if (width <= 0 || height <= 0) return;
    renderer.setPixelRatio(quality.ratio());
    renderer.setSize(width, height, false);
  }

  function invalidate() {
    dirty = true;
    schedule();
  }

  function schedule() {
    if (frameAsked || disposed) return;
    frameAsked = true;
    requestAnimationFrame(frame);
  }

  // How many frames make the picture: one while moving, the blend at rest.
  const framesWanted = () => (blender ? quality.blend() : 1);
  const still = () => complete() && waiting === 0 && !dirty && blended >= framesWanted();

  /** Tells whoever waits for the picture at rest that it is there. */
  function settle() {
    if (still()) for (const done of stillWaiters.splice(0)) done();
  }

  function frame(now) {
    frameAsked = false;
    if (disposed || !complete()) return;
    if (dirty) {
      dirty = false;
      blended = 0;
    }
    const frames = framesWanted();
    if (blended >= frames) {
      settle();
      return;
    }
    // At rest every frame of the blend is shifted by part of a pixel.
    if (frames > 1) {
      const [x, y] = SHIFTS[blended % SHIFTS.length];
      renderer.getDrawingBufferSize(pixels);
      camera.setViewOffset(pixels.x, pixels.y, x, y, pixels.x, pixels.y);
    } else {
      camera.clearViewOffset();
    }
    renderer.setRenderTarget(null);
    renderer.render(world, camera);
    if (frames > 1) blender.take(blended);
    blended++;

    if (quality.moving() && quality.frameTook(now - lastFrame)) {
      size();
      dirty = true;
    }
    lastFrame = now;
    if (first) {
      first = false;
      emit('ready');
    }
    if (dirty || blended < framesWanted()) schedule();
    else settle();
  }

  return {
    /** Shows this design: the rings in their shapes, sizes, metals and finishes. */
    show(next) {
      design = next;
      slots.forEach((slot, index) => {
        if (index >= design.rings.length) {
          slot.asked = null;
          slot.ring = null;
          slot.group.visible = false;
          return;
        }
        const look = ringDesign(design, index);
        slot.mesh.material = materials.of(look.metal, look.finish);
        ask(slot, ringOf(design, index));
      });
      place();
      invalidate();
    },

    /**
     * The stage got another size, another layout or another screen.
     * @param {number} cssWidth in CSS pixels
     * @param {number} cssHeight in CSS pixels
     * @param {'laptop'|'phone'} nextLayout side by side, or stacked
     * @param {number} devicePixelRatio the screen's own
     */
    resize(cssWidth, cssHeight, nextLayout, devicePixelRatio) {
      width = cssWidth;
      height = cssHeight;
      layout = nextLayout;
      quality.setDevice(devicePixelRatio);
      size();
      place();
      invalidate();
    },

    /**
     * Sets the quality: moving (a lower pixel ratio, a lighter mesh, one frame) while
     * something is dragged, at rest (everything, and the frames blended) once it is let go.
     */
    setMoving(on) {
      if (quality.moving() === on) return;
      quality.setMoving(on);
      size();
      // At rest the full mesh takes the place of the lighter one.
      if (design) active().forEach((slot, index) => ask(slot, ringOf(design, index)));
      invalidate();
    },

    /** Resolves once the picture at rest of what was last asked for is on the canvas. */
    whenStill() {
      return new Promise((done) => {
        stillWaiters.push(done);
        schedule();
      });
    },

    /**
     * Listens to the stage. Events: `ready` (the first picture is drawn), `error` (a mesh could not be made).
     * @returns {() => void} stops listening
     */
    on(name, listener) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(listener);
      return () => listeners.get(name).delete(listener);
    },

    dispose() {
      disposed = true;
      for (const slot of slots) for (const geometry of slot.geometries.values()) geometry.dispose();
      blender?.dispose();
      shadows.dispose();
      materials.dispose();
      tents.dispose();
      tents = null;
      renderer.dispose();
    },
  };
}
