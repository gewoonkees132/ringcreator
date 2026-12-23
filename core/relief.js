// The relief of a ring (design document, section 33): beads, hammering and sparkle, as heights that are
// cut into the outside, square to its outline. The points of the grid move and the grid stays, so the
// solid stays closed. For wax everything is laid out as designed too, in the outline's `bed`: as many beads
// and dents, in the same places. Then the floor of a channel stays, and what stands above it comes out.

import { findDetail } from './library.js';
import { TAU, clamp, dcos, dsin } from './math.js';
import { patternOf } from './pattern.js';
import { curvesBeside, linedOutline, shapedStrips } from './profile.js';

const TOP = 0.25; // a relief is counted from the top of the ring, where the picture cuts it open

/** How far two pairs of a list, points or directions, lie apart. */
function gap(list, v, w) {
  const [dx, dy] = [list[2 * v] - list[2 * w], list[2 * v + 1] - list[2 * w + 1]];
  return Math.sqrt(dx * dx + dy * dy);
}

/** From 0 to 1, level at both ends. */
function smooth(share) {
  const t = clamp(share, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Where the outline bends sharply, points that go down come together: how deep they can go before a neighbour's way crosses theirs. */
const roomFor = (points, ways, v) => Math.min(...[v - 1, v + 1].map((w) => gap(points, v, w) / gap(ways, v, w)));

/**
 * The rows of beads. The channels do not change round the ring, so they are cut into `still` once.
 * @param {{points: Float64Array, normals: Float64Array}} still
 * @returns {{number: number, reach: number[], cut: (slice: object, share: number) => void}[]} per row how many
 *   beads it has, the points of the outline under them, and what gives a slice its beads
 */
function rowsOfBeads(ring, { bed: points, normals, beads }, still, detail, library) {
  const { apart, fold } = library.rules.relief;
  const soft = apart.beads[detail] / 2;
  const { extra = 0 } = ring;
  return beads.map(({ at, size, floor, rim }) => {
    const radius = size / 2;
    const tall = (radius + extra) / radius; // for wax a bead is a half ball that is stretched, on the same floor
    const [first, last] = [-1, 1].map((way) => {
      let end = at;
      while (gap(points, end, at) < rim - 1e-9 && Math.abs(points[2 * end]) < ring.width / 2) end += way;
      return end;
    });
    const balls = [];
    for (let v = first + 1; v < last; v++) {
      const away = gap(points, v, at);
      const t = (away - floor) / (Math.min(gap(points, v < at ? first : last, at), rim) - floor);
      const depth = Math.min(radius * (1 - smooth(t)), fold * roomFor(points, normals, v)) - extra * smooth(t);
      for (const k of [2 * v, 2 * v + 1]) still.points[k] = points[k] - depth * normals[k];
      if (away < radius + soft) balls.push({ v, away, depth });
    }
    for (let v = first + 1; v < last; v++) {
      const [dx, dy] = [0, 1].map((k) => still.points[2 * v + 2 + k] - still.points[2 * v - 2 + k]);
      const long = Math.sqrt(dx * dx + dy * dy);
      still.normals[2 * v] = dy / long;
      still.normals[2 * v + 1] = -dx / long;
    }
    const circle = TAU * (ring.diameter / 2 + points[2 * at + 1]);
    const number = Math.round(circle / size);
    const pitch = circle / number;
    // The middle of the ball.
    const [cx, cy] = [points[2 * at] - radius * normals[2 * at], points[2 * at + 1] - radius * normals[2 * at + 1]];

    function cut(slice, share) {
      const turned = (share - TOP) * number;
      const along = (turned - Math.round(turned)) * pitch;
      const lean = along * clamp((pitch / 2 - Math.abs(along)) / soft, 0, 1); // between two beads neither side is nearer
      for (const { v, away, depth } of balls) {
        const [x, y] = [2 * v, 2 * v + 1];
        // A half ball, r from its centre, and the floor of the channel beside it.
        const r = Math.sqrt(away * away + along * along);
        const height = Math.max(tall * Math.sqrt(Math.max(radius * radius - r * r, 0)) - radius, -depth);
        const px = slice.points[x] = points[x] + height * normals[x];
        const py = slice.points[y] = points[y] + height * normals[y];
        // Lit as a ball, and past its foot as the floor. It turns over one cell: a sharper line would show the grid.
        // The one for wax is lit as if it were not stretched: it is only ever a file, and a file has no light.
        const flat = clamp((r - radius) / soft + 1, 0, 2) / 2;
        const ball = (1 - flat) / Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy) + along * along);
        setLight(slice, v, ball * (px - cx) + flat * still.normals[x], ball * (py - cy) + flat * still.normals[y], ball * lean);
      }
    }
    return { number, reach: balls.map(({ v }) => v), cut };
  });
}

/** The direction in which a point is lit, brought to length 1; `lean` is how far it leans the way round. */
function setLight(slice, v, x, y, lean) {
  const long = Math.sqrt(x * x + y * y + lean * lean);
  slice.normals[2 * v] = x / long;
  slice.normals[2 * v + 1] = y / long;
  slice.leans[v] = lean / long;
}

/**
 * Hammering or sparkle on the strips that carry it.
 * @param {object} designed the outline as designed, which for wax ends elsewhere beside a wall
 * @returns {{reach: number[], cut: (slice: object, share: number) => void}} the points of the outline that it moves, and what
 *   gives a slice its pattern
 */
function layPattern(ring, outline, designed, strips, library) {
  const { points: places, bed: points, normals, across, corner, shape } = outline;
  const { out, fold, lip } = library.rules.relief;
  const { depth: deepest } = findDetail(library, 'surface', ring.surface.type);
  const [half, inner, outer] = [ring.width / 2, ring.diameter / 2, ring.diameter / 2 + ring.thickness];
  const isRidge = shape.outside === 'ridge';
  const bent = isRidge || !shape.dome ? 0 : (2 * shape.dome) / (half * half + shape.dome * shape.dome); // how much a dome turns per millimetre

  // Which way a point goes down: square to the outline. Straight down from both slopes of a Ridge the points would
  // pass each other in the middle. There they go down as a fan, just as deep under their slope, and each stays on its side.
  const ways = normals.slice();
  if (isRidge) {
    const rise = shape.dome + library.rules.ridge.rise;
    const sine = rise / Math.sqrt(half * half + rise * rise);
    for (let v = 0; v < outline.count; v++) {
      const [x, nx] = [points[2 * v], normals[2 * v]];
      if (Number.isNaN(across[v]) || Math.abs(nx) > sine + 1e-9) continue; // the inside, the sides and the rounded edges
      const tilt = Math.min(sine, (fold * Math.abs(x)) / deepest);
      ways[2 * v] = Math.sign(x) * tilt;
      ways[2 * v + 1] = (1 - tilt * sine) / Math.sqrt(1 - sine * sine);
    }
  }

  const spots = strips.flatMap((strip) => {
    // Beside a line it runs out from where the rounding of that line ends, at a side of the band along the rounded edge.
    const [isRight, isLeft] = [strip.to >= half, strip.from <= -half];
    const endsOf = (one) => {
      const [[a, b], [c, d]] = curvesBeside(one, strip);
      return [isRight ? a : b, isLeft ? d : c];
    };
    const [first, last] = endsOf(outline);
    // For wax from there and from where it ran out as designed: no dent gets deeper.
    const [right, left] = endsOf(designed).map((v) => designed.across[v]);
    const [from, to] = [Math.min(right, across[first]), Math.max(left, across[last])];
    const easeAt = (v) => Math.min(smooth((from - across[v]) / (isRight ? corner : out)), smooth((across[v] - to) / (isLeft ? corner : out)));
    // On a steep dome a point also goes sideways: at most halfway to the line beside its strip, so that metal stays between them.
    const asideAt = (x, way) => (way ? Math.max(way > 0 ? x - strip.from : strip.to - x, 0) / Math.abs(way) : Infinity);
    const limitAt = (v) => Math.min(deepest, fold * roomFor(points, ways, v), lip * asideAt(points[2 * v], ways[2 * v]));
    return Array.from({ length: Math.max(last - first - 1, 0) }, (_, k) => {
      const v = first + 1 + k;
      const long = gap(points, v - 1, v) + gap(points, v, v + 1);
      const change = (of) => (of(v - 1) - of(v + 1)) / long; // per millimetre to the right
      return {
        v, y: across[v],
        px: places[2 * v], py: places[2 * v + 1], nx: normals[2 * v], ny: normals[2 * v + 1], dx: ways[2 * v], dy: ways[2 * v + 1],
        ex: change((w) => ways[2 * w]), ey: change((w) => ways[2 * w + 1]),
        ease: easeAt(v), easing: change(easeAt),
        limit: limitAt(v), limiting: change((w) => (w > first && w < last ? limitAt(w) : 0)),
      };
    });
  });
  const furthest = spots.reduce((most, { y }) => Math.max(most, Math.abs(y)), 0);
  const pattern = patternOf(ring.surface, TAU * outer, furthest, library);

  function cut(slice, share) {
    const x = (share - TOP) * TAU * outer;
    for (const { v, y, px, py, nx, ny, dx, dy, ex, ey, ease, easing, limit, limiting } of spots) {
      const { height, along, across: over, facet } = pattern.at(x, y);
      let h = ease * height;
      let rising = ease * over + easing * height; // to the right
      let ahead = ease * along; // the way round
      let flat = facet ? ease : 0; // how much of it is a facet
      if (h < -limit) [h, rising, ahead, flat] = [-limit, -limiting, 0, 0];
      slice.points[2 * v] = px + h * dx;
      slice.points[2 * v + 1] = py + h * dy;

      // The light. A facet is flat: all over it looks the way it does in its middle, where the band has turned a little.
      const [turn, spin] = flat ? [-flat * bent * facet.v, (-flat * facet.u) / outer] : [0, 0];
      const [cos, sin] = turn ? [dcos(turn), dsin(turn)] : [1, 0];
      const [mx, my] = [nx * cos + ny * sin, ny * cos - nx * sin];
      const [wx, wy] = [dx * cos + dy * sin, dy * cos - dx * sin];
      ahead *= outer / (inner + py + (flat ? (facet.v * (nx + mx)) / 2 : h * dy));
      const bend = isRidge ? h : (1 - flat) * h;
      const [right, down] = [my + rising * wx + bend * ex, rising * wy - mx + bend * ey]; // where a step to the right leads
      const lean = ahead * (wx * down - wy * right);
      setLight(slice, v, -down, right - lean * spin, lean + right * spin);
    }
  }
  return { reach: spots.map(({ v }) => v), cut };
}

/**
 * What the grid of a ring needs for its relief, or null without one: how many columns, at which step the
 * first one stands, which steps of the outline have a point that it moves, and the outline at a share of the circle.
 * That is one object, filled anew every time; `leans` is how far each direction leans the way round.
 * @returns {{around: number, start: number, bumps: Uint8Array, sliceAt: (share: number) => object} | null}
 */
export function reliefOf(ring, outline, detail, library) {
  const { count, points, normals, beads = [] } = outline;
  const strips = shapedStrips(ring, library);
  if (!beads.length && !strips.length) return null;
  const { relief: { apart }, mesh } = library.rules;

  const still = { points: points.slice(), normals: normals.slice() }; // with the channels, still without the beads
  const rows = beads.length ? rowsOfBeads(ring, outline, still, detail, library) : [];
  const designed = ring.extra && strips.length ? linedOutline({ ...ring, extra: 0 }, detail, library) : outline;
  const layers = [...rows, ...(strips.length ? [layPattern(ring, outline, designed, strips, library)] : [])];
  const bumps = new Uint8Array(count);
  for (const { reach } of layers) for (const v of reach) bumps[v - 1] = bumps[v] = 1;

  // The columns follow the beads along the edges, or else those in the middle, with an even number to a bead: one in the middle of
  // each, and one between every two. Without beads four quarters are alike, so that the ring can be cut open.
  const group = rows.length ? 2 * rows[0].number : 4;
  const closest = Math.min(rows.length ? apart.beads[detail] : Infinity, strips.length ? apart[ring.surface.type][detail] : Infinity);
  const round = TAU * (ring.diameter / 2 + ring.thickness + (ring.extra ?? 0));
  const asked = Math.ceil(Math.max(round / (group * closest), mesh[detail] / group) - 1e-9);
  // Two triangles per point. The largest rings would have more than a file may hold: their columns lie a little further apart.
  const around = group * Math.min(asked, Math.ceil(mesh.most / (2 * count * group)) - 1);

  const slice = { count, points: still.points.slice(), normals: still.normals.slice(), leans: new Float64Array(count) };
  const sliceAt = (share) => {
    for (const { cut } of layers) cut(slice, share);
    return slice;
  };
  return { around, start: rows.length ? around * TOP : 0, bumps, sliceAt };
}
