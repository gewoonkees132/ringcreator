// Price: the metal value and the weight of a ring (design document, sections 7 and 19).
// Pure: the library and the prices are passed in.

import { findMetal } from './library.js';

/** The counted metals in the order the sentence names them: gold, palladium, platinum, silver. */
export const COUNTED_ORDER = ['au', 'pd', 'pt', 'ag'];

const roundHalfUp = (x) => Math.floor(x + 0.5);

function metalOf(metalId, library) {
  const metal = findMetal(library, metalId);
  if (!metal) throw new RangeError(`Unknown metal: ${metalId}`);
  return metal;
}

/**
 * The weight of a volume in this metal, not rounded.
 * @param {number} volume mm³
 * @returns {number} grams
 */
export function weightOf(volume, metalId, library) {
  return (volume / 1000) * metalOf(metalId, library).density;
}

/**
 * The metal value with VAT: the sum over the counted metals of grams × share × price per gram,
 * × (1 + margin) × (1 + VAT). Not rounded.
 * @param {number} grams the weight before rounding
 * @param {{perGram: Object<string, number>}} prices
 * @returns {number} euros
 */
export function metalValue(grams, metalId, prices, library) {
  const { shares } = metalOf(metalId, library);
  let sum = 0;
  for (const symbol of COUNTED_ORDER) {
    if (shares[symbol]) sum += grams * shares[symbol] * prices.perGram[symbol];
  }
  return sum * (1 + library.priceConfig.margin) * (1 + library.priceConfig.vat);
}

/**
 * The value as shown (D98): the step is chosen by the value before rounding, a half goes up,
 * and the result is never less than the least value.
 * @returns {number} euros
 */
export function roundValue(euros, library) {
  const { rounding, least } = library.rules.value;
  const band = rounding.find((row) => euros >= row.from) ?? rounding[rounding.length - 1];
  const step = band.to;
  return Math.max(least, roundHalfUp(euros / step) * step);
}

/** @returns {number} grams to the step of the rules (0.1), a half going up */
export function roundWeight(grams, library) {
  const tenths = Math.round(1 / library.rules.weight.step);
  return roundHalfUp(grams * tenths) / tenths;
}

/**
 * Weight and value of one or two rings, rounded for display. The value is worked out from the
 * weight before rounding; the totals are sums of the rounded figures.
 * @param {{volume: number, metal: string}[]} rings
 * @returns {{rings: {weight: number, value: number}[], weight: number, value: number}}
 */
export function priceRings(rings, prices, library) {
  const tenths = Math.round(1 / library.rules.weight.step);
  const out = rings.map(({ volume, metal }) => {
    const grams = weightOf(volume, metal, library);
    return {
      weight: roundWeight(grams, library),
      value: roundValue(metalValue(grams, metal, prices, library), library),
    };
  });
  const weightSum = out.reduce((sum, ring) => sum + Math.round(ring.weight * tenths), 0);
  return {
    rings: out,
    weight: weightSum / tenths,
    value: out.reduce((sum, ring) => sum + ring.value, 0),
  };
}

/**
 * The counted metals of these metals taken together, each once, in the order gold, palladium,
 * platinum, silver.
 * @param {string[]} metalIds
 * @returns {string[]} a subset of ['au', 'pd', 'pt', 'ag']
 */
export function countedMetals(metalIds, library) {
  const found = new Set();
  for (const id of metalIds) {
    for (const symbol of Object.keys(metalOf(id, library).shares)) found.add(symbol);
  }
  return COUNTED_ORDER.filter((symbol) => found.has(symbol));
}

// ── A set of prices (section 19) ────────────────────────────────────────────

/** A moment in UTC as the sets carry it, "2026-12-21T06:10:00Z": as text, the later is the greater. */
const MOMENT = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\dZ$/;

/**
 * A set of prices as it came in, from the Worker or from a store: exactly the form of section
 * 19, or null. A price is never repaired: a set is right as a whole or it is not used.
 * @param {unknown} input
 * @returns {{version: 1, date: string, currency: 'EUR', perGram: Object<string, number>, source: string} | null}
 */
export function cleanPrices(input) {
  if (typeof input !== 'object' || input === null) return null;
  const { version, date, currency, perGram, source } = input;
  if (version !== 1 || currency !== 'EUR' || typeof source !== 'string') return null;
  if (typeof date !== 'string' || !MOMENT.test(date)) return null;
  if (typeof perGram !== 'object' || perGram === null) return null;
  const { au, ag, pt, pd } = perGram;
  if (![au, ag, pt, pd].every((price) => Number.isFinite(price) && price > 0)) return null;
  return { version, date, currency, perGram: { au, ag, pt, pd }, source };
}

/** The set with the later date; the first where they are the same. Either may be null. */
export function newerPrices(a, b) {
  if (a === null || b === null) return a ?? b;
  return b.date > a.date ? b : a;
}

/** Whether prices are so old that their date shows under the figure (section 7). `now` in ms since 1970. */
export function pricesAreOld(prices, now, library) {
  return now - Date.parse(prices.date) > library.rules.prices.oldAfter * 24 * 60 * 60 * 1000;
}
