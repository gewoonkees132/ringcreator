// The files as a printer gets them: Cura's own engine slices each, and lays its walls where the file has them,
// all the way round and in every layer. That the file has them where the design document puts them is held by
// judge.mjs, on the same files.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STARTING } from '../helpers/designs.js';
import { groove, ringWith, step } from '../helpers/lines.js';
import { randomSource } from '../helpers/random.js';
import { ROOT, coreOf } from './checkout.mjs';
import { LAYER, LINE, MELD, findCura, slice } from './cura.mjs';
import { drawer } from './draw.mjs';
import { judge, readSolid, sectionsOf } from './judge.mjs';
import { inParallel } from './pool.mjs';
import { hasRelief, radiiOf } from './section.mjs';

export const about = 'the files as Cura slices them: no hole, and every wall in its place in every layer';
export const usage = '[--count 24] [--seed 1] [--shape <id>] [--edges <id>] [--middle <id>] [--surface <id>]';
export const options = {
  count: { type: 'string', default: '24' }, seed: { type: 'string', default: '1' },
  shape: { type: 'string' }, edges: { type: 'string' }, middle: { type: 'string' }, surface: { type: 'string' },
};

const NEAR = MELD; // mm that a wall may lie beside its place: what the engine does to points that lie close together. The file itself is held to 0.01
const ROUNDED = 0.25; // the share of a wall that may lie further off beside beads and facets, where the engine rounds sharp corners: measured, at most 0.16
const GAP = 1; // degrees: a wall goes round without a hole larger than this
const TURN = 3600; // places round the ring where the walls are looked for
const BINS = 720; // the pieces of a cross-section by the way they lie from the axis, so that only those nearby are looked at
const NONE = { type: 'none' };

/** The piece of a cross-section that lies nearest to a place, for many places. @param {number[]} pieces as sectionsOf gives them */
export function nearestIn(pieces) {
  const bins = Array.from({ length: BINS }, () => []);
  const binOf = (x, y) => Math.floor(((Math.atan2(y, x) / (2 * Math.PI) + 1) % 1) * BINS) % BINS;
  for (let k = 0; k < pieces.length; k += 4) {
    const [from, to] = [binOf(pieces[k], pieces[k + 1]), binOf(pieces[k + 2], pieces[k + 3])];
    const way = ((to - from + 1.5 * BINS) % BINS) - BINS / 2; // the short way round
    for (let i = 0; i <= Math.abs(way); i += 1) bins[(from + Math.sign(way) * i + BINS) % BINS].push(k);
  }
  return (x, y) => {
    let least = Infinity;
    for (let i = -3; i <= 3; i += 1) {
      for (const k of bins[(binOf(x, y) + i + BINS) % BINS]) {
        const [ax, ay, dx, dy] = [pieces[k], pieces[k + 1], pieces[k + 2] - pieces[k], pieces[k + 3] - pieces[k + 1]];
        const long = dx * dx + dy * dy;
        const t = long && Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long));
        least = Math.min(least, Math.hypot(ax + t * dx - x, ay + t * dy - y));
      }
    }
    return least;
  };
}

/** The widest hole in what goes round, in degrees. @param {number[][][]} pieces of straight line, each from one point to the next */
function holeIn(pieces) {
  const seen = new Uint8Array(TURN);
  const placeOf = ([x, y]) => (Math.atan2(y, x) / (2 * Math.PI)) * TURN;
  for (const [a, b] of pieces) {
    const [from, to] = [placeOf(a), placeOf(b)];
    const way = ((to - from + 1.5 * TURN) % TURN) - TURN / 2; // the short way round
    for (let i = Math.floor(Math.min(from, from + way)); i <= Math.max(from, from + way); i += 1) seen[(i + 2 * TURN) % TURN] = 1;
  }
  let [widest, run] = [0, 0];
  for (let i = 0; i < 2 * TURN; i += 1) {
    run = seen[i % TURN] ? 0 : run + 1;
    widest = Math.max(widest, run);
  }
  return (Math.min(widest, TURN) * 360) / TURN;
}

/** What is wrong with a file and with what the engine makes of it. */
function faultsOf(bytes, sliced, ring, library) {
  const whole = { edges: NONE, middle: NONE, surface: { type: 'polished' }, ...ring };
  const faults = [...judge(bytes, whole, library).faults, ...sliced.remarks.map((remark) => `Cura says: ${remark}`)];
  const { half, at } = radiiOf(whole, library);
  const { layers } = sliced;
  const expected = Math.round((2 * half) / LAYER);
  if (Math.abs(layers.length - expected) > 1) faults.push(`${layers.length} layers, not ${expected}`);
  // The engine cuts a layer halfway up. A hair higher, because no point of the file may lie there.
  const heights = layers.map((_, n) => LAYER * (n + 0.5) + 0.0000371);
  const sections = sectionsOf(readSolid(bytes), heights);
  const mayRound = hasRelief(whole) ? ROUNDED : 0;
  layers.forEach((walls, n) => {
    const x = heights[n] - half;
    if (x > half - 0.02) return; // the last layer can stand half above the ring
    if (at(x).walls.some((wall) => Math.abs(x - wall) < MELD)) return; // cut along the wall of a line: the engine can move that to the other side
    const name = `layer ${n}`;
    const distance = nearestIn(sections[n]);
    let [long, off, most] = [0, 0, 0];
    for (const wall of walls) {
      for (let k = 1; k < wall.length; k += 1) {
        const [[ax, ay], [bx, by]] = [wall[k - 1], wall[k]];
        const beside = Math.abs(distance((ax + bx) / 2, (ay + by) / 2) - LINE / 2);
        const piece = Math.hypot(bx - ax, by - ay);
        long += piece;
        if (beside > NEAR) off += piece;
        most = Math.max(most, beside);
      }
    }
    if (off > mayRound * long) faults.push(`${name}: ${((100 * off) / long).toFixed(1)} % of its walls lie more than ${NEAR} mm beside their place, ${most.toFixed(3)} mm at the most`);
    if (at(x).metal < 2 * LINE) return; // no room for a wall on both sides, all the way round
    const pieces = walls.flatMap((wall) => wall.slice(1).map((point, k) => [wall[k], point]));
    // The inside of a ring is round, so what lies half a line from it is its wall. All else belongs to the outside.
    const inside = at(x).inside[0] + LINE / 2;
    const isInside = ([x, y]) => Math.abs(Math.hypot(x, y) - inside) < NEAR;
    if (holeIn(pieces.filter((piece) => piece.every(isInside))) > GAP) faults.push(`${name}: the wall of the inside does not go all the way round`);
    if (holeIn(pieces.filter((piece) => !piece.some(isInside))) > GAP) faults.push(`${name}: the wall of the outside does not go all the way round`);
  });
  return faults;
}

export async function prepare({ cura, folder }) {
  const core = await coreOf(ROOT);
  const { library } = core;
  return ({ text, index, kind }, at) => {
    const { design } = core.readDesign(text, library);
    const ring = core.fileRing(design, index, kind, library);
    const stl = join(folder, `${at}.stl`);
    const bytes = core.ringStl(ring, library);
    writeFileSync(stl, bytes);
    const sliced = slice(cura, stl);
    const faults = faultsOf(bytes, sliced, ring, library);
    rmSync(stl);
    rmSync(`${stl}.gcode`, { force: true });
    return { faults, isMelded: sliced.isMelded };
  };
}

/** A file with a hole in it, and one that is not the file that was sliced: the engine and this check have to say so. */
function provesItself(core, cura, folder) {
  const { library } = core;
  const ringOf = (depth) => { const ring = ringWith(library, 'court', 4, 1.8, { edges: step(), middle: groove() }); ring.middle.depth += depth; return ring; };
  const stl = join(folder, 'proof.stl');
  const sliced = (bytes) => { writeFileSync(stl, bytes); return slice(cura, stl); };
  const [good, deeper] = [0, 0.05].map((depth) => core.ringStl(ringOf(depth), library));
  const walls = sliced(good);
  const faults = faultsOf(good, walls, ringOf(0), library);
  if (faults.length) throw new Error(`A good ring does not pass this check: ${faults[0]}`);
  const hole = good.slice(0, -50 * 40);
  new DataView(hole.buffer).setUint32(80, (hole.length - 84) / 50, true);
  if (!sliced(hole).remarks.length) throw new Error('Cura has no remark any more about a file with a hole in it.');
  if (!faultsOf(deeper, walls, ringOf(0.05), library).some((fault) => fault.includes('of its walls lie'))) throw new Error('This check no longer sees walls that lie 0.05 mm beside the file.');
}

export async function run({ count, seed, ...fixed }, say) {
  const cura = findCura();
  const core = await coreOf(ROOT);
  const { library } = core;
  mkdirSync(join(tmpdir(), 'ringcreator-checks'), { recursive: true });
  const folder = mkdtempSync(join(tmpdir(), 'ringcreator-checks', 'slice-'));
  try {
    provesItself(core, cura, folder);
    // The starting designs, and drawn ones that go past every choice of every place.
    const draw = drawer(core);
    const { edges, middle, surface } = library.details;
    const shaped = surface.filter((choice) => choice.shaped || choice.id === 'polished');
    const isFixed = Object.values(fixed).length > 0;
    const texts = [
      ...(isFixed ? [] : Object.values(STARTING).map((design) => JSON.stringify(design))),
      ...Array.from({ length: Number(count) }, (_, n) => draw(randomSource(1e6 * seed + n), { edges: edges[n % edges.length].id, middle: middle[Math.floor(n / edges.length) % middle.length].id, surface: shaped[n % shaped.length].id, ...fixed })),
    ];
    const jobs = texts.flatMap((text) => {
      const { design } = core.readDesign(text, library);
      return design.rings.flatMap((_, index) => core.fileKinds(design, library).map((kind) => ({ text, index, kind })));
    });
    const answers = await inParallel(import.meta.url, { cura, folder }, jobs);
    const bad = jobs.map((job, k) => ({ ...job, ...answers[k] })).filter(({ faults }) => faults.length);
    const melded = answers.filter(({ isMelded }) => isMelded).length;
    say(`${jobs.length} files of ${texts.length} designs, sliced by ${cura.program}.`);
    if (!bad.length) say(`Every outline lies within 0.01 mm of its place, and in every layer of ${LAYER} mm Cura's walls go round just inside it.`);
    else say(`${bad.length} files have a fault:`);
    for (const { text, index, kind, faults } of bad.slice(0, 10)) say(`  ring ${'AB'[index]}, ${kind}: ${faults.slice(0, 3).join('; ')}${faults.length > 3 ? `; and ${faults.length - 3} more` : ''}\n    ${text}`);
    if (bad.length > 10) say(`  … and ${bad.length - 10} more`);
    if (melded) say(`Cura says "overlapping faces" of ${melded}: it makes one point of points within ${MELD} mm, and their facets are finer. The files are sound, and so are its walls.`);
    return !bad.length;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
