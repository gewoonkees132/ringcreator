// The Cloudflare Worker and its settings (design document, section 19, and D104): the files,
// the prices route, the adapter for gold-api.com and the checks a new set of prices has to
// pass. Nothing here uses the network: test/fixtures/gold-api/ holds the provider's four
// answers as they came in on 21 December 2026, and a stand-in for fetch hands them out.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanPrices } from '../core/price.js';
import { judge } from '../server/bounds.js';
import { createPriceRoute } from '../server/prices.js';
import { fetchPrices } from '../server/provider-goldapi.js';
import worker from '../server/worker.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

// wrangler.jsonc is JSON with comments; this file keeps each comment on a line of its own.
const settings = JSON.parse(read('../server/wrangler.jsonc')
  .split(/\r?\n/).filter((line) => !line.trim().startsWith('//')).join('\n'));

// Stands in for Cloudflare's store of files: it answers with the address it was asked for.
function fakeAssets() {
  const asked = [];
  return {
    asked,
    fetch(request) {
      asked.push(new URL(request.url).pathname);
      return new Response('a file', { status: 200 });
    },
  };
}

// ── The settings ────────────────────────────────────────────────────────────

test('the Worker carries the name the owner gives it in Cloudflare', () => {
  // Section 19: "name the Worker `ringcreator` (the name in server/wrangler.jsonc; the two must match)".
  assert.equal(settings.name, 'ringcreator');
  assert.equal(settings.main, 'worker.js');
  assert.match(settings.compatibility_date, /^\d{4}-\d{2}-\d{2}$/);
});

test('the files it serves are the repository root, and /api/ reaches the Worker first', () => {
  // Cloudflare runs the deploy in server/ (section 19), so the root is one folder up.
  assert.equal(settings.assets.directory, '..');
  assert.equal(settings.assets.binding, 'ASSETS');
  assert.deepEqual(settings.assets.run_worker_first, ['/api/*']);
});

test('Cloudflare keeps no logs and no traces of requests', () => {
  // Section 19: "request logs off". D78: no statistics.
  assert.equal(settings.observability.enabled, false);
  assert.equal(settings.observability.logs.enabled, false);
  assert.equal(settings.observability.logs.invocation_logs, false);
  assert.equal(settings.observability.traces.enabled, false);
});

test('the price store has no id, and the prices are fetched twice a day', () => {
  // Section 19: "the KV binding PRICES without an id", so that the first deploy makes the store.
  assert.deepEqual(settings.kv_namespaces, [{ binding: 'PRICES' }]);
  // "Twice a day (06:10 and 18:10 UTC)": minute 10 of the hours 6 and 18, every day.
  assert.deepEqual(settings.triggers, { crons: ['10 6,18 * * *'] });
});

// ── The files ───────────────────────────────────────────────────────────────

test('an address that is not under /api/ is handed to the files', async () => {
  const assets = fakeAssets();
  for (const path of ['/', '/main.js', '/nothing-here', '/apiary', '/library/prices.json']) {
    const answer = await worker.fetch(new Request(`https://ringcreator.example${path}`), { ASSETS: assets });
    assert.equal(answer.status, 200, path);
    assert.equal(await answer.text(), 'a file', path);
  }
  assert.deepEqual(assets.asked, ['/', '/main.js', '/nothing-here', '/apiary', '/library/prices.json']);
});

test('/api/ holds nothing but the prices: 404, never from the files and never from a cache', async () => {
  const assets = fakeAssets();
  for (const path of ['/api', '/api/', '/api/price', '/api/prices/', '/api/prices/x', '/api/anything/else']) {
    const answer = await worker.fetch(new Request(`https://ringcreator.example${path}`), { ASSETS: assets });
    assert.equal(answer.status, 404, path);
    assert.equal(answer.headers.get('Cache-Control'), 'no-store', path);
  }
  assert.deepEqual(assets.asked, []);
});

// ── The adapter ─────────────────────────────────────────────────────────────

const NOW = Date.parse('2026-12-21T22:31:30Z'); // moments after the answers were recorded
const SYMBOLS = ['XAU', 'XAG', 'XPT', 'XPD'];
const RECORDED = Object.fromEntries(SYMBOLS.map((symbol) => [symbol, read(`fixtures/gold-api/${symbol}.json`)]));

/** Stands in for fetch: the recorded answers, each changed by `change` where there is one. */
function fakeProvider(change = {}) {
  const asked = [];
  const fetchUrl = async (url) => {
    asked.push(String(url));
    const symbol = SYMBOLS.find((name) => String(url).includes(name));
    const how = change[symbol];
    if (how instanceof Error) throw how;
    if (how instanceof Response) return how.clone();
    return new Response(JSON.stringify({ ...JSON.parse(RECORDED[symbol]), ...how }), { status: 200 });
  };
  return { asked, fetchUrl };
}

test('the adapter turns the four answers into euro per gram, with the oldest of the four times', async () => {
  const { asked, fetchUrl } = fakeProvider();
  assert.deepEqual(await fetchPrices({ fetchUrl, now: NOW }), {
    version: 1,
    // Gold :05, silver :04, platinum :08, palladium :07.
    date: '2026-12-21T22:31:04Z',
    currency: 'EUR',
    // One troy ounce is 31.1034768 g; the prices are kept to a tenth of a cent.
    // 3387.6149461627 / 31.1034768 = 108.9143 · 39.4107479722 / 31.1034768 = 1.26708
    // 1240.2856491311 / 31.1034768 = 39.87611 · 856.5315 / 31.1034768 = 27.53813
    perGram: { au: 108.914, ag: 1.267, pt: 39.876, pd: 27.538 },
    source: 'gold-api.com',
  });
  // One request per metal, in euro.
  assert.deepEqual(asked.sort(), ['XAG', 'XAU', 'XPD', 'XPT'].map((symbol) => `https://api.gold-api.com/price/${symbol}/EUR`));
});

test('the set the adapter makes is one the app takes', async () => {
  const set = await fetchPrices({ fetchUrl: fakeProvider().fetchUrl, now: NOW });
  assert.deepEqual(cleanPrices(set), set);
});

test('one answer that is not right, and there is no set at all', async () => {
  const wrong = {
    'the provider is down': new Response('Service unavailable', { status: 503 }),
    'too many requests': new Response('Too many requests', { status: 429 }),
    'the network fails': new TypeError('fetch failed'),
    'not JSON': new Response('<html>', { status: 200 }),
    'not an object': new Response('null', { status: 200 }),
    'another metal': { symbol: 'XAG' },
    'another currency': { currency: 'USD' },
    'no price': { price: undefined },
    'a price as text': { price: '3387.61' },
    'a price of zero': { price: 0 },
    'no time': { updatedAt: undefined },
    'a time that is none': { updatedAt: 'a few seconds ago' },
    'an empty time': { updatedAt: '0001-01-01T00:00:00Z' },
    // It would stay the newest for ever in every browser that kept it.
    'a time that is still to come': { updatedAt: '2027-12-21T22:31:05Z' },
  };
  for (const [what, change] of Object.entries(wrong)) {
    await assert.rejects(fetchPrices({ fetchUrl: fakeProvider({ XAU: change }).fetchUrl, now: NOW }), Error, what);
  }
});

// ── The checks ──────────────────────────────────────────────────────────────

// Round numbers, so that the bounds can be read off.
const set = (au, ag = 1, pt = 40, pd = 30) => ({ version: 1, date: '2026-12-21T06:10:00Z', currency: 'EUR', perGram: { au, ag, pt, pd }, source: 'x' });
const bundled = set(100);

test('a price must lie between 0.25 and 4 times the bundled one', () => {
  const first = (next) => judge(next, { bundled, accepted: null, aside: null });
  assert.equal(first(set(100)), 'accept');
  assert.equal(first(set(25)), 'accept');
  assert.equal(first(set(400)), 'accept');
  assert.equal(first(set(24.9)), 'refuse');
  assert.equal(first(set(401)), 'refuse');
  // Ounces mistaken for grams: 31 times too high.
  assert.equal(first(set(3110)), 'refuse');
  // One wrong price refuses the whole set.
  assert.equal(first(set(100, 1, 40, 121)), 'refuse');
  assert.equal(first(set(100, 0)), 'refuse');
  assert.equal(first(set(NaN)), 'refuse');
});

test('and within 20 % of the last accepted one; else the set is kept aside', () => {
  const next = (price, accepted = set(100)) => judge(price, { bundled, accepted, aside: null });
  assert.equal(next(set(120)), 'accept');
  assert.equal(next(set(80)), 'accept');
  assert.equal(next(set(121)), 'aside');
  assert.equal(next(set(79)), 'aside');
  // One metal is enough: silver from 1 to 1.3.
  assert.equal(next(set(100, 1.3)), 'aside');
  // The last accepted price counts, not the bundled one: 200 is twice the bundled price.
  assert.equal(next(set(210), set(200)), 'accept');
  // Out of the first bounds is never kept aside.
  assert.equal(next(set(500)), 'refuse');
});

test('a jump is accepted when the next run finds it again, within 5 % of the set kept aside', () => {
  const again = (price) => judge(price, { bundled, accepted: set(100), aside: set(150) });
  assert.equal(again(set(150)), 'accept');
  assert.equal(again(set(157.5)), 'accept'); // 150 × 1.05
  assert.equal(again(set(142.5)), 'accept'); // 150 × 0.95
  assert.equal(again(set(158)), 'aside');
  assert.equal(again(set(142)), 'aside');
  // Back near the last accepted price: the jump was a mistake.
  assert.equal(again(set(105)), 'accept');
  // Every metal has to come back, not the one that jumped alone.
  assert.equal(again(set(150, 1.3)), 'aside');
});

// ── The route and the store ─────────────────────────────────────────────────

/** Stands in for Workers KV. `broken` names the calls that fail. */
function fakeStore(data = {}, { broken = [] } = {}) {
  const map = new Map(Object.entries(data).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
  const guard = (call) => { if (broken.includes(call)) throw new Error('KV is down'); };
  return {
    map,
    async get(key) { guard('get'); return map.get(key) ?? null; },
    async put(key, value) { guard('put'); map.set(key, value); },
    async delete(key) { guard('delete'); map.delete(key); },
  };
}
const ask = (route, store, method = 'GET') => route.answer(new Request('https://ringcreator.example/api/prices', { method }), { PRICES: store });
const routeWith = (change, now = () => NOW) => {
  const provider = fakeProvider(change);
  return { asked: provider.asked, route: createPriceRoute({ fetchUrl: provider.fetchUrl, now }) };
};
const kept = (store, key) => JSON.parse(store.map.get(key) ?? 'null');

test('the answer is the last accepted set, cacheable for an hour, without asking the provider', async () => {
  const { asked, route } = routeWith();
  const accepted = { ...set(109.47, 1.284, 39.98, 27.79), source: 'gold-api.com' };
  const answer = await ask(route, fakeStore({ accepted }));
  assert.equal(answer.status, 200);
  assert.match(answer.headers.get('Content-Type'), /^application\/json/);
  assert.equal(answer.headers.get('Cache-Control'), 'public, max-age=3600');
  assert.deepEqual(await answer.json(), accepted);
  assert.deepEqual(asked, []);
});

test('with an empty store the Worker fetches once, answers and keeps the set', async () => {
  const { asked, route } = routeWith();
  const store = fakeStore();
  const answer = await ask(route, store);
  assert.equal(answer.status, 200);
  assert.equal((await answer.json()).perGram.au, 108.914);
  assert.equal(kept(store, 'accepted').perGram.au, 108.914);
  await ask(route, store);
  assert.equal(asked.length, 4);
});

test('with an empty store and no provider it answers 503, and leaves the provider alone for a minute', async () => {
  let now = NOW;
  const { asked, route } = routeWith({ XPT: new Response('', { status: 503 }) }, () => now);
  for (let visitor = 0; visitor < 5; visitor += 1) {
    const answer = await ask(route, fakeStore());
    assert.equal(answer.status, 503);
    assert.equal(answer.headers.get('Cache-Control'), 'no-store');
  }
  assert.equal(asked.length, 4);
  now += 60_001;
  await ask(route, fakeStore());
  assert.equal(asked.length, 8);
});

test('a store that cannot be read is not an empty one: 503, and the provider is not asked', async () => {
  // Section 19: the Worker fetches "with an empty store", and a set has to lie within 20 % of
  // the last accepted one, which is not known here. The app has its own prices meanwhile.
  const { asked, route } = routeWith();
  const answer = await ask(route, fakeStore({ accepted: set(100) }, { broken: ['get'] }));
  assert.equal(answer.status, 503);
  assert.deepEqual(asked, []);
});

test('a timed run that cannot read the last accepted set changes nothing', async () => {
  // Gold went from 80 to 108.914, 36 % more: without the last accepted set nobody would know.
  const store = fakeStore({ accepted: set(80, 1.2, 40, 28) }, { broken: ['get'] });
  await assert.rejects(routeWith().route.refresh({ PRICES: store }));
  assert.equal(kept(store, 'accepted').perGram.au, 80);
});

test('prices that cannot be kept are answered all the same, and the provider is asked once a minute', async () => {
  let now = NOW;
  const { asked, route } = routeWith({}, () => now);
  const store = fakeStore({}, { broken: ['put'] });
  for (let visitor = 0; visitor < 5; visitor += 1) {
    const answer = await ask(route, store);
    assert.equal(answer.status, 200);
    assert.equal((await answer.json()).perGram.au, 108.914);
  }
  assert.equal(asked.length, 4);
  now += 60_001;
  await ask(route, store);
  assert.equal(asked.length, 8);
});

test('visitors who come at the same time to an empty store do not each ask the provider', async () => {
  // Section 19: "With an empty store the Worker fetches once".
  const { asked, route } = routeWith();
  const store = fakeStore();
  const answers = await Promise.all(Array.from({ length: 5 }, () => ask(route, store)));
  assert.equal(asked.length, 4);
  assert.ok(answers.some((answer) => answer.status === 200));
  // The others are told to come back, which the app does after a minute.
  assert.ok(answers.every((answer) => [200, 503].includes(answer.status)));
});

test('something unreadable in the store counts as nothing', async () => {
  const store = fakeStore({ accepted: '{"half' });
  assert.equal((await (await ask(routeWith().route, store)).json()).perGram.au, 108.914);
});

test('the route only reads', async () => {
  const { route } = routeWith();
  const store = fakeStore({ accepted: set(100) });
  const head = await ask(route, store, 'HEAD');
  assert.equal(head.status, 200);
  for (const method of ['POST', 'PUT', 'DELETE']) {
    const answer = await ask(route, store, method);
    assert.equal(answer.status, 405, method);
    assert.equal(answer.headers.get('Allow'), 'GET, HEAD', method);
  }
});

test('the timed run keeps a sane set, and drops what was kept aside', async () => {
  const store = fakeStore({ accepted: set(100, 1.2, 40, 28), aside: set(150) });
  await routeWith().route.refresh({ PRICES: store });
  assert.equal(kept(store, 'accepted').perGram.au, 108.914);
  assert.equal(store.map.has('aside'), false);
});

test('a jump waits for the next run: the answer stays, and the second run accepts it', async () => {
  // Gold went from 80 to 108.914: 36 % more.
  const store = fakeStore({ accepted: set(80, 1.2, 40, 28) });
  const { route } = routeWith();
  await route.refresh({ PRICES: store });
  assert.equal(kept(store, 'accepted').perGram.au, 80);
  assert.equal(kept(store, 'aside').perGram.au, 108.914);
  assert.equal((await (await ask(route, store)).json()).perGram.au, 80);
  await route.refresh({ PRICES: store });
  assert.equal(kept(store, 'accepted').perGram.au, 108.914);
  assert.equal(store.map.has('aside'), false);
});

test('an accepted set is never replaced by an older one', async () => {
  // The recorded answers are of 22:31:04; this set is a second younger.
  const accepted = { ...set(100, 1.2, 40, 28), date: '2026-12-21T22:31:05Z' };
  const store = fakeStore({ accepted });
  await routeWith().route.refresh({ PRICES: store });
  assert.deepEqual(kept(store, 'accepted'), accepted);
  assert.deepEqual([...store.map.keys()], ['accepted']);
});

test('a timed run that cannot keep its prices fails, and leaves what was kept aside', async () => {
  // The run before kept the jump from 80 to 108.914 aside; this one confirms it.
  const aside = set(108.914, 1.267, 39.876, 27.538);
  const store = fakeStore({ accepted: set(80, 1.2, 40, 28), aside }, { broken: ['put'] });
  await assert.rejects(routeWith().route.refresh({ PRICES: store }));
  assert.equal(kept(store, 'accepted').perGram.au, 80);
  assert.deepEqual(kept(store, 'aside'), aside);
});

test('a run that fails, or brings nonsense, leaves the last accepted set where it is', async () => {
  const store = fakeStore({ accepted: set(100) });
  await assert.rejects(routeWith({ XPD: new Response('', { status: 500 }) }).route.refresh({ PRICES: store }));
  // The price of an ounce of a metal that costs 31 times as much as it should: out of bounds.
  await assert.rejects(routeWith({ XAU: { price: 3387.6 * 31.1 } }).route.refresh({ PRICES: store }));
  assert.deepEqual([...store.map.keys()], ['accepted']);
  assert.equal(kept(store, 'accepted').perGram.au, 100);
});
