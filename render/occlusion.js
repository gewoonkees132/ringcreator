// The one-tent experiment (design document, section 17, "Light"): "r188 can darken
// reflections where the ring faces itself, through an occlusion map. The build makes the
// review pictures both ways, with the two tents and with one neutral tent plus that
// darkening, and the owner decides at the M1 review." This file is that darkening. It is
// used only when the page is opened with ?light=one-tent; the review decides whether it
// stays or goes.
//
// How much of its surroundings a point of the ring sees is worked out per point of the
// mesh and handed to three.js as the point's place on a map that runs from black to white.

import { DataTexture, LinearFilter, RedFormat, UnsignedByteType } from '../vendor/three-r188/three.module.js';

/** The map: a strip that is as light as its place across, so a point's place is its value. */
export function createOcclusionMap() {
  const size = 256;
  const data = new Uint8Array(size);
  for (let at = 0; at < size; at++) data[at] = at;
  const map = new DataTexture(data, size, 1, RedFormat, UnsignedByteType);
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/**
 * The share of what a point on the inside of a tube sees that lies beyond the end of the
 * tube, a distance `along` away, weighted by the cosine: the view factor of a small piece
 * of a cylinder's wall to the disc that closes it.
 */
function open(along, diameter) {
  const z = Math.max(0, along) / diameter;
  return (z * z + 0.5) / Math.sqrt(z * z + 1) - z;
}

/**
 * How open every point of a mesh is: 1 on the outside of the ring, less on the inside,
 * where the ring faces itself across the finger's hole, and least in the middle of the band.
 * @param {{positions: Float32Array, normals: Float32Array}} mesh from the core: the ring's
 *   axis is z and the band runs from z = 0 to its width
 * @param {{width: number, diameter: number}} ring
 * @param {number} strength 1 is the darkening as worked out; more is darker, 0 is none
 * @returns {Float32Array} two numbers per point: its place on the occlusion map
 */
export function occlusionOf(mesh, ring, strength) {
  const { positions, normals } = mesh;
  const count = positions.length / 3;
  const places = new Float32Array(2 * count);
  for (let point = 0; point < count; point++) {
    const x = positions[3 * point];
    const y = positions[3 * point + 1];
    const z = positions[3 * point + 2];
    const radius = Math.hypot(x, y) || 1;
    // How squarely the surface faces the middle of the hole.
    const inward = Math.max(0, -(normals[3 * point] * x + normals[3 * point + 1] * y) / radius);
    const hidden = 1 - open(z, ring.diameter) - open(ring.width - z, ring.diameter);
    // Half a texel in from both ends, so the strip's edges do not bleed.
    const value = Math.min(1, Math.max(0, 1 - strength * inward * hidden));
    places[2 * point] = (value * 255 + 0.5) / 256;
    places[2 * point + 1] = 0.5;
  }
  return places;
}
