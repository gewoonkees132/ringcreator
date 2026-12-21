// The Cloudflare Worker of Ringcreator (design document, section 19).
//
// Cloudflare serves the app's files itself, without running this code. What does reach it:
// every address under /api/ (assets.run_worker_first in wrangler.jsonc), and every address
// that is no file. The prices route comes in build step 7a (D104); until then /api/ holds
// nothing. The Worker keeps nothing and logs nothing (D78).

const notFound = () => new Response('Not found', {
  status: 404,
  headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
});

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) return notFound();
    // No file has this address: the store of files gives its own 404.
    return env.ASSETS.fetch(request);
  },
};
