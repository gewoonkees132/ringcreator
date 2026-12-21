// Whether a new set of prices is sane (design document, section 19). The four are accepted
// as a whole or not at all.

const FACTOR = { least: 0.25, most: 4 }; // of the bundled price: catches ounces mistaken for grams
const STEP = 0.2; // from the last accepted price
const AGAIN = 0.05; // from the price that was kept aside

const METALS = ['au', 'ag', 'pt', 'pd'];
const every = (test) => METALS.every(test);
const within = (set, other, share) => every((metal) => Math.abs(set.perGram[metal] - other.perGram[metal]) <= share * other.perGram[metal] * (1 + 1e-9));

/** Above zero, and between 0.25 and 4 times the bundled prices. */
export function isPossible(set, bundled) {
  return every((metal) => {
    const price = set.perGram[metal];
    return Number.isFinite(price) && price > 0
      && price >= FACTOR.least * bundled.perGram[metal] && price <= FACTOR.most * bundled.perGram[metal];
  });
}

/**
 * @param {object} next the new set
 * @param {{bundled: object, accepted: object | null, aside: object | null}} known the set that
 *   ships with the app, the last accepted one, and the one the run before kept aside
 * @returns {'accept'|'aside'|'refuse'} `aside` for a jump that the next run has to confirm
 */
export function judge(next, { bundled, accepted, aside }) {
  if (!isPossible(next, bundled)) return 'refuse';
  if (accepted === null || within(next, accepted, STEP)) return 'accept';
  return aside !== null && within(next, aside, AGAIN) ? 'accept' : 'aside';
}
