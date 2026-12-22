// The history of a design: snapshots of its text and the steps between them (design
// document, section 8, "Undo and redo", and section 18, "Store"; D87). Pure: every
// function takes a state and gives a new one, so the state is plain data that can be saved.
//
// A state is { texts, steps, at }. `texts` are design texts (writeDesign), `texts[at]` is
// the present one, and `steps[i]` leads from `texts[i]` to `texts[i + 1]`, so there is
// always one more text than there are steps.

/**
 * @typedef {{operation: string, args: object}} Step
 * @typedef {{texts: string[], steps: Step[], at: number}} History
 */

/** A history of one text and no steps. @returns {History} */
export function startHistory(text) {
  return { texts: [text], steps: [], at: 0 };
}

/** The text of the design on show. */
export const presentText = (history) => history.texts[history.at];

/**
 * The history with at most `limit` steps. The oldest go first, but never the present text or
 * anything after it; what is still too many goes from the steps that were undone, the last
 * ones first. The owner may lower the limit, so the present text can stand anywhere.
 * @returns {History}
 */
export function trimHistory(history, limit) {
  const extra = history.steps.length - limit;
  if (extra <= 0) return history;
  const first = Math.min(extra, history.at);
  return { texts: history.texts.slice(first, first + limit + 1), steps: history.steps.slice(first, first + limit), at: history.at - first };
}

/**
 * A new step to a new text. It drops everything after the present text, and the oldest
 * step when there are more than `limit`.
 * @returns {History}
 */
export function pushStep(history, step, text, limit) {
  const texts = [...history.texts.slice(0, history.at + 1), text];
  const steps = [...history.steps.slice(0, history.at), step];
  return trimHistory({ texts, steps, at: texts.length - 1 }, limit);
}

/** The present text replaced without a step; the steps before and after stay. @returns {History} */
export function replacePresent(history, text) {
  const texts = history.texts.slice();
  texts[history.at] = text;
  return { texts, steps: history.steps, at: history.at };
}

/** One step back, or null at the start. @returns {History | null} */
export function stepBack(history) {
  return history.at > 0 ? { ...history, at: history.at - 1 } : null;
}

/** One step forward, or null at the end. @returns {History | null} */
export function stepForward(history) {
  return history.at < history.steps.length ? { ...history, at: history.at + 1 } : null;
}
