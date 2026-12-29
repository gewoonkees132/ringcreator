// Old designs keep working (design document, section 14): every version has an upgrade
// step to the next and a stored example here, and an upgrade step is never removed.
// Everything of section 32, "The upgrade step from version 1" and "from version 2", goes through the cleaner
// here, because that is the only way in; most of it with documents nobody had cleaned.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { copyOf, loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { VERSION } from '../core/fields.js';
import { UPGRADES, upgradeDesign, upgradeStep } from '../core/migrate.js';
import { isCorrected, normaliseDesign, readDesign, writeDesign } from '../core/design.js';

const library = loadLibrary();
const fixture = (version) => new URL(`./fixtures/design-v${version}.json`, import.meta.url);

// Section 14, the Classic pair as version 1 wrote it, and section 32: the same pair in version 2, and in version 3 "with another number".
const CLASSIC_1 = '{"schema":"ringcreator.design","version":1,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","finish":"polished","details":[]},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}';
const CLASSIC = '{"schema":"ringcreator.design","version":3,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}';
const CLASSIC_2 = '{"schema":"ringcreator.design","version":2,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}';
const POLISHED = { type: 'polished' };
const MATTE = { type: 'matte', where: 'between' }; // "with `where` as `between` for matte"

/** The Classic pair of version 1 with one thing changed, cleaned; and the one of today with one thing changed. */
const old = (change) => { const doc = JSON.parse(CLASSIC_1); change(doc); return doc; };
const open = (change) => normaliseDesign(old(change), library);
const now = (change) => { const doc = JSON.parse(CLASSIC); change(doc); return JSON.stringify(doc); };
const notesOf = ({ notes }) => notes.map(({ kind, code, path }) => `${kind} ${code} ${path}`);
const UPGRADED = 'tidying upgraded version';

function deepFreeze(value) {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(deepFreeze);
  return value;
}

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

test('the example of version 1 is the pair of section 14, and opens as the same pair today', () => {
  const stored = JSON.parse(readFileSync(fixture(1), 'utf8'));
  const result = normaliseDesign(stored, library);
  assert.equal(writeDesign(result.design), '{"schema":"ringcreator.design","version":3,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":false,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"screen"},"name":"Sam"},{"size":{"diameter":20,"method":"average"},"own":{"width":5}}]}');
  assert.deepEqual(notesOf(result), [UPGRADED]);
});

test('the example of version 2 opens as it was written, with a lowered step on ring B', () => {
  const stored = JSON.parse(readFileSync(fixture(2), 'utf8'));
  const result = normaliseDesign(stored, library);
  const [before, after] = ['"type":"step","width":0.8', '"type":"step","level":"lowered","width":0.8'];
  assert.ok(JSON.stringify(stored).includes(before));
  assert.equal(writeDesign(result.design), JSON.stringify(stored).replace('"version":2', '"version":3').replace(before, after));
  assert.deepEqual(notesOf(result), [UPGRADED]);
});

test('the example of version 3 opens as it was written, with a raised step on ring A and a lowered one on ring B', () => {
  const stored = JSON.parse(readFileSync(fixture(3), 'utf8'));
  assert.deepEqual([stored.base.edges, stored.rings[1].own.edges], [{ type: 'step', level: 'raised', width: 0.8 }, { type: 'step', level: 'lowered', width: 1.1 }]);
  const result = normaliseDesign(stored, library);
  assert.equal(writeDesign(result.design), JSON.stringify(stored));
  assert.deepEqual(result.notes, []);
});

// ── From version 1 to version 2 (section 32) ────────────────────────────────

test('the Classic pair of version 1 opens as the Classic pair of today, and nothing is said about it', () => {
  const result = readDesign(CLASSIC_1, library);
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(notesOf(result), [UPGRADED]);
  assert.equal(isCorrected(result), false);
});

test('the finish becomes the surface, for both rings, for ring B alone, and for ring A alone', () => {
  let result = open((doc) => { doc.base.finish = 'matte'; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.surface = MATTE; }));
  assert.deepEqual(notesOf(result), [UPGRADED]);
  result = open((doc) => { doc.rings[1].own = { finish: 'matte' }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.rings[1].own = { surface: MATTE }; }));
  assert.deepEqual(notesOf(result), [UPGRADED]);
  // Ring A matte is how version 1 wrote it down: the base matte, and ring B polished of its own.
  result = open((doc) => { doc.base.finish = 'matte'; doc.rings[1].own = { width: 5, metal: 'platinum-950', finish: 'polished' }; doc.base.thicknessFollows = false; });
  assert.equal(writeDesign(result.design), now((doc) => {
    doc.base.thicknessFollows = false;
    doc.base.surface = MATTE;
    doc.rings[1].own = { width: 5, metal: 'platinum-950', surface: POLISHED };
  }));
  assert.deepEqual(notesOf(result), [UPGRADED]);
});

test('a document of version 1 that nobody had cleaned: own values on ring A, and values equal to the base', () => {
  let result = open((doc) => { doc.rings[0].own = { finish: 'matte' }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.surface = MATTE; doc.rings[1].own = { surface: POLISHED }; }));
  assert.deepEqual(notesOf(result), [UPGRADED, 'tidying own-folded rings[0].own.surface']);
  // Ring B has its own already.
  result = open((doc) => { doc.rings[0].own = { finish: 'matte' }; doc.rings[1].own = { finish: 'matte' }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.surface = MATTE; }));
  result = open((doc) => { doc.base.finish = 'matte'; doc.rings[1].own = { finish: 'matte' }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.surface = MATTE; }));
  assert.deepEqual(notesOf(result), [UPGRADED, 'tidying own-equal rings[1].own.surface']);
  // One ring.
  result = open((doc) => { doc.rings.pop(); doc.rings[0].own = { finish: 'matte' }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.rings.pop(); doc.base.surface = MATTE; }));
  assert.equal(isCorrected(result), false);
});

test('a finish version 1 did not know, or none at all, is corrected as version 1 did: polished, and an own one dropped', () => {
  const unknown = ['hammered', 'brushed', 'Matte', 'matte ', '', 7, null, true, ['matte'], { type: 'matte' }, { type: 'matte', where: 'between' }, 'constructor', '__proto__', 'toString'];
  for (const finish of unknown) {
    let result = open((doc) => { doc.base.finish = finish; });
    assert.equal(writeDesign(result.design), CLASSIC, JSON.stringify(finish));
    assert.deepEqual(notesOf(result), [UPGRADED, 'correction default base.surface'], JSON.stringify(finish));
    result = open((doc) => { doc.base.finish = 'matte'; doc.rings[1].own = { finish }; });
    assert.equal(writeDesign(result.design), now((doc) => { doc.base.surface = MATTE; }), JSON.stringify(finish));
    assert.deepEqual(notesOf(result), [UPGRADED, 'correction own-dropped rings[1].own.surface'], JSON.stringify(finish));
  }
  const result = open((doc) => { delete doc.base.finish; });
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(notesOf(result), [UPGRADED, 'correction default base.surface']);
});

test('the details of version 1 go, whatever they hold, and nothing is said about it', () => {
  for (const details of [[], [{ type: 'milgrain' }], 'none', null, 7, { edges: 'beads' }]) {
    const result = open((doc) => { doc.base.details = details; });
    assert.equal(writeDesign(result.design), CLASSIC, JSON.stringify(details));
    assert.deepEqual(notesOf(result), [UPGRADED], JSON.stringify(details));
  }
  const result = open((doc) => { delete doc.base.details; });
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(notesOf(result), [UPGRADED]);
});

test('a document that says it is version 1 gets nothing in through a field that came later', () => {
  // Version 1 dropped every key it did not know, without a word. The rings stay the rings it showed.
  const smuggled = { edges: { type: 'bevel', width: 0.8 }, middle: { type: 'groove', width: 0.5, place: 0.33 }, surface: { type: 'hammered', size: 1.25, where: 'all' } };
  let result = open((doc) => { Object.assign(doc.base, smuggled); });
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.equal(isCorrected(result), false);
  result = open((doc) => { Object.assign(doc.base, smuggled); doc.base.finish = 'matte'; doc.rings[0].own = { ...smuggled }; doc.rings[1].own = { ...smuggled, metal: 'platinum-950' }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.surface = MATTE; doc.rings[1].own = { metal: 'platinum-950' }; }));
  assert.equal(isCorrected(result), false);
  // And a missing finish is not filled in from a surface that should not be there.
  result = open((doc) => { Object.assign(doc.base, smuggled); delete doc.base.finish; doc.rings[1].own = { surface: smuggled.surface, details: [] }; });
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(notesOf(result).filter((note) => note.startsWith('correction')), ['correction default base.surface']);
});

test('a version 1 document with a base, a ring or a list of rings of the wrong type is corrected, not a crash', () => {
  for (const base of [undefined, null, 7, 'court', [], [{ finish: 'matte' }]]) {
    const result = open((doc) => { doc.base = base; });
    assert.equal(writeDesign(result.design), now((doc) => { doc.base.thicknessFollows = false; }), JSON.stringify(base));
    assert.deepEqual(notesOf(result), [UPGRADED, 'correction default base'], JSON.stringify(base));
  }
  // An empty base: every field of it is corrected on its own, the surface among them, and the edges and middle are not missed.
  assert.deepEqual(notesOf(open((doc) => { doc.base = {}; })), [UPGRADED, ...['profile', 'width', 'thickness', 'thicknessFollows', 'metal', 'surface'].map((key) => `correction default base.${key}`)]);
  for (const ring of [undefined, null, 7, 'ring', [], [{ own: { finish: 'matte' } }]]) {
    const result = open((doc) => { doc.rings[1] = ring; });
    assert.equal(writeDesign(result.design), CLASSIC, JSON.stringify(ring));
    assert.deepEqual(notesOf(result), [UPGRADED, 'correction default rings[1]'], JSON.stringify(ring));
  }
  for (const own of [null, 7, 'matte', [], ['finish'], [{ finish: 'matte' }]]) {
    const result = open((doc) => { doc.rings[1].own = own; });
    assert.equal(writeDesign(result.design), CLASSIC, JSON.stringify(own));
    assert.deepEqual(notesOf(result), [UPGRADED, 'correction own-dropped rings[1].own'], JSON.stringify(own));
  }
  for (const rings of [undefined, null, 7, 'two', {}, { 0: { size: { diameter: 17.5, method: 'average' } } }, []]) {
    assert.deepEqual(open((doc) => { doc.rings = rings; }), { status: 'damaged' }, JSON.stringify(rings));
  }
  // A gap in the list stays a gap, and a third ring is still dropped with a word.
  const gap = open((doc) => { const [, b] = doc.rings; doc.rings = []; doc.rings[1] = { ...b, own: { finish: 'matte' } }; doc.rings[2] = b; });
  assert.equal(writeDesign(gap.design), now((doc) => { doc.rings[1].own = { surface: MATTE }; }));
  assert.deepEqual(notesOf(gap), [UPGRADED, 'correction ring-dropped rings[2]', 'correction default rings[0]']);
});

test('a key called __proto__ in a version 1 document is a key like any other', () => {
  const text = CLASSIC_1.replace('"finish":"polished","details":[]', '"__proto__":{"finish":"matte","edges":{"type":"bevel"}}')
    .replace('"method":"average"}}]', '"method":"average"},"own":{"__proto__":{"finish":"matte"}}}]')
    .replace('"version":1', '"version":1,"__proto__":{"rings":[]}');
  const result = readDesign(text, library);
  assert.equal(result.status, 'ok');
  // No finish of its own, so polished: what hangs under __proto__ is not looked at.
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(notesOf(result).filter((note) => note.startsWith('correction')), ['correction default base.surface']);
  assert.equal({}.finish, undefined);
});

test('the upgrade leaves the document it was given as it was', () => {
  const doc = deepFreeze(old((d) => { d.base.finish = 'matte'; d.rings[0].own = { finish: 'matte', width: 5 }; d.rings[1].own = { finish: 'polished' }; d.extra = 1; }));
  const before = JSON.stringify(doc);
  assert.equal(normaliseDesign(doc, library).status, 'ok');
  assert.equal(JSON.stringify(doc), before);
});

test('random documents of version 1 never break the upgrade, and come out in normal form', () => {
  const random = randomSource(20261222);
  const junk = [undefined, null, true, 0, 1, -1, 0.55, 5, NaN, '', 'matte', 'polished', 'hammered', 'flat', 'screen', 'platinum-950', '__proto__', [], {}, [[]], ['matte'],
    { finish: 'matte' }, { finish: 'polished', width: 5 }, { type: 'matte' }, { type: 'matte', where: 'all' }, { type: 'bevel', width: 0.8 }, { type: 'flat', dome: 0, inside: 0, edge: 0.4 }];
  const paths = [['base'], ['base', 'finish'], ['base', 'details'], ['base', 'edges'], ['base', 'middle'], ['base', 'surface'], ['base', 'width'], ['base', 'profile'],
    ['rings'], ['rings', 0], ['rings', 1], ['rings', 0, 'own'], ['rings', 1, 'own'], ['rings', 0, 'own', 'finish'], ['rings', 1, 'own', 'finish'],
    ['rings', 1, 'own', 'surface'], ['rings', 1, 'own', 'edges'], ['rings', 2], ['rings', 1, 'size'], ['schema']];
  const seen = { ok: 0, damaged: 0 };
  for (let round = 0; round < 3000; round += 1) {
    const doc = JSON.parse(CLASSIC_1);
    for (let n = 1 + random.below(4); n > 0; n -= 1) {
      const path = random.pick(paths);
      let at = doc;
      for (const key of path.slice(0, -1)) {
        if (typeof at[key] !== 'object' || at[key] === null) at[key] = {};
        at = at[key];
      }
      at[path.at(-1)] = random.pick(junk);
    }
    const result = normaliseDesign(doc, library);
    seen[result.status] += 1;
    if (result.status !== 'ok') continue;
    const text = writeDesign(result.design);
    const again = readDesign(text, library);
    assert.equal(writeDesign(again.design), text, `round ${round}`);
    assert.deepEqual(again.notes, [], `round ${round}: ${text}`);
    // Version 1 had two finishes and no lines, so nothing else can come out of one of its documents.
    for (const { edges, middle, surface } of [result.design.base, ...result.design.rings.map((ring) => ring.own ?? {})]) {
      assert.ok(edges === undefined || edges.type === 'none', text);
      assert.ok(middle === undefined || middle.type === 'none', text);
      if (surface !== undefined) assert.ok(['{"type":"polished"}', '{"type":"matte","where":"between"}'].includes(JSON.stringify(surface)), text);
    }
    for (const { own = {} } of result.design.rings) assert.ok(!('edges' in own) && !('middle' in own), text);
  }
  assert.ok(seen.ok > 2000 && seen.damaged > 100, JSON.stringify(seen));
});

// ── From version 2 to version 3 (section 32, D216) ──────────────────────────

/** The Classic pair of version 2 with one thing changed, cleaned. */
const open2 = (change) => { const doc = JSON.parse(CLASSIC_2); change(doc); return normaliseDesign(doc, library); };
const LOWERED = (width) => ({ type: 'step', level: 'lowered', width });

test('the Classic pair of version 2 opens as the Classic pair of version 3, and nothing is said about it', () => {
  const result = readDesign(CLASSIC_2, library);
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(notesOf(result), [UPGRADED]);
  assert.equal(isCorrected(result), false);
});

test('every step of version 2 is a lowered one: for both rings, for one of them, and with its own width on each', () => {
  let result = open2((doc) => { doc.base.edges = { type: 'step', width: 0.8 }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.edges = LOWERED(0.8); }));
  assert.deepEqual(notesOf(result), [UPGRADED]);
  result = open2((doc) => { doc.rings[1].own = { edges: { type: 'step', width: 1.1 } }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.rings[1].own = { edges: LOWERED(1.1) }; }));
  assert.deepEqual(notesOf(result), [UPGRADED]);
  result = open2((doc) => { doc.base.edges = { type: 'step', width: 0.8 }; doc.rings[1].own = { width: 5, edges: { type: 'step', width: 0.55 }, surface: MATTE }; doc.base.thicknessFollows = false; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.thicknessFollows = false; doc.base.edges = LOWERED(0.8); doc.rings[1].own = { width: 5, edges: LOWERED(0.55), surface: MATTE }; }));
  assert.deepEqual(notesOf(result), [UPGRADED]);
  // One ring.
  result = open2((doc) => { doc.rings.pop(); doc.base.edges = { type: 'step', width: 0.5 }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.rings.pop(); doc.base.edges = LOWERED(0.5); }));
  assert.deepEqual(notesOf(result), [UPGRADED]);
});

test('everything else of version 2 comes through as it was', () => {
  const others = { edges: [{ type: 'none' }, { type: 'beads', size: 0.45 }, { type: 'bevel', width: 0.7 }], middle: [{ type: 'none' }, { type: 'groove', width: 0.5, place: 0.33 }, { type: 'grooves', width: 0.8 }, { type: 'beads', size: 0.6 }],
    surface: [POLISHED, MATTE, { type: 'brushed', direction: 'across', where: 'all' }, { type: 'hammered', size: 1.6, where: 'between' }, { type: 'sparkle', where: 'all' }] };
  for (const [place, values] of Object.entries(others)) {
    for (const value of values) {
      for (const change of [(doc) => { doc.base[place] = value; }, (doc) => { doc.base[place] = values.find(({ type }) => type !== value.type); doc.rings[1].own = { [place]: value }; }]) {
        const result = open2(change);
        assert.equal(writeDesign(result.design), now(change), JSON.stringify(value));
        assert.deepEqual(notesOf(result), [UPGRADED]);
      }
    }
  }
});

test('a level that stood in a document of version 2 meant nothing there, so the step stays the lowered one it showed', () => {
  // Version 2 dropped every key it did not know, without a word. "The level `lowered`, whatever stood there."
  for (const level of ['raised', 'lowered', 'higher', '', null, 7, true, ['raised'], { type: 'raised' }]) {
    let result = open2((doc) => { doc.base.edges = { type: 'step', level, width: 0.8 }; });
    assert.equal(writeDesign(result.design), now((doc) => { doc.base.edges = LOWERED(0.8); }), JSON.stringify(level));
    assert.deepEqual(notesOf(result), [UPGRADED], JSON.stringify(level));
    result = open2((doc) => { doc.rings[1].own = { edges: { type: 'step', width: 0.8, level } }; });
    assert.equal(writeDesign(result.design), now((doc) => { doc.rings[1].own = { edges: LOWERED(0.8) }; }), JSON.stringify(level));
    assert.deepEqual(notesOf(result), [UPGRADED], JSON.stringify(level));
    // On anything but a step it is an unknown key, as it was then.
    result = open2((doc) => { doc.base.edges = { type: 'bevel', level, width: 0.8 }; });
    assert.equal(writeDesign(result.design), now((doc) => { doc.base.edges = { type: 'bevel', width: 0.8 }; }));
    assert.deepEqual(notesOf(result), [UPGRADED, 'tidying key-dropped base.edges.level']);
  }
});

test('a document of version 2 that nobody had cleaned: own values on ring A, a third ring, and values equal to the base', () => {
  let result = open2((doc) => { doc.rings[0].own = { edges: { type: 'step', width: 0.8 } }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.edges = LOWERED(0.8); doc.rings[1].own = { edges: { type: 'none' } }; }));
  assert.deepEqual(notesOf(result), [UPGRADED, 'tidying own-folded rings[0].own.edges']);
  // Equal in version 2 is equal today, also where one of the two names a level.
  result = open2((doc) => { doc.base.edges = { type: 'step', width: 0.8 }; doc.rings[1].own = { edges: { width: 0.8, level: 'raised', type: 'step' } }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.edges = LOWERED(0.8); }));
  assert.deepEqual(notesOf(result), [UPGRADED, 'tidying own-equal rings[1].own.edges']);
  result = open2((doc) => { doc.rings.push({ own: { edges: { type: 'step', width: 0.8 } } }); });
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(notesOf(result), [UPGRADED, 'correction ring-dropped rings[2]']);
});

test('what was wrong with a step of version 2 is still said, and its level is no part of that', () => {
  let result = open2((doc) => { doc.base.edges = { type: 'step' }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.base.edges = LOWERED(0.8); }));
  assert.deepEqual(notesOf(result), [UPGRADED, 'correction default base.edges.width']);
  result = open2((doc) => { doc.rings[1].own = { edges: { type: 'step', width: 3 } }; });
  assert.equal(writeDesign(result.design), now((doc) => { doc.rings[1].own = { edges: LOWERED(1.1) }; }));
  assert.deepEqual(notesOf(result), [UPGRADED, 'correction moved rings[1].own.edges.width']);
  // Of the wrong type altogether: nothing to give a level to, and never a crash.
  for (const edges of [undefined, null, 7, 'step', [], [{ type: 'step', width: 0.8 }], { type: ['step'] }]) {
    result = open2((doc) => { doc.base.edges = edges; });
    assert.equal(writeDesign(result.design), CLASSIC, JSON.stringify(edges));
    assert.deepEqual(notesOf(result).length, 2, JSON.stringify(edges));
  }
  for (const change of [(doc) => { doc.base = null; }, (doc) => { doc.rings[1] = 7; }, (doc) => { doc.rings[1].own = [{ edges: { type: 'step' } }]; }]) assert.equal(open2(change).status, 'ok');
  for (const rings of [undefined, null, 'two', {}, []]) assert.deepEqual(open2((doc) => { doc.rings = rings; }), { status: 'damaged' });
});

test('an old design keeps its ring whatever a step starts on: the level does not come from the library', () => {
  const tuned = copyOf(library);
  tuned.details.edges.find(({ id }) => id === 'step').level.start = 'raised';
  const doc = JSON.parse(CLASSIC_2);
  doc.base.edges = { type: 'step', width: 0.8 };
  assert.equal(normaliseDesign(doc, tuned).design.base.edges.level, 'lowered');
  // And it is that start value that a step of today gets where its level is missing.
  assert.equal(normaliseDesign({ ...doc, version: 3 }, tuned).design.base.edges.level, 'raised');
});

test('the upgrade from version 2 leaves the document it was given as it was', () => {
  const doc = JSON.parse(CLASSIC_2);
  Object.assign(doc.base, { edges: { type: 'step', width: 0.8 } });
  doc.rings[1].own = { edges: { type: 'step', width: 0.5, level: 'raised' } };
  const before = JSON.stringify(deepFreeze(doc));
  assert.equal(normaliseDesign(doc, library).status, 'ok');
  assert.equal(JSON.stringify(doc), before);
});

test('random documents of version 2: no ring comes out raised, and each comes out as version 3 has it', () => {
  const random = randomSource(20261229);
  const width = () => random.pick([0.5, 0.65, 0.8, 1.1, 0.2, 3, undefined, 'wide']);
  const step = () => ({ type: 'step', width: width(), ...(random.chance(0.4) ? { level: random.pick(['raised', 'lowered', 'x', null]) } : {}) });
  const junk = [undefined, null, 7, 'step', 'raised', [], {}, { type: 'raised' }, { type: 'bevel', level: 'raised', width: 0.8 }, { edges: { type: 'step', width: 0.8 } }];
  let steps = 0;
  for (let round = 0; round < 3000; round += 1) {
    const doc = JSON.parse(CLASSIC_2);
    const some = () => (random.chance(0.8) ? step() : random.pick(junk));
    if (random.chance(0.8)) doc.base.edges = some();
    if (random.chance(0.5)) doc.rings[0].own = random.chance(0.9) ? { edges: some() } : random.pick(junk);
    if (random.chance(0.7)) doc.rings[1].own = random.chance(0.9) ? { edges: some(), middle: random.pick([undefined, some()]) } : random.pick(junk);
    const result = normaliseDesign(doc, library);
    assert.equal(result.status, 'ok');
    const text = writeDesign(result.design);
    assert.doesNotMatch(text, /raised/, JSON.stringify(doc));
    assert.equal((text.match(/"type":"step"/g) ?? []).length, (text.match(/"type":"step","level":"lowered","width":/g) ?? []).length, text);
    steps += (text.match(/"type":"step"/g) ?? []).length;
    // Nothing is ever said about a level.
    assert.deepEqual(notesOf(result).filter((note) => note.startsWith('correction') && note.endsWith('.level')), [], JSON.stringify(doc));
    const again = readDesign(text, library);
    assert.equal(writeDesign(again.design), text);
    assert.deepEqual(again.notes, []);
  }
  assert.ok(steps > 3000, `only ${steps} steps`);
});

// ── The undo steps saved in the browser (section 32) ────────────────────────

test('a saved step about the finish is read as the same step about the surface', () => {
  const upgraded = (operation, args) => upgradeStep({ operation, args });
  // "`setFinish` is read as `setSurface`, and `finish` in `overrideRing` and `linkRing` as `surface`."
  assert.deepEqual(upgraded('setFinish', { finish: 'matte' }), { operation: 'setSurface', args: { surface: MATTE } });
  assert.deepEqual(upgraded('setFinish', { finish: 'polished' }), { operation: 'setSurface', args: { surface: POLISHED } });
  assert.deepEqual(upgraded('overrideRing', { ring: 1, property: 'finish', value: 'matte' }), { operation: 'overrideRing', args: { ring: 1, property: 'surface', value: MATTE } });
  assert.deepEqual(upgraded('overrideRing', { ring: 0, property: 'finish', value: 'polished' }), { operation: 'overrideRing', args: { ring: 0, property: 'surface', value: POLISHED } });
  assert.deepEqual(upgraded('linkRing', { ring: 1, property: 'finish' }), { operation: 'linkRing', args: { ring: 1, property: 'surface' } });
});

test('a saved step that set a step along the edges set a lowered one', () => {
  const upgraded = (operation, args) => JSON.stringify(upgradeStep({ operation, args }).args);
  // "`setEdges` and `overrideRing` with a step get the level `lowered` where it is missing."
  assert.equal(upgraded('setEdges', { edges: { type: 'step', width: 0.8 } }), '{"edges":{"type":"step","level":"lowered","width":0.8}}');
  assert.equal(upgraded('overrideRing', { ring: 1, property: 'edges', value: { type: 'step', width: 1.1 } }), '{"ring":1,"property":"edges","value":{"type":"step","level":"lowered","width":1.1}}');
  assert.equal(upgraded('overrideRing', { ring: 0, property: 'edges', value: { type: 'step', width: 0.5 } }), '{"ring":0,"property":"edges","value":{"type":"step","level":"lowered","width":0.5}}');
});

test('every other saved step stays as it is, and so does one that is upgraded already', () => {
  const steps = [
    ['startFrom', { design: 'bold' }], ['setRingCount', { count: 1 }], ['setMetal', { metal: 'platinum-950' }], ['open', {}], ['setName', { ring: 0, name: 'finish' }],
    ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }], ['overrideRing', { ring: 1, property: 'width', value: 5 }], ['linkRing', { ring: 0, property: 'width' }],
    ['setSurface', { surface: MATTE }], ['overrideRing', { ring: 1, property: 'surface', value: MATTE }], ['linkRing', { ring: 1, property: 'surface' }],
    ...['lowered', 'raised'].flatMap((level) => [['setEdges', { edges: { type: 'step', level, width: 0.8 } }], ['overrideRing', { ring: 1, property: 'edges', value: { type: 'step', level, width: 0.8 } }]]),
    ['setEdges', { edges: { type: 'bevel', width: 0.8 } }], ['setEdges', { edges: { type: 'none' } }], ['overrideRing', { ring: 0, property: 'edges', value: { type: 'beads', size: 0.5 } }], ['linkRing', { ring: 0, property: 'edges' }],
    // No step along the edges, whatever it looks like.
    ['overrideRing', { ring: 0, property: 'middle', value: { type: 'step', width: 0.8 } }], ['setMiddle', { middle: { type: 'step', width: 0.8 } }],
  ].map(([operation, args]) => ({ operation, args }));
  for (const step of steps) assert.equal(upgradeStep(step), step, JSON.stringify(step));
});

test('a damaged step never breaks the upgrade, which leaves the one it was given as it was', () => {
  for (const step of [undefined, null, 7, 'setFinish', [], [{ operation: 'setFinish' }], {}, { operation: 7 }, { operation: ['setFinish'], args: {} }, { operation: '__proto__', args: {} },
    { operation: 'overrideRing' }, { operation: 'linkRing', args: null }, { operation: 'overrideRing', args: 'finish' }, { operation: 'overrideRing', args: { property: ['finish'] } },
    ...[undefined, null, 7, 'step', [], ['step'], {}, { type: ['step'] }].flatMap((value) => [{ operation: 'setEdges', args: { edges: value } }, { operation: 'overrideRing', args: { ring: 1, property: 'edges', value } }]),
    { operation: 'setEdges' }, { operation: 'setEdges', args: null }, { operation: 'setEdges', args: [] }]) {
    assert.equal(upgradeStep(step), step, JSON.stringify(step));
  }
  // Without arguments version 1 could still walk it, so it keeps its new name.
  for (const args of [undefined, null, 7, 'matte', []]) assert.equal(upgradeStep({ operation: 'setFinish', args }).operation, 'setSurface', JSON.stringify(args));
  // A finish nobody knew: the step stays, without a value to go by.
  assert.deepEqual(upgradeStep({ operation: 'setFinish', args: { finish: 'hammered' } }), { operation: 'setSurface', args: { surface: null } });
  assert.deepEqual(upgradeStep({ operation: 'overrideRing', args: { ring: 1, property: 'finish', value: ['matte'] } }), { operation: 'overrideRing', args: { ring: 1, property: 'surface', value: null } });
  const step = deepFreeze({ operation: 'overrideRing', args: { ring: 1, property: 'finish', value: 'matte' } });
  assert.notEqual(upgradeStep(step), step);
  assert.deepEqual(step, { operation: 'overrideRing', args: { ring: 1, property: 'finish', value: 'matte' } });
  const edged = deepFreeze({ operation: 'setEdges', args: { edges: { type: 'step', width: 0.8 } } });
  assert.notEqual(upgradeStep(edged), edged);
  assert.deepEqual(edged, { operation: 'setEdges', args: { edges: { type: 'step', width: 0.8 } } });
});

// ── The way through the versions ────────────────────────────────────────────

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
