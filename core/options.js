// What page 2 of the sheet says, "Options to discuss" (design document, sections 27, 30 and 35): whether
// it is there, the rows of its table, which cross-sections it has, and its foot. Everything goes by the
// rings as they are built (section 28). The page itself is ui/optionsheet.js.

import { choiceKey, formatDiameter, say } from './describe.js';
import { builtRing } from './details.js';
import { fileKinds } from './files.js';
import { PLACES, PLAIN, findDetail, isRaised } from './library.js';

const builtRings = (design, library) => design.rings.map((_, index) => builtRing(design, index, library));
const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Whether there is a page 2: matte and polished are all that page 1 says by itself. */
export const hasOptions = (design, library) => builtRings(design, library).some(({ edges, middle, surface }) => (
  edges.type !== PLAIN.edges || middle.type !== PLAIN.middle || ![PLAIN.surface, 'matte'].includes(surface.type)));

// ── The table ───────────────────────────────────────────────────────────────

/** Where the surface of a ring lies, and what stays polished beside it. Both follow from the strips it covers. */
function layOf({ edges, middle, strips }, words) {
  const the = (choice) => say(words, 'fit.the', { choice: say(words, choice) });
  const covered = strips.filter(({ bright }) => !bright);
  const at = middle.at ?? [];
  const [hasEdges, hasLine] = [edges.type !== PLAIN.edges && strips[0].bright, at.length > 0];
  const isBright = !covered.some(({ from, to }) => from < at[0] && at[0] < to);
  // Whether something is covered on the outer side of the line, or of the two.
  const [left, right] = [covered.some(({ from }) => from < at[0]), covered.some(({ to }) => to > at.at(-1))];

  let where = 'where.all.inline';
  if (hasLine && !left && !right) where = 'sheet.options.between';
  else if (hasLine && left !== right) where = 'where.line.inline';
  else if (hasEdges) where = 'where.between.inline';
  else if (at.length === 1 && isBright) where = 'where.sides.inline';

  const stay = [];
  if (hasEdges) stay.push(the('property.edges'));
  if (hasLine && isBright) stay.push(the(`middle.${middle.type}.inline`));
  if (hasLine && !(left && right)) stay.push(say(words, `sheet.options.${left || right ? 'narrow' : 'outer'}`));
  const parts = stay.map((part) => part + say(words, 'format.list.middle')).join('');
  return { where: say(words, where), stay: say(words, 'sheet.options.stay', { parts }) };
}

/** What the table says of the detail in one place of a ring. */
function detailOf(ring, place, library, words) {
  const { type, size, width, depth, at, direction } = ring[place];
  const { inset, apart, height } = findDetail(library, place, type);
  const t = (key, values) => say(words, `sheet.options.${key}`, values);
  const mm = (value) => formatDiameter(value, words);
  const about = [];
  const lines = [];
  if (place === 'surface') {
    const { where, stay } = layOf(ring, words);
    if (direction) about.push(say(words, `direction.${direction}`).toLowerCase());
    about.push(where);
    if (type === 'hammered') lines.push(t(type, { size: mm(size), depth: mm(findDetail(library, place, type).depth) }));
    if (type === 'sparkle') lines.push(t(type, { apart: mm(apart), height: mm(height) }));
    lines.push(stay);
  } else {
    // An edge begins at the side of the band, where the first strip does.
    const x = at?.[0] ?? -ring.width / 2;
    const { bright } = ring.strips.find(({ to }) => x < to);
    about.push(
      at?.[0] === 0 || !at ? t(place) : t(type, { value: mm(ring.width / 2 + x) }),
      say(words, `surface.${bright ? PLAIN.surface : ring.surface.type}.inline`),
    );
    const sizes = [t(type === 'beads' ? 'beads' : isRaised(ring[place]) ? 'raised' : 'size', { size: size && mm(size), width: width && mm(width), depth: mm(depth) })];
    if (inset) sizes.push(t('inset', { value: mm(inset) }));
    lines.push(sizes.join(say(words, 'format.list.middle')));
  }
  const name = say(words, `${choiceKey(place, ring[place])}.name`);
  const term = words[`${place}.${type}.term`] ?? '';
  // In Dutch "IJsmat" is the term itself.
  return { name, term: term === name.toLowerCase() ? '' : term, about: about.join(say(words, 'format.list.middle')), lines };
}

/**
 * The rows of the table: one for each place that has a detail, and one for each ring where the two would not read the same.
 * @returns {{place: 'edges'|'middle'|'surface', label: string, who: string, name: string, term: string, about: string, lines: string[]}[]}
 *   `label` names the place and `who` the rings, empty for a design of one ring; `name` is the plain name, `term` that of the
 *   trade or empty, `about` says where it is and how it is finished, and `lines` its sizes and what stays polished
 */
export function optionRows(design, library, words) {
  const rings = builtRings(design, library);
  return PLACES.flatMap((place) => {
    const label = say(words, `details.${place}`);
    const rows = rings.flatMap((ring, index) => (ring[place].type === PLAIN[place] ? []
      : [{ who: say(words, `ring.${'ab'[index]}`), detail: detailOf(ring, place, library, words) }]));
    const isShared = rows.length > 1 && isSame(rows[0].detail, rows[1].detail);
    if (isShared) rows.splice(0, 2, { who: say(words, 'sheet.options.both'), detail: rows[0].detail });
    return rows.map(({ who, detail }) => ({ place, label, who: rings.length > 1 ? who : '', ...detail }));
  });
}

// ── The cross-sections ──────────────────────────────────────────────────────

/** All that a cross-section shows of a ring. */
const SECTION = ['profile', 'width', 'thickness', 'edges', 'middle'];

/**
 * The cross-sections: of each ring with an edge or a middle detail, and one for the two where they are the same.
 * @returns {{ring: 0|1, both: boolean}[]}
 */
export function optionSections(design, library) {
  const rings = builtRings(design, library);
  const drawn = rings.flatMap(({ edges, middle }, ring) => (edges.type === PLAIN.edges && middle.type === PLAIN.middle ? [] : [ring]));
  const both = drawn.length > 1 && SECTION.every((key) => isSame(rings[0][key], rings[1][key]));
  return (both ? [0] : drawn).map((ring) => ({ ring, both }));
}

// ── The foot ────────────────────────────────────────────────────────────────

/** What the files hold, what is not in the one for wax, and which band the weight and the value belong to. */
export function optionFoot(design, library, words) {
  const one = design.rings.length === 1 ? '.one' : '';
  const t = (key, values) => say(words, `sheet.options.${key}`, values);
  const hasShape = fileKinds(design, library).includes('as-designed');
  const surfaces = new Set(builtRings(design, library).map(({ surface }) => surface.type));
  return [
    t(`files${hasShape ? '' : '.two'}${one}`, { rest: t('files.rest', { extra: formatDiameter(library.rules.wax.extra, words) }) }),
    ...[...surfaces].filter((type) => findDetail(library, 'surface', type).shaped).map((type) => t(`files.${type}`)),
    t(`weight${one}`),
  ].join(' ');
}
