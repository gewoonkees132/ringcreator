// The note about a detail for which there is no room (design document, section 28): for a choice
// (ui/values/details.js), and in amber for what is left off.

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

const CLEAR = 22; // pixels above the notes for their shadow (app.css) and a focus ring
const EDGE = 4; // and at the edges of the panel

/** @param {{model: object, onShape?: () => void}} options `onShape` brings up the shapes */
export function createLeftOff({ model, onShape }) {
  const notes = Array.from({ length: 2 * PLACES.length }, createNote);
  const element = el('div.left-off', {}, ...notes.map((note) => note.element));
  let kept = {}; // the advice for each while a hand is on a control: it takes a search
  let late = false; // whether something waits behind the notes until the hand lets go

  /** On Shape and on Each ring the notes hang over what is scrolled behind them. What has the focus comes out from there, and nothing else moves. */
  function uncover() {
    const [focused, panel] = [document.activeElement, element.closest('.panel-body')];
    if (element.hidden || !panel || !element.parentNode.contains(focused) || focused.compareDocumentPosition(element) !== Node.DOCUMENT_POSITION_FOLLOWING) return;
    late = model.isHeld();
    if (late || getComputedStyle(element).position !== 'sticky') return;
    const [note, box, room] = [element, focused, panel].map((one) => one.getBoundingClientRect());
    if (note.height === 0 || note.bottom < room.bottom - 2 * EDGE || box.bottom + CLEAR < note.top + 1) return;
    // To where they hang: in the open row they may stand lower for now. What does not fit above them shows from its top.
    const behind = Math.min(box.bottom + CLEAR + note.height + EDGE - room.bottom, box.top - room.top - EDGE);
    if (behind > 0) panel.scrollTop += behind;
  }
  new ResizeObserver(uncover).observe(element);
  // With a mouse only after the click: what moves away under a button that is down is not pressed. A fact that opens would close again.
  document.addEventListener('focusin', ({ target }) => { if (target.matches(':focus-visible')) uncover(); });
  document.addEventListener('click', ({ target }) => { if (!target.closest('.info')) uncover(); });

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
      if (late && !model.isHeld()) uncover();
      return !element.hidden;
    },
  };
}
