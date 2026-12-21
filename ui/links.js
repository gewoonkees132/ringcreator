// A share link that comes in (design document, section 8): it opens on Done with every step
// open. Over a design of the visitor's own, a dialog shows both and asks first.

import { compareDesigns } from '../core/diff.js';

/** @param {{model: object, dialog: object}} options `dialog` is the link dialog of ui/dialogs.js */
export function createLinks({ model, dialog }) {
  const { words } = model;

  function open({ design, corrected }, tell) {
    model.openDesign(design);
    if (corrected) tell(words.t('message.corrected.link'));
  }

  return {
    /**
     * @param {object} link what readLink of store/link.js gave
     * @param {string | null} [greeting] what the visitor still has to be told: there is one line
     *   for a notice, so it goes in front of what is said about the link
     */
    receive(link, greeting = null) {
      const tell = (text) => model.notice([greeting, text].filter(Boolean).join(' '));
      // Whatever stood open belongs to the design on show: a size that is being measured would
      // end up in the design of the link, and a notice would stand behind it.
      for (const open of document.querySelectorAll('dialog[open]')) open.close();
      if (link.status !== 'ok') {
        tell(words.t(link.status === 'newer' ? 'message.newer' : 'message.damaged'));
        return;
      }
      const compared = compareDesigns(link.design, model.design());
      const differs = compared.also.length > 0 || Object.values(compared.lines).includes(true);
      if (model.hasOwnDesign() && differs) dialog.ask({ theirs: link.design, compared, onOpen: () => open(link, tell) });
      else open(link, tell);
    },
  };
}
