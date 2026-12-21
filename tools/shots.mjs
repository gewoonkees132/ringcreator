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

// Runs in the page: commits named operations, one after the other, as the interface does.
const change = (...operations) => `
  for (const [name, args] of ${JSON.stringify(operations)}) app.store.commit(name, args);
`;

const ONE_TENT = '?light=one-tent';
const WIDE_B = change(['overrideRing', { ring: 1, property: 'width', value: 5 }]);

const METALS = ['gold-yellow-14k', 'gold-yellow-18k', 'gold-white-14k', 'gold-white-18k', 'gold-rose-14k', 'gold-rose-18k', 'platinum-950', 'silver-925'];
const FINISHES = ['polished', 'matte'];
const DESIGNS = ['classic', 'slim', 'flat', 'soft', 'bold', 'ridge'];

/**
 * One entry per picture. `prepare` is the body of an async function that runs in the
 * page once the app is ready, with `app` in scope; empty means the page as it opens.
 * `query` is added to the page's address, `language` is English unless it says otherwise,
 * and `layouts` gives a shot windows of its own instead of the two of LAYOUTS.
 */
export const SHOTS = [
  // The page as it opens: the Classic pair.
  { name: 'pair-classic', prepare: '' },
  // Start and the frame (build step 5a).
  { name: 'start-nl', language: 'nl', prepare: '' },
  { name: 'start-one-ring-nl', language: 'nl', prepare: change(['setRingCount', { count: 1 }]) },
  { name: 'start-modern', prepare: `app.model.toggleTag('modern'); ${change(['startFrom', { design: 'flat' }])}` },
  { name: 'start-no-match', prepare: "app.model.toggleTag('vintage'); app.model.toggleTag('slim');" },
  { name: 'start-undone', prepare: `${change(['startFrom', { design: 'bold' }])} app.model.undo();` },
  { name: 'start-menu', prepare: "document.querySelector('.menu > button').click();" },
  { name: 'about-nl', language: 'nl', prepare: "document.querySelector('.menu > button').click(); document.querySelectorAll('.menu-item')[1].click();" },
  { name: 'step-shape', prepare: `${WIDE_B} app.model.next();` },
  { name: 'step-done-nl', language: 'nl', prepare: `${WIDE_B} for (let step = 0; step < 5; step += 1) app.model.next();` },
  { name: 'start-cut-open', prepare: 'app.model.toggleCut();' },
  { name: 'small-start-nl', language: 'nl', layouts: SMALL, prepare: '' },
  { name: 'small-each-nl', language: 'nl', layouts: SMALL, prepare: `${WIDE_B} for (let step = 0; step < 4; step += 1) app.model.next();` },
  // The pair in every metal and both finishes (build step 4a).
  ...METALS.flatMap((metal) => FINISHES.map((finish) => ({
    name: `metal-${metal}-${finish}`,
    prepare: change(['setMetal', { metal }], ['setFinish', { finish }]),
  }))),
  // The six starting designs, and one ring alone.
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
  // The one-tent experiment of section 17: the pair in every metal, polished and matte, in
  // one neutral tent with the reflections darkened where the ring faces itself. To be laid
  // next to the metal- shots, which have the two tents.
  ...METALS.flatMap((metal) => FINISHES.map((finish) => ({
    name: `onetent-${metal}-${finish}`,
    query: ONE_TENT,
    prepare: change(['setMetal', { metal }], ['setFinish', { finish }]),
  }))),
  { name: 'onetent-view-cut', query: ONE_TENT, prepare: "app.stage.setView('cut');" },
  { name: 'onetent-view-each', query: ONE_TENT, prepare: `${WIDE_B} app.stage.setView('each', { front: 1 });` },
];
