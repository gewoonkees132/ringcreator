// GET /api/prices, and the run that refreshes the prices twice a day (design document,
// section 19). Workers KV, bound as PRICES, holds one set, `accepted`: the last the provider
// gave. What it says counts, however far a price has moved (D135).

import { cleanPrices } from '../core/price.js';
import { fetchPrices } from './provider-goldapi.js';

const REST = 60_000; // milliseconds between two times that visitors make the Worker ask the provider

/**
 * A set from the store; null when there is none, or none that can be read.
 * @throws when the store does not answer: that is not the same as being empty
 */
async function load(store, key) {
  const text = await store.get(key);
  try {
    return cleanPrices(JSON.parse(text));
  } catch {
    return null;
  }
}

/** @param {{fetchUrl?: typeof fetch, now?: () => number}} [options] stand-ins for the tests */
export function createPriceRoute({ fetchUrl = (...values) => fetch(...values), now = Date.now } = {}) {
  let restUntil = 0;
  let found = null; // what a visitor's request last got from the provider

  /**
   * The timed run: fetches the four prices and keeps them.
   * @throws when the provider or the store failed, or an answer holds no usable price: Cloudflare
   *   then lists the run as failed, and what was kept stays as it is
   */
  async function refresh({ PRICES: store }) {
    const accepted = await load(store, 'accepted');
    const next = await fetchPrices({ fetchUrl, now: now() });
    if (accepted !== null && next.date < accepted.date) return; // nothing new
    await store.put('accepted', JSON.stringify(next));
  }

  /**
   * The first set of all, for a visitor who comes before the first timed run. Whoever comes
   * while it is being fetched is not kept waiting: the app asks again after a minute.
   */
  async function first(store) {
    if (now() < restUntil) return found;
    restUntil = now() + REST;
    found = null;
    const next = await fetchPrices({ fetchUrl, now: now() });
    found = next;
    // Where they cannot be kept, the prices are good all the same.
    await store.put('accepted', JSON.stringify(next)).catch(() => {});
    return next;
  }

  /** The last accepted set, or null when there is none to be had. */
  async function find({ PRICES: store }) {
    try {
      return await load(store, 'accepted') ?? await first(store);
    } catch {
      return null;
    }
  }

  async function answer(request, env) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' } });
    }
    const set = await find(env);
    if (set === null) return Response.json({ error: 'No prices yet' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    return Response.json(set, { headers: { 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
  }

  return { answer, refresh };
}
