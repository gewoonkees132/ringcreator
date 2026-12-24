// The library as the app passes it to the core: one object, a key per file of library/.

import { loadScene } from '../../tools/load-library.mjs';

export { loadLibrary, loadScene } from '../../tools/load-library.mjs';

const [from, to] = loadScene().views.cut.keep;
/** The half of a ring that the cut-open view keeps, as buildCutBand takes it. */
export const HALF = { from, to };

/** The library without the numbers for feet and borders: every point then stays on the grid, at rest and in a file too (section 33, D154 and D155). */
export const withoutBorders = (library) => ({ ...library, rules: { ...library.rules, relief: { ...library.rules.relief, borders: undefined } } });

/** A deep copy, for a test that needs a library or a design with one number changed. */
export function copyOf(value) {
  return JSON.parse(JSON.stringify(value));
}
