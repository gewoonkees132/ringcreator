// Making the page: elements and icons. The content security policy forbids markup with
// inline styles, so everything is built and styled from code or in app.css. Text only ever
// goes in as text: a name out of a link can never become markup.

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Makes an element.
 * @param {string} tag with classes after dots: `button.chip`
 * @param {Object<string, *>} [attributes] an attribute that is null, undefined or false is left out;
 *   `on` holds listeners by event
 * @param {...(Node|string|null)} children
 * @returns {HTMLElement}
 */
export function el(tag, attributes = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const node = document.createElement(name);
  if (classes.length) node.className = classes.join(' ');
  if (name === 'button') node.type = 'button';
  const { on = {}, ...rest } = attributes;
  for (const [key, value] of Object.entries(rest)) setAttribute(node, key, value);
  for (const [event, listener] of Object.entries(on)) node.addEventListener(event, listener);
  node.append(...children.filter((child) => child !== null));
  return node;
}

/** Sets an attribute, or takes it away for null, undefined and false. Writes only what changes. */
export function setAttribute(node, key, value) {
  if (value === null || value === undefined || value === false) {
    if (node.hasAttribute(key)) node.removeAttribute(key);
    return;
  }
  const text = value === true ? '' : String(value);
  if (node.getAttribute(key) !== text) node.setAttribute(key, text);
}

/** Sets the text of an element, only when it changes. */
export function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

/** "58.5 %", "4 mm" and "€ 39,88" stay on one line. */
export const whole = (text) => text.replace(/(?<=\d) (?=%|mm)|(?<=€) /g, '\u00a0');

/** Whether the rings stand above the controls: app.css alone says which layout a window gets. */
export const isStacked = () => getComputedStyle(document.documentElement).getPropertyValue('--layout').trim() === 'phone';

/** A listener that runs what a button asks for, and leaves the button alone until it is done. */
export const whileBusy = (button, job) => async () => {
  if (button.getAttribute('aria-busy') === 'true') return;
  button.setAttribute('aria-busy', 'true');
  try {
    await job();
  } finally {
    button.removeAttribute('aria-busy');
  }
};

/** Makes an SVG element. */
export function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) setAttribute(node, key, value);
  node.append(...children);
  return node;
}

// The line icons of the mockups: a stroke of 1.6 px (app.css), no fill but where it says so.
const path = (d, more = {}) => ['path', { d, ...more }];
const circle = (cx, cy, r, more = {}) => ['circle', { cx, cy, r, ...more }];
const FILLED = { fill: 'currentColor' };
const DOT = { fill: 'currentColor', stroke: 'none' };
const BLUE = { stroke: 'var(--blue)', 'stroke-width': 2 };
/** The band in section, with a place for a detail on it in blue. */
const section = (...marks) => ({ box: 72, high: 18, parts: [path('M2 16.5V12Q2 7 9 5.7 36-.5 63 5.7 70 7 70 12v4.5z'), ...marks] });

const ICONS = {
  logo: { box: 26, parts: [circle(10, 13, 6.5), circle(16, 13, 6.5)] },
  undo: { box: 24, parts: [path('M8.5 5.5 4.5 9.5l4 4'), path('M4.5 9.5h9a5.25 5.25 0 0 1 0 10.5h-3')] },
  redo: { box: 24, parts: [path('M15.5 5.5l4 4-4 4'), path('M19.5 9.5h-9a5.25 5.25 0 0 0 0 10.5h3')] },
  share: { box: 24, parts: [path('M12 14.5V4'), path('M8 8l4-4 4 4'), path('M5 12.5v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5')] },
  more: { box: 24, parts: [circle(5.5, 12, 1.3, DOT), circle(12, 12, 1.3, DOT), circle(18.5, 12, 1.3, DOT)] },
  copy: { box: 24, parts: [['rect', { x: 9, y: 9, width: 11, height: 11, rx: 2 }], path('M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3')] },
  download: { box: 24, parts: [path('M12 4.5V15'), path('M7.8 11 12 15.2 16.2 11'), path('M5.5 19.5h13')] },
  arrow: { box: 16, parts: [path('M3 8h10M9 4l4 4-4 4')] },
  back: { box: 16, parts: [path('M10 3.5 5.5 8l4.5 4.5')] },
  close: { box: 24, parts: [path('M6.5 6.5l11 11M17.5 6.5l-11 11')] },
  down: { box: 16, parts: [path('M4 6.2 8 10.2l4-4')] },
  pencil: { box: 24, parts: [path('M5.5 18.5l.8-3.6L15.6 5.6l2.8 2.8-9.3 9.3z'), path('M13.6 7.6l2.8 2.8')] },
  same: { box: 24, parts: [circle(9, 12, 5), circle(15, 12, 5)] },
  different: { box: 24, parts: [circle(6.8, 12, 4.8, FILLED), circle(17.2, 12, 4.8)] },
  check: { box: 18, parts: [path('M5 9.2l2.6 2.6L13 6.5')] },
  minus: { box: 24, parts: [path('M7 12h10')] },
  plus: { box: 24, parts: [path('M7 12h10M12 7v10')] },
  warning: { box: 24, parts: [path('M12 4.5l8.5 15h-17z'), path('M12 10.2v4'), circle(12, 16.7, 0.9, DOT)] },
  blocked: { box: 24, parts: [circle(12, 12, 7.5), path('M6.8 6.8l10.4 10.4')] },
  info: { box: 24, parts: [circle(12, 12, 7.5), path('M12 11.2v4.6'), circle(12, 8.4, 0.9, DOT)] },
  cut: { box: 24, parts: [path('M12 4.5a7.5 7.5 0 1 0 7.5 7.5H12z'), path('M15 4.9A7.5 7.5 0 0 1 19.1 9', { 'stroke-dasharray': '1.5 3' })] },
  real: { box: 24, parts: [['rect', { x: 3.5, y: 8.5, width: 17, height: 7, rx: 1.5 }], path('M7.5 8.5v3M11.5 8.5v3M15.5 8.5v3')] },
  known: { box: 24, parts: [['rect', { x: 3.5, y: 7.5, width: 17, height: 9, rx: 2 }], circle(8.2, 12, 1, DOT), circle(12, 12, 1, DOT), circle(15.8, 12, 1, DOT)] },
  screen: { box: 24, parts: [['rect', { x: 6.5, y: 3, width: 11, height: 18, rx: 2.2 }], circle(12, 12, 3.2)] },
  ruler: { box: 24, parts: [['rect', { x: 3.5, y: 8.5, width: 17, height: 7, rx: 1.5 }], path('M7.5 8.5v3M11.5 8.5v3M15.5 8.5v3')] },
  print: { box: 24, parts: [path('M7.5 9V4h9v5'), path('M7.5 17h-3V9h15v8h-3'), path('M7.5 14h9v6h-9z')] },
  testring: { box: 24, parts: [circle(12, 9.2, 6.4), circle(12, 9.2, 4.1), path('M8.2 14.4H7v6h10v-6h-1.2')] },
  average: { box: 24, parts: [circle(12, 12, 7.8), path('M9.7 10a2.3 2.3 0 1 1 3.4 2c-.7.4-1.1.9-1.1 1.7'), circle(12, 16, 0.9, DOT)] },
  tune: { box: 24, parts: [path('M4 8h8.8M17.2 8H20M4 16h2.8M11.2 16H20'), circle(15, 8, 2.2), circle(9, 16, 2.2)] },
  forward: { box: 16, parts: [path('M6 3.5 10.5 8 6 12.5')] },
  start: { box: 24, parts: [circle(9, 13, 5), circle(16.5, 10.5, 4)] },
  shape: { box: 24, parts: [path('M4 16.5h16'), path('M4 16.5c0-6 3.4-9.5 8-9.5s8 3.5 8 9.5')] },
  width: { box: 24, parts: [path('M4.5 6.5v11M19.5 6.5v11M8 12h8M10 9.5 7.5 12l2.5 2.5M14 9.5l2.5 2.5-2.5 2.5')] },
  metal: { box: 24, parts: [circle(12, 12, 7.5), path('M8.6 10.4c.8-1.5 2.1-2.4 3.7-2.6')] },
  each: { box: 24, parts: [circle(8, 12, 4.5, FILLED), circle(17, 12, 4)] },
  done: { box: 24, parts: [path('M6.5 4h8l3.5 3.5V20h-11.5z'), path('M9.5 13.5l2 2 3.5-4')] },
  edges: section(circle(5, 7.5, 2.4, { ...BLUE, fill: BLUE.stroke }), circle(67, 7.5, 2.4, { ...BLUE, fill: BLUE.stroke })),
  middle: section(path('M30 2.7V7h12V2.7', BLUE)),
  surface: section(path('M11 5.3Q36-.3 61 5.3', { ...BLUE, 'stroke-width': 3.2 })),
};

/** Makes an icon. It is decoration: the words beside it, or the button's name, say what it means. */
export function icon(name) {
  const { box, high = box, parts } = ICONS[name];
  return svg('svg', { class: 'icon', viewBox: `0 0 ${box} ${high}`, 'aria-hidden': 'true', focusable: 'false' },
    ...parts.map(([tag, attributes]) => svg(tag, attributes)));
}
