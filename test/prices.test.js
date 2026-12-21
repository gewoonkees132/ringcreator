// The prices in the browser (design document, section 19 "In the browser" and section 7
// "Prices"): the newer of what was kept and what ships, then the Worker's answer, asked for in
// the background and once more after a minute. A stand-in answers in place of the Worker.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { createPersist, PRICES_KEY } from '../store/persist.js';
import { createPrices } from '../store/prices.js';

const library = loadLibrary();
const at = (date, au = 100) => ({ version: 1, date, currency: 'EUR', perGram: { au, ag: 1, pt: 40, pd: 30 }, source: 'gold-api.com' });
const BUNDLED = at('2026-12-14T06:10:00Z', 90);
const NOW = Date.parse('2026-12-21T12:00:00Z');

/** Lets everything that is waiting on a promise go on. */
const settle = () => new Promise((done) => { setImmediate(done); });

/** The prices of a visit. `answers` is what each request gives: a set, or an Error. */
function visit({ kept = null, answers = [], now = NOW } = {}) {
  const map = new Map(kept === null ? [] : [[PRICES_KEY, typeof kept === 'string' ? kept : JSON.stringify(kept)]]);
  const storage = { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => { map.set(key, value); }, removeItem: (key) => { map.delete(key); } };
  const timers = [];
  const clock = { now };
  let asked = 0;
  let told = 0;
  const prices = createPrices({
    library: { ...library, prices: BUNDLED },
    persist: createPersist({ library, openStorage: () => storage }),
    async ask() {
      const answer = answers[asked];
      asked += 1;
      if (answer instanceof Error) throw answer;
      return answer;
    },
    now: () => clock.now,
    setTimer: (run, ms) => { timers.push({ run, ms }); },
  });
  prices.on(() => { told += 1; });
  return { prices, map, timers, clock, asked: () => asked, told: () => told };
}
const keptIn = (map) => JSON.parse(map.get(PRICES_KEY) ?? 'null');

test('the app starts with the newer of the kept answer and the file that ships', () => {
  assert.equal(visit().prices.current().perGram.au, 90);
  assert.equal(visit({ kept: at('2026-12-20T18:10:00Z', 101) }).prices.current().perGram.au, 101);
  assert.equal(visit({ kept: at('2026-12-01T18:10:00Z', 101) }).prices.current().perGram.au, 90);
});

test('a kept answer that cannot be read counts as none', () => {
  for (const kept of ['{"half', 'null', '[]', at('soon', 5), { ...at('2026-12-20T18:10:00Z'), currency: 'USD' }]) {
    assert.equal(visit({ kept }).prices.current().perGram.au, 90, JSON.stringify(kept));
  }
});

test('nothing is asked before start, and the figure is there meanwhile', async () => {
  const { prices, asked } = visit({ answers: [at('2026-12-21T06:10:00Z', 110)] });
  await settle();
  assert.equal(asked(), 0);
  prices.start();
  assert.equal(prices.current().perGram.au, 90);
  await settle();
  assert.equal(prices.current().perGram.au, 110);
});

test('a newer answer is taken, kept and told once', async () => {
  const { prices, map, timers, told } = visit({ answers: [at('2026-12-21T06:10:00Z', 110)] });
  prices.start();
  await settle();
  assert.deepEqual(keptIn(map), at('2026-12-21T06:10:00Z', 110));
  assert.equal(told(), 1);
  assert.equal(prices.failed(), false);
  assert.equal(timers.length, 0);
});

test('an answer that is not newer changes nothing, and is no failure', async () => {
  const kept = at('2026-12-21T06:10:00Z', 110);
  const { prices, map, told } = visit({ kept, answers: [at('2026-12-20T18:10:00Z', 105)] });
  prices.start();
  await settle();
  assert.equal(prices.current().perGram.au, 110);
  assert.deepEqual(keptIn(map), kept);
  assert.equal(told(), 0);
  assert.equal(prices.failed(), false);
});

test('a request that fails is made once more after a minute, and then no more', async () => {
  const down = new Error('503');
  const { prices, timers, asked, told } = visit({ answers: [down, down, down] });
  prices.start();
  await settle();
  // The figure stays, and the details can say that today's prices could not be loaded.
  assert.equal(prices.current().perGram.au, 90);
  assert.equal(prices.failed(), true);
  assert.equal(told(), 1);
  assert.deepEqual(timers.map((timer) => timer.ms), [60_000]);
  timers[0].run();
  await settle();
  assert.equal(asked(), 2);
  assert.equal(timers.length, 1);
  assert.equal(prices.failed(), true);
});

test('the second request can still bring the prices', async () => {
  const { prices, timers } = visit({ answers: [new Error('offline'), at('2026-12-21T06:10:00Z', 110)] });
  prices.start();
  await settle();
  timers[0].run();
  await settle();
  assert.equal(prices.current().perGram.au, 110);
  assert.equal(prices.failed(), false);
});

test('an answer that is no set of prices is a failure', async () => {
  for (const answer of [null, 'text', {}, { ...at('2026-12-21T06:10:00Z'), perGram: { au: 1 } }]) {
    const { prices, map } = visit({ answers: [answer] });
    prices.start();
    await settle();
    assert.equal(prices.failed(), true, JSON.stringify(answer));
    assert.equal(map.size, 0);
  }
});

test("prices of today are today's, also when no newer ones could be loaded", async () => {
  // The kept answer is from this morning; "Today's prices could not be loaded" would be untrue.
  const { prices, clock } = visit({ kept: at('2026-12-21T06:10:00Z', 110), answers: [new Error('offline')] });
  prices.start();
  await settle();
  assert.equal(prices.failed(), false);
  // The page stays open into the next day.
  clock.now = Date.parse('2026-12-22T09:00:00Z');
  assert.equal(prices.failed(), true);
});

test('prices of more than two days ago are old', () => {
  assert.equal(visit({ now: Date.parse('2026-12-16T06:10:00Z') }).prices.old(), false);
  assert.equal(visit({ now: Date.parse('2026-12-16T06:10:01Z') }).prices.old(), true);
});

test('a storage that is full or blocked does not keep today\'s prices from showing', async () => {
  const blocked = () => { throw new Error('blocked'); };
  const prices = createPrices({
    library: { ...library, prices: BUNDLED },
    persist: createPersist({ library, openStorage: blocked }),
    ask: async () => at('2026-12-21T06:10:00Z', 110),
    now: () => NOW,
    setTimer: () => {},
  });
  prices.start();
  await settle();
  assert.equal(prices.current().perGram.au, 110);
});
