// library/design.schema.json is generated from the field catalogue (design document,
// section 14, "Schema from code"). This test fails when the file is out of date, and checks
// that the schema describes the designs the core writes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { designSchema } from '../core/fields.js';
import { firstDesign, normaliseDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { schemaText } from '../tools/build-schema.mjs';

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
  assert.equal(schema.properties.version.const, 1);
  assert.deepEqual(schema.required, ['schema', 'version', 'base', 'rings']);
});

test('the schema carries the values of section 14', () => {
  const { base, rings } = schema.properties;
  assert.deepEqual(base.required, ['profile', 'width', 'thickness', 'thicknessFollows', 'metal', 'finish', 'details']);
  assert.deepEqual([base.properties.width.minimum, base.properties.width.maximum], [1.5, 10]);
  assert.deepEqual([base.properties.thickness.minimum, base.properties.thickness.maximum], [0.8, 3]);
  assert.deepEqual([...base.properties.metal.enum].sort(), ['gold-rose-14k', 'gold-rose-18k', 'gold-white-14k', 'gold-white-18k',
    'gold-yellow-14k', 'gold-yellow-18k', 'platinum-950', 'silver-925']);
  assert.deepEqual(base.properties.finish.enum, ['polished', 'matte']);
  assert.deepEqual([rings.minItems, rings.maxItems], [1, 2]);
  const size = rings.prefixItems[0].properties.size.properties;
  assert.deepEqual([size.diameter.minimum, size.diameter.maximum], [14, 24]);
  assert.deepEqual([...size.method.enum].sort(), ['average', 'known', 'print', 'ruler', 'screen', 'testring']);
  assert.equal(rings.prefixItems[0].properties.name.maxLength, 24);
  // Only ring B has own values, of five kinds.
  assert.equal('own' in rings.prefixItems[0].properties, false);
  assert.deepEqual(Object.keys(rings.prefixItems[1].properties.own.properties), ['profile', 'width', 'thickness', 'metal', 'finish']);
  // One alternative per shape, each with its own ranges: the court's dome runs 0.20–0.55.
  const shapes = schema.$defs.profile.oneOf;
  assert.deepEqual(shapes.map((shape) => shape.properties.type.const).sort(), ['court', 'd-shape', 'flat', 'flat-court', 'half-round', 'knife-edge']);
  const court = shapes.find((shape) => shape.properties.type.const === 'court').properties;
  assert.deepEqual([court.dome.minimum, court.dome.maximum], [0.2, 0.55]);
  const flat = shapes.find((shape) => shape.properties.type.const === 'flat').properties;
  assert.deepEqual([flat.dome.minimum, flat.dome.maximum, flat.inside.maximum], [0, 0, 0]);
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
  walk(schema.$defs.profile, '$defs.profile');
});

test('the schema accepts the Classic pair and the example of section 14', () => {
  assert.deepEqual(valid(firstDesign(library)), []);
  assert.deepEqual(valid(firstDesign(library, 1)), []);
  const example = JSON.parse(readFileSync(new URL('./fixtures/design-v1.json', import.meta.url), 'utf8'));
  assert.deepEqual(valid(example), []);
});

test('the schema refuses what the cleaner would correct', () => {
  const broken = (change) => { const doc = JSON.parse(JSON.stringify(firstDesign(library))); change(doc); return problems(doc, schema); };
  assert.notDeepEqual(broken((doc) => { doc.base.width = 11; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.thickness = 0.5; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.metal = 'titanium'; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.profile.dome = 0.9; }), []); // court: at most 0.55
  assert.notDeepEqual(broken((doc) => { doc.base.profile = { type: 'flat', dome: 0.3, inside: 0, edge: 0.2 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.base.details = [{}]; }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings.push(doc.rings[0]); }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings = []; }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[0].own = { width: 5 }; }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[1].own = {}; }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[1].name = 'x'.repeat(25); }), []);
  assert.notDeepEqual(broken((doc) => { doc.rings[1].size.diameter = 25; }), []);
  assert.notDeepEqual(broken((doc) => { doc.step = 'done'; }), []);
  assert.notDeepEqual(broken((doc) => { doc.version = 2; }), []);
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
      ['overrideRing', { ring, property: 'finish', value: random.pick(['polished', 'matte']) }],
    ]);
    design = applyOperation(design, name, args, library).design;
    assert.deepEqual(valid(design), [], `round ${round}: ${name} ${JSON.stringify(args)}`);
    assert.equal(normaliseDesign(design, library).status, 'ok');
  }
});
