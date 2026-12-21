// The 3D file of a ring, saved from the browser (design document, sections 3.6 and 16). The
// worker writes the bytes, so the page goes on; should the worker have failed, the same code
// writes them here.

import { ringOf } from '../core/profile.js';
import { fileNames } from '../core/sheet.js';
import { ringStl } from '../core/stl.js';
import { el } from './dom.js';

const KEEP = 60_000; // milliseconds a browser gets to fetch the file from the page

/** @param {{model: object, stl: (ring: object) => Promise<Uint8Array>}} options `stl` asks the worker */
export function createFiles({ model, stl }) {
  return {
    /** Saves the file of ring `index` of the design as it is now. */
    async save(index) {
      const design = model.design();
      const ring = ringOf(design, index);
      const bytes = await stl(ring).catch(() => ringStl(ring, model.library));
      const address = URL.createObjectURL(new Blob([bytes], { type: 'model/stl' }));
      el('a', { href: address, download: fileNames(design)[index] }).click();
      setTimeout(() => URL.revokeObjectURL(address), KEEP);
    },
  };
}
