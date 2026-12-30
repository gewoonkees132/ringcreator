// What can be set on a choice under Details, as its slider shows it (design document, sections 27
// and 28), without the page: a test reaches it.

import { formatDiameter, say, settingText } from '../../core/describe.js';
import { builtOf, innerPart } from '../../core/details.js';
import { findDetail, isRaised, settingsOf } from '../../core/library.js';

const APART = 54; // on the ruler, the pixels between the two names nearest to each other: room for a thumb
const EVERY = 0.05; // and a line for every so much of the value

/**
 * What a slider asks for with its thumb at `value`: that step. Where the band has room for a depth between two steps the slider ends there, and
 * asks for the next one, so that all there is room for is built (section 27).
 */
export const askedAt = (value, { step }) => Math.ceil(value / step - 1e-6) * step;

/** Whether a band has no room for the raised step that was asked for, and does have it for a lowered one. */
const isTooHigh = (built, edges, library) => isRaised(edges) && built.edges.type !== edges.type
  && builtOf({ ...built, edges: { ...edges, level: 'lowered' } }, library).edges.type === edges.type;

/**
 * The settings that show for the choice of a place, as it is built: "Where" only where its two positions give another ring (D156).
 * A raised step that is left off keeps its switch where a lowered one fits, so that a couple can take that instead.
 * @param {object} [wish] the ring with what was asked for
 */
export const settingsShown = (built, place, library, wish = built) => (place === 'edges' && isTooHigh(built, wish.edges, library) ? ['level']
  : settingsOf(findDetail(library, place, built[place].type)).filter((key) => key !== 'where' || innerPart(built) !== null));

/**
 * A size or a place as the slider and the ruler take it: the thumb stands at what is built, and
 * `hint` says why the track is grey.
 * @param {object} ring what a ring shows, with what was asked for (core/design.js)
 * @returns {import('../controls/slider.js').ScaleState & {pixels: number, every: number, end: string | null}}
 *   `end` is the hint, while the thumb stands at an end that the band sets
 */
export function settingScale(ring, place, key, library, words) {
  const { min, max, step, marks } = findDetail(library, place, ring[place].type)[key];
  const builtWith = (value) => builtOf({ ...ring, [place]: { ...ring[place], [key]: value } }, library);
  const built = builtWith(ring[place][key]);
  // Asked for the most and the least, the band shows how far it goes. In ten-thousandths, as ui/controls/marks.js counts.
  const [value, low, cap] = [built, builtWith(min), builtWith(max)].map((one) => Math.round(one[place][key] * 1e4) / 1e4);
  const names = marks.map((mark) => ({ at: mark.value, text: say(words, `mark.${mark.id}`) }));
  const name = names.find(({ at }) => at === value)?.text;
  const isPlace = key === 'place';
  // The slider is called Depth already, so its value is said as that of the others.
  const written = isPlace ? settingText(built, place, key, library, words) : say(words, 'format.mm', { value: formatDiameter(value, words) });
  // Where a groove goes no deeper than it is wide, it is not the band that ends the slider.
  const isOwn = key === 'depth' && place === 'middle' && cap === built.middle.width;
  const hint = cap === max ? null : say(words, `fit.${isPlace ? 'further' : isOwn ? 'deeper' : 'most'}`, { value: formatDiameter(cap, words) });
  const end = (value === low && low > min) || (value === cap && cap < max) ? hint : null;
  return {
    name: say(words, key),
    value,
    text: isPlace && name ? name : formatDiameter(isPlace ? built.width / 2 + built[place].at[0] : value, words),
    unit: isPlace && name ? '' : 'mm',
    spoken: [name && !isPlace ? `${written}, ${name}` : written, end].filter(Boolean).join('. '),
    min, max, step, mark: step, low, cap, names, hint, end,
    disabled: low === cap,
    pixels: APART / Math.min(...marks.slice(1).map((mark, k) => mark.value - marks[k].value)),
    every: EVERY,
  };
}
