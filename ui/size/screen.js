// "Lay a ring on this screen" (design document, section 5). Step 1, once per screen: the outline
// is made as wide as a bank card, which says how many pixels a millimetre takes. Step 2: the
// circle is made to fill the inside of the ring.

import { formatDiameter } from '../../core/describe.js';
import { snapToGrid } from '../../core/sizes.js';
import { createNote } from '../controls/note.js';
import { el, setText, svg } from '../dom.js';
import { cardWidths } from './device.js';
import { createSlide } from './fields.js';

/** "The page is zoomed in, so sizes are not true.", as the state of a note; or null. */
const zoomNote = ({ zoomed, words }) => (zoomed() ? { kind: 'warning', text: words.t('message.zoomed') } : null);

/** @param {{model: object, done: () => void}} options `done` goes on once the card matches */
export function createSetUp({ model, done }) {
  const { library, words } = model;
  const { card, screen } = library.sizes;
  let layout = 'phone';
  let width = null; // of the outline, in pixels
  let range = null;

  const text = el('p.instruction');
  const note = createNote();
  const inside = el('span');
  const handle = el('span.card-handle', { 'aria-hidden': 'true' });
  const outline = el('div.bank-card', {}, inside, handle);
  const area = el('div.true-area', {}, outline);
  const slide = createSlide({ onInput: setWidth });
  const button = el('button.button.primary', {
    on: {
      click() {
        model.setScreen(width / range.side);
        done();
      },
    },
  });

  function setWidth(next) {
    width = Math.max(range.min, Math.min(range.max, Math.round(next)));
    page.update();
  }

  // The outline stands in the middle, so its edge follows the hand when it grows twice as fast.
  handle.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    const [from, start] = [event.clientX, width];
    const move = (next) => setWidth(start + 2 * (next.clientX - from));
    handle.addEventListener('pointermove', move);
    for (const name of ['pointerup', 'pointercancel']) handle.addEventListener(name, () => handle.removeEventListener('pointermove', move), { once: true });
  });

  /** The room there is, once the page shows and whenever its size changes. */
  function measure() {
    if (!area.clientWidth) return;
    const upright = layout === 'phone';
    range = cardWidths({ upright, room: area.clientWidth, card, screen });
    setWidth(width ?? (model.pixelsPerMm() ?? screen.start[layout]) * range.side);
  }
  new ResizeObserver(measure).observe(area);

  const page = {
    title: 'size.screen.title',
    step: 'size.screen.step',
    wide: true,
    element: el('div.way.true-size', {}, text, note.element, area, slide.element, button),
    arrange(next) {
      if (next !== layout) width = null; // another side of the card lies across now
      layout = next;
    },
    open() { width = null; },
    shown: measure,
    update() {
      setText(text, words.t(layout === 'phone' ? 'size.screen.text.phone' : 'size.screen.text.laptop'));
      setText(inside, words.t('size.screen.card'));
      note.update(zoomNote(model));
      setText(button, words.t('size.screen.match'));
      button.disabled = model.zoomed() || range === null;
      if (range === null) return;
      const height = (width / range.side) * (card.width + card.height - range.side);
      outline.style.width = `${width}px`;
      outline.style.height = `${height}px`;
      outline.style.borderRadius = `${(width / range.side) * card.radius}px`;
      slide.update({ words, name: words.t('size.screen.width'), value: width, min: range.min, max: range.max, step: 1, spoken: String(width) });
    },
  };
  return page;
}

/**
 * @param {{model: object, use: (diameter: number, method: string) => void, again: () => void}} options
 *   `again` goes to the set-up
 */
export function createMeasuring({ model, use, again }) {
  const { library, words } = model;
  const { min, max, grid } = library.sizes.diameter;
  let diameter = min;
  const text = el('p.instruction');
  const note = createNote();
  const circle = svg('circle');
  const picture = svg('svg', { class: 'true-circle', 'aria-hidden': 'true' }, circle);
  const area = el('div.true-area.for-ring', {}, picture);
  const number = el('p.found-size', { 'aria-hidden': 'true' }, el('b'), el('small', {}, 'mm'));
  const slide = createSlide({
    onInput(next) {
      diameter = next;
      page.update();
    },
  });
  const look = el('p');
  const larger = el('p');
  const button = el('button.button.primary', { on: { click: () => use(diameter, 'screen') } });
  const promise = el('p.quiet');
  const redo = el('button.link', { on: { click: again } });

  const page = {
    title: 'size.ring.title',
    step: 'size.ring.step',
    element: el('div.way.true-size', {}, text, note.element, area, number, slide.element, el('div.advice', {}, look, larger), button, promise, redo),
    open(ring) { diameter = snapToGrid(ring.size.diameter, library); },
    update() {
      const size = formatDiameter(diameter, words.all);
      const pixels = model.pixelsPerMm() ?? 0;
      const side = Math.ceil(max * pixels) + 4;
      setText(text, words.t('size.ring.text'));
      note.update(zoomNote(model));
      // Pinched in, the circle would not be true: it waits.
      picture.style.visibility = model.zoomed() ? 'hidden' : '';
      for (const key of ['width', 'height']) picture.setAttribute(key, side);
      for (const key of ['cx', 'cy']) circle.setAttribute(key, side / 2);
      // The outer edge of the line is the size: that is what touches the ring.
      circle.setAttribute('r', Math.max(0, (diameter * pixels) / 2 - 0.75));
      setText(number.firstChild, size);
      slide.update({ words, name: words.t('each.size'), value: diameter, min, max, step: grid, spoken: words.t('format.mm', { value: size }) });
      setText(look, words.t('size.ring.look'));
      setText(larger, words.t('size.larger'));
      setText(button, words.t('size.ring.use', { size }));
      button.disabled = model.zoomed();
      setText(promise, words.t('size.promise'));
      setText(redo, words.t('size.screen.again'));
    },
  };
  return page;
}
