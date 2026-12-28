// The import rules of ARCHITECTURE.md, checked on every module of the app, the
// server and the tools: who may import what, and no import cycles.
// After Vasecreator's test of the same name. Only the owner changes these rules.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FOLDERS = ['core', 'render', 'store', 'worker', 'ui', 'server', 'guide', 'tools'];
const ROOT_MODULES = ['main.js'];

// Who may import what, by path prefix; a file follows the longest prefix that
// matches it. A prefix ending in / or : covers what starts with it; any other
// covers itself and what lies below it (vendor/three-r188 covers its build files).
// library/ and i18n/ are data: main.js fetches them and passes them in.
const RULES = {
  'core/': ['core/'],
  'render/': ['core/', 'render/', 'vendor/three-r188'],
  'store/': ['core/', 'store/'],
  'worker/': ['core/', 'worker/'],
  'ui/': ['core/', 'store/', 'ui/'],
  'main.js': ['core/', 'render/', 'store/', 'ui/', 'worker/'],
  'server/': ['core/', 'server/', 'library/prices.json'],
  'guide/': ['core/', 'render/', 'guide/', 'vendor/three-r188'],
  'guide/scenes/': [], // the small stage hands a scene all that it needs
  'tools/': ['core/', 'server/', 'tools/', 'node:'],
};

const covers = (prefix, path) =>
  /[/:]$/.test(prefix) ? path.startsWith(prefix) : path === prefix || path.startsWith(`${prefix}/`);

function modules() {
  const found = ROOT_MODULES.filter((file) => existsSync(join(ROOT, file)));
  const walk = (dir) => {
    for (const name of readdirSync(join(ROOT, dir))) {
      const path = `${dir}/${name}`;
      if (name === 'node_modules') continue;
      if (statSync(join(ROOT, path)).isDirectory()) walk(path);
      else if (/\.m?js$/.test(name)) found.push(path);
    }
  };
  FOLDERS.filter((dir) => existsSync(join(ROOT, dir))).forEach(walk);
  return found;
}

// What a module imports, comments left out: `import … from`, `export … from`,
// `import '…'`, `import('…')` and a worker's `new URL('….js', import.meta.url)`.
// Relative paths come back from the repository root; bare names as written.
const IMPORT = /\b(?:import|export)\s[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(?\s*['"]([^'"]+)['"]|\bnew URL\(\s*['"]([^'"]+\.m?js)['"]/g;
function parseImports(source, file) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  return [...code.matchAll(IMPORT)].map((m) => {
    const spec = m[1] ?? m[2] ?? m[3];
    return spec.startsWith('.') ? posix.normalize(posix.join(posix.dirname(file), spec)) : spec;
  });
}

// What a module imports against the rules: a list of complaints, empty when all is well.
function violations(file, imports) {
  const rule = Object.keys(RULES).filter((prefix) => covers(prefix, file)).sort((a, b) => b.length - a.length)[0];
  if (!rule) return [`${file}: no rule covers this module`];
  return imports
    .filter((target) => !RULES[rule].some((prefix) => covers(prefix, target)))
    .map((target) => `${file} imports ${target}`);
}

const graph = new Map(modules().map((file) => [file, parseImports(readFileSync(join(ROOT, file), 'utf8'), file)]));

test('each module imports only what ARCHITECTURE.md allows it', () => {
  const broken = [...graph].flatMap(([file, imports]) => violations(file, imports));
  assert.deepEqual(broken, []);
});

test('no import cycles between modules', () => {
  const state = new Map();
  const cycles = [];
  const visit = (file, path) => {
    state.set(file, 'open');
    for (const next of graph.get(file) ?? []) {
      if (!graph.has(next)) continue;
      if (state.get(next) === 'open') cycles.push([...path.slice(path.indexOf(next)), next].join(' -> '));
      else if (!state.has(next)) visit(next, [...path, next]);
    }
    state.set(file, 'done');
  };
  for (const file of graph.keys()) if (!state.has(file)) visit(file, [file]);
  assert.deepEqual(cycles, []);
});

test('the rules see every form of import', () => {
  const sample = `
    import { a } from './a.js';
    import b from "../core/b.js";
    import {
      c1,
      c2,
    } from './c.js';
    export { d } from './sub/d.js';
    export * from './sub/e.js';
    import './f.js';
    const g = await import('./g.js');
    const w = new Worker(new URL('../worker/engine.js', import.meta.url), { type: 'module' });
    import * as THREE from '../vendor/three-r188/three.module.js';
    import prices from '../library/prices.json' with { type: 'json' };
    import { readFileSync } from 'node:fs';
    // import hidden from './line-comment.js';
    /* import hidden from './block-comment.js'; */
  `;
  assert.deepEqual(parseImports(sample, 'render/sample.js'), [
    'render/a.js', 'core/b.js', 'render/c.js', 'render/sub/d.js', 'render/sub/e.js', 'render/f.js',
    'render/g.js', 'worker/engine.js', 'vendor/three-r188/three.module.js', 'library/prices.json', 'node:fs',
  ]);
});

test('the rules refuse what ARCHITECTURE.md forbids', () => {
  // Allowed.
  assert.deepEqual(violations('core/ops.js', ['core/design.js']), []);
  assert.deepEqual(violations('render/stage.js', ['core/band.js', 'render/tent.js', 'vendor/three-r188/three.module.js']), []);
  assert.deepEqual(violations('store/store.js', ['core/ops.js', 'store/history.js']), []);
  assert.deepEqual(violations('worker/engine.js', ['core/stl.js']), []);
  assert.deepEqual(violations('ui/steps/width.js', ['core/suggest.js', 'store/store.js', 'ui/controls/slider.js']), []);
  assert.deepEqual(violations('main.js', ['core/design.js', 'render/stage.js', 'store/store.js', 'ui/frame.js', 'worker/client.js']), []);
  assert.deepEqual(violations('server/worker.js', ['core/price.js', 'server/bounds.js', 'library/prices.json']), []);
  assert.deepEqual(violations('guide/scene.js', ['core/band.js', 'render/tent.js', 'vendor/three-r188/three.module.js']), []);
  assert.deepEqual(violations('tools/build-schema.mjs', ['core/fields.js', 'server/bounds.js', 'node:fs']), []);
  // Forbidden.
  assert.deepEqual(violations('core/ops.js', ['store/store.js']), ['core/ops.js imports store/store.js']);
  assert.deepEqual(violations('core/ops.js', ['node:fs']), ['core/ops.js imports node:fs']);
  assert.deepEqual(violations('core/band.js', ['vendor/three-r188/three.module.js']), ['core/band.js imports vendor/three-r188/three.module.js']);
  assert.deepEqual(violations('ui/frame.js', ['render/stage.js']), ['ui/frame.js imports render/stage.js']);
  assert.deepEqual(violations('ui/frame.js', ['worker/client.js']), ['ui/frame.js imports worker/client.js']);
  assert.deepEqual(violations('ui/frame.js', ['vendor/three-r188/three.module.js']), ['ui/frame.js imports vendor/three-r188/three.module.js']);
  assert.deepEqual(violations('render/stage.js', ['ui/frame.js']), ['render/stage.js imports ui/frame.js']);
  assert.deepEqual(violations('render/stage.js', ['three']), ['render/stage.js imports three']);
  assert.deepEqual(violations('store/store.js', ['ui/frame.js']), ['store/store.js imports ui/frame.js']);
  assert.deepEqual(violations('worker/engine.js', ['render/stage.js']), ['worker/engine.js imports render/stage.js']);
  assert.deepEqual(violations('server/worker.js', ['library/metals.json']), ['server/worker.js imports library/metals.json']);
  assert.deepEqual(violations('server/worker.js', ['store/prices.js']), ['server/worker.js imports store/prices.js']);
  assert.deepEqual(violations('guide/page.js', ['ui/frame.js']), ['guide/page.js imports ui/frame.js']);
  assert.deepEqual(violations('guide/scenes/karat.js', ['guide/scene.js']), ['guide/scenes/karat.js imports guide/scene.js']);
  assert.deepEqual(violations('elsewhere/x.js', []), ['elsewhere/x.js: no rule covers this module']);
});

test('the rules read the modules that exist', () => {
  assert.ok(graph.has('core/math.js'), 'core/math.js was not read');
  assert.ok(graph.get('tools/check-push.mjs').includes('node:child_process'));
});
