// The quality ramp (design document, section 17): "The pixel ratio is the device's, at most
// 2. While moving it is at most 1.5, with multisampling; when the last ten frames took more
// than 20 ms each on average, it drops by a quarter, to 1 at the least. It is back at rest.
// At rest: the full mesh, then 8 slightly shifted frames blended."

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScene } from './helpers/library.js';
import { createQuality, viewportOf } from '../render/quality.js';

const settings = loadScene().quality;
const frames = (quality, count, ms) => Array.from({ length: count }, () => quality.frameTook(ms));

test('at rest: the device\'s pixel ratio, at most 2, the full mesh and 8 frames blended', () => {
  for (const [device, ratio] of [[1, 1], [1.5, 1.5], [2, 2], [2.625, 2], [3, 2]]) {
    const quality = createQuality(settings, device);
    assert.equal(quality.ratio(), ratio, `a device at ${device}`);
    assert.equal(quality.detail(), 'rest');
    assert.equal(quality.blend(), 8);
    assert.equal(quality.moving(), false);
  }
});

test('while moving: at most 1.5, the lighter mesh and no blending', () => {
  for (const [device, ratio] of [[1, 1], [1.25, 1.25], [2, 1.5], [2.625, 1.5]]) {
    const quality = createQuality(settings, device);
    quality.setMoving(true);
    assert.equal(quality.ratio(), ratio, `a device at ${device}`);
    assert.equal(quality.detail(), 'drag');
    assert.equal(quality.blend(), 1);
    assert.equal(quality.moving(), true);
  }
});

test('ten slow frames drop the pixel ratio by a quarter, to 1 at the least', () => {
  const quality = createQuality(settings, 2.625);
  quality.setMoving(true);
  // Nine frames are not ten.
  assert.deepEqual(frames(quality, 9, 25), Array(9).fill(false));
  assert.equal(quality.ratio(), 1.5);
  // The tenth: a mean of 25 ms is more than 20. 1.5 less a quarter is 1.125.
  assert.equal(quality.frameTook(25), true);
  assert.equal(quality.ratio(), 1.125);
  // The count starts again; ten more bring 1.125 less a quarter, 0.84375, which is held at 1.
  assert.deepEqual(frames(quality, 9, 25), Array(9).fill(false));
  assert.equal(quality.frameTook(25), true);
  assert.equal(quality.ratio(), 1);
  // At 1 nothing drops any more.
  assert.deepEqual(frames(quality, 30, 40), Array(30).fill(false));
  assert.equal(quality.ratio(), 1);
});

test('"more than 20 ms each on average": a mean of exactly 20 does not drop, the mean of the last ten counts', () => {
  const quality = createQuality(settings, 2);
  quality.setMoving(true);
  assert.deepEqual(frames(quality, 40, 20), Array(40).fill(false));
  assert.equal(quality.ratio(), 1.5);
  // Nine fast frames and one of 120 ms: (9 × 10 + 120) / 10 = 21 ms.
  frames(quality, 9, 10);
  assert.equal(quality.frameTook(120), true);
  assert.equal(quality.ratio(), 1.125);
  // Only the last ten count: ten fast frames after slow ones do not drop it.
  const fresh = createQuality(settings, 2);
  fresh.setMoving(true);
  frames(fresh, 5, 100);
  assert.deepEqual(frames(fresh, 10, 5), [false, false, false, false, true, false, false, false, false, false],
    'the tenth frame closes a window of five slow and five fast frames, mean 52.5 ms');
});

test('it is back at rest, and a frame at rest is not counted', () => {
  const quality = createQuality(settings, 2);
  quality.setMoving(true);
  frames(quality, 10, 30);
  assert.equal(quality.ratio(), 1.125);
  quality.setMoving(false);
  assert.equal(quality.ratio(), 2);
  assert.equal(quality.detail(), 'rest');
  assert.deepEqual(frames(quality, 20, 90), Array(20).fill(false));
  assert.equal(quality.ratio(), 2);
  // The next move starts where the last one ended: a slow phone stays slow.
  quality.setMoving(true);
  assert.equal(quality.ratio(), 1.125);
  // And with a fresh count of ten.
  assert.deepEqual(frames(quality, 9, 30), Array(9).fill(false));
});

test('a long gap is a hand that paused, not a slow frame', () => {
  const quality = createQuality(settings, 2);
  quality.setMoving(true);
  // Nine frames of 30 ms, a pause of a second, then a tenth frame of 30 ms: the pause is
  // left out, so the mean of the ten is 30 ms.
  frames(quality, 9, 30);
  assert.equal(quality.frameTook(1000), false);
  assert.equal(quality.ratio(), 1.5);
  assert.equal(quality.frameTook(30), true);
  assert.equal(quality.ratio(), 1.125);
  // 250 ms is still a frame; anything over it is a pause.
  const slow = createQuality(settings, 2);
  slow.setMoving(true);
  assert.equal(frames(slow, 10, 250).at(-1), true);
  const paused = createQuality(settings, 2);
  paused.setMoving(true);
  assert.deepEqual(frames(paused, 30, 251), Array(30).fill(false));
});

test('a screen under 1 keeps its own pixel ratio, and a new screen is taken over', () => {
  const quality = createQuality(settings, 0.8);
  assert.equal(quality.ratio(), 0.8);
  quality.setMoving(true);
  assert.equal(quality.ratio(), 0.8);
  frames(quality, 10, 50);
  assert.equal(quality.ratio(), 0.8, 'nothing to drop to');
  quality.setMoving(false);
  // The window moves to another screen.
  quality.setDevice(3);
  assert.equal(quality.ratio(), 2);
  quality.setMoving(true);
  assert.equal(quality.ratio(), 1.5);
});

test('the picture is drawn over every pixel of the canvas and no more, whatever the size of the page', () => {
  // three.js rounds twice: the canvas gets floor(size × ratio) pixels, and the part that is drawn on
  // round(size × ratio). On the Pixel 6 the page is 1080 / 2.625 = 411.43 px wide: 822.86 pixels, so a
  // canvas of 822 with a picture of 823. The kept frames, 822 wide, then slip a pixel in the middle.
  const drawn = (size, ratio) => viewportOf(size, 1, ratio).map((side) => Math.round(side * ratio));
  assert.deepEqual(drawn(1080 / 2.625, 2), [822, 2]);
  for (const ratio of [1, 1.125, 1.25, 1.5, 1.75, 2]) {
    for (let size = 1; size < 2000; size += 7.3) {
      const [width, height] = viewportOf(size, size / 3, ratio);
      assert.equal(Math.round(width * ratio), Math.floor(size * ratio), `${size} at ${ratio}`);
      assert.equal(Math.round(height * ratio), Math.floor((size / 3) * ratio), `${size / 3} at ${ratio}`);
    }
  }
});
