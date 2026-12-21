// The library as the app passes it to the core: one object, a key per file of library/.

export { loadLibrary, loadScene } from '../../tools/load-library.mjs';

/** A deep copy, for a test that needs a library or a design with one number changed. */
export function copyOf(value) {
  return JSON.parse(JSON.stringify(value));
}
