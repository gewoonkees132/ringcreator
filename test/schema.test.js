// library/design.schema.json is generated from the field catalogue (design document,
// section 14, "Schema from code", and section 32). This test fails when the file is out of
// date, and checks that the schema describes the designs the core writes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { firstDesign, normaliseDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { designSchema, schemaText } from '../tools/build-schema.mjs';

const library = loadLibrary();
const schema = designSchema(library);
const stored = () => readFileSync(new URL('../library/design.schema.json', import.meta.url), 'utf8');

// A validator for the keywords this schema uses, and no others: an unknown keyword fails.
function problems(value, node, path = '$', root = schema) {
  const found = [];
  const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
  for (const [keyword, rule] of Object.entries(node)) {
    switch (keyword) {
      case '$schema': case 'title': case 'description': case '$defs': break;
      case '$ref': found.push(...problems(value, root.$defs[rule.replace('#/$defs/', '')], path, root)); break;
      case 'const': if (value !== rule) found.push(`${path}: not ${JSON.stringify(rule)}`); break;
      case 'enum': if (!rule.includes(value)) found.push(`${path}: ${JSON.stringify(value)} is not one of the values`); break;
      case 'type': {
        const actual = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
        if (actual !== rule) found.push(`${path}: ${actual}, not ${rule}`);
        break;
      }
      case 'minimum': if (typeof value === 'number' && value < rule) found.push(`${path}: under ${rule}`); break;
      case 'maximum': if (typeof value === 'number' && value > rule) found.push(`${path}: over ${rule}`); break;
      case 'minLength': if (typeof value === 'string' && Array.from(value).length < rule) found.push(`${path}: too short`); break;
      case 'maxLength': if (typeof value === 'string' && Array.from(value).length > rule) found.push(`${path}: too long`); break;
      case 'minItems': if (Array.isArray(value) && value.length < rule) found.push(`${path}: too few`); break;
      case 'maxItems': if (Array.isArray(value) && value.length > rule) found.push(`${path}: too many`); break;
      case 'minProperties': if (isObject(value) && Object.keys(value).length < rule) found.push(`${path}: empty`); break;
      case 'required': if (isObject(value)) for (const key of rule) if (!(key in value)) found.push(`${path}: ${key} is missing`); break;
      case 'properties': if (isObject(value)) for (const [key, sub] of Object.entries(rule)) if (key in value) found.push(...problems(value[key], sub, `${path}.${key}`, root)); break;
      case 'additionalProperties':
        assert.equal(rule, false);
        if (isObject(value)) for (const key of Object.keys(value)) if (!(key in (node.properties ?? {}))) found.push(`${path}: unknown key ${key}`);
        break;
      case 'prefixItems': if (Array.isArray(value)) rule.forEach((sub, i) => { if (i < value.length) found.push(...problems(value[i], sub, `${path}[${i}]`, root)); }); break;
      case 'items':
        assert.equal(rule, false);
        if (Array.isArray(value) && value.length > (node.prefixItems ?? []).length) found.push(`${path}: more items than the schema names`);
        break;
      case 'oneOf': {
        const matching = rule.filter((sub) => problems(value, sub, path, root).length === 0).length;
        if (matching !== 1) found.push(`${path}: matches ${matching} of the alternatives, not one`);
        break;
      }
      default: assert.fail(`the test does not know the schema keyword "${keyword}"`);
    }
  }
  return found;
}
const valid = (design) => problems(JSON.parse(JSON.stringify(design)), schema);

test('library/design.schema.json is up to date: run `npm run schema` after changing the catalogue or the library', () => {
  assert.equal(stored(), schemaText(library));
});

test('the schema is JSON Schema 2020-12 and names the document', () => {
  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(schema.properties.schema.const, 'ringcreator.design');
  assert.equal(schema.properties.version.const, 4);
  assert.deepEqual(schema.required, ['schema', 'version', 'base', 'rings']);
});

test('the schema carries the values of sections 14 and 32', () => {
  const { base, rings } = schema.properties;
  assert.deepEqual(base.required, ['profile', 'width', 'thickness', 'thicknessFollows', 'metal', 'edges', 'middle', 'surface']);
  assert.deepEqual([base.properties.width.minimum, base.properties.width.maximum], [1.5, 10]);
  assert.deepEqual([base.properties.thickness.minimum, base.properties.thickness.maximum], [0.8, 3]);
  assert.deepEqual([...base.properties.metal.enum].sort(), ['gold-rose-14k', 'gold-rose-18k', 'gold-white-14k', 'gold-white-18k',
    'gold-yellow-14k', 'gold-yellow-18k', 'platinum-950', 'silver-925']);
  assert.deepEqual([rings.minItems, rings.maxItems], [1, 2]);
  const size = rings.prefixItems[0].properties.size.properties;
  assert.deepEqual([size.diameter.minimum, size.diameter.maximum], [14, 24]);
  assert.deepEqual([...size.method.enum].sort(), ['average', 'known', 'print', 'ruler', 'screen', 'testring']);
  assert.equal(rings.prefixItems[0].properties.name.maxLength, 24);
  // Only ring B has own values, of seven kinds.
  assert.equal('own' in rings.prefixItems[0].properties, false);
  assert.deepEqual(Object.keys(rings.prefixItems[1].properties.own.properties), ['profile', 'width', 'thickness', 'metal', 'edges', 'middle', 'surface']);
  // One alternative per shape, each with its own ranges: the court's dome runs 0.20–0.55.
  const shapes = schema.$defs.profile.oneOf;
  assert.deepEqual(shapes.map((shape) => shape.properties.type.const).sort(), ['court', 'd-shape', 'flat', 'flat-court', 'half-round', 'knife-edge']);
  const court = shapes.find((shape) => shape.properties.type.const === 'court').properties;
  assert.deepEqual([court.dome.minimum, court.dome.maximum], [0.2, 0.55]);
  const flat = shapes.find((shape) => shape.properties.type.const === 'flat').properties;
  assert.deepEqual([flat.dome.minimum, flat.dome.maximum, flat.inside.maximum], [0, 0, 0]);
});

test('the schema has one alternative per choice of a place, with the settings and ranges of that choice', () => {
  // The rows of section 32's table, with the ranges of section 27.
  const alternatives = (place) => Object.fromEntries(schema.$defs[place].oneOf.map(({ properties: { type, ...settings }, required, additionalProperties }) => {
    assert.deepEqual(required, ['type', ...Object.keys(settings)], `${place}.${type.const}: every setting must be there`);
    assert.equal(additionalProperties, false);
    return [type.const, Object.fromEntries(Object.entries(settings).map(([key, rule]) => [key, rule.enum ?? [rule.minimum, rule.maximum]]))];
  }));
  const where = ['between', 'all'];
  assert.deepEqual(alternatives('edges'), { none: {}, beads: { size: [0.4, 0.6] }, bevel: { width: [0.5, 1.1], depth: [0.3, 1] }, step: { level: ['lowered', 'raised'], width: [0.5, 1.1], depth: [0.3, 0.6] } });
  assert.deepEqual(alternatives('middle'), { none: {}, groove: { width: [0.3, 1.2], depth: [0.3, 0.5], place: [0.25, 0.75] }, grooves: { width: [0.3, 1.2], depth: [0.3, 0.5] }, beads: { size: [0.4, 0.6] } });
  assert.deepEqual(alternatives('surface'), {
    polished: {}, matte: { where }, brushed: { direction: ['along', 'across', 'slanted'], where }, 'ice-matte': { where }, sandblasted: { where },
    hammered: { size: [1, 1.6], where }, sparkle: { where },
  });
  // The base and ring B's own values share them.
  const { base, rings } = schema.properties;
  for (const place of ['edges', 'middle', 'surface']) {
    assert.deepEqual(base.properties[place], { $ref: `#/$defs/${place}` });
    assert.deepEqual(rings.prefixItems[1].properties.own.properties[place], { $ref: `#/$defs/${place}` });
  }
});

test('every field of the schema says what it means', () => {
  const walk = (node, path) => {
    if (typeof node !== 'object' || node === null) return;
    if ('properties' in node) {
      for (const [key, sub] of Object.entries(node.properties)) {
        assert.ok(sub.$ref || (typeof sub.description === 'string' && sub.description.length > 5), `${path}.${key} has no description`);
        walk(sub, `${path}.${key}`);
      }
    }
    for (const key of ['prefixItems', 'oneOf']) (node[key] ?? []).forEach((sub, i) => walk(sub, `${path}.${key}[${i}]`));
  };
  walk(schema, '$');
  for (const [name, node] of Object.entries(schema.$defs)) {
    assert.ok(node.description.length > 5, `$defs.${name} has no description`);
    walk(node, `$defs.${name}`);
  }
});

test('the schema accepts the Classic pair and the stored example of this version', () => {
  assert.deepEqual(valid(firstDesign(library)), []);
  assert.deepEqual(valid(firstDesign(library, 1)), []);
  const read = (version) => JSON.parse(readFileSync(new URL(`./fixtures/design-v${version}.json`, import.meta.url), 'utf8'));
  assert.deepEqual(valid(read(4)), []);
  // It describes what the app writes: an older document is upgraded first.
  for (const old of [read(1), read(2), read(3)]) {
    assert.notDeepEqual(valid(old), []);
    assert.deepEqual(valid(normaliseDesign(old, library).design), []);
  }
});

test('the schema refuses what the cleaner would correct', () => {
  const broken = (change) => { const doc = JSON.parse(JSON.stringify(firstDesign(library))); change(doc); return problems(doc, schema); };
  assert.notDeepEqual(broken((doc) => { doc.base.width = 11; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.thickness = 0.5; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.metal = 'titanium'; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.profile.dome = 0.9; }), []); // court: at most 0.55
  assert.notDeepEqual(broken((doc) => { doc.base.profile = { type: 'flat', dome: 0.3, inside: 0, edge: 0.2 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'rope' }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'bevel' }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'bevel', width: 1.2, depth: 0.6 }; }), []); // at most 1.10
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'bevel', width: 0.8 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'bevel', width: 0.8, depth: 1.05 }; }), []); // at most 1.00
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'step', level: 'raised', width: 0.8, depth: 0.65 }; }), []); // at most 0.60
  assert.notDeepEqual(broken((doc) => { doc.base.middle = { type: 'grooves', width: 0.8, depth: 0.25 }; }), []); // at least 0.30
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'beads', size: 0.5, depth: 0.3 }; }), []);
  assert.deepEqual(broken((doc) => { doc.base.edges = { type: 'step', level: 'raised', width: 0.8, depth: 0.6 }; doc.rings[1].own = { middle: { type: 'groove', width: 0.3, depth: 0.5, place: 0.5 } }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'none', width: 0.8 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'step', width: 0.8, depth: 0.35 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'step', level: 'higher', width: 0.8, depth: 0.35 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.edges = { type: 'bevel', level: 'raised', width: 0.8, depth: 0.6 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.middle = { type: 'bevel', width: 0.8, depth: 0.6 }; }), []);
  assert.notDeepEqual(broken((doc) => { delete doc.base.middle; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.surface = 'matte'; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.surface = { type: 'matte', where: 'everywhere' }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.finish = 'matte'; }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[1].own = { edges: { type: 'beads', size: 0.7 } }; }), []); // at most 0.60
  assert.notDeepEqual(broken((doc) => { doc.rings.push(doc.rings[0]); }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings = []; }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[0].own = { width: 5 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[1].own = {}; }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[1].name = 'x'.repeat(25); }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[1].size.diameter = 25; }), []);
  assert.notDeepEqual(broken((doc) => { doc.step = 'done'; }), []);
  assert.notDeepEqual(broken((doc) => { doc.version = 5; }), []);
});

test('the schema accepts every design the operations make', () => {
  const random = randomSource(14);
  const profiles = library.profiles.map((profile) => profile.id);
  const metals = library.metals.map((metal) => metal.id);
  const number = (low, high) => low + random.next() * (high - low);
  let design = firstDesign(library);
  for (let round = 0; round < 400; round += 1) {
    const ring = random.below(design.rings.length);
    const [name, args] = random.pick([
      ['startFrom', { design: random.pick(library.designs.designs).id }],
      ['setRingCount', { count: 1 + random.below(2) }],
      ['setProfile', { profile: random.pick(profiles) }],
      ['tuneProfile', { dome: number(0, 1), inside: number(0, 0.5), edge: number(0, 1) }],
      ['setWidth', { width: number(1, 11) }],
      ['setThickness', { thickness: number(0.5, 3.5) }],
      ['setSize', { ring, diameter: number(13, 25), method: random.pick(library.sizes.methods) }],
      ['setName', { ring, name: random.pick(['', 'Sam', '💍'.repeat(30)]) }],
      ['overrideRing', { ring, property: 'profile', value: { type: random.pick(profiles), dome: number(0, 1), inside: number(0, 0.5), edge: number(0, 1) } }],
      ['overrideRing', { ring, property: 'width', value: number(1, 11) }],
      ['overrideRing', { ring, property: 'thickness', value: number(0.5, 3.5) }],
      ['overrideRing', { ring, property: 'metal', value: random.pick(metals) }],
      ['setEdges', { edges: random.pick([{ type: 'none' }, { type: 'beads', size: number(0.3, 0.7) }, { type: 'bevel', width: number(0.4, 1.2), depth: number(0.2, 1.1) }, { type: 'step', level: random.pick(['lowered', 'raised']), width: number(0.4, 1.2), depth: number(0.2, 0.7) }]) }],
      ['setMiddle', { middle: random.pick([{ type: 'none' }, { type: 'groove', width: number(0.2, 1.3), depth: number(0.2, 0.6), place: number(0, 1) }, { type: 'grooves', width: number(0.2, 1.3), depth: number(0.2, 0.6) }, { type: 'beads', size: number(0.3, 0.7) }]) }],
      ['overrideRing', { ring, property: 'surface', value: random.pick([{ type: 'polished' }, { type: 'sparkle', where: 'all' }, { type: 'brushed', direction: 'across', where: 'between' }, { type: 'hammered', size: number(0.9, 1.7), where: 'all' }]) }],
    ]);
    design = applyOperation(design, name, args, library).design;
    assert.deepEqual(valid(design), [], `round ${round}: ${name} ${JSON.stringify(args)}`);
    assert.equal(normaliseDesign(design, library).status, 'ok');
  }
});
