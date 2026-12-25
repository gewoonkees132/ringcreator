// library/scene.json: the values behind the approved pictures (design document, sections 9
// and 17). The first half checks that the file can be used; the second half is the
// document's own tables written out. When the owner tunes a number, the test that fails
// names it: change the expected value here with the document, and list it in
// docs/build-plan.md under "Starting values changed".

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, loadScene } from './helpers/library.js';

const scene = loadScene();
const { metals } = loadLibrary();

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isPoint = (v) => Array.isArray(v) && v.length === 3 && v.every(isNumber);
const isColour = (v) => typeof v === 'string' && /^#[0-9A-F]{6}$/.test(v);
const LAYOUTS = ['laptop', 'phone'];

// ── Valid ───────────────────────────────────────────────────────────────────

test('every metal has its tent, and every tent is used', () => {
  const named = Object.keys(scene.tents);
  for (const metal of metals) assert.ok(named.includes(metal.tent), `${metal.id}: no tent called ${metal.tent}`);
  for (const name of named) assert.ok(metals.some((metal) => metal.tent === name), `no metal uses the ${name} tent`);
});

test('every tent has a dome from the zenith to the nadir and a tint', () => {
  for (const [name, tent] of Object.entries(scene.tents)) {
    const at = tent.dome.map(([share]) => share);
    assert.equal(at[0], 0, `${name}: the dome starts at the zenith`);
    assert.equal(at.at(-1), 1, `${name}: the dome ends at the nadir`);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1], `${name}: the stops of the dome rise`);
    // render/tent.js passes at most eight stops to its shader.
    assert.ok(tent.dome.length >= 2 && tent.dome.length <= 8, name);
    for (const [, radiance] of tent.dome) assert.ok(isNumber(radiance) && radiance >= 0, name);
    assert.ok(at.includes(scene.tent.horizon), `${name}: the horizon is a stop, so the tint can start there`);
    assert.ok(isPoint(tent.tint) && tent.tint.every((part) => part >= 0 && part <= 1), name);
  }
});

test('every card has a place, a size and a radiance in every tent', () => {
  const ids = scene.tent.cards.map((card) => card.id);
  assert.equal(new Set(ids).size, ids.length, 'a card id occurs twice');
  for (const card of scene.tent.cards) {
    assert.ok(isPoint(card.centre), card.id);
    assert.ok(card.size.length === 2 && card.size.every((side) => isNumber(side) && side > 0), card.id);
    assert.equal(typeof card.tinted, 'boolean', card.id);
    assert.deepEqual(Object.keys(card.radiance), Object.keys(scene.tents), `${card.id}: a radiance per tent`);
    for (const radiance of Object.values(card.radiance)) assert.ok(isNumber(radiance) && radiance >= 0, card.id);
    // A card lies inside the dome, and not on the point it faces.
    const [x, y, z] = card.centre;
    assert.ok(Math.sqrt(x * x + y * y + z * z) < scene.tent.domeRadius, card.id);
    assert.notDeepEqual(card.centre, scene.tent.faces, card.id);
  }
  assert.ok(isPoint(scene.tent.faces));
  const { sigma, near, far } = scene.tent.bake;
  assert.ok(sigma >= 0 && near > 0 && far > scene.tent.domeRadius, 'the far plane lies beyond the dome');
});

test('the views give a number for both layouts wherever the layouts differ', () => {
  const { pair, cut, details } = scene.views;
  for (const values of [pair.gap, pair.margin, details.margin, cut.bandShare]) {
    assert.deepEqual(Object.keys(values), LAYOUTS);
    for (const value of Object.values(values)) assert.ok(isNumber(value) && value > 0);
  }
  for (const view of [pair, cut, scene.views.shapeCard, scene.views.detailCard]) assert.ok(view.fieldOfView > 0 && view.fieldOfView < 90);
  for (const margin of [...Object.values(pair.margin), ...Object.values(details.margin), scene.views.pairCard.margin, scene.views.metalRow.margin]) {
    assert.ok(margin >= 1, 'a margin under 1 would cut the rings off');
  }
});

test('shadows, the cut face, motion, quality and slots can be used', () => {
  const { shadows, cut, motion, quality, slots } = scene;
  assert.ok(isColour(shadows.colour) && isColour(cut.colour) && isColour(cut.hatch.colour) && isColour(cut.outline));
  for (const patch of [shadows.wide, shadows.contact]) {
    assert.ok(patch.along > 0 && patch.across > 0 && patch.opacity > 0 && patch.opacity <= 1);
  }
  assert.ok(shadows.falloff > 0 && cut.hatch.every > 0 && cut.hatch.opacity > 0 && cut.hatch.opacity <= 1);
  assert.ok(motion.elevation.min < motion.elevation.max && motion.zoom.min < 1 && motion.zoom.max > 1);
  assert.ok(quality.pixelRatio.least <= quality.pixelRatio.moving && quality.pixelRatio.moving <= quality.pixelRatio.rest);
  assert.ok(quality.slow.pause > quality.slow.over && quality.slow.drop > 0 && quality.slow.drop < 1 && Number.isInteger(quality.slow.frames) && Number.isInteger(quality.blend));
  for (const key of ['card', 'stripDesign', 'stripShape', 'metalRow', 'metalCard']) {
    assert.ok(slots[key].length === 2 && slots[key].every((side) => Number.isInteger(side) && side > 0), key);
  }
});

// ── The document's tables ───────────────────────────────────────────────────

test('section 17: the tent is turned into the environment map', () => {
  // "PMREMGenerator.fromScene(tent, 0.02, 0.1, 200); environment intensity 1, exposure 1"
  assert.deepEqual(scene.tent.bake, { sigma: 0.02, near: 0.1, far: 200 });
  assert.deepEqual(scene.renderer, { exposure: 1, environmentIntensity: 1 });
  // "Each card is a flat rectangle that faces the point (0, 1.5, 0)."
  assert.deepEqual(scene.tent.faces, [0, 1.5, 0]);
  // "a sphere of radius 60, seen from inside"
  assert.equal(scene.tent.domeRadius, 60);
});

test('section 17: the dome, by the angle from the zenith', () => {
  // "0.8 at the zenith, 0.7 at 42 %, 0.6 at the horizon (50 %), (0.6 + n) / 2 at 62 %, n at the
  // nadir, with straight lines between; n = 0.4 in the warm tent and 0.3 in the neutral one"
  // The mean is worked out in hundredths: in binary fractions (0.6 + 0.3) / 2 is not 0.45.
  const dome = (n) => [[0, 0.8], [0.42, 0.7], [0.5, 0.6], [0.62, (60 + 100 * n) / 200], [1, n]];
  assert.equal(scene.tent.horizon, 0.5);
  assert.deepEqual(scene.tents.warm.dome, dome(0.4));
  assert.deepEqual(scene.tents.neutral.dome, dome(0.3));
  assert.deepEqual(scene.tents.warm.dome[3], [0.62, 0.5]);
  assert.deepEqual(scene.tents.neutral.dome[3], [0.62, 0.45]);
  // "In the warm tent the dome below the horizon and the three dark parts are tinted (1, 0.80, 0.58)."
  assert.deepEqual(scene.tents.warm.tint, [1, 0.8, 0.58]);
  assert.deepEqual(scene.tents.neutral.tint, [1, 1, 1]);
});

test('section 17: the four soft boxes and the three dark cards', () => {
  const row = (id) => {
    const card = scene.tent.cards.find((c) => c.id === id);
    return [card.centre, card.size, card.radiance.warm, card.radiance.neutral, card.tinted];
  };
  assert.deepEqual(scene.tent.cards.map((card) => card.id),
    ['key', 'fill', 'top', 'back', 'dark-left', 'dark-right-back', 'dark-behind-camera']);
  assert.deepEqual(row('key'), [[-20, 26, 20], [30, 22], 6.5, 6.5, false]);
  assert.deepEqual(row('fill'), [[28, 12, 10], [16, 30], 2.73, 2.73, false]);
  assert.deepEqual(row('top'), [[0, 38, -4], [44, 9], 5.53, 5.53, false]);
  assert.deepEqual(row('back'), [[4, 16, -34], [46, 16], 3.25, 3.25, false]);
  assert.deepEqual(row('dark-left'), [[-34, 8, 0], [8, 44], 0.1, 0.02, true]);
  assert.deepEqual(row('dark-right-back'), [[33, 6, -16], [8, 36], 0.1, 0.02, true]);
  assert.deepEqual(row('dark-behind-camera'), [[0, -4, 34], [70, 7], 0.2, 0.04, true]);
});

test('section 17: camera and views', () => {
  const { views } = scene;
  // The pair: 34° towards each other, 2.4 mm apart (1.6 on a phone); 20°, 13° up; margin 1.2 (1.1).
  assert.deepEqual(views.pair, {
    turn: 34, gap: { laptop: 2.4, phone: 1.6 }, fieldOfView: 20, elevation: 13, margin: { laptop: 1.2, phone: 1.1 },
  });
  // Each ring: the chosen ring turned 34°; the other about 80 mm behind it and 30 mm to the left.
  assert.deepEqual(views.each, { turn: 34, behind: 80, left: 30 });
  // Cut open: 2°, 78° round to the side and 8° up; the band's width takes 36 % of the stage (44 %).
  // "Half of the ring kept, the cut faces at the top and the bottom": from three quarters of the circle, the bottom, to a quarter of the next round.
  assert.deepEqual(views.cut, { keep: [0.75, 1.25], fieldOfView: 2, round: 78, up: 8, bandShare: { laptop: 0.36, phone: 0.44 } });
  // Shape card: the standard shape at 5 mm wide; 20°, 74° round and 14° up; twice the band's width across.
  assert.deepEqual(views.shapeCard, { width: 5, fieldOfView: 20, round: 74, up: 14, bandWidthsAcross: 2, lines: views.shapeCard.lines });
  // The starting-design card of M1, as the pair, margin 1.22: still the picture in the dialog of a link and at the head of the sheet.
  // Metal row: ring A, turned 32°, margin 1.25.
  assert.deepEqual(views.pairCard, { margin: 1.22 });
  assert.deepEqual(views.metalRow, { turn: 32, margin: 1.25 });
});

test('section 34: the views of Details', () => {
  const { views } = scene;
  // "Details; Done with a detail: the pair, turned 62° and −62°; as the pair, 16° above the horizon, margin 1.12 (1.08 on a phone)"
  assert.deepEqual(views.details, { turn: 62, elevation: 16, margin: { laptop: 1.12, phone: 1.08 } });
  // "Starting-design card: the pair, turned 58° and −58°; as the pair, 16° above the horizon, margin 1.0". The margin is another
  // since phase 8a: closer by the rings are an eighth larger on the same card, and the camera looks a little lower, so that their shadows show.
  assert.deepEqual(views.designCard, { turn: 58, elevation: 16, margin: 0.88, lower: 0.04 });
  // "Card of a choice: one ring lying down, seen from outside; 20° up and 14° to the side, 12.5 mm of the band
  // in view". The angle of view is not given: it is that of the pair. Nor is where the camera looks:
  // halfway the band, but on one wider than 5 mm no higher than that, or no edge would be in view.
  assert.deepEqual(views.detailCard, { fieldOfView: 20, up: 20, round: -14, across: 12.5, down: 5.05, highest: 2.5 });
});

test('the cut face: the thickness of its lines, which the document does not give', () => {
  // In CSS pixels, read off the approved pictures 09 and 15.
  assert.deepEqual(scene.cut.line, { hatch: 1, outline: 1.25, apart: 4 });
  // In a shape card the lines are thinner than on the stage, and never as thin as nothing.
  assert.ok(scene.views.shapeCard.lines > 0 && scene.views.shapeCard.lines <= 1);
});

test('Real size: the numbers the document does not give', () => {
  // Section 17 says "one ring, from the front and from the side … parallel, level with the
  // ring", and no more. The room between the two pictures of a ring, between two rings and
  // round a picture for the sheet are read off the approved picture 13b; the pixels per
  // millimetre are those of a screen that was not set up: 96 to the inch.
  assert.deepEqual(scene.views.real, { gap: 4, between: 14, rows: 5, clear: 90, pad: 0.5, pixelsPerMm: 3.7795 });
});

test('section 17: the shadows and the cut face', () => {
  // "two dark patches (#1A1612) … opacity × exp(−4.2 r²) × (1 − r⁴)"; the wide one 2.3 × the
  // outside radius by 3.2 × the width at 20 %; the one at the contact point 0.9 by 1.5 at 42 %.
  assert.deepEqual(scene.shadows, {
    colour: '#1A1612', falloff: 4.2,
    wide: { along: 2.3, across: 3.2, opacity: 0.2 },
    contact: { along: 0.9, across: 1.5, opacity: 0.42 },
  });
  // "The cut colour #F6F4EF; hatching in drafting blue at 55 % opacity, at 45°, one line every 0.24 mm; a blue outline."
  assert.deepEqual(scene.cut, {
    colour: '#F6F4EF', hatch: { colour: '#2F4A78', opacity: 0.55, angle: 45, every: 0.24 }, outline: '#2F4A78', line: scene.cut.line,
  });
});

test('section 9: moving between views, turning, zoom and the idle sway', () => {
  assert.deepEqual(scene.motion, {
    viewChange: 0.4, // "A move between views takes about 0.4 s."
    cutReturn: 1.5, // "By a shape or size control it returns 1.5 s after release"
    elevation: { min: 5, max: 60 }, // "between 5° and 60° above the floor"
    zoom: { min: 0.6, max: 2.5 }, // "between 0.6 and 2.5 times"
    keyStep: 10, // "in steps of 10°"
    // The document gives no number for these: how far a drag across the whole picture
    // turns and raises, how much one notch of the wheel zooms, how long after a wheel or a
    // key the picture counts as at rest, and what counts as a tap and as a double tap.
    turnPerWidth: 180,
    raisePerHeight: 90,
    zoomPerNotch: 1.1,
    restAfter: 0.15,
    tap: { move: 6, time: 0.4, double: 0.35 },
    idle: { after: 6, sway: 8, period: 12, stopAfter: 60 }, // "after 6 s of rest, the pair sways 8° each way, once in 12 s … after 60 s"
    lostWait: 5, // section 8: "if it is not back within 5 s"
  });
});

test('section 17: the quality ramp and the picture slots', () => {
  // "The pixel ratio is the device's, at most 2. While moving it is at most 1.5 …; when the last
  // ten frames took more than 20 ms each on average, it drops by a quarter, to 1 at the least.
  // … then 8 slightly shifted frames blended." The document gives no `pause`: a frame that comes
  // more than 250 ms after the one before it was waiting for a hand, not for the graphics card.
  assert.deepEqual(scene.quality, {
    pixelRatio: { rest: 2, moving: 1.5, least: 1 }, slow: { frames: 10, over: 20, drop: 0.25, pause: 250 }, blend: 8,
  });
  // "Cards in the panel: about 173 × 72 px. Film-strip cards on a phone: 128 × 70 px for starting
  // designs and 104 × 66 px for shapes. Metal rows: 78 × 70 px. The five metal cards on a phone:
  // about 61 × 46 px"; "times the pixel ratio (at most 2)"; section 18: "the still at most 800 px wide".
  // The document gives no number for how many pictures are "kept by content": `kept` is a starting value.
  assert.deepEqual(scene.slots, {
    pixelRatio: 2, card: [173, 72], stripDesign: [128, 70], stripShape: [104, 66], metalRow: [78, 70], metalCard: [61, 46], still: 800, kept: 80,
  });
});
