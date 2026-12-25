// The pictures the browser keeps for the next visit (design document, sections 2 "The first
// second", 17 and 18): the still of the stage, and the starting designs. Also what stands
// in for the live picture until the 3D is there: that still, or a line drawing of the rings.

import { firstDesign, ringDesign, writeDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { el, svg } from './dom.js';

const SETTLE = 600; // milliseconds without a change before a still is made
const QUALITY = 0.9; // of the WebP

/** A canvas as a text that localStorage can keep: WebP where the browser writes it, else PNG. */
function dataOf(canvas) {
  return new Promise((done, fail) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        fail(new Error('The picture could not be written'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => done(reader.result);
      reader.onerror = () => fail(reader.error);
      reader.readAsDataURL(blob);
    }, 'image/webp', QUALITY);
  });
}

/**
 * @param {{model: object, persist: object, stamp: string, layout: () => string}} options
 *   `stamp` changes with the light, the metals and the camera, so that a picture made with
 *   other ones is not shown again
 */
export function createPictures({ model, persist, stamp, layout }) {
  const { library, stage } = model;
  const kept = persist.loadPictures();
  const newest = {}; // a starting design → the key of the picture last asked for
  let timer = 0;

  const stillKey = () => JSON.stringify([stamp, layout(), model.restingView(), model.ringInHand(), writeDesign(model.design())]);

  async function makeStill() {
    // Only the resting view of a step is worth keeping: that is what the next visit opens with.
    if (model.view() !== model.restingView()) return;
    const key = stillKey();
    if (kept.still?.key === key) return;
    try {
      const { canvas, frame } = await stage.still();
      const data = await dataOf(canvas);
      if (key !== stillKey()) return;
      kept.still = { key, data, frame };
      persist.savePictures(kept);
    } catch { /* a still is a convenience: the next change tries again */ }
  }

  function settle() {
    clearTimeout(timer);
    timer = setTimeout(makeStill, SETTLE);
  }
  model.on((kind) => { if (kind !== 'change') settle(); });
  stage.on('ready', settle);
  // The 3D was lost and is back: what was made just before can be empty.
  stage.on('back', () => {
    Object.assign(kept, { still: null, designs: {} });
    settle();
  });

  /** A starting design as its card shows it: each ring at its average size, so the picture stays. */
  const cardDesign = (id, ringCount) => applyOperation(firstDesign(library, ringCount), 'startFrom', { design: id }, library).design;

  return {
    /**
     * What stands in the stage until the live picture is there: the still of the last visit,
     * the one that ships with the app while the rings are the Classic pair, or a line drawing
     * of the rings from the front.
     * @param {HTMLElement | null} shipped the still index.html carries, in the picture for this layout
     * @returns {HTMLElement | SVGElement}
     */
    standIn(shipped) {
      if (kept.still?.key === stillKey()) {
        const image = el('img.stand-in', { src: kept.still.data, alt: '' });
        // The camera fits the frame to the stage in both directions; so does the still.
        const share = `${100 * Math.max(...kept.still.frame)}%`;
        image.style.width = share;
        image.style.height = share;
        return image;
      }
      if (shipped && model.restingView() === 'pair' && writeDesign(model.design()) === writeDesign(firstDesign(library))) return shipped;
      return lineDrawing(model.design());
    },

    /**
     * The picture of a starting design, for a slot of this size.
     * @returns {{kept: HTMLImageElement | null, made: Promise<HTMLCanvasElement> | null}} the
     *   picture of the last visit, or the promise of a new one
     */
    ofDesign(id, ringCount, slot) {
      const design = cardDesign(id, ringCount);
      const ratio = Math.min(2, window.devicePixelRatio);
      const key = JSON.stringify([stamp, slot.width, slot.height, ratio, writeDesign(design)]);
      newest[id] = key;
      if (kept.designs[id]?.key === key) return { kept: el('img', { src: kept.designs[id].data, alt: '' }), made: null };
      const made = stage.picture({ view: 'designCard', design, ...slot });
      made.then(dataOf).then((data) => {
        // One picture is kept per design: the one its card shows, not one that came in late.
        if (newest[id] !== key) return;
        kept.designs[id] = { key, data };
        persist.savePictures(kept);
      }).catch(() => {});
      return { kept: null, made };
    },
  };
}

/** The rings from the front, as an inside and an outside circle each, standing on one line. */
function lineDrawing(design) {
  const rings = design.rings.map((ring, index) => ({
    inside: ring.size.diameter / 2,
    outside: ring.size.diameter / 2 + ringDesign(design, index).thickness,
  }));
  const gap = 2.4;
  const pad = 2;
  const width = rings.reduce((sum, ring) => sum + 2 * ring.outside, gap * (rings.length - 1));
  const height = 2 * Math.max(...rings.map((ring) => ring.outside));
  const circles = [];
  let left = 0;
  for (const { inside, outside } of rings) {
    const [cx, cy] = [left + outside, height - outside];
    circles.push(svg('circle', { cx, cy, r: outside }), svg('circle', { cx, cy, r: inside }));
    left += 2 * outside + gap;
  }
  return svg('svg', {
    class: 'stand-in lines', viewBox: `${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}`, 'aria-hidden': 'true',
  }, ...circles);
}
