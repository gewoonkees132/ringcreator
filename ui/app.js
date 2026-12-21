// Puts the interface together: the model, the steps, the frame and the pictures, on a page
// that main.js hands over. It works from the first moment; the stage arrives later.

import { createAnnouncer } from './a11y.js';
import { createLinkDialog, createLinkField } from './dialogs.js';
import { createDrawing } from './draw.js';
import { createFrame } from './frame.js';
import { createLabels } from './labels.js';
import { createLinks } from './links.js';
import { createModel } from './model.js';
import { createPictures } from './pictures.js';
import { createShare } from './share.js';
import { createSizeSheet } from './sizesheet.js';
import { deviceKey } from './size/device.js';
import { createRealSize } from './size/real.js';
import { createWays } from './size/ways.js';
import { createEach } from './steps/each.js';
import { createMetal } from './steps/metal.js';
import { createPlain } from './steps/plain.js';
import { createShape } from './steps/shape.js';
import { createStart } from './steps/start.js';
import { createWidth } from './steps/width.js';

/**
 * @param {{
 *   canvas: HTMLCanvasElement, library: object, words: object, store: object, persist: object,
 *   stage: object, prices: object, ui: object, returning: boolean, cutReturn: number,
 *   system: string, stamp: string, greeting: string | null, link: object | null, layout: () => {layout: 'laptop'|'phone', compact: boolean},
 * }} options `stage` is the box of ui/stagebox.js; `prices` is store/prices.js; `greeting` is a
 *   line to open with; `link` is the share link the page was opened with, as store/link.js read
 *   it; `layout` tells which layout app.css has chosen for the window
 */
export function createApp({ canvas, library, words, store, persist, stage, prices, ui, returning, cutReturn, system, stamp, greeting, link, layout }) {
  const device = () => deviceKey({
    width: screen.width, height: screen.height, ratio: window.devicePixelRatio, orientation: screen.orientation?.type,
  });
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
  const model = createModel({ library, words, store, persist, stage, prices, ui, returning, cutReturn, system, device, zoomed });
  const announcer = createAnnouncer();
  const pictures = createPictures({ model, persist, stamp, layout: () => layout().layout });
  const ways = createWays({ model });
  const byHand = createLinkField({ words });
  const share = createShare({ model, showLink: byHand.show });
  const linkDialog = createLinkDialog({ model });
  const links = createLinks({ model, dialog: linkDialog });
  const steps = [
    createStart({ model, pictures }),
    createShape({ model }),
    createWidth({ model }),
    createMetal({ model }),
    createEach({ model, ways }),
    createPlain('done', { model }),
  ];
  const frame = createFrame({
    model, canvas, steps, ways, share, say: announcer.say, noticeTime: library.rules.interface.noticeTime * 1000,
  });
  frame.picture.append(createDrawing({ model, tools: frame.tools }).element, createLabels({ model }).element);
  frame.stage.append(createRealSize({ model, ways }).element);
  document.body.prepend(...frame.elements, ways.element, linkDialog.element, byHand.element, createSizeSheet({ model }).element, ...announcer.elements);

  const present = () => steps.find((step) => step.id === model.step());
  let arranged = '';

  /** The window got another size, or the page another zoom. */
  function fit() {
    model.checkScreen();
    const { layout: name, compact } = layout();
    const next = `${name} ${compact}`;
    if (next !== arranged) {
      arranged = next;
      ways.arrange(name);
      frame.arrange(name, compact);
    }
    const { width, height } = frame.picture.getBoundingClientRect();
    stage.resize(width, height, name, window.devicePixelRatio);
    present().shown();
  }

  // The live picture takes over from what stands in for it in one frame, without a jump.
  let standIn = null;
  stage.on('ready', () => {
    standIn?.remove();
    standIn = null;
    canvas.classList.add('on');
  });

  model.on((kind) => {
    if (kind === 'change') {
      frame.updateLive();
      return;
    }
    frame.update();
    ways.update();
    if (kind === 'step') {
      present().shown();
      // From the rail the focus stays on the rail.
      if (!document.activeElement?.closest('[role="tablist"]')) frame.focusPanel();
    }
  });

  fit();
  if (greeting) model.notice(greeting);
  // Before the stand-in, which has to show the design of the link.
  if (link) links.receive(link, greeting);
  standIn = pictures.standIn();
  frame.picture.append(standIn);
  // Both: the stage changes with the dock's height, the pixel ratio without any size changing.
  new ResizeObserver(fit).observe(frame.picture);
  window.addEventListener('resize', fit);
  // A window that goes to a screen with other pixels can keep its size, and then says so only here.
  (function watchPixels() {
    window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', () => {
      fit();
      watchPixels();
    }, { once: true });
  })();
  // A pinch: what has to be true to size says so and waits.
  let pinched = zoomed();
  window.visualViewport?.addEventListener('resize', () => {
    if (pinched === zoomed()) return;
    pinched = zoomed();
    model.refresh();
  });

  return { model, share, receive: links.receive };
}
