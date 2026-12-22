// The design document and its cleaner (design document, section 14).
// Expected values are the document's own text and tables.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { SCHEMA, VERSION } from '../core/fields.js';
import {
  firstDesign, normaliseDesign, readDesign, writeDesign, ringDesign, sameValue, isCorrected,
} from '../core/design.js';

const library = loadLibrary();

// Section 14, "The Classic pair, which a first visit starts with, in normal form".
const CLASSIC = '{"schema":"ringcreator.design","version":1,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","finish":"polished","details":[]},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}';

// Section 14, the pair from the mockups, as printed there.
const EXAMPLE = readFileSync(new URL('./fixtures/design-v1.json', import.meta.url), 'utf8');

const classic = () => JSON.parse(CLASSIC);
const example = () => JSON.parse(EXAMPLE);
/** The Classic pair with one thing changed. */
const withChange = (change) => { const doc = classic(); change(doc); return doc; };
const clean = (input) => normaliseDesign(input, library);
const corrections = (result) => result.notes.filter((note) => note.kind === 'correction');
const tidyings = (result) => result.notes.filter((note) => note.kind === 'tidying');
const codes = (notes) => notes.map((note) => `${note.code} ${note.path}`);

// ── The text ────────────────────────────────────────────────────────────────

test('the Classic pair is written as section 14 gives it, byte for byte', () => {
  assert.equal(writeDesign(firstDesign(library)), CLASSIC);
});

test('a first design for one ring is the Classic design with ring A alone', () => {
  const expected = classic();
  expected.rings.pop();
  assert.equal(writeDesign(firstDesign(library, 1)), JSON.stringify(expected));
});

test('the schema name and the version are those of section 14', () => {
  assert.equal(SCHEMA, 'ringcreator.design');
  assert.equal(VERSION, 1);
});

test('a design in normal form passes the cleaner unchanged and without a note', () => {
  for (const text of [CLASSIC, JSON.stringify(example())]) {
    const result = clean(JSON.parse(text));
    assert.equal(result.status, 'ok');
    assert.equal(writeDesign(result.design), text);
    assert.deepEqual(result.notes, []);
    assert.equal(isCorrected(result), false);
  }
});

test('the cleaner does not change what it is given', () => {
  const input = withChange((doc) => { doc.base.width = 99; doc.rings[0].own = { metal: 'platinum-950' }; doc.extra = { a: [1] }; });
  const before = JSON.stringify(input);
  clean(input);
  assert.equal(JSON.stringify(input), before);
});

test('keys come in the order of the table of section 14', () => {
  const { design } = clean({
    rings: [
      { name: 'Sam', own: {}, size: { method: 'screen', diameter: 17.5 } },
      { own: { finish: 'matte', metal: 'platinum-950', thickness: 2, width: 5, profile: { edge: 0.2, inside: 0, dome: 0, type: 'flat' } }, name: 'Robin', size: { method: 'average', diameter: 20 } },
    ],
    base: { details: [], finish: 'polished', metal: 'gold-yellow-14k', thicknessFollows: false, thickness: 1.7, width: 4, profile: { edge: 0.6, inside: 0.22, dome: 0.36, type: 'court' } },
    version: 1,
    schema: 'ringcreator.design',
  });
  assert.equal(writeDesign(design), '{"schema":"ringcreator.design","version":1,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":false,"metal":"gold-yellow-14k","finish":"polished","details":[]},"rings":[{"size":{"diameter":17.5,"method":"screen"},"name":"Sam"},{"size":{"diameter":20,"method":"average"},"name":"Robin","own":{"profile":{"type":"flat","dome":0,"inside":0,"edge":0.2},"width":5,"thickness":2,"metal":"platinum-950","finish":"matte"}}]}');
});

// ── Three answers ───────────────────────────────────────────────────────────

test('damaged: not an object, a wrong schema name, a version that is no whole number from 1, or no ring', () => {
  const damaged = [
    undefined, null, 7, 'text', true, [], [classic()],
    withChange((doc) => { delete doc.schema; }),
    withChange((doc) => { doc.schema = 'vasecreator.design'; }),
    withChange((doc) => { delete doc.version; }),
    withChange((doc) => { doc.version = 0; }),
    withChange((doc) => { doc.version = -1; }),
    withChange((doc) => { doc.version = 1.5; }),
    withChange((doc) => { doc.version = '1'; }),
    withChange((doc) => { doc.version = NaN; }),
    withChange((doc) => { delete doc.rings; }),
    withChange((doc) => { doc.rings = []; }),
    withChange((doc) => { doc.rings = { 0: doc.rings[0] }; }),
    withChange((doc) => { doc.rings = 'two'; }),
  ];
  for (const input of damaged) assert.deepEqual(clean(input), { status: 'damaged' }, JSON.stringify(input));
});

test('newer: a version above the app\'s, whatever else the document holds', () => {
  assert.deepEqual(clean(withChange((doc) => { doc.version = VERSION + 1; })), { status: 'newer' });
  assert.deepEqual(clean({ schema: 'ringcreator.design', version: 99, somethingNew: true }), { status: 'newer' });
});

test('text that is not JSON is damaged; text that is, is cleaned', () => {
  assert.deepEqual(readDesign('{"schema":', library), { status: 'damaged' });
  assert.deepEqual(readDesign('', library), { status: 'damaged' });
  assert.deepEqual(readDesign(undefined, library), { status: 'damaged' });
  const result = readDesign(CLASSIC, library);
  assert.equal(result.status, 'ok');
  assert.equal(writeDesign(result.design), CLASSIC);
});

// ── Defaults ────────────────────────────────────────────────────────────────

test('a missing field gets the Classic pair\'s value; a size the average of that ring; following is off', () => {
  const result = clean({ schema: 'ringcreator.design', version: 1, rings: [{}, {}] });
  const expected = classic();
  expected.base.thicknessFollows = false; // "so that a thickness that came in is never replaced by itself"
  assert.equal(writeDesign(result.design), JSON.stringify(expected));
  assert.equal(isCorrected(result), true);
  assert.deepEqual(codes(result.notes), ['default base', 'default rings[0].size', 'default rings[1].size']);
});

test('each missing field of the base is a correction of its own', () => {
  const result = clean({ schema: 'ringcreator.design', version: 1, base: {}, rings: [{ size: { diameter: 17.5, method: 'average' } }] });
  assert.deepEqual(codes(corrections(result)), ['default base.profile', 'default base.width', 'default base.thickness',
    'default base.thicknessFollows', 'default base.metal', 'default base.finish', 'default base.details']);
});

test('a value of the wrong type gets the default and is never converted', () => {
  const cases = [
    [(doc) => { doc.base.width = '5'; }, (doc) => { doc.base.width = 4; }, 'default base.width'],
    [(doc) => { doc.base.width = 6; doc.base.thickness = '2'; }, (doc) => { doc.base.width = 6; doc.base.thickness = 1.7; }, 'default base.thickness'],
    [(doc) => { doc.base.width = NaN; }, () => {}, 'default base.width'],
    [(doc) => { doc.base.thickness = Infinity; }, () => {}, 'default base.thickness'],
    [(doc) => { doc.base.thicknessFollows = 'true'; }, (doc) => { doc.base.thicknessFollows = false; }, 'default base.thicknessFollows'],
    [(doc) => { doc.base.thicknessFollows = 1; }, (doc) => { doc.base.thicknessFollows = false; }, 'default base.thicknessFollows'],
    [(doc) => { doc.base.metal = 7; }, () => {}, 'default base.metal'],
    [(doc) => { doc.base.finish = ['matte']; }, () => {}, 'default base.finish'],
    [(doc) => { doc.base.profile = 'flat'; }, () => {}, 'default base.profile'],
    [(doc) => { doc.base.profile.dome = '0.5'; }, () => {}, 'default base.profile.dome'],
    [(doc) => { doc.base = [doc.base]; }, (doc) => { doc.base.thicknessFollows = false; }, 'default base'],
    [(doc) => { doc.rings[1] = 'ring'; }, () => {}, 'default rings[1]'],
    [(doc) => { doc.rings[0].size = 17.5; }, () => {}, 'default rings[0].size'],
    [(doc) => { doc.rings[1].size.diameter = '20'; }, () => {}, 'default rings[1].size.diameter'],
    [(doc) => { doc.rings[0].name = 7; }, () => {}, 'default rings[0].name'],
  ];
  for (const [change, expectedChange, note] of cases) {
    const result = clean(withChange(change));
    assert.equal(writeDesign(result.design), JSON.stringify(withChange(expectedChange)), note);
    assert.deepEqual(codes(corrections(result)), [note]);
  }
});

test('an unknown shape, metal or finish gets the default', () => {
  const result = clean(withChange((doc) => { doc.base.profile.type = 'signet'; doc.base.metal = 'titanium'; doc.base.finish = 'hammered'; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['default base.profile.type', 'default base.metal', 'default base.finish']);
});

test('a size without a diameter becomes the average of that ring, not measured', () => {
  const result = clean(withChange((doc) => { doc.rings[0].size = { method: 'screen' }; doc.rings[1].size = { method: 'ruler', diameter: null }; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['default rings[0].size.diameter', 'default rings[1].size.diameter']);
});

test('a size with a missing or unknown way of measuring becomes the average of that ring', () => {
  // "For a size the average of that ring": ring A goes to 17.5 though 20.0 is nearer to 19.5,
  // and ring B to 20.0 though 17.5 is nearer to 15.
  const result = clean(withChange((doc) => { doc.rings[0].size = { diameter: 19.5 }; doc.rings[1].size = { diameter: 15, method: 'testring' }; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['default rings[0].size.method', 'default rings[1].size.method']);
});

test('a number halfway between two steps goes up, as everywhere in the design', () => {
  // Read as decimals: 0.145 is halfway between 0.14 and 0.15, whatever its binary form.
  const result = clean(withChange((doc) => {
    doc.base.thicknessFollows = false;
    doc.base.profile = { type: 'court', dome: 0.285, inside: 0.145, edge: 0.565 };
    doc.base.width = 4.35; doc.base.thickness = 1.65;
    doc.rings[0].size = { diameter: 17.335, method: 'known' };
  }));
  assert.deepEqual(result.design.base.profile, { type: 'court', dome: 0.29, inside: 0.15, edge: 0.57 });
  assert.equal(result.design.base.width, 4.4);
  assert.equal(result.design.base.thickness, 1.7);
  assert.equal(result.design.rings[0].size.diameter, 17.34);
  // Just under the half it goes down.
  const under = clean(withChange((doc) => { doc.base.width = 4.349; doc.base.profile.edge = 0.5649; }));
  assert.equal(under.design.base.width, 4.3);
  assert.equal(under.design.base.profile.edge, 0.56);
});

// ── Ranges and steps ────────────────────────────────────────────────────────

test('a number outside its range moves to the nearest end', () => {
  const ends = [
    ['width', 0, 1.5], ['width', 1.4, 1.5], ['width', 10.1, 10], ['width', 1e308, 10], ['width', -3, 1.5],
    ['thickness', 0.7, 0.8], ['thickness', 3.1, 3], ['thickness', 0, 0.8],
  ];
  for (const [key, given, expected] of ends) {
    const result = clean(withChange((doc) => { doc.base[key] = given; }));
    assert.equal(result.design.base[key], expected, `${key} ${given}`);
    assert.deepEqual(codes(corrections(result)), [`moved base.${key}`]);
  }
  for (const [given, expected] of [[13.99, 14], [24.01, 24], [0, 14], [1000, 24]]) {
    const result = clean(withChange((doc) => { doc.rings[0].size = { diameter: given, method: 'known' }; }));
    assert.equal(result.design.rings[0].size.diameter, expected);
    assert.deepEqual(codes(corrections(result)), ['moved rings[0].size.diameter']);
  }
});

test('the ends of each range are themselves allowed', () => {
  const doc = withChange((d) => {
    d.base.width = 1.5; d.base.thickness = 3; d.base.thicknessFollows = false;
    d.rings[0].size = { diameter: 14, method: 'known' }; d.rings[1].size = { diameter: 24, method: 'ruler' };
    d.base.profile = { type: 'court', dome: 0.55, inside: 0.1, edge: 1 };
  });
  const result = clean(doc);
  assert.equal(writeDesign(result.design), JSON.stringify(doc));
  assert.deepEqual(result.notes, []);
});

test('a number moves onto its step: width and thickness 0.1, proportions and diameters 0.01', () => {
  const result = clean(withChange((doc) => {
    doc.base.width = 4.26; doc.base.thickness = 1.74; doc.base.profile.dome = 0.333; doc.base.profile.edge = 0.6049;
    doc.rings[0].size = { diameter: 17.456, method: 'known' };
  }));
  assert.equal(result.design.base.width, 4.3);
  assert.equal(result.design.base.thickness, 1.7);
  assert.deepEqual(result.design.base.profile, { type: 'court', dome: 0.33, inside: 0.22, edge: 0.6 });
  assert.equal(result.design.rings[0].size.diameter, 17.46);
  assert.deepEqual(codes(corrections(result)), ['moved base.profile.dome', 'moved base.profile.edge', 'moved base.width',
    'moved base.thickness', 'moved rings[0].size.diameter']);
});

test('fine-tuning stays within the ranges of its shape, and a value the shape does not use is 0', () => {
  // Section 14: court dome 0.20–0.55, inside 0.10–0.35, edge 0–1.
  let result = clean(withChange((doc) => { doc.base.profile = { type: 'court', dome: 0.9, inside: 0.05, edge: 1.2 }; }));
  assert.deepEqual(result.design.base.profile, { type: 'court', dome: 0.55, inside: 0.1, edge: 1 });
  // Flat uses neither dome nor inside; half-round's dome runs 0.75–0.90; knife-edge's inside 0–0.20.
  result = clean(withChange((doc) => { doc.base.profile = { type: 'flat', dome: 0.3, inside: 0.2, edge: -1 }; }));
  assert.deepEqual(result.design.base.profile, { type: 'flat', dome: 0, inside: 0, edge: 0 });
  assert.deepEqual(codes(corrections(result)), ['moved base.profile.dome', 'moved base.profile.inside', 'moved base.profile.edge']);
  result = clean(withChange((doc) => { doc.base.profile = { type: 'half-round', dome: 0.5, inside: 0.5, edge: 0.6 }; }));
  assert.deepEqual(result.design.base.profile, { type: 'half-round', dome: 0.75, inside: 0, edge: 0.6 });
  result = clean(withChange((doc) => { doc.base.profile = { type: 'knife-edge', dome: 0.71, inside: 0.21, edge: 0.7 }; }));
  assert.deepEqual(result.design.base.profile, { type: 'knife-edge', dome: 0.7, inside: 0.2, edge: 0.7 });
});

test('a missing proportion gets the Classic pair\'s value, moved into the range of the shape', () => {
  // Classic: dome 0.36, inside 0.22, edge 0.6. Half-round: dome from 0.75, no inside curve.
  const result = clean(withChange((doc) => { doc.base.profile = { type: 'half-round' }; }));
  assert.deepEqual(result.design.base.profile, { type: 'half-round', dome: 0.75, inside: 0, edge: 0.6 });
});

test('a number is written the shortest way', () => {
  const result = clean(withChange((doc) => { doc.base.width = 4.000000001; doc.base.thickness = 1.7000000001; doc.rings[1].size.diameter = 20.0; }));
  assert.equal(writeDesign(result.design), CLASSIC);
});

// ── Rings ───────────────────────────────────────────────────────────────────

test('a third ring is dropped, and that is a correction', () => {
  const result = clean(withChange((doc) => { doc.rings.push({ size: { diameter: 19, method: 'known' } }, { size: { diameter: 18, method: 'known' } }); }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['ring-dropped rings[2]', 'ring-dropped rings[3]']);
});

test('a gap in the list of rings is a ring of the wrong type, not a ring to skip', () => {
  // Found by the random test below: Array.prototype.map passes over a gap.
  const doc = classic();
  const rings = [];
  rings[1] = doc.rings[1];
  doc.rings = rings;
  const result = clean(doc);
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['default rings[0]']);
});

test('unknown keys are dropped, and that is tidying', () => {
  const result = clean(withChange((doc) => {
    doc.step = 'done'; doc.base.engraving = 'forever'; doc.base.profile.bevel = 1; doc.rings[0].finger = 'left';
    doc.rings[0].size.unit = 'mm'; doc.rings[1].own = { width: 5, stones: 3 };
  }));
  assert.equal(result.design.rings[1].own.width, 5);
  assert.deepEqual(Object.keys(result.design.rings[1].own), ['width']);
  assert.deepEqual(corrections(result), []);
  assert.deepEqual(codes(tidyings(result)), ['key-dropped step', 'key-dropped base.engraving', 'key-dropped base.profile.bevel',
    'key-dropped rings[0].finger', 'key-dropped rings[0].size.unit', 'key-dropped rings[1].own.stones', 'follows-off base.thicknessFollows']);
  assert.equal(isCorrected(result), false);
});

test('details are emptied in M1', () => {
  const result = clean(withChange((doc) => { doc.base.details = [{ type: 'milgrain' }]; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['details-emptied base.details']);
  assert.deepEqual(codes(corrections(clean(withChange((doc) => { doc.base.details = 'none'; })))), ['default base.details']);
});

test('a name is cut to 24 characters, counted as Unicode code points', () => {
  const long = 'Maximiliaan-Alexander van der Heijden'; // 37 characters
  let result = clean(withChange((doc) => { doc.rings[0].name = long; }));
  assert.equal(result.design.rings[0].name, 'Maximiliaan-Alexander va'); // the first 24
  assert.deepEqual(codes(corrections(result)), ['name-cut rings[0].name']);
  // 25 rings (💍 is one code point, two UTF-16 units): 24 stay whole.
  result = clean(withChange((doc) => { doc.rings[1].name = '💍'.repeat(25); }));
  assert.equal(result.design.rings[1].name, '💍'.repeat(24));
  // Exactly 24 code points is no correction.
  result = clean(withChange((doc) => { doc.rings[1].name = '💍'.repeat(24); }));
  assert.deepEqual(result.notes, []);
});

test('hidden signs that turn the text, and the spaces at both ends, come off a name (D136)', () => {
  const nameOf = (name) => {
    const result = clean(withChange((doc) => { doc.rings[0].name = name; }));
    assert.equal(isCorrected(result), false, 'tidying, not a correction');
    return result.design.rings[0].name;
  };
  // U+202E turns what follows around; U+2066 and U+2069 set a part apart; U+200E is a mark.
  assert.equal(nameOf('\u202eSam'), 'Sam');
  assert.equal(nameOf('Sam \u2066de\u2069 Wit\u200e'), 'Sam de Wit');
  assert.equal(nameOf('  Sam\u00a0\n'), 'Sam');
  // A name in Hebrew keeps its letters, and an emoji its joiner (U+200D).
  assert.equal(nameOf('\u05e0\u05d5\u05e2\u05d4'), '\u05e0\u05d5\u05e2\u05d4');
  assert.equal(nameOf('\u{1F469}\u200d\u{1F33E}'), '\u{1F469}\u200d\u{1F33E}');
  // Nothing left is no name.
  assert.equal(nameOf('   '), undefined);
  assert.equal(nameOf('\u202e \u202c'), undefined);
});

test('signs and spaces come off before a name is cut, and a cut name does not end in a space', () => {
  // 4 spaces and 24 letters: only the spaces go.
  let result = clean(withChange((doc) => { doc.rings[0].name = `    ${'a'.repeat(24)}`; }));
  assert.equal(result.design.rings[0].name, 'a'.repeat(24));
  assert.equal(isCorrected(result), false);
  // The 24th character is the space.
  result = clean(withChange((doc) => { doc.rings[0].name = `${'a'.repeat(23)} bcd`; }));
  assert.equal(result.design.rings[0].name, 'a'.repeat(23));
  assert.deepEqual(codes(corrections(result)), ['name-cut rings[0].name']);
  // What comes out goes in unchanged.
  assert.deepEqual(clean(result.design).notes, []);
});

test('an empty name is no name', () => {
  const result = clean(withChange((doc) => { doc.rings[0].name = ''; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.equal(isCorrected(result), false);
});

test('an average size that is neither 17.5 nor 20.0 mm moves to the nearer of the two', () => {
  // Section 14: "18.75 mm goes to 20.0". Under the middle it goes down.
  for (const [given, expected] of [[18.75, 20], [18.74, 17.5], [14, 17.5], [24, 20], [19, 20], [17.51, 17.5]]) {
    const result = clean(withChange((doc) => { doc.rings[0].size.diameter = given; }));
    assert.deepEqual(result.design.rings[0].size, { diameter: expected, method: 'average' }, `${given}`);
    assert.deepEqual(codes(corrections(result)), ['average-moved rings[0].size.diameter']);
  }
  // Ring A at the larger average and ring B at the smaller are both fine: each ring has the switch.
  const swapped = clean(withChange((doc) => { doc.rings[0].size.diameter = 20; doc.rings[1].size.diameter = 17.5; }));
  assert.deepEqual(swapped.notes, []);
});

// ── Own values ──────────────────────────────────────────────────────────────

test('an own value of the wrong type, or with an unknown shape, metal or finish, is dropped', () => {
  const invalid = [
    { width: '5' }, { thickness: null }, { metal: 'titanium' }, { finish: 'hammered' }, { metal: 5 },
    { profile: 'flat' }, { profile: { type: 'signet', dome: 0, inside: 0, edge: 0.2 } },
    { profile: { type: 'flat', dome: 0, inside: 0 } }, { profile: { type: 'flat', dome: '0', inside: 0, edge: 0.2 } },
  ];
  for (const own of invalid) {
    const result = clean(withChange((doc) => { doc.rings[1].own = own; }));
    assert.equal(writeDesign(result.design), CLASSIC, JSON.stringify(own));
    assert.deepEqual(codes(corrections(result)), [`own-dropped rings[1].own.${Object.keys(own)[0]}`]);
  }
  const result = clean(withChange((doc) => { doc.rings[1].own = 'wider'; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['own-dropped rings[1].own']);
});

test('an own number moves into its range and onto its step like any other', () => {
  const result = clean(withChange((doc) => { doc.rings[1].own = { width: 12, thickness: 1.96, profile: { type: 'd-shape', dome: 0.99, inside: 0.3, edge: 0.455 } }; }));
  assert.deepEqual(result.design.rings[1].own, { profile: { type: 'd-shape', dome: 0.65, inside: 0, edge: 0.46 }, width: 10, thickness: 2 });
  assert.deepEqual(codes(corrections(result)), ['moved rings[1].own.profile.dome', 'moved rings[1].own.profile.inside',
    'moved rings[1].own.profile.edge', 'moved rings[1].own.width', 'moved rings[1].own.thickness']);
});

test('an own value equal to the base is dropped, and that is tidying', () => {
  const result = clean(withChange((doc) => {
    doc.rings[1].own = { profile: { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 }, width: 4, thickness: 1.7, metal: 'gold-yellow-14k', finish: 'polished' };
  }));
  assert.equal(writeDesign(result.design), CLASSIC); // following stays on: ring B has nothing of its own left
  assert.deepEqual(corrections(result), []);
  assert.deepEqual(codes(tidyings(result)), ['own-equal rings[1].own.profile', 'own-equal rings[1].own.width',
    'own-equal rings[1].own.thickness', 'own-equal rings[1].own.metal', 'own-equal rings[1].own.finish']);
});

test('a shape that differs in one proportion only is an own shape', () => {
  const own = { profile: { type: 'court', dome: 0.36, inside: 0.22, edge: 0.61 } };
  const result = clean(withChange((doc) => { doc.base.thicknessFollows = false; doc.rings[1].own = own; }));
  assert.deepEqual(result.design.rings[1].own, own);
  assert.deepEqual(result.notes, []);
});

test('own values on ring A are folded in: the base takes them, and ring B keeps the old base value', () => {
  const result = clean(withChange((doc) => {
    doc.base.thicknessFollows = false;
    doc.rings[0].own = { width: 6, metal: 'platinum-950' };
  }));
  assert.equal(result.design.base.width, 6);
  assert.equal(result.design.base.metal, 'platinum-950');
  assert.equal('own' in result.design.rings[0], false);
  assert.deepEqual(result.design.rings[1].own, { width: 4, metal: 'gold-yellow-14k' });
  assert.deepEqual(corrections(result), []);
  assert.deepEqual(codes(tidyings(result)), ['own-folded rings[0].own.width', 'own-folded rings[0].own.metal']);
  // Each ring shows what it showed.
  assert.equal(ringDesign(result.design, 0).width, 6);
  assert.equal(ringDesign(result.design, 1).width, 4);
});

test('folding in leaves ring B the own value it already has', () => {
  // Ring A 6 mm, ring B 5 mm, base 4 mm: ring B stays 5.
  let result = clean(withChange((doc) => { doc.base.thicknessFollows = false; doc.rings[0].own = { width: 6 }; doc.rings[1].own = { width: 5 }; }));
  assert.equal(result.design.base.width, 6);
  assert.deepEqual(result.design.rings[1].own, { width: 5 });
  // Ring A 6 mm, ring B 6 mm: now equal, so nothing of its own is left.
  result = clean(withChange((doc) => { doc.base.thicknessFollows = false; doc.rings[0].own = { width: 6 }; doc.rings[1].own = { width: 6 }; }));
  assert.equal(result.design.base.width, 6);
  assert.equal('own' in result.design.rings[1], false);
});

test('an own value on ring A that equals the base is simply dropped, and ring B gets nothing', () => {
  const result = clean(withChange((doc) => { doc.rings[0].own = { width: 4, metal: 'gold-yellow-14k' }; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(corrections(result), []);
  assert.deepEqual(codes(tidyings(result)), ['own-equal rings[0].own.width', 'own-equal rings[0].own.metal']);
});

test('on a single ring, own values simply become the base', () => {
  const result = clean(withChange((doc) => { doc.rings.pop(); doc.rings[0].own = { width: 6, finish: 'matte' }; }));
  assert.equal(result.design.base.width, 6);
  assert.equal(result.design.base.finish, 'matte');
  assert.deepEqual(Object.keys(result.design.rings[0]), ['size']);
  assert.equal(isCorrected(result), false);
});

test('following is switched off where ring B has its own shape, width or thickness, and only there', () => {
  const flat = { type: 'flat', dome: 0, inside: 0, edge: 0.2 };
  for (const own of [{ profile: flat }, { width: 5 }, { thickness: 2 }]) {
    const result = clean(withChange((doc) => { doc.rings[1].own = own; }));
    assert.equal(result.design.base.thicknessFollows, false, JSON.stringify(own));
    assert.deepEqual(codes(result.notes), ['follows-off base.thicknessFollows']);
    assert.equal(isCorrected(result), false);
  }
  const result = clean(withChange((doc) => { doc.rings[1].own = { metal: 'platinum-950', finish: 'matte' }; }));
  assert.equal(result.design.base.thicknessFollows, true);
  assert.deepEqual(result.notes, []);
  // Ring A's own width leaves ring B with the old one: following goes off too.
  const folded = clean(withChange((doc) => { doc.rings[0].own = { width: 6 }; }));
  assert.equal(folded.design.base.thicknessFollows, false);
});

// ── Helpers on a clean design ───────────────────────────────────────────────

test('what a ring shows: the base, with ring B\'s own values over it', () => {
  const design = clean(example()).design;
  assert.deepEqual(ringDesign(design, 0), {
    profile: { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 }, width: 4, thickness: 1.7, metal: 'gold-yellow-14k', finish: 'polished',
  });
  assert.equal(ringDesign(design, 1).width, 5);
  assert.equal(ringDesign(design, 1).thickness, 1.7);
});

test('two values are the same when they are equal; a shape when its type and all three proportions are', () => {
  assert.equal(sameValue(4, 4), true);
  assert.equal(sameValue(4, 4.1), false);
  assert.equal(sameValue('polished', 'matte'), false);
  const court = { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 };
  assert.equal(sameValue(court, { edge: 0.6, inside: 0.22, dome: 0.36, type: 'court' }), true);
  assert.equal(sameValue(court, { ...court, edge: 0.61 }), false);
  assert.equal(sameValue(court, { ...court, type: 'flat' }), false);
});

// ── Whatever comes in ───────────────────────────────────────────────────────

test('random input never breaks the cleaner, and what comes out is in normal form', () => {
  const random = randomSource(20261221);
  const junk = [undefined, null, true, false, 0, -0, 1, -1, 0.1, 4.05, 17.5, 20, 1e308, -1e308, NaN, Infinity, -Infinity,
    '', 'court', 'flat', 'knife-edge', 'gold-white-18k', 'silver-925', 'matte', 'average', 'screen', 'x'.repeat(40), '💍'.repeat(30),
    '__proto__', 'constructor', [], {}, [[]], { type: 'flat' }, { type: 'd-shape', dome: 0.5, inside: 0, edge: 0.5 }];
  const anything = (depth) => {
    const roll = random.below(10);
    if (depth > 3 || roll < 6) return random.pick(junk);
    if (roll < 8) return Array.from({ length: random.below(4) }, () => anything(depth + 1));
    const keys = ['schema', 'version', 'base', 'rings', 'profile', 'type', 'dome', 'inside', 'edge', 'width', 'thickness',
      'thicknessFollows', 'metal', 'finish', 'details', 'size', 'diameter', 'method', 'name', 'own', 'other', 'toString'];
    return Object.fromEntries(Array.from({ length: random.below(6) }, () => [random.pick(keys), anything(depth + 1)]));
  };
  // Mostly a real design with a few places replaced, so the cleaner is reached past its first checks.
  const paths = [['base'], ['rings'], ['base', 'profile'], ['base', 'profile', 'type'], ['base', 'profile', 'dome'],
    ['base', 'profile', 'inside'], ['base', 'profile', 'edge'], ['base', 'width'], ['base', 'thickness'], ['base', 'thicknessFollows'],
    ['base', 'metal'], ['base', 'finish'], ['base', 'details'], ['rings', 0], ['rings', 1], ['rings', 2], ['rings', 0, 'size'],
    ['rings', 0, 'size', 'diameter'], ['rings', 0, 'size', 'method'], ['rings', 1, 'size', 'diameter'], ['rings', 1, 'size', 'method'],
    ['rings', 0, 'name'], ['rings', 1, 'name'], ['rings', 0, 'own'], ['rings', 1, 'own'], ['rings', 0, 'own', 'width'],
    ['rings', 1, 'own', 'width'], ['rings', 1, 'own', 'thickness'], ['rings', 1, 'own', 'profile'], ['rings', 1, 'own', 'metal'],
    ['rings', 1, 'own', 'finish'], ['rings', 0, 'own', 'profile'], ['rings', 0, 'own', 'metal'], ['version'], ['schema']];
  const mutate = () => {
    const doc = random.chance(0.5) ? classic() : example();
    for (let n = 1 + random.below(5); n > 0; n -= 1) {
      const path = random.pick(paths);
      let at = doc;
      for (const key of path.slice(0, -1)) {
        if (typeof at[key] !== 'object' || at[key] === null) at[key] = {};
        at = at[key];
      }
      at[path.at(-1)] = anything(0);
    }
    return doc;
  };
  const seen = { ok: 0, damaged: 0, newer: 0 };
  for (let round = 0; round < 4000; round += 1) {
    const input = random.chance(0.85) ? mutate() : anything(0);
    let result;
    assert.doesNotThrow(() => { result = clean(input); }, `round ${round}`);
    assert.ok(['ok', 'damaged', 'newer'].includes(result.status));
    seen[result.status] += 1;
    if (result.status !== 'ok') { assert.deepEqual(Object.keys(result), ['status']); continue; }
    for (const note of result.notes) assert.ok(['correction', 'tidying'].includes(note.kind) && note.code && typeof note.path === 'string');
    // Normal form: the text read back and cleaned again is the same text, with nothing left to say.
    const text = writeDesign(result.design);
    const again = readDesign(text, library);
    assert.equal(again.status, 'ok');
    assert.equal(writeDesign(again.design), text, `round ${round}`);
    assert.deepEqual(again.notes, [], `round ${round}: ${text}`);
    assert.ok(result.design.rings.length === 1 || result.design.rings.length === 2);
    assert.equal('own' in result.design.rings[0], false);
  }
  // The draw reaches all three answers, and mostly the third.
  assert.ok(seen.ok > 2000 && seen.damaged > 100 && seen.newer > 0, JSON.stringify(seen));
});
