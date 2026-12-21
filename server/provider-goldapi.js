// The one module that knows gold-api.com (design document, section 19, and D59): one request
// per metal, each answered with a price per troy ounce in euro and the time it was updated.
// MetalCharts is the documented replacement; it would be another module with this function.

const ADDRESS = 'https://api.gold-api.com/price';
const SYMBOLS = { au: 'XAU', ag: 'XAG', pt: 'XPT', pd: 'XPD' };
const OUNCE = 31.1034768; // grams in a troy ounce
const PATIENCE = 10_000; // milliseconds for an answer
const AHEAD = 60 * 60 * 1000; // a time this far ahead of the clock is a mistake

/** One metal: euro per gram, and when that was, in ms since 1970. */
async function fetchMetal(symbol, fetchUrl, now) {
  const answer = await fetchUrl(`${ADDRESS}/${symbol}/EUR`, { signal: AbortSignal.timeout(PATIENCE) });
  if (!answer.ok) throw new Error(`gold-api.com answered ${answer.status} for ${symbol}`);
  const body = await answer.json();
  if (body?.symbol !== symbol || body.currency !== 'EUR') throw new Error(`gold-api.com answered something else for ${symbol}`);
  if (!Number.isFinite(body.price) || body.price <= 0) throw new Error(`gold-api.com gave no price for ${symbol}`);
  const time = typeof body.updatedAt === 'string' ? Date.parse(body.updatedAt) : NaN;
  // Not a time, the year 1 that some programs write for none, or a time still to come.
  if (!(time > 0) || time > now + AHEAD) throw new Error(`gold-api.com gave no time for ${symbol}`);
  // A tenth of a cent is as fine as the figures need.
  return { perGram: Math.round((body.price / OUNCE) * 1000) / 1000, time };
}

/**
 * Today's prices of the four metals, as one set in the form of section 19. It is whole or it
 * fails: one answer that is not right, and there is no set.
 * @param {{fetchUrl?: typeof fetch, now?: number}} [options] `now` in ms since 1970
 */
export async function fetchPrices({ fetchUrl = fetch, now = Date.now() } = {}) {
  const found = await Promise.all(Object.entries(SYMBOLS)
    .map(async ([metal, symbol]) => [metal, await fetchMetal(symbol, fetchUrl, now)]));
  const oldest = Math.min(...found.map(([, { time }]) => time));
  return {
    version: 1,
    date: `${new Date(oldest).toISOString().slice(0, 19)}Z`,
    currency: 'EUR',
    perGram: Object.fromEntries(found.map(([metal, { perGram }]) => [metal, perGram])),
    source: 'gold-api.com',
  };
}
