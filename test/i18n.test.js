// The two language files (design document, section 13): the same keys in both, the same
// placeholders, every id of the library with its words, and the sentences that matter
// copied from the document.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { FILE_KINDS } from '../core/files.js';
import { PLACES, PROFILE_PARTS, findDetail, settingsOf } from '../core/library.js';

const read = (file) => readFileSync(new URL(`../i18n/${file}`, import.meta.url), 'utf8');
const en = JSON.parse(read('en.json'));
const nl = JSON.parse(read('nl.json'));
const library = loadLibrary();

const placeholders = (text) => [...text.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((match) => match[1]).sort();
// Joiners are made of spaces and punctuation on purpose.
const JOINER = /^format\.(separator|list\.)/;

test('both files are flat objects with the same keys in the same order', () => {
  assert.deepEqual(Object.keys(nl), Object.keys(en));
  assert.ok(Object.keys(en).length > 400);
  for (const text of [read('en.json'), read('nl.json')]) {
    assert.ok(!text.includes('\r'), 'line feeds only');
    assert.ok(text.endsWith('}\n'));
    assert.equal(text, JSON.stringify(JSON.parse(text), null, 2) + '\n', 'two-space indent');
  }
});

test('every value is a plain, non-empty string', () => {
  for (const [name, file] of [['en', en], ['nl', nl]]) {
    for (const [key, value] of Object.entries(file)) {
      assert.equal(typeof value, 'string', `${name} ${key}`);
      assert.ok(value.length > 0, `${name} ${key} is empty`);
      assert.ok(!/[<>]/.test(value), `${name} ${key} holds markup`);
      assert.ok(!/[*`]/.test(value.replace(/^\* /, '')), `${name} ${key} holds Markdown`);
      if (!JOINER.test(key)) assert.equal(value, value.trim(), `${name} ${key} has spaces at an end`);
    }
  }
});

test('keys are lower case and dot-separated', () => {
  for (const key of Object.keys(en)) assert.match(key, /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/, key);
});

test('both languages have the same placeholders in every string', () => {
  for (const key of Object.keys(en)) {
    assert.deepEqual(placeholders(nl[key]), placeholders(en[key]), key);
  }
});

function needs(keys) {
  for (const key of keys) {
    assert.ok(key in en, `en lacks ${key}`);
    assert.ok(key in nl, `nl lacks ${key}`);
  }
}

test('every id of the library has its words', () => {
  const keys = [];
  for (const id of ['start', 'shape', 'width', 'metal', 'each', 'done']) keys.push(`step.${id}`);
  keys.push('step.each.one');

  for (const group of library.tags) {
    keys.push(`tag.group.${group.id}`);
    for (const id of group.tags) keys.push(`tag.${id}`);
  }
  for (const design of library.designs.designs) keys.push(`design.${design.id}.name`, `design.${design.id}.look`);
  for (const profile of library.profiles) {
    for (const part of ['name', 'sentence', 'term', 'sheet.term', 'sheet.line']) keys.push(`shape.${profile.id}.${part}`);
  }
  for (const id of [...PROFILE_PARTS, 'ridge']) {
    for (const part of ['name', 'sentence', 'low', 'high']) keys.push(`slider.${id}.${part}`);
  }
  for (const id of ['width', 'thickness', 'dome', 'ridge', 'side', 'inside', 'r', 'finger']) keys.push(`drawing.${id}`);
  keys.push('sheet.drawing.r', 'sheet.drawing.finger');

  const families = new Set();
  for (const metal of library.metals) {
    families.add(metal.family);
    keys.push(`metal.${metal.id}.sheet`);
    for (const symbol of Object.keys(metal.shares)) keys.push(`counted.${symbol}.name`, `counted.${symbol}.inline`);
  }
  for (const family of families) keys.push(`metal.${family}.name`, `metal.${family}.inline`, `metal.${family}.short`, `metal.${family}.sentence`);
  for (const place of PLACES) {
    keys.push(`property.${place}`);
    for (const { id } of library.details[place]) keys.push(`${place}.${id}.name`, `${place}.${id}.inline`);
  }
  // The panel Details names its places, says what each choice is, and what can be set on it: with
  // the names of the marks and of the options, and why it is left off.
  for (const place of PLACES) {
    keys.push(`details.${place}`, `each.own.${place}`, `each.now.${place}`);
    for (const choice of library.details[place]) {
      const levels = choice.level?.options.map((level) => `${place}.${choice.id}.${level}`);
      for (const one of levels ?? [`${place}.${choice.id}`]) keys.push(`${one}.sentence`);
      for (const one of levels ?? []) keys.push(`${one}.name`, `${one}.inline`);
      for (const key of settingsOf(choice)) {
        const { options = [], marks = [] } = choice[key];
        keys.push(key, ...options.map((option) => `${key}.${option}`), ...marks.map(({ id }) => `mark.${id}`));
      }
    }
  }
  for (const part of ['between', 'line', 'sides', 'all']) keys.push(`where.${part}`, `where.${part}.inline`);
  for (const reason of ['ridge', 'side', 'narrow', 'room', 'thin']) keys.push(`fit.${reason}`, `fit.off.${reason}`);
  keys.push('fit.thin.short');
  for (const size of ['width', 'thickness']) keys.push(`fit.back.${size}`, `fit.make.${size}`);
  for (const { id } of library.facts) keys.push(`${id}.fact`);
  for (const kind of FILE_KINDS) keys.push(`done.files.${kind}`, `done.files.${kind}.text`);
  for (const { id, shaped } of library.details.surface) if (shaped) keys.push(`done.files.${id}`, `sheet.options.${id}`, `sheet.options.files.${id}`);
  for (const system of library.sizes.systems) keys.push(`system.${system.id}.short`, `system.${system.id}.name`);
  for (const id of library.sizes.methods) keys.push(`method.${id}.found`, `method.${id}.sheet`, `way.${id}.title`, `way.${id}.line`);

  for (const code of ['thin', 'width-min', 'width-max', 'thickness-min', 'thickness-max']) {
    keys.push(`rule.${code}.title`, `rule.${code}.text`);
  }
  keys.push('rule.size-min.text', 'rule.size-max.text', 'rule.wide-ring.text');
  needs(keys);
  assert.ok(keys.length > 150);
});

test('every id the words name is an id of the library', () => {
  const shapes = new Set(library.profiles.map((profile) => profile.id));
  const designs = new Set(library.designs.designs.map((design) => design.id));
  const metals = new Set(library.metals.map((metal) => metal.id));
  const families = new Set(library.metals.map((metal) => metal.family));
  for (const key of Object.keys(en)) {
    let match;
    if ((match = /^shape\.([a-z-]+)\.(?:name|sentence|term|sheet\.term|sheet\.line)$/.exec(key))) assert.ok(shapes.has(match[1]), key);
    if ((match = /^design\.([a-z]+)\./.exec(key))) assert.ok(designs.has(match[1]), key);
    if ((match = /^metal\.([a-z0-9-]+)\.sheet$/.exec(key))) assert.ok(metals.has(match[1]), key);
    if ((match = /^metal\.([a-z-]+)\.(?:name|inline|short|sentence)$/.exec(key))) assert.ok(families.has(match[1]), key);
    if ((match = /^(edges|middle|surface)\.([a-z-]+)\.(?:name|inline|sentence|term)$/.exec(key))) assert.ok(findDetail(library, match[1], match[2]), key);
    if ((match = /^(.+)\.fact$/.exec(key))) assert.ok(library.facts.some(({ id }) => id === match[1]), `${key} has no source in facts.json`);
  }
});

test('copied from section 13', () => {
  const same = (key, english, dutch) => {
    assert.equal(en[key], english, `en ${key}`);
    assert.equal(nl[key], dutch, `nl ${key}`);
  };
  same('step.width', 'Width', 'Breedte');
  same('step.each', 'Each ring', 'Per ring');
  same('step.each.one', 'Ring size', 'Ringmaat');
  same('shape.court.name', 'Rounded all round', 'Rondom bol');
  same('shape.knife-edge.name', 'Ridge', 'Dakvorm');
  same('shape.knife-edge.term', 'knife-edge', 'knife-edge');
  same('metal.gold-white.sentence',
    'Bright white from a thin coat of rhodium. The coat wears off with time; a jeweller renews it.',
    'Helderwit door een dun laagje rhodium. Dat laagje slijt op den duur; een juwelier brengt het opnieuw aan.');
  same('metal.gold-white-14k.sheet',
    'White gold, 14 karat (585), palladium alloy, rhodium-plated',
    'Witgoud, 14 karaat (585), palladiumlegering, gerhodineerd');
  same('metal.platinum-950.sheet', 'Platinum (950)', 'Platina (950)');
  same('size.promise',
    'An estimate, within about half a millimetre. Your jeweller measures your finger before making the ring.',
    'Een schatting, op ongeveer een halve millimeter nauwkeurig. Je juwelier meet je vinger voordat de ring wordt gemaakt.');
  same('message.damaged',
    'This link is damaged, so the design could not be opened. Your own design is untouched.',
    'Deze link is beschadigd; het ontwerp kon niet worden geopend. Je eigen ontwerp is ongewijzigd.');
  same('message.copied', 'Link copied. It shows the design as it is now.', 'Link gekopieerd. Hij toont het ontwerp zoals het nu is.');
  same('rule.thin.title', 'Thin', 'Dun');
  same('rule.thin.action', 'Make it {limit} mm', 'Maak er {limit} mm van');
  same('rule.thin.raised', 'With this raised edge, a ring under {limit} mm can bend out of shape with daily wear.',
    'Met deze verhoogde rand kan een ring onder {limit} mm bij dagelijks dragen vervormen.');
  same('rule.thickness-min.title', '{limit} mm is the thinnest that can be made', '{limit} mm is het dunste dat gemaakt kan worden');
  same('rule.size-max.text', 'Sizes run from {from} to {to} mm. The ring stays at {limit} mm.',
    'De maten lopen van {from} tot {to} mm. De ring blijft {limit} mm.');
  same('width.feel.medium-balanced', 'a balanced band that feels solid without being heavy.',
    'een ring in balans, stevig zonder zwaar te zijn.');
  same('format.decimal', '.', ',');
  same('format.euro', '€{amount}', '€ {amount}');
  same('month.12', 'December', 'december');
  same('price.per-gram', '{items} per gram before VAT, {date}.', '{items} per gram zonder btw, {date}.');
  // "Ring B has its own width: 5.0 mm. This slider changes ring A." is two keys: what the ring
  // has, and what the control changes, because the second sentence differs per control.
  same('each.own.width', '{ring} has its own width: {width} mm.', '{ring} heeft een eigen breedte: {width} mm.');
  same('each.changes.slider', 'This slider changes {other}.', 'Deze schuifregelaar verandert {other}.');
  same('each.now.shape', 'Both rings have the same shape now.', 'Beide ringen hebben nu dezelfde vorm.');
  same('each.still.cards', 'These cards still change {other} only.', 'Deze kaarten veranderen nog steeds alleen {other}.');
  same('ring.named.inline', "{name}'s ring", 'de ring van {name}');
  same('frame.value.one', '≈ {price} metal value, without the goldsmith\'s work',
    '≈ {price} metaalwaarde, zonder het werk van de goudsmid');
});

test('copied from sections 13, 31 and 35: the starting designs, and the line for a Look and a Feel that match nothing', () => {
  const designs = {
    classic: ['Classic', 'Softly rounded', 'Klassiek', 'Zacht gebold'],
    slim: ['Slim', 'Narrow and light', 'Slank', 'Smal en licht'],
    soft: ['Soft', 'Low dome', 'Zacht', 'Laag gebold'],
    edge: ['Edge', 'Matte with bright edges', 'Rand', 'Mat met glanzende randen'],
    sand: ['Sand', 'Flat and frosted', 'Zand', 'Vlak met een fijne korrel'],
    heirloom: ['Heirloom', 'Beaded edges', 'Erfstuk', 'Bolletjes langs de randen'],
    hammered: ['Hammered', 'Small bright dents', 'Hamerslag', 'Kleine glanzende deukjes'],
    sparkle: ['Sparkle', 'Tiny cut facets', 'Fonkeling', 'Kleine geslepen vlakjes'],
  };
  for (const [words, at] of [[en, 0], [nl, 2]]) {
    const found = Object.fromEntries(Object.keys(words).filter((key) => key.startsWith('design.')).map((key) => [key, words[key]]));
    assert.deepEqual(found, Object.fromEntries(Object.entries(designs).flatMap(([id, texts]) => [[`design.${id}.name`, texts[at]], [`design.${id}.look`, texts[at + 1]]])));
  }
  assert.deepEqual([en['start.none'], nl['start.none']], ['No design matches both choices. Here are all eight.', 'Geen ontwerp past bij beide keuzes. Hier zijn ze alle acht.']);
  // The shapes are still six (section 13).
  assert.deepEqual([en['shape.none'], nl['shape.none']], ['No shape matches both choices. Here are all six.', 'Geen vorm past bij beide keuzes. Hier zijn ze alle zes.']);
});

test('copied from section 35: the names of the choices for the edges, the middle and the surface', () => {
  const names = {
    edges: { none: ['None', 'Geen'], beads: ['Beads', 'Bolletjes'], bevel: ['Bevel', 'Schuine rand'], step: ['Step', 'Getrapte rand'] },
    middle: { none: ['Nothing', 'Niets'], groove: ['Groove', 'Groef'], grooves: ['Two grooves', 'Twee groeven'], beads: ['Bead line', 'Rij bolletjes'] },
    surface: {
      polished: ['Polished', 'Gepolijst'], matte: ['Matte', 'Mat'], brushed: ['Brushed', 'Geborsteld'], 'ice-matte': ['Ice matte', 'IJsmat'],
      sandblasted: ['Sandblasted', 'Gezandstraald'], hammered: ['Hammered', 'Hamerslag'], sparkle: ['Sparkle', 'Fonkeling'],
    },
  };
  for (const place of PLACES) {
    assert.deepEqual(Object.keys(names[place]), library.details[place].map(({ id }) => id));
    for (const [id, [english, dutch]] of Object.entries(names[place])) {
      assert.deepEqual([en[`${place}.${id}.name`], nl[`${place}.${id}.name`]], [english, dutch], `${place}.${id}`);
      // In a sentence the same words without a capital.
      assert.deepEqual([en[`${place}.${id}.inline`], nl[`${place}.${id}.inline`]], [english.toLowerCase(), dutch.toLowerCase()], `${place}.${id}`);
    }
  }
});

test('copied from section 35: the row Details and the panel behind it', () => {
  const same = (key, english, dutch) => assert.deepEqual([en[key], nl[key]], [english, dutch], key);
  same('details.title', 'Details', 'Details');
  same('details.plain', 'Polished, no extras', "Gepolijst, geen extra's");
  same('details.add', 'Add', 'Toevoegen');
  same('details.change', 'Change', 'Wijzigen');
  same('details.back', 'Back to Metal', 'Terug naar Metaal');
  same('details.edges', 'Edges', 'Randen');
  same('details.middle', 'Middle', 'Midden');
  same('details.surface', 'Surface', 'Oppervlak');
  same('edges.none.sentence', 'The edges as your shape has them.', 'De randen zoals de vorm ze heeft.');
  same('edges.beads.sentence', 'A row of tiny beads along both edges.', 'Een rij kleine bolletjes langs beide randen.');
  same('edges.beads.term', 'milgrain', 'milgrain');
  same('edges.bevel.sentence', 'Both edges are cut at a slant.', 'Beide randen zijn schuin afgesneden.');
  // Of a step the sentence follows the level, and so does the name wherever a line is about the edge of a ring.
  same('edges.step.lowered.sentence', 'Both edges lie a little lower.', 'Beide randen liggen iets lager.');
  same('edges.step.raised.sentence', 'Both edges lie a little higher.', 'Beide randen liggen iets hoger.');
  same('edges.step.lowered.name', 'Lowered edge', 'Verlaagde rand');
  same('edges.step.lowered.inline', 'lowered edge', 'verlaagde rand');
  same('edges.step.raised.name', 'Raised edge', 'Verhoogde rand');
  same('edges.step.raised.inline', 'raised edge', 'verhoogde rand');
  same('middle.none.sentence', 'The middle stays as it is.', 'Het midden blijft zoals het is.');
  same('middle.groove.sentence', 'One fine line round the ring.', 'Eén fijne lijn rondom de ring.');
  same('middle.grooves.sentence', 'A line near each edge.', 'Een lijn langs elke rand.');
  same('middle.beads.sentence', 'One row of tiny beads round the middle.', 'Eén rij kleine bolletjes rond het midden.');
  same('middle.beads.term', 'milgrain', 'milgrain');
  same('surface.polished.sentence', 'Mirror bright.', 'Glanzend als een spiegel.');
  same('surface.matte.sentence', 'Soft and even.', 'Zacht en egaal.');
  same('surface.brushed.sentence', 'Fine lines in one direction.', 'Fijne lijntjes in één richting.');
  same('surface.ice-matte.sentence', 'Coarse and sparkling.', 'Grof en glinsterend.');
  same('surface.sandblasted.sentence', 'A fine, frosted grain.', 'Een fijne korrel, als rijp.');
  same('level', 'Height', 'Hoogte');
  same('level.lowered', 'Lowered', 'Verlaagd');
  same('level.raised', 'Raised', 'Verhoogd');
  same('direction', 'Direction', 'Richting');
  same('direction.along', 'Along', 'In de lengte');
  same('direction.across', 'Across', 'Overdwars');
  same('direction.slanted', 'Slanted', 'Schuin');
  // "Size: small · medium · large", "Width: fine · medium · wide", "Place: one third · middle · two thirds".
  const setting = (key, name, marks) => {
    same(key, ...name);
    for (const [id, english, dutch] of marks) same(`mark.${id}`, english, dutch);
  };
  setting('size', ['Size', 'Maat'], [['small', 'small', 'klein'], ['medium', 'medium', 'middel'], ['large', 'large', 'groot']]);
  setting('width', ['Width', 'Breedte'], [['fine', 'fine', 'fijn'], ['medium', 'medium', 'middel'], ['wide', 'wide', 'breed']]);
  setting('place', ['Place', 'Plek'], [['one-third', 'one third', 'een derde'], ['middle', 'middle', 'midden'], ['two-thirds', 'two thirds', 'twee derde']]);
  same('where', 'Where', 'Waar');
  same('where.between', 'Between the edges', 'Tussen de randen');
  same('where.line', 'One side of the line', 'Eén kant van de lijn');
  same('where.sides', 'Both sides of the line', 'Beide kanten van de lijn');
  same('where.all', 'All of the outside', 'De hele buitenkant');
  same('details.intro', 'Plain is a fine choice. Or add something in one of three places.', 'Glad is een prima keuze. Of voeg op één van drie plekken iets toe.');
  // Section 27: "Ice matte (ijsmat)".
  same('surface.ice-matte.term', 'ijsmat', 'ijsmat');
  // Section 29: on Each ring the row, and the chip on a phone, take the place of Finish.
  same('each.chip.details', 'Details', 'Details');
});

test('what the switch "Where" says, for the middle of a sentence: once, and page 2 of the sheet has no words of its own for it', () => {
  const inline = {
    between: ['between the edges', 'tussen de randen'], line: ['one side of the line', 'één kant van de lijn'],
    sides: ['both sides of the line', 'beide kanten van de lijn'], all: ['all of the outside', 'de hele buitenkant'],
  };
  for (const [part, texts] of Object.entries(inline)) {
    for (const [words, text] of [[en, texts[0]], [nl, texts[1]]]) {
      assert.deepEqual(Object.keys(words).filter((key) => words[key] === text), [`where.${part}.inline`]);
    }
  }
});

test('copied from section 35: the three files on Done', () => {
  const same = (key, english, dutch) => assert.deepEqual([en[key], nl[key]], [english, dutch], key);
  same('done.files.as-designed', 'As designed', 'Zoals ontworpen');
  same('done.files.plain', 'Plain', 'Glad');
  same('done.files.for-wax', 'For wax', 'Voor was');
  same('done.files.as-designed.text', 'The finished ring, with every edge, groove, bead and facet.',
    'De ring zoals hij wordt, met elke rand, elke groef, elk bolletje en elk vlakje.');
  same('done.files.plain.text', 'The same band without details. The weight and the value belong to this one.',
    'Dezelfde ring zonder details. Het gewicht en de waarde horen bij deze.');
  // Where neither ring has a detail with a shape (D152).
  same('done.files.plain.as-designed', 'The ring as designed.', 'De ring zoals ontworpen.');
  // The figure comes from the library.
  same('done.files.for-wax.text', 'For printing in wax and casting: {extra} mm extra on the outside and the sides, for polishing. No shrinkage allowance, no sprues.',
    'Om in was te printen en te gieten: {extra} mm extra aan de buitenkant en de zijkanten, voor het polijsten. Zonder krimptoeslag, zonder gietkanalen.');
  same('done.files.sparkle', 'Sparkle is cut into the finished ring, so it is not in this file.',
    'Fonkeling wordt in de afgewerkte ring geslepen en zit dus niet in dit bestand.');
  // And so it is with the dents (D153).
  same('done.files.hammered', 'The dents are hammered into the finished ring, so they are not in this file.',
    'De deukjes worden in de afgewerkte ring gehamerd en zitten dus niet in dit bestand.');
  // "Matte is a finish", and so are the other three.
  same('done.files.finish', '{finish} is a finish, not a shape: it is on the sheet and not in the file.',
    '{finish} is een afwerking, geen vorm: het staat op het blad en zit niet in het bestand.');
});

test('copied from section 35: the two pages of the sheet', () => {
  const same = (key, english, dutch) => assert.deepEqual([en[key], nl[key]], [english, dutch], key);
  same('done.sheet.text.two', 'Page 1: your bands, plain, with every size. Page 2: what you like, as options to discuss.',
    'Pagina 1: jullie ringen, glad, met alle maten. Pagina 2: wat jullie mooi vinden, als opties om te bespreken.');
  same('sheet.options', 'Options to discuss', 'Opties om te bespreken');
  same('sheet.page', 'page {page} of {pages}', 'pagina {page} van {pages}');
  same('sheet.options.text',
    'Page 1 is complete: two plain bands. The couple also likes the details below. They are a wish. Please say what you can make, how you would do it, and what it adds.',
    'Pagina 1 is compleet: twee gladde ringen. Het stel vindt ook de details hieronder mooi. Ze zijn een wens. Zeg gerust wat je kunt maken, hoe je het zou doen en wat het extra kost.');
  same('sheet.options.plain', 'As on page 1, plain and polished', 'Zoals op pagina 1, glad en gepolijst');
  same('sheet.options.with', 'With the options, as the couple sees them', 'Met de opties, zoals het stel ze ziet');
  same('place', 'Place', 'Plek');
  same('sheet.options.wish', 'What the couple likes', 'Wat het stel mooi vindt');
  same('sheet.options.answer', 'Your answer', 'Jouw antwoord');
  same('sheet.options.yes', 'Yes', 'Ja');
  same('sheet.options.but', 'Yes, but', 'Ja, maar');
  same('sheet.options.adds', 'Adds €', 'Kost extra €');
  same('sheet.options.edges', 'on both edges', 'op beide randen');
  same('sheet.options.dashed', 'dashed: the plain band', 'streeplijn: de gladde ring');
  same('sheet.row.options', 'See page 2: options to discuss', 'Zie pagina 2: opties om te bespreken');
  same('sheet.row.matte', 'Matte on the outside; the sides and the inside polished', 'Mat aan de buitenkant; de zijkanten en de binnenkant gepolijst');
  // "What stays polished" and the foot are put together from parts: test/options.test.js has them whole.
});

test('copied from section 35: test rings', () => {
  const same = (key, english, dutch) => {
    assert.equal(en[key], english, `en ${key}`);
    assert.equal(nl[key], dutch, `nl ${key}`);
  };
  same('way.testring.title', 'Print test rings in plastic', 'Testringen printen in kunststof');
  same('way.testring.line', 'If you have a 3D printer.', 'Als je een 3D-printer hebt.');
  same('size.testring.flat', 'Print the file lying flat, at 100 %.', 'Print het bestand plat liggend, op 100 %.');
  same('size.testring.coin',
    'Drop a 10 cent coin through the ring marked 10 ct. If it falls through, the print is true to size. If it sticks, the holes came out too tight: print again with your slicer\'s correction for holes.',
    'Laat een munt van 10 cent door de ring met "10 ct" vallen. Valt hij erdoor, dan kloppen de maten. Blijft hij steken, dan zijn de gaten te krap: print opnieuw met de gatcorrectie van je slicer.');
  same('size.testring.try', 'Try the rings. Which one fits?', 'Pas de ringen. Welke past?');
  same('size.ring.use', 'Use {size} mm', 'Gebruik {size} mm');
  same('method.testring.found', 'Measured with test rings', 'Gemeten met testringen');
  same('method.testring.sheet', 'Found with printed test rings. Please check the finger.', 'Bepaald met geprinte testringen. Graag de vinger controleren.');
  // The figures of the sets come from the library, and the offer is a question and a button.
  same('size.testring.fine', 'Fine set: {rings} rings, {step} mm apart', 'Fijne set: {rings} ringen, {step} mm verschil');
  same('size.testring.wide', 'Wide set: {rings} rings, {step} mm apart', 'Ruime set: {rings} ringen, {step} mm verschil');
  same('size.testring.finer', 'Want it finer?', 'Liever preciezer?');
  same('size.testring.finer.action', 'Print the fine set round {size} mm.', 'Print de fijne set rond {size} mm.');
  // The mark on the check ring is the one the sentence names, in both languages.
  for (const words of [en, nl]) assert.ok(words['size.testring.coin'].includes(library.sizes.testRings.check.mark));
});

test('copied from section 35: the facts behind the info button', () => {
  const same = (id, english, dutch) => assert.deepEqual([en[`${id}.fact`], nl[`${id}.fact`]], [english, dutch], id);
  same('shape.court', 'Shops often call this shape a comfort fit, because the inside is rounded too.',
    'Winkels noemen deze vorm vaak "comfort fit", omdat ook de binnenkant bol is.');
  same('width', '4 mm was the width ordered most at a German ring maker in 2025.',
    '4 mm was in 2025 de meest bestelde breedte bij een Duitse ringenmaker.');
  same('metal.gold-yellow-14k', 'The stamp inside reads 585: 58.5 % of the metal is pure gold.',
    'Het stempel aan de binnenkant is 585: 58,5 % van het metaal is zuiver goud.');
  same('metal.gold-yellow-18k', 'The stamp inside reads 750: three quarters of the metal is pure gold.',
    'Het stempel aan de binnenkant is 750: driekwart van het metaal is zuiver goud.');
  same('metal.gold-white', 'On the outside, the coat of rhodium lasts three months to a year.',
    'Aan de buitenkant gaat het laagje rhodium drie maanden tot een jaar mee.');
  same('metal.platinum', 'A scratch in platinum pushes the metal aside. Hardly any is lost.',
    'Een kras in platina duwt het metaal opzij. Er gaat bijna niets verloren.');
  same('edges.beads', 'A jeweller can roll these beads in by hand, with a tiny wheel. They wear down slowly over the years.',
    'Een juwelier kan deze bolletjes met de hand inrollen, met een klein wieltje. Ze slijten langzaam, in de loop van jaren.');
  same('edges.bevel', 'A rounded ring can start like this too. A goldsmith files bevel after bevel, smaller and smaller, until they disappear.',
    'Ook een bolle ring kan zo beginnen. Een goudsmid vijlt schuine rand na schuine rand, steeds kleiner, tot je ze niet meer ziet.');
  same('edges.step', 'A German ring maker names three design elements for wedding bands: steps, grooves and beads.',
    'Een Duitse ringenmaker noemt drie vormelementen voor trouwringen: treden, groeven en bolletjes.');
  same('middle.groove', 'One chain of ring shops offers grooves from 0.3 to 3.4 mm wide.',
    'Een keten van ringenwinkels biedt groeven aan van 0,3 tot 3,4 mm breed.');
  same('middle.grooves', 'One chain of ring shops offers grooves from 0.3 to 3.4 mm wide.',
    'Een keten van ringenwinkels biedt groeven aan van 0,3 tot 3,4 mm breed.');
  same('surface.polished', 'Polished was the finish ordered most at a German ring maker in 2025. Daily wear slowly makes it a little more matte.',
    'Gepolijst was in 2025 de meest bestelde afwerking bij een Duitse ringenmaker. Door dagelijks dragen wordt het langzaam iets matter.');
  same('surface.matte', 'Daily wear slowly makes matte shinier. A jeweller can make it matte again.',
    'Door dagelijks dragen gaat mat langzaam glanzen. Een juwelier kan het weer mat maken.');
  same('surface.brushed', 'The lines are brushed onto the finished ring, by hand or by machine.',
    'De lijntjes worden op de afgewerkte ring geborsteld, met de hand of met een machine.');
  same('surface.ice-matte', 'A German ring maker calls ice matte particularly robust.',
    'Een Duitse ringenmaker noemt ijsmat bijzonder robuust.');
  same('surface.sandblasted', 'Fine grit is blown at the ring near the end of the work. It scratches easily, and can be blasted again.',
    'Tegen het eind van het werk wordt fijn gruis op de ring geblazen. Het krast makkelijk en kan opnieuw gestraald worden.');
  same('surface.hammered', 'Each dent is made with a hammer. Together they hide scratches better than a smooth band does.',
    'Elk deukje wordt met een hamer gemaakt. Samen verbergen ze krassen beter dan een gladde ring.');
  same('surface.sparkle', 'Every facet is cut into the finished ring with a diamond tool.',
    'Elk vlakje wordt met een diamant in de afgewerkte ring geslepen.');
});

test('copied from sections 3.2 and 35: why a dome goes no higher', () => {
  // The two reasons of tuningCap.
  assert.deepEqual([en['shape.too-narrow'], nl['shape.too-narrow']], ['This band is too narrow for a higher curve.', 'Deze ring is te smal voor een hogere bolling.']);
  assert.deepEqual([en['shape.too-thin'], nl['shape.too-thin']], ['This band is too thin for a higher curve.', 'Deze ring is te dun voor een hogere bolling.']);
});

test('the codes without words of their own have no keys', () => {
  for (const key of Object.keys(en)) {
    assert.ok(!/^rule\.(?:silver-soft|plating-wears|size-not-measured|tuning-min|tuning-max|name-long)\./.test(key), key);
  }
});
