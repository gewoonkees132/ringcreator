// The small pictures (design document, section 17, "One 3D context for everything"): the
// starting designs, the shape cards, the metal rows, and with them the still and the
// pictures for the sheet. Each is drawn by the stage's own scene, copied to a 2D canvas
// and kept by content, so the same picture is never made twice. The stage draws one per
// frame, never all at once.

import { ringDesign } from '../core/design.js';
import { pictureRing } from '../core/details.js';
import { findDetail, standardProfile } from '../core/library.js';
import { hasRelief } from '../core/profile.js';
import { suggestThickness } from '../core/suggest.js';
import { composeView } from './views.js';

/** Pictures with whole rings on them, so small that the points of beads or a pattern need not lie as close as in the file. */
const SMALL = ['designCard', 'pairCard', 'metalRow'];

/**
 * @param {{
 *   library: object, scene: object,
 *   meshes: {mesh: Function},
 *   rig: object,
 *   ready: (surface: string) => Promise<void>,
 *   draw: (job: () => HTMLCanvasElement) => Promise<HTMLCanvasElement>,
 *   paint: (aim: object, size: number[], region: number[], ratio: number, lines?: number) => HTMLCanvasElement | null,
 *   ratio: () => number,
 * }} options `rig` is the rig the pictures are made with; `ready` resolves once a surface has
 *   its grain; `draw` runs a job in a frame of its own; `paint` draws what the rig shows, and gives null while the 3D is lost;
 *   `ratio` is the pixel ratio of the screen
 */
export function createThumbs({ library, scene, meshes, rig, ready, draw, paint, ratio }) {
  const kept = new Map(); // what was asked, as text → the picture
  let line = Promise.resolve(); // one picture is made at a time

  /** Whether a ring has hammering or sparkle: a surface with a shape. */
  const isPattern = ({ surface }) => findDetail(library, 'surface', surface.type).shaped === true;
  /** What a ring is without anything that is cut into it; 'polished' takes a fine surface off as well. */
  const plain = (ring, bare = 'plain') => ({
    ...ring, edges: { type: 'none' }, middle: { type: 'none' }, ...((bare === 'polished' || isPattern(ring)) && { surface: { type: 'polished' } }),
  });

  /** The rings of a request with their details, and their metals. */
  function subjects(request) {
    const { design } = request;
    if (request.view === 'shapeCard') {
      // "The standard shape at 5 mm wide and its suggested thickness", in the metal and surface of ring A.
      const { width } = scene.views.shapeCard;
      const ring = {
        ...plain(ringDesign(design, 0)),
        profile: standardProfile(library, request.shape),
        width,
        thickness: suggestThickness(request.shape, width, library),
      };
      return { rings: [pictureRing(ring, library.sizes.average[0], library)], metals: [ring.metal] };
    }
    return {
      rings: design.rings.map(({ size }, index) => {
        const ring = ringDesign(design, index);
        return pictureRing(request.bare ? plain(ring, request.bare) : ring, size.diameter, library);
      }),
      metals: design.rings.map((_, index) => ringDesign(design, index).metal),
    };
  }

  async function make(request) {
    const { rings, metals } = subjects(request);
    const shot = composeView(request.view, {
      rings,
      front: request.front ?? 0,
      layout: request.layout ?? 'laptop',
      aspect: request.width / request.height,
      pixelsPerMm: request.pixelsPerMm,
      height: request.height,
    }, scene, library);

    // The picture in pixels, and the part of it that is kept: all of it, or the frame the camera fitted.
    let scale = request.ratio ?? Math.min(ratio(), scene.slots.pixelRatio);
    const share = request.crop ? shot.frame : [1, 1];
    if (request.maxWidth && request.width * scale * share[0] > request.maxWidth) scale = request.maxWidth / (request.width * share[0]);
    const size = [Math.max(1, Math.round(request.width * scale)), Math.max(1, Math.round(request.height * scale))];
    const part = [Math.max(1, Math.round(size[0] * share[0])), Math.max(1, Math.round(size[1] * share[1]))];
    const region = [Math.round((size[0] - part[0]) / 2), Math.round((size[1] - part[1]) / 2), part[0], part[1]];

    // The meshes, one after the other: the worker keeps only the latest request for a slot.
    const made = [];
    for (const figure of shot.figures) {
      if (figure.twin) continue;
      const slot = rig.slots[figure.ring];
      const ring = rings[figure.ring];
      const detail = hasRelief(ring, library) && SMALL.includes(request.view) ? 'drag' : 'rest';
      const whole = await meshes.mesh(slot.key, ring, detail);
      const cut = figure.cut ? await meshes.mesh(`${slot.key}-cut`, ring, detail, { from: scene.views.cut.keep[0], to: scene.views.cut.keep[1] }) : null;
      if (!whole || (figure.cut && !cut)) throw new Error('The mesh of a small picture was overtaken');
      await ready(ring.surface.type);
      made.push({ slot, ring, detail, metal: metals[figure.ring], whole, cut });
    }

    let canvas = null;
    // Lost: the next frame there is comes once the 3D is back.
    while (!canvas) canvas = await draw(() => {
      rig.slots.forEach((slot) => rig.clear(slot));
      for (const { slot, ring, detail, metal, whole, cut } of made) {
        rig.setMetal(slot, metal);
        rig.put(slot, whole, ring, detail);
        if (cut) rig.put(slot, cut, ring, detail);
      }
      rig.place(shot.figures, shot.aim.target, 0);
      return paint(shot.aim, size, region, scale, scene.views[request.view]?.lines);
    });
    return { canvas, frame: shot.frame, size: shot.size ?? null };
  }

  /**
   * A kept picture for one who asks, on a canvas of their own. A canvas stands in the page once: put in a second
   * place, it leaves the first one empty. So the one that is kept is never handed out.
   */
  async function copyOf(result) {
    const made = await result;
    const canvas = made.canvas.cloneNode();
    canvas.getContext('2d').drawImage(made.canvas, 0, 0);
    return { ...made, canvas };
  }

  return {
    /**
     * Makes a picture, or gives the one that was made before for the same request.
     * @param {{view: string, design: object, shape?: string, front?: number, layout?: string,
     *   width: number, height: number, ratio?: number, pixelsPerMm?: number, crop?: boolean,
     *   maxWidth?: number, bare?: 'plain'|'polished', keep?: boolean}} request `width` and `height` in CSS pixels;
     *   `ratio` the pixels per CSS pixel, by default the screen's, at most that of the slots;
     *   `crop` cuts the picture to the frame the camera fitted; `bare` leaves out what is cut into
     *   the band, and with 'polished' a fine surface too; `keep: false` makes it anew
     * @returns {Promise<{canvas: HTMLCanvasElement, frame: number[], size: number[] | null}>}
     *   the canvas belongs to who asked, for one place in the page
     */
    picture(request) {
      const key = JSON.stringify([request.view, request.shape, request.front, request.layout, request.width, request.height,
        request.ratio ?? Math.min(ratio(), scene.slots.pixelRatio), request.pixelsPerMm, request.crop, request.maxWidth, request.bare, request.design]);
      if (request.keep !== false && kept.has(key)) return copyOf(kept.get(key));
      const result = line.then(() => make(request));
      // A picture that failed does not hold up the next one.
      line = result.catch(() => {});
      if (request.keep === false) return result;
      kept.set(key, result);
      result.catch(() => kept.delete(key));
      if (kept.size > scene.slots.kept) kept.delete(kept.keys().next().value);
      return copyOf(result);
    },

    /** The 3D was lost and is back: a canvas of before can be empty, so nothing that was kept is given again. */
    forget: () => kept.clear(),
  };
}
