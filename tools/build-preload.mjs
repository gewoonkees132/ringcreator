// Writes the list of modules into index.html, for early loading (design document, section
// 18, "No build step"). Without it a browser finds the modules one layer at a time, each
// with a trip to the server; with it, it asks for all of them at once. Run it with
// `npm run preload` after adding, removing or renaming a module; test/page.test.js fails
// while the list is out of date.

import { readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const PAGE = new URL('index.html', ROOT);
const ENTRY = 'main.js';
// The readout of ?speed is for the review only: a visitor does not wait for it.
const LEFT_OUT = ['ui/speed.js'];
const START = '  <!-- modules: written by npm run preload -->\n';
const END = '  <!-- /modules -->\n';

// `import … from`, `export … from`, `import '…'`, and `import('…')` for later. The engine of
// the worker is not among them: a worker loads modules of its own.
const STATIC = /\b(?:import|export)\s[^'"`;()]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*['"]([^'"]+)['"]/g;
const LATER = /\bimport\(\s*['"]([^'"]+)['"]/g;

function importsOf(path) {
  const code = readFileSync(new URL(path, ROOT), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const resolve = (spec) => posix.normalize(posix.join(posix.dirname(path), spec));
  const found = (pattern) => [...code.matchAll(pattern)].map((match) => resolve(match[1] ?? match[2]));
  return { now: found(STATIC), later: found(LATER) };
}

/**
 * Every module a visitor's page runs, in the order a browser finds them.
 * @returns {{path: string, later: boolean}[]} `later` is a module that only an `import()`
 *   leads to: the 3D library and the stage, which the page does not wait for
 */
export function moduleList() {
  const list = new Map();
  const walk = (starts, later) => {
    const queue = [...starts];
    const next = [];
    while (queue.length) {
      const path = queue.shift();
      if (list.has(path) || LEFT_OUT.includes(path)) continue;
      list.set(path, later);
      const imports = importsOf(path);
      queue.push(...imports.now);
      next.push(...imports.later);
    }
    return next;
  };
  let starts = walk([ENTRY], false);
  while (starts.length) starts = walk(starts, true);
  return [...list].map(([path, later]) => ({ path, later }));
}

/** The page with the list in it brought up to date. */
export function withModules(html) {
  const [from, to] = [html.indexOf(START), html.indexOf(END)];
  if (from < 0 || to < from) throw new Error('index.html has no place for the list of modules');
  const lines = moduleList().map(({ path, later }) => `  <link rel="modulepreload" href="${path}"${later ? ' fetchpriority="low"' : ''}>\n`);
  return html.slice(0, from) + START + lines.join('') + html.slice(to);
}

if (import.meta.main) {
  writeFileSync(PAGE, withModules(readFileSync(PAGE, 'utf8')));
  console.log(`Wrote ${moduleList().length} modules to ${fileURLToPath(PAGE)}`);
}
