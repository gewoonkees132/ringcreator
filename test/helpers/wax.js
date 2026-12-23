// What the solid for wax has to be beside the ring as designed (design document, section 33, "The three files"), whatever is
// on the ring: closed, nowhere through itself, and nowhere thinner. Where the outside and the sides moved it is 0.1 mm thicker,
// and where the text says that something stays it is not. Held on the cross-sections of both, at places round the ring.

import assert from 'node:assert/strict';
import { buildBand } from '../../core/band.js';
import { buildOutline, linedOutline } from '../../core/profile.js';
import { reliefOf } from '../../core/relief.js';
import { waxOf } from './files.js';
import { copyOf } from './library.js';
import { NONE, beads, bevel, groove, grooves, named, ringWith, shapesOf, step, tunings } from './lines.js';
import { plainBand } from './plain.js';
import { crossingOf, isGrid, reachOf, surveyOf } from './solid.js';

export const EXTRA = 0.1; // mm, "0.1 mm extra on the outside and on the two sides for polishing"
const NEAR_LINE = 0.27; // mm beside a wall in which the outside cannot be 0.1 mm further on: its rounding of 0.08, and what 0.1 mm square to a steep dome is sideways

/** What core/band.js turns round: the outline, and the cross-section at a share of the circle. */
function sectionsOf(ring, detail, library) {
  const outline = linedOutline(ring, detail, library);
  const relief = reliefOf(ring, outline, detail, library);
  return { outline, at: (share) => (relief ? relief.sliceAt(share).points.slice() : outline.points) };
}

/** The rows of beads of a ring: how far from the middle of the band each lies, and how wide its beads are. */
const rowsOf = ({ width, edges, middle }) => [
  ...(edges.type === 'beads' ? [1, -1].map((side) => ({ x: side * (width / 2 - 0.17 - edges.size / 2), size: edges.size })) : []),
  ...(middle.type === 'beads' ? [{ x: 0, size: middle.size }] : []),
];

/** Where round the ring two beads touch: half a bead past the one that stands at the top. For the row along the edges, or else the one in the middle. */
function betweenBeads(subject, library) {
  const [{ x, size }] = rowsOf(subject);
  const round = 2 * Math.PI * (subject.diameter / 2 + plainBand(subject, library).top(x));
  return 0.25 + 0.5 / Math.round(round / size);
}

/** Where round the ring its relief is cut: through the bead that stands at the top, where two beads touch, and at a place like any other. */
export const sharesOf = (subject, library) => [0.25, rowsOf(subject).length ? betweenBeads(subject, library) : 0.4127, 0.8903];

/** The same shapes with points close together, so that a cross-section says more exactly where the metal is. The figures of the shapes are the library's. */
export function closeUp(library) {
  const fine = copyOf(library);
  fine.rules.relief.apart.beads.rest = 0.02;
  fine.rules.relief.apart.hammered.rest = 0.04;
  return fine;
}

/** Between two of its points an outline goes straight on. How far that lies beside the round, going by how much it turns there: at the most this, and a tenth for a curve that is not a circle. */
function flatOf({ count, points, normals }) {
  let most = 0;
  for (let v = 0; v < count; v += 1) {
    const w = (v + 1) % count;
    const long = Math.hypot(points[2 * v] - points[2 * w], points[2 * v + 1] - points[2 * w + 1]);
    const turn = Math.acos(Math.min(1, normals[2 * v] * normals[2 * w] + normals[2 * v + 1] * normals[2 * w + 1]));
    most = Math.max(most, (1.1 * long * Math.tan(turn / 2)) / 4);
  }
  return most;
}

/** How far a place lies from the nearest side of a closed line of points: positive within, negative outside. */
export function depthIn(points, x, y) {
  let nearest = Infinity;
  let isInside = false;
  let ax = points[points.length - 2];
  let ay = points[points.length - 1];
  for (let k = 0; k < points.length; k += 2) { // without a list per side: this runs hundreds of millions of times
    const bx = points[k];
    const by = points[k + 1];
    if ((ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) isInside = !isInside;
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    const ex = ax + t * dx - x;
    const ey = ay + t * dy - y;
    nearest = Math.min(nearest, ex * ex + ey * ey);
    ax = bx;
    ay = by;
  }
  return (isInside ? 1 : -1) * Math.sqrt(nearest);
}

/**
 * What section 33 says of a point of the outline as designed: whether it `moves` by 0.1 mm, `stays`, or neither because it
 * lies where the one goes over into the other.
 */
function rulesOf(subject, library) {
  const { edges, middle } = subject;
  const { half, inside, inner, outer, upper, top } = plainBand(subject, library);
  const line = half - (edges.type === 'step' ? edges.width : 0);
  const walls = [...(edges.type === 'step' ? [-line, line] : []), ...(middle.type.startsWith('groove') ? middle.at.flatMap((at) => [at - middle.width / 2, at + middle.width / 2]) : [])];
  const inGroove = (x) => middle.type.startsWith('groove') && middle.at.some((at) => Math.abs(x - at) < middle.width / 2 - 1e-6);
  const rows = rowsOf(subject);
  return (x, y, nx, ny) => {
    // The channel of a row. On a rounded edge and on a dome the way out is not straight up: what counts is how far it lies from the middle of the row.
    if (rows.some((row) => Math.hypot(x - row.x, y - top(row.x)) < 0.95 * row.size + 1e-6)) return 'row';
    // The inside, up to where its corner begins.
    if (ny < 0) return Math.abs(x) < half - inner ? 'stays' : null;
    // A side, above what the corner at the inside takes: where the inside comes up steeply, that is more than it was.
    if (Math.abs(x) === half) return edges.type === 'step' || y < inside + inner + EXTRA + 0.03 ? null : 'moves';
    // The floor of a groove or a step with the foot of its walls, and the walls themselves.
    if (inGroove(x) || (Math.abs(nx) > 1 - 1e-9 && walls.some((wall) => Math.abs(x - wall) < 1e-9))) return 'stays';
    if (edges.type === 'step' && Math.abs(x) > line + 1e-6) return Math.abs(x) < half - Math.max(outer, inner) - 0.01 ? 'stays' : null;
    if (walls.some((wall) => Math.abs(x - wall) < NEAR_LINE)) return null;
    return y > upper - outer - 1 ? 'moves' : null;
  };
}

/**
 * Holds the cross-sections of the wax against those of the ring as designed.
 * @param {number[]} shares where round the ring, as shares of the circle
 * @returns {{moved: number, stayed: number, heights: number[]}} how many points were held at 0.1 mm and how many at nothing, and
 *   how far up its bead each row was cut, from 0 on the floor to 1 at the top
 */
export function checkSections(subject, detail, shares, library) {
  const name = `${named(subject)}, ${detail}, wax:`;
  const wax = waxOf(library, subject);
  const isDented = wax.surface.type === 'hammered';
  // "Sparkle is left out, so that part is smooth": the wax is then that of the ring without it.
  const smooth = subject.surface.type === 'sparkle' ? { ...subject, surface: { type: 'polished' } } : subject;
  const [ring, cast] = [smooth, wax].map((one) => sectionsOf(one, detail, library));
  const ruleOf = rulesOf(subject, library);
  const { points, normals, count } = ring.outline;
  const rules = Array.from({ length: count }, (_, v) => ruleOf(points[2 * v], points[2 * v + 1], normals[2 * v], normals[2 * v + 1]));
  // A point of the one lies beside a straight piece of the other by no more than that lies beside the round. Across the ridge between
  // two dents that is more: it grows with how far apart the points lie. Where a dent stops at the edge of the band the metal goes straight
  // up, and that wall stands somewhere between two points: as much as they lie apart. At the foot of a bead a rounded edge comes down as
  // steeply from the other side, and how deep that narrow V is hangs on where its points lie: twice as much.
  const band = buildOutline(subject, 'rest', library);
  const { apart } = library.rules.relief;
  const dent = isDented ? 0.35 * apart.hammered[detail] : 0;
  const bead = 2 * apart.beads[detail];
  const { half, outer } = plainBand(subject, library);
  const wallAt = (x) => (isDented && Math.abs(x) > half - outer - apart.hammered[detail] ? apart.hammered[detail] - dent : 0);
  const rows = rowsOf(subject).map((row) => ({ ...row, y: plainBand(subject, library).top(row.x) }));
  const besideBeads = (x, y) => rows.some((row) => Math.hypot(x - row.x, y - row.y) < 0.95 * row.size + EXTRA);
  const [ofRing, round, ofBand] = [ring.outline, cast.outline, band].map((one) => 1e-6 + flatOf(one) + dent);
  assert.ok(Math.max(ofRing, round, ofBand) - dent < { rest: 0.012, drag: 0.07 }[detail], `${name} the check would let too much go by`);
  let [moved, stayed] = [0, 0];
  const heights = [];
  for (const share of shares) {
    const [was, is] = [ring.at(share), cast.at(share)];
    const lines = Array.from({ length: is.length / 2 }, (_, v) => [is[2 * v], is[2 * v + 1], is[(2 * v + 2) % is.length], is[(2 * v + 3) % is.length]]);
    assert.equal(crossingOf(lines), null, `${name} the cross-section at ${share} goes through itself`);
    // A side that goes up, down again and up once more crosses nothing: it lies on itself.
    const back = lines.findIndex(([ax, ay, bx, by], v) => {
      const [, , cx, cy] = lines[(v + 1) % lines.length];
      return (bx - ax) * (cx - bx) + (by - ay) * (cy - by) < -0.9999 * Math.hypot(bx - ax, by - ay) * Math.hypot(cx - bx, cy - by);
    });
    assert.equal(back, -1, `${name} the cross-section at ${share} goes straight back at ${lines[back]?.slice(2)}`);

    // "Beads keep their floor and stand 0.1 mm higher." On the middle line of a row both have a point: the higher it stands in the bead, the
    // further it came out, from nothing on the floor to 0.1 mm at the top.
    ring.outline.beads?.forEach(({ at, size }, k) => {
      const w = cast.outline.beads[k].at;
      const [nx, ny] = [normals[2 * at], normals[2 * at + 1]];
      const above = 1 + ((was[2 * at] - points[2 * at]) * nx + (was[2 * at + 1] - points[2 * at + 1]) * ny) / (size / 2);
      const further = Math.hypot(is[2 * w] - was[2 * at] - EXTRA * above * nx, is[2 * w + 1] - was[2 * at + 1] - EXTRA * above * ny);
      assert.ok(further < 1e-9, `${name} at ${share} row ${k} lies ${further} mm beside its place, ${above} up its bead`);
      heights.push(above);
    });

    for (let v = 0; v < count; v += 1) {
      const [x, y] = [was[2 * v], was[2 * v + 1]];
      const deep = depthIn(is, x, y);
      if (rules[v] === 'row') {
        assert.ok(deep > -round - bead && deep < EXTRA + round, `${name} at ${share} the wax is ${deep} mm thicker at ${x}, ${y}, in a channel`);
        continue;
      }
      assert.ok(deep > -round, `${name} at ${share} the wax is ${-deep} mm thinner at ${x}, ${y}`);
      if (rules[v] === 'stays') {
        assert.ok(deep < round, `${name} at ${share} the wax has ${deep} mm on ${x}, ${y}, which stays`);
        stayed += 1;
      } else if (rules[v] === 'moves') {
        const beside = depthIn(is, x + EXTRA * normals[2 * v], y + EXTRA * normals[2 * v + 1]);
        assert.ok(Math.abs(beside) < round + wallAt(points[2 * v]), `${name} at ${share} the wax lies ${beside} mm beside its place at ${x}, ${y}`);
        moved += 1;
      }
    }
    // And there is nothing where nothing should be: every point of the wax lies on or outside the ring, and nowhere more than 0.1 mm outside its plain band.
    for (let v = 0; v < is.length / 2; v += 1) {
      const [x, y] = [is[2 * v], is[2 * v + 1]];
      const deep = depthIn(was, x, y);
      assert.ok(deep < ofRing + (besideBeads(x, y) ? bead : 0), `${name} at ${share} the point ${x}, ${y} of the wax lies ${deep} mm within the ring`);
      const out = -depthIn(band.points, x, y);
      assert.ok(out < EXTRA + ofBand, `${name} at ${share} the point ${x}, ${y} of the wax lies ${out} mm outside the band`);
    }
  }
  return { moved, stayed, heights };
}

const EDGES = [NONE, bevel(0.5), bevel(1.1), step(0.5), step(1.1), beads(0.4), beads(0.6)];
const MIDDLES = [NONE, groove(0.3, 0.25), groove(1.2, 0.5), grooves(0.3), grooves(1.2), beads(0.4), beads(0.6)];

/** The same for every edge with every middle on every shape, with beads or dents on it: the bands and the fine-tuning by turns. */
export function checkEveryPair(surface, library) {
  const fine = closeUp(library);
  let [count, moved, stayed] = [0, 0, 0];
  const beaded = [];
  for (const type of shapesOf(library)) {
    const ends = [...tunings(library, type)];
    let turn = 0;
    for (const edges of EDGES) {
      for (const middle of MIDDLES) {
        for (const [width, thickness] of [[3.5, 1.6], [4.3, 3], [6.5, 2.4]]) {
          turn += 1;
          const subject = ringWith(library, type, width, thickness, { edges, middle, surface, tuning: ends[turn % ends.length], diameter: turn % 2 ? 14 : 24 });
          const rows = rowsOf(subject).length;
          if (!rows && subject.surface.type !== 'hammered') continue;
          const held = checkSections(subject, 'rest', sharesOf(subject, library).slice(0, turn % 4 === 0 ? 3 : 2), fine);
          count += 1;
          moved += held.moved;
          stayed += held.stayed;
          if (rows) beaded.push([Math.min(...held.heights.slice(0, rows)), held.heights[rows]]);
        }
      }
    }
  }
  assert.ok(moved > 60 * count && stayed > 60 * count, `${count} rings, ${moved} points that moved and ${stayed} that stayed`);
  // The first cut goes over the tops of the beads, and the second between two of them: at the floor, or a hair above it where they stand a little closer than they are wide.
  assert.ok(beaded.length > 200 && beaded.every(([top, foot]) => top > 1 - 1e-9 && foot < 0.1), 'the tops of the beads and the floor between them');
  return count;
}

/**
 * Holds the mesh of the wax against section 33: "the wax solid measures W + 0.2 and T + 0.1 mm with the same inside diameter",
 * and it passes "the same tests for a closed solid".
 * @returns {{around: number, along: number, indices: Uint32Array, volume: number}}
 */
export function checkSolid(subject, detail, library) {
  const name = `${named(subject)}, ${detail}, wax:`;
  const wax = waxOf(library, subject);
  const mesh = buildBand(wax, detail, library);
  const { around, along, positions, indices, start = 0 } = mesh;
  const outline = linedOutline(wax, detail, library);
  const { count, points, normals } = outline;
  assert.equal(along, count, name);
  assert.ok(isGrid(indices, around, along, reachOf(mesh, outline, wax)), `${name} the grid`);
  assert.ok(indices.length / 3 < 1_000_000, `${name} ${indices.length / 3} triangles`);

  // Which way is out at every point: square to the outline before beads and dents. On a Ridge the points beside the middle go down at a slant.
  const isFan = subject.profile.type === 'knife-edge' && wax.surface.type === 'hammered';
  const away = new Float32Array(3 * around * along);
  for (let u = 0; u < around; u += 1) {
    const theta = (2 * Math.PI * (start + u)) / around;
    const [cos, sin] = [Math.cos(theta), Math.sin(theta)];
    for (let v = 0; v < along; v += 1) {
      const p = 3 * (u * along + v);
      let [nx, ny] = [normals[2 * v], normals[2 * v + 1]];
      if (isFan && ny > 0.3 && Math.abs(points[2 * v]) < subject.width / 2) {
        const far = Math.hypot(positions[p], positions[p + 1]) - subject.diameter / 2;
        const [dx, dy] = [points[2 * v] - (positions[p + 2] - subject.width / 2 - EXTRA), points[2 * v + 1] - far];
        if (Math.hypot(dx, dy) > 1e-3) [nx, ny] = [dx, dy];
      }
      away[p] = ny * cos;
      away[p + 1] = ny * sin;
      away[p + 2] = nx;
    }
  }
  const { volume, leastArea, turned, box, leastRadius, mostRadius } = surveyOf(positions, indices, away, along);
  assert.ok(leastArea > 1e-7, `${name} an empty triangle (${leastArea} mm²)`);
  assert.equal(turned, 0, `${name} triangles that are inside out`);
  const near = (value, expected, within, what) => assert.ok(Math.abs(value - expected) <= within, `${name} ${what} ${value}, not ${expected} ± ${within}`);
  near(leastRadius, subject.diameter / 2, 1e-6, 'the inside radius:');
  near(box.min[2], 0, 0, 'below:');
  near(box.max[2], subject.width + 2 * EXTRA, 1e-6, 'its width:');
  const outer = subject.diameter / 2 + subject.thickness + EXTRA;
  assert.ok(mostRadius <= outer + 1e-6, `${name} ${mostRadius} is more than ${outer}`);
  // A groove in the middle of a dome takes its highest place away, and so does a dent on a narrow band.
  const isWhole = wax.surface.type !== 'hammered' && (!subject.middle.type.startsWith('groove') || subject.middle.at.every((at) => Math.abs(at) > subject.middle.width / 2 + 0.09));
  if (isWhole) near(mostRadius, outer, 1e-6, 'its outside radius:');
  return { around, along, indices, volume };
}
