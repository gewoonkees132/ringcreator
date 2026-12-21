// GET /api/prices, and the run that refreshes the prices twice a day (design document,
// section 19). Workers KV, bound as PRICES, holds two sets: `accepted`, the one the app gets,
// and `aside`, a jump that waits for the next run to confirm it.

import { cleanPrices } from '../core/price.js';
import bundled from '../library/prices.json' with { type: 'json' };
import { judge } from './bounds.js';
import { fetchPrices } from './provider-goldapi.js';

const REST = 60_000; // milliseconds the provider is left alone after it failed a visitor

/** A set from the store; null when there is none, or none that can be read. */
async function load(store, key) {
  try {
    return cleanPrices(JSON.parse(await store.get(key)));
  } catch {
    return null;
  }
}

/** @param {{fetchUrl?: typeof fetch, now?: () => number}} [options] stand-ins for the tests */
export function createPriceRoute({ fetchUrl = (...values) => fetch(...values), now = Date.now } = {}) {
  let restUntil = 0;

  /**
   * Fetches the four prices and keeps them when they are sane.
   * @returns the accepted set after this run; null when nothing has been accepted yet
   * @throws when the provider failed or its prices are impossible: Cloudflare then lists the run as failed
   */
  async function refresh({ PRICES: store }) {
    const next = await fetchPrices({ fetchUrl, now: now() });
    const [accepted, aside] = await Promise.all([load(store, 'accepted'), load(store, 'aside')]);
    const verdict = judge(next, { bundled, accepted, aside });
    if (verdict === 'refuse') throw new Error('The new prices are out of bounds');
    if (verdict === 'aside') {
      await store.put('aside', JSON.stringify(next));
      return accepted;
    }
    // A store that is down keeps nothing; the prices are good all the same.
    await store.put('accepted', JSON.stringify(next)).catch(() => {});
    if (aside !== null) await store.delete('aside').catch(() => {});
    return next;
  }

  /** The last accepted set. With an empty store it is fetched here, once. */
  async function find(env) {
    const accepted = await load(env.PRICES, 'accepted');
    if (accepted !== null || now() < restUntil) return accepted;
    try {
      return await refresh(env);
    } catch {
      restUntil = now() + REST;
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
