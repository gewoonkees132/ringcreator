// Old designs keep working (design document, section 14): every version has an upgrade
// step to the next and a stored example here, and an upgrade step is never removed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { VERSION } from '../core/fields.js';
import { UPGRADES, upgradeDesign } from '../core/migrate.js';
import { isCorrected, normaliseDesign, writeDesign } from '../core/design.js';

const library = loadLibrary();
const fixture = (version) => new URL(`./fixtures/design-v${version}.json`, import.meta.url);

test('every version below the app\'s has an upgrade step, and there is no other step', () => {
  const expected = Array.from({ length: VERSION - 1 }, (_, n) => String(n + 1));
  assert.deepEqual(Object.keys(UPGRADES), expected);
  for (const step of Object.values(UPGRADES)) assert.equal(typeof step, 'function');
});

test('every version has a stored example, and it opens without a correction', () => {
  for (let version = 1; version <= VERSION; version += 1) {
    assert.ok(existsSync(fixture(version)), `test/fixtures/design-v${version}.json is missing`);
    const stored = JSON.parse(readFileSync(fixture(version), 'utf8'));
    assert.equal(stored.version, version);
    const result = normaliseDesign(stored, library);
    assert.equal(result.status, 'ok');
    assert.equal(isCorrected(result), false, `version ${version}: ${JSON.stringify(result.notes)}`);
    assert.equal(result.design.version, VERSION);
  }
});

test('the example of version 1 is the pair of section 14, and opens as it was written', () => {
  const stored = JSON.parse(readFileSync(fixture(1), 'utf8'));
  const result = normaliseDesign(stored, library);
  // Version 1 is the app's version, so this holds until the first upgrade step; then the
  // expected text is the one that step is designed to give.
  assert.equal(writeDesign(result.design), JSON.stringify(stored));
});

test('an old version is upgraded one step at a time, each step once and in order', () => {
  const calls = [];
  const steps = {
    1: (doc) => { calls.push(1); return { ...doc, width: doc.breadth, breadth: undefined }; },
    2: (doc) => { calls.push(2); return { ...doc, width: doc.width * 2 }; },
    3: (doc) => { calls.push(3); return { ...doc, last: true }; },
  };
  const old = { schema: 'ringcreator.design', version: 1, breadth: 2 };
  const upgraded = upgradeDesign(old, 4, steps);
  assert.deepEqual(calls, [1, 2, 3]);
  assert.equal(upgraded.version, 4);
  assert.equal(upgraded.width, 4);
  assert.equal(upgraded.last, true);
  assert.deepEqual(old, { schema: 'ringcreator.design', version: 1, breadth: 2 }, 'the old document is left as it was');
  // From the middle, only the later steps run.
  calls.length = 0;
  assert.equal(upgradeDesign({ version: 3 }, 4, steps).version, 4);
  assert.deepEqual(calls, [3]);
});

test('a document at the target version comes back as it is', () => {
  const doc = { schema: 'ringcreator.design', version: VERSION };
  assert.equal(upgradeDesign(doc), doc);
});

test('a missing upgrade step is an error, not a silent skip', () => {
  assert.throws(() => upgradeDesign({ version: 1 }, 3, { 2: (doc) => doc }), /version 1/);
});
