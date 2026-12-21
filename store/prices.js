// The metal prices in the browser (design document, section 19, "In the browser", and section
// 7, "Prices"). A visit starts with the newer of two sets: the last answer it kept, and the
// dated file that ships with the app. Today's prices are asked for in the background, and
// once more after a minute if that fails. The figure never waits for them.

import { cleanPrices, newerPrices, pricesAreOld } from '../core/price.js';

/**
 * @param {{
 *   library: object, persist: object, ask: () => Promise<unknown>,
 *   now?: () => number, setTimer?: (run: () => void, ms: number) => void,
 * }} options `ask` fetches the answer of /api/prices, as parsed JSON
 */
export function createPrices({ library, persist, ask, now = Date.now, setTimer = (run, ms) => setTimeout(run, ms) }) {
  const listeners = new Set();
  const tell = () => { for (const listener of listeners) listener(); };
  let current = newerPrices(library.prices, persist.loadPrices());
  let missed = false; // the last request brought no prices

  async function request(again) {
    let answer = null;
    try {
      answer = cleanPrices(await ask());
    } catch { /* offline, or the Worker has none */ }
    if (answer === null) {
      missed = true;
      if (again) setTimer(() => request(false), library.rules.prices.retryAfter * 1000);
      tell();
      return;
    }
    const before = [current, missed];
    missed = false;
    current = newerPrices(current, answer);
    if (current === answer) persist.savePrices(answer);
    if (current !== before[0] || before[1]) tell();
  }

  return {
    /** The set the figures are worked out with. */
    current: () => current,
    /** More than two days old: the date shows under the figure. */
    old: () => pricesAreOld(current, now(), library),
    /** Today's prices could not be loaded, and these are not today's. The day is that of UTC, as their date is. */
    failed: () => missed && current.date.slice(0, 10) !== new Date(now()).toISOString().slice(0, 10),
    /** Asks for today's prices. */
    start: () => { request(true); },
    /** Listens for another set, and for a request that failed. */
    on: (listener) => { listeners.add(listener); },
  };
}
