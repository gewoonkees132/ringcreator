// The share link (design document, sections 8 and 18): the whole design in the part of the
// address after the #, which is never sent to a server. `#z.` is followed by
// base64url(deflate-raw(the text of the design)).
//
// A link is input from a stranger. Its length is limited before it is unpacked and again
// while it is, and what comes out goes through the one cleaner of the core.

import { isCorrected, readDesign, writeDesign } from '../core/design.js';

const START = '#z.';

/** Everything a stream of bytes gives, or an error once it is more than `most`. */
async function readAll(stream, most) {
  const reader = stream.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > most) {
      reader.cancel().catch(() => {});
      throw new RangeError('More than a design can be');
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.byteLength;
  }
  return all;
}

const through = (bytes, change, most) => readAll(new Blob([bytes]).stream().pipeThrough(change), most);

function toBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(text) {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new RangeError('Not base64url');
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

/** The link of a design: what goes behind the address of the site. */
export async function writeLink(design) {
  const packed = await through(new TextEncoder().encode(writeDesign(design)), new CompressionStream('deflate-raw'), Infinity);
  return START + toBase64Url(packed);
}

/** Whether the part of an address from the # on is a share link. Anything else is left alone. */
export const isLink = (hash) => hash.startsWith(START);

/**
 * Reads a share link. Never throws: whatever is wrong with it, the link is damaged.
 * @param {string} hash the part of the address from the # on
 * @returns {Promise<{status: 'damaged'} | {status: 'newer'} | {status: 'ok', design: object, corrected: boolean}>}
 *   `corrected` says that values were changed, which the visitor is told
 */
export async function readLink(hash, library) {
  const { characters, bytes } = library.rules.link;
  try {
    const packed = hash.slice(START.length);
    if (!isLink(hash) || packed.length > characters) return { status: 'damaged' };
    const unpacked = await through(fromBase64Url(packed), new DecompressionStream('deflate-raw'), bytes);
    const result = readDesign(new TextDecoder('utf-8', { fatal: true }).decode(unpacked), library);
    return result.status === 'ok' ? { status: 'ok', design: result.design, corrected: isCorrected(result) } : { status: result.status };
  } catch {
    return { status: 'damaged' };
  }
}
