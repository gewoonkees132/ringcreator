// The arithmetic behind the slider and the ruler (design document, sections 3.3 and 27). A scale
// is { min, max, step, mark, low?, cap?, names? }: `step` is what a value can be typed to, `mark`
// where a drag and an arrow key stop, `low` and `cap` nearer ends for as long as something limits
// the value, `names` the marks with a name, { at, text }, where a drag catches.
// Everything is counted in whole marks, so no binary fraction shows.

const TINY = 1e-6;
const CATCH = 0.04; // how far a named mark reaches, as a share of the length of the slider (D114)
const FAR = 5; // the marks Page Up and Page Down go where none has a name
const KEYS = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: FAR, PageDown: -FAR, Home: -Infinity, End: Infinity };

const clean = (value) => Math.round(value * 1e4) / 1e4;

/** Where a scale ends for now, below and above. */
export const endsOf = ({ min, max, low = min, cap = max }) => [Math.max(min, low), Math.min(max, cap)];

function within(value, scale) {
  const [low, high] = endsOf(scale);
  return clean(Math.max(low, Math.min(high, value)));
}

/** The named mark nearest to a value, of those within reach; undefined when there is none. */
export function nameNear(value, reach, { names = [], ...scale }) {
  const off = (at) => Math.abs(at - value);
  return names.map(({ at }) => at).filter((at) => off(at) <= reach + TINY && within(at, scale) === at).sort((a, b) => off(a) - off(b))[0];
}

/** Where a drag lands: on a named mark close by, or on the nearest mark; a half goes up. */
export function snap(value, scale, reach = CATCH) {
  return nameNear(value, reach * (scale.max - scale.min), scale) ?? within(Math.floor(value / scale.mark + 0.5 + TINY) * scale.mark, scale);
}

/** The value `count` marks further (or back, for a negative count), starting with the next mark. */
export function nextMark(value, count, scale) {
  const at = value / scale.mark;
  const from = count > 0 ? Math.floor(at + TINY) : Math.ceil(at - TINY);
  return within((from + count) * scale.mark, scale);
}

/** The value a key leads to, or null for a key that does nothing here. */
export function valueForKey(key, value, scale) {
  const move = KEYS[key];
  if (move === undefined) return null;
  if (Math.abs(move) < FAR || (!scale.names && Math.abs(move) === FAR)) return nextMark(value, move, scale);
  // To the next name, and past the last one to the end.
  const next = Math.abs(move) === FAR ? scale.names.map(({ at }) => at).filter((at) => (at - value) * move > TINY) : [];
  return within(move > 0 ? Math.min(scale.max, ...next) : Math.max(scale.min, ...next), scale);
}

/** The parts of a scale that are out of reach for now, which are drawn grey. */
export function beyond(scale) {
  const [low, high] = endsOf(scale);
  return [[scale.min, low], [high, scale.max]].filter(([from, to]) => to > from).map(([from, to]) => ({ kind: 'beyond', from, to }));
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
