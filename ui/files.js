// The 3D files, saved from the browser: the three of a ring (design document, sections 3.6 and
// 30) and a set of test rings (section 31). The worker makes the whole file, so the page goes on;
// should the worker have failed, the same code makes it here.

import { fileNames, fileRing } from '../core/files.js';
import { ringOf } from '../core/profile.js';
import { STL_TYPE, ringStl } from '../core/stl.js';
import { testRingsName, testRingsStl } from '../core/testrings.js';
import { el } from './dom.js';

const KEEP = 60_000; // milliseconds a browser gets to fetch the file from the page

/** Hands a file to the browser under this name: the Blob of the worker, or bytes that were made here. */
function saveAs(name, file) {
  const address = URL.createObjectURL(file instanceof Blob ? file : new Blob([file], { type: STL_TYPE }));
  el('a', { href: address, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(address), KEEP);
}

/**
 * @param {{model: object, engine: {stl: Function, testRings: Function}}} options `engine` asks the
 *   worker, as worker/client.js does
 */
export function createFiles({ model, engine }) {
  const { library } = model;
  return {
    /** Saves the chosen kind of file of ring `index` of the design as it is now. */
    async save(index) {
      const [design, kind] = [model.design(), model.fileKind()];
      const ring = fileRing(design, index, kind, library);
      saveAs(fileNames(design, kind)[index], await engine.stl(ring).catch(() => ringStl(ring, library)));
    },

    /** Saves test rings in these sizes, with the width and the inside curve of ring `index`. */
    async saveTestRings(index, sizes) {
      const ring = ringOf(model.design(), index);
      saveAs(testRingsName(index, sizes), await engine.testRings(ring, sizes).catch(() => testRingsStl(ring, sizes, library)));
    },
  };
}
