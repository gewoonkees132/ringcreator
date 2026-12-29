// The plain band as sections 14, 16 and 33 of the design document describe it, worked out apart
// from the core and with the language's own Math: where the metal begins and ends at any place
// along the finger, rounded edges included. x runs from the middle of the band, y outward from the
// smallest inside radius.

/** One curve of the band, from the line through its two corners: its length, its height at x, and the point at a distance from the corner with its slope. Of a ridge also where its slopes stop, `tip`. */
function curve(half, rise, isRidge) {
  if (isRidge) {
    // "The two slopes run … towards the point V = (0, T + 0.02 mm). They stop where they reach the height T − 0.02 mm."
    const tip = rise + 0.02;
    const top = (half * 0.04) / tip;
    const length = Math.hypot(half, tip);
    return {
      length,
      tip: top,
      height: (x) => (x < top ? rise - 0.02 * (x / top) ** 2 : tip * (1 - x / half)),
      on: (s) => [half * (1 - s / length), (tip * s) / length, tip / half],
    };
  }
  if (rise === 0) return { length: 2 * half, height: () => 0, on: (s) => [half - s, 0, 0] };
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const open = Math.atan2(half, radius - rise);
  return {
    length: 2 * radius * open,
    height: (x) => Math.sqrt(radius ** 2 - x ** 2) - (radius - rise),
    on: (s) => {
      const angle = open - s / radius;
      return [radius * Math.sin(angle), radius * Math.cos(angle) - (radius - rise), Math.tan(angle)];
    },
  };
}

/**
 * The height of a curve at x once its corner is rounded: by the quadratic curve that starts `under`
 * the corner, on the side, and ends at `end`, a point of the curve with its slope. Its control point
 * lies on the line of the side.
 */
function rounded({ height }, half, under, [ex, ey, slope]) {
  const control = ey - slope * (half - ex);
  return (at) => {
    const x = Math.abs(at);
    if (x <= ex) return height(x);
    const t = Math.sqrt((half - x) / (half - ex));
    return -under * (1 - t) ** 2 + 2 * control * (1 - t) * t + ey * t ** 2;
  };
}

/**
 * @param {{profile: object, width: number, thickness: number}} ring
 * @returns {{half: number, upper: number, side: number, inside: number, outer: number, inner: number, over: object, below: object, top: (x: number) => number, bottom: (x: number) => number, tread: (from: number, down: number, under: number) => (x: number) => number}}
 *   `upper` is the height of the upper corner of the side; `outer` and `inner` how far the outside and
 *   the inside corners are rounded; `over` and `below` the curves themselves, from corner to corner;
 *   `tread` the outside `down` lower, with a corner that has only `under` of the side, for a step whose
 *   wall stands at `from`
 */
export function plainBand({ profile, width, thickness }, library) {
  const half = width / 2;
  const isRidge = library.profiles.find(({ id }) => id === profile.type).outside === 'ridge';
  const inside = Math.min(profile.inside * thickness, half);
  const dome = Math.min(profile.dome * thickness, thickness - inside - 0.25, isRidge ? Infinity : half);
  const side = thickness - dome - inside;
  const [over, below] = [curve(half, dome, isRidge), curve(half, inside, false)];
  // "with c = 45 % of the length of the shorter of the two parts that meet there, r = 0.02 mm + edge × (c − 0.02 mm)"
  const [outer, inner] = [over, below].map(({ length }) => 0.02 + profile.edge * (0.45 * Math.min(length, side) - 0.02));
  const upper = thickness - dome;
  const [outside, underside] = [rounded(over, half, outer, over.on(outer)), rounded(below, half, inner, below.on(inner))];
  const top = (x) => upper + outside(x);
  return {
    half, upper, side, inside, outer, inner, over, below,
    top,
    bottom: (x) => inside - underside(x),
    tread: (from, down, under) => {
      let end = over.on(outer);
      // Where the wall stands on the rounding itself, the corner of the step begins there.
      if (from > end[0]) end = [from, outside(from), slopeOf(outside, from)];
      const lower = rounded({ height: outside }, half, under, end);
      return (x) => upper - down + lower(x);
    },
  };
}

/** How much lower than the plain band the outside of a ring lies at x: all of it between raised edges does (section 33). */
export const lowerAt = ({ width, edges }) => (x) => (edges.level === 'raised' && Math.abs(x) < width / 2 - edges.width ? edges.depth : 0);

/**
 * Between which two distances from the axis the highest place of a ring lies. That is the middle of the outside, unless a groove takes it away: then it is beside the
 * groove, and the `corner` there takes a little off on a slope. Between raised edges all of that lies lower, and it can be the top of a wall as well.
 * @param {(x: number) => number} top how high the outside lies without a line, as plainBand gives it
 * @returns {[number, number]}
 */
export function highestOf(ring, top, corner = 0.08) {
  const { width, diameter, edges, middle } = ring;
  const lower = lowerAt(ring)(0);
  const grooves = middle.type.startsWith('groove') ? middle.at.map((at) => [at - middle.width / 2, at + middle.width / 2]) : [];
  const beside = Math.min(...grooves.flat().map(Math.abs));
  const isOpen = grooves.some(([from, to]) => from < 0 && to > 0); // whether a groove runs through the middle
  const [least, most] = [beside > corner && !isOpen ? top(0) : top(beside + corner), isOpen ? top(beside) : top(0)];
  return [[least, corner], [most, 0]].map(([height, off]) => diameter / 2 + Math.max(height - lower, lower ? top(width / 2 - edges.width + off) : 0));
}

/** How steeply a height falls at x. The curves here are quadratic, so the middle of two points gives it to about eight figures. */
const slopeOf = (height, x) => (height(x - 1e-6) - height(x + 1e-6)) / 2e-6;
