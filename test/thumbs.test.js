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
const withDetails = (surface) => apply(firstDesign(library), ['setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } }], ['setSurface', { surface }]);

/** A stand-in for a canvas that knows what it shows: the picture that was made on it, or the one of the canvas that was drawn on it. */
function sheet(shows = null) {
  const canvas = { shows, cloneNode: () => sheet(), getContext: () => ({ drawImage: (from) => { canvas.shows = from.shows; } }) };
  return canvas;
}

/**
 * The maker of small pictures, with a worker and a stage that only write down what they are asked for. Each picture it makes has a
 * number. What it draws while `isAway` says so comes to nothing.
 */
function studio(ready = async () => {}, isAway = () => false) {
  const asked = [];
  const made = [];
  const slot = (key) => ({ key });
  const thumbs = createThumbs({
    library,
    scene,
    meshes: { mesh: async (key, ring, detail, cut) => { asked.push({ ring, detail, cut }); return {}; } },
    rig: { slots: [slot('a'), slot('b')], clear() {}, setMetal() {}, put() {}, place() {} },
    ready,
    draw: async (job) => job(),
    paint: () => { if (isAway()) return null; made.push(made.length + 1); return sheet(made.length); },
    ratio: () => 2,
  });
  return { asked, made, thumbs };
}

const PRINT = { pixelsPerMm: 20, pair: { width: 300, height: 200, ratio: 2 }, options: { width: 430, height: 220, ratio: 2 } };
/** What the sheet asks for: the pictures it gets, the rings of every mesh, and the requests themselves. */
async function printed(design) {
  const { asked, thumbs } = studio();
  const requests = [];
  const picture = (request) => { requests.push(request); return thumbs.picture(request); };
  return { made: await printPictures({ picture }, design, PRINT, scene, library), asked, requests };
}
const details = ({ edges, middle, surface }) => [edges.type, middle.type, surface.type];
const isPlain = ({ ring }) => details(ring).join() === 'none,none,polished';

test('page 1 shows the plain bands, and with a page 2 they are polished: a picture of each ring from two sides, and the pair', async () => {
  // Section 30: "its pictures and drawings show both bands plain and polished". A pair of matte rings has one page, and is matte on it.
  const matte = apply(firstDesign(library), ['setSurface', { surface: MATTE }]);
  for (const [design, surface, isTwo] of [[firstDesign(library), 'polished', false], [matte, 'matte', false], [withDetails(MATTE), 'polished', true], [withDetails(SPARKLE), 'polished', true]]) {
    const { made, asked } = await printed(design);
    assert.equal(made.rings.length, 2);
    assert.ok(made.pair && made.rings.every(({ front, side }) => front.canvas && side.canvas));
    assert.equal(made.options === null, !isTwo);
    // From the front and from the side one ring each, and the pair of the head.
    assert.ok(asked.length >= 6);
    for (const { ring } of asked.slice(0, isTwo ? -2 : undefined)) assert.deepEqual(details(ring), ['none', 'none', surface]);
  }
});

test('page 2 has the pair twice, as on Details: plain and polished, and with everything that is built', async () => {
  for (const surface of [MATTE, HAMMERED, SPARKLE]) {
    // Beads have no room on 2.9 mm: ring B shows what is built, never what is left off.
    const design = apply(withDetails(surface), ['overrideRing', { ring: 1, property: 'width', value: 2.9 }], ['overrideRing', { ring: 1, property: 'edges', value: { type: 'beads', size: 0.5 } }]);
    const { made, asked } = await printed(design);
    assert.equal(made.options.length, 2);
    const [plain, withThem] = [asked.slice(-4, -2), asked.slice(-2)];
    assert.ok(plain.every(isPlain));
    assert.deepEqual(withThem.map(({ ring }) => details(ring)), [['bevel', 'none', surface.type], ['none', 'none', surface.type]]);
    // Large pictures: the points lie as close as in the file.
    for (const { detail, cut } of asked.slice(-4)) assert.deepEqual([detail, cut], ['rest', undefined]);
  }
});

test('at the head of page 1 the pair stands as on the stage, not turned as on a card of Start; page 2 has it as on Details', async () => {
  // Section 34 turns the pair 58° for a starting-design card and nowhere else.
  for (const [design, views] of [[firstDesign(library), ['pairCard']], [withDetails(MATTE), ['pairCard', 'optionPair', 'optionPair']]]) {
    const { requests } = await printed(design);
    assert.deepEqual(requests.map(({ view }) => view).filter((view) => view.toLowerCase().includes('pair') || view === 'designCard'), views);
  }
});

test('the pictures of the sheet are its own: it gives them a place and a size, so none of them is kept for a card', async () => {
  for (const design of [firstDesign(library), withDetails(MATTE)]) {
    const { requests } = await printed(design);
    assert.ok(requests.length >= 5 && requests.every(({ keep }) => keep === false));
  }
});

test('a kept picture comes back for the same request only: with its details, plain and polished are three', async () => {
  const { made, thumbs } = studio();
  const ask = async (more) => (await thumbs.picture({ view: 'pairCard', design: withDetails(MATTE), width: 173, height: 72, ...more })).canvas.shows;
  assert.deepEqual([await ask(), await ask({ bare: 'plain' }), await ask({ bare: 'polished' })], [1, 2, 3]);
  assert.deepEqual([await ask({ bare: 'plain' }), await ask()], [2, 1]);
  assert.equal(made.length, 3);
});

test('whoever asks for a picture gets a canvas of their own, and the picture is made once', async () => {
  // "None" of Edges, "Nothing" of Middle and "Polished" of Surface show one and the same ring (section 26), and the metals stand on Metal
  // and on Each ring (section 3.5). A canvas stands in the page once: put in a second place, it leaves the first one empty.
  const { made, thumbs } = studio();
  const ask = async () => (await thumbs.picture({ view: 'detailCard', design: firstDesign(library), width: 106, height: 48 })).canvas;
  // Two ask while it is being made, and two when it is there.
  const places = [...await Promise.all([ask(), ask()]), await ask(), await ask()];
  assert.equal(new Set(places).size, 4);
  assert.deepEqual(places.map(({ shows }) => shows), [1, 1, 1, 1]);
  // What one of them does with it changes nothing for who asks next.
  places[0].shows = 'something else';
  assert.equal((await ask()).shows, 1);
  assert.equal(made.length, 1);
});

test('a picture that failed is made again for who asks next, and one that is made anew is not kept', async () => {
  let isBroken = true;
  const { made, thumbs } = studio(async () => { if (isBroken) throw new Error('no grain'); });
  const ask = async (more) => (await thumbs.picture({ view: 'detailCard', design: firstDesign(library), width: 106, height: 48, ...more })).canvas.shows;
  // Everyone who waits for it hears that it failed.
  assert.deepEqual((await Promise.allSettled([ask(), ask()])).map(({ status }) => status), ['rejected', 'rejected']);
  isBroken = false;
  assert.deepEqual([await ask(), await ask({ keep: false }), await ask()], [1, 2, 1]);
  assert.equal(made.length, 2);
});

test('once the 3D is back nothing that was kept is given again: a picture is made anew, once', async () => {
  // Section 17, "Lost context": "the picture is redrawn". A canvas of before can be empty by then: it lived on the graphics card too.
  const { made, thumbs } = studio();
  const ask = async () => (await thumbs.picture({ view: 'metalRow', design: firstDesign(library), width: 84, height: 56 })).canvas.shows;
  assert.deepEqual([await ask(), await ask()], [1, 1]);
  thumbs.forget();
  assert.deepEqual([await ask(), await ask()], [2, 2]);
  assert.equal(made.length, 2);
});

test('nobody gets a picture that was drawn while the 3D was away: it is drawn again, and the ones after it wait', async () => {
  // The page hears a moment later that the 3D is gone. What it draws in that moment is empty.
  let away = 3;
  const { made, thumbs } = studio(undefined, () => { away -= 1; return away >= 0; });
  const ask = async (width, more) => (await thumbs.picture({ view: 'metalRow', design: firstDesign(library), width, height: 56, ...more })).canvas.shows;
  assert.deepEqual(await Promise.all([ask(84), ask(84), ask(85), ask(84, { keep: false })]), [1, 1, 2, 3]);
  assert.equal(made.length, 3);
});

test('the cards of the shapes show the plain band, without a pattern but with a fine surface', async () => {
  // A pattern is a shape in the metal, as an edge is; matte is not.
  for (const [surface, expected] of [[SPARKLE, 'polished'], [HAMMERED, 'polished'], [MATTE, 'matte'], [{ type: 'polished' }, 'polished']]) {
    const { asked, thumbs } = studio();
    await thumbs.picture({ view: 'shapeCard', design: withDetails(surface), shape: 'flat', width: 104, height: 66 });
    assert.ok(asked.length > 0);
    for (const { ring } of asked) assert.deepEqual(details(ring), ['none', 'none', expected], surface.type);
  }
});

test('a card shows what is on the ring; where the whole ring is on it, beads and a pattern have the spacing for dragging', async () => {
  const [bevel, beads] = [{ type: 'bevel', width: 0.8, depth: 0.6 }, { type: 'beads', size: 0.5 }];
  for (const [edges, surface] of [[bevel, SPARKLE], [bevel, HAMMERED], [bevel, MATTE], [beads, MATTE]]) {
    for (const view of ['detailCard', 'metalRow', 'designCard', 'pairCard']) {
      const detail = (edges === bevel && surface === MATTE) || view === 'detailCard' ? 'rest' : 'drag';
      const { asked, thumbs } = studio();
      await thumbs.picture({ view, design: apply(withDetails(surface), ['setEdges', { edges }]), width: 173, height: 72 });
      assert.ok(asked.length > 0);
      for (const one of asked) assert.deepEqual([one.ring.edges.type, one.ring.surface.type, one.detail], [edges.type, surface.type, detail], `${view}, ${edges.type}, ${surface.type}`);
    }
  }
});

test('a large picture has the spacing of the file, whatever is on the ring: the still for the next visit', async () => {
  const { asked, thumbs } = studio();
  await thumbs.picture({ view: 'details', design: withDetails(SPARKLE), layout: 'laptop', width: 800, height: 700, crop: true, maxWidth: 800, ratio: 2, keep: false });
  assert.deepEqual(asked.map(({ ring, detail }) => [ring.surface.type, detail]), [['sparkle', 'rest'], ['sparkle', 'rest']]);
});
