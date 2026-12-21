// Measuring a ring: its exact volume, and the sizes that the drawings show (design
// document, section 16 "Weight" and section 3.2 "On the drawing").

import { TAU } from './math.js';
import { buildOutline } from './profile.js';

/**
 * The area of an outline that runs anticlockwise.
 * @param {{count: number, points: ArrayLike<number>}} outline x, y per point
 * @returns {number} mm²
 */
export function outlineArea({ count, points }) {
  let twice = 0;
  for (let index = 0; index < count; index++) {
    const next = (index + 1) % count;
    twice += points[2 * index] * points[2 * next + 1] - points[2 * next] * points[2 * index + 1];
  }
  return twice / 2;
}

/**
 * The exact volume of an outline turned round the axis: the area of the polygon × 2π × the
 * distance of its area centroid from the axis. The centroid is the polygon's, not the mean
 * of its points.
 * @param {{count: number, points: ArrayLike<number>}} outline y is measured from the inside radius
 * @param {number} diameter the smallest inside diameter in millimetres
 * @returns {number} mm³
 */
export function outlineVolume({ count, points }, diameter) {
  let twiceArea = 0;
  let sixMoment = 0; // six times the area times the height of the centroid
  for (let index = 0; index < count; index++) {
    const next = (index + 1) % count;
    const cross = points[2 * index] * points[2 * next + 1] - points[2 * next] * points[2 * index + 1];
    twiceArea += cross;
    sixMoment += (points[2 * index + 1] + points[2 * next + 1]) * cross;
  }
  // area × (D/2 + centroid) = area × D/2 + moment
  return TAU * ((twiceArea / 2) * (diameter / 2) + sixMoment / 6);
}

/**
 * The volume of a ring. Always that of the 96-point outline, so the weight and the price
 * never depend on how fine the picture's mesh is.
 * @param {import('./profile.js').Ring} ring
 * @returns {number} mm³; core/price.js turns it into grams
 */
export function ringVolume(ring, library) {
  return outlineVolume(buildOutline(ring, 'rest', library), ring.diameter);
}

/**
 * The sizes of the band as built, in millimetres, for the drawings.
 * @param {import('./profile.js').Ring} ring
 * @returns {{width: number, thickness: number, dome: number, side: number, inside: number, rounding: number, ridge: boolean}}
 *   `dome` is the height of the outside curve, or of the ridge where `ridge` is true; `side`
 *   the band's side between the two curves; `inside` the rise of the inside curve;
 *   `rounding` the R of the drawing: how far each edge is rounded, the largest of the four
 */
export function ringSizes(ring, library) {
  const { shape, rounding } = buildOutline(ring, 'rest', library);
  return {
    width: shape.width,
    thickness: shape.thickness,
    dome: shape.dome,
    side: shape.thickness - shape.dome - shape.inside,
    inside: shape.inside,
    rounding: Math.max(...rounding),
    ridge: shape.outside === 'ridge',
  };
}
