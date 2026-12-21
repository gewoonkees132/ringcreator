// Sharing (design document, sections 2, 3.6 and 8): the link of the design as it is now. Side
// by side it is copied; stacked, the phone's own share sheet opens, and where there is none
// the link is copied. The top bar, the menu and Done all press the same.
//
// A browser only copies or shares in answer to a press, and some forget the press while the
// link is being made. So the link is made after every change, and is there when it is asked for.

import { writeDesign } from '../core/design.js';
import { writeLink } from '../store/link.js';

/** @param {{model: object, showLink: (link: string) => void}} options `showLink` shows it to copy by hand */
export function createShare({ model, showLink }) {
  let ready = { text: null, link: null };

  /** The address with the design in it. Whatever else stood in the address is left out. */
  async function make() {
    const design = model.design();
    const text = writeDesign(design);
    if (ready.text !== text) {
      const link = `${location.origin}${location.pathname}${await writeLink(design)}`;
      ready = { text, link };
    }
    return ready.link;
  }

  const prepare = () => { make().catch(() => {}); };
  model.on((kind) => { if (['commit', 'open', 'undo', 'redo'].includes(kind)) prepare(); });
  prepare();

  async function copy(link) {
    try {
      await navigator.clipboard.writeText(link);
      model.notice(model.words.t('message.copied'));
    } catch {
      showLink(link);
    }
  }

  return {
    /** The link of the design on show. */
    link: make,
    /** @param {boolean} phone whether the share sheet comes first */
    async press(phone) {
      const link = ready.text === writeDesign(model.design()) ? ready.link : await make();
      if (!phone || !navigator.share) {
        await copy(link);
        return;
      }
      try {
        await navigator.share({ title: 'Ringcreator', url: link });
      } catch (error) {
        // Closed by the visitor: nothing to say. Anything else, and the link is copied.
        if (error.name !== 'AbortError') await copy(link);
      }
    },
  };
}
