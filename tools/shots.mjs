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

const METALS = ['gold-yellow-14k', 'gold-yellow-18k', 'gold-white-14k', 'gold-white-18k', 'gold-rose-14k', 'gold-rose-18k', 'platinum-950', 'silver-925'];
const FINISHES = ['polished', 'matte'];
const DESIGNS = ['classic', 'slim', 'flat', 'soft', 'bold', 'ridge'];

/**
 * One entry per picture. `prepare` is the body of an async function that runs in the
 * page once the app is ready, with `app` in scope; empty means the page as it opens.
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
];
