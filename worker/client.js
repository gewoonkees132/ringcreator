// The main thread's side of the engine worker (design document, section 16). It runs twice: once for the
// light meshes that follow a hand, and once for what takes longer, so that a hand never waits for that.
//
// mesh() keeps only the latest request per slot, but not by dropping what is done: the
// worker drops the requests it has not started, and a mesh it did finish is delivered even
// when a newer request for that slot is waiting. On a slow phone every request is overtaken
// during a drag, and dropping them all would freeze the picture until the finger lifts.
// Only a mesh older than one already delivered for its slot is dropped.

const start = () => new Worker(new URL('./engine.js', import.meta.url), { type: 'module' });
// The one for what takes longer starts first. It makes the first picture of a pair without beads or a pattern, and from cache a module
// comes one round trip later to the worker that asks for it second.
const startBoth = () => [start(), start()].reverse();

/**
 * @param {{library: object, workers?: {postMessage: Function, onmessage: Function, onerror: Function, terminate: Function}[]}} options
 *   `workers` is for the tests, one or two; without it the engine starts in two Web Workers
 * @returns {{
 *   mesh: (slot: string, ring: import('../core/details.js').PictureRing, detail: 'rest'|'drag', cut?: {from: number, to: number}) => Promise<object | null>,
 *   stl: (ring: import('../core/profile.js').Ring) => Promise<Blob>,
 *   testRings: (ring: import('../core/profile.js').Ring, sizes: number[]) => Promise<Blob>,
 *   grain: (surface: string) => Promise<Uint8Array>,
 *   dispose: () => void,
 * }} `mesh` resolves with what buildPicture gives, of the ring cut open when `cut` names the
 *   part of the circle to keep; null when a newer request for the same slot overtook this one
 */
export function createMeshClient({ library, workers = startBoth() }) {
  const [quick, slow = quick] = workers;
  const waiting = new Map(); // id → { resolve, reject, slot }; only a mesh has a slot
  const latest = new Map(); // slot → the id last asked for
  const delivered = new Map(); // slot → the id last delivered
  let nextId = 1;
  let disposed = false;
  let broken = null;

  const hear = (event) => {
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
  const fail = (event) => {
    event.preventDefault?.();
    broken = new Error(event.message || 'The engine stopped working');
    for (const job of waiting.values()) job.reject(broken);
    waiting.clear();
  };

  for (const worker of workers) {
    worker.onmessage = hear;
    worker.onerror = fail;
    worker.postMessage({ type: 'init', library });
  }

  function request(message) {
    if (disposed) return Promise.reject(new Error('The engine has been closed'));
    if (broken) return Promise.reject(broken);
    const id = nextId++;
    return new Promise((resolve, reject) => {
      // A ring that cannot be posted throws here, which rejects the promise.
      (message.detail === 'drag' ? quick : slow).postMessage({ ...message, id });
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
      for (const worker of workers) worker.terminate();
      for (const job of waiting.values()) {
        if (job.slot !== undefined) job.resolve(null);
        else job.reject(new Error('The engine has been closed'));
      }
      waiting.clear();
    },
  };
}
