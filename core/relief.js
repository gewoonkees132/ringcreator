// The relief of a ring (design document, section 33): heights that are cut into the outside, square to
// its outline. The points of the grid move and the grid stays, so the solid stays closed. Beads so far.

import { TAU, clamp } from './math.js';

const TOP = 0.25; // a bead stands at the top of the ring, where the picture cuts it open

/** How far two pairs of a list, points or directions, lie apart. */
function gap(list, v, w) {
  const [dx, dy] = [list[2 * v] - list[2 * w], list[2 * v + 1] - list[2 * w + 1]];
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * What the grid of a ring needs for its relief, or null without one: how many columns, at which step the
 * first one stands, which steps of the outline have beads, and the outline at a share of the circle.
 * That is one object, filled anew every time; `leans` is how far each direction leans the way round.
 * @param {object} outline from linedOutline
 * @returns {{around: number, start: number, bumps: Uint8Array, sliceAt: (share: number) => object} | null}
 */
export function reliefOf(ring, outline, detail, library) {
  const { count, points, normals, beads = [] } = outline;
  if (!beads.length) return null;
  const { apart, fold } = library.rules.relief;
  const inner = ring.diameter / 2;
  const soft = apart.beads[detail] / 2;
  // The outline with its channels, still without the beads.
  const still = { points: points.slice(), normals: normals.slice() };

  const rows = beads.map(({ at, size, floor, rim }) => {
    const radius = size / 2;
    const [first, last] = [-1, 1].map((way) => {
      let end = at;
      while (gap(points, end, at) < rim - 1e-9 && Math.abs(points[2 * end]) < ring.width / 2) end += way;
      return end;
    });
    const balls = [];
    for (let v = first + 1; v < last; v++) {
      const away = gap(points, v, at);
      const t = clamp((away - floor) / (Math.min(gap(points, v < at ? first : last, at), rim) - floor), 0, 1);
      // Where the outline bends sharply, points that went deeper would pass each other.
      const room = Math.min(...[v - 1, v + 1].map((w) => gap(points, v, w) / gap(normals, v, w)));
      const depth = Math.min(radius * (1 - t * t * (3 - 2 * t)), fold * room);
      for (const k of [2 * v, 2 * v + 1]) still.points[k] -= depth * normals[k];
      if (away < radius + soft) balls.push({ v, away, depth });
    }
    for (let v = first + 1; v < last; v++) {
      const [dx, dy] = [0, 1].map((k) => still.points[2 * v + 2 + k] - still.points[2 * v - 2 + k]);
      const long = Math.sqrt(dx * dx + dy * dy);
      still.normals[2 * v] = dy / long;
      still.normals[2 * v + 1] = -dx / long;
    }
    const circle = TAU * (inner + points[2 * at + 1]);
    const number = Math.round(circle / size);
    return { at, radius, balls, number, pitch: circle / number };
  });

  const slice = { count, points: still.points.slice(), normals: still.normals.slice(), leans: new Float64Array(count) };
  const bumps = new Uint8Array(count);
  for (const { balls } of rows) for (const { v } of balls) bumps[v - 1] = bumps[v] = 1;
  const [{ number }] = rows; // the columns follow the beads along the edges, or else those in the middle
  // An even number to a bead: one column in the middle of each, and one between every two.
  const around = 2 * number * Math.ceil((TAU * (inner + ring.thickness)) / (2 * number * apart.beads[detail]) - 1e-9);

  function sliceAt(share) {
    for (const { at, radius, balls, number, pitch } of rows) {
      const turned = (share - TOP) * number;
      const along = (turned - Math.round(turned)) * pitch;
      const lean = along * clamp((pitch / 2 - Math.abs(along)) / soft, 0, 1); // between two beads neither side is nearer
      // The middle of the ball.
      const [cx, cy] = [points[2 * at] - radius * normals[2 * at], points[2 * at + 1] - radius * normals[2 * at + 1]];
      for (const { v, away, depth } of balls) {
        const [x, y] = [2 * v, 2 * v + 1];
        // A half ball: −s/2 + √((s/2)² − r²) at the distance r from its centre.
        const r = Math.sqrt(away * away + along * along);
        const height = Math.max(Math.sqrt(Math.max(radius * radius - r * r, 0)) - radius, -depth);
        const px = slice.points[x] = points[x] + height * normals[x];
        const py = slice.points[y] = points[y] + height * normals[y];
        // Lit as a ball. At its foot the light turns to that of the floor over one cell: a sharper line would show the grid.
        const floor = clamp((r - radius) / soft + 1, 0, 2) / 2;
        const ball = (1 - floor) / (Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy) + along * along) || 1);
        const nx = ball * (px - cx) + floor * still.normals[x];
        const ny = ball * (py - cy) + floor * still.normals[y];
        const nz = ball * lean;
        const long = Math.sqrt(nx * nx + ny * ny + nz * nz);
        slice.normals[x] = nx / long;
        slice.normals[y] = ny / long;
        slice.leans[v] = nz / long;
      }
    }
    return slice;
  }
  return { around, start: around * TOP, bumps, sliceAt };
}
