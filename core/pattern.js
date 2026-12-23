// Hammered and sparkle as heights (design document, section 33, the table). A pattern is worked out
// on a sheet that is laid round the ring: `x` runs along the band from its top, `y` across it from its
// middle. core/relief.js lays it on the metal. The figures are in library/details.json.

import { findDetail } from './library.js';
import { PI, TAU, chance, dcos, dsin } from './math.js';

const BESIDE = [0, -1, 1]; // the nearest first: it often rules out the other two

/** The chance of one dent or facet, by its row and its place, in whole numbers. */
const chanceOf = (row, place) => chance(Math.imul(row, 0x9E3779B1) ^ Math.imul(place, 0x85EBCA6B));

/**
 * Dents or facets on a staggered grid: row 0 on the middle of the band, every other row half a place
 * further, and each moved by up to a share of the way to its neighbours, both ways.
 * @param {number} fields how many numbers one takes; the first two are how far its middle was moved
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
    }
  }

  // The nine that lie nearest to a place: where each begins in `all`, and how far the place lies from its middle.
  const near = { all, count: 0, at: new Int32Array(9), u: new Float64Array(9), v: new Float64Array(9) };
  const seek = (x, y) => {
    let count = 0;
    const middle = Math.round(y / rows);
    for (let r = 0; r < 3; r += 1) {
      const row = middle + BESIDE[r];
      if (row < -last || row > last) continue;
      const off = row % 2 === 0 ? 0 : 0.5;
      const nearest = Math.round(x / pitch - off);
      for (let p = 0; p < 3; p += 1) {
        const place = nearest + BESIDE[p];
        const k = place % number;
        const at = fields * ((row + last) * number + (k < 0 ? k + number : k));
        near.at[count] = at;
        near.u[count] = x - (place + off) * pitch - all[at];
        near.v[count] = y - row * rows - all[at + 1];
        count += 1;
      }
    }
    near.count = count;
    return near;
  };
  return { number, seek };
}

/** Dents of `depth` that rise with the square of the distance. Of all dents the lowest counts, so they meet in soft ridges and nothing jumps. */
function hammer({ across, move, depth, fall, k }, mark, round, reach) {
  const { number, seek } = layOut({ round, apart: mark, rows: across * mark, move, reach }, 3, (own, next) => {
    own[2] = (k.min + next() * (k.max - k.min)) * (fall / (mark * mark));
  });
  const found = { height: 0, along: 0, across: 0, facet: null };
  return {
    number,
    at(x, y) {
      const { all, count, at, u, v } = seek(x, y);
      let least = 1; // there a dent has come up to the band
      found.along = 0;
      found.across = 0;
      for (let n = 0; n < count; n += 1) {
        const steep = all[at[n] + 2];
        const rise = steep * (u[n] * u[n] + v[n] * v[n]);
        if (rise >= least) continue;
        least = rise;
        found.along = 2 * depth * steep * u[n];
        found.across = 2 * depth * steep * v[n];
      }
      found.height = depth * (least - 1);
      return found;
    },
  };
}

/** Facets: planes that slope a little, cut off by six steep flanks. Of all facets the highest counts. */
function cutFacets({ apart, rows, move, height, tip, slope, flank, depth }, round, reach) {
  // The two slopes, and the directions of three flanks; the other three lie across from them.
  const { number, seek } = layOut({ round, apart, rows, move, reach }, 8, (own, next) => {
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
  const found = { height: 0, along: 0, across: 0, facet: null };
  return {
    number,
    at(x, y) {
      const { all, count, at, u, v } = seek(x, y);
      let highest = lower - depth; // no point lies deeper than that
      found.along = 0;
      found.across = 0;
      found.facet = null;
      for (let n = 0; n < count; n += 1) {
        const [du, dv, k] = [u[n], v[n], at[n]];
        const room = (tip - highest) / corner;
        if (du * du + dv * dv >= room * room) continue; // too far away to be the highest here
        // The flank that has come down furthest here: `away` along its direction, (e, f). The third direction is the second less the first.
        let [e, f] = [all[k + 4], all[k + 5]];
        let away = e * du + f * dv;
        const second = all[k + 6] * du + all[k + 7] * dv;
        const third = second - away;
        if (Math.abs(second) > Math.max(Math.abs(away), Math.abs(third))) [away, e, f] = [second, all[k + 6], all[k + 7]];
        else if (Math.abs(third) > Math.abs(away)) [away, e, f] = [third, all[k + 6] - e, all[k + 7] - f];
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
      }
      found.height = highest - lower;
      return found;
    },
  };
}

/**
 * The heights of a surface with a shape.
 * @param {{type: 'hammered'|'sparkle', size?: number}} surface as the ring has it
 * @param {number} round how far it is round the outside of the ring, where it is thickest
 * @param {number} reach how far from the middle of the band the pattern goes
 * @returns {{number: number, at: (x: number, y: number) => {height: number, along: number, across: number, facet: {u: number, v: number} | null}}}
 *   `number` is how many go round the ring. `at` gives the height at a place, zero or negative, and how
 *   fast it rises both ways; `facet` is how far the place lies from the middle of its facet, whose plane
 *   and flanks are flat. That is one object, filled anew every time
 */
export function patternOf(surface, round, reach, library) {
  const figures = findDetail(library, 'surface', surface.type);
  return surface.type === 'hammered' ? hammer(figures, surface.size, round, reach) : cutFacets(figures, round, reach);
}
