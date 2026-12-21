// The screen set-up (design document, section 5): remembered per device, and dropped when
// the zoom, the resolution or the orientation changes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { cleanInterface, firstInterface, screenFor } from '../store/interface.js';
import { cardWidths, deviceKey } from '../ui/size/device.js';

const library = loadLibrary();
const PHONE = { width: 412, height: 915, ratio: 2.625, orientation: 'portrait-primary' };
const key = deviceKey(PHONE);
const setUp = { ...firstInterface(), screen: { pixelsPerMm: 6.2, device: key } };

test('a first visit has no screen set-up', () => {
  assert.equal(firstInterface().screen, null);
});

test('the set-up is read back as it was saved', () => {
  assert.deepEqual(cleanInterface(JSON.parse(JSON.stringify(setUp)), library), setUp);
});

test('a set-up that cannot be right is dropped, and the rest is kept', () => {
  const { least, most } = library.sizes.screen;
  for (const screen of [7, 'x', [], {}, { pixelsPerMm: 6 }, { pixelsPerMm: '6', device: key }, { pixelsPerMm: least / 2, device: key },
    { pixelsPerMm: most * 2, device: key }, { pixelsPerMm: NaN, device: key }, { pixelsPerMm: 6, device: 5 }, { pixelsPerMm: 6, device: 'x'.repeat(500) }]) {
    const cleaned = cleanInterface({ ...setUp, step: 'metal', screen }, library);
    assert.equal(cleaned.screen, null, JSON.stringify(screen));
    assert.equal(cleaned.step, 'metal');
  }
});

test('it holds for the same screen, and goes when zoom, resolution or orientation changes', () => {
  assert.equal(screenFor(setUp, key), setUp);
  const changes = [
    { ratio: 2.8875 }, // zoomed to 110 %
    { width: 480, height: 1066 }, // another resolution
    { width: 915, height: 412, orientation: 'landscape-primary' }, // turned
    { orientation: 'landscape-primary' }, // turned, on a browser that keeps the numbers as they are
  ];
  for (const change of changes) {
    assert.equal(screenFor(setUp, deviceKey({ ...PHONE, ...change })).screen, null, JSON.stringify(change));
  }
  // Upside down is the same screen, and so is a browser that does not tell how it is held.
  assert.equal(deviceKey({ ...PHONE, orientation: 'portrait-secondary' }), key);
  assert.equal(typeof deviceKey({ ...PHONE, orientation: undefined }), 'string');
});

test('nothing to drop leaves the state as it is', () => {
  const first = firstInterface();
  assert.equal(screenFor(first, key), first);
});

test('the outline of the card runs over whole pixels, and never past the room there is', () => {
  const card = { width: 85.6, height: 53.98 };
  // Upright on a phone the short side counts: 2.5 x 53.98 = 134.95, 12 x 53.98 = 647.76.
  assert.deepEqual(cardWidths({ upright: true, room: 2000, card, screen: { least: 2.5, most: 12 } }), { side: 53.98, min: 135, max: 647 });
  assert.deepEqual(cardWidths({ upright: true, room: 380.6, card, screen: { least: 2.5, most: 12 } }), { side: 53.98, min: 135, max: 380 });
  // Lying on a laptop the long side: 2.5 x 85.6 = 214, 12 x 85.6 = 1027.2.
  assert.deepEqual(cardWidths({ upright: false, room: 2000, card, screen: { least: 2.5, most: 12 } }), { side: 85.6, min: 214, max: 1027 });
});
