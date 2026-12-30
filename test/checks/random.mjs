// Rings drawn at random as solids: what no list of rings finds. "With sparkle about 1 random ring in 300 had
// a triangle turned over, from five causes, and no list had one" (docs/build-plan-m2.md). Every ring is
// judged twice: its files by their bytes alone, and its meshes by the judges of the tests.

import { groove, raised, ringWith, rowsOf, step } from '../helpers/lines.js';
import { checkPattern } from '../helpers/pattern.js';
import { randomSource } from '../helpers/random.js';
import { surveyOf, waysOut } from '../helpers/solid.js';
import { checkSections, checkSolid as checkWax, sharesOf } from '../helpers/wax.js';
import { ROOT, coreOf } from './checkout.mjs';
import { drawer } from './draw.mjs';
import { judge } from './judge.mjs';
import { inParallel } from './pool.mjs';
import { depthFaults, raisedFaults } from './section.mjs';

export const about = 'random rings: every file one closed piece, of the right size and volume, with nothing turned over';
export const usage = '[--count 200] [--seed 1] [--ring <number>] [--shape <id>] [--edges <id>] [--middle <id>] [--surface <id>]';
export const options = {
  count: { type: 'string', default: '200' }, seed: { type: 'string', default: '1' }, ring: { type: 'string' },
  shape: { type: 'string' }, edges: { type: 'string' }, middle: { type: 'string' }, surface: { type: 'string' },
};

// Where the points of a pattern come together the tests hold their own rings to 0.000003 mm. Of 985 random rings two had a point up to 0.0001 mm deeper.
const UNSEEN = 0.001; // mm: a hundredth of what a goldsmith polishes away
const NONE = { type: 'none' };
const POLISHED = { type: 'polished' };

/** What is wrong with the file of a ring, by its bytes alone. */
function judged(core, bytes, ring) {
  const whole = { edges: NONE, middle: NONE, surface: POLISHED, ...ring }; // the plain file names no details
  return judge(bytes, whole, core.library).faults;
}

/** How many triangles of a mesh look into the metal. */
function turnedIn(core, mesh, ring) {
  return surveyOf(mesh.positions, mesh.indices, waysOut(mesh, core.linedOutline(ring, 'rest', core.library)), mesh.along, mesh.starts).turned;
}

/** Holds the rings of a design against everything a ring has to be. @returns {string[]} what is wrong, and where */
export function faultsOf(core, text) {
  const { library } = core;
  const { design } = core.readDesign(text, library);
  const wrong = [];
  design.rings.forEach(({ size }, index) => {
    /** The judges of the tests throw at the first thing that is wrong. Anything else that goes wrong is a fault as well. */
    const holds = (what, work) => {
      try {
        work();
      } catch (error) {
        wrong.push(`ring ${'AB'[index]}, ${what}: ${error.message.split('\n')[0]}`);
      }
    };
    for (const kind of core.fileKinds(design, library)) {
      holds(`the file ${kind}`, () => {
        const ring = core.fileRing(design, index, kind, library);
        const faults = judged(core, core.ringStl(ring, library), ring);
        if (faults.length) throw new Error(faults.join('; '));
      });
    }
    const asked = core.ringDesign(design, index);
    const ring = core.pictureRing(asked, size.diameter, library);
    holds('what fits', () => {
      const faults = [...raisedFaults(ring, asked, library), ...depthFaults(ring, asked, library)];
      if (faults.length) throw new Error(faults.join('; '));
    });
    holds('the mesh', () => {
      if (core.findDetail(library, 'surface', ring.surface.type).shaped) return void checkPattern(ring, 'rest', library, UNSEEN);
      const turned = turnedIn(core, core.buildBand(ring, 'rest', library), ring);
      if (turned) throw new Error(`${turned} triangles are turned over`);
    });
    const cast = { ...ring, surface: POLISHED };
    holds('the wax beside the ring', () => {
      checkWax(cast, 'rest', library);
      checkSections(cast, 'rest', rowsOf(cast).length ? sharesOf(cast, library) : [0.25], library);
    });
  });
  return wrong;
}

/** Puts faults in a good ring, one at a time: each has to be found, or this check proves nothing. */
function provesItself(core) {
  const { library } = core;
  const ring = ringWith(library, 'flat', 5, 1.8, { edges: step(), middle: groove() });
  const bytes = core.ringStl(ring, library);
  const count = (bytes.length - 84) / 50;
  const altered = (change) => { const other = bytes.slice(); change(new DataView(other.buffer)); return other; };
  const cornerAt = (view, at) => [0, 4, 8].map((more) => view.getFloat32(at + more, true));
  const high = ringWith(library, 'court', 4, 1.8, { edges: raised(), middle: groove() });
  const highBytes = core.ringStl(high, library);
  // On the flat band of 1.8 mm there is room for all of these.
  const asked = { edges: { depth: 0.45 }, middle: { depth: 0.4 } };
  const raisedBy = (depth) => raisedFaults({ ...ring, edges: { type: 'step', level: 'raised', width: 0.8, depth, under: 1.8 - depth } }, asked, library);
  const cutBy = (edge, line) => depthFaults({ ...ring, edges: { type: 'bevel', width: 0.8, depth: edge }, middle: { ...ring.middle, depth: line, under: 1.8 - line } }, asked, library);
  // Of 1.2 mm a lowered step takes 0.4 at the most, and one of 0.45 leaves less than 0.8 mm.
  const thinBy = (depth) => depthFaults({ ...ring, thickness: 1.2, middle: NONE, edges: { type: 'step', level: 'lowered', width: 0.8, depth } }, asked, library);
  const deeper = (place, by) => { const other = structuredClone(ring); other[place].depth += by; return other; };
  const missing = bytes.slice(0, -50);
  new DataView(missing.buffer).setUint32(80, count - 1, true);
  // One point of the outside 0.001 mm further out, in every triangle that has it.
  const higher = altered((view) => {
    let high = 0;
    for (let k = 0, most = 0; k < 3 * count; k += 1) {
      const at = 84 + 50 * Math.floor(k / 3) + 12 + 12 * (k % 3);
      const [x, y] = cornerAt(view, at);
      if (Math.hypot(x, y) > most + 1e-9) [most, high] = [Math.hypot(x, y), at];
    }
    const point = cornerAt(view, high);
    const far = 1 + 0.001 / Math.hypot(point[0], point[1]);
    for (let k = 0; k < 3 * count; k += 1) {
      const at = 84 + 50 * Math.floor(k / 3) + 12 + 12 * (k % 3);
      if (cornerAt(view, at).every((value, i) => value === point[i])) for (const i of [0, 1]) view.setFloat32(at + 4 * i, point[i] * far, true);
    }
  });
  // One point of the outside past the next one: closed as before, with triangles that lie over each other.
  const mesh = core.buildBand(ring, 'rest', library);
  const at = 3 * (40 * mesh.along + Math.floor(mesh.along * 0.3));
  mesh.positions[at + 2] = 2 * mesh.positions[at + 5] - mesh.positions[at + 2];

  const found = {
    'a good ring that is good': !judged(core, bytes, ring).length,
    'a triangle that is missing': judged(core, missing, ring).some((fault) => fault.includes('closed')),
    'a point 0.001 mm above the band': judged(core, higher, ring).some((fault) => fault.includes('above')),
    'a groove 0.05 mm less deep than it should be': judged(core, bytes, deeper('middle', 0.05)).some((fault) => fault.includes('volume')),
    'a step 0.02 mm less deep than it should be': judged(core, bytes, deeper('edges', 0.02)).some((fault) => fault.includes('outline')),
    'a ring that is 0.01 mm too wide': judged(core, bytes, { ...ring, width: 4.99 }).some((fault) => fault.includes('width')),
    'a triangle that is turned over': turnedIn(core, mesh, ring) > 0,
    'a good raised edge that is good': !judged(core, highBytes, high).length,
    'raised edges 0.02 mm less high than they should be': judged(core, highBytes, { ...high, edges: { ...high.edges, depth: high.edges.depth + 0.02 } }).some((fault) => fault.includes('outline')),
    'a raised edge that is as deep as section 28 says': !raisedBy(0.45).length,
    'a raised edge that is 0.02 mm less deep': raisedBy(0.43).length > 0,
    'a bevel and a groove that are as deep as was asked for': !cutBy(0.45, 0.4).length,
    'a bevel that is as deep as another starts': cutBy(0.6, 0.4).length > 0,
    'a groove that is as deep as it is wide where less was asked for': cutBy(0.45, 0.5).length > 0,
    'a lowered edge that leaves 0.8 mm of a thin band': !thinBy(0.4).length,
    'a lowered edge that leaves less': thinBy(0.45).length > 0,
  };
  const missed = Object.keys(found).filter((what) => !found[what]);
  if (missed.length) throw new Error(`This check no longer sees ${missed.join(', ')}.`);
}

export async function prepare({ seed, fixed }) {
  const core = await coreOf(ROOT);
  const draw = drawer(core);
  // A ring hangs on its number and the seed alone, so that one that is wrong can be made again.
  return (number) => {
    const text = draw(randomSource(1e6 * seed + number), fixed);
    return { number, text, wrong: faultsOf(core, text) };
  };
}

export async function run({ count, seed, ring, ...fixed }, say) {
  provesItself(await coreOf(ROOT));
  const numbers = ring === undefined ? Array.from({ length: Number(count) }, (_, number) => number) : [Number(ring)];
  const answers = await inParallel(import.meta.url, { seed: Number(seed), fixed }, numbers);
  const bad = answers.filter(({ wrong }) => wrong.length);
  const asked = Object.entries(fixed);
  const only = asked.length ? `, all with ${asked.map(([, id]) => id).join(' and ')}` : '';
  say(`${answers.length} designs of seed ${seed}${only}: ${answers.reduce((sum, { text }) => sum + JSON.parse(text).rings.length, 0)} rings, with every file they have.`);
  if (!bad.length) say('All are sound.');
  else say(`${bad.length} designs have a fault. Make one again with --seed ${seed}${asked.map(([key, id]) => ` --${key} ${id}`).join('')} --ring <number>:`);
  for (const { number, wrong, text } of bad.slice(0, 10)) say(`  ${number}: ${wrong.join('\n      ')}\n    ${text}`);
  if (bad.length > 10) say(`  … and ${bad.length - 10} more`);
  return !bad.length;
}
