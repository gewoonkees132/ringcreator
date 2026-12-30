// The share link (design document, sections 8 and 18): `#z.` followed by
// base64url(deflate-raw(document text)), 4,096 characters in and 65,536 bytes out at the most.
// A link is input from a stranger, so most of this file is about links that are not right.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { VERSION } from '../core/fields.js';
import { firstDesign, normaliseDesign, writeDesign } from '../core/design.js';
import { isLink, readLink, writeLink } from '../store/link.js';

const library = loadLibrary();
const classic = firstDesign(library);
/** The pair of section 14 with two short names, and what is given put into its base and into ring B's own values. */
const named = (base, own) => normaliseDesign({
  schema: 'ringcreator.design',
  version: 4,
  base: {
    profile: { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 }, width: 4, thickness: 1.7, thicknessFollows: false, metal: 'gold-yellow-14k',
    edges: { type: 'none' }, middle: { type: 'none' }, surface: { type: 'polished' }, ...base,
  },
  rings: [
    { size: { diameter: 17.5, method: 'screen' }, name: 'Sam' },
    { size: { diameter: 20, method: 'average' }, name: 'Robin', own },
  ],
}, library).design;
const plain = named({}, {});
const detailed = named({ edges: { type: 'bevel', width: 0.8, depth: 0.6 }, middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 }, surface: { type: 'matte', where: 'between' } }, {});
const example = named({ edges: { type: 'bevel', width: 0.8, depth: 0.6 }, middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 }, surface: { type: 'matte', where: 'between' } }, {
  profile: { type: 'd-shape', dome: 0.45, inside: 0, edge: 0.35 }, width: 5.5, thickness: 2.1, metal: 'platinum-950',
  edges: { type: 'beads', size: 0.6 }, middle: { type: 'grooves', width: 0.8, depth: 0.5 }, surface: { type: 'brushed', direction: 'slanted', where: 'all' },
});

/** A link with any text in it, packed by Node's own zlib and not by the code under test. */
const linkOf = (text) => `#z.${deflateRawSync(Buffer.from(text)).toString('base64url')}`;
const changed = (change) => {
  const copy = JSON.parse(writeDesign(classic));
  change(copy);
  return linkOf(JSON.stringify(copy));
};
const status = async (hash) => (await readLink(hash, library)).status;

test('a link is #z. and the text of the design, deflated, in base64url', async () => {
  for (const design of [classic, plain, detailed, example]) {
    const link = await writeLink(design);
    assert.match(link, /^#z\.[A-Za-z0-9_-]+$/);
    assert.equal(inflateRawSync(Buffer.from(link.slice(3), 'base64url')).toString(), writeDesign(design));
  }
  // Section 32, with two short names: 306 characters for a plain pair, 358 with a detail in
  // all three places, 463 where everything differs. Another choice of values gives a few more or less.
  for (const [design, length] of [[plain, 306], [detailed, 358], [example, 463]]) {
    const { length: found } = await writeLink(design);
    assert.ok(Math.abs(found - length) < 25, `${found} characters, not about ${length}`);
  }
});

test('round trip: the same design comes back, byte for byte', async () => {
  const names = normaliseDesign({ ...JSON.parse(writeDesign(example)), rings: [
    { size: { diameter: 18.14, method: 'known' }, name: 'Zoë 💍 & <b>' },
    { size: { diameter: 24, method: 'print' }, name: '李小龍', own: { metal: 'platinum-950', surface: { type: 'hammered', size: 1.6, where: 'all' } } },
  ] }, library).design;
  for (const design of [classic, plain, detailed, example, names, firstDesign(library, 1)]) {
    const result = await readLink(await writeLink(design), library);
    assert.equal(result.status, 'ok');
    assert.equal(result.corrected, false);
    assert.equal(writeDesign(result.design), writeDesign(design));
  }
});

test('what follows the # is a link only when it starts with z.', () => {
  for (const hash of ['', '#', '#z', '#about', '#Z.abc', '#x.z.abc']) assert.equal(isLink(hash), false, hash);
  assert.equal(isLink('#z.abc'), true);
  assert.equal(isLink('#z.'), true);
});

test('a damaged link is damaged, whatever is wrong with it', async () => {
  const good = await writeLink(classic);
  const middle = Math.floor(good.length / 2);
  const cases = {
    'nothing in it': '#z.',
    'cut short': good.slice(0, -20),
    'one character lost': good.slice(0, middle) + good.slice(middle + 1),
    'not base64url: a space': `${good.slice(0, middle)} ${good.slice(middle)}`,
    'not base64url: plus and slash': `${good}+/`,
    'a full stop behind it': `${good}.`,
    'more behind the packed text': `#z.${Buffer.concat([Buffer.from(good.slice(3), 'base64url'), Buffer.from([1, 2, 3])]).toString('base64url')}`,
    'not packed': `#z.${Buffer.from(writeDesign(classic)).toString('base64url')}`,
    'not JSON': linkOf('a pair of rings'),
    'not UTF-8': `#z.${deflateRawSync(Buffer.from([0x22, 0xff, 0xfe, 0x22])).toString('base64url')}`,
    'not a design': linkOf('{"schema":"vasecreator.design","version":1}'),
    'an empty text': linkOf(''),
    'no rings': changed((design) => { design.rings = []; }),
    'version 0': changed((design) => { design.version = 0; }),
  };
  for (const [what, hash] of Object.entries(cases)) assert.equal(await status(hash), 'damaged', what);
});

test('a link of a newer version says so', async () => {
  assert.equal(await status(changed((design) => { design.version = VERSION + 1; })), 'newer');
  assert.equal(await status(linkOf('{"schema":"ringcreator.design","version":7,"all":"different"}')), 'newer');
});

test('values that cannot be made are corrected, and the link says so; tidying is not told', async () => {
  const wide = await readLink(changed((design) => { design.base.width = 40; }), library);
  assert.deepEqual([wide.status, wide.corrected, wide.design.base.width], ['ok', true, 10]);
  // An unknown key is dropped, and an own value equal to the base: the same design.
  const tidied = await readLink(changed((design) => { design.colour = 'red'; design.rings[1].own = { width: 4 }; }), library);
  assert.deepEqual([tidied.status, tidied.corrected], ['ok', false]);
  assert.equal(writeDesign(tidied.design), writeDesign(classic));
});

test('at most 4,096 characters in', async () => {
  const { next: noise } = randomSource(7);
  /** A right design with an unknown key of `length` characters that do not pack. */
  const padded = (length) => changed((design) => {
    design.x = Array.from({ length }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-'[Math.floor(noise() * 64)]).join('');
  });
  let below = null;
  let above = null;
  for (let length = 3500; length < 4200; length += 1) {
    const link = padded(length);
    if (link.length - 3 <= 4096) below = link;
    else if (!above) above = link;
  }
  assert.ok(below.length - 3 > 4080, 'close to the limit from below');
  assert.ok(above.length - 3 < 4112, 'close to the limit from above');
  assert.equal(await status(below), 'ok');
  assert.equal(await status(above), 'damaged');
});

test('at most 65,536 bytes out: a small link cannot unpack to a large text', async () => {
  const sized = (bytes) => {
    const text = JSON.stringify({ x: '', ...JSON.parse(writeDesign(classic)) });
    return linkOf(text.replace('"x":""', `"x":"${'a'.repeat(bytes - text.length)}"`));
  };
  assert.equal(await status(sized(65_536)), 'ok');
  assert.equal(await status(sized(65_537)), 'damaged');
  const bomb = `#z.${deflateRawSync(Buffer.alloc(3_000_000, 0x20)).toString('base64url')}`;
  assert.ok(bomb.length < 4096);
  assert.equal(await status(bomb), 'damaged');
});

test('random links never break the reader', async () => {
  const { next: noise } = randomSource(11);
  const good = (await writeLink(example)).slice(3);
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  for (let round = 0; round < 300; round += 1) {
    const characters = [...good];
    for (let hits = 0; hits < 1 + (round % 4); hits += 1) characters[Math.floor(noise() * characters.length)] = letters[Math.floor(noise() * 64)];
    const result = await readLink(`#z.${characters.join('')}`, library);
    assert.ok(['ok', 'damaged', 'newer'].includes(result.status));
    // Whatever opens is in normal form and can be built.
    if (result.status === 'ok') assert.equal(writeDesign(normaliseDesign(JSON.parse(writeDesign(result.design)), library).design), writeDesign(result.design));
  }
});
