// A share link that comes in (design document, section 8): it opens on Done with every step
// open. Over a design of the visitor's own, a dialog shows both and asks first.

import { compareDesigns } from '../core/diff.js';

/** @param {{model: object, dialog: object}} options `dialog` is the link dialog of ui/dialogs.js */
export function createLinks({ model, dialog }) {
  const { words } = model;

  function open({ design, corrected }) {
    model.openDesign(design);
    if (corrected) model.notice(words.t('message.corrected.link'));
  }

  return {
    /** @param {object} link what readLink of store/link.js gave */
    receive(link) {
      if (link.status !== 'ok') {
        model.notice(words.t(link.status === 'newer' ? 'message.newer' : 'message.damaged'));
        return;
      }
      const compared = compareDesigns(link.design, model.design());
      const differs = compared.also.length > 0 || Object.values(compared.lines).includes(true);
      if (model.hasOwnDesign() && differs) dialog.ask({ theirs: link.design, compared, onOpen: () => open(link) });
      else open(link);
    },
  };
}
