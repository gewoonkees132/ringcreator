// The names of the rings (design document, section 3.5 "Names", D43): optional and never asked
// for. "Add names" opens a field per ring; a ring that has a name shows them at once. On Done
// the fields stand open under a line of their own, with the ring they are for inside them.

import { cutName } from '../core/fields.js';
import { el, icon, setAttribute, setText } from './dom.js';

/** @param {{model: object, onSheet?: boolean}} options ui/model.js; `onSheet` for the fields of Done */
export function createNames({ model, onSheet = false }) {
  const { library, words } = model;
  const text = el('span');
  const button = el('button.add-names', { on: { click: () => { asked = true; model.refresh(); fields[model.ringInHand()].input.focus(); } } }, icon('pencil'), text);
  const fields = [0, 1].map((ring) => {
    const label = el('span');
    const input = el('input.name', { type: 'text', autocomplete: 'off', spellcheck: 'false' });
    let typing = false;
    const valueNow = () => cutName(input.value.trim(), library);

    // The name shows everywhere while it is typed; leaving the field makes it one undo step.
    input.addEventListener('input', (event) => {
      typing = true;
      // A name that is still being put together (an accent, another script) is left alone.
      if (event.isComposing) return;
      const cut = cutName(input.value, library);
      if (cut !== input.value) input.value = cut;
      model.change('setName', { ring, name: valueNow() });
    });
    function end(keep) {
      if (!typing) return;
      typing = false;
      if (keep) model.commit('setName', { ring, name: valueNow() });
      else model.revert();
      input.value = model.design().rings[ring]?.name ?? '';
    }
    input.addEventListener('blur', () => end(true));
    input.addEventListener('keydown', (event) => {
      if (event.isComposing) return;
      if (event.key === 'Enter') end(true);
      else if (event.key === 'Escape' && typing) {
        event.stopPropagation();
        end(false);
      }
    });
    return {
      input,
      element: el('label.name-field', {}, label, input),
      update() {
        const text = words.t(model.ringCount() > 1 ? `ring.${'ab'[ring]}` : 'each.name');
        setText(label, text);
        label.classList.toggle('unseen', onSheet);
        setAttribute(input, 'placeholder', onSheet ? text : null);
        const name = model.design().rings[ring]?.name ?? '';
        if (!typing && input.value !== name) input.value = name;
      },
    };
  });
  const box = el('div.names', {}, ...fields.map((field) => field.element));
  let asked = false; // "Add names" was used on this visit

  return {
    button,
    fields: box,
    update() {
      const { rings } = model.design();
      const open = onSheet || asked || rings.some((ring) => ring.name);
      setText(text, words.tn('each.add-names', rings.length));
      button.hidden = open;
      box.hidden = !open;
      setAttribute(box, 'class', rings.length > 1 ? 'names' : 'names one');
      fields.forEach((field, ring) => {
        field.element.hidden = ring >= rings.length;
        field.update();
      });
    },
  };
}
