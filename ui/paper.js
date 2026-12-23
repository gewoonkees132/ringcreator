// What the two pages of the sheet are drawn with (ui/sheet.js and ui/optionsheet.js): lines, arrows and words in a
// drawing whose unit is a millimetre of paper, the cross-section of a band, and words that stay together.

import { el, svg } from './dom.js';

export const COLUMN = 86; // the width of a ring's column
export const FONT = { value: 2.9, word: 2.5 }; // the sizes of the letters in the drawings

export const line = (x1, y1, x2, y2, kind = 'size') => svg('line', { class: kind, x1, y1, x2, y2 });
/** An arrowhead with its point at (x, y), pointing along (dx, dy). */
export const arrow = (x, y, dx, dy) => svg('path', {
  class: 'arrow', d: `M${x} ${y}L${x - 2 * dx + 0.7 * dy} ${y - 2 * dy + 0.7 * dx}L${x - 2 * dx - 0.7 * dy} ${y - 2 * dy - 0.7 * dx}Z`,
});
export const write = (text, x, y, kind, anchor = 'start') => {
  const node = svg('text', { class: kind, x, y }, text);
  node.style.textAnchor = anchor; // as a style: print.css centres the texts of the sizing sheet
  return node;
};
/** A drawing of so many millimetres. */
export const drawing = (width, height, ...parts) => {
  const node = svg('svg', { class: 'sheet-drawing', viewBox: `0 0 ${width} ${height}` }, ...parts);
  node.style.width = `${width}mm`;
  node.style.height = `${height}mm`;
  return node;
};

let ruler = null;
/** How wide a text comes out, in the unit of `size`. */
export function widthOf(text, weight, size) {
  ruler ??= el('canvas').getContext('2d');
  ruler.font = `${weight} 100px Inter, system-ui, sans-serif`;
  return (ruler.measureText(text).width * size) / 100;
}

/**
 * The largest letters, `size` at the most, with which a text takes so many lines of a column at the most. A word goes to the
 * next line as a whole, or from a line (-) between two of its letters on.
 * @param {(text: string) => number} measure how wide a text is in letters of 1
 */
export function lettersFor(text, { size, column, lines }, measure) {
  const parts = text.split(/(?<=\p{L}-)(?=\p{L})|(?<= )/u);
  const fits = (letters) => {
    let [count, now] = [1, ''];
    for (const part of parts) {
      const isFull = now !== '' && measure((now + part).trimEnd()) * letters > column;
      if (isFull) count += 1;
      now = isFull ? part : now + part;
      if (measure(now.trimEnd()) * letters > column) return false;
    }
    return count <= lines;
  };
  let letters = size;
  while (!fits(letters)) letters -= 0.05;
  return letters;
}

/** An outline as a path; `place` says where a point of the band comes on the paper. */
export const pathOf = ({ count, points }, place) => (
  `M${Array.from({ length: count }, (_, k) => place(points[2 * k], points[2 * k + 1]).map((value) => value.toFixed(3)).join(' ')).join('L')}Z`);

/** The metal of a cut band, hatched, between these sides of the paper. */
export function hatched(id, face, left, right, bottom, high) {
  const hatch = Array.from({ length: Math.ceil((right - left + high) / 1.7) }, (_, k) => `M${left - high + 1.7 * (k + 0.5)} ${bottom}l${high} ${-high}`).join('');
  return [
    svg('clipPath', { id }, svg('path', { d: face })),
    svg('path', { class: 'hatch', d: hatch, 'clip-path': `url(#${id})` }), svg('path', { class: 'face', d: face }),
  ];
}

/** Puts `make(part)` in the place of the texts `parts` within `text`. */
export function withNodes(text, parts, make) {
  const nodes = [];
  let rest = text;
  for (const part of parts) {
    const at = rest.indexOf(part);
    if (at < 0) continue;
    nodes.push(rest.slice(0, at), make(part));
    rest = rest.slice(at + part.length);
  }
  return [...nodes, rest];
}

/** "21 %", "€ 39,88" and "≈ €840" stay on one line. */
export const whole = (text) => text.replace(/(?<=\d) (?=%|g\/cm)|(?<=[€≈]) /g, '\u00a0');
