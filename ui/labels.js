// The small label under each ring on Each ring (design document, section 3.5): its name, laid
// where the stage says the ring stands. A press on it chooses that ring, as a tap on the
// ring does. For the keyboard and a screen reader the switch in the panel does the same.

import { ringName } from '../core/describe.js';
import { ringDesign } from '../core/design.js';
import { el, setText } from './dom.js';

const UNDER = 14; // pixels between the ring and its label
const EDGE = 8; // pixels a label keeps from the edge of the stage
const FOOT = Array.from({ length: 9 }, (_, k) => 0.65 + 0.025 * k); // the part of the circle that stands lowest

/** @param {{model: object}} options ui/model.js */
export function createLabels({ model }) {
  const { words, stage } = model;
  const labels = [0, 1].map((index) => el('span.ring-label', { on: { click: () => model.setFront(index) } }));
  const element = el('div.ring-labels', { 'aria-hidden': 'true' }, ...labels);
  let pose = null;

  function place(label, index, box) {
    const { width, thickness } = ringDesign(model.design(), index);
    const foot = stage.project(FOOT.flatMap((at) => [-width / 2, width / 2].map((x) => ({ ring: index, x, y: thickness, at }))));
    label.hidden = foot.includes(null);
    if (label.hidden) return;
    const lowest = foot.reduce((low, point) => (point.y > low.y ? point : low));
    // A ring that stands partly outside the picture keeps its label in sight.
    const half = label.offsetWidth / 2 + EDGE;
    const x = Math.max(half, Math.min(box.width - half, lowest.x));
    const y = Math.max(EDGE, Math.min(box.height - label.offsetHeight - EDGE, lowest.y + UNDER));
    label.style.transform = `translate(${Math.round(x - label.offsetWidth / 2)}px, ${Math.round(y)}px)`;
  }

  function update() {
    const design = model.design();
    const on = design.rings.length > 1 && model.view() === 'each' && pose?.view === 'each' && !pose.moving;
    element.hidden = !on;
    if (!on) return;
    const box = element.getBoundingClientRect();
    labels.forEach((label, index) => {
      setText(label, ringName(design, index, words.all, 'label'));
      label.classList.toggle('on', index === model.ringInHand());
      place(label, index, box);
    });
  }

  stage.on('pose', (next) => {
    pose = next;
    update();
  });
  model.on(update);
  element.hidden = true;
  return { element };
}
