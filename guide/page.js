// What a page of the Ring guide does around its scene (docs/design/ring-guide.md, section 9). The page is whole without it:
// a picture, and under it every position with its sentence. Where the browser can, this puts the control in the place of
// that list at once, so that nothing on the page moves later. The 3D itself, three.js and all, is only fetched once the
// page has loaded and the picture is less than one screen away. Whatever goes wrong, picture and list come back.

/** The scene has to be there within so many seconds, or the picture stays. */
const SECONDS = 10;
/** The most pixels of the canvas to one of the page: more cannot be seen. */
const SHARPEST = 3;

/** Whether this browser may start a scene: it knows WebGL 2, and asks for no saving of data. */
export const mayStart = (browser) => 'WebGL2RenderingContext' in browser
  && !browser.navigator.connection?.saveData
  && !browser.matchMedia('(prefers-reduced-data: reduce)').matches;

/**
 * The positions of a control: all that its scene has to be ready for, those that show what it can do, and the one it starts in.
 * On a slider that is every step, then both ends with the marks and the start, and the start.
 * @param {{ control: string, min?: number, max?: number, step?: number, start?: number }} control the `scene` of article.json
 * @param {string[]} keys those of the text, which are marks on a slider
 * @returns {{ all: (string|number)[], shown: (string|number)[], first: string|number }}
 */
export function positionsOf({ control, min, max, step, start }, keys) {
  if (control !== 'slider') return { all: keys, shown: keys, first: keys[0] };
  return {
    // A computer makes 1.8000000000000003 of 1.5 and three times 0.1.
    all: Array.from({ length: Math.floor((max - min) / step + 1e-6) + 1 }, (_, count) => Number((min + count * step).toFixed(6))),
    shown: [...new Set([min, start, ...keys.map(Number), max])].sort((one, other) => one - other),
    first: start,
  };
}

/** The mark that lies nearest to a value of the slider; halfway between two it is the lower. */
export const nearest = (marks, value) => marks.toSorted((one, other) => one - other)
  .reduce((best, mark) => (Math.abs(mark - value) < Math.abs(best - value) ? mark : best));

/**
 * A figure and its unit as this language writes them: a percent sign stands right behind it, and another unit after a
 * space that never breaks.
 * @returns {[string, string]}
 */
export function written(value, unit, language) {
  const figure = typeof value === 'number' ? new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(value) : value;
  return unit === undefined ? [figure, ''] : unit === '%' ? [`${figure}%`, ''] : [figure, `\u00a0${unit}`];
}

function make(tag, name = '', ...inside) {
  const element = document.createElement(tag);
  if (name) element.className = name;
  element.append(...inside);
  return element;
}

// ── The control and the sentence under it ───────────────────────────────────

/**
 * Puts the control where the list of positions stands, which stays on the page for print.
 * @param {HTMLElement} figure
 * @param {(position: string | number, how?: { held?: boolean }) => void} onMove what the visitor chose; `held` while a slider is being moved
 * @returns {{ all: (string|number)[], shown: (string|number)[], first: string | number, set: (position: string | number, spoken?: string) => void, remove: () => void }}
 *   the positions, and `set` to show one on the control
 */
function controlOf(figure, onMove) {
  const plan = JSON.parse(figure.dataset.control);
  const { control, min, max, step, start } = plan;
  const list = figure.querySelector('.positions');
  const items = [...list.children].map((item) => ({ key: item.dataset.position, name: item.querySelector('b').textContent, item }));
  const isSlider = control === 'slider';
  const marks = isSlider ? items.map(({ key }) => Number(key)) : [];
  // On a button the name is there already. A slider needs it with the sentence, because that is of the nearest mark.
  const sentences = items.map(({ item }) => { const own = item.cloneNode(true); if (!isSlider) own.querySelector('b').remove(); return [...own.childNodes]; });
  const said = (index) => make('p', '', ...sentences[index].map((node) => node.cloneNode(true)));

  const own = make('div', isSlider ? 'slider' : 'switch');
  own.setAttribute('role', 'group');
  own.setAttribute('aria-label', list.getAttribute('aria-label'));
  const button = (text, onPress) => { const element = Object.assign(make('button', '', text), { type: 'button' }); element.addEventListener('click', onPress); return element; };
  let buttons = [];
  let input = null;
  let ends = [];
  if (isSlider) {
    input = Object.assign(make('input'), { type: 'range' });
    for (const [name, value] of Object.entries({ min, max, step })) input.setAttribute(name, value);
    input.value = start;
    input.setAttribute('aria-label', list.getAttribute('aria-label'));
    input.addEventListener('input', () => onMove(input.valueAsNumber, { held: true }));
    input.addEventListener('change', () => onMove(input.valueAsNumber));
    const lines = make('div', 'marks', ...marks.map((mark) => { const line = make('span'); line.style.left = `${(100 * (mark - min)) / (max - min)}%`; return line; }));
    // As in the app: what can be dragged can also be pressed, one step at a time. Who hears the page hears where that leads.
    const told = make('output', 'unseen');
    const press = (go) => () => { go(); onMove(input.valueAsNumber); told.textContent = input.getAttribute('aria-valuetext'); };
    ends = [button('\u2212', press(() => input.stepDown())), button('+', press(() => input.stepUp()))];
    ends.forEach((end, at) => end.setAttribute('aria-label', figure.dataset[at ? 'more' : 'less']));
    own.append(ends[0], make('div', 'track', lines, input), ends[1], told);
  } else {
    buttons = items.map(({ key, name }) => { const element = button(name, () => onMove(key)); element.dataset.name = name; return element; });
    // Where four or more have no room side by side they stand in two rows, and never one of them alone.
    const half = buttons.length < 4 ? buttons.length : Math.ceil(buttons.length / 2);
    own.append(...(half === buttons.length ? buttons : [buttons.slice(0, half), buttons.slice(half)].map((each) => make('div', 'half', ...each))));
  }
  // All sentences lie on one another, and only that of the position is seen: so the longest gives the height, always.
  const spoken = make('div', 'said');
  spoken.setAttribute('aria-live', 'polite');
  const says = make('div', 'says', ...items.map((_, index) => { const room = said(index); room.className = 'room'; return room; }), spoken);

  list.before(own, says);
  figure.classList.add('steered', isSlider ? 'slid' : 'pressed');
  let shown = -1;
  return {
    ...positionsOf(plan, items.map(({ key }) => key)),
    set(position, value = '') {
      const index = isSlider ? marks.indexOf(nearest(marks, position)) : items.findIndex(({ key }) => key === position);
      if (isSlider) {
        if (input.valueAsNumber !== position) input.value = position;
        input.setAttribute('aria-valuetext', value || written(position, undefined, document.documentElement.lang)[0]);
        ends.forEach((end, at) => end.setAttribute('aria-disabled', position === (at ? max : min)));
      }
      buttons.forEach((element, at) => element.setAttribute('aria-pressed', at === index));
      if (index !== shown) spoken.replaceChildren(said(index));
      shown = index;
    },
    remove() {
      own.remove();
      says.remove();
      figure.classList.remove('steered', 'slid', 'pressed');
    },
  };
}

// ── The labels ──────────────────────────────────────────────────────────────

/**
 * The words of the scene, each at its point in the picture.
 * @param {HTMLElement} stage
 */
function labelsOf(stage) {
  const words = new Map([...stage.querySelectorAll('[data-label]')].map((element) => [element.dataset.label, [...element.childNodes]]));
  const shown = new Map(); // a name, and which of that name → its element
  let values = '';

  function add(key, name) {
    if (!words.has(name)) throw new Error(`The scene has a label "${name}", and the text has no label-${name}`);
    const element = make('div', '', make('b', '', ...words.get(name).map((node) => node.cloneNode(true))));
    shown.set(key, element);
    stage.append(element);
    return element;
  }

  /** A label goes softly, where things may move. One that comes back is another element, so that it does not travel. */
  function leave(key, element) {
    shown.delete(key);
    element.classList.add('away');
    Promise.allSettled(element.getAnimations().map((each) => each.finished)).then(() => element.remove());
  }

  return {
    /**
     * @param {{ name: string, x: number | null, y: number | null, side?: string, value?: number | string, unit?: string, small?: boolean, oneLine?: boolean, hasRoom?: boolean }[]} labels
     *   `hasRoom` when it has a value in some position
     */
    set(labels) {
      const counts = {};
      const now = new Set();
      const own = [];
      for (const { name, x, y, side = '', value, unit, small = false, oneLine = false, hasRoom = false } of labels) {
        counts[name] = (counts[name] ?? 0) + 1;
        if (x === null) continue;
        const key = `${name} ${counts[name]}`;
        const element = shown.get(key) ?? add(key, name);
        now.add(key);
        if ((hasRoom || value !== undefined) && !element.querySelector('i')) element.append(make('i', '', '\u00a0'));
        element.className = ['label', side, small ? 'small' : '', oneLine ? 'line' : '', hasRoom && value === undefined ? 'waiting' : ''].join(' ');
        element.style.left = `${100 * x}%`;
        element.style.top = `${100 * y}%`;
        // While it has no value the last one stays there unseen, so that it can fade.
        if (value === undefined) continue;
        const [figure, behind] = written(value, unit, document.documentElement.lang);
        element.querySelector('i').replaceChildren(figure, ...(behind ? [make('small', '', behind)] : []));
        own.push(`${element.firstChild.textContent} ${element.lastChild.textContent}`);
      }
      for (const [key, element] of shown) if (!now.has(key)) leave(key, element);
      values = own.join(', ');
    },
    /** What the labels with a value say, for who hears the slider. */
    spoken: () => values,
    remove() { for (const element of shown.values()) element.remove(); shown.clear(); },
  };
}

// ── The scene ───────────────────────────────────────────────────────────────

const loaded = () => (document.readyState === 'complete' ? Promise.resolve() : new Promise((done) => { window.addEventListener('load', done, { once: true }); }));

/** Resolves once this element is less than one screen away. */
const near = (element) => new Promise((done) => {
  const watcher = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { watcher.disconnect(); done(); } }, { rootMargin: '100% 0px' });
  watcher.observe(element);
});

/** The first size of the picture, and from then on every other. */
const sized = (element, onSize) => new Promise((done) => {
  const watcher = new ResizeObserver(() => { if (element.clientWidth) { onSize(element.clientWidth, element.clientHeight); done(watcher); } });
  watcher.observe(element);
});

/**
 * @param {HTMLElement} figure
 * @returns {Promise<{ positions: (string|number)[], shown: (string|number)[], first: string | number, show: (position: string | number, how?: { held?: boolean }) => void,
 *   whenStill: () => Promise<void> } | null>} null where the picture stays
 */
async function begin(figure) {
  const stage = figure.querySelector('.stage');
  let scene = null;
  let watcher = null;
  let isOver = false;
  const move = (position, { held = false } = {}) => {
    if (isOver) return;
    at = position;
    try {
      scene?.show(position, { held, softly: typeof position === 'string' });
      if (scene) labels.set(scene.labels());
      control.set(position, labels.spoken());
    } catch (error) { stop(error); }
  };
  const control = controlOf(figure, move);
  const labels = labelsOf(stage);
  const canvas = make('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let at = control.first;
  control.set(at);

  function stop(error) {
    if (isOver) return;
    isOver = true;
    watcher?.disconnect();
    scene?.close();
    labels.remove();
    canvas.remove();
    control.remove();
    figure.classList.remove('live');
    if (error) console.error(`The picture stays in the place of its 3D. ${error.stack ?? error}`);
  }

  async function open() {
    // The way three.js asks for it.
    const context = canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, powerPreference: 'high-performance' });
    // It knows WebGL 2 and does not give it: an old graphics card, or one that is not trusted. Nothing is wrong, and nothing is fetched.
    if (!context) return null;
    const [{ openScene }, { build }] = await Promise.all([import('./scene.js'), import(`./scenes/${figure.dataset.scene}.js`)]);
    if (isOver) return null;
    return openScene({ canvas, context, build, figures: JSON.parse(figure.dataset.figures), positions: control.all, onEnd: stop });
  }

  await loaded();
  await near(stage);
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`It was not there after ${SECONDS} seconds.`)), SECONDS * 1000); });
  const opening = open();
  // One that is there too late is closed again.
  opening.then((own) => { if (isOver) own?.close(); }, () => {});
  try {
    scene = await Promise.race([opening, late]);
    if (!scene) { stop(); return null; }
    scene.show(at);
    stage.append(canvas);
    watcher = await sized(stage, (width, height) => {
      if (isOver) return;
      try {
        stage.style.setProperty('--w', `${width / 100}px`);
        scene.resize(width, height, Math.min(window.devicePixelRatio, SHARPEST));
        labels.set(scene.labels());
      } catch (error) { stop(error); }
    });
    if (isOver) { watcher.disconnect(); return null; }
    control.set(at, labels.spoken());
    figure.classList.add('live');
  } catch (error) {
    stop(error);
    return null;
  } finally { clearTimeout(timer); }

  return {
    positions: control.all,
    shown: control.shown,
    first: control.first,
    show: move,
    /** Resolves once the picture and the words on it stand still. */
    async whenStill() {
      await scene.whenStill();
      await Promise.allSettled(figure.getAnimations({ subtree: true }).map((each) => each.finished));
    },
  };
}

/** The scene of this page, once it is there: null when the page has none, or when its picture stays. `shots` steers it with this. */
export const live = (async () => {
  if (typeof document === 'undefined') return null;
  const figure = document.querySelector('.scene');
  return figure && mayStart(window) ? begin(figure) : null;
})();
