// The stage: the one place where the rings are drawn in 3D (design document, sections 9
// and 17). The interface never touches three.js; main.js hands it this stage object. A
// frame is drawn only when something changes: a design, a view, a size, a mesh that
// arrives, a hand that turns the picture.
//
// Calls: show a design; set the view and the ring in front; set the quality (moving or
// at rest); make a small picture; make the pictures for the sheet; give a still; give the
// place on screen of points on the rings. Events: ready; lost, back, failed; tap; pose.

import {
  Mesh, NeutralToneMapping, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from '../vendor/three-r188/three.module.js';
import { ringDesign } from '../core/design.js';
import { pictureRing } from '../core/details.js';
import { hasRelief } from '../core/profile.js';
import { SHIFTS, createBlender, createFader } from './blend.js';
import { createCutFaces } from './cutface.js';
import { listenToGestures } from './gestures.js';
import { createMaterials } from './materials.js';
import { printPictures } from './print.js';
import { createQuality, viewportOf } from './quality.js';
import { createRig } from './rig.js';
import { createShadows } from './shadows.js';
import { bakeTents } from './tent.js';
import { createThumbs } from './thumbs.js';
import {
  cameraOf, composeView, ease, isOwnPose, limitPose, mixAims, mixFigures, mixPoses, ownPose, swayAt,
} from './views.js';

const RAD = Math.PI / 180;
const VIEWS = ['pair', 'details', 'each', 'eachDetails', 'cut', 'real'];
/** The views in which the pair stands by itself: there it may sway. */
const SWAYING = ['pair', 'details'];

/** A turn brought back to between half a turn left and half a turn right. */
const wrap = (turn) => turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));

/**
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   library: object,
 *   scene: object,
 *   meshes: {
 *     mesh: (slot: string, ring: object, detail: 'rest'|'drag', cut?: object) => Promise<object | null>,
 *     grain: (surface: string) => Promise<Uint8Array>,
 *   },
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

  const { motion } = scene;
  const keep = scene.views.cut.keep;
  const cutArc = { from: keep[0], to: keep[1] };
  const quality = createQuality(scene.quality, 1);
  const materials = createMaterials(library, scene, {
    grain: (surface) => meshes.grain(surface),
    sharpest: renderer.capabilities.getMaxAnisotropy(),
    // The card's program for a new kind of material takes a moment to make. It is made beside
    // the picture on show, which would stand still otherwise.
    prepare: (material) => renderer.compileAsync(new Mesh(new PlaneGeometry(), material), camera, world),
  });
  const shadows = createShadows(scene.shadows);
  const cutFaces = createCutFaces(scene.cut);
  let tents = bakeTents(renderer, scene);
  materials.setMaps(tents.maps);
  const blender = createBlender(renderer);
  const fader = createFader(renderer);

  const world = new Scene();
  // The live picture, and the rings of the small pictures, which show only while one is made.
  const rig = createRig({ name: 'stage', materials, shadows, cutFaces, keep });
  const pictureRig = createRig({ name: 'picture', materials, shadows, cutFaces, keep });
  pictureRig.group.visible = false;
  world.add(rig.group, pictureRig.group);
  const cameras = { perspective: new PerspectiveCamera(), parallel: new OrthographicCamera() };
  const pictureCameras = { perspective: new PerspectiveCamera(), parallel: new OrthographicCamera() };
  let camera = cameras.perspective;

  let design = null;
  let layout = 'laptop';
  let width = 0;
  let height = 0;
  let deviceRatio = 1;
  let view = 'pair';
  let front = 0;
  let pixelsPerMm = scene.views.real.pixelsPerMm;
  // How the user has turned each view. The pair keeps it while another view shows.
  const poses = Object.fromEntries(VIEWS.map((name) => [name, ownPose()]));
  let shown = null; // what is on show: { figures, aim, pose }
  let move = null; // a move between two views: { from, began, fade, kept }
  let byControl = false; // a control of the interface is being dragged
  let byHand = false; // the picture itself is being turned or zoomed
  let restTimer = 0;
  const idle = { allowed: false, timer: 0, began: null, turn: 0 };
  const jobs = []; // small pictures waiting for a frame
  let waiting = 0; // meshes asked for and not answered yet
  let asked = 0; // meshes asked for since the start: each has its number
  let dirty = true; // something changed since the last frame
  let blended = 0; // frames in the picture on the canvas
  let frameAsked = false;
  let lastFrame = 0;
  let first = true;
  let lost = false;
  let lostTimer = 0;
  let disposed = false;
  const stillWaiters = [];
  const pixels = new Vector2();
  const point = new Vector3();
  let ownLines = [1, 1]; // the scale of the cut face's lines in the live picture
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  const count = () => (design ? design.rings.length : 0);
  const active = () => rig.slots.slice(0, count());
  const chosen = () => Math.min(front, count() - 1);
  // Nothing is drawn until every ring of the design has a mesh: no half pair, no jump.
  const complete = () => design !== null && width > 0 && height > 0 && active().every((slot) => slot.ring !== null);
  // A lighter mesh only while a control changes the ring: turning needs no new mesh.
  const detail = () => (byControl ? 'drag' : 'rest');

  // ── Meshes ────────────────────────────────────────────────────────────────

  /**
   * Asks the worker for a mesh of a slot, whole or cut, unless that very mesh was asked last. With beads, hammering or sparkle the
   * one at rest takes a while, so a new ring shows the light mesh of a drag until it is there.
   */
  function ask(slot, ring, kind, level = detail()) {
    const text = JSON.stringify(ring);
    const wanted = `${level} ${text}`;
    if (slot.asked[kind] === wanted) return;
    if (level === 'rest' && slot.asked[kind] !== `drag ${text}` && hasRelief(ring, library)) ask(slot, ring, kind, 'drag');
    slot.asked[kind] = wanted;
    waiting++;
    asked++;
    const number = asked;
    const mesh = meshes.mesh(kind === 'cut' ? `${slot.key}-cut` : slot.key, ring, level, kind === 'cut' ? cutArc : undefined);
    // A surface shows once its grain is there, and not before: until then the old picture stays.
    Promise.all([mesh, materials.ready(ring.surface.type)]).then(([made]) => {
      waiting--;
      // Null: a newer request overtook this one. A slot that was not asked lost its ring meanwhile.
      // And one that had to wait for a grain may come in after a newer one.
      if (made && slot.asked[kind] !== null && number > slot.number[kind] && !disposed) {
        slot.number[kind] = number;
        // With the band cut open a finer mesh of a whole ring changes nothing in view: the finished picture stays as it is.
        const isUnseen = kind === 'whole' && !rig.showsWhole(slot) && JSON.stringify(slot.ring) === text;
        rig.put(slot, made, ring, level);
        if (!isUnseen) invalidate();
      }
      settle();
    }, (error) => {
      waiting--;
      if (slot.asked[kind] === wanted) slot.asked[kind] = null;
      emit('error', error);
      settle();
    });
  }

  /**
   * Asks for every mesh the design and the view need. The ring cut open comes first: only that one is in view, and with
   * beads, hammering or sparkle each mesh at rest takes a while.
   */
  function refresh() {
    const open = view === 'cut' ? chosen() : -1;
    const rings = active().map((slot, index) => [slot, pictureRing(ringDesign(design, index), design.rings[index].size.diameter, library)]);
    if (open >= 0) ask(...rings[open], 'cut');
    rings.forEach(([slot, ring], index) => {
      ask(slot, ring, 'whole');
      if (index !== open && slot.cut) rig.dropCut(slot);
    });
  }

  // ── Where everything stands ───────────────────────────────────────────────

  /** The shot of the view as it is set, for the rings on show. */
  const goal = () => composeView(view, {
    rings: active().map((slot) => slot.ring), front: chosen(), layout, aspect: width / height, pixelsPerMm, height,
  }, scene, library);

  /** Aims a camera of a set and gives it back, with the millimetres a pixel shows at the target. */
  function aimCamera(set, aim, pose, aspect, pixelsHigh) {
    const spec = cameraOf(aim, pose);
    const lens = set[spec.kind];
    if (spec.kind === 'parallel') {
      lens.top = spec.halfHeight;
      lens.bottom = -spec.halfHeight;
      lens.left = -spec.halfHeight * aspect;
      lens.right = spec.halfHeight * aspect;
    } else {
      lens.fov = spec.fieldOfView;
      lens.aspect = aspect;
    }
    lens.near = spec.near;
    lens.far = spec.far;
    lens.position.set(spec.position[0], spec.position[1], spec.position[2]);
    lens.lookAt(spec.target[0], spec.target[1], spec.target[2]);
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
    return { lens, mmPerPixel: (2 * spec.halfHeight) / pixelsHigh };
  }

  /** Puts a state on show: the rings, the camera and the lines of the cut face. */
  function stand({ figures, aim, pose }, turn = 0) {
    rig.place(figures, aim.target, pose.turn + turn);
    const ratio = renderer.getPixelRatio();
    const aimed = aimCamera(cameras, aim, pose, width / height, height * ratio);
    camera = aimed.lens;
    ownLines = [aimed.mmPerPixel, ratio];
    cutFaces.scale(...ownLines);
  }

  /** Stands the rings where the view wants them at this moment, and aims the camera. */
  function place(now) {
    const shot = goal();
    let state = { figures: shot.figures, aim: shot.aim, pose: poses[view] };
    if (move && !move.fade) {
      const share = ease((now - move.began) / (motion.viewChange * 1000));
      state = {
        figures: mixFigures(move.from.figures, shot.figures, share),
        aim: mixAims(move.from.aim, shot.aim, share),
        pose: mixPoses(move.from.pose, poses[view], share),
      };
    }
    stand(state, idle.turn);
    shown = state;
    emit('pose', { view, own: isOwnPose(poses[view]) && idle.began === null, moving: move !== null });
  }

  /** The canvas takes the pixels of the quality of the moment. */
  function size() {
    if (width <= 0 || height <= 0) return;
    renderer.setPixelRatio(quality.ratio());
    renderer.setSize(width, height, false);
    useWholeCanvas();
  }

  /** Drawing covers the canvas again: a new size, or a small picture in its corner, changed that. */
  function useWholeCanvas() {
    renderer.setViewport(0, 0, ...viewportOf(width, height, renderer.getPixelRatio()));
  }

  // ── Frames ────────────────────────────────────────────────────────────────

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
  const still = () => complete() && waiting === 0 && !dirty && move === null && idle.began === null
    && jobs.length === 0 && blended >= framesWanted();

  /** Tells whoever waits for the picture at rest that it is there. */
  function settle() {
    if (still()) for (const done of stillWaiters.splice(0)) done();
  }

  /** Moves what moves by itself: a move between views, the idle sway. Tells whether more follows. */
  function advance(now) {
    let more = false;
    if (move) {
      if (move.began === null) move.began = now;
      if (now - move.began >= motion.viewChange * 1000) {
        move = null;
        fader.drop();
      } else {
        more = true;
      }
      dirty = true;
    }
    if (idle.began !== null) {
      if (idle.began < 0) idle.began = now;
      const turn = swayAt((now - idle.began) / 1000, motion.idle);
      idle.turn = turn === null ? 0 : turn * RAD;
      if (turn === null) idle.began = null;
      else more = true;
      dirty = true;
    }
    return more;
  }

  function frame(now) {
    frameAsked = false;
    if (disposed || lost) return;
    // A small picture first: at most one in a frame. It is drawn on the canvas and copied
    // off it, so the live picture has to be put back before the frame ends.
    let putBack = false;
    if (jobs.length) {
      jobs.shift()();
      putBack = true;
    }
    const more = advance(now);
    if (!complete()) {
      if (jobs.length) schedule();
      return;
    }
    if (move?.fade && !move.kept) {
      // A cross-fade starts from the picture as it was: draw it once more and keep it.
      stand(move.from);
      camera.clearViewOffset();
      renderer.setRenderTarget(null);
      renderer.render(world, camera);
      fader.keep();
      move.kept = true;
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      blended = 0;
      place(now);
    }
    const frames = framesWanted();
    if (blended >= frames && putBack && !(frames > 1 && blender.show(blended))) blended = 0;
    if (blended < frames) {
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
      if (move?.fade) fader.over(ease((now - move.began) / (motion.viewChange * 1000)));
      blended++;
      if (blended >= frames) camera.clearViewOffset();

      if (quality.moving() && quality.frameTook(now - lastFrame)) {
        size();
        dirty = true;
      }
      lastFrame = now;
      if (first) {
        first = false;
        emit('ready');
      }
    }
    if (dirty || more || jobs.length || blended < framesWanted()) schedule();
    else settle();
  }

  // ── Small pictures ────────────────────────────────────────────────────────

  /**
   * Draws what the picture rig shows and copies it to a 2D canvas. A picture larger than
   * the canvas is drawn in parts.
   * @param {object} aim where the camera stands
   * @param {number[]} full the whole picture in pixels
   * @param {number[]} region the part of it to draw: x, y from the top left, width, height
   * @param {number} ratio the picture's pixels per CSS pixel, for the lines of the cut face
   * @param {number} [lines] how thick those lines are next to the stage's own
   * @returns {HTMLCanvasElement | null} null when the 3D is gone: the page hears of that a moment later, and until then what it draws is empty
   */
  function paint(aim, full, region, ratio, lines = 1) {
    const out = document.createElement('canvas');
    out.width = region[2];
    out.height = region[3];
    const context = out.getContext('2d');
    const { lens, mmPerPixel } = aimCamera(pictureCameras, aim, ownPose(), full[0] / full[1], full[1]);
    cutFaces.scale(mmPerPixel, ratio, lines);
    rig.group.visible = false;
    pictureRig.group.visible = true;
    renderer.getDrawingBufferSize(pixels);
    const own = renderer.getPixelRatio();
    const tile = [Math.min(region[2], pixels.x), Math.min(region[3], pixels.y)];
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    for (let y = 0; y < region[3]; y += tile[1]) {
      for (let x = 0; x < region[2]; x += tile[0]) {
        const w = Math.min(tile[0], region[2] - x);
        const h = Math.min(tile[1], region[3] - y);
        lens.setViewOffset(full[0], full[1], region[0] + x, region[1] + y, w, h);
        // The part is drawn in the lower left corner of the canvas, which in a picture is at its bottom.
        renderer.setViewport(0, 0, w / own, h / own);
        renderer.setScissor(0, 0, w / own, h / own);
        renderer.render(world, lens);
        context.drawImage(canvas, 0, pixels.y - h, w, h, x, y, w, h);
      }
    }
    lens.clearViewOffset();
    renderer.setScissorTest(false);
    useWholeCanvas();
    pictureRig.group.visible = false;
    rig.group.visible = true;
    cutFaces.scale(...ownLines);
    return renderer.getContext().isContextLost() ? null : out;
  }

  const thumbs = createThumbs({
    library,
    scene,
    meshes,
    rig: pictureRig,
    ready: materials.ready,
    paint,
    ratio: () => deviceRatio,
    draw: (job) => new Promise((resolve, reject) => {
      jobs.push(() => {
        try {
          resolve(job());
        } catch (error) {
          reject(error);
        }
      });
      schedule();
    }),
  });

  // ── The hand ──────────────────────────────────────────────────────────────

  /** The quality follows what moves: a control of the interface, or the picture itself. */
  function setQuality() {
    const moving = byControl || byHand;
    if (quality.moving() !== moving) {
      quality.setMoving(moving);
      size();
    }
    if (design) refresh();
    invalidate();
  }

  /** The sway is over; what it added to the pose is gone with it. */
  function dropSway() {
    clearTimeout(idle.timer);
    idle.began = null;
    idle.turn = 0;
  }

  /** A hand takes the picture: it stays where the sway had brought it. */
  function stopSway() {
    poses[view].turn += idle.turn;
    dropSway();
  }

  /** Anything else ends the sway: the picture goes back to the pose it swayed about. */
  function endSway() {
    if (idle.began !== null) {
      startMove(false);
      invalidate();
    }
    dropSway();
  }

  // A touch anywhere on the page ends the sway, and its wait starts again (section 9). A finger
  // on the picture holds it where it is; if it then turns nothing, the picture goes back.
  let swayed = null; // what the sway had added to the pose of a view when the finger came down

  function onTouch(event) {
    if (!idle.allowed) return;
    if (event.target === canvas && event.type === 'pointerdown') {
      swayed = idle.turn === 0 ? null : { view, turn: idle.turn };
      stopSway();
      invalidate();
      return;
    }
    endSway();
    armSway();
  }

  function onRelease() {
    if (swayed) {
      startMove(false);
      poses[swayed.view].turn -= swayed.turn;
      swayed = null;
      invalidate();
    }
    armSway();
  }
  const touches = [['pointerdown', onTouch], ['keydown', onTouch], ['wheel', onTouch], ['pointerup', onRelease], ['pointercancel', onRelease]];
  for (const [name, listener] of touches) document.addEventListener(name, listener, { passive: true });

  /** After a while of rest the pair sways, where the interface allows it. */
  function armSway() {
    clearTimeout(idle.timer);
    if (!idle.allowed || !SWAYING.includes(view) || calm.matches || document.hidden || idle.began !== null) return;
    idle.timer = setTimeout(() => {
      idle.began = -1;
      invalidate();
    }, motion.idle.after * 1000);
  }

  /** Changes the pose of the view on show, within the limits of section 9. */
  function repose(change) {
    if (view === 'real' || !complete()) return;
    stopSway();
    poses[view] = limitPose(change({ ...poses[view] }), goal().aim, motion);
    invalidate();
  }

  /** Starts a move from what is on show to what the view now asks for. */
  function startMove(fade) {
    if (!shown) return;
    const from = { figures: shown.figures, aim: shown.aim, pose: { ...shown.pose, turn: wrap(shown.pose.turn + idle.turn) } };
    move = { from, began: null, fade: fade || calm.matches, kept: false };
    fader.drop();
  }

  const stopListening = listenToGestures(canvas, motion, {
    start() {
      clearTimeout(restTimer);
      stopSway();
      swayed = null;
      byHand = true;
      setQuality();
    },
    end() {
      // A wheel and a key come in bursts: the picture is at rest a moment after the last.
      clearTimeout(restTimer);
      restTimer = setTimeout(() => {
        byHand = false;
        setQuality();
        armSway();
      }, motion.restAfter * 1000);
    },
    drag: (dx, dy) => repose((pose) => ({
      ...pose,
      turn: pose.turn + (dx / width) * motion.turnPerWidth * RAD,
      // Pulling the picture down shows the rings more from above.
      raise: pose.raise + (dy / height) * motion.raisePerHeight,
    })),
    zoom: (factor) => repose((pose) => ({ ...pose, zoom: pose.zoom * factor })),
    step: (turn, raise) => repose((pose) => ({ ...pose, turn: pose.turn + turn * RAD, raise: pose.raise + raise })),
    tap(x, y) {
      if (!complete() || !shown) return;
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      world.updateMatrixWorld();
      const [hit] = ray.intersectObjects(rig.targets(library), false);
      if (hit) emit('tap', hit.object.userData);
    },
    reset: () => api.resetPose(),
  });

  const onVisibility = () => {
    if (document.hidden) {
      dropSway();
      invalidate();
    } else armSway();
  };
  document.addEventListener('visibilitychange', onVisibility);

  // ── A lost 3D context ─────────────────────────────────────────────────────

  // The way to ask for a lost context again has to be fetched while there is one.
  let restorer = renderer.getContext().getExtension('WEBGL_lose_context');

  function onLost(event) {
    event.preventDefault();
    lost = true;
    emit('lost');
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => emit('failed'), motion.lostWait * 1000);
  }

  function onRestored() {
    clearTimeout(lostTimer);
    lost = false;
    restorer = renderer.getContext().getExtension('WEBGL_lose_context');
    // The maps and the kept pictures lived on the graphics card: make them again.
    tents.dispose();
    tents = bakeTents(renderer, scene);
    materials.setMaps(tents.maps);
    blender?.forget();
    fader.drop();
    thumbs.forget();
    move = null;
    size();
    invalidate();
    emit('back');
  }
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  // ── What the interface calls ──────────────────────────────────────────────

  const api = {
    /** Shows this design: the rings in their shapes, sizes, metals and surfaces. */
    show(next) {
      design = next;
      rig.slots.forEach((slot, index) => {
        if (index >= count()) {
          rig.clear(slot);
          return;
        }
        rig.setMetal(slot, ringDesign(design, index).metal);
      });
      refresh();
      invalidate();
      armSway();
    },

    /**
     * Sets the view, and the ring in front. A move to another view takes a moment; to and
     * from Real size, and with "reduce motion" set, the two pictures fade into each other.
     * @param {'pair'|'details'|'each'|'eachDetails'|'cut'|'real'} next
     * @param {{front?: number, pixelsPerMm?: number}} [options] `front` is the chosen ring:
     *   the one in front on Each ring and the one that is cut open; `pixelsPerMm` is what
     *   the screen set-up found, for Real size
     */
    setView(next, options = {}) {
      if (!VIEWS.includes(next)) throw new RangeError(`Unknown view: ${next}`);
      const nextFront = options.front ?? front;
      const nextPixels = options.pixelsPerMm ?? pixelsPerMm;
      if (next === view && nextFront === front && nextPixels === pixelsPerMm) return;
      startMove(next === 'real' || view === 'real');
      dropSway();
      // The cut-open view always starts in the pose the app sets, where its sizes can be drawn.
      if (next === 'cut' && view !== 'cut') poses.cut = ownPose();
      view = next;
      front = nextFront;
      pixelsPerMm = nextPixels;
      if (design) refresh();
      invalidate();
      armSway();
    },

    /** The view and the ring in front, as they are set. */
    view: () => ({ view, front, pixelsPerMm }),

    /** Puts the picture back in the pose the app sets: what a double tap does. */
    resetPose() {
      if (isOwnPose(poses[view]) && idle.began === null) return;
      startMove(false);
      dropSway();
      poses[view] = ownPose();
      invalidate();
      armSway();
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
      deviceRatio = devicePixelRatio;
      quality.setDevice(devicePixelRatio);
      move = null;
      fader.drop();
      size();
      invalidate();
    },

    /**
     * Sets the quality: moving (a lower pixel ratio, a lighter mesh, one frame) while a
     * control is dragged, at rest (everything, and the frames blended) once it is let go.
     */
    setMoving(on) {
      if (byControl === on) return;
      byControl = on;
      setQuality();
    },

    /** Whether the pair may sway after a while of rest: on Start and Done only. */
    setIdle(on) {
      idle.allowed = on;
      if (on) armSway();
      else endSway();
    },

    /** Resolves once the picture at rest of what was last asked for is on the canvas. */
    whenStill() {
      return new Promise((done) => {
        stillWaiters.push(done);
        schedule();
      });
    },

    /**
     * Makes a small picture of a design in a view, fitted to its slot: `designCard` (the pair,
     * turned so that its outside shows), `pairCard` (the pair as it stands), `metalRow` (ring A
     * alone), `shapeCard` (the shape named by `shape`, cut open, in the metal of ring A),
     * `detailCard` (ring A close by, lying down), or any view of the stage. The same request
     * gives the same picture, made once, on a canvas of its own each time.
     * @param {{view: string, design: object, shape?: string, width: number, height: number}} request
     *   `width` and `height` are the slot's, in CSS pixels
     * @returns {Promise<HTMLCanvasElement>} for one place in the page: ask again for another place
     */
    picture: (request) => thumbs.picture(request).then((made) => made.canvas),

    /**
     * Makes the pictures for the sheet: every ring from the front and from the side, the pair, and the two for page 2.
     * @param {object} of the design
     * @param {{pixelsPerMm: number, pair?: object, options?: object}} sizes as render/print.js takes them
     */
    printPictures: (of, sizes) => printPictures(thumbs, of, sizes, scene, library),

    /**
     * Gives a still of the design on show: the view as it is set, in the pose the app
     * sets, on a transparent background, cut to the frame the camera fits.
     * @returns {Promise<{canvas: HTMLCanvasElement, frame: number[]}>} `frame` is the share
     *   of the stage, across and down, that the still takes when it lies where the live picture does
     */
    still() {
      if (!design || width <= 0 || height <= 0) return Promise.reject(new Error('There is nothing on the stage yet'));
      return thumbs.picture({
        view, design, front: chosen(), layout, width, height, pixelsPerMm, crop: true, maxWidth: scene.slots.still, ratio: quality.ratio(), keep: false,
      }).then(({ canvas: picture, frame: taken }) => ({ canvas: picture, frame: taken }));
    },

    /**
     * Gives the place on screen of points on the rings, as they stand at this moment.
     * @param {{ring?: number, x?: number, y?: number, at?: number}[]} points a point lies on
     *   the outline of ring `ring` at (x, y) in millimetres (x along the finger from the
     *   middle of the band, y outward from the inside), where the outline stands at the
     *   share `at` of the circle: 0.25 is the top of a standing ring, where it is cut
     * @returns {({x: number, y: number} | null)[]} CSS pixels from the top left of the
     *   stage; null for a ring that is not on show
     */
    project(points) {
      if (!shown) return points.map(() => null);
      camera.clearViewOffset(); // between two frames of a blend it stands a part of a pixel aside, and each frame sets its own shift
      world.updateMatrixWorld();
      return points.map(({ ring = 0, x = 0, y = 0, at = 0.25 }) => {
        const slot = rig.slots[ring];
        if (!slot?.ring || !slot.main.visible) return null;
        const radius = slot.ring.diameter / 2 + y;
        point.set(radius * Math.cos(2 * Math.PI * at), radius * Math.sin(2 * Math.PI * at), x);
        slot.main.localToWorld(point).project(camera);
        return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
      });
    },

    /**
     * Asks the browser for the 3D context again, after `failed`; `back` follows when it
     * gives one, and `failed` once more when it does not within the wait. A browser that
     * took the context itself decides by itself when it comes back: then asking changes nothing.
     */
    retry() {
      if (!lost) return;
      clearTimeout(lostTimer);
      lostTimer = setTimeout(() => emit('failed'), motion.lostWait * 1000);
      try {
        restorer?.restoreContext();
      } catch { /* not the stage's to give back */ }
    },

    /**
     * Listens to the stage. Events: `ready` (the first picture is drawn); `error` (a mesh
     * could not be made); `lost`, `back` and `failed` (the browser took the 3D away, gave
     * it back, or did not give it back in time); `tap` with `{ ring }` (a ring was
     * tapped); `pose` with `{ view, own, moving }` (the rings or the camera stand
     * elsewhere: `own` while the picture is in the pose the app sets, `moving` during a
     * move between views).
     * @returns {() => void} stops listening
     */
    on(name, listener) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(listener);
      return () => listeners.get(name).delete(listener);
    },

    dispose() {
      disposed = true;
      clearTimeout(restTimer);
      clearTimeout(lostTimer);
      clearTimeout(idle.timer);
      stopListening();
      document.removeEventListener('visibilitychange', onVisibility);
      for (const [name, listener] of touches) document.removeEventListener(name, listener);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      rig.dispose();
      pictureRig.dispose();
      blender?.dispose();
      fader.dispose();
      cutFaces.dispose();
      shadows.dispose();
      materials.dispose();
      tents.dispose();
      tents = null;
      renderer.dispose();
    },
  };
  return api;
}
