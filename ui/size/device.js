// The screen the page is on (design document, section 5, "The screen set-up"): what makes it
// another screen, and how wide the outline of the bank card can be on it. No browser here:
// the numbers are handed in.

/**
 * A text that stays the same for as long as a millimetre takes as many pixels: it changes
 * with the zoom (the pixel ratio), the resolution and the orientation. Upside down is the
 * same screen.
 * @param {{width: number, height: number, ratio: number, orientation?: string}} screen
 */
export function deviceKey({ width, height, ratio, orientation }) {
  return `${width}x${height} ${Math.round(ratio * 1000) / 1000} ${String(orientation ?? '').split('-')[0]}`;
}

/**
 * The widths the outline of the card can take, in whole pixels.
 * @param {{upright: boolean, room: number, card: object, screen: object}} options `room` is
 *   the width there is; `card` and `screen` come from sizes.json
 * @returns {{side: number, min: number, max: number}} `side` is the side of the card that lies
 *   across the screen, in millimetres
 */
export function cardWidths({ upright, room, card, screen }) {
  const side = upright ? card.height : card.width;
  const min = Math.ceil(screen.least * side);
  return { side, min, max: Math.max(min, Math.floor(Math.min(screen.most * side, room))) };
}
