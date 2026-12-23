// Width (design document, section 3.3): how wide and how thick the band is. Side by side two
// sliders, one under the other; stacked one size at a time, on the ruler under the thumb.

import { factAbout, feelSentence, formatMm } from '../../core/describe.js';
import { createInfo } from '../controls/info.js';
import { createPicks } from '../controls/picks.js';
import { el, setText } from '../dom.js';
import { createMeasure } from '../values/measure.js';
import { createOnly } from '../values/only.js';
import { createLeftOff } from '../values/room.js';
import { createBack, createNext } from './parts.js';

const PARTS = ['width', 'thickness'];

/** @param {{model: object, say: (text: string) => void}} options `say` tells a screen reader */
export function createWidth({ model, say }) {
  const { library, words } = model;
  const title = el('h1');
  const sizes = Object.fromEntries(PARTS.map((part) => [part, createMeasure({ model, part })]));
  const only = Object.fromEntries(PARTS.map((part) => [part, createOnly({ model, property: part, control: () => 'slider' })]));
  const { width, thickness } = sizes;
  const boxes = {
    width: el('div.box', {}, width.slider),
    thickness: el('div.box', {}, thickness.slider, thickness.stops),
  };
  const feelText = el('span');
  const feel = el('p.feel', {}, feelText);
  const info = createInfo({ model, say });
  info.behind(feelText);
  // What a size leaves no room for, at the size that brings it back.
  const leftOff = Object.fromEntries(PARTS.map((part) => [part, createLeftOff({ model })]));
  const [before, link, after] = [el('span'), el('button.link', { on: { click: () => model.goTo('each') } }), el('span')];
  const plain = el('span');
  const pointer = el('p.pointer', {}, before, link, plain, after);
  const picks = createPicks({ options: PARTS, onChoose(part) { picked = part; model.refresh(); } });
  const back = createBack(model);
  const next = createNext(model);
  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.width', {}, body, foot);
  let phone = false;
  let picked = 'width'; // the size on the ruler

  return {
    id: 'width',
    element,
    heading: null,

    arrange(layout) {
      phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      if (phone) {
        // One line above the ruler: what is wrong or unusual, or else the two sizes in words.
        // Where the ruler changes ring A only, that comes first.
        body.replaceChildren(title, el('div.message', {},
          leftOff.width.element, only.width.element, only.thickness.element, width.note.element, thickness.note.element, feel), width.ruler, thickness.ruler);
        foot.replaceChildren(picks.element, next.element);
      } else {
        for (const part of PARTS) {
          boxes[part].prepend(only[part].element);
          boxes[part].append(sizes[part].note.element, leftOff[part].element);
        }
        body.replaceChildren(title, boxes.width, boxes.thickness, feel, pointer);
        foot.replaceChildren(back.element, next.element);
      }
    },

    update() {
      const { rings } = model.design();
      const ring = model.ring();
      setText(title, model.stepName('width'));
      for (const part of PARTS) {
        sizes[part].update(phone);
        boxes[part].classList.toggle('on', !phone && model.sizeInUse() === part);
      }
      const remarks = Object.fromEntries(PARTS.map((part) => [part, sizes[part].remark()]));
      let says = false; // stacked: the line above the ruler is taken
      if (phone) {
        width.ruler.hidden = picked !== 'width';
        thickness.ruler.hidden = picked !== 'thickness';
        // The other size may have something to say as well; the one in hand goes first.
        const speaks = remarks[picked] ? picked : PARTS.find((part) => remarks[part]);
        const refused = remarks[speaks]?.kind === 'blocked';
        const lost = leftOff.width.update({ about: (entry, { change }) => change, most: refused ? 0 : 1 }).length > 0;
        for (const part of PARTS) if (only[part].update(part === picked && !refused && !lost) && part === picked) says = !refused;
        says ||= lost;
        for (const part of PARTS) if (part !== speaks || lost || (says && remarks[part]?.kind === 'info')) remarks[part] = null;
        const item = (part, key) => ({ name: words.t(key), value: words.t('format.mm', { value: formatMm(ring[part], words.all) }) });
        picks.update({
          name: words.t('width.question'), chosen: picked,
          items: { width: item('width', 'width.label'), thickness: item('thickness', 'width.thickness.label') },
        });
      } else {
        for (const part of PARTS) {
          only[part].update();
          leftOff[part].update({ about: (entry, { change }) => change?.property === part });
        }
      }
      for (const part of PARTS) sizes[part].note.update(remarks[part]);

      const sentence = feelSentence(ring.width, ring.thickness, ring.profile.type, library, words.all);
      setText(feelText, sentence ?? '');
      feel.hidden = sentence === null || (phone && (says || PARTS.some((part) => remarks[part])));
      info.update(feel.hidden ? null : factAbout('width', library, words.all));

      pointer.hidden = rings.length < 2;
      const each = model.stepName('each');
      const [start, end] = words.t('width.pointer').split(each);
      setText(before, start);
      setText(after, end ?? '');
      // A step that has not been reached yet is a name, not a way to it.
      const open = model.isReached('each');
      setText(link, each);
      setText(plain, each);
      link.hidden = !open;
      plain.hidden = open;
      back.update();
      next.update();
    },

    shown() {},
  };
}
