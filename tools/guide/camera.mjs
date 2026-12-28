// Chrome for `stills` and `shots` of the Ring guide (docs/design/ring-guide.md, sections 9, 11 and 16): it opens the
// pages as the site serves them, moves the control as a visitor would, and brings back pictures and measures. What is
// wrong with them, photos.mjs says.

import { launchChrome } from '../chrome.mjs';
import { serve } from '../serve.mjs';

// Modules of the page, not of this tool: written apart so that the import rules, which read the source, do not take
// them for its own.
const PAGE = '/guide/page.js';
const STAGE = '/guide/scene.js';
const SCENES = '/guide/scenes/';
/** A page of the site with nothing on it but its icon, for which the browser asks by itself: for a scene that has no page yet. */
const EMPTY = { path: 'guide/empty.html', text: '<!doctype html><title>Empty</title><link rel="icon" href="/icon.svg">' };

/** So many pages are open at once: more of them only wait for the graphics card. */
const AT_ONCE = 4;
/** A whole page is taken in even pieces of about this height: Chrome cannot take more than 16,384 pixels in one go. */
const PIECE = { page: 1600, sheet: 1400 };
/** So much taller may a piece be, before there is one more of them. */
const TALLER = 0.15;
/** The pieces of a small screen stand side by side on a sheet, as many as this width holds. */
const SHEET = { width: 1400, gap: 24, ground: '#8D8881' };

/** Counts what is drawn from the first moment on. */
const COUNT = `globalThis.drawings = 0;
for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
  const own = WebGL2RenderingContext.prototype[name];
  WebGL2RenderingContext.prototype[name] = function (...args) { drawings += 1; return own.apply(this, args); };
}`;
/** A browser that knows WebGL and does not give it, as with an old graphics card. */
const NO_3D = `for (const kind of [HTMLCanvasElement, OffscreenCanvas]) {
  const own = kind.prototype.getContext;
  kind.prototype.getContext = function (name, ...rest) { return /webgl/.test(name) ? null : own.call(this, name, ...rest); };
}`;

/** The page with everything on it, and the scene in the middle of the window. The other pictures wait until a reader is near them. */
const SETTLE = `(async () => {
  for (const image of document.images) image.loading = 'eager';
  await Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode().catch(() => {}))]);
  document.querySelector('.scene')?.scrollIntoView({ block: 'center' });
})()`;
// Where the script of the page itself is missing, the page reports that, and there is no scene.
const START = `(async () => {
  globalThis.scene = await (await import(${JSON.stringify(PAGE)}).catch(() => null))?.live;
  return scene && { first: scene.first, shown: scene.shown };
})()`;
/** Neither the page nor the scene is to blame when Chrome itself has no 3D at the moment. */
const HAS_3D = "Boolean(document.createElement('canvas').getContext('webgl2'))";
const NO_3D_NOW = 'This Chrome has no 3D at the moment';
const IS_LIVE = "document.querySelector('.scene').classList.contains('live')";
/** Whether a visitor sees the picture and the list of positions, and nothing of what comes with the 3D. */
const STAYS = `(() => {
  const picture = document.querySelector('.stage picture');
  const image = picture.querySelector('img');
  return getComputedStyle(picture).opacity === '1' && image.complete && image.naturalWidth > 0
    && document.querySelector('.positions').offsetHeight > 0 && !document.querySelector('.stage canvas, .switch, .slider');
})()`;
/** Every table by the words of its head, and by how many pixels it is wider than its room, where it slides sideways then. */
const TABLES = `[...document.querySelectorAll('.table')].map((box) => {
  const words = (cell) => [...cell.childNodes].filter((node) => node.localName !== 'sup').map((node) => node.textContent).join('').replace(/\\s+/g, ' ').trim();
  return { head: [...box.querySelectorAll('thead tr > *')].map(words).filter(Boolean).join(' | '), wider: box.scrollWidth - box.clientWidth };
})`;
/** Where the letters of each label stand, in pixels from the corner of the picture. */
const LABELS = `(() => {
  const stage = document.querySelector('.stage').getBoundingClientRect();
  const letters = (element) => { const range = document.createRange(); range.selectNodeContents(element); return range.getBoundingClientRect(); };
  return [...document.querySelectorAll('.stage .label:not(.away)')].map((label) => {
    const boxes = [...label.children].filter((part) => part.localName === 'b' || !label.classList.contains('waiting')).map(letters).filter((box) => box.width);
    const [left, top] = ['left', 'top'].map((side) => Math.min(...boxes.map((box) => box[side])) - stage[side]);
    const [right, bottom] = [Math.max(...boxes.map((box) => box.right)) - stage.left, Math.max(...boxes.map((box) => box.bottom)) - stage.top];
    return { words: label.querySelector('b').textContent, left, top, right, bottom };
  });
})()`;

/**
 * The control goes by all that it has, on a slider step by step, as when a hand holds it: where the labels stand each time.
 * Where the scene stops, that ends.
 */
const WALK = `(() => {
  const figure = document.querySelector('.scene');
  const positions = [];
  for (const position of scene.positions) {
    scene.show(position, { held: true });
    if (!${IS_LIVE}) return { positions, stopped: position };
    for (const each of figure.getAnimations({ subtree: true })) each.finish();
    positions.push({ position, labels: ${LABELS} });
  }
  return { positions, stopped: null };
})()`;

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Runs in the page: a scene without a page round it, at every size that is asked for, then each picture in 3D of its module, and all of
 * them at every quality. What the module throws it gives back, with the picture at which that was: so everything else that goes wrong here
 * is of Chrome.
 */
const still = ({ id, control, keys, figures, shapes, pictures, qualities }) => `(async () => {
  const [{ openScene }, { positionsOf }] = await Promise.all(${JSON.stringify([STAGE, PAGE])}.map((path) => import(path)));
  const open = (build, figures, positions) => openScene({ canvas: document.createElement('canvas'), build, figures, positions, onEnd: (error) => console.error(error) });
  const drawings = [];
  const draw = async (scene, { name, type, width, height, ratio, behind }) => {
    scene.resize(width, height, ratio);
    const drawn = await scene.picture();
    const picture = Object.assign(document.createElement('canvas'), { width: drawn.width, height: drawn.height });
    const context = picture.getContext('2d');
    if (behind) { context.fillStyle = behind; context.fillRect(0, 0, picture.width, picture.height); }
    context.drawImage(drawn, 0, 0);
    drawings.push({ name, type, picture });
  };
  const shapes = ${JSON.stringify(shapes)};
  let at = null;
  try {
    const own = await import(${JSON.stringify(`${SCENES}${id}.js`)});
    if (shapes.length) {
      const { all, first } = positionsOf(${JSON.stringify(control)}, ${JSON.stringify(keys)});
      const scene = await open(own.build, ${JSON.stringify(figures)}, all);
      scene.show(first);
      for (const shape of shapes) await draw(scene, shape);
      scene.close();
    }
    for (const { name, picture, figures, type, width, ratio, behind, shape: { least, most } } of ${JSON.stringify(pictures)}) {
      at = name;
      const made = own.pictures?.[picture];
      if (typeof made?.build !== 'function') throw new Error('The module has no pictures["' + picture + '"] with a build(stage, figures)');
      if (!(made.shape >= least && made.shape <= most)) throw new RangeError('The shape of pictures["' + picture + '"] is its width over its height, from ' + least + ' to ' + most + ', not ' + made.shape);
      const scene = await open(async (...given) => { await made.build(...given); return { show() {} }; }, figures, [picture]);
      scene.show(picture);
      await draw(scene, { name, type, width, height: Math.round(width / made.shape), ratio, behind });
      scene.close();
    }
  } catch (error) { return { stopped: error?.stack ?? String(error), at, pictures: [] }; }
  const written = async (canvas, type, quality) => {
    const blob = await new Promise((done) => canvas.toBlob(done, type, quality));
    if (blob?.type !== type) throw new Error('This Chrome cannot write ' + type);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192));
    return btoa(text);
  };
  const pictures = [];
  for (const { name, type, picture } of drawings) {
    const kinds = [];
    for (const quality of ${JSON.stringify(qualities)}) kinds.push({ quality, bytes: await written(picture, type, quality) });
    pictures.push({ name, kinds });
  }
  return { stopped: null, at: null, pictures };
})()`;

/** Lets no more than so many things happen at once. */
function queue(most) {
  let busy = 0;
  const waiting = [];
  return async (act) => {
    if (busy >= most) await new Promise((go) => { waiting.push(go); }); else busy += 1;
    try { return await act(); } finally { const next = waiting.shift(); if (next) next(); else busy -= 1; }
  };
}

/**
 * The installed Chrome, and the site as this repository has it.
 * @param {((path: string) => string|Buffer|null)|null} files asked before the disk, for a path such as `en/guide/index.html`
 * @param {{ site?: string|null }} [options] the address of a site to look at in the place of this repository
 */
export async function openCamera(files, { site = null } = {}) {
  const server = site ? { url: `${site}/`, close: async () => {} } : await serve({ port: 0, made: (path) => (path === EMPTY.path ? EMPTY.text : files(path)) });
  const browser = await launchChrome().catch(async (error) => { await server.close(); throw error; });
  const inTurn = queue(AT_ONCE);

  /** Opens a page, does something with it, and closes it whatever happens. With an error goes what the page had reported by then. */
  const withPage = (screen, act) => inTurn(async () => {
    const page = await browser.newPage(screen);
    try { return await act(page); } catch (error) { throw Object.assign(error, { problems: [...page.problems] }); } finally { await page.close().catch(() => {}); }
  });
  /** What the window shows. */
  async function shoot(page) {
    await page.send('Page.bringToFront');
    return Buffer.from((await page.send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
  }

  /**
   * The whole page from top to bottom, in one piece or more for each picture. The window itself gets the height of a piece,
   * so that a heading which stays in view while its section is read stands in each piece where a reader would see it.
   */
  async function pieces(page, screen, height, across = 1) {
    const found = [];
    const whole = await page.evaluate('document.documentElement.scrollHeight');
    const tall = Math.ceil(whole / (across * Math.max(1, Math.ceil(whole / (height * across) - TALLER))));
    for (let top = 0; top < whole; top += tall) {
      await page.setViewport({ ...screen, height: Math.min(tall, whole - top) });
      await page.evaluate(`(async () => { scrollTo(0, ${top}); await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); })()`);
      found.push(await shoot(page));
    }
    await page.setViewport(screen);
    return found;
  }

  /** The whole page of a small screen, its pieces side by side on as many sheets as they need. */
  async function sheets(shown, screen) {
    const { width } = screen;
    const across = Math.max(1, Math.floor((SHEET.width + SHEET.gap) / (width + SHEET.gap)));
    const found = await pieces(shown, screen, PIECE.sheet, across);
    const made = [];
    for (let at = 0; at < found.length; at += across) {
      const own = found.slice(at, at + across);
      const page = await browser.newPage({ width: own.length * (width + SHEET.gap) - SHEET.gap, height: Math.ceil(PIECE.sheet * (1 + TALLER)) });
      try {
        const tall = await page.evaluate(`(async () => {
          Object.assign(document.body.style, { margin: 0, display: 'flex', alignItems: 'flex-start', gap: '${SHEET.gap}px', background: '${SHEET.ground}' });
          for (const data of ${JSON.stringify(own.map((bytes) => bytes.toString('base64')))}) {
            const image = Object.assign(new Image(${width}), { src: 'data:image/png;base64,' + data });
            await image.decode();
            document.body.append(image);
          }
          return document.body.firstChild.offsetHeight;
        })()`);
        await page.setViewport({ width: own.length * (width + SHEET.gap) - SHEET.gap, height: tall });
        made.push(await shoot(page));
      } finally { await page.close().catch(() => {}); }
    }
    return made;
  }

  return {
    /**
     * The stills of a scene in its first position, and the pictures in 3D of its module, at every quality.
     * @param {{ id: string, control: object|null, keys: string[], figures: object, shapes: object[], pictures: object[], qualities: number[] }} order
     *   without `shapes` there is no scene; `pictures` are `{ name, picture, figures, type, width, ratio, behind, shape }`, with what the module calls it
     *   and between which two its width over its height has to lie; `behind` is the ground that a picture gets, without which it is transparent
     * @returns {Promise<{ problems: string[], stopped: string|null, at: string|null, pictures: { name: string, kinds: { quality: number, bytes: Buffer }[] }[] }>}
     *   `stopped` is what the module threw, `at` the picture at which it did, and then there is no picture; when Chrome itself cannot do it, this throws
     */
    still: (order) => withPage({ width: 800, height: 600 }, async (page) => {
      await page.goto(server.url + EMPTY.path);
      if (!(await page.evaluate(HAS_3D))) throw new Error(NO_3D_NOW);
      const { stopped, at, pictures } = await page.evaluate(still(order));
      return { problems: page.problems, stopped, at, pictures: pictures.map(({ name, kinds }) => ({ name, kinds: kinds.map(({ quality, bytes }) => ({ quality, bytes: Buffer.from(bytes, 'base64') })) })) };
    }),

    /**
     * One page on one screen.
     * @param {{ name: string, place: string, screen: object, without?: 'javascript'|'3d'|'data', moves: boolean, takes: string[] }} order `takes` are
     *   the pictures: 'positions', the whole 'page' in pieces, the same on a 'sheet', or the 'window' with the scene in its middle
     * @returns {Promise<{ problems: string[], wide: number, tables: { head: string, wider: number }[], asked: string[], stays: boolean, pictures: { name: string, bytes: Buffer }[],
     *   scene: { stage: { width: number, height: number }, drawn: number, positions: { position: string|number, labels: object[] }[], stopped: string|number|null } | null }>}
     *   `stopped` is the position in which the scene could not go on
     */
    photograph: ({ name, place, screen, without, moves, takes }) => withPage(screen, async (page) => {
      if (without === 'javascript') await page.send('Emulation.setScriptExecutionDisabled', { value: true });
      if (without === 'data') await page.send('Emulation.setDataSaverOverride', { dataSaverEnabled: true });
      await page.send('Page.addScriptToEvaluateOnNewDocument', { source: without === '3d' ? NO_3D : COUNT });
      await page.goto(server.url + place);
      await page.evaluate(SETTLE);

      const pictures = [];
      const known = moves && without !== 'javascript' ? await page.evaluate(START) : null;
      if (moves && !without && !known && !(await page.evaluate(HAS_3D))) throw new Error(NO_3D_NOW);
      let scene = null;
      if (known) {
        const { positions, stopped } = await page.evaluate(WALK);
        scene = { positions, stopped, drawn: 0, stage: await page.evaluate("(({ width, height }) => ({ width, height }))(document.querySelector('.stage').getBoundingClientRect())") };
        /** Shows a position and waits until it stands still. */
        const show = async (position) => {
          if (await page.evaluate(`(async () => { scene.show(${JSON.stringify(position)}); await scene.whenStill(); return ${IS_LIVE}; })()`)) return;
          scene.stopped ??= position;
        };
        for (const position of takes.includes('positions') ? known.shown : []) {
          await show(position);
          if (scene.stopped === null) pictures.push({ name: `${name}-${position}`, bytes: await shoot(page) });
        }
        await show(known.first);
        const before = await page.evaluate('drawings');
        await wait(500);
        scene.drawn = await page.evaluate('drawings') - before;
      }
      const stays = moves && !scene ? await page.evaluate(STAYS) : false;
      if (takes.includes('window')) pictures.push({ name, bytes: await shoot(page) });
      const wide = await page.evaluate('document.documentElement.scrollWidth');
      const tables = await page.evaluate(TABLES);
      const asked = await page.evaluate("performance.getEntriesByType('resource').map((each) => new URL(each.name).pathname.slice(1))");
      if (takes.includes('page')) pictures.push(...(await pieces(page, screen, PIECE.page)).map((bytes, index) => ({ name: `${name}-page-${index + 1}`, bytes })));
      if (takes.includes('sheet')) pictures.push(...(await sheets(page, screen)).map((bytes, index) => ({ name: `${name}-page-${index + 1}`, bytes })));
      return { problems: [...page.problems], wide, tables, asked, stays, scene, pictures };
    }),

    async close() {
      try { await browser.close(); } finally { await server.close(); }
    },
  };
}
