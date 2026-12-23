// The pictures for the sheet (design document, section 17, "Print": "Front and side
// views are rendered large and placed as images sized in millimetres"). Every ring from
// the front and from the side, flat, and the pair for the head of the sheet. "Page 1 is the
// plain band" (section 30), so no edge and no line is on them.

import { ringOf } from '../core/profile.js';
import { composeView } from './views.js';

/**
 * @param {{picture: Function}} thumbs the maker of small pictures (render/thumbs.js)
 * @param {object} design
 * @param {{pixelsPerMm: number, pair?: {width: number, height: number, ratio: number}}} options
 *   how many pixels a millimetre of ring gets, and the size of the picture of the pair
 * @returns {Promise<{
 *   rings: {front: {canvas: HTMLCanvasElement, width: number, height: number}, side: {canvas: HTMLCanvasElement, width: number, height: number}}[],
 *   pair: HTMLCanvasElement | null,
 * }>} `width` and `height` are the millimetres of ring that a picture shows: placed at
 *   that size times the scale of the sheet, the ring is to scale
 */
export async function printPictures(thumbs, design, { pixelsPerMm, pair }, scene, library) {
  const rings = [];
  for (let index = 0; index < design.rings.length; index++) {
    const views = {};
    for (const view of ['front', 'side']) {
      // The picture's size in millimetres; a millimetre is then `pixelsPerMm` pixels.
      const { size } = composeView(view, { rings: [ringOf(design, index)], layout: 'laptop', aspect: 1 }, scene, library);
      const { canvas } = await thumbs.picture({ view, design, front: index, width: size[0], height: size[1], ratio: pixelsPerMm, bare: true, keep: false });
      views[view] = { canvas, width: size[0], height: size[1] };
    }
    rings.push(views);
  }
  const head = pair ? (await thumbs.picture({ view: 'designCard', design, ...pair, bare: true, keep: false })).canvas : null;
  return { rings, pair: head };
}
