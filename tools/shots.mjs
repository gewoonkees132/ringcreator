// The pictures tools/screenshots.mjs takes, and the sizes it takes them at.

/** The two screens: a laptop, and the owner's Pixel 6. */
export const LAYOUTS = {
  laptop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
  phone: { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true },
};

/** The windows at the edges of the layouts: a phone held sideways, 320 px, and just wide enough for side by side. */
const SMALL = {
  sideways: { width: 740, height: 360, deviceScaleFactor: 2, mobile: true },
  narrow: { width: 320, height: 640, deviceScaleFactor: 2, mobile: true },
  tight: { width: 900, height: 640, deviceScaleFactor: 1, mobile: false },
};

/** The sheet for the jeweller as it is printed: an A4 page is 794 × 1122 CSS pixels, and page 2 stands under page 1. */
const PAPER = (pages) => ({ media: 'print', layouts: { paper: { width: 794, height: 1122 * pages, deviceScaleFactor: 1.5, mobile: false } } });

// Runs in the page: commits named operations, one after the other, as the interface does.
const change = (...operations) => `
  for (const [name, args] of ${JSON.stringify(operations)}) app.store.commit(name, args);
`;

const MATTE = { type: 'matte', where: 'between' };

const WIDE_B = change(['overrideRing', { ring: 1, property: 'width', value: 5 }]);

// So many times Next.
const GO = (steps) => `for (let step = 0; step < ${steps}; step += 1) app.model.next();`;
// A size in the hand: the band cut open with that size marked, on a phone with its ruler. The
// picture is drawn at rest, as it is for the moment after the hand lets go.
const HOLD = (part) => `
  app.model.hold(true, '${part}');
  app.stage.setMoving(false);
`;
const USE = (part) => `
  [...document.querySelectorAll('.step-panel.width .pick')][${part === 'width' ? 0 : 1}]?.click();
  ${HOLD(part)}
`;

// Details: opens a place, and chooses a card and a direction in it, by presses.
const CARDS = {
  edges: ['none', 'beads', 'bevel', 'step'],
  middle: ['none', 'groove', 'grooves', 'beads'],
  surface: ['polished', 'matte', 'brushed', 'ice-matte', 'sandblasted', 'hammered', 'sparkle'],
};
const CHOOSE = (place, card, direction) => `
  const seen = (selector) => [...document.querySelectorAll(selector)].filter((one) => one.offsetParent);
  seen('.places .pick')[${Object.keys(CARDS).indexOf(place)}].click();
  ${card === null ? '' : `seen('.choices .card')[${CARDS[place].indexOf(card)}].click();`}
  ${direction === null ? '' : `seen('.settings .segment')[${['along', 'across', 'slanted'].indexOf(direction)}].click();`}
`;
// On Metal: opens the panel Details by a press on its row, and chooses in one of its places.
const PLACE = (place, card = null, direction = null) => `
  ${GO(3)}
  document.querySelector('.details-row').click();
  document.activeElement.blur();
  ${CHOOSE(place, card, direction)}
`;
const PANEL = (card, direction) => PLACE('surface', card, direction);

// On Each ring: chooses a ring and opens one of its properties, by a press as a visitor does.
const PROP = (ring, property) => `
  app.model.setFront(${ring});
  const at = ['size', 'width', 'thickness', 'shape', 'metal', 'details'].indexOf('${property}');
  const chips = document.querySelectorAll('.each > .panel-body > .picks .pick');
  if (chips.length && chips[0].offsetParent) chips[at].click(); else document.querySelectorAll('.each .prop-head')[at - 1]?.click();
`;
// Opens the note behind the info button on show, by a press; where the panel scrolls it goes there first, as a visitor would.
const INFO = `
  const info = [...document.querySelectorAll('.info-button')].find((button) => button.offsetParent);
  info.scrollIntoView({ block: 'center' });
  await new Promise((done) => { setTimeout(done, 100); });
  info.click();
  info.blur();
`;
// On Each ring: opens the row Details for a ring, and chooses in it.
const ROW = (ring, card = null, direction = null, place = 'surface') => `${GO(4)} ${PROP(ring, 'details')} ${CHOOSE(place, card, direction)}`;
// Find my size: opens the list for a ring, and with a way the page of it, by presses.
const FIND = (ring, way) => `
  app.model.setFront(${ring});
  document.querySelector('.size-block .find').click();
  ${way ? `document.querySelectorAll('.way-item')[${['known', 'screen', 'ruler', 'print', 'testring'].indexOf(way)}].click();` : ''}
`;
const TYPE = (selector, ...values) => values.map((value, at) => `
  { const field = document.querySelectorAll('${selector}')[${at}]; field.value = '${value}'; field.dispatchEvent(new Event('input', { bubbles: true })); }
`).join('');
// The screen set up at so many pixels to the millimetre: the review phone has 6.18, a laptop about 4.5.
const SCREEN = (pixels) => `app.model.setScreen(${pixels});`;
// The pair of the design document's example with names; and a ring B that differs in all but its sizes.
const NAMES = change(['overrideRing', { ring: 1, property: 'width', value: 5 }], ['setName', { ring: 0, name: 'Sam' }], ['setName', { ring: 1, name: 'Robin' }]);
const FLAT_B = change(
  ['overrideRing', { ring: 1, property: 'profile', value: { type: 'flat', dome: 0, inside: 0, edge: 0.2 } }],
  ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }], ['overrideRing', { ring: 1, property: 'surface', value: MATTE }],
);

// Both sizes measured, so that Done has no note; and Done scrolled to its end.
const MEASURED = change(['setSize', { ring: 0, diameter: 17.5, method: 'screen' }], ['setSize', { ring: 1, diameter: 20, method: 'known' }]);
const DOWN = "for (const part of document.querySelectorAll('.step-panel.done, .step-panel.done .panel-body, .panel')) part.scrollTop = 9999;";

// Done, with the pictures and the code in the sheet.
const SHEET = `${GO(5)}
  const pages = [...document.querySelectorAll('.jeweller:not([hidden])')];
  while (!pages.every((page) => page.querySelector('canvas')) || !document.querySelector('.sheet-code svg')) await new Promise((done) => { setTimeout(done, 20); });
`;

// Done with its block of 3D files in sight, and one of the three kinds chosen by a press.
const FILES = (kind) => `${GO(5)}
  document.querySelectorAll('.for-files .segment')[${['as-designed', 'plain', 'for-wax'].indexOf(kind)}].click();
  document.querySelector('.for-files').scrollIntoView({ block: 'end' });
`;

// The price details, by a press on the figure; and prices of a week ago, with today's not to be had.
const DETAILS = "document.querySelector('.price').click();";
const STALE = `{
  const old = { ...app.model.prices.current(), date: '2026-12-14T06:10:00Z' };
  Object.assign(app.model.prices, { current: () => old, old: () => true, failed: () => true });
  app.model.refresh();
}`;
// A link of the design that `theirs` makes comes in over the visitor's own design, `mine`.
const LINK_OVER = (theirs, mine) => `${theirs} const link = await app.share.link(); ${mine}
  location.hash = new URL(link).hash;
  while (!document.querySelector('.link-dialog[open]')) await new Promise((done) => { setTimeout(done, 20); });
`;

const METALS = ['gold-yellow-14k', 'gold-yellow-18k', 'gold-white-14k', 'gold-white-18k', 'gold-rose-14k', 'gold-rose-18k', 'platinum-950', 'silver-925'];
const SURFACES = [{ type: 'polished' }, MATTE];
// The other surfaces.
const HAMMERED = { type: 'hammered', size: 1.25, where: 'between' };
const SPARKLE = { type: 'sparkle', where: 'between' };
const OTHERS = [
  ...['along', 'across', 'slanted'].map((direction) => ({ type: 'brushed', direction, where: 'between' })),
  { type: 'ice-matte', where: 'between' }, { type: 'sandblasted', where: 'between' }, HAMMERED, SPARKLE,
];
const nameOf = ({ type, direction }) => (direction ? `${type}-${direction}` : type);
// A round ring A and a flat ring B, 5 mm wide, with this surface.
const ROUND_AND_FLAT = (surface, metal = 'gold-yellow-14k') => change(
  ['setWidth', { width: 5 }], ['setMetal', { metal }], ['setSurface', { surface }],
  ['overrideRing', { ring: 1, property: 'profile', value: { type: 'flat', dome: 0, inside: 0, edge: 0.2 } }],
);
// The lines in the metal.
const NONE = { type: 'none' };
const LINES = {
  bevel: [{ type: 'bevel', width: 0.8, depth: 0.6 }, NONE],
  step: [{ type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, NONE],
  groove: [NONE, { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 }],
  grooves: [NONE, { type: 'grooves', width: 0.5, depth: 0.5 }],
  beads: [{ type: 'beads', size: 0.5 }, NONE],
  'bead-line': [NONE, { type: 'beads', size: 0.5 }],
  'beads-and-line': [{ type: 'beads', size: 0.6 }, { type: 'beads', size: 0.4 }],
};
const LINED = ([edges, middle]) => change(['setEdges', { edges }], ['setMiddle', { middle }]);
// A groove in the middle and nothing else: the first position of "Where" reads "Both sides of the line" (D156).
const IN_THE_MIDDLE = LINED([NONE, { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 }]);
// Hammered on ring A and sparkle on ring B.
const PATTERNS = change(['setSurface', { surface: HAMMERED }], ['overrideRing', { ring: 1, property: 'surface', value: SPARKLE }]);
// A flat pair of this width; what it had room for before is left off or built smaller.
const FLAT = (width) => change(['setProfile', { profile: 'flat' }], ['setWidth', { width }]);
const THICK = (thickness) => change(['setThickness', { thickness }]);
// A step raised by a press on its switch, in the panel or on Each ring; and rings that have one.
const RAISE = "[...document.querySelectorAll('.settings .segment')].filter((one) => one.offsetParent)[1].click();";
const RAISED = { type: 'step', level: 'raised', width: 0.8, depth: 0.35 };
const RAISED_PAIR = LINED([RAISED, NONE]);
const LOWERED_B = change(['overrideRing', { ring: 1, property: 'edges', value: LINES.step[0] }]);
// An edge or a groove as deep as is asked for (section 27, D219); and on a phone its depth in hand, by a press on the chip that names it.
const CUT = (type, depth, more = {}) => ({ type, ...(type === 'step' ? { level: 'raised' } : {}), width: 0.8, depth, ...(type === 'groove' ? { place: 0.5 } : {}), ...more });
const DEPTH = `{
  const chip = [...document.querySelectorAll('.settings > .pick')].find((one) => one.offsetParent && ['Depth', 'Diepte'].includes(one.firstChild.textContent));
  chip?.click();
}`;
// From close by, as a visitor gets there: the arrow keys turn the outside to the front, the wheel zooms all the way in.
const NEAR = `{
  const canvas = document.querySelector('#stage');
  for (let step = 0; step < 4; step += 1) canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  for (let step = 0; step < 10; step += 1) canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
}`;
const DESIGNS = ['classic', 'slim', 'soft', 'edge', 'sand', 'heirloom', 'hammered', 'sparkle'];
// Three designs that stood on Start in M1, made with Shape, Width and Metal. Many pictures show them, so that they can be laid beside older ones.
const PLATINUM_FLAT = change(['setProfile', { profile: 'flat' }], ['setWidth', { width: 5 }], ['setThickness', { thickness: 1.6 }], ['setMetal', { metal: 'platinum-950' }]);
const HALF_ROUND = change(['setProfile', { profile: 'half-round' }], ['setWidth', { width: 6 }], ['setThickness', { thickness: 2.3 }]);
const KNIFE_EDGE = change(['setProfile', { profile: 'knife-edge' }], ['setMetal', { metal: 'gold-white-14k' }]);
// Start scrolled to its last design.
const LAST = "document.querySelector('.start .panel-body').scrollTop = 9999; document.querySelector('.start .cards').scrollLeft = 9999;";

/**
 * One entry per picture. `prepare` is the body of an async function that runs in the
 * page once the app is ready, with `app` in scope; empty means the page as it opens.
 * `query` is added to the page's address, `language` is English unless it says otherwise,
 * and `layouts` gives a shot windows of its own instead of the two of LAYOUTS. `still: false`
 * is for a shot without the stage, which would never come to rest.
 */
export const SHOTS = [
  // The page as it opens: the Classic pair.
  { name: 'pair-classic', prepare: '' },
  // Start and the frame (build step 5a). The eight starting designs (M2, phase 8a): the last of them, and all in a tall window.
  { name: 'start-nl', language: 'nl', prepare: '' },
  { name: 'start-last-nl', language: 'nl', prepare: LAST },
  { name: 'start-all', layouts: { tall: { width: 1440, height: 960, deviceScaleFactor: 1, mobile: false } }, prepare: '' },
  { name: 'start-one-ring-nl', language: 'nl', prepare: change(['setRingCount', { count: 1 }]) },
  { name: 'start-modern', prepare: `app.model.toggleTag('modern'); ${change(['startFrom', { design: 'edge' }])}` },
  { name: 'start-no-match', prepare: "app.model.toggleTag('classic'); app.model.toggleTag('substantial');" },
  { name: 'start-undone', prepare: `${change(['startFrom', { design: 'heirloom' }])} app.model.undo();` },
  { name: 'start-menu', prepare: "document.querySelector('.menu > button').click();" },
  { name: 'about-nl', language: 'nl', prepare: "document.querySelector('.menu > button').click(); document.querySelectorAll('.menu-item')[2].click();" },
  // Shape, Width and Metal (build step 5b).
  { name: 'step-shape', prepare: `app.model.toggleTag('classic'); app.model.toggleTag('comfortable'); ${GO(1)}` },
  { name: 'step-shape-nl', language: 'nl', prepare: GO(1) },
  { name: 'step-shape-none', prepare: `app.model.toggleTag('minimal'); app.model.toggleTag('substantial'); ${GO(1)}` },
  { name: 'step-shape-platinum', prepare: `${PLATINUM_FLAT} ${change(['setSurface', { surface: MATTE }])} ${GO(1)}` },
  { name: 'tune-court', prepare: `${GO(1)} app.model.tune('dome');` },
  { name: 'tune-court-nl', language: 'nl', prepare: `${GO(1)} app.model.tune('inside');` },
  { name: 'tune-ridge-nl', language: 'nl', prepare: `${KNIFE_EDGE} ${GO(1)} app.model.tune('edge');` },
  { name: 'tune-flat', prepare: `${PLATINUM_FLAT} ${change(['tuneProfile', { edge: 0 }])} ${GO(1)} app.model.tune('edge');` },
  { name: 'tune-capped', prepare: `${change(['setProfile', { profile: 'half-round' }], ['setWidth', { width: 2 }], ['setThickness', { thickness: 1.5 }])} ${GO(1)} app.model.tune('dome');` },
  { name: 'tune-thin', prepare: `${change(['setProfile', { profile: 'half-round' }], ['setWidth', { width: 5 }], ['setThickness', { thickness: 1.5 }])} ${GO(1)} app.model.tune('dome');` },
  { name: 'tune-thin-nl', language: 'nl', prepare: `${change(['setProfile', { profile: 'knife-edge' }], ['setThickness', { thickness: 0.8 }])} ${GO(1)} app.model.tune('dome');` },
  { name: 'tune-wide', prepare: `${change(['setWidth', { width: 10 }], ['setThickness', { thickness: 0.8 }])} ${GO(1)} app.model.tune('inside');` },
  { name: 'step-width', prepare: `${GO(2)} ${USE('thickness')}` },
  { name: 'step-width-nl', language: 'nl', prepare: `${GO(2)} ${USE('width')}` },
  { name: 'step-width-rest', prepare: GO(2) },
  { name: 'step-width-thin', prepare: `${change(['setThickness', { thickness: 1.2 }])} ${GO(2)} ${USE('thickness')}` },
  { name: 'step-width-own-nl', language: 'nl', prepare: `${change(['setThickness', { thickness: 2.4 }])} ${GO(2)} ${USE('thickness')}` },
  { name: 'step-width-narrow', prepare: `${change(['setWidth', { width: 1.5 }], ['setThickness', { thickness: 3 }])} ${GO(2)} ${USE('thickness')}` },
  { name: 'step-metal', prepare: `${change(['setMetal', { metal: 'gold-white-14k' }])} ${GO(3)}` },
  { name: 'step-metal-nl', language: 'nl', prepare: `${change(['setMetal', { metal: 'gold-white-18k' }], ['setSurface', { surface: MATTE }])} ${GO(3)}` },
  { name: 'step-metal-one', prepare: `${change(['setRingCount', { count: 1 }], ['setMetal', { metal: 'platinum-950' }])} ${GO(3)}` },
  { name: 'small-shape-nl', language: 'nl', layouts: SMALL, prepare: GO(1) },
  { name: 'small-tune-nl', language: 'nl', layouts: SMALL, prepare: `${GO(1)} app.model.tune('inside');` },
  { name: 'small-width-nl', language: 'nl', layouts: SMALL, prepare: `${change(['setThickness', { thickness: 1.2 }])} ${GO(2)} ${USE('thickness')}` },
  { name: 'small-metal-nl', language: 'nl', layouts: SMALL, prepare: `${change(['setMetal', { metal: 'gold-white-14k' }])} ${GO(3)}` },
  // Details: the row on Metal is in the shots above; the panel behind it, and Done with a detail (M2, phase 4a).
  { name: 'panel-polished', prepare: PANEL() },
  { name: 'panel-polished-nl', language: 'nl', prepare: PANEL() },
  { name: 'panel-matte', prepare: PANEL('matte') },
  { name: 'panel-matte-nl', language: 'nl', prepare: PANEL('matte') },
  { name: 'panel-brushed', prepare: PANEL('brushed') },
  { name: 'panel-brushed-nl', language: 'nl', prepare: PANEL('brushed', 'across') },
  { name: 'panel-ice-matte', prepare: `${change(['startFrom', { design: 'soft' }])} ${PANEL('ice-matte')}` },
  { name: 'panel-sandblasted-nl', language: 'nl', prepare: `${PLATINUM_FLAT} ${PANEL('sandblasted')}` },
  { name: 'panel-ridge', prepare: `${KNIFE_EDGE} ${PANEL('brushed', 'slanted')}` },
  { name: 'panel-wide', prepare: `${change(['setProfile', { profile: 'flat' }], ['setWidth', { width: 10 }], ['setMetal', { metal: 'gold-rose-18k' }])} ${PANEL('matte')}` },
  { name: 'panel-one-nl', language: 'nl', prepare: `${change(['setRingCount', { count: 1 }])} ${PANEL('matte')}` },
  { name: 'panel-own', prepare: `${FLAT_B} ${PANEL()}` },
  { name: 'panel-own-nl', language: 'nl', prepare: `${NAMES} ${FLAT_B} ${PANEL('brushed')}` },
  { name: 'panel-now-nl', language: 'nl', prepare: `${FLAT_B} ${PANEL('matte')}` },
  { name: 'panel-back', prepare: `${PANEL('sandblasted')} (document.querySelector('.details ~ .panel-foot .back') ?? document.querySelectorAll('.rail .step')[3]).click();` },
  { name: 'done-detail', prepare: `${change(['setSurface', { surface: MATTE }])} ${GO(5)}` },
  { name: 'done-detail-b-nl', language: 'nl', prepare: `${change(['overrideRing', { ring: 1, property: 'surface', value: MATTE }])} ${GO(5)}` },
  { name: 'small-panel-nl', language: 'nl', layouts: SMALL, prepare: PANEL('brushed', 'slanted') },
  { name: 'small-panel-plain-nl', language: 'nl', layouts: SMALL, prepare: PANEL() },
  { name: 'small-panel-own-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${FLAT_B} ${PANEL('brushed')}` },
  { name: 'small-metal-own-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT_B} ${GO(3)}` },
  // Hammered and sparkle, on their own, beside a line, and on a band that is too thin (M2, phase 6).
  { name: 'panel-hammered', prepare: PANEL('hammered') },
  { name: 'panel-hammered-nl', language: 'nl', prepare: `${FLAT(5)} ${LINED(LINES.bevel)} ${PANEL('hammered')}` },
  { name: 'panel-sparkle', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${PANEL('sparkle')}` },
  { name: 'panel-sparkle-nl', language: 'nl', prepare: `${change(['setMetal', { metal: 'gold-rose-14k' }])} ${PANEL('sparkle')}` },
  { name: 'fit-hammered', prepare: `${THICK(1.2)} ${PANEL('hammered')}` },
  { name: 'fit-sparkle-nl', language: 'nl', prepare: `${THICK(1.2)} ${PANEL('sparkle')}` },
  { name: 'fit-off-hammered-nl', language: 'nl', prepare: `${change(['setSurface', { surface: HAMMERED }])} ${THICK(1.2)} ${PANEL()}` },
  { name: 'fit-width-sparkle', prepare: `${change(['setSurface', { surface: SPARKLE }])} ${THICK(1.2)} ${GO(2)} ${USE('thickness')}` },
  { name: 'each-hammered-nl', language: 'nl', prepare: `${NAMES} ${FLAT(5)} ${LINED(LINES.groove)} ${ROW(1, 'hammered')}` },
  { name: 'each-sparkle', prepare: ROW(1, 'sparkle') },
  { name: 'done-patterns', prepare: `${PATTERNS} ${GO(5)}` },
  { name: 'small-hammered-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${LINED(LINES.bevel)} ${PANEL('hammered')}` },
  { name: 'small-sparkle', layouts: SMALL, prepare: PANEL('sparkle') },
  { name: 'small-ring-hammered-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${FLAT(5)} ${LINED(LINES.groove)} ${ROW(1, 'hammered')}` },
  { name: 'small-fit-sparkle-nl', language: 'nl', layouts: SMALL, prepare: `${THICK(1.2)} ${PANEL('sparkle')}` },
  // Its places Edges and Middle, and what does not fit (M2, phase 5c).
  { name: 'panel-edges', prepare: PLACE('edges') },
  { name: 'panel-edges-beads-nl', language: 'nl', prepare: PLACE('edges', 'beads') },
  { name: 'panel-edges-bevel', prepare: `${FLAT(5)} ${PLACE('edges', 'bevel')}` },
  { name: 'panel-edges-own-nl', language: 'nl', prepare: `${FLAT(5)} ${change(['overrideRing', { ring: 1, property: 'edges', value: LINES.beads[0] }])} ${PLACE('edges')}` },
  { name: 'panel-middle-groove-nl', language: 'nl', prepare: `${FLAT(5)} ${PLACE('middle', 'groove')}` },
  { name: 'panel-middle-line', prepare: `${FLAT(5)} ${PLACE('middle', 'beads')}` },
  { name: 'panel-where-nl', language: 'nl', prepare: `${FLAT(5)} ${LINED(LINES.bevel)} ${PANEL('brushed')}` },
  { name: 'panel-sides', prepare: `${FLAT(5)} ${IN_THE_MIDDLE} ${PANEL('matte')}` },
  { name: 'panel-sides-nl', language: 'nl', prepare: `${FLAT(5)} ${IN_THE_MIDDLE} ${PANEL('brushed')}` },
  { name: 'each-sides-nl', language: 'nl', prepare: `${NAMES} ${FLAT(5)} ${IN_THE_MIDDLE} ${change(['setSurface', { surface: MATTE }], ['overrideRing', { ring: 1, property: 'surface', value: { ...MATTE, where: 'all' } }])} ${ROW(1)}` },
  { name: 'small-sides', layouts: SMALL, prepare: `${FLAT(5)} ${IN_THE_MIDDLE} ${PANEL('brushed')}` },
  { name: 'small-sides-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${IN_THE_MIDDLE} ${PANEL('brushed')}` },
  { name: 'fit-card', prepare: `${FLAT(2.5)} ${PLACE('edges', 'beads')}` },
  { name: 'fit-card-nl', language: 'nl', prepare: `${FLAT(2.5)} ${PLACE('edges', 'beads')}` },
  { name: 'fit-ridge-nl', language: 'nl', prepare: `${KNIFE_EDGE} ${PLACE('middle', 'groove')}` },
  { name: 'fit-slider-nl', language: 'nl', prepare: `${FLAT(4)} ${change(['setThickness', { thickness: 1.6 }])} ${LINED([LINES.beads[0], LINES.grooves[1]])} ${PLACE('middle')}` },
  { name: 'fit-place', prepare: `${FLAT(2.5)} ${LINED([NONE, { type: 'groove', width: 1.2, depth: 0.5, place: 0.25 }])} ${PLACE('middle')}` },
  { name: 'fit-off-nl', language: 'nl', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${FLAT(2.5)} ${PLACE('edges')}` },
  { name: 'fit-off-other', prepare: `${FLAT(5)} ${LINED([LINES.beads[0], LINES.groove[1]])} ${FLAT(2.5)} ${PLACE('middle')}` },
  { name: 'fit-off-b-nl', language: 'nl', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${change(['overrideRing', { ring: 1, property: 'width', value: 2.5 }])} ${PLACE('edges')}` },
  { name: 'fit-off-own-nl', language: 'nl', prepare: `${FLAT(5)} ${LINED(LINES.bevel)} ${change(['overrideRing', { ring: 1, property: 'edges', value: LINES.beads[0] }], ['overrideRing', { ring: 1, property: 'width', value: 2.5 }])} ${PLACE('edges')}` },
  // The same where the change was made: on Shape, on Width and on Each ring.
  { name: 'fit-shape', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${change(['setProfile', { profile: 'half-round' }])} ${GO(1)}` },
  { name: 'fit-shape-nl', language: 'nl', prepare: `${FLAT(7)} ${LINED([LINES.bevel[0], LINES.groove[1]])} ${change(['setProfile', { profile: 'knife-edge' }])} ${GO(1)}` },
  { name: 'fit-width', prepare: `${FLAT(5)} ${LINED([LINES.beads[0], LINES.grooves[1]])} ${FLAT(2.5)} ${GO(2)} ${USE('width')}` },
  { name: 'fit-width-b-nl', language: 'nl', prepare: `${NAMES} ${FLAT(5)} ${LINED(LINES.beads)} ${change(['overrideRing', { ring: 1, property: 'width', value: 2.5 }])} ${GO(2)}` },
  { name: 'fit-each-nl', language: 'nl', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${change(['overrideRing', { ring: 1, property: 'width', value: 2.5 }])} ${GO(4)} ${PROP(1, 'width')}` },
  { name: 'fit-each-shape', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${change(['overrideRing', { ring: 1, property: 'profile', value: { type: 'half-round', dome: 0.5, inside: 0, edge: 0.2 } }])} ${GO(4)} ${PROP(1, 'shape')}` },
  { name: 'small-fit-shape-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(7)} ${LINED([LINES.bevel[0], LINES.groove[1]])} ${change(['setProfile', { profile: 'knife-edge' }])} ${GO(1)}` },
  { name: 'small-fit-width-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${LINED([LINES.beads[0], LINES.grooves[1]])} ${FLAT(2.5)} ${GO(2)} ${USE('width')}` },
  // The same places on Each ring, for the chosen ring.
  { name: 'each-edges', prepare: `${FLAT(5)} ${ROW(1, 'bevel', null, 'edges')}` },
  { name: 'each-middle-nl', language: 'nl', prepare: `${NAMES} ${FLAT(5)} ${LINED(LINES.groove)} ${change(['overrideRing', { ring: 1, property: 'middle', value: { type: 'groove', width: 1.2, depth: 0.5, place: 0.33 } }])} ${ROW(1, null, null, 'middle')}` },
  { name: 'each-fit-nl', language: 'nl', prepare: `${FLAT(5)} ${change(['overrideRing', { ring: 1, property: 'width', value: 2.5 }])} ${ROW(1, 'beads', null, 'edges')}` },
  { name: 'small-ring-edges-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${FLAT(5)} ${ROW(1, 'step', null, 'edges')}` },
  { name: 'small-ring-fit-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${change(['overrideRing', { ring: 1, property: 'width', value: 2.5 }])} ${ROW(1, null, null, 'edges')}` },
  // The drawing on the cut while the slider of a detail is in use.
  { name: 'draw-groove', prepare: `${FLAT(5)} ${THICK(1.8)} ${LINED(LINES.groove)} ${PLACE('middle')} ${HOLD('middle.width')}` },
  { name: 'draw-place-nl', language: 'nl', prepare: `${FLAT(5)} ${THICK(1.8)} ${LINED(LINES.groove)} ${PLACE('middle')} ${HOLD('middle.place')}` },
  { name: 'draw-grooves-nl', language: 'nl', prepare: `${FLAT(5)} ${LINED([LINES.bevel[0], { type: 'grooves', width: 0.3, depth: 0.5 }])} ${PLACE('middle')} ${HOLD('middle.width')}` },
  { name: 'draw-line', prepare: `${LINED(LINES['bead-line'])} ${PLACE('middle')} ${HOLD('middle.size')}` },
  { name: 'draw-bevel', prepare: `${FLAT(5)} ${THICK(1.8)} ${LINED(LINES.bevel)} ${PLACE('edges')} ${HOLD('edges.width')}` },
  { name: 'draw-step-nl', language: 'nl', prepare: `${LINED([{ type: 'step', level: 'lowered', width: 1.1, depth: 0.35 }, NONE])} ${PLACE('edges')} ${HOLD('edges.width')}` },
  { name: 'draw-beads-nl', language: 'nl', prepare: `${LINED(LINES.beads)} ${PLACE('edges')} ${HOLD('edges.size')}` },
  { name: 'draw-tune-bevel', prepare: `${LINED(LINES.bevel)} ${GO(1)} app.model.tune('edge');` },
  { name: 'draw-tune-step-nl', language: 'nl', prepare: `${LINED(LINES.step)} ${GO(1)} app.model.tune('dome');` },
  { name: 'draw-each-nl', language: 'nl', prepare: `${FLAT(5)} ${change(['overrideRing', { ring: 1, property: 'edges', value: LINES.bevel[0] }])} ${ROW(1, null, null, 'edges')} ${HOLD('edges.width')}` },
  { name: 'small-draw-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${LINED(LINES.groove)} ${PLACE('middle')} ${HOLD('middle.width')}` },
  { name: 'small-edges-nl', language: 'nl', layouts: SMALL, prepare: PLACE('edges', 'beads') },
  { name: 'small-middle-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${PLACE('middle', 'groove')}` },
  { name: 'small-fit-card-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(2.5)} ${PLACE('edges', 'beads')}` },
  { name: 'small-fit-off-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${LINED([LINES.beads[0], LINES.groove[1]])} ${FLAT(2.5)} ${PLACE('middle')}` },
  // The raised edge: the panel, no room for it, one that is lost, a band that is thin with it, the drawing, Width and Each ring (D211 to D218).
  ...['', '-nl'].flatMap((end) => {
    const shot = (name, prepare, layouts) => ({ name: `${name}${end}`, language: end ? 'nl' : 'en', prepare, ...(layouts && { layouts }) });
    return [undefined, SMALL].flatMap((layouts) => {
      const small = layouts ? 'small-' : '';
      return [
        shot(`${small}raised-panel`, `${FLAT(5)} ${PLACE('edges', 'step')} ${RAISE}`, layouts),
        shot(`${small}raised-no-room`, `${FLAT(5)} ${THICK(1)} ${PLACE('edges', 'step')} ${RAISE}`, layouts),
        shot(`${small}raised-off`, `${FLAT(5)} ${RAISED_PAIR} ${THICK(1)} ${PLACE('edges')}`, layouts),
        shot(`${small}raised-off-each`, `${NAMES} ${change(['setWidth', { width: 4 }], ['setThickness', { thickness: 1.6 }])} ${LOWERED_B} ${change(['overrideRing', { ring: 0, property: 'edges', value: RAISED }])} ${ROW(0, null, null, 'edges')}`, layouts),
        shot(`${small}raised-thin`, `${FLAT(5)} ${THICK(1.6)} ${RAISED_PAIR} ${PLACE('edges')}`, layouts),
        shot(`${small}raised-width`, `${FLAT(5)} ${THICK(1.6)} ${RAISED_PAIR} ${GO(2)} ${USE('thickness')}`, layouts),
        shot(`${small}raised-draw`, `${THICK(1.8)} ${RAISED_PAIR} ${PLACE('edges')} ${HOLD('edges.width')}`, layouts),
        shot(`${small}raised-each`, `${NAMES} ${FLAT(5)} ${RAISED_PAIR} ${LOWERED_B} ${ROW(0, null, null, 'edges')}`, layouts),
      ];
    });
  }),
  // The depth beside the width (D219): the panel with three settings, the end of what a band has room for, and the depth in hand with the cut open.
  ...['', 'small-'].flatMap((small) => ['', '-nl'].flatMap((nl) => {
    const shot = (name, prepare) => ({ name: `${small}${name}${nl}`, ...(nl ? { language: 'nl' } : {}), ...(small ? { layouts: SMALL } : {}), prepare });
    return [
      shot('depth-step', `${FLAT(5)} ${THICK(2)} ${LINED([CUT('step', 0.45), NONE])} ${PLACE('edges')} ${DEPTH}`),
      shot('depth-groove', `${FLAT(5)} ${LINED([NONE, CUT('groove', 0.4)])} ${PLACE('middle')}`),
      shot('depth-room', `${LINED([CUT('bevel', 1), NONE])} ${PLACE('edges')} ${DEPTH}`),
      shot('depth-draw-step', `${THICK(2)} ${LINED([CUT('step', 0.6, { level: 'lowered' }), NONE])} ${PLACE('edges')} ${DEPTH} ${HOLD('edges.depth')}`),
    ];
  })),
  { name: 'depth-thin-nl', language: 'nl', prepare: `${FLAT(5)} ${THICK(1.8)} ${LINED([CUT('step', 0.6), NONE])} ${PLACE('edges')}` },
  // A thicker band has room for a deeper edge: the figure is the thickness that is enough for the edge it has there. The stripes end at it, and the blue band begins (D225).
  { name: 'depth-thin-width', prepare: `${THICK(1.7)} ${LINED([CUT('step', 0.6), NONE])} ${GO(2)} ${USE('thickness')}` },
  // Slim on a wide band, after the press: it keeps the edge (D226).
  { name: 'depth-slim-width', prepare: `${change(['setWidth', { width: 6 }], ['setThickness', { thickness: 1.9 }])} ${LINED([CUT('step', 0.6), NONE])} ${GO(2)} ${USE('thickness')}` },
  { name: 'depth-narrow-groove', prepare: `${FLAT(5)} ${LINED([NONE, CUT('groove', 0.5, { width: 0.3 })])} ${PLACE('middle')} ${DEPTH}` },
  { name: 'depth-draw-raised-nl', language: 'nl', prepare: `${THICK(2)} ${LINED([CUT('step', 0.45), NONE])} ${PLACE('edges')} ${DEPTH} ${HOLD('edges.depth')}` },
  { name: 'depth-draw-bevel', prepare: `${LINED([CUT('bevel', 0.6), NONE])} ${PLACE('edges')} ${DEPTH} ${HOLD('edges.depth')}` },
  { name: 'depth-draw-bevel-flat-nl', language: 'nl', prepare: `${FLAT(5)} ${THICK(1.8)} ${LINED([CUT('bevel', 1), NONE])} ${PLACE('edges')} ${DEPTH} ${HOLD('edges.depth')}` },
  { name: 'depth-draw-groove-nl', language: 'nl', prepare: `${FLAT(5)} ${THICK(1.8)} ${LINED([NONE, CUT('groove', 0.4, { place: 0.33 })])} ${PLACE('middle')} ${DEPTH} ${HOLD('middle.depth')}` },
  { name: 'depth-draw-grooves', prepare: `${FLAT(6)} ${THICK(2.1)} ${LINED([CUT('step', 0.6), { type: 'grooves', width: 0.5, depth: 0.5 }])} ${PLACE('middle')} ${DEPTH} ${HOLD('middle.depth')}` },
  { name: 'depth-each-nl', language: 'nl', prepare: `${NAMES} ${FLAT(5)} ${THICK(2)} ${LINED([CUT('step', 0.35), NONE])} ${change(['overrideRing', { ring: 1, property: 'edges', value: CUT('step', 0.5) }])} ${ROW(1, null, null, 'edges')}` },
  { name: 'depth-done', prepare: `${NAMES} ${FLAT(5)} ${THICK(2)} ${LINED([CUT('step', 0.35), NONE])} ${change(['overrideRing', { ring: 1, property: 'edges', value: CUT('step', 0.5) }])} ${GO(5)}` },
  // On a phone the note about a thin band stands under the line about ring B, and gives way to the one about a detail that is lost.
  { name: 'raised-own-nl', language: 'nl', prepare: `${FLAT(5)} ${THICK(1.6)} ${RAISED_PAIR} ${LOWERED_B} ${PLACE('edges')}` },
  { name: 'small-raised-own-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${THICK(1.6)} ${RAISED_PAIR} ${LOWERED_B} ${PLACE('edges')}` },
  { name: 'raised-off-hammered', prepare: `${THICK(1.7)} ${RAISED_PAIR} ${change(['setSurface', { surface: HAMMERED }])} ${PLACE('edges')}` },
  { name: 'raised-row-nl', language: 'nl', prepare: `${FLAT(5)} ${RAISED_PAIR} ${LOWERED_B} ${GO(3)}` },
  { name: 'raised-done', prepare: `${FLAT(5)} ${RAISED_PAIR} ${LOWERED_B} ${GO(5)}` },
  { name: 'raised-draw-groove', prepare: `${FLAT(5)} ${LINED([RAISED, LINES.groove[1]])} ${PLACE('middle')} ${HOLD('middle.width')}` },
  { name: 'raised-draw-hammered-nl', language: 'nl', prepare: `${THICK(2)} ${RAISED_PAIR} ${change(['setSurface', { surface: HAMMERED }])} ${PLACE('edges')} ${HOLD('edges.width')}` },
  { name: 'raised-draw-thickness', prepare: `${THICK(1.8)} ${RAISED_PAIR} ${GO(2)} ${USE('thickness')}` },
  { name: 'raised-draw-tune-nl', language: 'nl', prepare: `${THICK(1.8)} ${RAISED_PAIR} ${GO(1)} app.model.tune('dome');` },
  { name: 'raised-each-thickness-nl', language: 'nl', prepare: `${NAMES} ${FLAT(5)} ${THICK(1.6)} ${RAISED_PAIR} ${LOWERED_B} ${GO(4)} ${PROP(0, 'thickness')}` },
  // The info button beside the sentence of a choice, with its note open (M2, phase 4b).
  { name: 'info-shape', prepare: `${GO(1)} ${INFO}` },
  { name: 'info-shape-nl', language: 'nl', prepare: `${GO(1)} ${INFO}` },
  { name: 'info-width-nl', language: 'nl', prepare: `${GO(2)} ${INFO}` },
  { name: 'info-metal', prepare: `${change(['setMetal', { metal: 'platinum-950' }])} ${GO(3)} ${INFO}` },
  { name: 'info-metal-nl', language: 'nl', prepare: `${GO(3)} ${INFO}` },
  { name: 'info-panel', prepare: `${PANEL()} ${INFO}` },
  { name: 'info-panel-nl', language: 'nl', prepare: `${PANEL('sandblasted')} ${INFO}` },
  { name: 'info-hammered', prepare: `${PANEL('hammered')} ${INFO}` },
  { name: 'info-sparkle-nl', language: 'nl', prepare: `${PANEL('sparkle')} ${INFO}` },
  { name: 'info-bevel', prepare: `${PLACE('edges', 'bevel')} ${INFO}` },
  { name: 'info-bevel-nl', language: 'nl', prepare: `${PLACE('edges', 'bevel')} ${INFO}` },
  { name: 'small-info-shape-nl', language: 'nl', layouts: SMALL, prepare: `${GO(1)} ${INFO}` },
  { name: 'small-info-width-nl', language: 'nl', layouts: SMALL, prepare: `${GO(2)} ${INFO}` },
  { name: 'small-info-metal-nl', language: 'nl', layouts: SMALL, prepare: `${change(['setMetal', { metal: 'gold-white-14k' }])} ${GO(3)} ${INFO}` },
  { name: 'small-info-panel-nl', language: 'nl', layouts: SMALL, prepare: `${PANEL('sandblasted')} ${INFO}` },
  { name: 'small-info-bevel-nl', language: 'nl', layouts: SMALL, prepare: `${PLACE('edges', 'bevel')} ${INFO}` },
  // Each ring, and a shared step that changes ring A only (build step 6a).
  { name: 'each-start', prepare: GO(4) },
  { name: 'each-width', prepare: `${WIDE_B} ${GO(4)} ${PROP(1, 'width')}` },
  { name: 'each-width-nl', language: 'nl', prepare: `${NAMES} ${GO(4)} ${PROP(1, 'width')}` },
  { name: 'each-width-used', prepare: `${WIDE_B} ${GO(4)} ${PROP(1, 'width')} app.model.hold(true, 'width'); app.stage.setMoving(false);` },
  { name: 'each-thickness-thin', prepare: `${change(['overrideRing', { ring: 0, property: 'thickness', value: 1.2 }])} ${GO(4)} ${PROP(0, 'thickness')}` },
  { name: 'each-shape-nl', language: 'nl', prepare: `${FLAT_B} ${GO(4)} ${PROP(1, 'shape')}` },
  { name: 'each-tune', prepare: `${FLAT_B} ${GO(4)} ${PROP(0, 'shape')} app.model.tune('dome');` },
  { name: 'each-metal', prepare: `${FLAT_B} ${GO(4)} ${PROP(1, 'metal')}` },
  // Its row Details, for the chosen ring only (M2, phase 4b).
  { name: 'each-details', prepare: ROW(0) },
  { name: 'each-details-nl', language: 'nl', prepare: `${FLAT_B} ${ROW(1)}` },
  { name: 'each-details-brushed', prepare: ROW(1, 'brushed') },
  { name: 'each-details-brushed-nl', language: 'nl', prepare: `${NAMES} ${change(['setSurface', { surface: OTHERS[0] }])} ${ROW(1, 'brushed', 'across')}` },
  { name: 'each-one', prepare: `${change(['setRingCount', { count: 1 }])} ${GO(4)}` },
  { name: 'each-one-nl', language: 'nl', prepare: `${change(['setRingCount', { count: 1 }], ['setName', { ring: 0, name: 'Sam' }], ['setWidth', { width: 6 }])} app.model.setSystem('us'); ${GO(4)}` },
  { name: 'only-width', prepare: `${WIDE_B} ${GO(2)}` },
  { name: 'only-width-now-nl', language: 'nl', prepare: `${NAMES} ${GO(2)} app.model.set('width', 5);` },
  { name: 'only-shape-nl', language: 'nl', prepare: `${FLAT_B} ${GO(1)}` },
  { name: 'only-tune-nl', language: 'nl', prepare: `${FLAT_B} ${GO(1)} app.model.tune('dome');` },
  { name: 'only-metal-nl', language: 'nl', prepare: `${FLAT_B} ${GO(3)}` },
  { name: 'small-ring-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${GO(4)} ${PROP(1, 'width')}` },
  { name: 'small-ring-shape', layouts: SMALL, prepare: `${FLAT_B} ${GO(4)} ${PROP(0, 'shape')}` },
  { name: 'small-ring-details-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${FLAT_B} ${ROW(1, 'brushed', 'slanted')}` },
  // Ring size (build step 6b).
  { name: 'size-list', prepare: `${GO(4)} ${FIND(0)}` },
  { name: 'size-list-nl', language: 'nl', prepare: `${NAMES} ${GO(4)} ${FIND(1)}` },
  { name: 'size-known', prepare: `${GO(4)} ${FIND(0, 'known')}` },
  { name: 'size-known-over-nl', language: 'nl', prepare: `${GO(4)} app.model.setSystem('uk'); ${FIND(1, 'known')} document.querySelectorAll('.way .segment')[0].click(); ${TYPE('.way .number', '26')}` },
  { name: 'size-setup', prepare: `${GO(4)} ${FIND(0, 'screen')}` },
  { name: 'size-setup-nl', language: 'nl', prepare: `${GO(4)} ${FIND(0, 'screen')}` },
  { name: 'size-ring', prepare: `${GO(4)} ${SCREEN(6.18)} ${FIND(0, 'screen')}` },
  { name: 'size-ring-nl', language: 'nl', prepare: `${GO(4)} ${SCREEN(6.18)} ${FIND(1, 'screen')}` },
  { name: 'size-ruler', prepare: `${GO(4)} ${FIND(0, 'ruler')} ${TYPE('.reading', '17.4', '17.8')}` },
  { name: 'size-ruler-differ-nl', language: 'nl', prepare: `${GO(4)} ${FIND(0, 'ruler')} ${TYPE('.reading', '17', '18,5')}` },
  { name: 'size-print', prepare: `${GO(4)} ${FIND(0, 'print')}` },
  { name: 'size-print-nl', language: 'nl', prepare: `${GO(4)} ${FIND(0, 'print')}` },
  // Test rings: the wide set first while the size is not measured, the fine one after that (M2, phase 1).
  { name: 'size-testrings', prepare: `${GO(4)} ${FIND(0, 'testring')}` },
  { name: 'size-testrings-nl', language: 'nl', prepare: `${GO(4)} ${FIND(1, 'testring')}` },
  { name: 'size-testrings-fine', prepare: `${GO(4)} ${change(['setSize', { ring: 1, diameter: 18.14, method: 'known' }])} ${FIND(1, 'testring')}` },
  { name: 'size-testrings-fine-nl', language: 'nl', prepare: `${NAMES} ${change(['setSize', { ring: 0, diameter: 17.25, method: 'screen' }])} ${GO(4)} ${FIND(0, 'testring')}` },
  { name: 'size-found-testring', prepare: `${GO(4)} ${change(['setSize', { ring: 0, diameter: 17.25, method: 'testring' }])}` },
  { name: 'size-measured-nl', language: 'nl', prepare: `${GO(4)} ${change(['setSize', { ring: 0, diameter: 17.25, method: 'screen' }])}` },
  { name: 'real-pair', prepare: `${SCREEN(4.5)} app.model.toggleReal();` },
  { name: 'real-phone-nl', language: 'nl', prepare: `${SCREEN(6.18)} ${WIDE_B} ${GO(4)} app.model.toggleReal();` },
  { name: 'real-one', prepare: `${SCREEN(6.18)} ${change(['setRingCount', { count: 1 }])} app.model.toggleReal();` },
  { name: 'small-size-block', layouts: SMALL, prepare: `app.model.setSystem('us'); ${GO(4)}` },
  { name: 'small-size-list-nl', language: 'nl', layouts: SMALL, prepare: `${GO(4)} ${FIND(0)}` },
  { name: 'small-size-known-nl', language: 'nl', layouts: SMALL, prepare: `${GO(4)} ${FIND(0, 'known')}` },
  { name: 'small-size-testrings-nl', language: 'nl', layouts: SMALL, prepare: `${GO(4)} ${FIND(0, 'testring')}` },
  { name: 'small-size-setup-nl', language: 'nl', layouts: SMALL, prepare: `${GO(4)} ${FIND(0, 'screen')}` },
  { name: 'small-size-ring-nl', language: 'nl', layouts: SMALL, prepare: `${GO(4)} ${SCREEN(6)} ${FIND(0, 'screen')}` },
  { name: 'small-real-nl', language: 'nl', layouts: SMALL, prepare: `${SCREEN(6)} app.model.toggleReal();` },
  // Prices and the link (build step 7a).
  { name: 'price-details', prepare: `${WIDE_B} ${DETAILS}` },
  { name: 'price-details-nl', language: 'nl', prepare: `${NAMES} ${change(['setMetal', { metal: 'gold-white-14k' }], ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }])} ${GO(4)} ${DETAILS}` },
  { name: 'price-details-one', prepare: `${change(['setRingCount', { count: 1 }])} ${DETAILS}` },
  { name: 'price-details-raised', prepare: `${FLAT(5)} ${RAISED_PAIR} ${DETAILS}` },
  { name: 'price-details-raised-nl', language: 'nl', prepare: `${FLAT(5)} ${RAISED_PAIR} ${change(['setMetal', { metal: 'gold-white-14k' }])} ${DETAILS}` },
  { name: 'small-price-raised-nl', language: 'nl', layouts: SMALL, prepare: `${FLAT(5)} ${RAISED_PAIR} ${DETAILS}` },
  { name: 'price-stale', prepare: `${STALE} ${DETAILS}` },
  { name: 'price-old-nl', language: 'nl', prepare: STALE },
  { name: 'link-over-own', prepare: LINK_OVER(`${change(['setMetal', { metal: 'gold-white-14k' }])} ${WIDE_B}`, change(['setMetal', { metal: 'gold-yellow-14k' }], ['linkRing', { ring: 1, property: 'width' }])) },
  { name: 'link-over-own-nl', language: 'nl', prepare: LINK_OVER(`${NAMES} ${FLAT_B}`, `${HALF_ROUND} ${change(['setSurface', { surface: MATTE }], ['setRingCount', { count: 1 }])}`) },
  { name: 'link-copied-nl', language: 'nl', prepare: "app.model.notice(app.model.words.t('message.copied'));" },
  { name: 'link-by-hand', prepare: "navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); await app.share.press(false);" },
  { name: 'link-damaged-nl', language: 'nl', prepare: "location.hash = '#z.kapot'; while (!document.querySelector('.notice.on')) await new Promise((done) => { setTimeout(done, 20); });" },
  { name: 'small-price-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${GO(4)} ${DETAILS}` },
  { name: 'small-link-nl', language: 'nl', layouts: SMALL, prepare: LINK_OVER(`${NAMES} ${FLAT_B}`, `${HALF_ROUND} ${change(['setRingCount', { count: 1 }])}`) },
  { name: 'done-classic', prepare: GO(5) },
  { name: 'done-names', prepare: `${NAMES} ${MEASURED} ${GO(5)}` },
  { name: 'done-nl', language: 'nl', prepare: `${WIDE_B} ${GO(5)}` },
  { name: 'done-differs-nl', language: 'nl', prepare: `${NAMES} ${FLAT_B} ${change(['setSize', { ring: 0, diameter: 17.5, method: 'screen' }])} ${GO(5)}` },
  { name: 'done-end-nl', language: 'nl', prepare: `${NAMES} ${GO(5)} ${DOWN}` },
  { name: 'done-one', prepare: `${change(['setRingCount', { count: 1 }])} ${GO(5)}` },
  { name: 'done-one-nl', language: 'nl', prepare: `${change(['setRingCount', { count: 1 }], ['setName', { ring: 0, name: 'Sam' }])} ${GO(5)} ${DOWN}` },
  { name: 'small-done-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${GO(5)}` },
  { name: 'small-done-end-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${FLAT_B} ${GO(5)} ${DOWN}` },
  // The three files of each ring: every kind, with what is not in it; two kinds where no detail has a shape (M2, phase 7a).
  { name: 'files-designed', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${FILES('as-designed')}` },
  { name: 'files-designed-matte-nl', language: 'nl', prepare: `${NAMES} ${FLAT(5)} ${LINED(LINES.bevel)} ${change(['setSurface', { surface: MATTE }])} ${FILES('as-designed')}` },
  { name: 'files-plain', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${FILES('plain')}` },
  { name: 'files-wax', prepare: `${FLAT(5)} ${LINED(LINES.beads)} ${FILES('for-wax')}` },
  { name: 'files-wax-sparkle-nl', language: 'nl', prepare: `${LINED(LINES.beads)} ${change(['setSurface', { surface: MATTE }], ['overrideRing', { ring: 1, property: 'surface', value: SPARKLE }])} ${FILES('for-wax')}` },
  { name: 'files-wax-patterns', prepare: `${PATTERNS} ${FILES('for-wax')}` },
  { name: 'files-two', prepare: FILES('plain') },
  { name: 'files-two-matte-nl', language: 'nl', prepare: `${change(['setSurface', { surface: MATTE }], ['overrideRing', { ring: 1, property: 'surface', value: OTHERS[0] }])} ${FILES('for-wax')}` },
  { name: 'files-one-nl', language: 'nl', prepare: `${change(['setRingCount', { count: 1 }], ['setName', { ring: 0, name: 'Sam' }], ['setSurface', { surface: HAMMERED }])} ${FILES('for-wax')}` },
  { name: 'small-files-nl', language: 'nl', layouts: SMALL, prepare: `${NAMES} ${LINED(LINES.beads)} ${change(['setSurface', { surface: MATTE }], ['overrideRing', { ring: 1, property: 'surface', value: SPARKLE }])} ${FILES('for-wax')}` },
  { name: 'small-files-two-nl', language: 'nl', layouts: SMALL, prepare: FILES('plain') },
  // The sheet for the jeweller on paper: one page for plain and for matte rings, and a second one with the options to discuss (M2, phase 7b).
  { name: 'sheet-plain', ...PAPER(1), prepare: `${NAMES} ${MEASURED} ${SHEET}` },
  { name: 'sheet-matte-nl', language: 'nl', ...PAPER(1), prepare: `${NAMES} ${change(['setSurface', { surface: MATTE }])} ${SHEET}` },
  { name: 'sheet-options', ...PAPER(2), prepare: `${NAMES} ${MEASURED} ${LINED(LINES.bevel)} ${change(['setSurface', { surface: MATTE }])} ${SHEET}` },
  { name: 'sheet-options-differ-nl', language: 'nl', ...PAPER(2), prepare: `${NAMES} ${FLAT(6)} ${LINED([LINES.beads[0], LINES.groove[1]])} ${PATTERNS} ${change(
    ['overrideRing', { ring: 1, property: 'edges', value: LINES.bevel[0] }], ['overrideRing', { ring: 1, property: 'middle', value: LINES.grooves[1] }])} ${SHEET}` },
  // Only ring B has a name: the two cross-sections stand level all the same.
  { name: 'sheet-options-one-name-nl', language: 'nl', ...PAPER(2), prepare: `${FLAT(6)} ${LINED([LINES.beads[0], LINES.groove[1]])} ${change(['overrideRing', { ring: 1, property: 'width', value: 5 }], ['setName', { ring: 1, name: 'Bo' }])} ${SHEET}` },
  { name: 'sheet-options-surface-nl', language: 'nl', ...PAPER(2), prepare: `${change(['setSurface', { surface: OTHERS[0] }])} ${SHEET}` },
  { name: 'sheet-options-one', ...PAPER(2), prepare: `${change(['setRingCount', { count: 1 }], ['setWidth', { width: 5 }], ['setName', { ring: 0, name: 'Sam' }])} ${LINED(LINES['bead-line'])} ${SHEET}` },
  // A raised edge: how much metal is left between the two, beside a lowered one and with a line in the middle (D213, D217).
  { name: 'sheet-options-raised', ...PAPER(2), prepare: `${NAMES} ${MEASURED} ${FLAT(5)} ${LINED([RAISED, LINES.groove[1]])} ${SHEET}` },
  { name: 'sheet-options-depth-nl', language: 'nl', ...PAPER(2), prepare: `${NAMES} ${FLAT(5)} ${THICK(2)} ${LINED([CUT('step', 0.6), CUT('groove', 0.3)])} ${change(['overrideRing', { ring: 1, property: 'edges', value: CUT('bevel', 1) }])} ${SHEET}` },
  { name: 'sheet-options-raised-nl', language: 'nl', ...PAPER(2), prepare: `${NAMES} ${THICK(1.8)} ${RAISED_PAIR} ${LOWERED_B} ${SHEET}` },
  { name: 'sheet-options-raised-wide-nl', language: 'nl', ...PAPER(2), prepare: `${change(['setWidth', { width: 5 }], ['setThickness', { thickness: 2.2 }])} ${LINED([RAISED, LINES['bead-line'][1]])} ${change(['setSurface', { surface: HAMMERED }])} ${SHEET}` },
  // Page 1 at its fullest: the longest names, high drawings and long rows. Its white gives way.
  { name: 'sheet-full-nl', language: 'nl', ...PAPER(2), prepare: `${change(['setProfile', { profile: 'half-round' }], ['setWidth', { width: 2 }], ['setThickness', { thickness: 3 }], ['setMetal', { metal: 'gold-white-14k' }],
    ['setSurface', { surface: OTHERS[0] }], ...['Wilhelmina-Alexandrine W', 'Annemarie-Constantijntje'].flatMap((name, ring) => [['setSize', { ring, diameter: 21, method: 'ruler' }], ['setName', { ring, name }]]))} ${SHEET}` },
  // The failure states and the readout (build step 8a).
  { name: 'fail-no3d', still: false, prepare: 'app.setNo3d(true);' },
  { name: 'fail-no3d-again-nl', language: 'nl', still: false, prepare: "app.setNo3d(true, () => {}); app.model.notice(app.model.words.t('message.copied'));" },
  { name: 'fail-storage', prepare: "app.model.notice(app.model.words.t('message.storage'), { stays: true });" },
  { name: 'small-fail-nl', language: 'nl', layouts: SMALL, still: false, prepare: 'app.setNo3d(true, () => {});' },
  { name: 'small-storage-nl', language: 'nl', layouts: SMALL, prepare: "app.model.notice(app.model.words.t('message.storage'), { stays: true });" },
  { name: 'speed-nl', language: 'nl', query: '?speed', prepare: '' },
  { name: 'start-cut-open', prepare: 'app.model.toggleCut();' },
  { name: 'small-start-nl', language: 'nl', layouts: SMALL, prepare: '' },
  { name: 'small-start-last-nl', language: 'nl', layouts: SMALL, prepare: LAST },
  { name: 'small-each-nl', language: 'nl', layouts: SMALL, prepare: `${WIDE_B} for (let step = 0; step < 4; step += 1) app.model.next();` },
  // The pair in every metal, polished and matte (build step 4a).
  ...METALS.flatMap((metal) => SURFACES.map((surface) => ({
    name: `metal-${metal}-${surface.type}`,
    prepare: change(['setMetal', { metal }], ['setSurface', { surface }]),
  }))),
  // Every other surface on a round and a flat band; each that has a look of its own from close by; and in the other views.
  ...OTHERS.flatMap((surface) => ['gold-yellow-14k', 'platinum-950'].map((metal) => ({
    name: `surface-${nameOf(surface)}-${metal}`,
    prepare: ROUND_AND_FLAT(surface, metal),
  }))),
  ...[MATTE, ...OTHERS].map((surface) => ({
    name: `surface-near-${nameOf(surface)}`,
    prepare: `${change(['setRingCount', { count: 1 }], ['setWidth', { width: 5 }], ['setSurface', { surface }])} ${NEAR}`,
  })),
  { name: 'surface-patterns-cut', prepare: `${FLAT(5)} ${PATTERNS} app.model.toggleCut();` },
  { name: 'surface-patterns-real', prepare: `${FLAT(5)} ${PATTERNS} ${SCREEN(6)} app.model.toggleReal();` },
  { name: 'surface-each', prepare: `${ROUND_AND_FLAT(OTHERS[1], 'gold-rose-18k')} ${GO(4)}` },
  { name: 'surface-cut', prepare: `${ROUND_AND_FLAT(OTHERS[3])} app.stage.setView('cut');` },
  { name: 'surface-shape-cards', prepare: `${ROUND_AND_FLAT(OTHERS[0], 'gold-white-14k')} ${GO(1)}` },
  { name: 'surface-real', prepare: `${ROUND_AND_FLAT(OTHERS[4])} ${SCREEN(6)} app.model.toggleReal();` },
  // Every line on a round and a flat band, polished and with a surface beside it; from close by; cut open; and in the other views.
  ...Object.entries(LINES).flatMap(([name, line]) => [
    { name: `line-${name}`, prepare: `${ROUND_AND_FLAT({ type: 'polished' })} ${LINED(line)} ${PANEL()}` },
    { name: `line-${name}-matte`, prepare: `${ROUND_AND_FLAT(MATTE, 'platinum-950')} ${LINED(line)} ${PANEL()}` },
    { name: `line-${name}-patterns`, prepare: `${FLAT(5)} ${PATTERNS} ${LINED(line)} ${PANEL()}` },
    { name: `line-near-${name}`, prepare: `${change(['setRingCount', { count: 1 }], ['setWidth', { width: 5 }])} ${LINED(line)} ${NEAR}` },
    { name: `line-cut-${name}`, prepare: `${ROUND_AND_FLAT(MATTE)} ${LINED(line)} app.model.toggleCut();` },
  ]),
  { name: 'line-everywhere', prepare: `${ROUND_AND_FLAT({ type: 'matte', where: 'all' })} ${LINED([LINES.bevel[0], LINES.grooves[1]])} ${PANEL()}` },
  { name: 'line-each', prepare: `${ROUND_AND_FLAT(MATTE)} ${LINED(LINES.step)} ${change(['overrideRing', { ring: 1, property: 'edges', value: NONE }], ['overrideRing', { ring: 1, property: 'middle', value: LINES.groove[1] }])} ${GO(4)}` },
  { name: 'line-real', prepare: `${ROUND_AND_FLAT(MATTE)} ${LINED(LINES.grooves)} ${SCREEN(6)} app.model.toggleReal();` },
  { name: 'line-shape-cards', prepare: `${ROUND_AND_FLAT(MATTE)} ${LINED(LINES.step)} ${GO(1)}` },
  // The starting designs, and one ring alone.
  ...DESIGNS.filter((design) => design !== 'classic').map((design) => ({
    name: `design-${design}`,
    prepare: change(['startFrom', { design }]),
  })),
  { name: 'one-ring', prepare: change(['setRingCount', { count: 1 }]) },
  // The other views (build step 4b). The pair of the design document's example: ring B 5 mm wide.
  { name: 'view-each-a', prepare: `${WIDE_B} app.stage.setView('each', { front: 0 });` },
  { name: 'view-each-b', prepare: `${WIDE_B} app.stage.setView('each', { front: 1 });` },
  { name: 'view-cut', prepare: "app.stage.setView('cut');" },
  { name: 'view-cut-b', prepare: `${WIDE_B} app.stage.setView('cut', { front: 1 });` },
  ...DESIGNS.filter((design) => design !== 'classic').map((design) => ({
    name: `view-cut-${design}`,
    prepare: `${change(['startFrom', { design }])} app.stage.setView('cut');`,
  })),
  // Real size, on a screen of 6 pixels to the millimetre.
  { name: 'view-real', prepare: `${WIDE_B} app.stage.setView('real', { pixelsPerMm: 6 });` },
  { name: 'view-real-one', prepare: `${change(['setRingCount', { count: 1 }])} app.stage.setView('real', { pixelsPerMm: 6 });` },
];
