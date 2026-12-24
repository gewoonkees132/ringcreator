// The borders of hammering and sparkle and the feet of beads, in a mesh at rest and in a file (design document, section 33, "The grid").
// The cells of a grid run across the borders between dents, between facets and between a bead and the floor beside it, and a program that shows
// every triangle flat shows that as teeth. So a point of the grid moves onto the border that runs through its own part of the sheet, or to
// the corner where three faces meet. That part ends short of halfway to every neighbour, so no cell can fold. A side
// that still crosses a border gets a point there, which the cells on both sides of it have, so the solid stays closed.
// Then every cell is cut along lines that lie on one face. All this happens on the sheet of core/pattern.js;
// core/relief.js lays the points on the metal, and says how a cell looks from straight above.

/** The face of a point where a pattern has run out or is held back, or on the wall of a channel: such a point lies on every face, and stays. */
export const ANY = -2;
const NONE = -3; // no face, or no point
const SAME = 1e-9; // mm: heights that differ less are one place on the surface
const UPRIGHT = 0.005; // cells: a triangle that looks lower than this from straight above is turned over, or can stand within half a degree of upright

/**
 * @param {{at: Function, on: Function}} pattern what lies on the sheet: dents or facets as core/pattern.js gives them, or beads in the same terms
 * @param {object} grid point v of column u has the index u × along + v
 * @param {Int32Array} grid.faces the face of every point, or ANY
 * @param {Float64Array} grid.across how far across the sheet each of the `along` points of a column lies, falling
 * @param {number} grid.from where the first column stands along the sheet
 * @param {number} grid.step how far apart the columns stand
 * @param {boolean} grid.isClosed whether the first column comes after the last; if not, those two stay as they are
 * @param {number} grid.most how many points may be added
 * @param {object} metal the same points on the metal
 * @param {Float64Array} metal.places where they lie in the cross-section, two numbers for each, with room for those that are added
 * @param {Float64Array} metal.ups per point of a column, the direction in the cross-section that leads from the next one to it, square
 *   to the way in which a point between the two goes down
 * @param {(p: number, points: {x: Float64Array, y: Float64Array, kin: Int32Array, home: Int32Array}) => void} metal.lay gives point p,
 *   which has moved or was added, its place there
 * @param {{box: number, ends: number, thin: number}} rules `box` is how far a point may move, as a share of the way to its
 *   neighbour, `ends` how close to an end a side gets a point, as a share of its length, and `thin` how close to a line, in cells
 * @param {number[]} [bare] sides that do without a point: only when everything is done once more, see below
 * @returns {{count: number, x: Float64Array, y: Float64Array, kin: Int32Array, home: Int32Array, counts: Uint8Array, corners: Int32Array,
 *   faceOf: (p: number, q: number, r: number) => number}} the places of all points on the sheet, first those of the grid and then the added
 *   ones. `kin` has the faces of each, three numbers per point, of which a point that did not move uses one; `home` is the point of a column
 *   that it lies near. For every cell that a border runs through or along `corners` has the corners of its triangles, cell after cell, and
 *   `counts` how many; it is 0 for the others. `faceOf` gives the face that a triangle lies on, or no more than ANY without one
 */
export function followBorders(pattern, grid, metal, rules, bare = []) {
  const { faces, across, from, step, isClosed, most } = grid;
  const { places, ups, lay } = metal;
  const { box, ends, thin } = rules;
  const along = across.length;
  const size = faces.length;
  const columns = size / along;
  const round = columns * step;
  const x = new Float64Array(size + most);
  const y = new Float64Array(size + most);
  const kin = new Int32Array(3 * (size + most)).fill(NONE);
  const home = new Int32Array(size + most);
  const points = { x, y, kin, home };
  let count = size;
  for (let p = 0; p < size; p++) {
    home[p] = p % along;
    x[p] = from + ((p - home[p]) / along) * step;
    y[p] = across[home[p]];
    kin[3 * p] = faces[p];
  }
  /** Puts point p where these faces meet, `u` and `v` from the place of q, and gives it its place on the metal. */
  function put(p, q, u, v, one, two, three) {
    home[p] = home[q];
    x[p] = x[q] + u;
    y[p] = y[q] + v;
    kin[3 * p] = one;
    kin[3 * p + 1] = two;
    kin[3 * p + 2] = three;
    lay(p, points);
    return p;
  }

  // The faces at hand, and each as four numbers round one point: its height there, how fast it rises both ways, and its bend.
  const list = new Int32Array(64);
  const near = new Float64Array(4 * list.length);
  let held = 0;
  let su = 0; // the spot: how far from that point something was found
  let sv = 0;
  let ga = 0; // how fast the last gap grows there, both ways
  let gb = 0;
  function add(face) {
    if (face <= ANY) return;
    for (let k = 0; k < held; k++) if (list[k] === face) return;
    list[held++] = face;
  }
  function lookFrom(p) {
    for (let k = 0; k < held; k++) {
      const face = pattern.on(list[k], x[p], y[p]);
      near[4 * k] = face.height;
      near[4 * k + 1] = face.along;
      near[4 * k + 2] = face.across;
      near[4 * k + 3] = face.bend;
    }
  }
  /** How much higher the face i is than the face k at the spot. */
  function between(i, k) {
    const a = near[4 * i + 1] - near[4 * k + 1];
    const b = near[4 * i + 2] - near[4 * k + 2];
    const bend = near[4 * i + 3] - near[4 * k + 3];
    ga = a + 2 * bend * su;
    gb = b + 2 * bend * sv;
    return near[4 * i] - near[4 * k] + a * su + b * sv + bend * (su * su + sv * sv);
  }
  /** Brings the spot from the point to where the faces i and k are as high, straight on in cells that are `wide` by `tall`. */
  function toBorder(i, k, wide, tall) {
    su = sv = 0;
    for (let n = 0; n < 8; n++) {
      const gap = between(i, k);
      if (Math.abs(gap) < SAME) return true;
      const a = ga * wide * wide;
      const b = gb * tall * tall;
      const share = gap / (a * ga + b * gb);
      su -= share * a;
      sv -= share * b;
    }
    return false;
  }
  /** Brings the spot from (u, v) to where three faces are as high: planes in one step, and dents, which need not meet, in a few. */
  function toCorner(i, j, k, u, v) {
    su = u;
    sv = v;
    for (let n = 0; n < 8; n++) {
      const gap = between(i, j);
      const a = ga;
      const b = gb;
      const other = between(i, k);
      if (Math.abs(gap) < SAME && Math.abs(other) < SAME) return true;
      const turn = a * gb - b * ga;
      if (Math.abs(turn) < SAME) return false;
      su -= (gap * gb - other * b) / turn;
      sv -= (other * a - gap * ga) / turn;
    }
    return false;
  }
  /** Whether the faces i, j and k (0 for none) really meet at the spot, seen from p: none is cut off by its own facet, and nothing lies over them. */
  function meet(p, i, j, k) {
    const px = x[p] + su;
    const py = y[p] + sv;
    const { height, face } = pattern.at(px, py);
    const isThere = (n) => {
      if (list[n] === face) return true;
      const own = pattern.on(list[n], px, py);
      return own.over < SAME && Math.abs(own.height - height) < SAME;
    };
    return isThere(i) && isThere(j) && (k === 0 || isThere(k));
  }

  // ── Points of the grid move ────────────────────────────────────────────────
  /** Moves a point to the nearest corner of three faces in its own part of the sheet, or else to the nearest border. */
  function settle(p, up, down) {
    let [least, u, v, one, other] = [Infinity, 0, 0, 0, 0];
    function note(j, k) {
      const a = su / step;
      const b = sv / (sv > 0 ? up : down);
      const far = a * a + b * b;
      if (far < least && Math.abs(a) <= box && Math.abs(b) <= box && meet(p, 0, j, k)) [least, u, v, one, other] = [far, su, sv, j, k];
    }
    lookFrom(p);
    for (let j = 1; j < held; j++) for (let k = j + 1; k < held; k++) if (toCorner(0, j, k, 0, 0)) note(j, k);
    if (least === Infinity) for (let k = 1; k < held; k++) if (toBorder(0, k, step, (up + down) / 2)) note(k, 0);
    if (least < Infinity) put(p, p, u, v, list[0], list[one], other ? list[other] : NONE);
  }
  const fixed = isClosed ? 0 : 1;
  for (let u = fixed; u < columns - fixed; u++) {
    const left = ((u + columns - 1) % columns) * along;
    const right = ((u + 1) % columns) * along;
    for (let v = 1; v < along - 1; v++) {
      const p = u * along + v;
      const face = faces[p];
      // Where the four points beside it lie on its own face, a border hardly ever comes as near as halfway. If one does, its sides see it.
      if (face === ANY || (face === faces[p - 1] && face === faces[p + 1] && face === faces[left + v] && face === faces[right + v])) continue;
      held = 0;
      add(face);
      for (let w = v - 1; w <= v + 1; w++) {
        add(faces[p - v + w]);
        add(faces[left + w]);
        add(faces[right + w]);
      }
      if (held > 1) settle(p, across[v - 1] - across[v], across[v] - across[v + 1]);
    }
  }

  // ── A side that still crosses a border gets a point there ──────────────────
  /** From p to q along the sheet, the short way round. */
  function over(p, q) {
    const far = x[q] - x[p];
    return !isClosed || Math.abs(far) < round / 2 ? far : far - Math.sign(far) * round;
  }
  const lies = (p, face) => kin[3 * p] === face || kin[3 * p + 1] === face || kin[3 * p + 2] === face || kin[3 * p] === ANY;
  /** Whether the line between two points lies on one face. Between two points on borders it can leave the face that both lie on. */
  function isClean(p, q) {
    if (kin[3 * p] === ANY || kin[3 * q] === ANY) return true;
    let face = NONE;
    let shared = 0;
    for (let k = 3 * p; k < 3 * p + 3; k++) {
      if (kin[k] === NONE || !lies(q, kin[k])) continue;
      face = kin[k];
      shared += 1;
    }
    if (shared !== 1 || kin[3 * p + 1] === NONE || kin[3 * q + 1] === NONE) return shared > 0;
    return pattern.at(x[p] + over(p, q) / 2, (y[p] + y[q]) / 2).face === face;
  }
  /** Adds a point where the line from p to q crosses a border, if it does: halving the way 16 times finds the place to a millionth of a millimetre. */
  function crossingOf(p, q) {
    if (count === size + most || isClean(p, q)) return NONE;
    const u = over(p, q);
    const v = y[q] - y[p];
    const faceAt = (share) => pattern.at(x[p] + share * u, y[p] + share * v).face;
    let [low, high] = [ends, 1 - ends];
    const one = faceAt(low);
    let other = faceAt(high);
    if (one === other) return NONE;
    for (let n = 0; n < 16; n++) {
      const share = (low + high) / 2;
      const face = faceAt(share);
      if (face === one) low = share;
      else [high, other] = [share, face];
    }
    return put(count++, p, low * u, low * v, one, other, NONE); // where the first face, which it takes its height from, still is the surface
  }
  // Two sides belong to every point: 2p to the next row and 2p + 1 to the next column. Each is looked at once, for both its cells.
  const known = new Int32Array(2 * size); // the point on it, or NONE; 0 as long as it has not been looked at
  for (let v = 0; v < along && !isClosed; v++) known[2 * v] = known[2 * (size - along + v)] = NONE; // there the ring is cut open
  for (const side of bare) known[side] = NONE;
  const pointOn = (side, p, q) => (known[side] ||= crossingOf(p, q));

  // ── Every cell is a polygon of its corners and those points ────────────────
  // Where it is cut is judged as it looks from straight above. Where the band is rounded the points that go down come together,
  // and what is a triangle on the sheet could be turned over on the metal. Now and then one still is, or stands almost upright, most often because
  // a point on one side of its cell lies past another side. Then the sides of that cell do without points, and everything is done once more.
  let row = 0; // the cell at hand
  let tall = 0;
  let isTurned = false; // whether it has such a triangle
  /** From p to q across the band, in cells. */
  const up = (p, q) => ((places[2 * q] - places[2 * p]) * ups[2 * row] + (places[2 * q + 1] - places[2 * p + 1]) * ups[2 * row + 1]) / tall;
  /** How far r lies to the left of the line from p to q, in cells. */
  function leftOf(p, q, r) {
    const a = over(p, q) / step;
    const b = up(p, q);
    return (a * up(p, r) - (b * over(p, r)) / step) / Math.sqrt(a * a + b * b);
  }
  /** The room on both sides of a line between two corners: how far the furthest corner lies from it, or less than nothing if one lies on the wrong side. */
  function roomBeside(corners, i, j) {
    let [left, right, least] = [0, 0, 0];
    for (let k = 0; k < corners.length; k++) {
      if (k === i || k === j) continue;
      const far = leftOf(corners[i], corners[j], corners[k]);
      if (k > i && k < j) right = Math.max(right, -far);
      else left = Math.max(left, far);
      least = Math.min(least, k > i && k < j ? -far : far);
    }
    return least < -SAME ? least : Math.min(left, right);
  }
  /** The face that three points lie on, or NONE. */
  function faceOf(p, q, r) {
    const one = kin[3 * p] !== ANY ? p : kin[3 * q] !== ANY ? q : r;
    for (let k = 3 * one; k < 3 * one + 3; k++) if (kin[k] !== NONE && lies(p, kin[k]) && lies(q, kin[k]) && lies(r, kin[k])) return kin[k];
    return NONE;
  }
  /** Adds the corner of three faces inside a polygon, if there is one with room round it. */
  function cornerIn(corners) {
    held = 0;
    for (const p of corners) for (let k = 3 * p; k < 3 * p + 3; k++) add(kin[k]);
    if (count === size + most) return NONE;
    const [p] = corners;
    lookFrom(p);
    const [us, vs] = [corners.map((q) => over(p, q)), corners.map((q) => y[q] - y[p])];
    const middle = (all) => all.reduce((sum, one) => sum + one, 0) / all.length;
    for (let i = 0; i < held; i++) for (let j = i + 1; j < held; j++) for (let k = j + 1; k < held; k++) {
      if (!toCorner(i, j, k, middle(us), middle(vs)) || sv < Math.min(...vs) || sv > Math.max(...vs) || !meet(p, i, j, k)) continue;
      put(count, p, su, sv, list[i], list[j], list[k]);
      if (corners.every((q, n) => leftOf(q, corners[(n + 1) % corners.length], count) > thin)) return count++;
    }
    return NONE;
  }
  const counts = new Uint8Array(size);
  const written = new Int32Array(6 * (size + most)); // two triangles for a cell, and two for every point that is added
  let filled = 0;
  function write(corners) {
    const [p, q, r] = corners;
    isTurned ||= Math.min(leftOf(p, q, r), leftOf(q, r, p)) < UPRIGHT; // two of its three heights: the least of all is never less than half of that
    for (let k = 0; k < 3; k++) written[filled++] = corners[k];
  }
  /** Cuts a polygon into triangles: along the shortest line that lies on one face, or from a corner of three faces inside it. */
  function divide(corners) {
    const n = corners.length;
    if (n === 3 && faceOf(corners[0], corners[1], corners[2]) !== NONE) return write(corners);
    let least = Infinity;
    let one = 0;
    let other = 0;
    for (let i = 0; i < n - 2; i++) for (let j = i + 2; j < n - (i ? 0 : 1); j++) {
      const a = over(corners[i], corners[j]);
      const b = y[corners[j]] - y[corners[i]];
      const long = a * a + b * b;
      if (long >= least || roomBeside(corners, i, j) < thin || !isClean(corners[i], corners[j])) continue;
      least = long;
      one = i;
      other = j;
    }
    if (least === Infinity) {
      const m = cornerIn(corners);
      if (m !== NONE) return corners.forEach((p, i) => divide([p, corners[(i + 1) % n], m]));
      if (n === 3) return write(corners);
      // No way is clean: the one that lies closest to the surface, or where there is no room, the one with the most.
      const heightAt = (px, py) => pattern.at(px, py).height;
      for (let i = 0; i < n - 2; i++) for (let j = i + 2; j < n - (i ? 0 : 1); j++) {
        const [p, q, room] = [corners[i], corners[j], roomBeside(corners, i, j)];
        const off = room < thin ? 1 - room : Math.abs(heightAt(x[p] + over(p, q) / 2, (y[p] + y[q]) / 2) - (heightAt(x[p], y[p]) + heightAt(x[q], y[q])) / 2);
        if (off < least) [least, one, other] = [off, i, j];
      }
    }
    divide(corners.slice(one, other + 1));
    divide([...corners.slice(other), ...corners.slice(0, one + 1)]);
  }

  const turned = []; // the sides with a point of every cell that has one
  for (let u = 0; u < columns - fixed; u++) {
    const beside = ((u + 1) % columns) * along;
    for (row = 0; row < along - 1; row++) {
      const a = u * along + row;
      const b = a + 1;
      const c = beside + row;
      const d = c + 1;
      const face = faces[a];
      if (face === faces[b] && face === faces[c] && face === faces[d] && kin[3 * a + 1] === NONE && kin[3 * b + 1] === NONE && kin[3 * c + 1] === NONE && kin[3 * d + 1] === NONE) continue;
      tall = across[row] - across[row + 1];
      const begin = filled;
      isTurned = false;
      divide([a, pointOn(2 * a, a, b), b, pointOn(2 * b + 1, b, d), d, pointOn(2 * c, c, d), c, pointOn(2 * a + 1, a, c)].filter((p) => p !== NONE));
      counts[a] = filled - begin;
      if (isTurned) turned.push(...[2 * a, 2 * b + 1, 2 * c, 2 * a + 1].filter((side) => known[side] !== NONE));
    }
  }
  if (turned.length) return followBorders(pattern, grid, metal, rules, [...bare, ...turned]);
  return { count, x, y, kin, home, counts, corners: written.subarray(0, filled), faceOf };
}
