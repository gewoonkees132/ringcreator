// Wires the app: loads the data, reads what the browser kept, puts the interface on the page
// and brings the stage when the 3D library is in. The page works before that.

import { LIBRARY_FILES } from './core/library.js';
import { systemForLanguage } from './core/sizes.js';
import { isLink, readLink } from './store/link.js';
import { createPersist } from './store/persist.js';
import { createPrices } from './store/prices.js';
import { createStore } from './store/store.js';
import { createApp } from './ui/app.js';
import { browserLanguage, createWords } from './ui/i18n.js';
import { createStageBox } from './ui/stagebox.js';
import { createMeshClient } from './worker/client.js';

// The 3D library is most of the download, so nothing waits for it: it is fetched beside
// the rest, and the stage takes over when it is there.
const stageModule = import('./render/stage.js');
stageModule.catch(() => {}); // told where it is awaited

const PATIENCE = 20_000; // milliseconds for today's prices

async function loadJson(path, options) {
  const answer = await fetch(path, options);
  if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
  return answer.json();
}

const loadWords = (language) => loadJson(`i18n/${language}.json`);

/** The library as the core takes it (a key per file of library/), and the scene for the stage. */
async function loadData() {
  const keys = Object.keys(LIBRARY_FILES);
  const [scene, ...files] = await Promise.all([
    loadJson('library/scene.json'),
    ...keys.map((key) => loadJson(`library/${LIBRARY_FILES[key]}`)),
  ]);
  return { scene, library: Object.fromEntries(keys.map((key, index) => [key, files[index]])) };
}

/** Side by side or stacked, and whether side by side is compact (section 2). The rule is in app.css. */
function layoutNow() {
  const style = getComputedStyle(document.documentElement);
  return {
    layout: style.getPropertyValue('--layout').trim() === 'laptop' ? 'laptop' : 'phone',
    compact: style.getPropertyValue('--compact').trim() === '1',
  };
}

/** A short text that changes when any of these numbers does: a checksum (FNV-1a), not a secret. */
function stampOf(...data) {
  let sum = 0x811C9DC5;
  for (const character of JSON.stringify(data)) sum = Math.imul(sum ^ character.codePointAt(0), 0x01000193) >>> 0;
  return sum.toString(36);
}

/** The share link in the address, read; or null. The address is cleaned, whatever the link holds. */
function takeLink(library) {
  const { hash, pathname, search } = location;
  if (!isLink(hash)) return null;
  history.replaceState(history.state, '', pathname + search);
  return readLink(hash, library);
}

async function start() {
  const guess = browserLanguage(navigator.languages);
  const [{ scene, library }, guessed] = await Promise.all([loadData(), loadWords(guess)]);

  const persist = createPersist({ library, openStorage: () => window.localStorage });
  const ui = persist.loadInterface();
  const saved = persist.loadDesign();
  const store = createStore({ library, saved: saved.status === 'ok' ? saved.saved : null });
  const words = createWords({ language: guess, words: guessed, load: loadWords });
  if (ui.language) await words.use(ui.language);

  const prices = createPrices({ library, persist, ask: () => loadJson('api/prices', { signal: AbortSignal.timeout(PATIENCE) }) });
  const link = await takeLink(library);

  const box = createStageBox();
  // One worker for the meshes and the files, started when the first of them is asked for.
  let engine = null;
  const meshes = () => (engine ??= createMeshClient({ library }));
  const canvas = document.createElement('canvas');
  canvas.id = 'stage';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  const returning = saved.status === 'ok';
  const { model, share, receive } = createApp({
    canvas,
    library,
    words,
    store,
    persist,
    stage: box,
    prices,
    // Without a design to come back to, a visit starts at the first step.
    ui: returning ? ui : { ...ui, step: 'start' },
    returning,
    cutReturn: scene.motion.cutReturn * 1000,
    system: systemForLanguage(navigator.languages[0], library),
    stamp: stampOf(scene, library.metals, library.finishes),
    greeting: saved.status === 'unread' ? words.t('message.saved-unreadable')
      : returning && saved.corrected ? words.t('message.corrected.saved') : null,
    link,
    layout: layoutNow,
    stl: (ring) => meshes().stl(ring),
  });
  Object.assign(app, { library, store, model, share });
  prices.start();

  // A link that is pasted into the page while it is open.
  window.addEventListener('hashchange', async () => {
    const next = await takeLink(library);
    if (next) receive(next);
  });
  // What waits to be saved is written at once when the page goes out of sight.
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist.flush(); });
  window.addEventListener('pagehide', () => persist.flush());

  const { createStage } = await stageModule;
  // ?light=one-tent shows the experiment of section 17, for the review pictures only.
  const light = new URLSearchParams(location.search).get('light');
  const stage = createStage({ canvas, library, scene, meshes: meshes(), light });
  app.stage = stage;
  const ready = new Promise((done) => { stage.on('ready', done); });
  stage.on('error', (error) => console.error(error));
  box.attach(stage);
  await ready;
}

/**
 * The running app, for the tools and the `verify` skill: a page reaches it with
 * `(await import('/main.js')).app`. `ready` resolves when the first live picture is drawn.
 * `store` changes the design, `model` is what the interface does, `share` makes its link,
 * `stage` is the picture.
 */
export const app = { ready: null, library: null, store: null, model: null, share: null, stage: null };
app.ready = start();
