// A step whose controls are not built yet: its name, its one sentence, Back and Next. Every
// step holds a sensible value already, so the way through the app is whole. Build steps 5b
// (Shape, Width, Metal), 6a (Each ring) and 7b (Done) each put a module of their own in its
// place; then this file goes.

import { el, setText } from '../dom.js';
import { createBack, createNext } from './parts.js';

const SENTENCES = { shape: 'shape.intro', width: 'width.question', metal: 'metal.intro', each: 'each.intro', done: 'done.intro' };

export function createPlain(id, { model }) {
  const { words } = model;
  const title = el('h1');
  const lede = el('p.lede');
  const back = createBack(model);
  const next = createNext(model);
  const body = el('div.panel-body', {}, title, lede);
  const element = el('div.step-panel', {}, body, el('div.panel-foot', {}, back.element, next.element));
  return {
    id,
    element,
    heading: null,
    arrange() {},
    update() {
      setText(title, model.stepName(id));
      setText(lede, words.tn(SENTENCES[id], model.ringCount()));
      back.update();
      next.update();
    },
    shown() {},
  };
}
