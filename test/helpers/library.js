// The library as the app passes it to the core: one object, a key per file of library/.

import { loadScene } from '../../tools/load-library.mjs';

export { loadLibrary, loadScene } from '../../tools/load-library.mjs';

const [from, to] = loadScene().views.cut.keep;
/** The half of a ring that the cut-open view keeps, as buildCutBand takes it. */
export const HALF = { from, to };

/** A deep copy, for a test that needs a library or a design with one number changed. */
export function copyOf(value) {
  return JSON.parse(JSON.stringify(value));
}
