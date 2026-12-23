// The note about a detail for which there is no room (design document, section 28): the reason,
// with one button. ui/values/details.js gives it for a choice, the amber notes here for what is
// left off.

import { roomLine } from '../../core/describe.js';
import { leftOffs } from '../../core/details.js';
import { PLACES } from '../../core/library.js';
import { createNote } from '../controls/note.js';
import { el } from '../dom.js';
import { roomSteps } from '../hand.js';

/**
 * @param {object} advice what `adviceOn` of core/details.js gives
 * @param {object} about the choice, as `roomLine` of core/describe.js takes it
 * @param {{onShape: (() => void) | null, value?: object, then?: () => void}} ways what the button
 *   does: `onShape` where only another shape helps, or else it makes room, and chooses `value` with it
 */
export function roomNote(model, advice, about, { onShape, value, then }) {
  const { library, words } = model;
  const { text, action } = roomLine(advice, about, model.design(), library, words.all);
  const makeRoom = () => {
    model.commit(roomSteps(advice.change, about.place, value, { design: model.design(), ring: model.ringFor(about.place), library }));
    then?.();
  };
  const onAction = advice.change ? makeRoom : onShape;
  return { kind: about.off ? 'warning' : 'info', text, action: onAction && action, onAction };
}

/** Whether a control can bring a detail back. A band that is too narrow is so in every shape. */
const helps = (control, { reason, advice: { change } }) => (control === 'profile' ? reason !== 'narrow' : change && (control === 'size' || control === change.property));

/** @param {{model: object, onShape?: () => void}} options `onShape` brings up the shapes */
export function createLeftOff({ model, onShape }) {
  const notes = Array.from({ length: 2 * PLACES.length }, createNote);
  const element = el('div.left-off', {}, ...notes.map((note) => note.element));
  let kept = {}; // the advice for each while a hand is on a control: it takes a search

  return {
    element,
    /**
     * @param {string | null} control what the notes are about: 'profile', 'width', 'thickness',
     *   'size' for both, or a place, which goes before the others; null for no notes
     * @param {boolean} [alone] that place only
     * @returns {boolean} whether there is a note
     */
    update(control, alone = false) {
      if (!model.isHeld()) kept = {};
      const isPlace = PLACES.includes(control);
      const list = control === null ? [] : leftOffs(model.design(), model.library, model.step() === 'each' ? model.ringInHand() : null)
        .map((entry) => ({ ...entry, off: true, advice: kept[[entry.place, entry.type, entry.reason, entry.ring]] ??= entry.advice() }))
        .filter((entry) => (isPlace ? !alone || entry.place === control : helps(control, entry)))
        .sort((a, b) => (b.place === control) - (a.place === control));
      const shapes = control === 'profile' && model.tuning() === null ? null : onShape; // where they are not on show already
      notes.forEach((note, at) => note.update(list[at] ? roomNote(model, list[at].advice, list[at], { onShape: shapes }) : null));
      element.hidden = list.length === 0;
      return !element.hidden;
    },
  };
}
