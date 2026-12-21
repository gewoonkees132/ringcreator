// The library as the app passes it to the core: one object, a key per file of library/.

import { readFileSync } from 'node:fs';
import { LIBRARY_FILES } from '../../core/library.js';

export function loadLibrary() {
  const library = {};
  for (const [key, file] of Object.entries(LIBRARY_FILES)) {
    library[key] = JSON.parse(readFileSync(new URL(`../../library/${file}`, import.meta.url), 'utf8'));
  }
  return library;
}

/** A deep copy, for a test that needs a library with one number changed. */
export function copyOf(value) {
  return JSON.parse(JSON.stringify(value));
}
