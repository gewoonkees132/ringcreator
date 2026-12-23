// What the couple reads about a detail for which there is no room (design document, section 28):
// the reason, with one button that makes room for it or leads to another shape. This module has
// the amber notes about details that are left off, for the step where that came about and for
// the panel; the cards of ui/values/details.js give the same reasons for a choice.

import { roomLine } from '../../core/describe.js';
import { leftOffs } from '../../core/details.js';
import { createNote } from '../controls/note.js';
import { el } from '../dom.js';
import { roomSteps } from '../hand.js';

/** On Shape: a band that is too narrow for a detail is so in every shape. */
export const byShape = ({ reason }) => reason !== 'narrow';

/** @param {{model: object, onShape?: () => void}} options `onShape` brings up the shapes */
export function createLeftOff({ model, onShape }) {
  const { library, words } = model;
  const element = el('div.left-off');
  const notes = [];
  const kept = new Map(); // the advice for each, while a hand is on a control: finding it takes a search

  /** What to do about one. It is not asked again before the hand lets go. */
  function adviceFor({ place, type, reason, ring, advice }) {
    const key = [place, type, reason, ring].join();
    if (!model.isHeld()) kept.delete(key);
    if (!kept.has(key)) kept.set(key, advice());
    return kept.get(key);
  }

  function noteOf(entry, shapes) {
    const advice = adviceFor(entry);
    const { change, shape } = advice;
    const { text, action } = roomLine(advice, { ...entry, off: true }, model.design(), library, words.all);
    const makeRoom = () => {
      const [step] = roomSteps(change, entry.place, null, { design: model.design(), ring: entry.ring, library });
      model.commit(step.operation, step.args);
    };
    return { kind: 'warning', text, action: shape && !shapes ? null : action, onAction: change ? makeRoom : onShape };
  }

  return {
    element,
    /**
     * @param {{about?: (entry: object, advice: object) => boolean, first?: string, most?: number, shapes?: boolean}} [what]
     *   `about` keeps to what this step can bring about; `first` is the place that goes before the
     *   others; `most` is how many notes there is room for; `shapes` is false where the shapes
     *   are on show already
     * @returns {{place: string}[]} what the notes are about
     */
    update({ about = () => true, first, most = Infinity, shapes = true } = {}) {
      const list = leftOffs(model.design(), library, model.step() === 'each' ? model.ringInHand() : null)
        .filter((entry) => about(entry, adviceFor(entry)))
        .sort((a, b) => (b.place === first) - (a.place === first)).slice(0, most);
      while (notes.length < list.length) {
        const note = createNote();
        notes.push(note);
        element.append(note.element);
      }
      notes.forEach((note, at) => note.update(list[at] ? noteOf(list[at], shapes) : null));
      element.hidden = list.length === 0;
      return list;
    },
  };
}
