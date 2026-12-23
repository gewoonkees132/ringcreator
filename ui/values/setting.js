// What can be set on a choice under Details, as its slider shows it (design document, sections
// 27 and 28): the thumb stands at what is built, the track is grey where the band has no room,
// and one line says why. No page here, so that a test reaches it.

import { formatDiameter, say, settingText } from '../../core/describe.js';
import { builtOf, innerPart } from '../../core/details.js';
import { findDetail, settingsOf } from '../../core/library.js';

// On the ruler: the pixels between the two names nearest to each other, so that a thumb hits one
// of them and the words do not touch; and a line for every so much of the value.
const APART = 54;
const EVERY = 0.05;

/**
 * The settings that show for the choice of a place: its own, with "Where" only where something
 * beside the lines could stay bright (D116).
 * @param {object} built the ring as it is built (core/details.js)
 */
export const settingsShown = (built, place, library) => settingsOf(findDetail(library, place, built[place].type))
  .filter((key) => key !== 'where' || innerPart(built) !== null);

/**
 * A size, a width or a place as the slider and the ruler take it.
 * @param {object} ring what a ring shows, as `ringDesign` gives it: with what was asked for
 * @returns {import('../controls/slider.js').ScaleState & {pixels: number, every: number, end: string | null}}
 *   `end` is the reason, while the thumb stands at an end that the band sets
 */
export function settingScale(ring, place, key, library, words) {
  const { min, max, step, marks } = findDetail(library, place, ring[place].type)[key];
  const builtWith = (value) => builtOf({ ...ring, [place]: { ...ring[place], [key]: value } }, library);
  const built = builtWith(ring[place][key]);
  const value = built[place][key];
  // Asked for the most and the least, the band shows how far it goes.
  const [low, cap] = [min, max].map((end) => builtWith(end)[place][key]);
  const names = marks.map((mark) => ({ at: mark.value, text: say(words, `mark.${mark.id}`) }));
  const name = names.find(({ at }) => at === value)?.text;
  const isPlace = key === 'place';
  const written = settingText(built, place, key, library, words);
  const hint = low === min && cap === max ? null : say(words, `fit.${isPlace ? 'further' : 'most'}`, { value: formatDiameter(cap, words) });
  const isAtEnd = (value === low && low > min) || (value === cap && cap < max);
  return {
    name: say(words, key),
    value,
    text: isPlace && name ? name : formatDiameter(isPlace ? built.width / 2 + built[place].at[0] : value, words),
    unit: isPlace && name ? '' : 'mm',
    spoken: [name && !isPlace ? `${written}, ${name}` : written, isAtEnd && hint].filter(Boolean).join('. '),
    min, max, step, mark: step, low, cap, names, hint,
    end: isAtEnd ? hint : null,
    disabled: low === cap,
    pixels: APART / Math.min(...marks.slice(1).map((mark, k) => mark.value - marks[k].value)),
    every: EVERY,
  };
}
