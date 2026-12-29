// The design document and its cleaner (design document, sections 14 and 32).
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

// Section 32: "The Classic pair of version 4 is that of version 3 with another number."
const CLASSIC = '{"schema":"ringcreator.design","version":4,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}';

// The pair from the mockups (section 14) with something in each of the three places, and a
// ring B with its own width, edges and surface.
const EXAMPLE = readFileSync(new URL('./fixtures/design-v2.json', import.meta.url), 'utf8')
  .replace('"version": 2', '"version": 4').replace('"type": "step", "width": 0.8', '"type": "step", "level": "lowered", "width": 0.8, "depth": 0.35').replace('"type": "groove", "width": 0.5', '"type": "groove", "width": 0.5, "depth": 0.5');

const classic = () => JSON.parse(CLASSIC);
const example = () => JSON.parse(EXAMPLE);
/** The Classic pair with one thing changed. */
const withChange = (change) => { const doc = classic(); change(doc); return doc; };
const clean = (input) => normaliseDesign(input, library);
const corrections = (result) => result.notes.filter((note) => note.kind === 'correction');
const tidyings = (result) => result.notes.filter((note) => note.kind === 'tidying');
const codes = (notes) => notes.map((note) => `${note.code} ${note.path}`);

// ── The text ────────────────────────────────────────────────────────────────

test('the Classic pair is written as section 32 gives it, byte for byte', () => {
  assert.equal(writeDesign(firstDesign(library)), CLASSIC);
});

test('a first design for one ring is the Classic design with ring A alone', () => {
  const expected = classic();
  expected.rings.pop();
  assert.equal(writeDesign(firstDesign(library, 1)), JSON.stringify(expected));
});

test('the schema name and the version are those of sections 14 and 32', () => {
  assert.equal(SCHEMA, 'ringcreator.design');
  assert.equal(VERSION, 4);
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

test('keys come in the order of the tables of sections 14 and 32', () => {
  const { design } = clean({
    rings: [
      { name: 'Sam', own: {}, size: { method: 'screen', diameter: 17.5 } },
      {
        own: {
          surface: { where: 'all', size: 1.6, type: 'hammered' }, middle: { type: 'none' }, edges: { depth: 0.55, width: 1.1, level: 'raised', type: 'step' },
          metal: 'platinum-950', thickness: 2, width: 5, profile: { edge: 0.2, inside: 0, dome: 0, type: 'flat' },
        },
        name: 'Robin', size: { method: 'average', diameter: 20 },
      },
    ],
    base: {
      surface: { where: 'between', direction: 'slanted', type: 'brushed' }, middle: { place: 0.67, depth: 0.4, width: 0.8, type: 'groove' }, edges: { size: 0.4, type: 'beads' },
      metal: 'gold-yellow-14k', thicknessFollows: false, thickness: 1.7, width: 4, profile: { edge: 0.6, inside: 0.22, dome: 0.36, type: 'court' },
    },
    version: 4,
    schema: 'ringcreator.design',
  });
  assert.equal(writeDesign(design), '{"schema":"ringcreator.design","version":4,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":false,"metal":"gold-yellow-14k","edges":{"type":"beads","size":0.4},"middle":{"type":"groove","width":0.8,"depth":0.4,"place":0.67},"surface":{"type":"brushed","direction":"slanted","where":"between"}},"rings":[{"size":{"diameter":17.5,"method":"screen"},"name":"Sam"},{"size":{"diameter":20,"method":"average"},"name":"Robin","own":{"profile":{"type":"flat","dome":0,"inside":0,"edge":0.2},"width":5,"thickness":2,"metal":"platinum-950","edges":{"type":"step","level":"raised","width":1.1,"depth":0.55},"middle":{"type":"none"},"surface":{"type":"hammered","size":1.6,"where":"all"}}}]}');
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
  const result = clean({ schema: 'ringcreator.design', version: 4, rings: [{}, {}] });
  const expected = classic();
  expected.base.thicknessFollows = false; // "so that a thickness that came in is never replaced by itself"
  assert.equal(writeDesign(result.design), JSON.stringify(expected));
  assert.equal(isCorrected(result), true);
  assert.deepEqual(codes(result.notes), ['default base', 'default rings[0].size', 'default rings[1].size']);
});

test('each missing field of the base is a correction of its own', () => {
  const result = clean({ schema: 'ringcreator.design', version: 4, base: {}, rings: [{ size: { diameter: 17.5, method: 'average' } }] });
  assert.deepEqual(codes(corrections(result)), ['default base.profile', 'default base.width', 'default base.thickness',
    'default base.thicknessFollows', 'default base.metal', 'default base.edges', 'default base.middle', 'default base.surface']);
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
    [(doc) => { doc.base.edges = 'bevel'; }, () => {}, 'default base.edges'],
    [(doc) => { doc.base.middle = null; }, () => {}, 'default base.middle'],
    [(doc) => { doc.base.surface = [{ type: 'matte', where: 'between' }]; }, () => {}, 'default base.surface'],
    [(doc) => { doc.base.surface.type = ['matte']; }, () => {}, 'default base.surface.type'],
    [(doc) => { doc.base.edges = { type: 'bevel', width: '1.1', depth: 0.6 }; }, (doc) => { doc.base.edges = { type: 'bevel', width: 0.8, depth: 0.6 }; }, 'default base.edges.width'],
    [(doc) => { doc.base.middle = { type: 'groove', width: 0.8, depth: 0.5, place: null }; }, (doc) => { doc.base.middle = { type: 'groove', width: 0.8, depth: 0.5, place: 0.5 }; }, 'default base.middle.place'],
    [(doc) => { doc.base.surface = { type: 'matte', where: ['all'] }; }, (doc) => { doc.base.surface = { type: 'matte', where: 'between' }; }, 'default base.surface.where'],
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

test('an unknown shape or metal gets the default', () => {
  const result = clean(withChange((doc) => { doc.base.profile.type = 'signet'; doc.base.metal = 'titanium'; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['default base.profile.type', 'default base.metal']);
});

test('a size without a diameter becomes the average of that ring, not measured', () => {
  const result = clean(withChange((doc) => { doc.rings[0].size = { method: 'screen' }; doc.rings[1].size = { method: 'ruler', diameter: null }; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(codes(corrections(result)), ['default rings[0].size.diameter', 'default rings[1].size.diameter']);
});

test('a size with a missing or unknown way of measuring becomes the average of that ring', () => {
  // "For a size the average of that ring": ring A goes to 17.5 though 20.0 is nearer to 19.5,
  // and ring B to 20.0 though 17.5 is nearer to 15.
  const result = clean(withChange((doc) => { doc.rings[0].size = { diameter: 19.5 }; doc.rings[1].size = { diameter: 15, method: 'string' }; }));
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

test('the finish and the details of version 1 are unknown keys today', () => {
  const result = clean(withChange((doc) => { doc.base.finish = 'matte'; doc.base.details = [{ type: 'milgrain' }]; doc.rings[1].own = { finish: 'matte' }; }));
  assert.equal(writeDesign(result.design), CLASSIC);
  assert.deepEqual(corrections(result), []);
  assert.deepEqual(codes(tidyings(result)), ['key-dropped base.finish', 'key-dropped base.details', 'key-dropped rings[1].own.finish']);
});

// ── Edges, middle and surface (section 32) ──────────────────────────────────

test('every value of the table of section 32 passes the cleaner as it is, in the base and as ring B\'s own', () => {
  const values = {
    edges: [{ type: 'none' }, { type: 'beads', size: 0.5 }, { type: 'bevel', width: 0.8, depth: 0.6 }, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, { type: 'step', level: 'raised', width: 0.8, depth: 0.35 }],
    middle: [{ type: 'none' }, { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 }, { type: 'grooves', width: 0.5, depth: 0.5 }, { type: 'beads', size: 0.5 }],
    surface: [
      { type: 'polished' }, { type: 'matte', where: 'between' }, { type: 'ice-matte', where: 'between' }, { type: 'sandblasted', where: 'all' }, { type: 'sparkle', where: 'between' },
      { type: 'brushed', direction: 'along', where: 'between' }, { type: 'brushed', direction: 'across', where: 'all' }, { type: 'brushed', direction: 'slanted', where: 'between' },
      { type: 'hammered', size: 1.25, where: 'between' },
    ],
  };
  for (const [place, list] of Object.entries(values)) {
    for (const value of list) {
      const inBase = withChange((doc) => { doc.base[place] = value; });
      let result = clean(inBase);
      assert.equal(writeDesign(result.design), JSON.stringify(inBase), JSON.stringify(value));
      assert.deepEqual(result.notes, []);
      // The other ring gets something else, so that the value is ring B's own.
      const other = list.find((item) => item.type !== value.type);
      const inOwn = withChange((doc) => { doc.base[place] = other; doc.rings[1].own = { [place]: value }; });
      result = clean(inOwn);
      assert.equal(writeDesign(result.design), JSON.stringify(inOwn), JSON.stringify(value));
      assert.deepEqual(result.notes, []);
    }
  }
});

test('an unknown or missing type becomes none or polished in the base, and is dropped as an own value', () => {
  const plain = { edges: { type: 'none' }, middle: { type: 'none' }, surface: { type: 'polished' } };
  // A choice belongs to its place: a groove is no edge, and a finish no middle.
  const unknown = { edges: ['rope', 'groove', 'NONE', 7, undefined], middle: ['wave', 'bevel', 'polished', null, undefined], surface: ['bark', 'none', 'constructor', '__proto__', undefined] };
  for (const [place, types] of Object.entries(unknown)) {
    for (const type of types) {
      const value = type === undefined ? {} : { type };
      let result = clean(withChange((doc) => { doc.base[place] = value; }));
      assert.deepEqual(result.design.base[place], plain[place]);
      assert.equal(writeDesign(result.design), CLASSIC);
      assert.deepEqual(codes(result.notes), [`default base.${place}.type`]);
      result = clean(withChange((doc) => { doc.rings[1].own = { [place]: value }; }));
      assert.equal(writeDesign(result.design), CLASSIC);
      assert.deepEqual(codes(result.notes), [`own-dropped rings[1].own.${place}`]);
    }
    for (const value of ['bevel', 7, null, [], [{ type: 'beads', size: 0.5 }]]) {
      const result = clean(withChange((doc) => { doc.rings[1].own = { [place]: value }; }));
      assert.equal(writeDesign(result.design), CLASSIC);
      assert.deepEqual(codes(result.notes), [`own-dropped rings[1].own.${place}`]);
    }
  }
});

test('a missing size, level, depth, place, direction or where gets its start value, in the base and as an own value', () => {
  // Section 27, the column Start: beads 0.5, bevel and step 0.8, groove 0.5 in the middle, hammered 1.25; along, between. A step "starts on Lowered".
  // The depths: a bevel 0.6, a step 0.35, a groove 0.5.
  const cases = [
    ['edges', { type: 'beads' }, { type: 'beads', size: 0.5 }, ['size']],
    ['edges', { type: 'bevel' }, { type: 'bevel', width: 0.8, depth: 0.6 }, ['width', 'depth']],
    // Section 32, version 4: "a missing depth gets its start value", which is a correction.
    ['edges', { type: 'bevel', width: 1.1 }, { type: 'bevel', width: 1.1, depth: 0.6 }, ['depth']],
    ...[null, '0.45', NaN, Infinity, true, [0.45], { start: 0.45 }].map((depth) => ['edges', { type: 'step', level: 'raised', width: 0.8, depth }, { type: 'step', level: 'raised', width: 0.8, depth: 0.35 }, ['depth']]),
    ['middle', { type: 'groove', width: 0.3, place: 0.67 }, { type: 'groove', width: 0.3, depth: 0.5, place: 0.67 }, ['depth']],
    ['middle', { type: 'grooves', width: 0.8 }, { type: 'grooves', width: 0.8, depth: 0.5 }, ['depth']],
    ['edges', { type: 'step', level: 'lowered', width: true, depth: 0.35 }, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, ['width']],
    // Section 32, version 3: "a missing or unknown `level` becomes `lowered`, its start value, which is a correction".
    ['edges', { type: 'step' }, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, ['level', 'width', 'depth']],
    ['edges', { type: 'step', width: 1.1, depth: 0.35 }, { type: 'step', level: 'lowered', width: 1.1, depth: 0.35 }, ['level']],
    ...['higher', 'Raised', 'raised ', '', 'constructor', '__proto__', null, true, 1, ['raised'], { type: 'raised' }].map((level) => (
      ['edges', { type: 'step', level, width: 0.65, depth: 0.35 }, { type: 'step', level: 'lowered', width: 0.65, depth: 0.35 }, ['level']])),
    ['edges', { type: 'step', level: 'raised' }, { type: 'step', level: 'raised', width: 0.8, depth: 0.35 }, ['width', 'depth']],
    ['middle', { type: 'groove' }, { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 }, ['width', 'depth', 'place']],
    ['middle', { type: 'groove', place: 0.33 }, { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 }, ['width', 'depth']],
    ['middle', { type: 'groove', width: 1.2, depth: 0.5, place: NaN }, { type: 'groove', width: 1.2, depth: 0.5, place: 0.5 }, ['place']],
    ['middle', { type: 'grooves' }, { type: 'grooves', width: 0.5, depth: 0.5 }, ['width', 'depth']],
    ['middle', { type: 'beads', size: Infinity }, { type: 'beads', size: 0.5 }, ['size']],
    ['surface', { type: 'matte' }, { type: 'matte', where: 'between' }, ['where']],
    ['surface', { type: 'sparkle', where: 'everywhere' }, { type: 'sparkle', where: 'between' }, ['where']],
    ['surface', { type: 'brushed' }, { type: 'brushed', direction: 'along', where: 'between' }, ['direction', 'where']],
    ['surface', { type: 'brushed', direction: 'up', where: 'all' }, { type: 'brushed', direction: 'along', where: 'all' }, ['direction']],
    ['surface', { type: 'hammered', where: 'all' }, { type: 'hammered', size: 1.25, where: 'all' }, ['size']],
    ['surface', { type: 'hammered' }, { type: 'hammered', size: 1.25, where: 'between' }, ['size', 'where']],
  ];
  for (const [place, given, expected, missing] of cases) {
    let result = clean(withChange((doc) => { doc.base[place] = given; }));
    assert.equal(JSON.stringify(result.design.base[place]), JSON.stringify(expected));
    assert.deepEqual(codes(result.notes), missing.map((key) => `default base.${place}.${key}`));
    assert.equal(isCorrected(result), true);
    result = clean(withChange((doc) => { doc.rings[1].own = { [place]: given }; }));
    assert.equal(JSON.stringify(result.design.rings[1].own), JSON.stringify({ [place]: expected }));
    assert.deepEqual(codes(result.notes), missing.map((key) => `default rings[1].own.${place}.${key}`));
  }
});

test('a size, width, depth or place outside its range moves to the nearest end, and onto its step', () => {
  // Section 27: beads 0.40–0.60, bevel and step 0.50–1.10, grooves 0.30–1.20, place 0.25–0.75, hammered 1.00–1.60. The depth of a bevel 0.30–1.00, of a
  // step 0.30–0.60, of a groove 0.30–0.50.
  // Section 32: steps of 0.05, of the place 0.01. A half goes up, read as a decimal (section 14).
  const cases = [
    ['edges', 'beads', 'size', [[0.39, 0.4], [0.61, 0.6], [0, 0.4], [-1, 0.4], [1e308, 0.6], [0.43, 0.45], [0.42, 0.4], [0.425, 0.45], [0.575, 0.6]]],
    ['edges', 'bevel', 'width', [[0.4, 0.5], [1.2, 1.1], [0.525, 0.55], [0.52, 0.5], [1.07, 1.05], [1.075, 1.1]]],
    ['edges', 'step', 'width', [[0.1, 0.5], [9, 1.1], [0.81, 0.8]]],
    ['edges', 'bevel', 'depth', [[0.25, 0.3], [0, 0.3], [-1, 0.3], [1.05, 1], [9, 1], [0.62, 0.6], [0.625, 0.65]]],
    ['edges', 'step', 'depth', [[0.2, 0.3], [0.65, 0.6], [0.37, 0.35], [0.375, 0.4], [0.343527, 0.35]]],
    ['middle', 'groove', 'width', [[0.2, 0.3], [1.3, 1.2], [0.37, 0.35], [0.375, 0.4]]],
    ['middle', 'groove', 'depth', [[0.1, 0.3], [0.6, 0.5], [0.42, 0.4]]],
    ['middle', 'groove', 'place', [[0.2, 0.25], [0.8, 0.75], [0, 0.25], [1, 0.75], [0.333, 0.33], [0.335, 0.34], [0.6666, 0.67]]],
    ['middle', 'grooves', 'width', [[0.29, 0.3], [1.21, 1.2]]],
    ['middle', 'grooves', 'depth', [[0.29, 0.3], [0.51, 0.5]]],
    ['middle', 'beads', 'size', [[0.3, 0.4], [0.7, 0.6]]],
    ['surface', 'hammered', 'size', [[0.99, 1], [1.61, 1.6], [1.27, 1.25], [1.275, 1.3]]],
  ];
  const rest = { bevel: { width: 0.8, depth: 0.6 }, step: { level: 'raised', width: 0.8, depth: 0.35 }, groove: { width: 0.5, depth: 0.5, place: 0.5 }, grooves: { width: 0.5, depth: 0.5 }, hammered: { where: 'between' } };
  for (const [place, type, key, moves] of cases) {
    for (const [given, expected] of moves) {
      const value = { type, ...rest[type], [key]: given };
      let result = clean(withChange((doc) => { doc.base[place] = value; }));
      assert.equal(result.design.base[place][key], expected, `${type} ${key} ${given}`);
      assert.deepEqual(codes(result.notes), [`moved base.${place}.${key}`]);
      result = clean(withChange((doc) => { doc.rings[1].own = { [place]: value }; }));
      assert.equal(result.design.rings[1].own[place][key], expected, `own ${type} ${key} ${given}`);
      assert.deepEqual(codes(result.notes), [`moved rings[1].own.${place}.${key}`]);
    }
  }
  // Every step of a range is a value of its own, written the shortest way, and the ends are allowed.
  const steps = [['edges', 'beads', 'size', '0.4 0.45 0.5 0.55 0.6'], ['edges', 'bevel', 'width', '0.5 0.55 0.6 0.65 0.7 0.75 0.8 0.85 0.9 0.95 1 1.05 1.1'],
    ['edges', 'bevel', 'depth', '0.3 0.35 0.4 0.45 0.5 0.55 0.6 0.65 0.7 0.75 0.8 0.85 0.9 0.95 1'], ['edges', 'step', 'depth', '0.3 0.35 0.4 0.45 0.5 0.55 0.6'], ['middle', 'groove', 'depth', '0.3 0.35 0.4 0.45 0.5'],
    ['surface', 'hammered', 'size', '1 1.05 1.1 1.15 1.2 1.25 1.3 1.35 1.4 1.45 1.5 1.55 1.6']];
  for (const [place, type, key, list] of steps) {
    for (const text of list.split(' ')) {
      const result = clean(withChange((doc) => { doc.base[place] = { type, ...rest[type], [key]: Number(text) }; }));
      assert.deepEqual(result.notes, [], `${type} ${text}`);
      assert.match(writeDesign(result.design), new RegExp(`"${key}":${text}[,}]`));
    }
  }
});

test('a key the type does not use is dropped, and that is tidying', () => {
  const result = clean(withChange((doc) => {
    doc.base.edges = { type: 'none', width: 0.8 };
    doc.base.middle = { type: 'grooves', width: 0.8, depth: 0.5, place: 0.33, size: 0.5 };
    doc.base.surface = { type: 'polished', where: 'all' };
    doc.rings[1].own = { edges: { type: 'beads', size: 0.6, width: 1, depth: 0.3 }, surface: { type: 'matte', where: 'all', direction: 'along', shine: 9 } };
  }));
  assert.deepEqual(result.design.base.edges, { type: 'none' });
  assert.deepEqual(result.design.base.middle, { type: 'grooves', width: 0.8, depth: 0.5 });
  assert.deepEqual(result.design.base.surface, { type: 'polished' });
  assert.deepEqual(result.design.rings[1].own, { edges: { type: 'beads', size: 0.6 }, surface: { type: 'matte', where: 'all' } });
  assert.deepEqual(corrections(result), []);
  assert.deepEqual(codes(tidyings(result)), ['key-dropped base.edges.width', 'key-dropped base.middle.place', 'key-dropped base.middle.size',
    'key-dropped base.surface.where', 'key-dropped rings[1].own.edges.width', 'key-dropped rings[1].own.edges.depth', 'key-dropped rings[1].own.surface.direction', 'key-dropped rings[1].own.surface.shine']);
});

test('ring B\'s own edges, middle or surface is whole, and never equal to the base\'s', () => {
  // Equal in every key, whatever the order of the keys: dropped. Different in one: ring B's own, whole.
  const base = { edges: { type: 'bevel', width: 0.8, depth: 0.6 }, middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 }, surface: { type: 'brushed', direction: 'along', where: 'between' } };
  const same = { surface: { where: 'between', direction: 'along', type: 'brushed' }, middle: { place: 0.33, depth: 0.5, width: 0.5, type: 'groove' }, edges: { depth: 0.6, width: 0.8, type: 'bevel' } };
  let result = clean(withChange((doc) => { Object.assign(doc.base, base); doc.rings[1].own = same; }));
  assert.equal('own' in result.design.rings[1], false);
  assert.deepEqual(codes(result.notes), ['own-equal rings[1].own.edges', 'own-equal rings[1].own.middle', 'own-equal rings[1].own.surface']);
  const other = { edges: { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.67 }, surface: { type: 'brushed', direction: 'along', where: 'all' } };
  result = clean(withChange((doc) => { Object.assign(doc.base, base); doc.rings[1].own = other; }));
  assert.equal(JSON.stringify(result.design.rings[1].own), JSON.stringify(other));
  assert.deepEqual(result.notes, []);
  // None of the three stops the thickness from following (section 32).
  assert.equal(result.design.base.thicknessFollows, true);
});

test('own edges, middle and surface of ring A are folded in like any other value', () => {
  const bevel = { type: 'bevel', width: 0.8, depth: 0.6 };
  const matte = { type: 'matte', where: 'between' };
  let result = clean(withChange((doc) => { doc.rings[0].own = { edges: bevel, surface: matte }; doc.rings[1].own = { surface: { type: 'sparkle', where: 'all' } }; }));
  assert.deepEqual([result.design.base.edges, result.design.base.surface], [bevel, matte]);
  // Ring B keeps the old edges, which it showed, and the surface it already had of its own.
  assert.deepEqual(result.design.rings[1].own, { edges: { type: 'none' }, surface: { type: 'sparkle', where: 'all' } });
  assert.deepEqual(codes(result.notes), ['own-folded rings[0].own.edges', 'own-folded rings[0].own.surface']);
  // A single ring: they simply become the base.
  result = clean(withChange((doc) => { doc.rings.pop(); doc.rings[0].own = { edges: bevel, middle: { type: 'none' } }; }));
  assert.deepEqual(result.design.base.edges, bevel);
  assert.deepEqual(codes(result.notes), ['own-folded rings[0].own.edges', 'own-equal rings[0].own.middle']);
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

test('an own value of the wrong type, or with an unknown shape or metal, is dropped', () => {
  const invalid = [
    { width: '5' }, { thickness: null }, { metal: 'titanium' }, { metal: 5 },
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
    doc.rings[1].own = {
      profile: { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 }, width: 4, thickness: 1.7, metal: 'gold-yellow-14k',
      edges: { type: 'none' }, middle: { type: 'none' }, surface: { type: 'polished' },
    };
  }));
  assert.equal(writeDesign(result.design), CLASSIC); // following stays on: ring B has nothing of its own left
  assert.deepEqual(corrections(result), []);
  assert.deepEqual(codes(tidyings(result)), ['own-equal rings[1].own.profile', 'own-equal rings[1].own.width',
    'own-equal rings[1].own.thickness', 'own-equal rings[1].own.metal', 'own-equal rings[1].own.edges', 'own-equal rings[1].own.middle', 'own-equal rings[1].own.surface']);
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
  const result = clean(withChange((doc) => { doc.rings.pop(); doc.rings[0].own = { width: 6, metal: 'silver-925' }; }));
  assert.equal(result.design.base.width, 6);
  assert.equal(result.design.base.metal, 'silver-925');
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
  const result = clean(withChange((doc) => { doc.rings[1].own = { metal: 'platinum-950', surface: { type: 'matte', where: 'between' } }; }));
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
    profile: { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 }, width: 4, thickness: 1.7, metal: 'gold-yellow-14k',
    edges: { type: 'beads', size: 0.5 }, middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 }, surface: { type: 'brushed', direction: 'along', where: 'between' },
  });
  // Ring B: its own width, edges and surface; the rest is ring A's.
  assert.deepEqual(ringDesign(design, 1), {
    ...ringDesign(design, 0), width: 5, edges: { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, surface: { type: 'hammered', size: 1.25, where: 'all' },
  });
});

test('two values are the same when they are equal; a shape or a detail when its type and every setting is', () => {
  assert.equal(sameValue(4, 4), true);
  assert.equal(sameValue(4, 4.1), false);
  assert.equal(sameValue('silver-925', 'platinum-950'), false);
  const court = { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 };
  assert.equal(sameValue(court, { edge: 0.6, inside: 0.22, dome: 0.36, type: 'court' }), true);
  assert.equal(sameValue(court, { ...court, edge: 0.61 }), false);
  assert.equal(sameValue(court, { ...court, type: 'flat' }), false);
  // The same for each of the three places: one setting less, more or other makes another value.
  const groove = { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 };
  assert.equal(sameValue(groove, { place: 0.5, depth: 0.5, width: 0.5, type: 'groove' }), true);
  assert.equal(sameValue(groove, { ...groove, depth: 0.45 }), false);
  assert.equal(sameValue(groove, { ...groove, place: 0.33 }), false);
  assert.equal(sameValue(groove, { ...groove, width: 0.55 }), false);
  assert.equal(sameValue({ type: 'bevel', width: 0.8, depth: 0.6 }, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }), false);
  assert.equal(sameValue({ type: 'step', level: 'raised', width: 0.8, depth: 0.35 }, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }), false);
  assert.equal(sameValue({ type: 'step', level: 'raised', width: 0.8, depth: 0.35 }, { depth: 0.35, width: 0.8, level: 'raised', type: 'step' }), true);
  assert.equal(sameValue({ type: 'grooves', width: 0.5, depth: 0.5 }, groove), false);
  assert.equal(sameValue({ type: 'beads', size: 0.5 }, { type: 'beads', size: 0.55 }), false);
  assert.equal(sameValue({ type: 'matte', where: 'all' }, { type: 'matte', where: 'between' }), false);
  const brushed = { type: 'brushed', direction: 'along', where: 'all' };
  assert.equal(sameValue(brushed, { ...brushed }), true);
  assert.equal(sameValue(brushed, { ...brushed, direction: 'across' }), false);
  assert.equal(sameValue({ type: 'none' }, { type: 'none' }), true);
  assert.equal(sameValue({ type: 'none' }, undefined), false);
});

// ── Whatever comes in ───────────────────────────────────────────────────────

test('random input never breaks the cleaner, and what comes out is in normal form', () => {
  const random = randomSource(20261221);
  const junk = [undefined, null, true, false, 0, -0, 1, -1, 0.1, 4.05, 17.5, 20, 1e308, -1e308, NaN, Infinity, -Infinity,
    '', 'court', 'flat', 'knife-edge', 'gold-white-18k', 'silver-925', 'matte', 'average', 'screen', 'x'.repeat(40), '💍'.repeat(30),
    '__proto__', 'constructor', [], {}, [[]], { type: 'flat' }, { type: 'd-shape', dome: 0.5, inside: 0, edge: 0.5 },
    'none', 'bevel', 'between', 'slanted', 0.33, 0.55, 0.8, 1.25, { type: 'none' }, { type: 'beads', size: 0.525 }, { type: 'groove', place: 0.4 },
    { type: 'grooves', width: 0.61, depth: 0.5 }, { type: 'step', level: 'lowered', width: 1.1, depth: 0.35 }, { type: 'step', level: 'raised', width: 0.8, depth: 0.35 }, { type: 'step', width: 0.8, depth: 0.35 }, 'lowered', 'raised', 'step', { type: 'polished' }, { type: 'matte', where: 'all' },
    { type: 'brushed', direction: 'across' }, { type: 'hammered', size: 3, where: 'between' }, { type: 'sparkle' }];
  const anything = (depth) => {
    const roll = random.below(10);
    if (depth > 3 || roll < 6) return random.pick(junk);
    if (roll < 8) return Array.from({ length: random.below(4) }, () => anything(depth + 1));
    const keys = ['schema', 'version', 'base', 'rings', 'profile', 'type', 'dome', 'inside', 'edge', 'width', 'thickness',
      'thicknessFollows', 'metal', 'edges', 'middle', 'surface', 'level', 'depth', 'place', 'direction', 'where', 'finish', 'details', 'size', 'diameter', 'method', 'name', 'own', 'other', 'toString'];
    return Object.fromEntries(Array.from({ length: random.below(6) }, () => [random.pick(keys), anything(depth + 1)]));
  };
  // Mostly a real design with a few places replaced, so the cleaner is reached past its first checks.
  const paths = [['base'], ['rings'], ['base', 'profile'], ['base', 'profile', 'type'], ['base', 'profile', 'dome'],
    ['base', 'profile', 'inside'], ['base', 'profile', 'edge'], ['base', 'width'], ['base', 'thickness'], ['base', 'thicknessFollows'],
    ['base', 'metal'], ['base', 'edges'], ['base', 'edges', 'type'], ['base', 'edges', 'size'], ['base', 'edges', 'level'], ['base', 'edges', 'depth'], ['base', 'middle'], ['base', 'middle', 'level'], ['base', 'middle', 'depth'], ['base', 'middle', 'width'], ['base', 'middle', 'place'],
    ['base', 'surface'], ['base', 'surface', 'type'], ['base', 'surface', 'direction'], ['base', 'surface', 'where'], ['base', 'finish'], ['base', 'details'],
    ['rings', 0], ['rings', 1], ['rings', 2], ['rings', 0, 'size'],
    ['rings', 0, 'size', 'diameter'], ['rings', 0, 'size', 'method'], ['rings', 1, 'size', 'diameter'], ['rings', 1, 'size', 'method'],
    ['rings', 0, 'name'], ['rings', 1, 'name'], ['rings', 0, 'own'], ['rings', 1, 'own'], ['rings', 0, 'own', 'width'],
    ['rings', 1, 'own', 'width'], ['rings', 1, 'own', 'thickness'], ['rings', 1, 'own', 'profile'], ['rings', 1, 'own', 'metal'],
    ['rings', 1, 'own', 'edges'], ['rings', 1, 'own', 'edges', 'width'], ['rings', 1, 'own', 'edges', 'level'], ['rings', 1, 'own', 'edges', 'depth'], ['rings', 1, 'own', 'middle'], ['rings', 1, 'own', 'surface'], ['rings', 1, 'own', 'surface', 'size'],
    ['rings', 0, 'own', 'profile'], ['rings', 0, 'own', 'metal'], ['rings', 0, 'own', 'edges'], ['rings', 0, 'own', 'surface'], ['version'], ['schema']];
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
