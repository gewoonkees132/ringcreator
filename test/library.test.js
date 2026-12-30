// The library files: each is valid, and each holds the starting values of the design
// document (docs/design/ux-and-architecture.md). The second half is the document's own
// tables written out. When the owner tunes a number, the test that fails names it: change
// the expected value here with the document, and list it in docs/build-plan.md under
// "Starting values changed".

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { firstDesign, normaliseDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import {
  LIBRARY_FILES, PLACES, PLAIN, PROFILE_PARTS, SETTINGS, defaultDesign, findDesign, findDetail, findFinish, findMetal,
  findProfile, settingsOf, standardDetail, standardProfile, tuningRange,
} from '../core/library.js';

const library = loadLibrary();
const { profiles, metals, details, finishes, facts, designs, tags, rules, sizes, priceConfig, prices } = library;

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const unique = (list) => new Set(list).size === list.length;
// A whole number of steps, within the noise of a division.
const onStep = (value, step) => Math.abs(value / step - Math.round(value / step)) < 1e-9;

// ── Valid ───────────────────────────────────────────────────────────────────

test('every file of library/ is loaded, except the generated schema and the scene', () => {
  const onDisk = readdirSync(new URL('../library/', import.meta.url)).filter((name) => name.endsWith('.json'));
  const known = [...Object.values(LIBRARY_FILES), 'design.schema.json', 'scene.json'];
  assert.deepEqual(onDisk.filter((name) => !known.includes(name)), []);
  for (const file of Object.values(LIBRARY_FILES)) assert.ok(onDisk.includes(file), `${file} is missing`);
});

test('ids are unique, lower case and hyphenated', () => {
  const lists = { profiles, metals, finishes, designs: designs.designs, tagGroups: tags, systems: sizes.systems };
  for (const [name, list] of Object.entries(lists)) {
    const ids = list.map((item) => item.id);
    assert.ok(unique(ids), `${name}: an id occurs twice`);
    for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${name}: ${id}`);
  }
  assert.ok(unique(tags.flatMap((group) => group.tags)), 'a tag occurs in two groups');
  assert.ok(unique(sizes.methods));
});

test('every shape has ranges that can be built', () => {
  const tuningStep = rules.tuning.step;
  for (const profile of profiles) {
    assert.ok(isNumber(profile.thickness.base) && isNumber(profile.thickness.perWidth), profile.id);
    // The thickness formula is worked out in thousandths of a millimetre (section 15).
    assert.ok(onStep(profile.thickness.base, 0.001) && onStep(profile.thickness.perWidth, 0.001), profile.id);
    for (const part of PROFILE_PARTS) {
      const slider = profile[part];
      if (slider === null) continue;
      assert.ok(0 <= slider.min && slider.min <= slider.standard && slider.standard <= slider.max && slider.max <= 1,
        `${profile.id}.${part}: lowest ≤ standard ≤ highest, within 0 to 1`);
      for (const key of ['min', 'standard', 'max']) assert.ok(onStep(slider[key], tuningStep), `${profile.id}.${part}.${key} is off its step`);
    }
    assert.notEqual(profile.edge, null, `${profile.id}: every shape rounds its edges`);
    // Section 14: dome and inside together take at most nine tenths of the thickness (D99).
    const together = (profile.dome?.max ?? 0) + (profile.inside?.max ?? 0);
    assert.ok(together <= 0.9 + 1e-9, `${profile.id}: dome and inside together reach ${together}`);
  }
});

test('every tag on a shape or a design is a chip, and every chip matches a design and a shape', () => {
  const chips = tags.flatMap((group) => group.tags);
  for (const item of [...profiles, ...designs.designs]) {
    assert.ok(unique(item.tags), item.id);
    for (const tag of item.tags) assert.ok(chips.includes(tag), `${item.id}: unknown tag ${tag}`);
  }
  // Section 3.1: "With M1's tags every chip matches at least one card".
  for (const chip of chips) {
    assert.ok(designs.designs.some((design) => design.tags.includes(chip)), `no design is ${chip}`);
    assert.ok(profiles.some((profile) => profile.tags.includes(chip)), `no shape is ${chip}`);
  }
});

test('every metal can be weighed, priced and shown', () => {
  for (const metal of metals) {
    assert.ok(metal.density > 0, metal.id);
    assert.ok(Number.isInteger(metal.fineness) && metal.fineness > 0 && metal.fineness <= 1000, metal.id);
    assert.ok(metal.karat === null || Number.isInteger(metal.karat), metal.id);
    const shares = Object.entries(metal.shares);
    assert.ok(shares.length > 0, `${metal.id}: nothing is counted`);
    for (const [symbol, share] of shares) {
      assert.ok(symbol in prices.perGram, `${metal.id}: no price for ${symbol}`);
      assert.ok(share > 0 && share <= 1, `${metal.id}.${symbol}`);
    }
    assert.ok(shares.reduce((sum, [, share]) => sum + share, 0) <= 1 + 1e-9, metal.id);
    assert.equal(metal.colour.length, 3, metal.id);
    for (const channel of metal.colour) assert.ok(channel >= 0 && channel <= 1, metal.id);
    assert.ok(['warm', 'neutral'].includes(metal.tent), metal.id);
    assert.ok(Array.isArray(metal.notes), metal.id);
  }
  // Each gold comes in the same karats, so the karat switch of section 3.4 always has a row to go to.
  const golds = metals.filter((metal) => metal.karat !== null);
  const karatsOf = (family) => golds.filter((metal) => metal.family === family).map((metal) => metal.karat).join();
  for (const metal of golds) assert.equal(karatsOf(metal.family), karatsOf(golds[0].family), metal.family);
});

test('every choice of a detail can be stored', () => {
  assert.deepEqual(Object.keys(details), PLACES);
  for (const place of PLACES) {
    const ids = details[place].map((choice) => choice.id);
    assert.ok(unique(ids), `${place}: an id occurs twice`);
    for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${place}: ${id}`);
    assert.equal(ids[0], PLAIN[place], `${place}: the first card is the plain one`);
    assert.deepEqual(Object.keys(details[place][0]), ['id'], `${place}: the plain one has nothing to set`);
    for (const choice of details[place]) {
      for (const key of settingsOf(choice)) {
        const [name, setting] = [`${place}.${choice.id}.${key}`, choice[key]];
        if (setting.options) {
          assert.ok(unique(setting.options) && setting.options.includes(setting.start), name);
          for (const id of setting.options) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, name);
          continue;
        }
        const { min, max, step, start, marks } = setting;
        assert.ok(0 < step && 0 < min && min < max, `${name}: a range`);
        for (const value of [min, start, max]) assert.ok(onStep(value, step), `${name}: ${value} is off its step`);
        assert.ok(min <= start && start <= max, `${name}: the start value lies in the range`);
        // The marks a slider catches at (D114), from small to large.
        assert.ok(unique(marks.map((mark) => mark.id)) && marks.length > 0, name);
        marks.forEach(({ id, value }, k) => {
          assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, name);
          assert.ok(min <= value && value <= max && onStep(value, step), `${name}: the mark ${id}`);
          assert.ok(k === 0 || marks[k - 1].value < value, `${name}: the marks rise`);
        });
      }
    }
  }
});

test('every surface has a look that can be drawn', () => {
  // The picture needs one for every design that can be opened, and a link can hold any of them.
  assert.deepEqual(finishes.map(({ id }) => id), details.surface.map(({ id }) => id));
  const share = (value) => value >= 0 && value <= 1;
  for (const { id, roughness, anisotropy = 0, grain } of finishes) {
    assert.ok(share(roughness) && share(anisotropy), id);
    if (!grain) continue;
    assert.ok(grain.strength > 0, `${id}: strength`);
    // A line, a scratch or a grain is no smaller than a dot of the picture, and small against it.
    assert.ok(grain.size >= rules.grain.tile / rules.grain.dots && grain.size <= rules.grain.tile / 16, `${id}: size`);
    if (!grain.strokes) continue;
    const { count, length: [shortest, longest], spread } = grain.strokes;
    assert.ok(count > 0 && shortest > 0 && shortest <= longest && longest <= rules.grain.tile, `${id}: strokes`);
    assert.ok(spread >= 0 && spread <= 180, `${id}: spread`);
  }
});

test('every fact is about something in the library, names its source in the research, and has an empty place for a link', () => {
  const about = ['width', ...profiles.map(({ id }) => `shape.${id}`), ...metals.flatMap(({ id, family }) => [`metal.${id}`, `metal.${family}`]),
    ...PLACES.flatMap((place) => details[place].map(({ id }) => `${place}.${id}`))];
  assert.ok(unique(facts.map(({ id }) => id)), 'at most one fact beside a choice');
  for (const fact of facts) {
    assert.deepEqual(Object.keys(fact), ['id', 'source', 'link'], fact.id);
    assert.ok(about.includes(fact.id), `${fact.id} is nothing in the library`);
    assert.equal(fact.link, null, `${fact.id}: links come later (D111)`);
    assert.ok(fact.source.length > 0, `${fact.id} names no source`);
    for (const source of fact.source) {
      // "foundation 2.3" is the section 2.3 of docs/research/foundation.md.
      const [file, section] = source.split(' ');
      const headings = readFileSync(new URL(`../docs/research/${file}.md`, import.meta.url), 'utf8').match(/^##+ [0-9.]+/gm).map((heading) => heading.replace(/^#+ |\.$/g, ''));
      assert.ok(headings.includes(section), `${fact.id}: there is no section ${source}`);
    }
  }
});

test('every starting design can be made', () => {
  assert.ok(designs.designs.some((design) => design.id === designs.default), 'the default design does not exist');
  for (const design of designs.designs) {
    assert.ok(profiles.some((profile) => profile.id === design.profile), `${design.id}: shape`);
    assert.ok(metals.some((metal) => metal.id === design.metal), `${design.id}: metal`);
    for (const width of [design.width, design.own?.width].filter((v) => v !== undefined)) {
      assert.ok(width >= rules.width.min && width <= rules.width.max && onStep(width, rules.width.step), `${design.id}: width`);
    }
    assert.ok(design.thickness >= rules.thickness.min && design.thickness <= rules.thickness.max
      && onStep(design.thickness, rules.thickness.step), `${design.id}: thickness`);
    for (const key of Object.keys(design)) assert.ok(['id', 'tags', 'profile', 'width', 'thickness', 'metal', ...PLACES, 'own'].includes(key), `${design.id}: ${key}`);
    for (const key of Object.keys(design.own ?? {})) assert.ok(['profile', 'width', 'thickness', 'metal', ...PLACES].includes(key), `${design.id}: own ${key}`);
    // Started from, it is a design in normal form: nothing of it has to be moved or left out.
    const started = applyOperation(firstDesign(library), 'startFrom', { design: design.id }, library);
    assert.deepEqual([started.notes, normaliseDesign(started.design, library).notes], [[], []], design.id);
  }
});

test('the rules are in order', () => {
  for (const key of ['width', 'thickness']) {
    assert.ok(rules[key].min < rules[key].max, key);
    assert.ok(onStep(rules[key].min, rules[key].step) && onStep(rules[key].max, rules[key].step), `${key}: an end is off its step`);
  }
  for (const key of ['width', 'thickness']) assert.ok(onStep(rules[key].sliderStep, rules[key].step), `${key}: the slider step is off the step`);
  assert.ok(rules.width.min <= rules.width.recommended.min && rules.width.recommended.min < rules.width.recommended.max
    && rules.width.recommended.max <= rules.width.max);
  assert.ok(rules.thickness.min < rules.thickness.warnBelow && rules.thickness.warnBelow <= rules.suggestion.min);
  // With raised edges as much more as they are deep (D221): still a thickness that can be suggested for the deepest there are.
  assert.ok(rules.thickness.warnLeft >= rules.thickness.warnBelow && rules.thickness.warnLeft + findDetail(library, 'edges', 'step').depth.max <= rules.suggestion.max);
  assert.ok(rules.suggestion.min <= rules.suggestion.max && rules.suggestion.max <= rules.thickness.max);
  assert.ok(rules.suggestion.rangeAbove >= 0);
  assert.ok(rules.tuning.recommendedShare > 0 && rules.tuning.recommendedShare < 1);
  assert.ok(0 < rules.widthForSize.min && rules.widthForSize.min < rules.widthForSize.max);
  assert.ok(Number.isInteger(rules.nameLength) && rules.nameLength > 0);
  assert.ok(rules.widthClasses.mediumFrom < rules.widthClasses.wideFrom);
  // Value rounding: from the highest amount down, ending at 0, so every value has a step.
  const froms = rules.value.rounding.map((row) => row.from);
  assert.deepEqual(froms, [...froms].sort((a, b) => b - a));
  assert.equal(froms.at(-1), 0);
  for (const row of rules.value.rounding) assert.ok(row.to > 0);
});

test('what fits is in order', () => {
  const { fits, side } = rules;
  for (const place of PLACES) {
    // A limit belongs to a choice, and every choice with a shape of its own has limits (section 25).
    const shaped = details[place].filter((choice) => (place === 'surface' ? choice.shaped : choice.id !== PLAIN[place])).map(({ id }) => id);
    assert.deepEqual(Object.keys(fits[place]), shaped, place);
    for (const [id, limits] of Object.entries(fits[place])) {
      for (const key of ['width', 'thickness']) {
        if (limits[key] === undefined) continue;
        assert.ok(limits[key] >= rules[key].min && limits[key] <= rules[key].max && onStep(limits[key], rules[key].step), `${place}.${id}.${key}`);
      }
    }
  }
  // Every shape keeps the least side on every band: under the highest inside curve something is left for the outside.
  for (const { id, inside } of profiles) assert.ok(rules.thickness.min * (1 - (inside?.max ?? 0)) > side.least, id);
  // Section 28: "0.25 mm of side always stays under a bevel and a lowered step", so on every band that takes one there is room for a step at
  // its start value, and for the least depth of either.
  const [bevel, step] = ['bevel', 'step'].map((id) => ({ ...fits.edges[id], depth: findDetail(library, 'edges', id).depth }));
  assert.ok(step.side - step.depth.start >= side.least - 1e-9 && bevel.side - bevel.depth.min >= side.least - 1e-9);
  // "A groove is never deeper than it is wide", and the narrowest one has a depth all the same.
  for (const id of ['groove', 'grooves']) {
    const { width, depth } = findDetail(library, 'middle', id);
    assert.ok(depth.min <= width.min && depth.max <= width.max, id);
  }
  const [left, right] = findDetail(library, 'middle', 'grooves').places;
  assert.ok(left < right && Math.abs(left + right - 1) < 1e-9, 'the two grooves mirror each other');
  for (const place of ['edges', 'middle']) {
    const { floor, rim } = findDetail(library, place, 'beads').channel;
    assert.ok(0.5 <= floor && floor < rim, `${place}: the channel holds the beads, and rises beside them`);
  }
});

test('the size systems are in order', () => {
  const { diameter } = sizes;
  assert.ok(diameter.min < diameter.max && onStep(diameter.grid, diameter.step));
  assert.equal(sizes.average.length, 2);
  for (const d of sizes.average) assert.ok(d >= diameter.min && d <= diameter.max && onStep(d, diameter.grid));
  assert.ok(sizes.average[0] < sizes.average[1], 'the smaller average comes first');
  assert.ok(sizes.methods.includes('average'), 'a size that is not measured needs the method "average"');
  const ids = sizes.systems.map((system) => system.id);
  assert.ok(ids.includes(sizes.defaultSystem));
  for (const [language, system] of Object.entries(sizes.systemByLanguage)) assert.ok(ids.includes(system), language);
  for (const system of sizes.systems) assert.ok(['diameter', 'circumference', 'scale', 'letters'].includes(system.kind), system.id);
});

test('the test rings can be made', () => {
  const { sets, thickness, around, check, tab, digits, overlap, perRow } = sizes.testRings;
  const { min, max, step } = sizes.diameter;
  assert.deepEqual(sets.map(({ id }) => id), ['fine', 'wide'], 'the two sets the screen has words for');
  for (const set of sets) {
    assert.ok(Number.isInteger(set.rings) && set.rings % 2 === 1, `${set.id}: one ring is in the middle`);
    assert.ok(onStep(set.step, step) && onStep(set.nearest, step), `${set.id}: every size can be stored`);
    assert.ok((set.rings - 1) * set.step <= max - min, `${set.id} fits in the range of sizes`);
  }
  assert.ok(Number.isInteger(around) && around >= 3 && Number.isInteger(perRow) && perRow >= 1);
  assert.ok(check.diameter > 0 && check.width > 0 && /^[0-9 .ct]+$/.test(check.mark), 'the characters that have strokes');
  // What overlaps does so by enough: the digits in the tab, the strokes in each other, the tab in the ring.
  assert.ok(digits.below >= overlap && digits.below < tab.thickness);
  assert.ok(digits.stroke / 2 >= overlap && tab.reach >= overlap && tab.reach < thickness);
  assert.ok(tab.depth - tab.reach > digits.height, 'the digits stand on the tab, outside the ring');
  // Between the strokes of a digit stays more open than half a stroke, or it prints as a blot.
  assert.ok(digits.width > 2.5 * digits.stroke && (digits.height - 3 * digits.stroke) / 2 > 0.5 * digits.stroke);
});

test('margin, VAT and the bundled prices are numbers that make sense', () => {
  assert.ok(isNumber(priceConfig.margin) && priceConfig.margin >= 0);
  assert.ok(isNumber(priceConfig.vat) && priceConfig.vat >= 0 && priceConfig.vat < 1);
  assert.equal(priceConfig.currency, 'EUR');
  assert.equal(prices.version, 1);
  assert.equal(prices.currency, 'EUR');
  assert.ok(!Number.isNaN(Date.parse(prices.date)), 'the bundled prices carry a date');
  assert.deepEqual(Object.keys(prices.perGram).sort(), ['ag', 'au', 'pd', 'pt']);
  for (const [symbol, price] of Object.entries(prices.perGram)) assert.ok(isNumber(price) && price > 0, symbol);
});

// ── The finders of core/library.js ──────────────────────────────────────────

test('a finder gives the entry with that id, or nothing', () => {
  assert.equal(findProfile(library, 'court'), profiles.find((profile) => profile.id === 'court'));
  assert.equal(findMetal(library, 'platinum-950').density, 20.7);
  assert.equal(findFinish(library, 'matte').id, 'matte');
  assert.equal(findDesign(library, 'soft').own.width, 5);
  for (const find of [findProfile, findMetal, findFinish, findDesign]) {
    assert.equal(find(library, 'nothing-of-the-kind'), undefined);
    assert.equal(find(library, undefined), undefined);
    assert.equal(find(library, 7), undefined);
  }
  assert.equal(defaultDesign(library).id, 'classic');
});

test('the standard shape: its standard proportions, and 0 for a value the shape does not use', () => {
  // Section 14, the table of standard proportions.
  assert.deepEqual(standardProfile(library, 'court'), { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 });
  assert.deepEqual(standardProfile(library, 'flat'), { type: 'flat', dome: 0, inside: 0, edge: 0.2 });
  assert.deepEqual(standardProfile(library, 'd-shape'), { type: 'd-shape', dome: 0.55, inside: 0, edge: 0.45 });
  assert.deepEqual(Object.keys(standardProfile(library, 'flat')), ['type', 'dome', 'inside', 'edge']);
  assert.equal(standardProfile(library, 'nothing-of-the-kind'), undefined);
});

test('a finder of the details gives the choice of that place, or nothing', () => {
  assert.equal(findDetail(library, 'edges', 'bevel'), details.edges[2]);
  assert.equal(findDetail(library, 'surface', 'ice-matte').id, 'ice-matte');
  // A choice belongs to its place: there are beads on the edges and in the middle, and no groove on an edge.
  assert.notEqual(findDetail(library, 'edges', 'beads'), findDetail(library, 'middle', 'beads'));
  assert.equal(findDetail(library, 'edges', 'groove'), undefined);
  assert.equal(findDetail(library, 'middle', 'polished'), undefined);
  for (const place of PLACES) {
    for (const id of ['nothing-of-the-kind', '', undefined, null, 7, ['matte'], 'constructor', '__proto__']) {
      assert.equal(findDetail(library, place, id), undefined, `${place}: ${JSON.stringify(id)}`);
    }
  }
});

test('the settings of a choice, in the order the document writes them', () => {
  // Section 32: "The keys come in the order shown".
  const table = Object.fromEntries(PLACES.map((place) => [place, Object.fromEntries(details[place].map((choice) => [choice.id, settingsOf(choice)]))]));
  assert.deepEqual(table, {
    edges: { none: [], beads: ['size'], bevel: ['width', 'depth'], step: ['level', 'width', 'depth'] },
    middle: { none: [], groove: ['width', 'depth', 'place'], grooves: ['width', 'depth'], beads: ['size'] },
    surface: {
      polished: [], matte: ['where'], brushed: ['direction', 'where'], 'ice-matte': ['where'],
      sandblasted: ['where'], hammered: ['size', 'where'], sparkle: ['where'],
    },
  });
  // What can be set has a start value. Whatever else a choice holds, such as how deep a dent is, is no setting.
  const [size, where] = [{ min: 1, max: 2, step: 1, start: 1, marks: [] }, { options: ['all'], start: 'all' }];
  assert.deepEqual(settingsOf({ id: 'x', where, depth: 0.6, width: { min: 1, max: 2 }, size }), ['size', 'where']);
  assert.deepEqual(settingsOf({ id: 'x', where, depth: size }), ['depth', 'where']);
  assert.deepEqual(SETTINGS, ['size', 'level', 'width', 'depth', 'place', 'direction', 'where']);
});

test('a choice at its start values, as the document stores it', () => {
  // Section 32, the table of the fields: every value of it, letter for letter.
  const texts = Object.fromEntries(PLACES.map((place) => [place, details[place].map(({ id }) => JSON.stringify(standardDetail(library, place, id)))]));
  assert.deepEqual(texts, {
    edges: ['{"type":"none"}', '{"type":"beads","size":0.5}', '{"type":"bevel","width":0.8,"depth":0.6}', '{"type":"step","level":"lowered","width":0.8,"depth":0.35}'],
    middle: ['{"type":"none"}', '{"type":"groove","width":0.5,"depth":0.5,"place":0.5}', '{"type":"grooves","width":0.5,"depth":0.5}', '{"type":"beads","size":0.5}'],
    surface: [
      '{"type":"polished"}', '{"type":"matte","where":"between"}', '{"type":"brushed","direction":"along","where":"between"}',
      '{"type":"ice-matte","where":"between"}', '{"type":"sandblasted","where":"between"}',
      '{"type":"hammered","size":1.25,"where":"between"}', '{"type":"sparkle","where":"between"}',
    ],
  });
  assert.equal(standardDetail(library, 'edges', 'nothing-of-the-kind'), undefined);
  // Every call makes a new one, so nobody can change the start values by accident.
  assert.notEqual(standardDetail(library, 'edges', 'beads'), standardDetail(library, 'edges', 'beads'));
});

test('section 27: how far each depth goes, where it starts and what its marks are called', () => {
  const depthOf = (place, id) => { const { min, max, start, marks } = findDetail(library, place, id).depth; return [min, max, start, marks.map(({ id: name, value }) => `${name} ${value}`).join(' · ')]; };
  assert.deepEqual(depthOf('edges', 'bevel'), [0.3, 1, 0.6, 'shallow 0.3 · medium 0.6 · deep 1']);
  assert.deepEqual(depthOf('edges', 'step'), [0.3, 0.6, 0.35, 'shallow 0.35 · medium 0.45 · deep 0.6']);
  // "The same groove twice."
  for (const id of ['groove', 'grooves']) assert.deepEqual(depthOf('middle', id), [0.3, 0.5, 0.5, 'shallow 0.3 · medium 0.4 · deep 0.5'], id);
});

test('the range of a fine-tuning value: the slider\'s, and 0 to 0 for a value the shape does not use', () => {
  assert.deepEqual(tuningRange(library, 'court', 'dome'), { min: 0.2, max: 0.55 });
  assert.deepEqual(tuningRange(library, 'knife-edge', 'inside'), { min: 0, max: 0.2 });
  assert.deepEqual(tuningRange(library, 'flat', 'dome'), { min: 0, max: 0 });
  assert.deepEqual(tuningRange(library, 'half-round', 'inside'), { min: 0, max: 0 });
});

// ── The starting values of the design document ──────────────────────────────

test('section 3.2 and 14: the six shapes, their tags, sliders and ranges', () => {
  const row = (id) => {
    const p = findProfile(library, id);
    const slider = (s) => (s === null ? null : [s.standard, s.min, s.max]);
    return { tags: p.tags, dome: slider(p.dome), inside: slider(p.inside), edge: slider(p.edge) };
  };
  // The order of the cards (3.2).
  assert.deepEqual(profiles.map((p) => p.id), ['court', 'd-shape', 'flat-court', 'flat', 'half-round', 'knife-edge']);
  assert.deepEqual(row('flat'), { tags: ['modern', 'minimal', 'slim'], dome: null, inside: null, edge: [0.2, 0, 1] });
  assert.deepEqual(row('court'), { tags: ['classic', 'comfortable'], dome: [0.36, 0.2, 0.55], inside: [0.22, 0.1, 0.35], edge: [0.6, 0, 1] });
  assert.deepEqual(row('d-shape'), { tags: ['classic', 'vintage', 'slim'], dome: [0.55, 0.3, 0.65], inside: null, edge: [0.45, 0, 1] });
  assert.deepEqual(row('flat-court'), { tags: ['modern', 'comfortable'], dome: null, inside: [0.26, 0.1, 0.4], edge: [0.3, 0, 1] });
  assert.deepEqual(row('half-round'), { tags: ['vintage', 'substantial'], dome: [0.9, 0.75, 0.9], inside: null, edge: [0.6, 0, 1] });
  assert.deepEqual(row('knife-edge'), { tags: ['modern', 'substantial'], dome: [0.62, 0.4, 0.7], inside: [0.14, 0, 0.2], edge: [0.7, 0, 1] });
});

test('section 3.3: the thickness formulas', () => {
  const formula = (id) => [findProfile(library, id).thickness.base, findProfile(library, id).thickness.perWidth];
  assert.deepEqual(formula('flat'), [1.4, 0.05]);
  assert.deepEqual(formula('court'), [1.3, 0.1]);
  assert.deepEqual(formula('d-shape'), [1.2, 0.1]);
  assert.deepEqual(formula('flat-court'), [1.4, 0.05]);
  assert.deepEqual(formula('half-round'), [0.9, 0.25]);
  assert.deepEqual(formula('knife-edge'), [1.2, 0.2]);
});

test('section 31: the eight starting designs, in the order of the table and with nothing more', () => {
  // Shape, width × thickness, metal, details and tags, as they stand there. What differs on ring B is its width. "Hammered, medium" is
  // the mark at 1.25 mm of section 27, and "Where" starts on "between the edges" there. A place that stays plain is not named.
  const between = (type, settings) => ({ type, ...settings, where: 'between' });
  const table = [
    ['classic', 'court', [4], 1.7, 'gold-yellow-14k', {}, ['classic', 'comfortable']],
    ['slim', 'court', [2.5], 1.5, 'gold-rose-14k', {}, ['minimal', 'classic', 'slim']],
    ['soft', 'd-shape', [3, 5], 1.7, 'gold-yellow-14k', {}, ['classic', 'vintage', 'comfortable']],
    ['edge', 'flat', [5], 1.8, 'platinum-950', { edges: { type: 'bevel', width: 0.8, depth: 0.6 }, surface: between('matte') }, ['modern', 'substantial']],
    ['sand', 'flat', [4], 1.6, 'gold-yellow-14k', { surface: between('sandblasted') }, ['modern', 'minimal', 'comfortable']],
    ['heirloom', 'd-shape', [4], 1.8, 'gold-yellow-14k', { edges: { type: 'beads', size: 0.5 } }, ['vintage', 'classic', 'comfortable']],
    ['hammered', 'court', [4, 6], 2, 'gold-white-14k', { surface: between('hammered', { size: 1.25 }) }, ['vintage', 'modern', 'substantial']],
    ['sparkle', 'half-round', [3], 2, 'gold-yellow-14k', { surface: between('sparkle') }, ['modern', 'vintage', 'slim']],
  ];
  assert.equal(designs.default, 'classic');
  assert.deepEqual(designs.designs.map(({ id }) => id), table.map(([id]) => id));
  for (const [index, [id, profile, [width, other], thickness, metal, places, tagged]] of table.entries()) {
    assert.deepEqual(designs.designs[index], { id, tags: tagged, profile, width, thickness, metal, ...places, ...(other && { own: { width: other } }) }, id);
  }
});

test('section 13: the chips, in order', () => {
  assert.deepEqual(tags, [
    { id: 'look', tags: ['classic', 'vintage', 'modern', 'minimal'] },
    { id: 'feel', tags: ['slim', 'comfortable', 'substantial'] },
  ]);
});

test('sections 9, 14 and 19: the eight metals', () => {
  const row = (id) => {
    const m = findMetal(library, id);
    return [m.family, m.karat, m.fineness, m.density, m.shares, m.colour, m.tent];
  };
  assert.deepEqual(metals.map((m) => m.id), ['gold-yellow-14k', 'gold-yellow-18k', 'gold-white-14k', 'gold-white-18k',
    'gold-rose-14k', 'gold-rose-18k', 'platinum-950', 'silver-925']);
  assert.deepEqual(row('gold-yellow-14k'), ['gold-yellow', 14, 585, 13.7, { au: 0.585 }, [0.976, 0.759, 0.446], 'warm']);
  assert.deepEqual(row('gold-yellow-18k'), ['gold-yellow', 18, 750, 15.5, { au: 0.75 }, [0.98, 0.74, 0.38], 'warm']);
  assert.deepEqual(row('gold-white-14k'), ['gold-white', 14, 585, 14.4, { au: 0.585, pd: 0.14 }, [0.797, 0.762, 0.737], 'neutral']);
  assert.deepEqual(row('gold-white-18k'), ['gold-white', 18, 750, 16, { au: 0.75, pd: 0.13 }, [0.797, 0.762, 0.737], 'neutral']);
  assert.deepEqual(row('gold-rose-14k'), ['gold-rose', 14, 585, 13.3, { au: 0.585 }, [0.945, 0.648, 0.48], 'warm']);
  assert.deepEqual(row('gold-rose-18k'), ['gold-rose', 18, 750, 15.2, { au: 0.75 }, [0.962, 0.679, 0.47], 'warm']);
  assert.deepEqual(row('platinum-950'), ['platinum', null, 950, 20.7, { pt: 0.95 }, [0.759, 0.718, 0.668], 'neutral']);
  assert.deepEqual(row('silver-925'), ['silver', null, 925, 10.4, { ag: 0.925 }, [0.965, 0.955, 0.925], 'neutral']);
  // Section 15, the notes: white gold's plating wears, silver is soft and darkens.
  assert.deepEqual(metals.filter((m) => m.notes.length).map((m) => [m.id, m.notes]), [
    ['gold-white-14k', ['plating-wears']], ['gold-white-18k', ['plating-wears']], ['silver-925', ['silver-soft']],
  ]);
});

test('section 27: the choices for the edges and the middle, with their sliders and marks', () => {
  // The rows of the table: slider, marks, start. The step of a slider is 0.05 mm, of the place 0.01 (D114).
  const row = (setting) => [setting.min, setting.max, setting.step, Object.fromEntries(setting.marks.map(({ id, value }) => [id, value])), setting.start];
  const beads = [0.4, 0.6, 0.05, { small: 0.4, medium: 0.5, large: 0.6 }, 0.5];
  const cut = [0.5, 1.1, 0.05, { small: 0.5, medium: 0.8, large: 1.1 }, 0.8];
  const groove = [0.3, 1.2, 0.05, { fine: 0.5, medium: 0.8, wide: 1.2 }, 0.5];
  assert.deepEqual(details.edges.map(({ id }) => id), ['none', 'beads', 'bevel', 'step']);
  assert.deepEqual(row(findDetail(library, 'edges', 'beads').size), beads);
  assert.deepEqual(row(findDetail(library, 'edges', 'bevel').width), cut);
  assert.deepEqual(row(findDetail(library, 'edges', 'step').width), cut);
  // "Height: [Lowered | Raised] … It starts on Lowered."
  assert.deepEqual(findDetail(library, 'edges', 'step').level, { options: ['lowered', 'raised'], start: 'lowered' });
  assert.deepEqual(details.middle.map(({ id }) => id), ['none', 'groove', 'grooves', 'beads']);
  assert.deepEqual(row(findDetail(library, 'middle', 'groove').width), groove);
  // Section 32: "one third is 0.33 and two thirds 0.67".
  assert.deepEqual(row(findDetail(library, 'middle', 'groove').place), [0.25, 0.75, 0.01, { 'one-third': 0.33, middle: 0.5, 'two-thirds': 0.67 }, 0.5]);
  assert.deepEqual(row(findDetail(library, 'middle', 'grooves').width), groove);
  assert.deepEqual(row(findDetail(library, 'middle', 'beads').size), beads);
});

test('section 27: the seven surfaces and what can be set on them', () => {
  assert.deepEqual(details.surface.map(({ id }) => id), ['polished', 'matte', 'brushed', 'ice-matte', 'sandblasted', 'hammered', 'sparkle']);
  // "direction: along · across · slanted; starts on along"
  assert.deepEqual(findDetail(library, 'surface', 'brushed').direction, { options: ['along', 'across', 'slanted'], start: 'along' });
  // "size of the marks 1.00–1.60 mm: small 1.0 · medium 1.25 · large 1.6; starts on medium"
  assert.deepEqual(findDetail(library, 'surface', 'hammered').size, {
    min: 1, max: 1.6, step: 0.05, start: 1.25, marks: [{ id: 'small', value: 1 }, { id: 'medium', value: 1.25 }, { id: 'large', value: 1.6 }],
  });
  // "A switch [Between the edges | All of the outside]", on every surface but polished.
  for (const { id, where } of details.surface.slice(1)) assert.deepEqual(where, { options: ['between', 'all'], start: 'between' }, id);
});

test('section 35: what has a fact behind the info button, and its source', () => {
  // The rows of the table, in its order. A choice that is not in it has no button (section 26).
  assert.deepEqual(facts.map(({ id, source }) => `${id}: ${source.join(', ')}`), [
    'shape.court: foundation 2.3',
    'width: m2-conventional 1',
    // That the stamp is on the inside is in the other of the two.
    'metal.gold-yellow-14k: foundation 7.1, m2-details 2',
    'metal.gold-yellow-18k: foundation 7.1, m2-details 2',
    'metal.gold-white: foundation 7.5',
    'metal.platinum: foundation 7.5',
    'edges.beads: foundation 5.3, m2-details 4',
    'edges.bevel: m2-details 4',
    'edges.step: m2-conventional 1',
    'middle.groove: m2-details 3',
    'middle.grooves: m2-details 3',
    'surface.polished: m2-conventional 1, foundation 7.5',
    'surface.matte: foundation 7.5, m2-details 4',
    'surface.brushed: m2-details 4',
    'surface.ice-matte: m2-details 3',
    'surface.sandblasted: m2-details 4',
    'surface.hammered: m2-details 4',
    'surface.sparkle: m2-details 3, m2-details 4',
  ]);
});

test('section 28: the limits of what fits', () => {
  assert.deepEqual(rules.side, { least: 0.25 }); // "every shape: at least 0.25 mm of side between the two curves"
  const edge = (width) => ({ width, side: 0.6 });
  const line = (width) => ({ width, ridge: false }); // "not on Ridge"
  assert.deepEqual(rules.fits, {
    beside: 0.3, under: 0.8,
    edges: { beads: edge(3), bevel: edge(2.5), step: edge(2.5) },
    middle: { groove: line(2.5), grooves: line(4), beads: line(4) },
    surface: { hammered: { thickness: 1.5 }, sparkle: { thickness: 1.5 } },
  });
});

test('sections 27 and 33: where beads and two grooves lie', () => {
  const figure = (place, id, key) => findDetail(library, place, id)[key];
  // "the same groove twice, at 0.22 and 0.78 of the free outside"
  assert.deepEqual(figure('middle', 'grooves', 'places'), [0.22, 0.78]);
  // "The row lies 0.17 mm + s/2 from the side"; the channel lies at −s/2 "out to 0.55 s", and "rises smoothly to 0 at 0.95 s"
  assert.equal(figure('edges', 'beads', 'inset'), 0.17);
  for (const place of ['edges', 'middle']) assert.deepEqual(figure(place, 'beads', 'channel'), { floor: 0.55, rim: 0.95 }, place);
  // Section 25: "A shaped detail has a shape of its own in the metal: … hammered and sparkle."
  assert.deepEqual(details.surface.filter(({ shaped }) => shaped).map(({ id }) => id), ['hammered', 'sparkle']);
});

test('section 33: the figures of hammered and sparkle', () => {
  const figures = (id) => Object.fromEntries(Object.entries(findDetail(library, 'surface', id)).filter(([key]) => !['id', 'size', 'where', 'shaped'].includes(key)));
  // "m apart along the band and 0.86 m across, each moved by up to 0.35 m. The height … is −0.12 mm × (1 − 3 k (r/m)²), … with k between 0.8 and 1.3"
  assert.deepEqual(figures('hammered'), { across: 0.86, move: 0.35, depth: 0.12, fall: 3, k: { min: 0.8, max: 1.3 } });
  // "0.62 mm apart along the band, in rows 0.5 mm apart, staggered, each moved by up to 8 %. A facet is a plane that slopes by up to 0.42 both ways,
  // cut off by six flanks with a slope of 0.78. … No point lies more than 0.3 mm deep." Section 27: "about 0.17 mm high".
  // The table does not say where the flanks begin. In the pictures the owner chose from they come down from 0.2635 mm above the middle of the facet.
  assert.deepEqual(figures('sparkle'), { apart: 0.62, rows: 0.5, move: 0.08, height: 0.17, tip: 0.2635, slope: 0.42, flank: 0.78, depth: 0.3 });
});

test('section 34: how the seven surfaces look', () => {
  // "Hammered and sparkle are polished metal; their shape does the work." The values of the
  // table are starting values, "to tune first, in build step 3". Behind each tuned one stands
  // what the table has.
  const look = finishes.map(({ id, roughness, anisotropy, grain }) => [id, roughness, anisotropy, grain?.strength]);
  assert.deepEqual(look, [
    ['polished', 0.07, undefined, undefined],
    ['matte', 0.5, undefined, undefined], // 0.34
    ['brushed', 0.36, 0.2, 1.2], // 0.30, 0.55, 1.1
    ['ice-matte', 0.26, undefined, 2.4], // 0.20
    ['sandblasted', 0.46, undefined, 3.4], // strength 1.6
    ['hammered', 0.07, undefined, undefined],
    ['sparkle', 0.07, undefined, undefined],
  ]);
  // "fine lines", "short scratches in every direction", "a value per dot"; sizes in millimetres
  const strokes = (id) => finishes.find((finish) => finish.id === id).grain.strokes;
  assert.ok(strokes('brushed').spread <= 5 && strokes('brushed').length[0] >= 1, 'lines that run one way');
  assert.ok(strokes('ice-matte').spread === 180 && strokes('ice-matte').length[1] <= 0.5, 'short, in every direction');
  assert.equal(strokes('sandblasted'), undefined);
  // Section 35: "Fine lines in one direction", "A fine, frosted grain", "Coarse and sparkling".
  const [lines, grains, scratches] = ['brushed', 'sandblasted', 'ice-matte'].map((id) => finishes.find((finish) => finish.id === id).grain.size);
  assert.ok(lines < grains && grains < scratches, `${lines}, ${grains} and ${scratches} mm wide`);
  // "a height picture of 1,024 × 1,024 dots that covers 8 × 8 mm of metal"
  assert.deepEqual(rules.grain, { dots: 1024, tile: 8 });
});

test('sections 3.3, 3.5, 5, 7 and 15: limits, bands, thresholds and rounding', () => {
  assert.deepEqual(rules.width, { min: 1.5, max: 10, step: 0.1, sliderStep: 0.5, recommended: { min: 3, max: 6 } });
  assert.deepEqual(rules.thickness, { min: 0.8, max: 3, step: 0.1, sliderStep: 0.1, warnBelow: 1.5, warnLeft: 1.5 }); // D221: "1.5 mm plus the depth"
  assert.deepEqual(rules.suggestion, { min: 1.5, max: 3, rangeAbove: 0.3 });
  assert.deepEqual(rules.tuning, { step: 0.01, recommendedShare: 0.2 });
  assert.deepEqual(rules.widthForSize, { min: 0.16, max: 0.32, step: 0.5 });
  assert.deepEqual(rules.sameLook, { step: 0.5 });
  assert.equal(rules.wideRingFrom, 6);
  assert.equal(rules.nameLength, 24);
  // Section 26: "Where a choice does not fit ring A, its picture shows it on a flat band of 5.0 × 1.8 mm."
  assert.deepEqual(rules.interface, { noticeTime: 5, cardBand: { shape: 'flat', width: 5, thickness: 1.8 } });
  assert.deepEqual(rules.store, { undoSteps: 50, saveDelay: 300 }); // sections 8 and 18
  assert.deepEqual(rules.link, { characters: 4096, bytes: 65536 }); // section 18
  // Sections 7 and 19: two days, a minute. The 20 s of patience with the Worker are a starting value of the build.
  assert.deepEqual(rules.prices, { oldAfter: 2, retryAfter: 60, patience: 20 });
  assert.deepEqual(rules.widthClasses, { mediumFrom: 3, wideFrom: 6 });
  assert.deepEqual(rules.thicknessClasses, { lightUnder: 0.2, solidOver: 0.2 });
  assert.deepEqual(rules.value, { rounding: [{ from: 100, to: 10 }, { from: 20, to: 5 }, { from: 0, to: 1 }], least: 1 });
  assert.deepEqual(rules.weight, { step: 0.1 });
});

test('sections 3.6 and 18: the scales, the line and the code of the sheet for the jeweller', () => {
  // Front and side: outside diameter plus width. Cross-section: the width of the widest ring.
  assert.deepEqual(rules.sheet.views, [{ scale: 2, upTo: 29 }, { scale: 1.5, upTo: 38 }, { scale: 1 }]);
  assert.deepEqual(rules.sheet.section, [{ scale: 10, upTo: 5 }, { scale: 5 }]);
  assert.equal(rules.sheet.line, 50);
  assert.deepEqual(rules.sheet.code, { size: 26, margin: 4 });
});

test('section 5: sizes', () => {
  assert.deepEqual(sizes.diameter, { min: 14, max: 24, step: 0.01, grid: 0.25 });
  assert.deepEqual(sizes.average, [17.5, 20]);
  // The ways of "Find my size", in the order of the list.
  assert.deepEqual(sizes.methods, ['known', 'screen', 'ruler', 'print', 'testring', 'average']); // the test rings stand after the sheet (section 31)
  assert.deepEqual(sizes.systems.map((s) => s.id), ['nl', 'eu', 'us', 'uk']);
  const us = sizes.systems[2];
  assert.deepEqual([us.inch, us.zero, us.perSize, us.step], [25.4, 0.458, 0.032, 0.25]);
  const uk = sizes.systems[3];
  assert.deepEqual([uk.inch, uk.zero, uk.perStep, uk.letters, uk.noHalf], [25.4, 0.474, 0.008, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ['I', 'Y']]);
  assert.equal(sizes.defaultSystem, 'nl');
  assert.deepEqual(sizes.systemByLanguage, { 'en-US': 'us', 'en-CA': 'us', 'en-GB': 'uk', 'en-IE': 'uk', 'en-AU': 'uk', 'en-NZ': 'uk', 'en-ZA': 'uk' });
});

test('sections 5 and 6: the numbers of the ways of measuring', () => {
  // "ID-1 card: 85.60 x 53.98 mm"
  assert.deepEqual([sizes.card.width, sizes.card.height], [85.6, 53.98]);
  // "asks to measure once more if the two differ by more than 1 mm"
  assert.deepEqual(sizes.ruler, { differ: 1 });
  // "circles from 14.0 to 24.0 mm in steps of 0.5", "a 100 mm line"
  assert.deepEqual(sizes.print, { from: 14, to: 24, step: 0.5, line: 100 });
  // The screen set-up starts from a guess inside the range its slider has.
  const { least, most, start } = sizes.screen;
  for (const layout of ['phone', 'laptop']) assert.ok(least < start[layout] && start[layout] < most, layout);
});

test('sections 31 and 33: the numbers of the test rings', () => {
  const { sets, thickness, around, check, tab, digits, overlap, perRow, apart } = sizes.testRings;
  assert.deepEqual(sets.map(({ rings, step }) => [rings, step]), [[5, 0.25], [9, 0.5]]);
  assert.equal(sets[0].nearest, sizes.diameter.step, 'the fine set goes round the size as it is');
  assert.equal(sets[1].nearest, 0.5, 'the wide one round the nearest half millimetre');
  assert.deepEqual({ thickness, around, overlap, perRow, apart }, { thickness: 2, around: 180, overlap: 0.3, perRow: 3, apart: 3 });
  assert.deepEqual(check, { diameter: 20, width: 3, mark: '10 ct' });
  assert.deepEqual(tab, { thickness: 1.5, depth: 8, reach: 1, wider: 3 });
  assert.deepEqual([digits.height, digits.stroke, digits.above], [5, 0.9, 0.6]);
});

test('sections 7 and 19: margin 0, VAT 21 %', () => {
  assert.deepEqual(priceConfig, { margin: 0, vat: 0.21, currency: 'EUR' });
});

test('section 16: the rounding of the edges, the ridge, the points of the outline and the mesh', () => {
  // "The 45 % and the 0.02 mm are starting values." How much of the rounding stays bright beside
  // a surface is one too: D116 only says that the sides are always polished.
  assert.deepEqual(rules.edge, { least: 0.02, share: 0.45, bright: 0.7 });
  // "towards the point V = (0, T + 0.02 mm)"
  assert.deepEqual(rules.ridge, { rise: 0.02 });
  // Only the knife-edge has two slopes and a ridge for an outside.
  assert.deepEqual(profiles.map((profile) => [profile.id, profile.outside]), [
    ['court', 'curve'], ['d-shape', 'curve'], ['flat-court', 'curve'], ['flat', 'curve'], ['half-round', 'curve'], ['knife-edge', 'ridge'],
  ]);
  // The table "Points": file and rest · dragging.
  assert.deepEqual(rules.outline, {
    rest: { corner: 8, side: 7, face: 25, slope: 9, ridge: 7 },
    drag: { corner: 4, side: 3, face: 21, slope: 8, ridge: 5 },
  });
  // "U = 192 with the 64-point outline while dragging; U = 360 with the 96-point outline at rest and in the file"
  assert.deepEqual(rules.mesh, { rest: 360, drag: 192, most: 1_000_000 }); // section 33: "every ring the app can make stays under 1,000,000 triangles"
  const total = (o) => 4 * o.corner + 2 * o.side + 2 * o.face;
  assert.equal(total(rules.outline.rest), 96);
  assert.equal(total(rules.outline.drag), 64);
  for (const o of Object.values(rules.outline)) {
    // A face has a middle point, which is written down as (0, T) or (0, 0); so has the ridge.
    assert.equal(o.face % 2, 1);
    assert.equal(o.ridge % 2, 1);
    assert.equal(2 * o.slope + o.ridge, o.face, 'two slopes and the ridge take the place of the outside');
    assert.ok(o.corner >= 2 && o.side >= 1);
  }
});

test('section 33: the corners and the points of a bevel, a step and a groove', () => {
  // "A reach of 0.08 mm", and a point "at least … every 0.1 mm at rest and in the file, 0.2 mm while dragging". The 0.01 mm of side
  // that stays straight between a new edge and the rounding of the inside corner is a starting value of ours: section 33 has none.
  assert.deepEqual(rules.lines, { reach: 0.08, clear: 0.01, apart: { rest: 0.1, drag: 0.2 } });
});

test('section 33: the points of the grid under beads, hammering and sparkle, and where a pattern stops', () => {
  // "At most 0.06 mm apart for beads and sparkle and 0.10 mm for hammering, at rest and in the file; twice that while dragging."
  // "Hammering and sparkle run out to zero over 0.15 mm beside a bright strip." Where a relief is deeper than the edge
  // is round, a point stops at 0.9 of the way to where its neighbours would meet it, and on a steep dome at half of the way to the
  // line beside its strip: starting values of ours, section 33 has none.
  // Along the borders of dents and facets a point moves less than halfway to its neighbour, or a cell could fold. The other three are
  // starting values too: a side gets a point no closer to its end than 0.12 of it, a cell is cut no closer to a corner than 0.05 of a
  // cell, and there is room for 6 points on every 100 of a pattern.
  assert.deepEqual(rules.relief, {
    apart: { beads: { rest: 0.06, drag: 0.12 }, hammered: { rest: 0.1, drag: 0.2 }, sparkle: { rest: 0.06, drag: 0.12 } }, out: 0.15, fold: 0.9, lip: 0.5,
    borders: { box: 0.49, ends: 0.12, thin: 0.05, spare: 0.06 },
  });
  assert.ok(rules.relief.borders.box < 0.5);
});

test('sections 30 and 33: what the file for wax adds', () => {
  // "0.1 mm extra on the outside and on the two sides for polishing". No surface has a mark for it: neither dents nor facets are cast (D153).
  assert.deepEqual(rules.wax, { extra: 0.1 });
});
