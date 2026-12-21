// The Cloudflare Worker of Ringcreator (design document, section 19).
//
// Cloudflare serves the app's files itself, without running this code. What does reach it:
// every address under /api/ (assets.run_worker_first in wrangler.jsonc), every address that
// is no file, and the two runs a day that refresh the prices. The Worker logs nothing (D78)
// and keeps nothing but the prices.

import { createPriceRoute } from './prices.js';

const prices = createPriceRoute();

const notFound = () => new Response('Not found', {
  status: 404,
  headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
});

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/prices') return prices.answer(request, env);
    if (pathname === '/api' || pathname.startsWith('/api/')) return notFound();
    // No file has this address: the store of files gives its own 404.
    return env.ASSETS.fetch(request);
  },

  /** 06:10 and 18:10 UTC (triggers.crons in wrangler.jsonc). */
  async scheduled(controller, env) {
    await prices.refresh(env);
  },
};
