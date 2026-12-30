// Rings with a bevel, a step, lowered or raised, grooves or beads, for the tests of the outline (test/lines.test.js), of
// the beads (test/beads.test.js) and of the solid (test/lines-solid.test.js, test/beads-solid.test.js).

import { pictureRing } from '../../core/details.js';
import { standardProfile, tuningRange } from '../../core/library.js';

export const NONE = { type: 'none' };
// Each as deep as it starts, unless a test says otherwise.
export const bevel = (width = 0.8, depth = 0.6) => ({ type: 'bevel', width, depth });
export const step = (width = 0.8, level = 'lowered', depth = 0.35) => ({ type: 'step', level, width, depth });
export const raised = (width, depth) => step(width, 'raised', depth);
export const groove = (width = 0.5, place = 0.5, depth = 0.5) => ({ type: 'groove', width, depth, place });
export const grooves = (width = 0.5, depth = 0.5) => ({ type: 'grooves', width, depth });
export const beads = (size = 0.5) => ({ type: 'beads', size });

/** A ring as the stage hands it to the worker: with what section 28 lets it have of these wishes. */
export const ringWith = (library, type, width, thickness, { edges = NONE, middle = NONE, surface = { type: 'polished' }, tuning = {}, diameter = 17.5 } = {}) => pictureRing({
  profile: { ...standardProfile(library, type), ...tuning }, width, thickness, metal: 'gold-yellow-14k', edges, middle, surface,
}, diameter, library);

const names = new WeakMap();
/** What a ring has, in words, for a message. Some tests ask it for every point, so it is made once. */
export function named(ring) {
  if (!names.has(ring)) {
    const { profile, width, thickness, diameter, edges, middle, surface } = ring;
    names.set(ring, `${JSON.stringify(profile)} ${width} × ${thickness} at ${diameter}, ${JSON.stringify([edges, middle, surface])}`);
  }
  return names.get(ring);
}

/** The rows of beads of a ring: how far from the middle of the band each lies, "0.17 mm + s/2 from the side, or in the middle", and how wide its beads are. */
export const rowsOf = ({ width, edges, middle }) => [
  ...(edges.type === 'beads' ? [1, -1].map((side) => ({ x: side * (width / 2 - 0.17 - edges.size / 2), size: edges.size })) : []),
  ...(middle.type === 'beads' ? [{ x: 0, size: middle.size }] : []),
];

export const shapesOf = (library) => library.profiles.map(({ id }) => id);

/** The fine-tuning of a shape at both ends of every slider it has, in every combination. */
export function* tunings(library, type) {
  const ends = (part) => {
    const { min, max } = tuningRange(library, type, part);
    return min === max ? [min] : [min, max];
  };
  for (const dome of ends('dome')) for (const inside of ends('inside')) for (const edge of ends('edge')) yield { dome, inside, edge };
}

/**
 * Every pair of an edge and a middle that has a line in it: each at its smallest and its largest, a groove at the ends of its place too. Between raised edges a line is cut
 * as between lowered ones, so there are only those that come closest to a wall, and the widest.
 */
export const PAIRS = [
  ...[NONE, bevel(0.5), bevel(1.1), step(0.5), step(1.1)].flatMap((edges) => [
    NONE, groove(0.3, 0.25), groove(0.3, 0.75), groove(1.2, 0.25), groove(1.2, 0.5), grooves(0.3), grooves(1.2),
  ].map((middle) => ({ edges, middle }))).slice(1),
  ...[raised(0.5), raised(1.1)].flatMap((edges) => [NONE, groove(0.3, 0.25), groove(1.2, 0.25), grooves(1.2)].map((middle) => ({ edges, middle }))),
  // And at both ends of their depths. How deep a bevel or a lowered step is changes nothing for the middle; how deep raised edges are does.
  ...[bevel(0.5, 1), bevel(1.1, 1), bevel(1.1, 0.3), step(0.5, 'lowered', 0.6), step(1.1, 'lowered', 0.6), step(0.8, 'lowered', 0.3)].map((edges) => ({ edges, middle: NONE })),
  ...[groove(1.2, 0.25, 0.3), groove(0.5, 0.5, 0.3), grooves(1.2, 0.3)].map((middle) => ({ edges: NONE, middle })),
  ...[raised(0.5, 0.6), raised(1.1, 0.6), raised(0.8, 0.3)].flatMap((edges) => [NONE, groove(1.2, 0.25, 0.3), grooves(0.5)].map((middle) => ({ edges, middle }))),
];

/** The eleven pairs of kinds, each at its start values. */
export const KINDS = [NONE, bevel(), step(), raised()].flatMap((edges) => [NONE, groove(), grooves()].map((middle) => ({ edges, middle }))).slice(1);

/** Each kind as deep as it can be asked for, and a groove as shallow. */
export const DEEP = [
  { edges: bevel(0.8, 1), middle: groove(0.8, 0.5, 0.3) }, { edges: step(0.8, 'lowered', 0.6), middle: grooves(0.5, 0.3) }, { edges: raised(0.8, 0.6), middle: NONE }, { edges: raised(0.8, 0.6), middle: groove(0.8, 0.5, 0.3) },
];

/** The eight pairs of kinds with beads in them, each at its start values. */
export const BEAD_KINDS = [
  ...[NONE, groove(), grooves(), beads()].map((middle) => ({ edges: beads(), middle })),
  ...[NONE, bevel(), step(), raised()].map((edges) => ({ edges, middle: beads() })),
];

/** The smallest band of a shape on which both of a pair are built: the narrowest, and of those the thinnest. Null where there is none. */
export function smallestBand(library, type, { edges, middle }) {
  const { width, thickness } = library.rules;
  const tenths = (from, to) => Array.from({ length: Math.round((to - from) * 10) + 1 }, (_, k) => Math.round(from * 10 + k) / 10);
  for (const w of tenths(2.5, width.max)) {
    for (const t of tenths(thickness.min, thickness.max)) {
      const ring = ringWith(library, type, w, t, { edges, middle });
      if (ring.edges.type === edges.type && ring.middle.type === middle.type) return ring;
    }
  }
  return null;
}

/** The places where the outline is most likely to go wrong. Each has a name that says why. */
export const troubleSpots = (library) => {
  const ring = (...band) => ringWith(library, ...band);
  const soft = { edge: 1 };
  return {
    'a groove at 0.25 of the free outside': ring('flat', 5, 1.8, { middle: groove(0.8, 0.25) }),
    'a groove at 0.75 of the free outside': ring('court', 5, 1.8, { middle: groove(0.8, 0.75) }),
    'a groove with 0.3 mm to a bevel': ring('flat', 3.8, 1.8, { edges: bevel(), middle: groove(0.5, 0.25) }),
    'two grooves with 0.3 mm to a step': ring('d-shape', 4.1, 1.8, { edges: step(), middle: grooves() }),
    'two grooves of 1.2 mm on the narrowest band that holds them': ring('flat', 4.1, 1.8, { middle: grooves(1.2) }),
    'two grooves of 1.2 mm on a round band': ring('d-shape', 4.1, 2.1, { middle: grooves(1.2) }),
    'a bevel on a court with 0.6 mm of side': ring('court', 4, 1.5, { edges: bevel(), tuning: { dome: 0.38 } }),
    'the widest bevels on the narrowest band': ring('flat', 2.5, 1.8, { edges: bevel(1.1) }),
    'the widest steps on the narrowest band': ring('court', 2.5, 1.8, { edges: step(1.1) }),
    'a step on a High dome': ring('half-round', 2.5, 2, { edges: step(1.1) }),
    'a narrow step on a High dome': ring('half-round', 3, 2.1, { edges: step(0.5) }),
    'a bevel on a High dome, with a hair of side above the inside corner': ring('half-round', 2.5, 2.1, { edges: bevel(0.5) }),
    'a step on a Ridge': ring('knife-edge', 6.5, 2.5, { edges: step() }),
    'the widest steps on the narrowest Ridge': ring('knife-edge', 2.5, 2.5, { edges: step(1.1) }),
    'the widest bevels on the narrowest Ridge': ring('knife-edge', 2.5, 2.5, { edges: bevel(1.1) }),
    'a groove on a steep dome': ring('half-round', 2.5, 2.4, { middle: groove(0.3, 0.25) }),
    'a wide groove on a steep dome': ring('half-round', 4, 2.4, { middle: groove(1.2, 0.3) }),
    'a groove that got shallower': ring('flat', 5, 1.2, { middle: groove(1.2) }),
    'a groove whose wall stands beside the middle of a dome': ring('d-shape', 5, 1.8, { middle: groove(0.5, 0.56) }),
    'the softest edges with a low side, bevel': ring('court', 2.5, 2, { edges: bevel(), tuning: soft }),
    'the softest edges with a low side, step': ring('half-round', 3, 2.1, { edges: step(), tuning: soft }),
    'the softest edges on a thick band, bevel': ring('flat', 3, 3, { edges: bevel(0.5), tuning: soft }),
    'the softest edges on a thick band, step': ring('flat', 3, 3, { edges: step(0.5), tuning: soft }),
    'a groove on the rounding of the softest edges': ring('flat', 2.5, 3, { middle: groove(0.3, 0.25), tuning: soft }),
    'a bevel and a groove on the softest edges': ring('flat-court', 3, 3, { edges: bevel(0.5), middle: groove(0.5, 0.25), tuning: soft }),
    'a step and a groove on the softest edges': ring('flat', 3, 3, { edges: step(0.5), middle: groove(0.5, 0.75), tuning: soft }),
    'the crispest edges': ring('flat', 5, 1.8, { edges: step(), middle: groove(), tuning: { edge: 0 } }),
    'the smallest finger': ring('court', 10, 3, { edges: bevel(1.1), middle: grooves(1.2), diameter: 14 }),
    'the largest finger': ring('court', 10, 3, { edges: step(1.1), middle: grooves(1.2), diameter: 24 }),
    'the widest raised edges on the narrowest band': ring('flat', 2.5, 1.8, { edges: raised(1.1) }),
    'raised edges narrower than the softest edges are round': ring('flat', 3, 3, { edges: raised(0.5), tuning: soft }),
    'the widest raised edges with a hair of the rounding between them': ring('flat', 2.5, 3, { edges: raised(1.1), tuning: soft }),
    'raised edges and a groove on the softest edges': ring('flat', 3, 3, { edges: raised(0.5), middle: groove(0.5, 0.75), tuning: soft }),
    'raised edges on the crispest edges': ring('flat', 5, 1.8, { edges: raised(), middle: groove(), tuning: { edge: 0 } }),
    'raised edges that got less deep on the thinnest band': ring('flat', 5, 1.1, { edges: raised() }),
    'raised edges and a groove, with 0.8 mm under it': ring('flat', 5, 1.5, { edges: raised(), middle: groove() }),
    'a groove with 0.3 mm to a raised edge': ring('flat', 3.8, 1.8, { edges: raised(), middle: groove(0.5, 0.25) }),
    'two grooves with 0.3 mm to a raised edge': ring('d-shape', 4.1, 1.8, { edges: raised(), middle: grooves() }),
    'raised edges on a High dome': ring('half-round', 3, 3, { edges: raised(0.5) }),
    'raised edges and a wide groove on a High dome': ring('half-round', 4, 2.8, { edges: raised(0.5), middle: groove(1.2, 0.3) }),
    'raised edges on the steepest Ridge': ring('knife-edge', 2.5, 3, { edges: raised(0.5), tuning: { dome: 0.7, inside: 0 } }),
    'raised edges on the ridge itself': ring('knife-edge', 2.5, 1.8, { edges: raised(1.1), tuning: { dome: 0.15 } }),
    'raised edges on the largest finger': ring('court', 10, 3, { edges: raised(1.1), middle: grooves(1.2), diameter: 24 }),
    'the deepest bevels': ring('flat', 5, 1.8, { edges: bevel(1.1, 1), middle: groove() }),
    'the steepest bevels on the narrowest band': ring('flat', 2.5, 1.5, { edges: bevel(0.5, 1) }),
    'the deepest bevels, with a hair of side above the softest inside corner': ring('flat', 3, 1.7, { edges: bevel(1.1, 1), tuning: soft }),
    'the deepest bevels on a dome': ring('court', 5, 3, { edges: bevel(0.8, 1) }),
    'shallow bevels on the softest edges': ring('flat', 3, 3, { edges: bevel(0.5, 0.3), tuning: soft }),
    'the shallowest bevels on a steep dome': ring('half-round', 2.5, 2.1, { edges: bevel(1.1, 0.3) }),
    'the deepest steps, with 0.25 mm of side': ring('court', 4, 2, { edges: step(0.8, 'lowered', 0.6) }),
    'the deepest steps on the thinnest band for them': ring('flat', 4, 1.4, { edges: step(1.1, 'lowered', 0.6), middle: groove() }),
    'the deepest steps on the softest edges': ring('flat', 3, 3, { edges: step(0.5, 'lowered', 0.6), tuning: soft }),
    'the deepest raised edges': ring('flat', 5, 2.1, { edges: raised(0.8, 0.6), middle: grooves() }),
    'raised edges that are deeper than they are wide': ring('court', 4, 2.1, { edges: raised(0.5, 0.6), middle: groove(0.5, 0.33) }),
    'the deepest raised edges with a groove that got shallower': ring('flat', 5, 1.8, { edges: raised(0.8, 0.6), middle: groove(1.2, 0.3) }),
    'the deepest raised edges on the softest edges': ring('flat', 3, 3, { edges: raised(0.5, 0.6), tuning: soft }),
    'the deepest raised edges on a High dome': ring('half-round', 3, 3, { edges: raised(0.5, 0.6) }),
    'the shallowest raised edges and grooves': ring('d-shape', 6, 2, { edges: raised(1.1, 0.3), middle: grooves(1.2, 0.3) }),
  };
};

/** The same for beads. */
export const beadSpots = (library) => {
  const ring = (...band) => ringWith(library, ...band);
  const soft = { edge: 1 };
  return {
    'the smallest beads on the narrowest band': ring('flat', 3, 1.6, { edges: beads(0.4) }),
    'the largest beads on the narrowest band': ring('flat', 3, 1.6, { edges: beads(0.6) }),
    'the largest beads on the narrowest court': ring('court', 3, 1.6, { edges: beads(0.6) }),
    'the largest beads on the narrowest D-shape': ring('d-shape', 3, 1.5, { edges: beads(0.6) }),
    'a row on the steepest D-shape': ring('d-shape', 3, 1.8, { edges: beads(0.6), tuning: { dome: 0.65 } }),
    'a row on the steepest court': ring('court', 3, 1.8, { edges: beads(0.6), tuning: { dome: 0.55, inside: 0.1 } }),
    'a row on the steepest High dome': ring('half-round', 3.5, 2.4, { edges: beads(0.4) }),
    'a row on a Ridge': ring('knife-edge', 6.5, 2.5, { edges: beads(0.6) }),
    'a row on the steepest Ridge': ring('knife-edge', 3, 3, { edges: beads(0.4), tuning: { inside: 0 } }),
    'small beads on the softest edges': ring('flat', 3, 3, { edges: beads(0.4), tuning: soft }),
    'large beads on the softest edges': ring('flat', 3, 3, { edges: beads(0.6), tuning: soft }),
    'large beads on the softest edges of a court': ring('court', 4, 1.7, { edges: beads(0.6), tuning: soft }),
    'large beads on edges a little softer than standard': ring('flat', 4, 2, { edges: beads(0.6), tuning: { edge: 0.35 } }),
    'large beads on the crispest edges': ring('flat', 5, 1.8, { edges: beads(0.6), tuning: { edge: 0 } }),
    'small beads on the crispest edges of a D-shape': ring('d-shape', 4, 1.6, { edges: beads(0.4), tuning: { edge: 0 } }),
    'large beads on the thinnest band': ring('flat', 3, 0.8, { edges: beads(0.6) }),
    'a line of small beads between rows of large ones': ring('court', 6, 1.9, { edges: beads(0.6), middle: beads(0.4) }),
    'a line of large beads between rows of small ones': ring('d-shape', 6, 1.8, { edges: beads(0.4), middle: beads(0.6) }),
    'a line and rows of one size on a dome': ring('d-shape', 5, 1.7, { edges: beads(), middle: beads() }),
    'a line of large beads on the steepest dome': ring('half-round', 4, 2.4, { middle: beads(0.6) }),
    'a line of beads with 0.8 mm under it': ring('flat', 4, 1, { middle: beads(0.4) }),
    'a line of beads 0.33 mm from the widest steps': ring('flat', 4, 1.6, { edges: step(1.1), middle: beads(0.6) }),
    'a line of beads beside bevels on the softest edges': ring('flat', 4, 3, { edges: bevel(0.8), middle: beads(0.6), tuning: soft }),
    'a line of beads 0.33 mm from the widest raised edges': ring('flat', 4, 1.6, { edges: raised(1.1), middle: beads(0.6) }),
    'a line of large beads between raised edges on a High dome': ring('half-round', 4, 2.8, { edges: raised(), middle: beads(0.6) }),
    'a line of beads between raised edges on the softest edges': ring('flat', 4, 3, { edges: raised(), middle: beads(0.6), tuning: soft }),
    'a groove 0.3 mm from the channel of a row': ring('flat', 4, 1.6, { edges: beads(), middle: groove(0.5, 0.25) }),
    'two grooves 0.3 mm from the channels': ring('court', 4, 1.7, { edges: beads(), middle: grooves(0.35) }),
    'the smallest finger': ring('court', 10, 3, { edges: beads(0.4), middle: beads(0.6), diameter: 14 }),
    'the largest finger': ring('court', 10, 3, { edges: beads(0.6), middle: beads(0.4), diameter: 24 }),
  };
};
