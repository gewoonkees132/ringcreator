// The store: the design on show, its undo history and the three verbs that change it
// (design document, section 18, "Store", section 8, section 32 and D87). Pure of the browser: it knows
// no storage and no timer; `store/persist.js` keeps what `state()` gives.
//
// A drag is `change`, `change`, ... and one `commit`. Every call of either applies its
// operation to the present snapshot, so calls do not add up, and only the commit writes a
// step. `revert` ends a drag that is taken back.

import { firstDesign, readDesign, writeDesign } from '../core/design.js';
import { changeOf } from '../core/diff.js';
import { applyOperation } from '../core/ops.js';
import {
  presentText, pushStep, replacePresent, startHistory, stepBack, stepForward, trimHistory,
} from './history.js';

/** The design a text stands for. A text that was saved has passed the cleaner before. */
function designOf(text, library) {
  const result = readDesign(text, library);
  if (result.status !== 'ok') throw new RangeError('A design text of the history cannot be read');
  return result.design;
}

/** The text of a design with the following taken out, to see whether that was all that changed. */
function withoutFollowing(design) {
  return writeDesign({ ...design, base: { ...design.base, thicknessFollows: false } });
}

/** The operations that change more than any other one of the same step. */
const WHOLE = ['startFrom', 'setRingCount'];

/**
 * @param {{library: object, saved?: import('./history.js').History | null}} options
 *   `saved` is the history that `persist.loadDesign()` gave; without it this is a first visit.
 */
export function createStore({ library, saved }) {
  const limit = library.rules.store.undoSteps;
  const listeners = new Set();

  let history;
  let present; // the design of the present text
  try {
    if (!saved) throw new RangeError('first visit');
    present = designOf(presentText(saved), library);
    history = trimHistory(saved, limit);
  } catch {
    present = firstDesign(library);
    history = startHistory(writeDesign(present));
  }
  let dragged = null; // the design of a drag that is going on

  const shown = () => dragged ?? present;
  const setHistory = (next, design) => {
    history = next;
    present = design;
  };
  const tell = (kind, notes) => {
    const event = { kind, design: shown(), notes };
    for (const listener of [...listeners]) listener(event);
  };

  function walk(direction) {
    const before = shown();
    dragged = null;
    const next = direction === 'undo' ? stepBack(history) : stepForward(history);
    if (!next) {
      // There is nothing to walk, but a drag that was going on is taken back.
      if (shown() !== before) tell('change', []);
      return null;
    }
    const stepAt = direction === 'undo' ? next.at : history.at;
    const { operation, args } = history.steps[stepAt];
    const first = designOf(history.texts[stepAt], library);
    const second = designOf(history.texts[stepAt + 1], library);
    const change = changeOf(operation, args, first, second);
    setHistory(next, direction === 'undo' ? first : second);
    tell(direction, []);
    return { change, design: present };
  }

  return {
    /** The design on show; during a drag, the dragged one. */
    design: shown,

    /**
     * For dragging: the operation on the design as it was when the drag began. No history.
     * @returns {object[]} the notes of the operation
     */
    change(operation, args) {
      const result = applyOperation(present, operation, args, library);
      const before = writeDesign(shown());
      dragged = result.design;
      if (writeDesign(dragged) !== before) tell('change', result.notes);
      return result.notes;
    },

    /**
     * One undo step, and the end of a drag. A commit that leaves the text as it was writes
     * no step; one that changes the following of the thickness and nothing else replaces the
     * present text without one.
     *
     * A list, `commit([{ operation, args }, …])`, is applied in order and is one step
     * together: "Make it 3.0 mm wide" sets a width and chooses a detail. If one of the
     * operations throws, nothing has changed. The history keeps the one that Undo and Redo
     * name: the last that changed something, so what was asked for comes after what makes room
     * for it. A whole design and the number of rings go before any other.
     * @param {string | {operation: string, args?: object}[]} operation
     * @param {object} [args] the arguments of a single operation
     * @returns {object[]} the notes of the operations
     */
    commit(operation, args) {
      const list = Array.isArray(operation) ? operation : [{ operation, args }];
      const notes = [];
      const changed = [];
      let design = present;
      for (const each of list) {
        const result = applyOperation(design, each.operation, each.args, library);
        if (withoutFollowing(result.design) !== withoutFollowing(design)) changed.push(each);
        design = result.design;
        notes.push(...result.notes);
      }
      dragged = null;
      const text = writeDesign(design);
      if (text !== presentText(history)) {
        if (withoutFollowing(present) === withoutFollowing(design)) setHistory(replacePresent(history, text), design);
        else {
          const named = changed.find((each) => WHOLE.includes(each.operation)) ?? changed.at(-1);
          const step = { operation: named.operation, args: JSON.parse(JSON.stringify(named.args ?? {})) };
          setHistory(pushStep(history, step, text, limit), design);
        }
      }
      tell('commit', notes);
      return notes;
    },

    /** Takes back what a drag showed: the design is again as it was when the drag began. */
    revert() {
      const before = shown();
      dragged = null;
      if (writeDesign(before) !== presentText(history)) tell('change', []);
    },

    /**
     * The whole design replaced by one that has passed the cleaner: an opened link. With a
     * saved step it is one undo step called `open`; without, the history stays empty.
     */
    open(design) {
      dragged = null;
      const text = writeDesign(design);
      if (history.steps.length === 0) {
        setHistory(startHistory(text), design);
      } else if (text !== presentText(history)) {
        setHistory(pushStep(history, { operation: 'open', args: {} }, text, limit), design);
      }
      tell('open', []);
    },

    /** @returns {{change: {property: string, ring: 0|1|null}, design: object} | null} */
    undo: () => walk('undo'),
    /** @returns {{change: {property: string, ring: 0|1|null}, design: object} | null} */
    redo: () => walk('redo'),

    canUndo: () => history.at > 0,
    canRedo: () => history.at < history.steps.length,
    /** Whether the visitor has a design of their own: a saved step, done or undone. */
    hasOwnDesign: () => history.steps.length > 0,
    /** The history to save. Never the dragged design. */
    state: () => history,

    /** @returns {() => void} a function that stops listening */
    on(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
