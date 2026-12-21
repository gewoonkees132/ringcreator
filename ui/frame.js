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

/**
 * @param {{
 *   model: object, canvas: HTMLCanvasElement, steps: object[], ways: object, say: (text: string) => void,
 *   share: object, noticeTime: number,
 * }} options `steps` are the modules of ui/steps/, in the order of the rail;
 *   `ways` is ui/size/ways.js and `share` is ui/share.js
 */
export function createFrame({ model, canvas, steps, ways, share, say, noticeTime }) {
  const { words } = model;

  // ── The top bar ───────────────────────────────────────────────────────────

  const undo = el('button.icon-button', { on: { click: () => model.undo() } }, icon('undo'));
  const redo = el('button.icon-button', { on: { click: () => model.redo() } }, icon('redo'));
  const language = createSwitch({ options: LANGUAGES, small: true, onChoose: (next) => model.setLanguage(next) });
  const about = createAbout({ words });
  // Side by side a button of the top bar, stacked the first item of the menu.
  const shareLabel = el('span');
  const shareButton = el('button.button.share', { on: { click: () => share.press(false) } }, icon('share'), shareLabel);
  const shareItem = el('button.menu-item', { on: { click: () => { menu.close(); share.press(true); } } });
  const restartItem = el('button.menu-item', { on: { click: () => { menu.close(); model.startAgain(); } } });
  const aboutItem = el('button.menu-item', { on: { click: () => { menu.close(); about.open(); } } });
  const menu = createMenu({ iconName: 'more', content: [shareItem, restartItem, aboutItem] });
  const price = createPrice({ model, say });
  const space = el('span.space');
  const top = el('header.top', {},
    el('div.brand', {}, icon('logo'), el('span', {}, 'Ringcreator')), space, undo, redo, language.element, shareButton, menu.element);

  // ── The rail, or the bottom bar ───────────────────────────────────────────

  const tabs = STEPS.map((step, index) => {
    const name = el('span.step-name');
    const line = el('span.step-line');
    const button = el('button.step', {
      role: 'tab', id: `step-${step}`, 'aria-controls': 'panel', on: { click: () => model.goTo(step) },
    }, el('span.step-number', { 'aria-hidden': 'true' }, String(index + 1)), icon(step), name, line);
    return { step, button, name, line };
  });
  const rail = el('div.rail', { role: 'tablist' }, ...tabs.map((tab) => tab.button));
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
  const notice = el('p.notice', { role: 'status' });
  const picture = el('div.picture', {}, canvas);
  const stage = el('section.stage', {}, picture, heading, tools, caption, notice);
  let noticeTimer = 0;

  model.onNotice((text) => {
    clearTimeout(noticeTimer);
    setText(notice, text);
    notice.classList.add('on');
    noticeTimer = setTimeout(() => {
      notice.classList.remove('on');
      setText(notice, '');
    }, noticeTime);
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

  const elements = [top, rail, panel, stage, about.element, price.details];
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
      const order = phone ? [top, stage, panel, rail] : [top, rail, panel, stage];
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
      const lines = railLines(design, model.library, words.all);
      for (const { step, button, name, line } of tabs) {
        const reached = model.isReached(step);
        setText(name, model.stepName(step));
        setText(line, reached ? railText(lines[step]) : '');
        setAttribute(button, 'aria-selected', String(step === present));
        setAttribute(button, 'aria-disabled', reached ? null : 'true');
      }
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
      setText(shareLabel, words.t('frame.share'));
      setAttribute(shareButton, 'aria-label', words.t('frame.share'));
      setText(shareItem, words.t('frame.share'));
      setText(restartItem, words.t('done.restart'));
      setText(aboutItem, words.t('about.title'));
      about.update();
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

      for (const step of steps) {
        const on = step.id === present;
        step.element.hidden = !on;
        if (step.heading) step.heading.hidden = !on;
        if (on) step.update();
      }
    },

    /** While something is dragged: the figure, the rail and the step, and nothing else. */
    updateLive() {
      const lines = railLines(model.design(), model.library, words.all);
      for (const { step, line } of tabs) if (model.isReached(step)) setText(line, railText(lines[step]));
      price.update(pill);
      steps.find((step) => step.id === model.step()).update();
    },

    /** The step that opened gets the focus, so a keyboard and a screen reader go on there. */
    focusPanel: () => panel.focus({ preventScroll: true }),
  };
  return frame;
}
