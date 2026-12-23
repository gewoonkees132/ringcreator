// Rings with a bevel, a step or grooves, for the tests of the outline (test/lines.test.js) and of
// the solid (test/lines-solid.test.js).

import { pictureRing } from '../../core/details.js';
import { standardProfile, tuningRange } from '../../core/library.js';

export const NONE = { type: 'none' };
export const bevel = (width = 0.8) => ({ type: 'bevel', width });
export const step = (width = 0.8) => ({ type: 'step', width });
export const groove = (width = 0.5, place = 0.5) => ({ type: 'groove', width, place });
export const grooves = (width = 0.5) => ({ type: 'grooves', width });

/** A ring as the stage hands it to the worker: with what section 28 lets it have of these wishes. */
export const ringWith = (library, type, width, thickness, { edges = NONE, middle = NONE, surface = { type: 'polished' }, tuning = {}, diameter = 17.5 } = {}) => pictureRing({
  profile: { ...standardProfile(library, type), ...tuning }, width, thickness, metal: 'gold-yellow-14k', edges, middle, surface,
}, diameter, library);

/** What a ring has, in words, for a message. */
export const named = ({ profile, width, thickness, diameter, edges, middle }) => `${JSON.stringify(profile)} ${width} × ${thickness} at ${diameter}, ${JSON.stringify([edges, middle])}`;

export const shapesOf = (library) => library.profiles.map(({ id }) => id);

/** The fine-tuning of a shape at both ends of every slider it has, in every combination. */
export function* tunings(library, type) {
  const ends = (part) => {
    const { min, max } = tuningRange(library, type, part);
    return min === max ? [min] : [min, max];
  };
  for (const dome of ends('dome')) for (const inside of ends('inside')) for (const edge of ends('edge')) yield { dome, inside, edge };
}

/** Every pair of an edge and a middle that has a line in it: each at its smallest and its largest, a groove at the ends of its place too. */
export const PAIRS = [NONE, bevel(0.5), bevel(1.1), step(0.5), step(1.1)].flatMap((edges) => [
  NONE, groove(0.3, 0.25), groove(0.3, 0.75), groove(1.2, 0.25), groove(1.2, 0.5), grooves(0.3), grooves(1.2),
].map((middle) => ({ edges, middle }))).slice(1);

/** The eight pairs of kinds, each at its start values. */
export const KINDS = [NONE, bevel(), step()].flatMap((edges) => [NONE, groove(), grooves()].map((middle) => ({ edges, middle }))).slice(1);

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
  };
};
