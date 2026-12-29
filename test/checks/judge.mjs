// What is wrong with the 3D file of a ring, read from its bytes alone and held against what the design document
// says of it (sections 16, 20 and 33).

import { isWhole } from '../helpers/solid.js';
import { radiiOf, volumeOf } from './section.mjs';

const HEAD = 84; // bytes before the first triangle
const EACH = 50; // bytes of a triangle
const MOST = 1_000_000; // triangles, "every ring the app can make stays under 1,000,000 triangles and 50 MB"
const FLOAT = 2e-6; // mm: what a number of 32 bits can be beside the real one, at 15 mm
const CUTS = 20; // places along the finger where the file is cut across
const SIDE = 0.06; // mm from the side, where the rounded edge falls too steeply to say how high it is
const BESIDE = 0.01; // mm: what M2 held its walls to. Without the curves in the corners of a line it is at most 0.007
const LEFT = 0.8; // mm: "at least 0.8 mm of metal stays under the middle that is cut lower" (D213)
const NEARBY = Array.from({ length: 41 }, (_, k) => (k - 20) * 0.0005); // mm to either side of a place
const MINUS = 0x80000000; // −0, which is 0
const EMPTY = 1e-7; // mm²: a triangle smaller than this is none

/** The triangles of a binary STL as a mesh: corners with exactly the same three numbers are one point. */
export function readSolid(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = bytes.length >= HEAD ? view.getUint32(80, true) : 0;
  if (!count || bytes.length !== HEAD + EACH * count) return null;
  const room = 2 ** Math.ceil(Math.log2(4 * count));
  const slots = new Int32Array(room).fill(-1);
  const indices = new Uint32Array(3 * count);
  const bits = new Uint32Array(9 * count);
  let points = 0;
  for (let k = 0; k < 3 * count; k += 1) {
    const at = HEAD + EACH * Math.floor(k / 3) + 12 * (1 + (k % 3));
    let [x, y, z] = [view.getUint32(at, true), view.getUint32(at + 4, true), view.getUint32(at + 8, true)];
    if (x === MINUS) x = 0;
    if (y === MINUS) y = 0;
    if (z === MINUS) z = 0;
    let hash = Math.imul(x, 0x9E3779B1) ^ Math.imul(y, 0x85EBCA77) ^ Math.imul(z, 0xC2B2AE3D);
    hash = Math.imul(hash ^ (hash >>> 15), 0x2C1B3C6D);
    let slot = (hash ^ (hash >>> 13)) & (room - 1);
    let p;
    while ((p = slots[slot]) >= 0 && (bits[3 * p] !== x || bits[3 * p + 1] !== y || bits[3 * p + 2] !== z)) slot = (slot + 1) & (room - 1);
    if (p < 0) {
      p = slots[slot] = points;
      bits[3 * p] = x;
      bits[3 * p + 1] = y;
      bits[3 * p + 2] = z;
      points += 1;
    }
    indices[k] = p;
  }
  return { count, points, indices, positions: new Float32Array(bits.buffer, 0, 3 * points) };
}

/** The way every triangle looks, with its length: twice its area. */
function facesOf({ count, indices, positions }) {
  const faces = new Float64Array(3 * count);
  for (let t = 0; t < count; t += 1) {
    const [a, b, c] = [3 * indices[3 * t], 3 * indices[3 * t + 1], 3 * indices[3 * t + 2]];
    const [ux, uy, uz] = [positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]];
    const [vx, vy, vz] = [positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]];
    faces[3 * t] = uy * vz - uz * vy;
    faces[3 * t + 1] = uz * vx - ux * vz;
    faces[3 * t + 2] = ux * vy - uy * vx;
  }
  return faces;
}

/**
 * The file cut across at these heights: per height the pieces of straight line between metal and air, as [ax, ay, bx, by, …].
 * @param {number[]} heights from low to high; none may be that of a point
 */
export function sectionsOf({ count, indices, positions }, heights) {
  const sections = heights.map(() => []);
  for (let t = 0; t < count; t += 1) {
    const corners = [3 * indices[3 * t], 3 * indices[3 * t + 1], 3 * indices[3 * t + 2]];
    const [za, zb, zc] = [positions[corners[0] + 2], positions[corners[1] + 2], positions[corners[2] + 2]];
    const [low, high] = [Math.min(za, zb, zc), Math.max(za, zb, zc)];
    for (let n = 0; n < heights.length && heights[n] < high; n += 1) {
      if (heights[n] <= low) continue;
      for (let k = 0; k < 3; k += 1) {
        const [p, q] = [corners[k], corners[(k + 1) % 3]];
        const [from, to] = [positions[p + 2] - heights[n], positions[q + 2] - heights[n]];
        if (from * to > 0) continue;
        const share = from / (from - to);
        sections[n].push(positions[p] + share * (positions[q] - positions[p]), positions[p + 1] + share * (positions[q + 1] - positions[p + 1]));
      }
    }
  }
  return sections;
}

/** Where the cross-sections of a file lie furthest beside those of the document. */
function besideOf(solid, ring, library) {
  const { half, at } = radiiOf(ring, library);
  // Never at the height of a point: those lie at whole ten-thousandths.
  const places = Array.from({ length: CUTS }, (_, n) => (half - SIDE) * Math.cos((Math.PI * (CUTS - n - 0.5)) / CUTS) + 0.0000371);
  const sections = sectionsOf(solid, places.map((x) => x + half));
  let worst = { off: 0 };
  sections.forEach((points, n) => {
    const offAt = (x, far) => { const { inside, outside } = at(x); return Math.min(...[inside, outside].map(([from, to]) => Math.max(from - far, far - to, 0))); };
    for (let k = 0; k < points.length; k += 2) {
      const far = Math.sqrt(points[k] ** 2 + points[k + 1] ** 2);
      let off = offAt(places[n], far);
      // Straight up the way can be long where the outside falls steeply. What counts is how near its place the metal ends.
      if (off > BESIDE) off = Math.min(off, ...NEARBY.map((dx) => Math.hypot(dx, offAt(places[n] + dx, far))));
      if (off > worst.off) worst = { off, x: places[n] };
    }
  });
  return worst;
}

/** The least metal a file has between raised edges, straight down, under whatever is cut into the lower outside there. */
function leastBetween(solid, ring, library) {
  const { half, at } = radiiOf(ring, library);
  const line = ring.width / 2 - ring.edges.width - 0.09; // the corner at the foot of a wall adds a little
  const places = Array.from({ length: CUTS }, (_, n) => line * Math.cos((Math.PI * (CUTS - n - 0.5)) / CUTS) + 0.0000371);
  let least = Infinity;
  sectionsOf(solid, places.map((x) => x + half)).forEach((points, n) => {
    const inside = at(places[n]).inside[0];
    for (let k = 0; k < points.length; k += 2) {
      const metal = Math.sqrt(points[k] ** 2 + points[k + 1] ** 2) - inside;
      if (metal > LEFT / 4) least = Math.min(least, metal); // all else is the inside itself
    }
  });
  return least;
}

/**
 * @param {Uint8Array} bytes the file
 * @param {object} ring what it should hold, from `fileRing` of core/files.js, with every place named
 * @returns {{faults: string[], measured: object}} no faults when all is well
 */
export function judge(bytes, ring, library) {
  const { width, thickness, diameter, extra = 0 } = ring;
  const solid = readSolid(bytes);
  if (!solid) return { faults: ['it is no whole STL file'], measured: {} };
  const faults = [];
  const { count, points, indices, positions } = solid;
  if (count >= MOST) faults.push(`${count} triangles, of at most ${MOST}`);
  if (!isWhole(indices, points)) return { faults: [...faults, 'it is not one closed piece'], measured: { count } };
  if (points !== count / 2) faults.push(`it has ${1 - (points - count / 2) / 2} holes, not 1`); // points − sides + triangles is 0 with one hole

  const faces = facesOf(solid);
  let [six, small] = [0, Infinity];
  for (let t = 0; t < count; t += 1) {
    const a = 3 * indices[3 * t];
    six += positions[a] * faces[3 * t] + positions[a + 1] * faces[3 * t + 1] + positions[a + 2] * faces[3 * t + 2];
    small = Math.min(small, Math.hypot(faces[3 * t], faces[3 * t + 1], faces[3 * t + 2]) / 2);
  }
  if (!(small > EMPTY)) faults.push(`an empty triangle, of ${small} mm²`);

  let [low, high, near, far] = [Infinity, -Infinity, Infinity, 0];
  for (let p = 0; p < 3 * points; p += 3) {
    const out = Math.sqrt(positions[p] ** 2 + positions[p + 1] ** 2);
    [low, high, near, far] = [Math.min(low, positions[p + 2]), Math.max(high, positions[p + 2]), Math.min(near, out), Math.max(far, out)];
  }
  const is = (what, value, wanted) => { if (!(Math.abs(value - wanted) <= FLOAT)) faults.push(`${what} is ${value} mm, not ${wanted}`); };
  is('the lower side', low, 0);
  is('the width', high, width + 2 * extra);
  is('the inside', 2 * near, diameter);
  const outer = diameter / 2 + thickness + extra;
  if (!(far <= outer + FLOAT)) faults.push(`it stands ${far - outer} mm above the plain band`);
  const volume = volumeOf(ring, library);
  const beside = besideOf(solid, ring, library);
  if (!(beside.off <= BESIDE)) faults.push(`its outline lies ${beside.off.toFixed(4)} mm beside its place, ${beside.x.toFixed(2)} mm from the middle`);
  if (ring.edges.level === 'raised') {
    const metal = leastBetween(solid, ring, library);
    if (!(metal >= LEFT - BESIDE)) faults.push(`only ${metal.toFixed(3)} mm of metal is left between its raised edges`);
  }
  const measured = { count, small, volume: six / 6, beside: beside.off };
  if (!(measured.volume >= volume.least && measured.volume <= volume.most)) faults.push(`its volume is ${measured.volume.toFixed(3)} mm³, not between ${volume.least.toFixed(3)} and ${volume.most.toFixed(3)}`);
  return { faults, measured };
}
