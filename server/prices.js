// GET /api/prices, and the run that refreshes the prices twice a day (design document,
// section 19). Workers KV, bound as PRICES, holds two sets: `accepted`, the one the app gets,
// and `aside`, a jump that waits for the next run to confirm it.

import { cleanPrices } from '../core/price.js';
import bundled from '../library/prices.json' with { type: 'json' };
import { judge } from './bounds.js';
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
   * The timed run: fetches the four prices and keeps them when they are sane.
   * @throws when the provider or the store failed, or the prices are impossible: Cloudflare then
   *   lists the run as failed, and what was kept stays as it is
   */
  async function refresh({ PRICES: store }) {
    const [accepted, aside] = await Promise.all([load(store, 'accepted'), load(store, 'aside')]);
    const next = await fetchPrices({ fetchUrl, now: now() });
    const verdict = judge(next, { bundled, accepted, aside });
    if (verdict === 'refuse') throw new Error('The new prices are out of bounds');
    if (accepted !== null && next.date < accepted.date) return; // nothing new
    if (verdict === 'aside') {
      await store.put('aside', JSON.stringify(next));
      return;
    }
    await store.put('accepted', JSON.stringify(next));
    if (aside !== null) await store.delete('aside');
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
    if (judge(next, { bundled, accepted: null, aside: null }) !== 'accept') return null;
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
