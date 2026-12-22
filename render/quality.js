// The quality ramp (design document, section 17): how sharp the picture is drawn while
// something moves and at rest. Plain numbers, no three.js; the stage asks and obeys.
// Every number comes from the `quality` part of library/scene.json.

/**
 * @param {{pixelRatio: {rest: number, moving: number, least: number},
 *   slow: {frames: number, over: number, drop: number, pause: number}, blend: number}} settings
 * @param {number} devicePixelRatio the screen's own
 */
export function createQuality(settings, devicePixelRatio) {
  const { pixelRatio, slow } = settings;
  let moving = false;
  let rest;
  let least;
  let whileMoving;
  let times = [];

  function setDevice(ratio) {
    rest = Math.min(ratio, pixelRatio.rest);
    least = Math.min(rest, pixelRatio.least);
    whileMoving = Math.min(rest, pixelRatio.moving);
  }
  setDevice(devicePixelRatio);

  return {
    /** The window is on another screen, or the page was zoomed. */
    setDevice,
    moving: () => moving,
    /** The pixel ratio to draw at now. */
    ratio: () => (moving ? whileMoving : rest),
    /** The mesh to draw now: the lighter one while moving. */
    detail: () => (moving ? 'drag' : 'rest'),
    /** How many slightly shifted frames are blended into the picture: more than one at rest only. */
    blend: () => (moving ? 1 : settings.blend),
    /** Something starts or stops moving. A lowered pixel ratio is kept for the next move. */
    setMoving(on) {
      if (on === moving) return;
      moving = on;
      times = [];
    },
    /**
     * Tells how long after the frame before it a frame came, while moving. When the last
     * frames were slow on average, the pixel ratio drops by a share, down to the least. The
     * picture is drawn only when something changes, so a long gap is a hand that paused,
     * and is not counted.
     * @returns {boolean} true when the pixel ratio dropped
     */
    frameTook(ms) {
      if (!moving || ms > slow.pause) return false;
      times.push(ms);
      if (times.length < slow.frames) return false;
      if (times.length > slow.frames) times.shift();
      const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
      if (mean <= slow.over || whileMoving <= least) return false;
      whileMoving = Math.max(least, whileMoving * (1 - slow.drop));
      times = [];
      return true;
    },
  };
}

/**
 * The width and height to hand to three.js as the part of the canvas that is drawn on, so
 * that it is the whole canvas to the pixel. three.js gives the canvas floor(size × ratio)
 * pixels and draws on round(size × ratio) of them: on a page 411.43 px wide those differ
 * by one, and the blended picture then slips a pixel halfway.
 */
export const viewportOf = (width, height, ratio) => [width, height].map((side) => Math.floor(side * ratio) / ratio);
