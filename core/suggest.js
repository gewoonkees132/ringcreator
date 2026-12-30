// Suggestions: pure functions that turn a shape and a width into a thickness, recommended
// bands, stops and sentence classes. Every number comes from the library. Everything is worked
// out in whole numbers and rounded once at the end, a half up, so every browser gives the
// same answer (design document, section 15).
//
// What is suggested for a thickness goes by the edges that are chosen as well (section 28, D213):
// `edges` is that choice, and may be left out where there is none.

import { PROFILE_PARTS, findProfile, isRaised } from './library.js';

function profileOf(profileId, library) {
  const profile = findProfile(library, profileId);
  if (!profile) throw new RangeError(`Unknown shape: ${profileId}`);
  return profile;
}

/**
 * Under how many tenths a band with raised edges is thin: `warnLeft` of the thickness has to be left between them, so it is that and how
 * deep they are, rounded down (section 28, D221).
 */
export const raisedTenths = ({ depth }, library) => Math.floor(Math.round((library.rules.thickness.warnLeft + depth) * 1e6) / 1e5);

/**
 * Where a suggested thickness starts, in tenths: with a raised step it takes more, on a band that is wide
 * enough for one. This goes by what is chosen: what is built, core/details.js says, and that stands on this.
 */
function leastTenths(width, library, edges) {
  const { suggestion, fits } = library.rules;
  const raised = isRaised(edges) && Math.round(width * 10) >= Math.round(fits.edges.step.width * 10);
  return raised ? raisedTenths(edges, library) : Math.round(suggestion.min * 10);
}

/** Thickness suggestion in tenths of a millimetre. */
function suggestionTenths(profileId, width, library, edges) {
  const { base, perWidth } = profileOf(profileId, library).thickness;
  const B = Math.round(base * 1000); // thousandths of a millimetre
  const P = Math.round(perWidth * 1000);
  const W10 = Math.round(width * 10);
  const tenths = Math.floor((B * 10 + P * W10 + 500) / 1000); // a half up
  return Math.min(Math.round(library.rules.suggestion.max * 10), Math.max(leastTenths(width, library, edges), tenths));
}

/** Top of the recommended thickness range in tenths. */
function rangeTopTenths(profileId, width, library, edges) {
  const { max, rangeAbove } = library.rules.suggestion;
  return Math.min(Math.round(max * 10), suggestionTenths(profileId, width, library, edges) + Math.round(rangeAbove * 10));
}

/**
 * The suggested thickness for a shape and width.
 * @param {string} profileId shape id, such as 'court'
 * @param {number} width mm
 * @param {object} [edges] the choice for the edges, as the design holds it
 * @returns {number} mm, on the 0.1 step
 */
export function suggestThickness(profileId, width, library, edges) {
  return suggestionTenths(profileId, width, library, edges) / 10;
}

/**
 * The recommended thickness range for a shape and width.
 * @param {number} [from] mm, where it begins: `wearsWellFrom` in core/rules.js. Left out, as on a band with room for all that was chosen
 * @returns {{min: number, max: number}} mm
 */
export function recommendedThickness(profileId, width, library, edges, from = leastTenths(width, library, edges) / 10) {
  return { min: from, max: rangeTopTenths(profileId, width, library, edges) / 10 };
}

/**
 * The three named stops under the thickness slider, rising. A stop that falls on the same
 * value as the suggestion is left out; the suggestion is Comfortable.
 * @param {number} [from] mm, where the recommended range begins
 * @returns {{id: 'slim'|'comfortable'|'substantial', value: number}[]}
 */
export function thicknessStops(profileId, width, library, edges, from) {
  const low = Math.round(recommendedThickness(profileId, width, library, edges, from).min * 10);
  const mid = suggestionTenths(profileId, width, library, edges);
  const high = rangeTopTenths(profileId, width, library, edges);
  const stops = [];
  if (low !== mid) stops.push({ id: 'slim', value: low / 10 });
  stops.push({ id: 'comfortable', value: mid / 10 });
  if (high !== mid) stops.push({ id: 'substantial', value: high / 10 });
  return stops;
}

/**
 * The recommended width band, the same for every ring.
 * @returns {{min: number, max: number}} mm
 */
export function recommendedWidth(library) {
  const { min, max } = library.rules.width.recommended;
  return { min, max };
}

/** factor (hundredths) times diameter (hundredths of mm), in whole steps, a half up. */
function stepsOfFactor(factor, diameter, library) {
  const F100 = Math.round(factor * 100);
  const D100 = Math.round(diameter * 100);
  const S10 = Math.round(library.rules.widthForSize.step * 10);
  // value in 1e-4 mm is F100 * D100; one step is S10 * 1000 of them
  return Math.floor((F100 * D100 + (S10 * 1000) / 2) / (S10 * 1000));
}

/**
 * The recommended width band for a ring of this inside diameter.
 * @param {number} diameter mm
 * @returns {{min: number, max: number}} mm
 */
export function recommendedWidthForSize(diameter, library) {
  const { min, max, step } = library.rules.widthForSize;
  const S10 = Math.round(step * 10);
  return {
    min: (stepsOfFactor(min, diameter, library) * S10) / 10,
    max: (stepsOfFactor(max, diameter, library) * S10) / 10,
  };
}

/**
 * The width that gives the same look on a ring of another size.
 * @returns {number} mm, on the step of rules.sameLook, within the width range
 */
export function sameLookWidth(width, diameterFrom, diameterTo, library) {
  const W10 = Math.round(width * 10);
  const from = Math.round(diameterFrom * 100);
  const to = Math.round(diameterTo * 100);
  const S10 = Math.round(library.rules.sameLook.step * 10);
  // width / step = W10 * to / (S10 * from); one division, a half up
  const steps = Math.floor((2 * W10 * to + S10 * from) / (2 * S10 * from));
  const tenths = steps * S10;
  const { min, max } = library.rules.width;
  return Math.min(Math.round(max * 10), Math.max(Math.round(min * 10), tenths)) / 10;
}

/**
 * The width to offer a ring for the same look as the other one (section 3.5, D79).
 * @param {{width: number, diameter: number}} ring the ring in hand
 * @param {{width: number, diameter: number}} other
 * @returns {{width: number, hand: 'larger'|'smaller'} | null} null where the sizes are the
 *   same or the ring has that width already
 */
export function sameLookOffer(ring, other, library) {
  if (ring.diameter === other.diameter) return null;
  const width = sameLookWidth(other.width, other.diameter, ring.diameter, library);
  return width === ring.width ? null : { width, hand: ring.diameter > other.diameter ? 'larger' : 'smaller' };
}

/**
 * The recommended band on a fine-tuning slider.
 * @param {'dome'|'inside'|'edge'} part
 * @returns {{min: number, max: number} | null} null when the shape does not use the slider
 */
export function recommendedTuning(profileId, part, library) {
  const profile = profileOf(profileId, library);
  if (!PROFILE_PARTS.includes(part)) throw new RangeError(`Unknown slider: ${part}`);
  const slider = profile[part];
  if (slider === null) return null;
  const lo = Math.round(slider.min * 100);
  const hi = Math.round(slider.max * 100);
  const std = Math.round(slider.standard * 100);
  const share = Math.round(library.rules.tuning.recommendedShare * 100);
  const delta = Math.floor(((hi - lo) * share + 50) / 100); // hundredths, a half up
  return { min: Math.max(lo, std - delta) / 100, max: Math.min(hi, std + delta) / 100 };
}

/**
 * Where a curve stops growing, so that a slider beyond this step changes nothing. No curve
 * but the ridge is higher than half the width (section 3.2, D99), and a dome and a ridge
 * leave the band its least side (section 33, D112).
 * @param {{profile: object, width: number, thickness: number}} ring
 * @param {'dome'|'inside'|'edge'} part
 * @returns {{value: number, why: 'narrow'|'thin'} | null} the first step that reaches the cap,
 *   which may lie under the slider's lowest value, and what the band is too small in; null
 *   when the whole slider can be used
 */
export function tuningCap(ring, part, library) {
  const profile = profileOf(ring.profile.type, library);
  const slider = profile[part];
  if (slider === null || part === 'edge') return null;
  // In thousandths of a millimetre. A hundredth of the thickness is as many as it has tenths.
  const share = Math.round(ring.thickness * 10);
  const half = 50 * Math.round(ring.width * 10);
  const inside = Math.min(Math.round(ring.profile.inside * 100) * share, half);
  const narrow = part === 'dome' && profile.outside === 'ridge' ? Infinity : half;
  const thin = part === 'dome' ? 100 * share - inside - Math.round(library.rules.side.least * 1000) : Infinity;
  const cap = Math.ceil(Math.min(narrow, thin) / share);
  return cap < Math.round(slider.max * 100) ? { value: cap / 100, why: thin < narrow ? 'thin' : 'narrow' } : null;
}

/**
 * @returns {'narrow'|'medium'|'wide'}
 */
export function widthClass(width, library) {
  const W10 = Math.round(width * 10);
  const { mediumFrom, wideFrom } = library.rules.widthClasses;
  if (W10 >= Math.round(wideFrom * 10)) return 'wide';
  if (W10 >= Math.round(mediumFrom * 10)) return 'medium';
  return 'narrow';
}

/**
 * @returns {'light'|'balanced'|'solid'} against the suggestion for this shape and width
 */
export function thicknessClass(thickness, profileId, width, library, edges) {
  const diff = Math.round(thickness * 10) - suggestionTenths(profileId, width, library, edges);
  const { lightUnder, solidOver } = library.rules.thicknessClasses;
  if (diff <= -Math.round(lightUnder * 10)) return 'light';
  if (diff >= Math.round(solidOver * 10)) return 'solid';
  return 'balanced';
}
