// What the browser keeps between visits (design document, section 18, "Saved in the
// browser" and "Storage names", and section 8, "A saved design that cannot be read" and
// "Storage blocked or full"). The storage and the timers are passed in, so this runs in Node
// as well. Nothing here throws to the caller: a storage that fails is told through
// `onFailure`, and the app goes on without saving.
//
// With two tabs open the last write wins: there is no storage event listener.

import { isCorrected, readDesign, writeDesign } from '../core/design.js';
import { changeOf } from '../core/diff.js';
import { undoLine, redoLine } from '../core/describe.js';
import { upgradeStep } from '../core/migrate.js';
import { OPERATIONS } from '../core/ops.js';
import { cleanPrices } from '../core/price.js';
import { cleanInterface, firstInterface } from './interface.js';

export const DESIGN_KEY = 'ringcreator.design';
export const UI_KEY = 'ringcreator.ui';
export const PRICES_KEY = 'ringcreator.prices';
export const PICTURES_KEY = 'ringcreator.pictures';
export const UNREAD_KEY = 'ringcreator.design.unread';
export const STORAGE_NAMES = [DESIGN_KEY, UI_KEY, PRICES_KEY, PICTURES_KEY, UNREAD_KEY];

const ENVELOPE_VERSION = 1;
const KNOWN_OPERATIONS = [...OPERATIONS.map((entry) => entry.name), 'open'];
const IMAGE_START = ['data:image/webp;base64,', 'data:image/png;base64,'];

/**
 * Words for the undo and redo lines that say nothing: enough to see whether a line can be made.
 * They answer to every key, so it is the lines that refuse a ring or a property that is not there.
 */
const NO_WORDS = new Proxy({}, { get: () => 'x' });

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isImage = (data) => typeof data === 'string' && IMAGE_START.some((start) => data.startsWith(start));

/** Whether a step can be walked in both directions between two designs. */
function walkable(step, before, after, library) {
  if (!isObject(step) || typeof step.operation !== 'string' || !KNOWN_OPERATIONS.includes(step.operation)) return false;
  try {
    const change = changeOf(step.operation, step.args, before, after);
    undoLine(change, before, library, NO_WORDS);
    redoLine(change, after, library, NO_WORDS);
    return true;
  } catch {
    return false;
  }
}

/**
 * The saved history, cleaned: every design through the cleaner and every step upgraded with
 * them (section 32), and the history cut off on each side of the present design at the first
 * snapshot or step that cannot be used.
 * @returns {{saved: import('./history.js').History, corrected: boolean} | null} null when the
 *   present design cannot be read, or the envelope is damaged or newer
 */
function readHistory(raw, library) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(parsed) || parsed.version !== ENVELOPE_VERSION) return null;
  const { texts, at } = parsed;
  if (!Array.isArray(texts) || !Array.isArray(parsed.steps) || !Number.isInteger(at) || at < 0 || at >= texts.length) return null;

  const steps = parsed.steps.map(upgradeStep);
  const results = texts.map((text) => readDesign(text, library));
  if (results[at].status !== 'ok') return null;
  const designs = results.map((result) => (result.status === 'ok' ? result.design : null));
  /** Whether a step can stay: the designs on both sides of it can be read, and it can be walked. */
  const usable = (index) => Boolean(designs[index] && designs[index + 1]) && walkable(steps[index], designs[index], designs[index + 1], library);

  let low = at;
  while (low > 0 && usable(low - 1)) low -= 1;
  let high = at;
  while (usable(high)) high += 1;

  return {
    saved: {
      texts: designs.slice(low, high + 1).map(writeDesign),
      steps: steps.slice(low, high).map((step) => ({ operation: step.operation, args: step.args })),
      at: at - low,
    },
    corrected: isCorrected(results[at]),
  };
}

/**
 * @param {object} options
 * @param {object} options.library
 * @param {() => Storage | null} options.openStorage gives the storage; may throw or give null
 * @param {(fn: () => void, ms: number) => *} [options.setTimer] the global setTimeout by default
 * @param {(id: *) => void} [options.clearTimer] the global clearTimeout by default
 * @param {() => void} [options.onFailure] the design could not be saved (once per run of failures)
 * @param {() => void} [options.onSaved] the first write that worked after a failure
 */
export function createPersist({
  library, openStorage, setTimer, clearTimer, onFailure, onSaved,
}) {
  const delay = library.rules.store.saveDelay;
  const startTimer = (fn, ms) => (setTimer ?? ((f, m) => globalThis.setTimeout(f, m)))(fn, ms);
  const stopTimer = (id) => (clearTimer ?? ((i) => globalThis.clearTimeout(i)))(id);

  const storage = () => {
    try {
      return openStorage() ?? null;
    } catch {
      return null;
    }
  };
  const read = (key) => {
    try {
      return storage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  const readJson = (key) => {
    try {
      return JSON.parse(read(key));
    } catch {
      return null;
    }
  };

  // The design key must not be overwritten while what is there is not safe elsewhere: it
  // could not be read at all, or it could not be set aside.
  let designLocked = false;
  let timer = null;
  let waiting = { design: null, ui: null };
  let failing = false;

  const attempt = (fn) => {
    try {
      fn();
      return true;
    } catch {
      return false;
    }
  };
  const tell = (callback) => { attempt(() => callback?.()); };

  /** One write; when it fails the pictures go and it is tried once more. */
  function write(key, value) {
    if (attempt(() => storage().setItem(key, value))) return true;
    attempt(() => storage().removeItem(PICTURES_KEY));
    return attempt(() => storage().setItem(key, value));
  }

  function flush() {
    if (timer !== null) {
      stopTimer(timer);
      timer = null;
    }
    const { design, ui } = waiting;
    waiting = { design: null, ui: null };
    if (design === null && ui === null) return;
    let allWritten = true;
    if (design !== null) {
      const { texts, steps, at } = design;
      const text = JSON.stringify({ version: ENVELOPE_VERSION, texts, steps, at });
      allWritten = !designLocked && write(DESIGN_KEY, text) && allWritten;
    }
    if (ui !== null) allWritten = write(UI_KEY, JSON.stringify(ui)) && allWritten;
    if (!allWritten && !failing) {
      failing = true;
      tell(onFailure);
    } else if (allWritten && failing) {
      failing = false;
      tell(onSaved);
    }
  }

  function arm() {
    if (timer !== null) stopTimer(timer);
    timer = startTimer(() => {
      timer = null;
      flush();
    }, delay);
  }

  return {
    /**
     * @returns {{status: 'none'} | {status: 'unread'} | {status: 'ok', saved: import('./history.js').History, corrected: boolean}}
     */
    loadDesign() {
      let raw;
      try {
        raw = storage()?.getItem(DESIGN_KEY) ?? null;
      } catch {
        designLocked = true; // something may be there that cannot be seen
        return { status: 'none' };
      }
      if (raw === null) return { status: 'none' };
      const history = readHistory(raw, library);
      if (history) return { status: 'ok', ...history };
      // Set aside untouched; if that fails, the saved text must stay where it is.
      if (!attempt(() => storage().setItem(UNREAD_KEY, raw))) designLocked = true;
      return { status: 'unread' };
    },

    /** @returns {object} an interface object; the first one for anything unreadable */
    loadInterface() {
      const saved = readJson(UI_KEY);
      return saved === null ? firstInterface() : cleanInterface(saved, library);
    },

    /**
     * @returns {{still: {key: string, data: string, frame: [number, number]} | null, designs: Object<string, {key: string, data: string}>}}
     */
    loadPictures() {
      const result = { still: null, designs: {} };
      const stored = readJson(PICTURES_KEY);
      if (!isObject(stored)) return result;
      const { still, designs } = stored;
      if (isObject(still) && typeof still.key === 'string' && isImage(still.data) && Array.isArray(still.frame)
        && still.frame.length === 2 && still.frame.every((n) => typeof n === 'number' && n > 0 && n <= 1)) {
        result.still = { key: still.key, data: still.data, frame: [still.frame[0], still.frame[1]] };
      }
      if (isObject(designs)) {
        for (const { id } of library.designs.designs) {
          const entry = Object.hasOwn(designs, id) ? designs[id] : null;
          if (isObject(entry) && typeof entry.key === 'string' && isImage(entry.data)) {
            result.designs[id] = { key: entry.key, data: entry.data };
          }
        }
      }
      return result;
    },

    /** The last answer of the price Worker, or null. */
    loadPrices: () => cleanPrices(readJson(PRICES_KEY)),

    /** Written at once. A failure is silent: the prices are asked for again on the next visit. */
    savePrices(prices) {
      attempt(() => storage().setItem(PRICES_KEY, JSON.stringify(prices)));
    },

    /** Written `saveDelay` ms after the last call to this or to `saveInterface`. */
    saveDesign(state) {
      waiting.design = state;
      arm();
    },

    saveInterface(ui) {
      waiting.ui = ui;
      arm();
    },

    /** Writes at once what is waiting: the page is being hidden. */
    flush,

    /** Written at once. A failure is silent: the pictures are only a convenience. */
    savePictures(pictures) {
      if (!attempt(() => storage().setItem(PICTURES_KEY, JSON.stringify(pictures)))) {
        attempt(() => storage().removeItem(PICTURES_KEY));
      }
    },
  };
}
