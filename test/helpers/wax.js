// What the solid for wax has to be beside the ring as designed (design document, section 33, "The three files"), whatever lines
// and beads are on the ring: closed, nowhere through itself, and nowhere thinner. Where the outside and the sides moved it is
// 0.1 mm thicker, and where the text says that something stays it is not. "The lower outside between raised edges moves outward by 0.1 mm like
// the rest of the outside …; only its walls stay" (D214). Held on the cross-sections of both, at places round the ring. A pattern is in no
// file for wax (D153): test/files.test.js.

import assert from 'node:assert/strict';
import { buildBand } from '../../core/band.js';
import { buildOutline, linedOutline } from '../../core/profile.js';
import { reliefOf } from '../../core/relief.js';
import { waxOf } from './files.js';
import { copyOf, withoutBorders } from './library.js';
import { named, rowsOf } from './lines.js';
import { highestOf, lowerAt, plainBand } from './plain.js';
import { checkFollowed, crossingOf, floorsOf, isGrid, reachOf, surveyOf, waysOut } from './solid.js';

export const EXTRA = 0.1; // mm, "0.1 mm extra on the outside and on the two sides for polishing"
const NEAR_LINE = 0.27; // mm beside a wall in which the outside cannot be 0.1 mm further on: its rounding of 0.08, and what 0.1 mm square to a steep dome is sideways

/** What core/band.js turns round: the outline, and the cross-section at a share of the circle. */
function sectionsOf(ring, detail, library) {
  const outline = linedOutline(ring, detail, library);
  const relief = reliefOf(ring, outline, detail, library);
  return { outline, at: (share) => (relief ? relief.sliceAt(share).points.slice() : outline.points) };
}

/** The rows of beads of a ring as rowsOf gives them, and how high the outside lies there, between raised edges too. */
const rowsOn = (subject, { top }) => rowsOf(subject).map((row) => ({ ...row, y: top(row.x) - lowerAt(subject)(row.x) }));

/** How many beads stand round a ring: in the rows along the edges, or else in the one in the middle. */
export function beadsRound(subject, library) {
  const [{ y, size }] = rowsOn(subject, plainBand(subject, library));
  return Math.round((2 * Math.PI * (subject.diameter / 2 + y)) / size);
}

/** Where round the ring its beads are cut: through the one that stands at the top, where two touch, and at a place like any other. */
export const sharesOf = (subject, library) => [0.25, 0.25 + 0.5 / beadsRound(subject, library), 0.8903];

/** The same shapes with points close together, so that a cross-section says more exactly where the metal is. The figures of the shapes are the library's. */
export function closeUp(library) {
  const fine = copyOf(library);
  fine.rules.relief.apart.beads.rest = 0.02;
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
 * How high the outside of the band lies at x once it is "moved outward by 0.1 mm, square to itself": the place on it that comes to x, and how far up that goes.
 * @param {{top: (x: number) => number}} plain from plainBand
 */
export function movedTop({ top }, at) {
  const x = Math.abs(at);
  const steepAt = (from) => (from < 1e-6 ? 0 : (top(from - 1e-6) - top(from + 1e-6)) / 2e-6); // how fast it falls towards the side
  let [low, high] = [Math.max(x - EXTRA, 0), x];
  for (let k = 0; k < 40; k += 1) {
    const from = (low + high) / 2;
    const steep = steepAt(from);
    if (from + (EXTRA * steep) / Math.hypot(1, steep) < x) low = from;
    else high = from;
  }
  return top(low) + EXTRA / Math.hypot(1, steepAt(low));
}

/**
 * What section 33 says of a point of the outline as designed: whether it `moves` by 0.1 mm, `stays`, or neither because it
 * lies where the one goes over into the other.
 */
function rulesOf(subject, library) {
  const { edges, middle } = subject;
  const plain = plainBand(subject, library);
  const { half, inside, inner, outer, upper } = plain;
  const isLow = edges.type === 'step' && edges.level === 'lowered'; // the floor of a lowered step stays, and a raised edge is the plain outside
  const line = half - (edges.type === 'step' ? edges.width : 0);
  // The foot of the wall at a raised edge lies under the part that came out, with the corner of 0.08 mm on it.
  const foot = edges.level === 'raised' ? movedTop(plain, line) - edges.depth + 0.08 : -Infinity;
  const walls = [...(edges.type === 'step' ? [-line, line] : []), ...(middle.type.startsWith('groove') ? middle.at.flatMap((at) => [at - middle.width / 2, at + middle.width / 2]) : [])];
  const inGroove = (x) => middle.type.startsWith('groove') && middle.at.some((at) => Math.abs(x - at) < middle.width / 2 - 1e-6);
  const rows = rowsOn(subject, plain);
  return (x, y, nx, ny) => {
    // The channel of a row. On a rounded edge and on a dome the way out is not straight up: what counts is how far it lies from the middle of the row.
    if (rows.some((row) => Math.hypot(x - row.x, y - row.y) < 0.95 * row.size + 1e-6)) return 'row';
    // The inside, up to where its corner begins.
    if (ny < 0) return Math.abs(x) < half - inner ? 'stays' : null;
    // A side, above what the corner at the inside takes: where the inside comes up steeply, that is more than it was.
    if (Math.abs(x) === half) return isLow || y < inside + inner + EXTRA + 0.03 ? null : 'moves';
    // The floor of a groove or a step with the foot of its walls, and the walls themselves.
    if (Math.abs(Math.abs(x) - line) < 1e-9 && y < foot - 1e-9) return null;
    if (inGroove(x) || (Math.abs(nx) > 1 - 1e-9 && walls.some((wall) => Math.abs(x - wall) < 1e-9))) return 'stays';
    if (isLow && Math.abs(x) > line + 1e-6) return Math.abs(x) < half - Math.max(outer, inner) - 0.01 ? 'stays' : null;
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
  const [ring, cast] = [subject, waxOf(library, subject)].map((one) => sectionsOf(one, detail, library));
  const ruleOf = rulesOf(subject, library);
  const { points, normals, count } = ring.outline;
  const rules = Array.from({ length: count }, (_, v) => ruleOf(points[2 * v], points[2 * v + 1], normals[2 * v], normals[2 * v + 1]));
  // A point of the one lies beside a straight piece of the other by no more than that lies beside the round. At the foot of a bead a
  // rounded edge comes down steeply from the other side, and how deep that narrow V is hangs on where its points lie: twice as far as
  // they lie apart.
  const band = buildOutline(subject, 'rest', library);
  const bead = 2 * library.rules.relief.apart.beads[detail];
  const plain = plainBand(subject, library);
  const rows = rowsOn(subject, plain);
  checkRaised(subject, cast.outline, plain, rows, name);
  const besideBeads = (x, y) => rows.some((row) => Math.hypot(x - row.x, y - row.y) < 0.95 * row.size + EXTRA);
  const [ofRing, round, ofBand] = [ring.outline, cast.outline, band].map((one) => 1e-6 + flatOf(one));
  assert.ok(Math.max(ofRing, round, ofBand) < { rest: 0.012, drag: 0.07 }[detail], `${name} the check would let too much go by`);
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
        assert.ok(Math.abs(beside) < round, `${name} at ${share} the wax lies ${beside} mm beside its place at ${x}, ${y}`);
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

/**
 * Beside a wall the points of the ring as designed cannot say where the wax has to be. So the outline for wax of a ring with raised edges is held by itself: on the edges
 * each of its points lies on the moved outside, and between the walls, but for a groove and the channel of a row, the depth of the edges lower. The walls stand where they stood.
 */
function checkRaised({ width, edges, middle }, { count, points, normals }, plain, rows, name) {
  if (edges.level !== 'raised') return;
  const line = width / 2 - edges.width;
  const walls = [-line, line, ...(middle.type.startsWith('groove') ? middle.at.flatMap((at) => [at - middle.width / 2, at + middle.width / 2]) : [])];
  const inGroove = (x) => middle.type.startsWith('groove') && middle.at.some((at) => Math.abs(x - at) < middle.width / 2);
  let [above, between, upright] = [0, 0, 0];
  for (let v = 0; v < count; v += 1) {
    const [x, y, nx, ny] = [points[2 * v], points[2 * v + 1], normals[2 * v], normals[2 * v + 1]];
    if (Math.abs(nx) > 1 - 1e-9 && walls.some((wall) => Math.abs(x - wall) < 1e-9)) upright += 1;
    // A corner reaches 0.08 mm along the outside as designed, and on a slope that is a little less far from its wall.
    if (ny < 1e-6 || inGroove(x) || walls.some((wall) => Math.abs(x - wall) < 0.09)) continue;
    if (rows.some((row) => Math.abs(x - row.x) < 0.95 * row.size + 1e-6)) continue;
    const isHigh = Math.abs(x) > line;
    const off = y - movedTop(plain, x) + (isHigh ? 0 : edges.depth);
    assert.ok(Math.abs(off) < 1e-6, `${name} the point ${x}, ${y} lies ${off} mm beside the moved outside, ${isHigh ? 'on' : 'between'} the raised edges`);
    if (isHigh) above += 1;
    else between += 1;
  }
  // A light mesh can have three points on an edge, and beside a groove 0.3 mm from the wall none between the two.
  assert.ok(above >= 4 && (between > 0 || middle.type.startsWith('groove')) && upright >= 2 * walls.length, `${name} ${above} points on the edges, ${between} between them and ${upright} on the walls`);
}

/**
 * Holds the mesh of the wax against section 33: "the wax solid measures W + 0.2 and T + 0.1 mm with the same inside diameter",
 * and it passes "the same tests for a closed solid". In the file the triangles follow the feet of the beads: the grid is held first, and then that mesh.
 * @returns {{around: number, along: number, indices: Uint32Array, volume: number}} the mesh as the app has it
 */
export function checkSolid(subject, detail, library) {
  const name = `${named(subject)}, ${detail}, wax:`;
  const wax = waxOf(library, subject);
  const outline = linedOutline(wax, detail, library);
  const grid = buildBand(wax, detail, withoutBorders(library));
  assert.equal(grid.along, outline.count, name);
  assert.ok(isGrid(grid.indices, grid.around, grid.along, reachOf(grid, outline, wax)), `${name} the grid`);
  assert.ok(grid.indices.length / 3 < 1_000_000, `${name} ${grid.indices.length / 3} triangles`);
  const found = checkSize(grid, outline, subject, name, library);
  if (detail === 'drag' || !rowsOf(subject).length) return found;
  const mesh = buildBand(wax, detail, library);
  const floors = floorsOf(outline, rowsOf(subject));
  checkFollowed(mesh, grid, (v) => floors[v], name);
  return checkSize(mesh, outline, subject, name, library);
}

/** That a mesh of the wax has no triangle that is empty or inside out, and measures what it should. */
function checkSize(mesh, outline, subject, name, library) {
  const { around, along, positions, indices, starts } = mesh;
  const { volume, leastArea, turned, box, leastRadius, mostRadius } = surveyOf(positions, indices, waysOut(mesh, outline), along, starts);
  assert.ok(leastArea > 1e-7, `${name} an empty triangle (${leastArea} mm²)`);
  assert.equal(turned, 0, `${name} triangles that are inside out`);
  const near = (value, expected, within, what) => assert.ok(Math.abs(value - expected) <= within, `${name} ${what} ${value}, not ${expected} ± ${within}`);
  near(leastRadius, subject.diameter / 2, 1e-6, 'the inside radius:');
  near(box.min[2], 0, 0, 'below:');
  near(box.max[2], subject.width + 2 * EXTRA, 1e-6, 'its width:');
  const outer = subject.diameter / 2 + subject.thickness + EXTRA;
  assert.ok(mostRadius <= outer + 1e-6, `${name} ${mostRadius} is more than ${outer}`);
  // A groove in the middle of a dome takes its highest place away, and raised edges cut it lower. A corner reaches 0.08 mm along the outside as designed, so for wax a little more.
  const plain = plainBand(subject, library);
  const [least, most] = highestOf(subject, (x) => movedTop(plain, x), 0.09);
  assert.ok(mostRadius >= least - 1e-6 && mostRadius <= most + 1e-6, `${name} its outside radius: ${mostRadius}, not from ${least} to ${most}`);
  return { around, along, indices, volume };
}
