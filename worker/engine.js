// The worker that makes every mesh and every 3D file (design document, section 16, "Web
// Worker: yes, from M1"). It only wraps core/band.js, core/stl.js and core/testrings.js; all
// evaluation runs here, so the main thread only hands buffers to the picture.
//
// Messages in:  { type: 'init', library }                     no answer
//               { type: 'mesh', id, slot, ring, detail, cut } detail 'rest' or 'drag'; with
//                                                             `cut` ({ from, to }) the ring cut open
//               { type: 'stl', id, ring }
//               { type: 'testrings', id, ring, sizes }        a set of test rings in one file
// Messages out: { id, result } | { id, superseded: true } | { id, error, name }
//
// Mesh requests are latest-wins per slot (who the mesh is for): a burst from a drag
// collapses to its last request. The newest waits for a setTimeout(0), so every message
// already queued behind it is read first; the ones it replaces answer "superseded" and
// are never computed. A file is never superseded.

import { buildBand, buildCutBand } from '../core/band.js';
import { ringStl } from '../core/stl.js';
import { testRingsStl } from '../core/testrings.js';

/** The requests that are answered with a file, and what writes it. */
const FILES = {
  stl: ({ ring }, library) => ringStl(ring, library),
  testrings: ({ ring, sizes }, library) => testRingsStl(ring, sizes, library),
};

/**
 * The engine, apart from the worker it runs in.
 * @param {(message: object, transfer?: ArrayBuffer[]) => void} post how the engine answers;
 *   the buffers in `transfer` are passed without copying
 * @returns {(message: object) => void} takes each message in; it never throws
 */
export function createEngine(post) {
  let library = null;
  const pending = new Map(); // slot → the newest mesh request, not yet computed

  const fail = (id, error) => post({ id, error: error?.message ?? String(error), name: error?.name ?? 'Error' });

  /** Posts what `make` gives, with the buffers `buffersOf` names in it, or why it failed. */
  function answer(id, make, buffersOf) {
    try {
      const result = make();
      post({ id, result }, buffersOf(result));
    } catch (error) {
      fail(id, error);
    }
  }

  function computeMesh(slot) {
    const { id, ring, detail, cut } = pending.get(slot);
    pending.delete(slot);
    answer(
      id,
      () => (cut ? buildCutBand(ring, detail, library, cut) : buildBand(ring, detail, library)),
      (mesh) => [mesh.positions.buffer, mesh.normals.buffer, mesh.indices.buffer, ...(mesh.outline ? [mesh.outline.buffer] : [])],
    );
  }

  return function receive(message) {
    const { type, id } = message ?? {};
    if (type === 'init') {
      library = message.library;
      return;
    }
    const isFile = Object.hasOwn(FILES, type);
    if (type !== 'mesh' && !isFile) {
      fail(id, new Error(`Unknown engine request: ${type}`));
      return;
    }
    if (!library) {
      fail(id, new Error('The engine has no library yet: init comes first'));
      return;
    }
    if (isFile) {
      answer(id, () => FILES[type](message, library), (bytes) => [bytes.buffer]);
      return;
    }
    const { slot } = message;
    const older = pending.get(slot);
    pending.set(slot, message);
    // A slot that was already waiting has its timer; it computes whatever is newest then.
    if (older) post({ id: older.id, superseded: true });
    else setTimeout(() => computeMesh(slot), 0);
  };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const receive = createEngine((message, transfer) => self.postMessage(message, transfer));
  self.onmessage = (event) => receive(event.data);
}
