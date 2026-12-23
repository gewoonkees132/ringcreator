// The line above a control of Shape, Width or Metal that changes ring A only, because ring B
// had its own value when the step was opened (design document, section 3.5, D102): "Ring B
// has its own width: 5.0 mm. This slider changes ring A. Make them the same".

import { createNote } from '../controls/note.js';

/**
 * @param {{model: object, property?: string, control: () => 'slider'|'cards'|'sliders'|'rows'|'choice'}} options
 *   `control` is what the line calls the control at this moment
 */
export function createOnly({ model, property, control }) {
  const note = createNote();
  return {
    element: note.element,
    /**
     * @param {boolean} [show] false hides the line where there is no room for it
     * @param {string} [now] the property in hand, where one line serves several
     * @returns {boolean} whether the control changes ring A only
     */
    update(show = true, now = property) {
      const line = model.onlyLine(now, control());
      note.update(line && show ? { kind: 'info', text: line.text, action: line.action, onAction: () => model.release(now) } : null);
      return line !== null;
    },
  };
}
