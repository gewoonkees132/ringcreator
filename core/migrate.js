// Old designs keep working (design document, section 14). Every version has an upgrade
// step to the next, and a step is never removed. A step gets a document as it came in,
// before the cleaner has seen it, so it reads with care and never assumes a field.
// test/fixtures/ holds a stored example of every version.

import { VERSION } from './fields.js';

/** UPGRADES[n] turns a document of version n into the same design at version n + 1. */
export const UPGRADES = {};

/**
 * Upgrades a document one step at a time.
 * @param {{version: number}} document
 * @returns the document at the target version; the one given is left as it was
 */
export function upgradeDesign(document, target = VERSION, upgrades = UPGRADES) {
  let upgraded = document;
  while (upgraded.version < target) {
    const step = upgrades[upgraded.version];
    if (!step) throw new Error(`There is no upgrade step from version ${upgraded.version}`);
    upgraded = { ...step(upgraded), version: upgraded.version + 1 };
  }
  return upgraded;
}
