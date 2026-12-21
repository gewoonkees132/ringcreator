// The pictures tools/screenshots.mjs takes, and the sizes it takes them at.

/** The two screens: a laptop, and the owner's Pixel 6. */
export const LAYOUTS = {
  laptop: { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
  phone: { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true },
};

/**
 * One entry per picture. `prepare` is the body of an async function that runs in the
 * page once the app is ready, with `app` in scope; empty means the page as it opens.
 */
export const SHOTS = [
  { name: 'pair-classic', prepare: '' },
];
