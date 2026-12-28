// What a visitor waits for when a page of the Ring guide opens (docs/design/ring-guide.md, section 8): the page, its
// style, its scripts, the fonts that its words need, and the first picture. The scene comes later and has a limit of its own.

import { brotliCompressSync, constants } from 'node:zlib';

const packed = (bytes) => brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length;
const every = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);
/** The words of a piece of HTML. Which sign a name such as `&amp;` stands for makes no difference to the fonts. */
const words = (html) => html.replace(/<[^>]*>/g, '');

/** The fonts that a browser fetches: of each style the files whose `unicode-range` has a character of these words. One of the device itself weighs nothing. */
function fontsOf(css, { upright, italic }) {
  return every(css, /@font-face\s*\{([^}]*url\([^}]*)\}/g).filter((rule) => {
    const ranges = [...rule.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/gi)].map(([, from, to = from]) => [parseInt(from, 16), parseInt(to, 16)]);
    return [...(/font-style:\s*italic/.test(rule) ? italic : upright)].some((sign) => ranges.some(([from, to]) => sign.codePointAt(0) >= from && sign.codePointAt(0) <= to));
  }).map((rule) => rule.match(/url\(['"]?([^'")]+)/)[1]);
}

/**
 * The bytes that are sent for a page before anything moves. Text is counted as Cloudflare packs it; a font and a picture are packed already.
 * @param {string} path the page, as in `en/guide/metals/index.html`
 * @param {string} html
 * @param {{ readBytes: (path: string) => Buffer|null }} files
 */
export function weightOf(path, html, files) {
  const read = (address, from = path) => {
    const at = new URL(address, new URL(from, 'https://site/')).pathname.slice(1);
    const bytes = files.readBytes(at);
    if (!bytes) throw new Error(`${path} asks for ${at}, and that is not there`);
    return { at, bytes };
  };
  const styles = every(html, /<link rel="stylesheet" href="([^"]+)"/g).map((address) => read(address));
  const scripts = every(html, /<script\b[^>]*\bsrc="([^"]+)"/g).map((address) => read(address));
  const fonts = styles.flatMap(({ at, bytes }) => fontsOf(bytes.toString(), { upright: words(html), italic: every(html, /<em>(.*?)<\/em>/gs).join('') }).map((address) => read(address, at)));
  // Of a picture for each kind of screen a visitor gets one.
  const first = html.match(/<picture>.*?<\/picture>|<img\b[^>]*>/s)?.[0] ?? '';
  const pictures = every(first, /\b(?:src|srcset)="([^"]+)"/g).map((address) => read(address).bytes.length);
  return packed(html) + [...styles, ...scripts].reduce((sum, { bytes }) => sum + packed(bytes), 0) + fonts.reduce((sum, { bytes }) => sum + bytes.length, 0) + Math.max(0, ...pictures);
}
