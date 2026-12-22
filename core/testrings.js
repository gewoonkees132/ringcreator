// Test rings to print in plastic (design document, section 31 for the sets and section 33 for
// the solids; D73 to D75, D121): plain rings round a size, each with its size on a small tab,
// and a check ring for a 10 cent coin, all lying flat in one file.
//
// The file holds many solids. A ring, its tab and each stroke of its digits are closed pieces
// of their own that overlap, and the program that prepares the print joins them. No two of them
// share a point, so a program that repairs files finds nothing to repair. Every number comes
// from sizes.json.

import { buildBand } from './band.js';
import { standardProfile } from './library.js';
import { buildOutline, resolveProfile } from './profile.js';
import { sizeInFile } from './sizes.js';
import { writeStl } from './stl.js';

/** The app's own shape with a flat outside and an inside curve (section 33). */
const SHAPE = 'flat-court';

// ── The sets (section 31) ───────────────────────────────────────────────────

/** The set to offer first: the wide one while the size of the ring is not measured. */
export const offeredSet = (method) => (method === 'average' ? 'wide' : 'fine');

const hundredths = (mm) => Math.round(mm * 100);

/**
 * The sizes of a set, the smallest first: evenly apart round the nearest size on the set's own
 * grid, a tie going up. A set that would leave the range of sizes moves until it is inside.
 * @param {'fine'|'wide'} id
 * @param {number} diameter the present size of the ring
 * @returns {number[]} inside diameters in millimetres
 */
export function setSizes(id, diameter, library) {
  const set = library.sizes.testRings.sets.find((entry) => entry.id === id);
  if (!set) throw new RangeError(`Unknown set of test rings: ${id}`);
  // In whole hundredths of a millimetre, so that 18.14 + 0.25 is 18.39 and not a hair less.
  const [min, max, step, grid] = [library.sizes.diameter.min, library.sizes.diameter.max, set.step, set.nearest].map(hundredths);
  const middle = Math.floor(hundredths(diameter) / grid + 0.5) * grid;
  const reach = (set.rings - 1) * step;
  const first = Math.max(min, Math.min(max - reach, middle - reach / 2));
  return Array.from({ length: set.rings }, (_, n) => (first + n * step) / 100);
}

/** Where in a set the size nearest to a diameter is; between two of them, the larger. */
export function nearestIn(sizes, diameter) {
  const off = sizes.map((size) => Math.abs(hundredths(size) - hundredths(diameter)));
  return off.lastIndexOf(Math.min(...off));
}

/**
 * The name of the file of a set: "test-rings-a-17.0-to-18.0.stl".
 * @param {number} index the ring of the pair the set is for: 0 for ring A, 1 for ring B
 */
export const testRingsName = (index, sizes) => `test-rings-${'ab'[index]}-${sizeInFile(sizes[0])}-to-${sizeInFile(sizes.at(-1))}.stl`;

// ── What stands on a tab ────────────────────────────────────────────────────

// A character is made of straight strokes on a grid of two columns, 0 and 1, and three lines, 0
// at the bottom, 1 in the middle and 2 at the top. A stroke runs from the middle of one place to
// the middle of another: x, y, x, y. A character without a second column is one stroke wide.
const [TOP, MIDDLE, BOTTOM] = [[0, 2, 1, 2], [0, 1, 1, 1], [0, 0, 1, 0]];
const [LEFT, UPPER_LEFT, LOWER_LEFT] = [[0, 0, 0, 2], [0, 1, 0, 2], [0, 0, 0, 1]];
const [RIGHT, UPPER_RIGHT, LOWER_RIGHT] = [[1, 0, 1, 2], [1, 1, 1, 2], [1, 0, 1, 1]];
const STROKES = {
  0: [TOP, BOTTOM, LEFT, RIGHT],
  1: [LEFT],
  2: [TOP, MIDDLE, BOTTOM, UPPER_RIGHT, LOWER_LEFT],
  3: [TOP, MIDDLE, BOTTOM, RIGHT],
  4: [MIDDLE, UPPER_LEFT, RIGHT],
  5: [TOP, MIDDLE, BOTTOM, UPPER_LEFT, LOWER_RIGHT],
  6: [TOP, MIDDLE, BOTTOM, LEFT, LOWER_RIGHT],
  7: [TOP, RIGHT],
  8: [TOP, MIDDLE, BOTTOM, LEFT, RIGHT],
  9: [TOP, MIDDLE, BOTTOM, UPPER_LEFT, RIGHT],
  '.': [[0, 0, 0, 0]],
  c: [MIDDLE, BOTTOM, LOWER_LEFT],
  t: [MIDDLE, [0.4, 0, 1, 0], [0.4, 0, 0.4, 2]],
  ' ': [],
};

const isUpright = ([x0, y0, x1, y1]) => x0 === x1 && y0 !== y1;

/**
 * A text in strokes.
 * @returns {{width: number, strokes: number[][]}} each stroke as the rectangle x0, y0, x1, y1 in
 *   millimetres, from the lower left corner of the text
 */
function writeText(text, { height, width, stroke, gap }) {
  const strokes = [];
  let left = 0;
  for (const character of text) {
    const own = STROKES[character];
    if (!own) throw new RangeError(`No strokes for "${character}"`);
    const across = (x) => left + stroke / 2 + x * (width - stroke);
    const up = (y) => stroke / 2 + (y / 2) * (height - stroke);
    const lying = own.filter((one) => !isUpright(one));
    for (const one of own) {
      const [x0, y0, x1, y1] = one;
      // An upright stroke stops in the middle of the lying one it meets, so that the two overlap
      // and share no corner. Where there is none it runs on to the edge, as a lying one does.
      const meets = (y) => isUpright(one) && lying.some((other) => other[1] === y && other[0] <= x0 && other[2] >= x0);
      strokes.push([
        across(x0) - stroke / 2,
        up(y0) - (meets(y0) ? 0 : stroke / 2),
        across(x1) + stroke / 2,
        up(y1) + (meets(y1) ? 0 : stroke / 2),
      ]);
    }
    const columns = own.some((one) => one[2] > 0) ? width : stroke;
    left += columns + gap;
  }
  return { width: left - gap, strokes };
}

// ── Solids ──────────────────────────────────────────────────────────────────

/** Point k of a block has the far end of x, y and z where bits 1, 2 and 4 of k are set. Every triangle faces outward. */
const BLOCK = [
  0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, // below and above
  0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, // front and back
  0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5, // left and right
];

/** A straight block from (x0, y0, z0) to (x1, y1, z1). */
function block(x0, y0, z0, x1, y1, z1) {
  const positions = [];
  for (let k = 0; k < 8; k++) positions.push(k & 1 ? x1 : x0, k & 2 ? y1 : y0, k & 4 ? z1 : z0);
  return { positions, indices: BLOCK };
}

/** A mesh moved over the bed. */
function moved({ positions, indices }, x, y) {
  const to = [x, y, 0];
  return { positions: positions.map((value, k) => value + to[k % 3]), indices };
}

/** Many meshes as one, piece after piece. */
function joined(parts) {
  const total = (of) => parts.reduce((sum, part) => sum + part[of].length, 0);
  const positions = new Float32Array(total('positions'));
  const indices = new Uint32Array(total('indices'));
  let point = 0;
  let index = 0;
  for (const part of parts) {
    positions.set(part.positions, 3 * point);
    for (const own of part.indices) indices[index++] = point + own;
    point += part.positions.length / 3;
  }
  return { positions, indices };
}

/** A ring with its tab and what the tab says, before it has a place on the bed. */
function unitOf({ diameter, width, inside, text }, library) {
  const { thickness, tab, digits, overlap } = library.sizes.testRings;
  const ring = { profile: { ...standardProfile(library, SHAPE), inside: inside / thickness }, width, thickness, diameter };
  // The plastic that lies on the bed starts beyond the inside curve and its rounded edge. Where
  // that is less than the tab wants to reach in, the tab would stick out into the hole.
  const { rounding: [inner] } = buildOutline(ring, 'rest', library);
  const reach = Math.max(overlap, Math.min(tab.reach, thickness - inside - inner));
  const label = writeText(text, digits);
  const across = diameter + 2 * thickness;
  const tabWidth = label.width + tab.wider;
  return { ring, label, reach, radius: across / 2, tabWidth, wide: Math.max(across, tabWidth), high: tab.depth - reach + across };
}

/** The solids of a unit whose ring has its middle at x and whose tab ends at y. */
function solidsOf({ ring, label, reach, radius, tabWidth }, x, y, library) {
  const { around, tab, digits } = library.sizes.testRings;
  const outside = tab.depth - reach; // how much of the tab lies outside the ring
  const left = x - label.width / 2;
  const line = y + (outside - digits.height) / 2; // the digits stand in the middle of that
  return [
    moved(buildBand(ring, 'rest', library, around), x, y + outside + radius),
    block(x - tabWidth / 2, y, 0, x + tabWidth / 2, y + tab.depth, tab.thickness),
    ...label.strokes.map(([x0, y0, x1, y1]) => block(
      left + x0, line + y0, tab.thickness - digits.below, left + x1, line + y1, tab.thickness + digits.above,
    )),
  ];
}

/**
 * A set as one mesh: its rings, the smallest first, and the check ring. They lie on z = 0 in rows
 * from the back to the front, each with its tab to the front, and the set starts at x = 0, y = 0.
 * @param {import('./profile.js').Ring} ring the real ring, of which the width and the inside curve count
 * @param {number[]} sizes the inside diameters, as `setSizes` gives them
 * @returns {{positions: Float32Array, indices: Uint32Array}}
 */
export function buildTestRings(ring, sizes, library) {
  const { check, perRow, apart } = library.sizes.testRings;
  const { inside } = resolveProfile(ring, library);
  const units = [
    ...sizes.map((diameter) => ({ diameter, width: ring.width, inside, text: sizeInFile(diameter) })),
    { diameter: check.diameter, width: check.width, inside: 0, text: check.mark },
  ].map((unit) => unitOf(unit, library));

  const rows = Array.from({ length: Math.ceil(units.length / perRow) }, (_, n) => units.slice(n * perRow, (n + 1) * perRow));
  const highest = (row) => Math.max(...row.map(({ high }) => high));
  const solids = [];
  let y = rows.reduce((sum, row) => sum + highest(row) + apart, -apart);
  for (const row of rows) {
    y -= highest(row);
    let x = 0;
    for (const unit of row) {
      solids.push(...solidsOf(unit, x + unit.wide / 2, y, library));
      x += unit.wide + apart;
    }
    y -= apart;
  }
  return joined(solids);
}

/**
 * The 3D file of a set, by the same writer as that of a ring.
 * @returns {Uint8Array}
 */
export function testRingsStl(ring, sizes, library) {
  return writeStl(buildTestRings(ring, sizes, library));
}
