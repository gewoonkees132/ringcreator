// What a small picture asks of the worker (design document, sections 28 to 30 and 34): which ring, with
// which details, and how fine. The drawing itself is judged by eye.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, loadScene } from './helpers/library.js';
import { firstDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { printPictures } from '../render/print.js';
import { createThumbs } from '../render/thumbs.js';

const library = loadLibrary();
const scene = loadScene();
const apply = (design, ...steps) => steps.reduce((now, [name, args]) => applyOperation(now, name, args, library).design, design);
const SPARKLE = { type: 'sparkle', where: 'between' };
const HAMMERED = { type: 'hammered', size: 1.25, where: 'between' };
const MATTE = { type: 'matte', where: 'between' };
const withDetails = (surface) => apply(firstDesign(library), ['setEdges', { edges: { type: 'bevel', width: 0.8 } }], ['setSurface', { surface }]);

/** The maker of small pictures, with a worker and a stage that only write down what they are asked for. */
function studio() {
  const asked = [];
  const slot = (key) => ({ key });
  const thumbs = createThumbs({
    library,
    scene,
    meshes: { mesh: async (key, ring, detail, cut) => { asked.push({ ring, detail, cut }); return {}; } },
    rig: { slots: [slot('a'), slot('b')], clear() {}, setMetal() {}, put() {}, place() {} },
    ready: async () => {},
    draw: async (job) => job(),
    paint: () => ({}),
    ratio: () => 2,
  });
  return { asked, thumbs };
}

test('the pictures of page 1 and the cards of the shapes show the plain band: no edge, no line and no pattern, but a fine surface', async () => {
  // Section 30: "Page 1 is the plain band." A pattern is a shape in the metal, as an edge is; matte is not.
  for (const [surface, expected] of [[SPARKLE, 'polished'], [HAMMERED, 'polished'], [MATTE, 'matte'], [{ type: 'polished' }, 'polished']]) {
    const design = withDetails(surface);
    const { asked, thumbs } = studio();
    await printPictures(thumbs, design, { pixelsPerMm: 20, pair: { width: 300, height: 200, ratio: 2 } }, scene, library);
    const print = asked.length;
    await thumbs.picture({ view: 'shapeCard', design, shape: 'flat', width: 104, height: 66 });
    assert.ok(print >= 6 && asked.length > print, `${asked.length} meshes`);
    for (const { ring } of asked) assert.deepEqual([ring.edges.type, ring.middle.type, ring.surface.type], ['none', 'none', expected], surface.type);
  }
});

test('a card shows what is on the ring; where the whole ring is on it, a pattern has the spacing for dragging', async () => {
  for (const surface of [SPARKLE, HAMMERED, MATTE]) {
    for (const view of ['detailCard', 'metalRow', 'designCard']) {
      const detail = surface === MATTE || view === 'detailCard' ? 'rest' : 'drag';
      const { asked, thumbs } = studio();
      await thumbs.picture({ view, design: withDetails(surface), width: 173, height: 72 });
      assert.ok(asked.length > 0);
      for (const one of asked) assert.deepEqual([one.ring.edges.type, one.ring.surface.type, one.detail], ['bevel', surface.type, detail], `${view}, ${surface.type}`);
    }
  }
});

test('a large picture has the spacing of the file, whatever is on the ring: the still for the next visit', async () => {
  const { asked, thumbs } = studio();
  await thumbs.picture({ view: 'details', design: withDetails(SPARKLE), layout: 'laptop', width: 800, height: 700, crop: true, maxWidth: 800, ratio: 2, keep: false });
  assert.deepEqual(asked.map(({ ring, detail }) => [ring.surface.type, detail]), [['sparkle', 'rest'], ['sparkle', 'rest']]);
});
