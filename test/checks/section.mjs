// The cross-section of a ring, and with it its volume, as sections 14, 16, 27 and 33 of the design document
// describe them. It is worked out apart from the core, on what `fitDetails` says is built: the polygon of
// section 16 with its lines cut into it. The curves of 0.08 mm in the corners of a line are left out.

import { plainBand } from '../helpers/plain.js';
import { rowsOf } from '../helpers/lines.js';

// What this calculation knows of a choice. Something new has to be written down here first, from the
// design document: until then a check stops, and does not pass it by.
const KNOWN = {
  edges: { none: [], bevel: ['width', 'depth'], step: ['level', 'width', 'depth', 'under'], beads: ['size', 'depth'] },
  middle: { none: [], groove: ['width', 'place', 'depth', 'at', 'under'], grooves: ['width', 'depth', 'at', 'under'], beads: ['size', 'depth', 'at', 'under'] },
};
const DEEPEST = { sparkle: 0.3, hammered: 0.12 }; // mm, the patterns of section 33
function checkKnown(ring, library) {
  for (const [place, choices] of Object.entries(KNOWN)) {
    const { type, ...settings } = ring[place];
    const strange = Object.keys(settings).filter((key) => !choices[type]?.includes(key));
    const isLevel = type !== 'step' || ['lowered', 'raised'].includes(settings.level);
    if (!choices[type] || strange.length || !isLevel) throw new Error(`test/checks/section.mjs has no calculation for ${JSON.stringify(ring[place])}. Add it from the design document.`);
  }
  const { type } = ring.surface;
  if (library.details.surface.find(({ id }) => id === type).shaped && !DEEPEST[type]) throw new Error(`test/checks/section.mjs does not know how deep ${type} goes. Add it from the design document.`);
}

/** Whether something stands or lies on the outside that this cross-section does not have: beads or a pattern. */
export const hasRelief = (ring) => rowsOf(ring).length > 0 || Boolean(DEEPEST[ring.surface.type]);

// The points of section 16: 8 in each corner, 25 between two corners, and 7 on a ridge. Here as steps, for one half.
const CORNER = 7;
const FACE = 13;
const RIDGE = 3;
const FINE = 60; // under a line, beads or a pattern they lie closer together (section 33): that is the curve itself, or as good as

/** One half of a curve with its rounded corner as the points of the polygon: x and height, from the middle of the band to the side. `count` steps up to the corner and `turn` in it. */
function pointsOf({ length, on, tip }, reach, height, half, count = FACE, turn = CORNER) {
  const end = on(reach)[0];
  const steps = (number, at) => Array.from({ length: number }, (_, k) => at(k / number));
  const face = tip ? [...steps(RIDGE, (share) => tip * share), tip] : steps(count, (share) => on(length / 2 - (length / 2 - reach) * share)[0]);
  const corner = [...steps(turn, (share) => half - (half - end) * (1 - share) ** 2), half];
  return [0, ...face.slice(1), ...corner].map((x) => [x, height(x)]);
}

/** The same line `far` further out, square to itself, with the corners between its pieces rounded. */
function further(points, far) {
  if (!far) return points;
  const ways = points.slice(1).map(([x, y], k) => {
    const [dx, dy] = [x - points[k][0], y - points[k][1]];
    const long = Math.hypot(dx, dy);
    return [-dy / long, dx / long];
  });
  ways.unshift([0, 1]); // the other half begins here the same way
  ways.push([1, 0]); // and the side goes straight down
  return points.flatMap(([x, y], k) => [0, 0.25, 0.5, 0.75, 1].map((share) => {
    const [nx, ny] = [0, 1].map((i) => (1 - share) * ways[k][i] + share * ways[k + 1][i]);
    const long = Math.hypot(nx, ny);
    return [x + (far * nx) / long, y + (far * ny) / long];
  }));
}

/** The height of such a line at x, on both sides of the middle. */
const along = (points) => (at) => {
  const x = Math.abs(at);
  let k = 1;
  while (k < points.length - 1 && points[k][0] < x) k += 1;
  const [[ax, ay], [bx, by]] = [points[k - 1], points[k]];
  return bx === ax ? by : ay + ((by - ay) * (Math.min(x, bx) - ax)) / (bx - ax);
};

/**
 * @param {object} ring what a file holds, from `fileRing` of core/files.js
 * @returns {{half: number, top: (x: number) => number, bottom: (x: number) => number, walls: number[], stops: number[]}} the
 *   metal lies between `bottom` and `top`, in millimetres from the smallest inside radius, for x from the middle of the band to
 *   `half` on both sides; beads and a pattern are not in it. `walls` are the places where a line begins or ends or a bevel has
 *   its foot, and between two `stops` everything is straight, or as good as
 */
export function sectionOf(ring, library) {
  checkKnown(ring, library);
  const { edges, middle, extra = 0 } = ring;
  const plain = plainBand(ring, library);
  const { half, inside } = plain;
  const line = half - (edges.width ?? 0);

  const grooves = middle.type.startsWith('groove') ? middle.at.map((at) => [at - middle.width / 2, at + middle.width / 2]) : [];
  const isPlain = !edges.width && !grooves.length && !hasRelief(ring);
  let outside = pointsOf(plain.over, plain.outer, plain.top, half, isPlain ? FACE : FINE, isPlain ? CORNER : FINE);
  const walls = grooves.flat();
  if (edges.type === 'bevel') {
    // "A straight line from the outside at b from the side, to the side at e below its upper corner", or to the rounding of the edge
    // where that comes lower: under it the rounding is still there.
    const foot = plain.upper - edges.depth;
    let [low, high] = [line, half];
    for (let k = 0; k < 60; k += 1) {
      const x = (low + high) / 2;
      if (plain.top(x) > foot) low = x;
      else high = x;
    }
    outside = [...outside.filter(([x]) => x < line), [line, plain.top(line)], [low, foot], ...outside.filter(([x]) => x > low + 1e-9)];
    // For wax its two corners lie up to 0.1 mm further out.
    for (const x of extra ? [low, low + extra, line + extra] : [low]) walls.push(-x, x);
  }
  // "The outside line and the two sides are moved outward …, square to themselves"; "bevels move with the outside".
  outside = further(outside, extra);
  // "Straight down by 0.35 mm at b from the side, then along the outside line moved down by 0.35 mm, to the side."
  const isStep = edges.type === 'step' && edges.level === 'lowered';
  // Raised it is the other way round: "the plain outline up to b from the side, then straight down by g, and between the two walls along
  // the outside line moved down by g". A groove is cut into that lower outside. For wax it "moves outward by 0.1 mm like the rest".
  const lower = edges.level === 'raised' ? (x) => (Math.abs(x) < line ? edges.depth : 0) : () => 0;
  const corner = isStep && Math.min(plain.outer, 0.9 * (plain.side - edges.depth - plain.inner)); // how much of the side its outer corner takes
  const tread = isStep && plain.tread(line, edges.depth, corner);

  // For wax the inside and the floor of a step stay, and go on to the side that moved: the corner between them begins where it did,
  // leaves the same way, and ends as high as it did. Where the line comes too high for that, it "goes up no more than the side goes
  // out, and takes at most 45 % of what is free of the side", and the end goes along.
  const side = half + extra;
  const free = plain.side - plain.inner - (isStep ? edges.depth + corner : edges.type === 'bevel' ? edges.depth : plain.outer);
  const cornerOf = (x0, y0, slope, end, way, steps) => {
    const level = y0 + slope * (half - x0);
    const reach = way * (end - level);
    const most = reach + 0.45 * free;
    const leg = Math.min(0.02, most / 2);
    const rise = Math.min(extra * Math.abs(slope), Math.max(reach - leg, Math.min(extra, most - leg)));
    const [control, last] = [level + way * rise, end + way * Math.max(rise + leg - reach, 0)];
    return Array.from({ length: steps + 1 }, (_, k) => k / steps).map((t) => [side - (side - x0) * (1 - t) ** 2, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * control + t ** 2 * last]);
  };
  let under = pointsOf(plain.below, plain.inner, plain.bottom, half);
  let floor = tread;
  if (extra) {
    const [end, , slope] = plain.below.on(plain.inner);
    under = [...under.slice(0, -CORNER - 1), ...cornerOf(end, plain.bottom(end), slope, inside + plain.inner, 1, CORNER)];
    if (isStep) {
      const begin = Math.max(line, plain.over.on(plain.outer)[0]);
      const falls = (plain.top(begin - 1e-6) - plain.top(begin + 1e-6)) / 2e-6;
      const goesOn = along(cornerOf(begin, tread(begin), -falls, plain.upper - edges.depth - corner, -1, FINE));
      floor = (x) => (x > begin ? goesOn(x) : tread(x));
    }
  }

  const [height, bottom] = [along(outside), along(under)];
  if (edges.width) walls.push(-line, line);
  return {
    half: side,
    bottom,
    top: (x) => {
      if (isStep && Math.abs(x) > line) return floor(Math.min(Math.abs(x), side));
      return (grooves.some(([from, to]) => x > from && x < to) ? plain.top(x) - middle.depth : height(x)) - lower(x);
    },
    walls,
    stops: [...new Set([...[...outside, ...under].flatMap(([x]) => [-x, x]), ...walls])].sort((a, b) => a - b),
  };
}

const NARROWEST = 0.5; // mm, the narrowest edge
const SHALLOWEST = 0.3; // mm, the least depth there is
const ANYWHERE = 0.35; // mm: a lowered step goes this deep on every band that takes one
const STEPS = 400; // places at which the metal is measured
const PIECES = 26; // straight pieces of the core's outline from corner to corner of a curve, at the least

/**
 * How far straight down the core's outline can be beside the curves themselves, so far from the middle: the middle of a piece c of a circle lies
 * c² / 8r inside it, and on a slope that is more straight down. A rounded corner that comes this far has 7 pieces: 0.0085 mm for each mm of it.
 */
const besideCurve = ({ half, over, below, outer, inner }, x) => 0.001 + [[over, outer], [below, inner]].reduce((sum, [{ length, height, tip }, reach]) => {
  const rise = height(0) - height(half);
  const radius = (half ** 2 + rise ** 2) / (2 * rise);
  const curve = tip || !(rise > 0) ? 0 : (length / PIECES) ** 2 / 8 / Math.sqrt(radius ** 2 - x ** 2);
  return sum + curve + (reach > half - x ? 0.0085 * reach : 0);
}, 0);

/** The least metal there is on the plain band, straight down, from its middle out to `reach`. */
const metalOf = ({ top, bottom }) => (reach) => Math.min(...Array.from({ length: STEPS + 1 }, (_, k) => (reach * k) / STEPS).map((x) => top(x) - bottom(x)));

/**
 * What section 28 says of how deep a bevel, a lowered step and a groove are, worked out once more.
 * @param {object} asked the edges and the middle as they were asked for
 * @returns {string[]} what is wrong
 */
export function depthFaults({ edges, middle, ...ring }, asked, library) {
  const plain = plainBand(ring, library);
  const wrong = [];
  const holds = (what, is, should, slack) => { if (Math.abs(is - should) > slack) wrong.push(`${what} ${is} mm deep, not ${should.toFixed(4)}`); };
  if (edges.type === 'bevel' || edges.level === 'lowered') {
    // "What leaves 0.25 mm of side." Where the rounding of the inside corner comes higher than that, 0.01 mm stays straight above it.
    const room = plain.side - Math.max(0.25, plain.inner + 0.01);
    // "Deeper than 0.35 mm only as far as 0.8 mm of the thickness stays."
    const most = edges.type === 'step' ? Math.max(ANYWHERE, ring.thickness - 0.8) : Infinity;
    holds(edges.level === 'lowered' ? 'a lowered edge' : 'a bevel', edges.depth, Math.min(asked.edges.depth, room, most), 2e-6);
  }
  if (middle.type.startsWith('groove')) {
    const far = Math.max(...middle.at.map(Math.abs)) + middle.width / 2;
    // "The width of the groove, and what leaves 0.8 mm of metal", which between raised edges counts from the lower outside.
    const left = metalOf(plain)(far) - (edges.level === 'raised' ? edges.depth : 0);
    holds('a groove', middle.depth, Math.min(asked.middle.depth, middle.width, left - 0.8), besideCurve(plain, far));
    if (middle.depth < SHALLOWEST || middle.under < 0.8) wrong.push(`a groove ${middle.depth} mm deep with ${middle.under} mm under it`);
    if (Math.abs(middle.under - (left - middle.depth)) > besideCurve(plain, far)) wrong.push(`${middle.under} mm is said to be left under a groove, and it is ${(left - middle.depth).toFixed(4)}`);
  }
  return wrong;
}

/**
 * What section 28 asks of a raised step, worked out once more: how deep it is, and what stays under the lower outside.
 * @param {object} asked the edges as they were asked for, among the rest
 * @returns {string[]} what is wrong
 */
export function raisedFaults({ edges, ...ring }, asked, library) {
  if (edges.level !== 'raised') return [];
  const plain = plainBand(ring, library);
  const { half } = plain;
  const slack = besideCurve(plain, half - NARROWEST);
  const metal = metalOf(plain);
  // "The metal is measured with the narrowest edge (0.50 mm), whatever width is chosen."
  const depth = Math.min(asked.edges.depth, metal(half - NARROWEST) - 0.8);
  // A pattern takes off more: "0.8 mm stays under that too, measured where the pattern lies: where it comes up to the edges, with the narrowest edge …; where
  // two grooves keep it away from them, beside those grooves" (D218). They do unless it covers all of the outside: "the strips outside two grooves" stay bright.
  const { middle, surface } = ring;
  const deep = DEEPEST[surface?.type] ?? 0;
  const isAway = middle?.type === 'grooves' && surface?.where === 'between';
  const under = metal(isAway ? Math.max(...middle.at) - middle.width / 2 : half - NARROWEST) - edges.depth - deep;
  // "What is left at the foot of their walls, and under the deepest point of the pattern where that comes up to them."
  const left = metal(half - edges.width) - edges.depth - (isAway ? 0 : deep);
  return [
    ...(depth < SHALLOWEST - slack ? [`a raised edge on a band that is too thin for it: it could be ${depth.toFixed(4)} mm deep`] : []),
    ...(Math.abs(edges.depth - depth) > slack ? [`a raised edge ${edges.depth} mm deep, not ${depth.toFixed(4)}`] : []),
    ...(deep && under < 0.8 - slack ? [`${ring.surface.type} between raised edges where only ${under.toFixed(4)} mm stays under it`] : []),
    ...(Math.abs(edges.under - left) > slack ? [`${edges.under} mm of metal is said to be left, and it is ${left.toFixed(4)}`] : []),
  ];
}

const ROUND = 0.09; // mm beside a wall in which the curve of 0.08 mm in its corner can lie

/**
 * How far from the axis the metal begins and ends at x from the middle of the band: the least and the most of either, and where the
 * `walls` of its lines stand. Beside a wall it ends anywhere from the floor to the outside, and under beads and a pattern anywhere below it.
 * `metal` is the least there is between the two.
 */
export function radiiOf(ring, library) {
  const { half, top, bottom, walls } = sectionOf(ring, library);
  const inner = ring.diameter / 2;
  const isRelief = hasRelief(ring);
  return {
    half,
    at: (x) => {
      const isBeside = walls.some((wall) => Math.abs(x - wall) < ROUND);
      const heights = isBeside ? [-2, -1, 0, 1, 2].map((k) => top(Math.max(-half, Math.min(half, x + k * ROUND)))) : [top(x)];
      // What is left of the metal where beads or a pattern go deepest.
      const cut = (DEEPEST[ring.surface.type] ?? 0) + Math.max(0, ...rowsOf(ring).filter((row) => Math.abs(x - row.x) < 0.95 * row.size).map(({ size }) => size / 2));
      return { walls, metal: Math.min(...heights) - bottom(x) - cut, inside: [inner + bottom(x), inner + bottom(x)], outside: [isRelief ? inner + bottom(x) : inner + Math.min(...heights), inner + Math.max(...heights)] };
    },
  };
}

/**
 * The volume a file should have: that of the section turned round a finger, with its beads, and as much less as a pattern can take away.
 * @returns {{least: number, most: number}} mm³
 */
export function volumeOf(ring, library) {
  const { diameter, surface, strips = [], extra = 0 } = ring;
  const inner = diameter / 2;
  const { top, bottom, walls, stops } = sectionOf(ring, library);
  const ringAt = (x) => (inner + top(x)) ** 2 - (inner + bottom(x)) ** 2;
  let volume = 0;
  for (let k = 1; k < stops.length; k += 1) {
    // Simpson's rule is exact here: where top and bottom are straight, the ring at x is a square of x.
    const [a, b] = [stops[k - 1] + 1e-9, stops[k] - 1e-9];
    if (b > a) volume += (Math.PI * (b - a) * (ringAt(a) + 4 * ringAt((a + b) / 2) + ringAt(b))) / 6;
  }
  // It is turned in 360 flat steps (section 16).
  const step = (2 * Math.PI) / 360;
  volume *= Math.sin(step) / step;

  // Section 33, "Beads of size s": the channel lies s/2 deep out to 0.55 s and rises smoothly to 0.95 s, together 0.75 s². In it stand
  // half balls, as many as go round. For wax "beads keep their floor and stand 0.1 mm higher".
  const plain = plainBand(ring, library);
  let taken = 0;
  for (const { x, size } of rowsOf(ring)) {
    const out = inner + plain.top(x) - (ring.edges.level === 'raised' ? ring.edges.depth : 0); // in the middle, between raised edges
    taken += 2 * Math.PI * (out - 0.22 * size) * (0.75 * size ** 2 + 1.5 * size * extra);
    taken -= Math.round((2 * Math.PI * out) / size) * ((2 * Math.PI) / 3) * (size / 2) ** 2 * (size / 2 + extra);
  }
  // A pattern lies on the strips that are not bright. The outside of a dome is longer than it is wide: at the most half a circle.
  const deepest = DEEPEST[surface.type] ?? 0;
  const covered = strips.reduce((sum, { from, to, bright }) => sum + (bright ? 0 : to - from), 0);
  const pattern = deepest * covered * (Math.PI / 2) * 2 * Math.PI * (inner + ring.thickness);

  // The reference volumes hold within 0.02 mm³. What is left out here costs more. The curves of 0.08 mm in the corners of a line: at a
  // bevel, where both corners bulge, r² sin(turn) / 6 for each, on both sides together 0.003 mm² of the cross-section; at a groove and a
  // step what one corner loses the other gains. Then the corners that moved for wax, and the channel of a row where it runs out over the
  // rounded edge.
  const share = (walls.length ? 0.0005 : 0) + (extra ? 0.001 : 0) + (taken || pattern ? 0.002 : 0);
  const within = 0.02 + (walls.length ? 0.004 * 2 * Math.PI * (inner + ring.thickness) : 0) + share * volume + 0.12 * taken;
  return { least: volume - taken - pattern - within, most: volume - taken + within };
}
