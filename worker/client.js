// The main thread's side of the engine worker (design document, section 16).
//
// mesh() keeps only the latest request per slot, but not by dropping what is done: the
// worker drops the requests it has not started, and a mesh it did finish is delivered even
// when a newer request for that slot is waiting. On a slow phone every request is overtaken
// during a drag, and dropping them all would freeze the picture until the finger lifts.
// Only a mesh older than one already delivered for its slot is dropped.

/**
 * @param {{library: object, worker?: {postMessage: Function, onmessage: Function, onerror: Function, terminate: Function}}} options
 *   `worker` is for the tests; without it the engine starts in a Web Worker
 * @returns {{
 *   mesh: (slot: string, ring: import('../core/details.js').PictureRing, detail: 'rest'|'drag', cut?: {from: number, to: number}) => Promise<object | null>,
 *   stl: (ring: import('../core/profile.js').Ring) => Promise<Uint8Array>,
 *   testRings: (ring: import('../core/profile.js').Ring, sizes: number[]) => Promise<Uint8Array>,
 *   grain: (surface: string) => Promise<Uint8Array>,
 *   dispose: () => void,
 * }} `mesh` resolves with what buildPicture gives, of the ring cut open when `cut` names the
 *   part of the circle to keep; null when a newer request for the same slot overtook this one
 */
export function createMeshClient({ library, worker = new Worker(new URL('./engine.js', import.meta.url), { type: 'module' }) }) {
  const waiting = new Map(); // id → { resolve, reject, slot }; only a mesh has a slot
  const latest = new Map(); // slot → the id last asked for
  const delivered = new Map(); // slot → the id last delivered
  let nextId = 1;
  let disposed = false;
  let broken = null;

  worker.postMessage({ type: 'init', library });

  worker.onmessage = (event) => {
    const message = event.data;
    const job = waiting.get(message.id);
    if (!job) return;
    waiting.delete(message.id);
    const isMesh = job.slot !== undefined;
    if (message.error !== undefined) {
      // A failed mesh that is no longer wanted is not worth reporting.
      if (isMesh && latest.get(job.slot) !== message.id) {
        job.resolve(null);
        return;
      }
      const error = new Error(message.error);
      error.name = message.name ?? 'Error';
      job.reject(error);
      return;
    }
    if (message.superseded || (isMesh && message.id < delivered.get(job.slot))) {
      job.resolve(null);
      return;
    }
    if (isMesh) delivered.set(job.slot, message.id);
    job.resolve(message.result);
  };

  // An error event means the worker itself failed (it did not load, or threw outside a
  // request); it answers nothing after that, so later requests fail at once.
  worker.onerror = (event) => {
    event.preventDefault?.();
    broken = new Error(event.message || 'The engine stopped working');
    for (const job of waiting.values()) job.reject(broken);
    waiting.clear();
  };

  function request(message) {
    if (disposed) return Promise.reject(new Error('The engine has been closed'));
    if (broken) return Promise.reject(broken);
    const id = nextId++;
    return new Promise((resolve, reject) => {
      // A ring that cannot be posted throws here, which rejects the promise.
      worker.postMessage({ ...message, id });
      waiting.set(id, { resolve, reject, slot: message.slot });
      if (message.slot !== undefined) latest.set(message.slot, id);
    });
  }

  return {
    mesh: (slot, ring, detail, cut) => request({ type: 'mesh', slot, ring, detail, ...(cut ? { cut } : {}) }),
    stl: (ring) => request({ type: 'stl', ring }),
    testRings: (ring, sizes) => request({ type: 'testrings', ring, sizes }),
    grain: (surface) => request({ type: 'grain', surface }),
    dispose() {
      if (disposed) return;
      disposed = true;
      worker.terminate();
      for (const job of waiting.values()) {
        if (job.slot !== undefined) job.resolve(null);
        else job.reject(new Error('The engine has been closed'));
      }
      waiting.clear();
    },
  };
}
