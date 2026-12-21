// Rewrites library/prices.json, the prices that ship with the app, with today's (design
// document, section 19). It uses the Worker's own adapter. Run it before a review:
//
//   node tools/refresh-prices.mjs
//
// It asks gold-api.com for four prices. A set that lies outside 0.25 to 4 times the present
// one is not written.

import { readFileSync, writeFileSync } from 'node:fs';
import { isPossible } from '../server/bounds.js';
import { fetchPrices } from '../server/provider-goldapi.js';

const FILE = new URL('../library/prices.json', import.meta.url);

const before = JSON.parse(readFileSync(FILE, 'utf8'));
const set = await fetchPrices();
if (!isPossible(set, before)) throw new Error(`These prices are out of bounds: ${JSON.stringify(set.perGram)}`);
// Written out as the file has always been: one line, with a space after every mark.
writeFileSync(FILE, `${JSON.stringify(set, null, 1).replace(/\n\s*/g, ' ')}\n`);
for (const [metal, price] of Object.entries(set.perGram)) console.log(`${metal}  ${before.perGram[metal]} -> ${price}`);
console.log(`library/prices.json is of ${set.date} now`);
