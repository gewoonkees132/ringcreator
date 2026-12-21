// The small label under each ring on Each ring and in Real size (design document, section 3.5): its name, laid
// where the stage says the ring stands. A press on it chooses that ring, as a tap on the
// ring does. For the keyboard and a screen reader the switch in the panel does the same.

import { ringName } from '../core/describe.js';
import { ringDesign } from '../core/design.js';
import { el, setText } from './dom.js';

const UNDER = 14; // pixels between the ring and its label
const EDGE = 8; // pixels a label keeps from the edge of the stage
const BESIDE = 8; // pixels between a ring and the label at its left
const ROUND = Array.from({ length: 24 }, (_, k) => k / 24);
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

  /**
   * In Real size, where the rings stand under each other or one stands alone: at the left of
   * its ring, because the height is needed for the rings; or in the open middle of the ring
   * where the picture ends too soon for that.
   */
  function placeBeside(label, index, box) {
    const { thickness } = ringDesign(model.design(), index);
    const points = stage.project(ROUND.map((at) => ({ ring: index, x: 0, y: thickness, at })));
    label.hidden = points.includes(null);
    if (label.hidden) return;
    const left = Math.min(...points.map((point) => point.x));
    const mean = (axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length;
    const inside = label.offsetWidth > left - BESIDE - 2;
    if (inside) label.style.maxWidth = `${Math.round((mean('x') - left) * 1.6)}px`;
    const x = inside ? mean('x') - label.offsetWidth / 2 : left - BESIDE - label.offsetWidth;
    const y = Math.min(box.height - label.offsetHeight, mean('y') - label.offsetHeight / 2);
    label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  /** Whether the two rings stand next to each other in Real size. */
  function inOneRow() {
    const [a, b] = stage.project([0, 1].map((ring) => ({ ring, at: 0 })));
    return a !== null && b !== null && Math.abs(a.y - b.y) < 1;
  }

  function update() {
    const design = model.design();
    const view = model.view();
    const on = design.rings.length > 1 && ['each', 'real'].includes(view) && pose?.view === view && !pose.moving;
    element.hidden = !on;
    if (!on) return;
    const box = element.getBoundingClientRect();
    const beside = view === 'real' && !inOneRow();
    labels.forEach((label, index) => {
      setText(label, ringName(design, index, words.all, 'label'));
      label.classList.toggle('on', index === model.ringInHand());
      label.style.maxWidth = '';
      (beside ? placeBeside : place)(label, index, box);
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
