// Rings that could be made before still give the same files, to the byte (D24), and the same light mesh on
// the screen. The designs are stored ones and drawn ones, written by the app as it was. Both that app and the
// one of today open them, so an upgrade of the document is on trial as well.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { STARTING, STARTING_M1 } from '../helpers/designs.js';
import { copyOf } from '../helpers/library.js';
import { randomSource } from '../helpers/random.js';
import { ROOT, checkoutOf, commitOf, coreOf, wordsOf } from './checkout.mjs';
import { drawer } from './draw.mjs';
import { inParallel } from './pool.mjs';

export const about = 'rings that could be made before still give the same files, to the byte';
export const usage = '[--before <commit>] [--count 224] [--seed 1]';
export const options = { before: { type: 'string' }, count: { type: 'string', default: '224' }, seed: { type: 'string', default: '1' } };

const hashOf = (hash, list) => hash.update(new Uint8Array(list.buffer, list.byteOffset, list.byteLength));

/** Everything the core makes of the text of a design, as a hash or a number for each. */
export function madeOf(core, text) {
  const { library } = core;
  const opened = core.readDesign(text, library);
  if (opened.status !== 'ok') return { 'the design': opened.status };
  const { design } = opened;
  const kinds = core.fileKinds(design, library);
  const made = { 'the design': core.isCorrected(opened) ? 'corrected' : 'ok', 'the kinds of file': kinds.join() };
  design.rings.forEach(({ size }, index) => {
    const ring = `ring ${'AB'[index]}`;
    made[`${ring}: weight`] = core.ringVolume(core.ringOf(design, index), library);
    for (const kind of kinds) {
      made[`${ring}: name ${kind}`] = core.fileNames(design, kind)[index];
      made[`${ring}: file ${kind}`] = hashOf(createHash('sha256'), core.ringStl(core.fileRing(design, index, kind, library), library)).digest('hex');
    }
    const picture = core.buildPicture(core.pictureRing(core.ringDesign(design, index), size.diameter, library), 'drag', library);
    const hash = createHash('sha256');
    for (const key of Object.keys(picture).sort()) if (ArrayBuffer.isView(picture[key])) hashOf(hash.update(key), picture[key]);
    made[`${ring}: light mesh`] = hash.digest('hex');
  });
  return made;
}

/** Where two answers differ: the names of what is not the same. */
export const differing = (was, is) => [...new Set([...Object.keys(was), ...Object.keys(is)])].filter((key) => was[key] !== is[key]);

export async function prepare({ before }) {
  const [was, is] = await Promise.all([before, ROOT].map(coreOf));
  return ({ text }) => {
    const made = madeOf(was, text);
    return { changed: differing(made, madeOf(is, text)), files: Object.keys(made).filter((key) => key.includes(': file ')).length };
  };
}

/** Designs that people can have: the stored examples of every version, the starting designs, and drawn ones with every choice beside every other. */
function* designsOf(core, count, seed) {
  const read = (path) => readFileSync(new URL(`../fixtures/${path}`, import.meta.url), 'utf8');
  for (const file of readdirSync(new URL('../fixtures/v1/', import.meta.url))) if (file.endsWith('.json')) yield { name: `v1/${file}`, text: JSON.parse(read(`v1/${file}`)).document };
  for (const [name, { document }] of Object.entries(JSON.parse(read('left-start.json')).examples)) yield { name: `left-start.json, ${name}`, text: document };
  for (const file of ['design-v1.json', 'design-v2.json', 'design-v3.json']) yield { name: file, text: JSON.stringify(JSON.parse(read(file))) };
  // These say nothing that is new in a version, so that the app as it was can read them under its own number.
  const { version } = core.firstDesign(core.library);
  for (const [name, design] of [...Object.entries(STARTING), ...Object.entries(STARTING_M1)]) yield { name: `the starting design ${name}`, text: JSON.stringify({ ...design, version }) };
  const { library: { details, profiles } } = core;
  const pairs = details.edges.flatMap(({ id: edges }) => details.middle.flatMap(({ id: middle }) => details.surface.map(({ id: surface }) => ({ edges, middle, surface }))));
  const draw = drawer(core);
  for (let n = 0; n < count; n += 1) {
    const random = randomSource(1e6 * seed + n);
    // A step that shares no factor with their number goes past all of them, and past every shape beside them.
    yield { name: `design ${n} of seed ${seed}`, text: draw(random, { ...pairs[(n * 37) % pairs.length], shape: profiles[n % profiles.length].id }) };
  }
}

export async function run({ before, count, seed }, say) {
  const commit = commitOf(before);
  const root = checkoutOf(commit);
  const was = await coreOf(root);

  // First with a fault in it: a step that is a ten-thousandth of a millimetre less deep has to be noticed. On this band, with 0.6 mm of side and the softest edges,
  // it goes as deep as the rounding of the inside corner lets it, in every version of the app: 0.32 mm.
  const steps = [['setThickness', { thickness: 1.5 }], ['tuneProfile', { dome: 0.38, edge: 1 }], ['setEdges', { edges: was.standardDetail(was.library, 'edges', 'step') }]];
  const text = was.writeDesign(steps.reduce((design, [name, args]) => was.applyOperation(design, name, args, was.library).design, was.firstDesign(was.library)));
  const library = copyOf(was.library);
  library.rules.lines.clear += 1e-4;
  const seen = differing(madeOf(was, text), madeOf({ ...was, library }, text));
  if (!seen.includes('ring A: file as-designed')) throw new Error('This check no longer notices a step that is 0.0001 mm less deep.');

  const designs = [...designsOf(was, Number(count), Number(seed))];
  const answers = await inParallel(import.meta.url, { before: root }, designs);
  const changed = designs.map((design, k) => ({ ...design, ...answers[k] })).filter((one) => one.changed.length);
  say(`${designs.length} designs, ${answers.reduce((sum, { files }) => sum + files, 0)} files, against ${wordsOf(commit)}.`);
  if (!changed.length) say('All the same, to the byte.');
  else say(`${changed.length} designs give something else:`);
  for (const { name, text: written, changed: what } of changed.slice(0, 10)) say(`  ${name}: ${what.join(', ')}\n    ${written}`);
  if (changed.length > 10) say(`  … and ${changed.length - 10} more`);
  return !changed.length;
}
