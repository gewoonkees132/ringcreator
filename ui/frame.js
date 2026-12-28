// The frame (design document, section 2): the top bar, the rail or the bottom bar, the panel
// or the dock, and the stage with its tools. One set of elements serves both layouts: app.css
// places them, and `arrange` moves the few that belong somewhere else.

import { railLines, readerSentence } from '../core/describe.js';
import { LANGUAGES, STEPS } from '../store/interface.js';
import { listenToArrows, setTabStop } from './a11y.js';
import { createMenu } from './controls/menu.js';
import { createSwitch } from './controls/switch.js';
import { createAbout } from './dialogs.js';
import { el, icon, setAttribute, setText } from './dom.js';
import { createPrice } from './price.js';

/** A line on the rail may break after a middle dot, not before it, nor inside a size. */
const railText = (line) => (line ?? '').replace(/ (?=[·×]|mm)|(?<=×) /g, '\u00a0');

/** The lines of railLines under a step, where it is not the one of its own name: the details stand under the metal (section 26). */
const LINES = { metal: ['metal', 'details'] };

/**
 * @param {{
 *   model: object, canvas: HTMLCanvasElement, steps: object[], ways: object, say: (text: string) => void,
 *   share: object, no3d: object, noticeTime: number,
 * }} options `steps` are the modules of ui/steps/, in the order of the rail;
 *   `ways` is ui/size/ways.js, `share` is ui/share.js and `no3d` is ui/no3d.js
 */
export function createFrame({ model, canvas, steps, ways, share, no3d, say, noticeTime }) {
  const { words } = model;

  // ── The top bar ───────────────────────────────────────────────────────────

  const undo = el('button.icon-button', { on: { click: () => model.undo() } }, icon('undo'));
  const redo = el('button.icon-button', { on: { click: () => model.redo() } }, icon('redo'));
  const language = createSwitch({ options: LANGUAGES, small: true, onChoose: (next) => model.setLanguage(next) });
  const about = createAbout({ words });
  // Side by side a button of the top bar, stacked the first item of the menu.
  const shareButton = el('button.button.share', { on: { click: () => share.press(false) } }, icon('share'));
  const shareItem = el('button.menu-item', { on: { click: () => { menu.close(); share.press(true); } } });
  const restartItem = el('button.menu-item', { on: { click: () => { menu.close(); model.startAgain(); } } });
  const aboutItem = el('button.menu-item', { on: { click: () => { menu.close(); about.open(); } } });
  const menu = createMenu({ iconName: 'more', content: [shareItem, restartItem, aboutItem] });
  const price = createPrice({ model, say });
  const space = el('span.space');
  const top = el('header.top', {},
    el('div.brand', {}, icon('logo'), el('span', {}, 'Ringcreator')), space, undo, redo, language.element, shareButton, menu.element);

  // ── The rail, or the bottom bar ───────────────────────────────────────────

  const tabs = STEPS.map((step) => {
    const name = el('span.step-name');
    const lines = (LINES[step] ?? [step]).map((key) => ({ key, element: el('span.step-line') }));
    const button = el('button.step', {
      role: 'tab', id: `step-${step}`, 'aria-controls': 'panel', on: { click: () => model.goTo(step) },
    }, icon(step), name, ...lines.map((line) => line.element));
    return { step, button, name, lines };
  });
  const rail = el('div.rail', { role: 'tablist' }, ...tabs.map((tab) => tab.button));
  /** The words under every step that has been reached. */
  function writeRail() {
    const texts = railLines(model.design(), model.library, words.all);
    for (const { step, lines } of tabs) {
      for (const { key, element } of lines) setText(element, model.isReached(step) ? railText(texts[key]) : '');
    }
  }
  listenToArrows(rail, () => tabs.filter((tab) => model.isReached(tab.step)).map((tab) => tab.button),
    (button) => model.goTo(tabs.find((tab) => tab.button === button).step));

  // ── The panel, or the dock ────────────────────────────────────────────────

  const panel = el('section.panel', { id: 'panel', role: 'tabpanel', tabindex: -1 }, ...steps.map((step) => step.element));

  // ── The stage ─────────────────────────────────────────────────────────────

  const cut = el('button.tool', { on: { click: () => model.toggleCut() } }, icon('cut'), el('span'));
  // The first time, Real size asks for the screen to be set up, and shows after that.
  const real = el('button.tool', { on: { click: pressReal } }, icon('real'), el('span'));

  function pressReal() {
    if (!model.realSize()) model.checkScreen(); // not every change of the screen is announced
    if (model.realSize() || model.pixelsPerMm()) model.toggleReal();
    else ways.setUp();
  }

  const tools = el('div.tools', {}, cut, real);
  const caption = el('p.caption');
  const heading = el('div.stage-heading');
  // The words are a part of their own, so that the button is not read out with them.
  const noticeText = el('span', { role: 'status' });
  const noticeClose = el('button.icon-button', { on: { click: () => { standing = null; showNotice(null); } } }, icon('close'));
  const notice = el('div.notice', {}, noticeText, noticeClose);
  const picture = el('div.picture', {}, canvas);
  const stage = el('section.stage', {}, picture, heading, tools, caption, notice);
  let noticeTimer = 0;
  let standing = null; // the line that stays until it is closed

  function showNotice(text) {
    clearTimeout(noticeTimer);
    setText(noticeText, text ?? '');
    notice.classList.toggle('on', text !== null);
    noticeClose.hidden = text === null || text !== standing;
    if (text !== null && text !== standing) noticeTimer = setTimeout(() => showNotice(standing), noticeTime);
  }
  noticeClose.hidden = true;
  model.onNotice((text, { stays = false } = {}) => {
    if (stays || text === null) standing = text;
    showNotice(text);
  });

  // ── Keys ──────────────────────────────────────────────────────────────────

  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    // A text field has an undo of its own.
    if (event.target instanceof HTMLInputElement && event.target.type === 'text') return;
    if (document.querySelector('dialog[open]')) return;
    const key = event.key.toLowerCase();
    if (key === 'z') (event.shiftKey ? model.redo : model.undo)();
    else if (key === 'y' && !event.shiftKey) model.redo();
    else return;
    event.preventDefault();
  });

  const elements = [top, no3d.element, rail, panel, stage, about.element, price.details];
  let pill = false;

  const frame = {
    elements,
    stage,
    picture,
    tools,

    /**
     * Puts everything in its place for a layout.
     * @param {'laptop'|'phone'} layout side by side, or stacked
     * @param {boolean} compact the side-by-side layout of a phone held sideways
     */
    arrange(layout, compact) {
      const phone = layout === 'phone';
      // Read and tabbed through in the order it shows: stacked, the rings come before the
      // controls and the steps come last.
      const order = phone ? [top, no3d.element, stage, panel, rail] : [top, no3d.element, rail, panel, stage];
      const parent = top.parentNode;
      if (order.some((element, index) => parent.children[index] !== element)) parent.prepend(...order);
      setAttribute(rail, 'aria-orientation', phone ? 'horizontal' : 'vertical');
      pill = phone || compact;
      if (pill) space.before(price.element);
      else stage.append(price.element);
      if (phone) shareItem.after(language.element);
      else shareButton.before(language.element);
      shareButton.hidden = phone;
      shareItem.hidden = !phone;
      for (const step of steps) step.arrange(layout, heading, compact);
      frame.update();
    },

    /** Brings everything on show up to date. */
    update() {
      const design = model.design();
      const present = model.step();
      for (const { step, button, name } of tabs) {
        setText(name, model.stepName(step));
        setAttribute(button, 'aria-selected', String(step === present));
        setAttribute(button, 'aria-disabled', model.isReached(step) ? null : 'true');
      }
      writeRail();
      setTabStop(tabs.map((tab) => tab.button), tabs.find((tab) => tab.step === present).button);
      setAttribute(rail, 'aria-label', words.t('frame.steps'));
      setAttribute(panel, 'aria-labelledby', `step-${present}`);

      undo.disabled = !model.canUndo();
      redo.disabled = !model.canRedo();
      for (const [button, key] of [[undo, 'frame.undo'], [redo, 'frame.redo']]) {
        setAttribute(button, 'aria-label', words.t(key));
        setAttribute(button, 'title', words.t(key));
      }
      language.update({
        name: words.t('frame.language'),
        labels: LANGUAGES.map((id) => words.t(`language.${id}.short`)),
        names: LANGUAGES.map((id) => words.t(`language.${id}.name`)),
        chosen: words.language,
      });
      menu.update({ name: words.t('frame.more') });
      setAttribute(shareButton, 'aria-label', words.t('frame.share'));
      setAttribute(shareButton, 'title', words.t('frame.share'));
      setText(shareItem, words.t('frame.share'));
      setText(restartItem, words.t('done.restart'));
      setText(aboutItem, words.t('about.title'));
      setAttribute(noticeClose, 'aria-label', words.t('frame.close'));
      about.update();
      no3d.update();
      price.update(pill);

      for (const [button, key, on] of [[cut, 'frame.cut-open', model.cutOpen()], [real, 'frame.real-size', model.realSize()]]) {
        setText(button.lastChild, words.t(key));
        setAttribute(button, 'aria-label', words.t(key));
        setAttribute(button, 'aria-pressed', String(on));
      }
      stage.classList.toggle('real', model.realSize());
      stage.classList.toggle('waits', model.realSize() && model.zoomed());
      setText(caption, model.view() === 'cut' ? words.t('shape.drawing.caption') : '');
      setAttribute(canvas, 'aria-label', readerSentence(design, model.library, words.all));
      setAttribute(document.documentElement, 'lang', words.language);
      document.title = words.t('page.title');

      for (const step of steps) {
        const on = step.id === present;
        step.element.hidden = !on;
        if (step.heading) step.heading.hidden = !on;
        if (on) step.update();
      }
    },

    /** While something is dragged: the figure, the rail and the step, and nothing else. */
    updateLive() {
      writeRail();
      price.update(pill);
      steps.find((step) => step.id === model.step()).update();
    },

    /**
     * The browser cannot show the rings, or can again: the message stands in the place of the
     * steps and the stage. Lines for a moment show there as well.
     * @param {boolean} on
     * @param {(() => void) | null} [retry] what "Try again" does, where there is anything to try
     */
    setNo3d(on, retry = null) {
      const was = no3d.isOn();
      if (on) no3d.show(retry);
      else no3d.hide();
      document.body.classList.toggle('no-3d', on);
      (on ? no3d.element : stage).append(notice);
      if (document.querySelector('dialog[open]') || on === was) return;
      if (on) no3d.element.focus({ preventScroll: true });
      else frame.focusPanel();
    },

    /**
     * The step that opened gets the focus, so a keyboard and a screen reader go on there. A page
     * that nobody has touched yet, as when a link opens on Done, leaves the focus where it is.
     */
    focusPanel() {
      if (navigator.userActivation?.hasBeenActive !== false) panel.focus({ preventScroll: true });
    },
  };
  return frame;
}
