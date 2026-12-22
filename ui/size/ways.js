// "Find my size" (design document, section 5): the list of ways and a page for each, in the
// browser's own <dialog>. On a phone it takes the whole screen, so a card or a ring can lie on
// it. The list comes from sizes.json, so another way of measuring only needs a page here.

import { ringName } from '../../core/describe.js';
import { averageSize } from '../../core/sizes.js';
import { el, icon, setAttribute, setText } from '../dom.js';
import { createKnown } from './known.js';
import { createPrint } from './print.js';
import { createRuler } from './ruler.js';
import { createMeasuring, createSetUp } from './screen.js';
import { createTestRings } from './testrings.js';

/**
 * @param {{model: object, files: object, onSheet: (sheet: string | null) => void}} options
 *   ui/model.js and ui/files.js; `onSheet` hears which sheet the page on show prints, or null
 */
export function createWays({ model, files, onSheet }) {
  const { library, words } = model;
  let trail = []; // the pages that were opened, the one on show last
  let forReal = false; // the set-up was asked for by Real size, and ends there

  const ring = () => model.ringInHand();
  const present = () => pages[trail.at(-1)];

  const keep = (diameter, method) => model.commit('setSize', { ring: ring(), diameter, method });

  function use(diameter, method) {
    keep(diameter, method);
    element.close();
  }

  // ── The list ──────────────────────────────────────────────────────────────

  const start = {
    known: () => go('known'),
    screen: () => go(model.pixelsPerMm() ? 'measuring' : 'setUp'),
    ruler: () => go('ruler'),
    print: () => go('print'),
    testring: () => go('testring'),
    average: () => use(averageSize(ring(), library), 'average'),
  };
  const items = library.sizes.methods.map((id) => {
    const [title, line] = [el('b'), el('span')];
    return { id, title, line, element: el('button.way-item', { on: { click: start[id] } }, el('span.way-sign', {}, icon(id)), el('span.way-words', {}, title, line), icon('forward')) };
  });
  const promise = el('p.quiet');
  const list = {
    title: 'each.size',
    element: el('div.way-list', {}, ...items.map((item) => item.element), promise),
    update() {
      for (const { id, title, line } of items) {
        setText(title, words.t(`way.${id}.title`));
        setText(line, words.t(`way.${id}.line`));
      }
      setText(promise, words.t('size.promise.list'));
    },
  };

  const pages = {
    list,
    known: createKnown({ model, use }),
    ruler: createRuler({ model, use }),
    print: createPrint({ model, use }),
    testring: createTestRings({ model, files, ring, keep, use }),
    setUp: createSetUp({
      model,
      done() {
        if (!forReal) {
          go('measuring');
          return;
        }
        element.close();
        if (!model.realSize()) model.toggleReal();
      },
    }),
    measuring: createMeasuring({
      model,
      use,
      again() {
        trail = trail.filter((id) => id !== 'measuring' && id !== 'setUp');
        go('setUp');
      },
    }),
  };

  // ── The dialog ────────────────────────────────────────────────────────────

  const title = el('h2', { id: 'ways-title', tabindex: -1 });
  const aside = el('span.ways-aside');
  const back = el('button.icon-button', { on: { click: () => leave() } });
  const body = el('div.ways-body', {}, ...Object.values(pages).map((page) => page.element));
  const element = el('dialog.ways', { 'aria-labelledby': 'ways-title', on: { close: closed } },
    el('div.ways-head', {}, back, title, aside), body);
  // A press on the dim part round the panel closes it.
  element.addEventListener('click', (event) => { if (event.target === element) element.close(); });

  /** Puts the last page of the trail on show. */
  function show() {
    for (const page of Object.values(pages)) page.element.hidden = page !== present();
    element.classList.toggle('wide', Boolean(present().wide));
    // While this page stands open, printing gives its sheet: by its button or by the browser's menu.
    onSheet(present().prints ?? null);
    back.replaceChildren(icon(trail.length > 1 ? 'back' : 'close'));
    api.update();
    if (!element.open) element.showModal();
    present().shown?.();
    body.scrollTop = 0;
    title.focus();
  }

  function go(id) {
    trail.push(id);
    pages[id].open?.(model.design().rings[ring()]);
    show();
  }

  /** One page back, or away from the first one. */
  function leave() {
    if (trail.length < 2) {
      element.close();
      return;
    }
    trail.pop();
    show();
  }

  function closed() {
    trail = [];
    onSheet(null);
  }

  function begin(id, real) {
    model.checkScreen();
    forReal = real;
    trail = [];
    go(id);
  }

  const api = {
    element,
    /** Opens the list of ways, for the ring in hand. */
    open: () => begin('list', false),
    /** Opens the set-up of the screen for Real size, which shows once the card matches. */
    setUp: () => begin('setUp', true),
    /** @param {'laptop'|'phone'} layout */
    arrange(layout) { for (const page of Object.values(pages)) page.arrange?.(layout); },
    update() {
      const page = present();
      if (!page) return;
      // The phone was turned, or the page zoomed: the set-up is gone, and has to be made again.
      if (page === pages.measuring && !model.pixelsPerMm()) {
        trail.pop();
        if (trail.at(-1) !== 'setUp') go('setUp');
        else show();
        return;
      }
      const design = model.design();
      setText(title, words.t(page.title));
      const step = page.step && !(forReal && page === pages.setUp) ? words.t(page.step) : null;
      const name = !forReal && design.rings.length > 1 ? ringName(design, ring(), words.all, 'label') : '';
      setText(aside, step ?? name);
      setAttribute(back, 'aria-label', words.t(trail.length > 1 ? 'frame.back' : 'frame.close'));
      page.update();
    },
  };
  return api;
}
