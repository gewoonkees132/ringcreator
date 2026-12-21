// Where the visitor was (design document, sections 14, "Not in the document", and 3.1, "A
// pair or one ring"): the step, the chips, the size system, the language, the karat shown
// for the golds, the size and name that ring B last had, and the set-up of the screen. A
// second object that stays in the browser and is not part of the design.

import { firstDesign, normaliseDesign } from '../core/design.js';
import { findMetal } from '../core/library.js';

export const STEPS = ['start', 'shape', 'width', 'metal', 'each', 'done'];
export const LANGUAGES = ['en', 'nl'];

/** null is "not chosen yet": the interface decides from the browser's language. */
export function firstInterface() {
  return { step: 'start', tags: [], system: null, language: null, karat: 14, ringB: null, screen: null };
}

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Ring B's note: valid, or null. Ring B goes into a copy of the first design and through the cleaner. */
function cleanRingB(input, library) {
  if (!isObject(input)) return null;
  const ring = { size: input.size };
  if (input.name !== undefined) ring.name = input.name;
  const first = firstDesign(library);
  const result = normaliseDesign({ ...first, rings: [first.rings[0], ring] }, library);
  if (result.status !== 'ok' || result.notes.some((note) => note.kind === 'correction')) return null;
  return noteOf(result.design.rings[1]);
}

const noteOf = (ring) => ({
  size: { diameter: ring.size.diameter, method: ring.size.method },
  ...(ring.name ? { name: ring.name } : {}),
});

const KEY_LENGTH = 80; // no screen describes itself in more characters

/** The screen set-up: how many pixels a millimetre takes, and on which screen; or null. */
function cleanScreen(input, library) {
  if (!isObject(input)) return null;
  const { pixelsPerMm, device } = input;
  const { least, most } = library.sizes.screen;
  if (typeof pixelsPerMm !== 'number' || !(pixelsPerMm >= least && pixelsPerMm <= most)) return null;
  if (typeof device !== 'string' || device.length > KEY_LENGTH) return null;
  return { pixelsPerMm, device };
}

/**
 * The state for the screen it is shown on now: a set-up made on another screen, or at another
 * zoom, resolution or orientation, is dropped (section 5).
 * @param {string} device the key of ui/size/device.js
 * @returns the same object when there is nothing to drop
 */
export function screenFor(ui, device) {
  return ui.screen === null || ui.screen.device === device ? ui : { ...ui, screen: null };
}

/**
 * Whatever was found in the browser, as a valid interface object of exactly this form. A
 * field that is not valid gets its first value; keys that are not known are dropped.
 */
export function cleanInterface(input, library) {
  const first = firstInterface();
  const given = isObject(input) ? input : {};
  const tagIds = library.tags.flatMap((group) => group.tags);
  const karats = library.metals.map((metal) => metal.karat).filter((karat) => typeof karat === 'number');
  const asked = Array.isArray(given.tags) ? given.tags : [];
  return {
    step: STEPS.includes(given.step) ? given.step : first.step,
    tags: tagIds.filter((id) => asked.includes(id)),
    system: library.sizes.systems.some((system) => system.id === given.system) ? given.system : first.system,
    language: LANGUAGES.includes(given.language) ? given.language : first.language,
    karat: karats.includes(given.karat) ? given.karat : first.karat,
    ringB: cleanRingB(given.ringB, library),
    screen: cleanScreen(given.screen, library),
  };
}

const sameNote = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The browser notes ring B's size and name at every change while there is a ring B.
 * Without a ring B the note stays; after an opened link the old note goes first, because a
 * link brings its own sizes and names.
 * @returns the same object when nothing changed
 */
export function noteRingB(ui, design, { opened = false } = {}) {
  const kept = opened && ui.ringB !== null ? { ...ui, ringB: null } : ui;
  if (design.rings.length < 2) return kept;
  const note = noteOf(design.rings[1]);
  return sameNote(kept.ringB, note) ? kept : { ...kept, ringB: note };
}

/**
 * The karat the switch of the Metal step shows (section 3.4): that of ring A's metal while
 * it is a gold; with platinum or silver the one it showed last.
 * @returns the same object when nothing changed
 */
export function noteKarat(ui, design, library) {
  const { karat } = findMetal(library, design.base.metal);
  return karat === null || karat === ui.karat ? ui : { ...ui, karat };
}

/** The arguments of `setRingCount` to a pair: ring B's size and name from the note, where there are any. */
export function ringBack(ui) {
  if (!ui.ringB) return { count: 2 };
  const args = { count: 2, size: { ...ui.ringB.size } };
  if (ui.ringB.name !== undefined) args.name = ui.ringB.name;
  return args;
}
