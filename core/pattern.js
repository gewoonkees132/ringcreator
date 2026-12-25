// Hammered and sparkle as heights (design document, section 33, the table). A pattern is worked out
// on a sheet that is laid round the ring: `x` runs along the band from its top, `y` across it from its
// middle. core/relief.js lays it on the metal. The figures are in library/details.json.

import { findDetail } from './library.js';
import { PI, TAU, chance, dcos, dsin } from './math.js';

const BESIDE = [0, -1, 1]; // the nearest first: it often rules out the other two
/** The face where no dent is, and the floor under the facets. */
const NO_FACE = -1;
/** How many numbers a facet takes. So its faces have numbers of their own: its place in the list for the plane, and the next six for its flanks. */
const SIDES = 10;

/** The chance of one dent or facet, by its row and its place, in whole numbers. */
const chanceOf = (row, place) => chance(Math.imul(row, 0x9E3779B1) ^ Math.imul(place, 0x85EBCA6B));

/**
 * Dents or facets on a staggered grid: row 0 on the middle of the band, every other row half a place
 * further, and each moved by up to a share of the way to its neighbours, both ways.
 * @param {number} fields how many numbers one takes; the first two are how far its middle was moved, the last two where it lies
 * @param {(own: Float64Array, next: () => number) => void} fill writes the others
 */
function layOut({ round, apart, rows, move, reach }, fields, fill) {
  const number = Math.max(1, Math.round(round / apart)); // whole, so the pattern closes on every size
  const pitch = round / number;
  const last = Math.ceil(reach / rows) + 1; // the rows go from −last to last
  const all = new Float64Array(fields * number * (2 * last + 1));
  for (let row = -last; row <= last; row += 1) {
    for (let k = 0; k < number; k += 1) {
      const at = fields * ((row + last) * number + k);
      const own = all.subarray(at, at + fields);
      // Counted from the top both ways, so that a ring of another size has the same pattern there.
      const next = chanceOf(row, 2 * k < number ? k : k - number);
      own[0] = (2 * next() - 1) * move * pitch;
      own[1] = (2 * next() - 1) * move * rows;
      fill(own, next);
      own[fields - 2] = (k + (row % 2 === 0 ? 0 : 0.5)) * pitch + own[0];
      own[fields - 1] = row * rows + own[1];
    }
  }

  // Those near a place: where each begins in `all`, and how far the place lies from its middle.
  const near = { all, count: 0, at: new Int32Array(3), u: new Float64Array(3), v: new Float64Array(3) };
  /** Of the three rows and the three places in each that lie nearest, the row r: those whose middle can lie closer than `room`. */
  const seek = (x, y, r, room) => {
    const row = Math.round(y / rows) + BESIDE[r];
    near.count = 0;
    if (row < -last || row > last || Math.abs(y - row * rows) - move * rows > room) return near;
    const off = row & 1 ? 0.5 : 0;
    const nearest = Math.round(x / pitch - off);
    for (let p = 0; p < 3; p += 1) {
      const place = nearest + BESIDE[p];
      if (Math.abs(x - (place + off) * pitch) - move * pitch > room) continue;
      let k = place;
      while (k < 0) k += number;
      while (k >= number) k -= number;
      const at = fields * ((row + last) * number + k);
      near.at[near.count] = at;
      near.u[near.count] = x - (place + off) * pitch - all[at];
      near.v[near.count] = y - row * rows - all[at + 1];
      near.count += 1;
    }
    return near;
  };
  /** The same for one of them, `at` in `all`, wherever the place lies: into the first of `near`. */
  const find = (at, x, y) => {
    let away = x - all[at + fields - 2]; // the nearest way round
    while (away > round / 2) away -= round;
    while (away < -round / 2) away += round;
    near.u[0] = away;
    near.v[0] = y - all[at + fields - 1];
    return near;
  };
  return { number, seek, find };
}

/** Dents of `depth` that rise with the square of the distance. Of all dents the lowest counts, so they meet in soft ridges and nothing jumps. */
function hammer({ across, move, depth, fall, k }, mark, round, reach) {
  const { number, seek, find } = layOut({ round, apart: mark, rows: across * mark, move, reach }, 5, (own, next) => {
    own[2] = (k.min + next() * (k.max - k.min)) * (fall / (mark * mark));
  });
  const widest = mark / Math.sqrt(k.min * fall) + 1e-9; // how far from its middle a dent can come up to the band
  const found = { height: 0, along: 0, across: 0, facet: null, face: NO_FACE, bend: 0, over: 0 };
  return {
    number,
    at(x, y) {
      let least = 1; // there a dent has come up to the band
      found.along = 0;
      found.across = 0;
      found.face = NO_FACE;
      for (let r = 0; r < 3; r += 1) {
        const { all, count, at, u, v } = seek(x, y, r, widest * Math.sqrt(least));
        for (let n = 0; n < count; n += 1) {
          const steep = all[at[n] + 2];
          const rise = steep * (u[n] * u[n] + v[n] * v[n]);
          if (rise >= least) continue;
          least = rise;
          found.along = 2 * depth * steep * u[n];
          found.across = 2 * depth * steep * v[n];
          found.face = at[n];
        }
      }
      found.height = depth * (least - 1);
      return found;
    },
    on(face, x, y) {
      const { all, u, v } = find(Math.max(face, 0), x, y);
      const steep = face === NO_FACE ? 0 : all[face + 2];
      found.height = face === NO_FACE ? 0 : depth * (steep * (u[0] * u[0] + v[0] * v[0]) - 1);
      found.along = 2 * depth * steep * u[0];
      found.across = 2 * depth * steep * v[0];
      found.bend = depth * steep;
      found.face = face;
      return found;
    },
  };
}

/** Facets: planes that slope a little, cut off by six steep flanks. Of all facets the highest counts. */
function cutFacets({ apart, rows, move, height, tip, slope, flank, depth }, round, reach) {
  // The two slopes, and the directions of three flanks; the other three lie across from them.
  const { number, seek, find } = layOut({ round, apart, rows, move, reach }, SIDES, (own, next) => {
    own[2] = (2 * next() - 1) * slope;
    own[3] = (2 * next() - 1) * slope;
    const turn = next() * TAU;
    own[4] = dcos(turn);
    own[5] = dsin(turn);
    own[6] = dcos(turn + PI / 3);
    own[7] = dsin(turn + PI / 3);
  });
  const corner = flank * dcos(PI / 6); // how fast the edge between two flanks falls: the slowest a facet can
  // How high a facet can come: it slopes as far as it can both ways, straight towards such an edge. The
  // pattern is lowered by that on every ring, so that no facet changes its depth with the size.
  const steepest = Math.sqrt(2) * slope;
  const lower = height + ((tip - height) * steepest) / (steepest + corner);
  const facet = { u: 0, v: 0 };
  const found = { height: 0, along: 0, across: 0, facet: null, face: NO_FACE, bend: 0, over: 0 };
  return {
    number,
    at(x, y) {
      let highest = lower - depth; // no point lies deeper than that
      found.along = 0;
      found.across = 0;
      found.facet = null;
      found.face = NO_FACE;
      for (let r = 0; r < 3; r += 1) {
        const { all, count, at, u, v } = seek(x, y, r, (tip - highest) / corner + 1e-9);
        for (let n = 0; n < count; n += 1) {
          const [du, dv, k] = [u[n], v[n], at[n]];
          const room = (tip - highest) / corner;
          if (du * du + dv * dv >= room * room) continue; // too far away to be the highest here
          // The flank that has come down furthest here: `away` along its direction, (e, f). The third direction is the second less the first.
          let [e, f] = [all[k + 4], all[k + 5]];
          let away = e * du + f * dv;
          let flat = 1; // which side of the facet the place lies on: its plane 0, its flanks 1 to 6
          const second = all[k + 6] * du + all[k + 7] * dv;
          const third = second - away;
          if (Math.abs(second) > Math.max(Math.abs(away), Math.abs(third))) [away, e, f, flat] = [second, all[k + 6], all[k + 7], 3];
          else if (Math.abs(third) > Math.abs(away)) [away, e, f, flat] = [third, all[k + 6] - e, all[k + 7] - f, 5];
          const cut = tip - flank * Math.abs(away);
          const plane = height + all[k + 2] * du + all[k + 3] * dv;
          const top = Math.min(plane, cut);
          if (top <= highest) continue;
          highest = top;
          found.facet = facet;
          facet.u = du;
          facet.v = dv;
          const down = away > 0 ? -flank : flank;
          found.along = plane <= cut ? all[k + 2] : down * e;
          found.across = plane <= cut ? all[k + 3] : down * f;
          found.face = plane <= cut ? k : k + flat + (away > 0 ? 0 : 1);
        }
      }
      found.height = highest - lower;
      return found;
    },
    on(face, x, y) {
      found.face = face;
      found.facet = null;
      found.height = -depth;
      found.along = 0;
      found.across = 0;
      found.over = 0;
      if (face === NO_FACE) return found;
      const flat = face % SIDES;
      const k = face - flat;
      const { all, u, v } = find(k, x, y);
      const du = u[0];
      const dv = v[0];
      found.facet = facet;
      facet.u = du;
      facet.v = dv;
      const e = all[k + 4];
      const f = all[k + 5];
      const g = all[k + 6];
      const h = all[k + 7];
      const down = flat % 2 ? -flank : flank;
      found.along = flat === 0 ? all[k + 2] : down * (flat < 3 ? e : flat < 5 ? g : g - e);
      found.across = flat === 0 ? all[k + 3] : down * (flat < 3 ? f : flat < 5 ? h : h - f);
      const own = (flat ? tip : height) + found.along * du + found.across * dv;
      const away = e * du + f * dv;
      const second = g * du + h * dv;
      const cut = tip - flank * Math.max(Math.abs(away), Math.abs(second), Math.abs(second - away));
      found.height = own - lower;
      found.over = own - Math.min(height + all[k + 2] * du + all[k + 3] * dv, cut);
      return found;
    },
  };
}

/**
 * The heights of a surface with a shape.
 * @param {{type: 'hammered'|'sparkle', size?: number}} surface as the ring has it
 * @param {number} round how far it is round the outside of the ring, where it is thickest
 * @param {number} reach how far from the middle of the band the pattern goes
 * @typedef {{height: number, along: number, across: number, facet: {u: number, v: number} | null, face: number}} Place
 * @returns {{number: number, at: (x: number, y: number) => Place, on: (face: number, x: number, y: number) => Place & {bend: number, over: number}}}
 *   `number` is how many go round the ring. `at` gives the height at a place, zero or negative, and how
 *   fast it rises both ways; `facet` is how far the place lies from the middle of its facet, whose plane
 *   and flanks are flat, and `face` the number of the dent, or of that plane or flank, that it lies on. That is one
 *   object, filled anew every time. `on` gives the same for one face, carried on past its borders, with its `bend`, how much more
 *   than a plane it rises, per square millimetre, and how far it lies `over` its own facet there, which ends at its other faces
 */
export function patternOf(surface, round, reach, library) {
  const figures = findDetail(library, 'surface', surface.type);
  return surface.type === 'hammered' ? hammer(figures, surface.size, round, reach) : cutFacets(figures, round, reach);
}
