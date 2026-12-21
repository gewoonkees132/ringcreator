// Wires the app: loads the data, starts the worker and the stage, and shows the design.
// Build step 4a: the Classic pair on the stage, and nothing else yet. The store, the
// frame and the steps follow in step 5.

import { firstDesign } from './core/design.js';
import { LIBRARY_FILES } from './core/library.js';
import { createStage } from './render/stage.js';
import { createMeshClient } from './worker/client.js';

async function loadJson(path) {
  const answer = await fetch(path);
  if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
  return answer.json();
}

/** The library as the core takes it (a key per file of library/), and the scene for the stage. */
async function loadData() {
  const keys = Object.keys(LIBRARY_FILES);
  const [scene, ...files] = await Promise.all([
    loadJson('library/scene.json'),
    ...keys.map((key) => loadJson(`library/${LIBRARY_FILES[key]}`)),
  ]);
  return { scene, library: Object.fromEntries(keys.map((key, index) => [key, files[index]])) };
}

/** Side by side or stacked (section 2). The rule itself is in app.css. */
const layoutNow = () => (getComputedStyle(document.documentElement).getPropertyValue('--layout').trim() === 'laptop' ? 'laptop' : 'phone');

async function start() {
  const { scene, library } = await loadData();
  const canvas = document.getElementById('stage');
  const meshes = createMeshClient({ library });
  // ?light=one-tent shows the experiment of section 17, for the review pictures only.
  const light = new URLSearchParams(location.search).get('light');
  const stage = createStage({ canvas, library, scene, meshes, light });

  const fit = () => {
    const { width, height } = canvas.parentElement.getBoundingClientRect();
    stage.resize(width, height, layoutNow(), window.devicePixelRatio);
  };
  new ResizeObserver(fit).observe(canvas.parentElement);
  // A change of zoom or of screen changes the pixel ratio without changing the box.
  window.addEventListener('resize', fit);
  fit();

  app.library = library;
  app.stage = stage;
  app.design = firstDesign(library);
  app.show = (design) => {
    app.design = design;
    stage.show(design);
  };
  const ready = new Promise((done) => { stage.on('ready', done); });
  stage.on('error', (error) => console.error(error));
  app.show(app.design);
  await ready;
}

/**
 * The running app, for tools/screenshots.mjs and the `verify` skill: a page reaches it
 * with `(await import('/main.js')).app`. `ready` resolves when the first picture is drawn.
 */
export const app = { ready: null, library: null, stage: null, design: null, show: null };
app.ready = start();
