// Puts the interface together: the model, the steps, the frame and the pictures, on a page
// that main.js hands over. It works from the first moment; the stage arrives later.

import { createAnnouncer } from './a11y.js';
import { createLinkDialog, createLinkField } from './dialogs.js';
import { createDrawing } from './draw.js';
import { setAttribute } from './dom.js';
import { createFiles } from './files.js';
import { createFrame } from './frame.js';
import { createLabels } from './labels.js';
import { createLinks } from './links.js';
import { createModel } from './model.js';
import { createNo3d } from './no3d.js';
import { createPictures } from './pictures.js';
import { createShare } from './share.js';
import { createSheet } from './sheet.js';
import { createSizeSheet } from './sizesheet.js';
import { deviceKey } from './size/device.js';
import { createRealSize } from './size/real.js';
import { createWays } from './size/ways.js';
import { createDone } from './steps/done.js';
import { createEach } from './steps/each.js';
import { createMetal } from './steps/metal.js';
import { createShape } from './steps/shape.js';
import { createStart } from './steps/start.js';
import { createWidth } from './steps/width.js';

/**
 * @param {{
 *   canvas: HTMLCanvasElement, library: object, words: object, store: object, persist: object,
 *   stage: object, prices: object, ui: object, returning: boolean, cutReturn: number,
 *   system: string, stamp: string, greeting: string | null, link: object | null, layout: () => {layout: 'laptop'|'phone', compact: boolean},
 *   engine: {stl: Function, testRings: Function},
 * }} options `stage` is the box of ui/stagebox.js; `prices` is store/prices.js; `greeting` is a
 *   line to open with; `link` is the share link the page was opened with, as store/link.js read
 *   it; `layout` tells which layout app.css has chosen for the window; `engine` writes the 3D
 *   files, as worker/client.js does
 */
export function createApp({ canvas, library, words, store, persist, stage, prices, ui, returning, cutReturn, system, stamp, greeting, link, layout, engine }) {
  const device = () => deviceKey({
    width: screen.width, height: screen.height, ratio: window.devicePixelRatio, orientation: screen.orientation?.type,
  });
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
  const model = createModel({ library, words, store, persist, stage, prices, ui, returning, cutReturn, system, device, zoomed });
  const announcer = createAnnouncer();
  const { say } = announcer;
  const pictures = createPictures({ model, persist, stamp, layout: () => layout().layout });
  // Which sheet goes to paper: that of an open page of Find my size, or on Done the jeweller's.
  let pageSheet = null;
  const chooseSheet = () => {
    for (const node of [document.documentElement, document.body]) setAttribute(node, 'data-print', pageSheet ?? (model.step() === 'done' ? 'jeweller' : null));
  };
  const files = createFiles({ model, engine });
  const ways = createWays({ model, files, onSheet: (sheet) => { pageSheet = sheet; chooseSheet(); } });
  const byHand = createLinkField({ words });
  const share = createShare({ model, showLink: byHand.show });
  const linkDialog = createLinkDialog({ model });
  const links = createLinks({ model, dialog: linkDialog });
  const sheet = createSheet({ model, share });
  const each = createEach({ model, ways });
  const openSize = (ring) => {
    model.setFront(ring);
    model.goTo('each');
    each.openSize();
  };
  const steps = [
    createStart({ model, pictures }),
    createShape({ model, say }),
    createWidth({ model, say }),
    createMetal({ model, say }),
    each,
    createDone({ model, share, sheet, files, openSize }),
  ];
  const frame = createFrame({
    model, canvas, steps, ways, share, no3d: createNo3d({ model, share }), say, noticeTime: library.rules.interface.noticeTime * 1000,
  });
  frame.picture.append(createDrawing({ model, tools: frame.tools }).element, createLabels({ model, tools: frame.tools }).element);
  frame.stage.append(createRealSize({ model, ways }).element);
  const shipped = document.querySelector('.first-still');
  for (const element of document.querySelectorAll('body > .first')) element.remove();
  document.body.prepend(...frame.elements, ways.element, linkDialog.element, byHand.element, createSizeSheet({ model }).element, ...sheet.elements, ...announcer.elements);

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
  stage.on('failed', () => frame.setNo3d(true, stage.retry));
  stage.on('back', () => {
    frame.setNo3d(false);
    model.refresh(); // every small picture on show is asked for again
  });

  model.on((kind) => {
    if (kind === 'change') {
      frame.updateLive();
      return;
    }
    frame.update();
    ways.update();
    if (kind === 'step') {
      chooseSheet();
      present().shown();
      // From the rail the focus stays on the rail.
      if (!document.activeElement?.closest('[role="tablist"]')) frame.focusPanel();
    }
  });

  fit();
  chooseSheet();
  if (greeting) model.notice(greeting);
  // Before the stand-in, which has to show the design of the link.
  if (link) links.receive(link, greeting);
  standIn = pictures.standIn(shipped);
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

  return { model, share, receive: links.receive, setNo3d: frame.setNo3d };
}
