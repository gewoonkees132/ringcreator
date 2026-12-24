// Done (design document, sections 3.6 and 30): the sheet for the jeweller, the link and the 3D
// files, in that order; the names on the sheet; and what to do about a size that is not measured.
// Stacked it scrolls as one page under the rings, with the design written out at its top.

import { doneLines, fileText, ringName } from '../../core/describe.js';
import { FILE_KINDS } from '../../core/files.js';
import { hasOptions } from '../../core/options.js';
import { el, icon, setAttribute, setText, svg, whileBusy, whole } from '../dom.js';
import { createNote } from '../controls/note.js';
import { createSwitch } from '../controls/switch.js';
import { createNames } from '../names.js';
import { createBack } from './parts.js';

/** A little sheet of paper with a circle for each ring, and a second sheet behind it where there are two. */
function createSheetSign() {
  const second = svg('circle', { cx: 31, cy: 24, r: 6 });
  const first = svg('circle', { cx: 16, cy: 24, r: 6 });
  const element = svg('svg', { class: 'sheet-sign', viewBox: '0 0 47 66', 'aria-hidden': 'true' },
    svg('path', { class: 'strong', d: 'M7 9h33' }), svg('path', { d: 'M7 14h33M7 50h33M7 56h33' }), first, second);
  return {
    element,
    update(pair, isTwo) {
      first.setAttribute('cx', pair ? 16 : 23.5);
      second.style.display = pair ? '' : 'none';
      element.classList.toggle('two', isTwo);
    },
  };
}

/**
 * @param {{model: object, share: object, sheet: object, files: object, openSize: (ring: number) => void}} options
 *   ui/share.js, ui/sheet.js and ui/files.js; `openSize` opens the size block of a ring on Each ring
 */
export function createDone({ model, share, sheet, files, openSize }) {
  const { words } = model;
  const title = el('h1');
  const lede = el('p.lede');
  // Stacked: the design in words, which side by side the rail says already.
  const written = [el('span'), el('span')];
  const lines = el('p.done-lines', {}, ...written);

  /** One of the three blocks: a title, a sentence and its buttons. */
  function block(name, before, ...buttons) {
    const [head, text] = [el('h2'), el('p')];
    return { head, text, element: el(`section.done-block.${name}`, {}, before, el('div.done-words', {}, head, text), el('div.done-buttons', {}, ...buttons)) };
  }

  const sign = createSheetSign();
  const printText = el('span');
  const print = el('button.button.primary', {}, icon('print'), printText);
  print.addEventListener('click', whileBusy(print, () => sheet.print()));
  const sheetBlock = block('for-sheet', sign.element, print);

  let phone = false;
  const linkText = el('span');
  const linkIcon = el('span.link-sign');
  const linkBlock = block('for-link', null, el('button.button', { on: { click: () => share.press(phone) } }, linkIcon, linkText));

  const fileButtons = [0, 1].map((ring) => {
    const text = el('span');
    const button = el('button.button', {}, icon('download'), text);
    button.addEventListener('click', whileBusy(button, () => files.save(ring)));
    return { button, text };
  });
  const fileBlock = block('for-files', null, ...fileButtons.map(({ button }) => button));
  // Under the switch stands what the chosen file is. The texts of the others keep their place there, out of sight, so that the
  // buttons stay where they are when another is chosen.
  const fileTexts = FILE_KINDS.map((kind) => el('span', { id: `file-${kind}` }));
  const fileSwitch = createSwitch({ options: FILE_KINDS, notes: fileTexts, onChoose: (kind) => model.setFileKind(kind) });
  fileBlock.text.append(...fileTexts);
  fileBlock.text.before(fileSwitch.element);

  const [namesText, optional] = [el('b'), el('span')];
  const namesHead = el('p.names-head', {}, namesText, optional);
  const names = createNames({ model, onSheet: true });
  const note = createNote();
  const back = createBack(model);
  const restartText = el('span');
  const restart = el('button.back.signed.restart', { on: { click: () => model.startAgain() } }, icon('plus'), restartText);
  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.done', {}, body, foot);

  /** "The size of ring B is not measured yet. …", or one line for both rings. */
  function unmeasured() {
    const design = model.design();
    const open = design.rings.flatMap((ring, index) => (ring.size.method === 'average' ? [index] : []));
    if (open.length === 0) return null;
    const pair = design.rings.length > 1;
    return {
      kind: 'info',
      text: !pair ? words.t('done.unmeasured.one') : open.length > 1 ? words.t('done.unmeasured.both')
        : words.t('done.unmeasured', { ring: ringName(design, open[0], words.all, 'inline') }),
      action: words.t('done.unmeasured.action'),
      onAction: () => openSize(open[0]),
    };
  }

  return {
    id: 'done',
    element,
    heading: null,

    arrange(layout) {
      phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      linkIcon.replaceChildren(icon(phone ? 'share' : 'copy'));
      const blocks = [sheetBlock.element, linkBlock.element, fileBlock.element, namesHead, names.fields, note.element];
      if (phone) {
        body.replaceChildren(title, lines, lede, ...blocks, restart);
        foot.replaceChildren();
      } else {
        body.replaceChildren(title, lede, ...blocks);
        foot.replaceChildren(back.element, restart);
      }
    },

    update() {
      const design = model.design();
      const rings = design.rings.length;
      setText(title, model.stepName('done'));
      setText(lede, words.tn('done.intro', rings));
      const said = doneLines(design, model.library, words.all);
      written.forEach((line, index) => setText(line, said[index] ?? ''));
      const isTwo = hasOptions(design, model.library);
      sign.update(rings > 1, isTwo);
      setText(sheetBlock.head, words.tn('done.sheet.title', rings));
      setText(sheetBlock.text, words.tn(`done.sheet.text${isTwo ? '.two' : ''}`, rings));
      setText(printText, words.t('done.sheet.short'));
      setAttribute(print, 'aria-label', words.t('done.sheet.action'));
      setAttribute(print, 'title', words.t('done.sheet.action'));
      setText(linkBlock.head, words.t('done.link.title'));
      setText(linkBlock.text, words.t('done.link.text'));
      setText(linkText, words.t(phone ? 'done.link.share' : 'done.link.copy'));
      setText(fileBlock.head, words.tn('done.files.title', rings));
      const [shown, chosen] = [model.fileKinds(), model.fileKind()];
      const kinds = FILE_KINDS.map((kind) => words.t(`done.files.${kind}`));
      fileSwitch.update({ name: words.t('done.files.kind'), labels: kinds, chosen, shown });
      FILE_KINDS.forEach((kind, index) => {
        fileTexts[index].hidden = !shown.includes(kind);
        fileTexts[index].classList.toggle('on', kind === chosen);
        setText(fileTexts[index], whole(fileText(design, kind, model.library, words.all)));
      });
      fileButtons.forEach(({ button, text }, index) => {
        button.hidden = index >= rings;
        if (index >= rings) return;
        setText(text, ringName(design, index, words.all, rings > 1 || design.rings[0].name ? 'label' : 'start'));
        // "Ring A" alone says nothing to whoever hears the button without the words beside it.
        const kind = kinds[FILE_KINDS.indexOf(chosen)].toLowerCase();
        setAttribute(button, 'aria-label', `${words.tn('done.files.title', rings)}: ${text.textContent}${words.t('format.list.middle')}${kind}`);
      });
      setText(namesText, words.tn('done.names', rings));
      setText(optional, `${words.t('format.separator')}${words.t('done.optional')}`);
      names.update();
      note.update(unmeasured());
      back.update();
      setText(restartText, words.t('done.new'));
    },

    shown() {},
  };
}
