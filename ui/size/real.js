// What stands round the rings in Real size (design document, section 5): what it is, a bar of
// 10 mm to check it by, and the way to set up the screen again. Pinched in, nothing on the page
// has its true size, so it says so and the rings wait.

import { el, setText } from '../dom.js';

const BAR = 10; // millimetres

/** @param {{model: object, ways: object}} options ui/model.js and ui/size/ways.js */
export function createRealSize({ model, ways }) {
  const { words } = model;
  const text = el('p.real-text', { role: 'status' });
  const again = el('button.real-again', { on: { click: () => ways.setUp() } });
  const bar = el('div.scale-bar');
  const element = el('div.real-size', {}, text, again, bar);

  function update() {
    const on = model.realSize();
    element.hidden = !on;
    if (!on) {
      setText(text, '');
      return;
    }
    const zoomed = model.zoomed();
    setText(text, zoomed ? words.t('message.zoomed') : words.tn('size.real.text', model.ringCount()));
    text.classList.toggle('zoomed', zoomed);
    setText(again, words.t('size.screen.again'));
    setText(bar, words.t('format.mm', { value: BAR }));
    bar.style.width = `${BAR * (model.pixelsPerMm() ?? 0)}px`;
    bar.hidden = zoomed;
  }
  model.on(update);
  update();
  return { element };
}
