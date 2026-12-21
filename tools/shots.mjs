// The pictures tools/screenshots.mjs takes, and the sizes it takes them at.

/** The two screens: a laptop, and the owner's Pixel 6. */
export const LAYOUTS = {
  laptop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
  phone: { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true },
};

// The page's own module, not one of this tool's: written apart so that the import rules,
// which read the source, do not take it for one.
const OPS = '/core/ops.js';

// Runs in the page: applies named operations to the design on show, one after the other.
const change = (...operations) => `
  const { applyOperation } = await import(${JSON.stringify(OPS)});
  let design = app.design;
  for (const [name, args] of ${JSON.stringify(operations)}) design = applyOperation(design, name, args, app.library).design;
  app.show(design);
`;

const ONE_TENT = '?light=one-tent';
const WIDE_B = change(['overrideRing', { ring: 1, property: 'width', value: 5 }]);

const METALS = ['gold-yellow-14k', 'gold-yellow-18k', 'gold-white-14k', 'gold-white-18k', 'gold-rose-14k', 'gold-rose-18k', 'platinum-950', 'silver-925'];
const FINISHES = ['polished', 'matte'];
const DESIGNS = ['classic', 'slim', 'flat', 'soft', 'bold', 'ridge'];

/**
 * One entry per picture. `prepare` is the body of an async function that runs in the
 * page once the app is ready, with `app` in scope; empty means the page as it opens.
 * `query` is added to the page's address.
 */
export const SHOTS = [
  // The page as it opens: the Classic pair.
  { name: 'pair-classic', prepare: '' },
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
