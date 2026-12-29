// Starting designs written out as the app stores them, so that a test does not hang on what stands
// on Start today: the eight of section 31 of the design document, and the six of M1 (section 3.1). Of those
// six, Flat, Bold and Ridge left Start; their rings live on in saved designs and links, and in the hashes.

const NONE = { type: 'none' };
const POLISHED = { type: 'polished' };

/** The shapes at their standard fine-tuning (section 14). */
const COURT = { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 };
const D_SHAPE = { type: 'd-shape', dome: 0.55, inside: 0, edge: 0.45 };
const FLAT = { type: 'flat', dome: 0, inside: 0, edge: 0.2 };
const HALF_ROUND = { type: 'half-round', dome: 0.9, inside: 0, edge: 0.6 };
const KNIFE_EDGE = { type: 'knife-edge', dome: 0.62, inside: 0.14, edge: 0.7 };

/**
 * A pair as a card on Start gives it: both rings at their average size, and the thickness following unless ring B is
 * wider (D81). `widths` are those of ring A and of ring B.
 */
const pair = (profile, [width, other], thickness, metal, { edges = NONE, surface = POLISHED } = {}) => ({
  schema: 'ringcreator.design',
  version: 4,
  base: { profile, width, thickness, thicknessFollows: other === width, metal, edges, middle: NONE, surface },
  rings: [{ size: { diameter: 17.5, method: 'average' } }, { size: { diameter: 20, method: 'average' }, ...(other === width ? {} : { own: { width: other } }) }],
});

/** The table of section 31, in its order. */
export const STARTING = {
  classic: pair(COURT, [4, 4], 1.7, 'gold-yellow-14k'),
  slim: pair(COURT, [2.5, 2.5], 1.5, 'gold-rose-14k'),
  soft: pair(D_SHAPE, [3, 5], 1.7, 'gold-yellow-14k'),
  edge: pair(FLAT, [5, 5], 1.8, 'platinum-950', { edges: { type: 'bevel', width: 0.8, depth: 0.6 }, surface: { type: 'matte', where: 'between' } }),
  sand: pair(FLAT, [4, 4], 1.6, 'gold-yellow-14k', { surface: { type: 'sandblasted', where: 'between' } }),
  heirloom: pair(D_SHAPE, [4, 4], 1.8, 'gold-yellow-14k', { edges: { type: 'beads', size: 0.5 } }),
  hammered: pair(COURT, [4, 6], 2, 'gold-white-14k', { surface: { type: 'hammered', size: 1.25, where: 'between' } }),
  sparkle: pair(HALF_ROUND, [3, 3], 2, 'gold-yellow-14k', { surface: { type: 'sparkle', where: 'between' } }),
};

/** The six of M1, all of them polished and without a line. */
export const STARTING_M1 = {
  classic: STARTING.classic,
  slim: STARTING.slim,
  flat: pair(FLAT, [5, 5], 1.6, 'platinum-950'),
  soft: STARTING.soft,
  bold: pair(HALF_ROUND, [6, 6], 2.3, 'gold-yellow-14k'),
  ridge: pair(KNIFE_EDGE, [4, 4], 2, 'gold-white-14k'),
};

/** Such a design chosen with one ring: ring A by itself, and nothing that stops its thickness from following. */
export const alone = ({ schema, version, base, rings: [ring] }) => ({ schema, version, base: { ...base, thicknessFollows: true }, rings: [ring] });
