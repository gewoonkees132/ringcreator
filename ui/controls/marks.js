// The arithmetic behind the slider and the ruler (design document, section 3.3). A scale is
// { min, max, step, mark, cap? }: `step` is what a value can be typed to, `mark` where a
// drag and an arrow key stop, `cap` a lower end for as long as something limits the value.
// Everything is counted in whole marks, so no binary fraction shows.

const TINY = 1e-6;
const clean = (value) => Math.round(value * 1e4) / 1e4;
const topOf = ({ max, cap }) => (cap === undefined ? max : Math.min(max, cap));
const within = (value, scale) => Math.max(scale.min, Math.min(topOf(scale), value));

/** The mark nearest to a value; a half goes up. */
export function snap(value, scale) {
  return clean(within(Math.floor(value / scale.mark + 0.5 + TINY) * scale.mark, scale));
}

/** The value `count` marks further (or back, for a negative count), starting with the next mark. */
export function nextMark(value, count, scale) {
  const at = value / scale.mark;
  const from = count > 0 ? Math.floor(at + TINY) : Math.ceil(at - TINY);
  return clean(within((from + count) * scale.mark, scale));
}

/** Where a value stands on the scale, from 0 at its lowest end to 1 at its highest. */
export function onScale(value, { min, max }) {
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/** A number as someone types it, with a comma or a point; null for anything else. */
export function readNumber(text) {
  const match = /^\s*(\d+)(?:[.,](\d*))?\s*$/.exec(text);
  return match ? Number(`${match[1]}.${match[2] || '0'}`) : null;
}
