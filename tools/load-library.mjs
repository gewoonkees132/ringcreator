// Reads the library from disk into the one object the core takes: a key per file of
// library/ (core/library.js names them). The app fetches the same files in main.js.

import { readFileSync } from 'node:fs';
import { LIBRARY_FILES } from '../core/library.js';

export function loadLibrary() {
  const library = {};
  for (const [key, file] of Object.entries(LIBRARY_FILES)) {
    library[key] = JSON.parse(readFileSync(new URL(`../library/${file}`, import.meta.url), 'utf8'));
  }
  return library;
}

/** library/scene.json: the tents, the views, the shadows and the cut face. The stage takes it; the core does not. */
export function loadScene() {
  return JSON.parse(readFileSync(new URL('../library/scene.json', import.meta.url), 'utf8'));
}
