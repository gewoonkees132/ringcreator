// The small stage of the Ring guide and what a page does around it (docs/design/ring-guide.md, section 9). three.js
// builds its objects without a graphics card, so all that is not drawing is tested here: where things stand, what the
// camera holds, how a picture goes over into the next. `shots` proves the rest in a browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary, loadScene } from './helpers/library.js';
import { mayStart, nearest, positionsOf, written } from '../guide/page.js';
import { cameraFor, createWorld, stepsOf } from '../guide/scene.js';
import * as three from '../vendor/three-r188/three.module.js';

const library = loadLibrary();
const settings = loadScene();
const world = () => createWorld(library, settings);
const near = (one, other, least = 1e-6) => assert.ok(one.length === other.length && one.every((value, k) => Math.abs(value - other[k]) <= least), `${one} is not ${other}`);

// ── The parts of a ring ─────────────────────────────────────────────────────

test('a share of a ring runs clockwise from the top, and the steps of the mesh run the other way from the right', () => {
  // The mesh begins at the right of a standing ring and goes up: a quarter of its 400 steps further is the top.
  assert.deepEqual(stepsOf([0.25, 0.75], 400), [[[0, 100]], [[100, 400]]], 'the first quarter goes from the top to the right');
  // 58.5 % of 400 steps are 234: from the top (100) down to the right (0), and 134 more, from 400 down to 266.
  assert.deepEqual(stepsOf([0.585, 0.415], 400), [[[266, 400], [0, 100]], [[100, 266]]]);
  assert.deepEqual(stepsOf([0.5, 0, 0.5], 400), [[[300, 400], [0, 100]], [], [[100, 300]]], 'a part of nothing takes nothing');
  assert.deepEqual(stepsOf([1], 400), [[[100, 400], [0, 100]]]);
});

test('the parts of a ring are drawn in their own material, and together they are the whole ring', () => {
  const { stage } = world();
  const ring = stage.ring({ metal: 'gold-yellow-14k' });
  const [gold, grey] = [stage.metal('gold-yellow-14k'), stage.plain('#A2A19F')];
  ring.parts([{ share: 0.585, material: gold }, { share: 0.415, material: grey }]);
  const [mesh] = meshesOf(ring);
  assert.deepEqual(mesh.material, [gold, grey]);
  const { groups, index } = mesh.geometry;
  const drawn = [0, 1].map((part) => groups.filter((group) => group.materialIndex === part).reduce((sum, { count }) => sum + count, 0));
  assert.equal(drawn[0] + drawn[1], index.count);
  assert.equal(drawn[0] / index.count, 0.585, 'to the step: a step is a quarter of a percent');
  // Every point of the grey part lies in the last 41.5 % of the circle, clockwise from the top.
  const position = mesh.geometry.getAttribute('position');
  for (const { start, count } of groups.filter((group) => group.materialIndex === 1)) {
    for (let k = start; k < start + count; k += 1) {
      const turn = Math.atan2(position.getX(index.getX(k)), position.getY(index.getX(k))) / (2 * Math.PI);
      const share = turn < -1e-9 ? turn + 1 : turn;
      assert.ok(share >= 0.585 - 1e-6 || Math.abs(share) < 1e-6, `a grey point at ${share}`);
    }
  }
  ring.parts(null);
  assert.equal(meshesOf(ring)[0].material, gold, 'and it is one piece again');
});

test('parts that do not add up to a ring are refused, with the reason', () => {
  const { stage } = world();
  const material = stage.plain('#808080');
  assert.throws(() => stage.ring().parts([{ share: 0.5, material }]), /add up to 1, not to 0\.5/);
  assert.throws(() => stage.ring({ design: 'hammered' }).parts([{ share: 1, material }]), /hammering/);
  assert.throws(() => stage.ring({ open: [0, 0.5] }).parts([{ share: 1, material }]), /cut open or in parts, not both/);
  assert.throws(() => stage.ring().parts([{ share: 1, material }]).set({ open: [0, 0.5] }), /cut open or in parts, not both/);
});

/** The meshes of a ring, without its shadow. */
function meshesOf(ring) {
  const found = [];
  ring.body.traverse((object) => { if (object.isMesh && object.visible && object.geometry.getAttribute('normal') && object.geometry.index?.count > 100) found.push(object); });
  return found;
}

// ── The shape of a ring ─────────────────────────────────────────────────────

test('a ring is that of a starting design of the app, and its thickness follows the rule of the app', () => {
  const { stage } = world();
  // library/designs.json: Classic is a court ring of 4 × 1.7 mm. The first of the average sizes is 17.5 mm.
  const { shape } = stage.ring();
  assert.deepEqual([shape.profile.type, shape.width, shape.thickness, shape.diameter], ['court', 4, 1.7, 17.5]);
  // Court: 1.3 mm and 0.1 mm for each millimetre of its width, and at least 1.5 mm.
  assert.equal(stage.ring({ width: 6 }).shape.thickness, 1.9);
  assert.equal(stage.ring({ width: 1.5 }).shape.thickness, 1.5);
  assert.equal(stage.ring({ width: 6, thickness: 2.4 }).shape.thickness, 2.4, 'a scene can say it itself');
  // Flat: 1.4 mm and 0.05 mm for each millimetre: 1.65 for 5 mm, half up to 1.7.
  assert.equal(stage.ring({ profile: 'flat', width: 5 }).shape.thickness, 1.7);
  const edge = stage.ring({ design: 'edge', diameter: 20 });
  assert.deepEqual([edge.shape.width, edge.shape.thickness, edge.shape.edges.type, edge.shape.diameter], [5, 1.8, 'bevel', 20]);
  assert.equal(edge.set({ width: 3 }).shape.width, 3, 'and it can change');
  assert.equal(edge.shape.diameter, 20, 'without losing the rest');
});

test('a scene names a choice with what it wants of it, and the rest is as the app starts with it', () => {
  const { stage } = world();
  // Section 27 of the design of the app: a bevel starts 0.8 wide and 0.6 deep, a step lowered and 0.35 deep, a groove 0.5 deep in the middle.
  const { shape } = stage.ring({ profile: 'flat', width: 5, edges: { type: 'bevel', width: 1.1 }, middle: { type: 'groove', depth: 0.3 }, surface: { type: 'matte' } });
  assert.deepEqual([shape.edges, shape.middle, shape.surface], [{ type: 'bevel', width: 1.1, depth: 0.6 }, { type: 'groove', width: 0.5, depth: 0.3, place: 0.5 }, { type: 'matte', where: 'between' }]);
  assert.deepEqual(stage.ring({ edges: { type: 'step' } }).shape.edges, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 });
});

test('rings of one shape share one mesh, and a mesh that no ring has any more is let go', () => {
  const { stage } = world();
  const [one, two] = [stage.ring({ width: 5 }), stage.ring({ width: 5, metal: 'platinum-950' })];
  const [first] = meshesOf(one);
  assert.equal(first.geometry, meshesOf(two)[0].geometry);
  let gone = 0;
  first.geometry.addEventListener('dispose', () => { gone += 1; });
  one.set({ width: 6 });
  assert.equal(gone, 0, 'the other ring still has it');
  two.set({ width: 6 });
  assert.equal(gone, 1);
});

test('a metal is drawn as the app draws it', () => {
  const { stage } = world();
  const { colour } = library.metals.find((metal) => metal.id === 'gold-rose-14k');
  assert.deepEqual(stage.metal('gold-rose-14k').color.toArray(), colour);
  assert.equal(stage.metal('gold-rose-14k', 'matte').roughness, library.finishes.find((finish) => finish.id === 'matte').roughness);
  assert.equal(stage.metal('gold-rose-14k'), stage.metal('gold-rose-14k'), 'the same one every time');
  assert.equal(stage.plain('#A2A19F').metalness, 0);
  assert.throws(() => stage.metal('gold-pink-9k'), /gold-pink-9k/);
});

test('a metal that the app has no rings of, such as copper, goes by its colour', () => {
  const { stage, setMaps } = world();
  const copper = stage.metal('#E09070');
  // The colour is written in sRGB and drawn in linear light: 0xE0 is 224, and ((224 / 255 + 0.055) / 1.055) ^ 2.4 = 0.745.
  near(copper.color.toArray(), [0xE0, 0x90, 0x70].map((value) => ((value / 255 + 0.055) / 1.055) ** 2.4), 1e-3);
  assert.ok(Math.abs(copper.color.r - 0.745) < 1e-3);
  assert.equal(copper.metalness, 1);
  assert.equal(stage.metal('#E09070'), copper, 'the same one every time');
  assert.equal(stage.metal('#E09070', 'matte').roughness, library.finishes.find((finish) => finish.id === 'matte').roughness, 'with every surface of the app');
  assert.equal(meshesOf(stage.ring({ metal: '#E09070' }))[0].material, copper, 'and for a whole ring too');
  // It stands in the light of the tent, like the others, also when that comes later.
  const warm = new three.Texture();
  setMaps({ warm, neutral: new three.Texture() });
  assert.equal(copper.envMap, warm);
  assert.equal(library.metals.length, 8, 'the app itself does not get it');
  for (const wrong of ['#E0907', 'copper', '#copper']) assert.throws(() => stage.metal(wrong), /no metal/);
});

test('the sizes are those of the app', () => {
  const { stage } = world();
  // An inside of 17.5 mm is 54.98 mm round. In the United States (17.5 / 25.4 − 0.458) / 0.032 = 7.22, to the nearest quarter.
  assert.deepEqual(['nl', 'eu', 'us'].map((system) => stage.size(17.5, system)), ['17,5', '55', '7¼']);
});

// ── Where things stand ──────────────────────────────────────────────────────

test('a ring stands on the floor, and says where a point on it is', () => {
  const { stage } = world();
  // Inside 18 mm and 2 mm thick: 11 mm from the middle to the outside.
  const ring = stage.ring({ diameter: 18, thickness: 2, width: 4 });
  near(ring.middle(), [0, 11, 0]);
  near(ring.at(0), [0, 22, 0], 1e-6);
  near(ring.at(0.25), [11, 11, 0], 1e-6);
  near(ring.at(0.5), [0, 0, 0], 1e-6);
  near(ring.at(0.75, { out: 2 }), [-13, 11, 0]);
  near(ring.at(0.25, { out: -2 }), [9, 11, 0], 1e-6);
  near(ring.at(0, { along: 1 }), [0, 22, 2], 1e-6);
  ring.body.position.set(30, 0, -5);
  ring.body.rotation.y = Math.PI / 2;
  // A quarter turn: what was at the right stands at the back, and the front looks to the right.
  near(ring.at(0.25), [30, 11, -16]);
  near(ring.at(0, { along: 1 }), [32, 22, -5]);
  // The points of its mesh say the same.
  stage.world.updateMatrixWorld();
  const box = new three.Box3().setFromObject(meshesOf(ring)[0]);
  near(box.min.toArray(), [28, 0, -16], 0.01);
  near(box.max.toArray(), [32, 22, 6], 0.01);
});

test('a ring can be shown cut open: only the part that is kept, with its cut faces', () => {
  const { stage } = world();
  const ring = stage.ring({ open: [0, 0.5] });
  const [mesh] = meshesOf(ring);
  const position = mesh.geometry.getAttribute('position');
  let least = Infinity;
  for (let k = 0; k < position.count; k += 1) least = Math.min(least, position.getX(k));
  assert.ok(least > -1e-6, 'the half on the right, from the top clockwise');
  assert.equal(ring.body.getObjectByName('faces').visible, true);
  ring.set({ open: null });
  assert.equal(ring.body.getObjectByName('faces').visible, false);
});

// ── A line ──────────────────────────────────────────────────────────────────

test('a line is a ribbon along its points, two corners to each', () => {
  const { stage } = world();
  const line = stage.line([[0, 0, 0], [10, 0, 0], [10, 5, 0]]);
  const { geometry } = line.body;
  assert.equal(geometry.getAttribute('position').count, 6);
  assert.equal(geometry.index.count, 12, 'two triangles for each of its two parts');
  assert.deepEqual([...geometry.getAttribute('side').array], [1, -1, 1, -1, 1, -1]);
  const three3 = (name, k) => [0, 1, 2].map((axis) => geometry.getAttribute(name).array[3 * k + axis]);
  assert.deepEqual([three3('before', 2), three3('position', 2), three3('after', 2)], [[0, 0, 0], [10, 0, 0], [10, 5, 0]]);
  assert.deepEqual([three3('before', 0), three3('after', 5)], [[0, 0, 0], [10, 5, 0]], 'at its ends it looks along its only part');
  line.through([[0, 0, 0], [0, 7, 0]]);
  assert.equal(geometry.getAttribute('position').count, 4);
  assert.throws(() => line.through([[0, 0, 0]]), /two points/);
});

// ── The camera ──────────────────────────────────────────────────────────────

const ROOM = { top: 0, right: 0, bottom: 0, left: 0 };

/** Where the camera of this view shows a point: -1 to 1 across and up. */
function seen(view, lens, aspect, point) {
  const camera = new three.PerspectiveCamera(lens, aspect, 1, 10_000);
  camera.position.set(...view.position);
  camera.lookAt(...view.position.map((value, k) => value - view.away[k]));
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  return new three.Vector3(...point).project(camera).toArray().slice(0, 2);
}

test('from straight ahead the camera stands where a flat thing just fills the picture', () => {
  // 20 mm high under a lens of 90 degrees: tan 45° = 1, so 10 mm away. In a square picture it is as wide as it is high.
  const square = [[-10, 0, 0], [10, 0, 0], [-10, 20, 0], [10, 20, 0]];
  const view = cameraFor(square, { up: 0, round: 0, lens: 90, room: ROOM }, 1);
  near(view.position, [0, 10, 10]);
  near(view.away, [0, 0, 1]);
  // Twice as wide as it is high: the height still decides. Half as wide: the width does, and it stands twice as far.
  near(cameraFor(square, { up: 0, round: 0, lens: 90, room: ROOM }, 2).position, [0, 10, 10]);
  near(cameraFor(square, { up: 0, round: 0, lens: 90, room: ROOM }, 0.5).position, [0, 10, 20]);
});

test('room at a side moves the picture away from that side', () => {
  const square = [[-10, 0, 0], [10, 0, 0], [-10, 20, 0], [10, 20, 0]];
  // A fifth stays free at the right: the 20 mm take 0.8 of the width, so 25 mm are in view at 12.5 mm. The left side lies at
  // -10, so the middle of the picture lies at 2.5.
  near(cameraFor(square, { up: 0, round: 0, lens: 90, room: { ...ROOM, right: 0.2 } }, 1).position, [2.5, 10, 12.5]);
});

test('from any side everything stays in view, and touches the picture on two sides', () => {
  const points = [[-20, 0, -8], [18, 0, 9], [-20, 22, 6], [25, 20, -3], [3, 31, 2], [0, 0, 14]];
  for (const [up, round, aspect] of [[13, 0, 1.75], [30, 40, 1.75], [5, -70, 0.8], [60, 10, 3]]) {
    const view = cameraFor(points, { up, round, lens: 20, room: ROOM }, aspect);
    const places = points.map((point) => seen(view, 20, aspect, point));
    const [across, high] = [0, 1].map((k) => [Math.min(...places.map((place) => place[k])), Math.max(...places.map((place) => place[k]))]);
    for (const [low, top] of [across, high]) assert.ok(low >= -1 - 1e-6 && top <= 1 + 1e-6, `${up} ${round} ${aspect}: ${low} to ${top}`);
    const full = [across, high].some(([low, top]) => Math.abs(low + 1) < 1e-6 && Math.abs(top - 1) < 1e-6);
    assert.ok(full, `${up} ${round} ${aspect}: it could stand nearer: ${across} and ${high}`);
  }
});

test('the camera holds what stands there in every position, so that it stands still', () => {
  const own = world();
  const [small, large] = [15, 24].map((diameter) => own.stage.ring({ diameter, shadow: false }));
  own.stage.look({ up: 0, room: 0.05 });
  const show = (position) => { small.body.visible = position === 'small'; large.body.visible = position === 'large'; };
  own.hold(['small', 'large'], show);
  show('small');
  const first = own.aim(1.75).position;
  show('large');
  near(own.aim(1.75).position, first);
  // 24 mm inside and twice 1.7 mm: 27.4 mm high, in 0.9 of the picture, under a lens of 20 degrees. The front of the band is 2 mm nearer.
  near([first[2]], [27.4 / 0.9 / (2 * Math.tan(Math.PI / 18)) + 2], 0.001);
});

test('to find what the camera has to hold, a slider goes by all its steps with light meshes, and the picture after that has the fine one', () => {
  const own = world();
  const ring = own.stage.ring();
  const points = () => meshesOf(ring)[0].geometry.getAttribute('position').count;
  const fine = points();
  const passed = [];
  const show = (width) => { ring.set({ width }); passed.push(points() < fine / 2); };
  own.hold([4.5, 5, 5.5], show);
  assert.deepEqual(passed, [true, true, true]);
  own.put(() => show(5));
  assert.equal(points(), fine);
});

test('a scene can say itself what has to stay in view', () => {
  const own = world();
  own.stage.ring();
  own.stage.look({ up: 0, lens: 90, room: 0, hold: [[-10, 0, 0], [10, 20, 0]] });
  own.hold([], () => {});
  near(own.aim(1).position, [0, 10, 10]);
});

// ── The labels ──────────────────────────────────────────────────────────────

test('a label stands at its point in the picture, as a share of its width and its height', () => {
  const own = world();
  own.stage.look({ up: 0, lens: 90, room: 0, hold: [[-10, 0, 0], [10, 20, 0]] });
  own.hold([], () => {});
  own.aim(1);
  assert.deepEqual(own.places([{ name: 'middle', at: [0, 10, 0] }, { name: 'corner', at: [10, 20, 0], side: 'left', value: 58.5, unit: '%' }, { name: 'away', at: null }])
    .map(({ x, y, ...label }) => ({ ...label, x: x === null ? null : Math.round(x * 1e6) / 1e6 + 0, y: y === null ? null : Math.round(y * 1e6) / 1e6 + 0 })), [
    { name: 'middle', x: 0.5, y: 0.5 },
    { name: 'corner', side: 'left', value: 58.5, unit: '%', x: 1, y: 0 },
    { name: 'away', x: null, y: null },
  ]);
});

// ── From one position to the next ───────────────────────────────────────────

test('what moved goes from where it was to where it belongs, and ends there to the last digit', () => {
  const own = world();
  const ring = own.stage.ring();
  const before = own.stateOf();
  ring.body.position.set(10, 0, 0);
  ring.body.rotation.y = 1;
  const way = own.wayFrom(before);
  assert.equal(way.fades, false, 'nothing else changed');
  way.go(0);
  assert.equal(ring.body.position.x, 0);
  way.go(0.5);
  near([ring.body.position.x, ring.body.rotation.y], [5, 0.5], 1e-9);
  way.go(1);
  assert.equal(ring.body.position.x, 10);
  near([ring.body.rotation.y], [1], 1e-12);
});

test('what changes without moving fades, and what stays as it was does nothing', () => {
  const own = world();
  const ring = own.stage.ring();
  const wayAfter = (change) => { const before = own.stateOf(); change(); return own.wayFrom(before); };
  assert.equal(wayAfter(() => {}), null);
  assert.deepEqual([wayAfter(() => ring.set({ metal: 'platinum-950' }))].map(({ fades, moves }) => [fades, moves]), [[true, false]]);
  assert.equal(wayAfter(() => ring.set({ width: 6 })).fades, true);
  assert.equal(wayAfter(() => { ring.body.visible = false; }).fades, true);
  assert.equal(wayAfter(() => { ring.body.position.x = 3; }), null, 'what is not there needs no way');
  assert.deepEqual([wayAfter(() => { ring.body.visible = true; ring.body.position.x = 9; })].map(({ fades, moves }) => [fades, moves]), [[true, true]], 'a ring that appears comes from where it was');
});

test('a lighter mesh while the hand holds the slider, and the fine one when it lets go', () => {
  const own = world();
  const ring = own.stage.ring();
  const points = () => meshesOf(ring)[0].geometry.getAttribute('position').count;
  const fine = points();
  own.put(() => ring.set({ width: 5 }), true);
  assert.ok(points() < fine / 2);
  own.put(() => {});
  assert.equal(points(), fine, 'also when nothing else changes');
  assert.ok(meshesOf(own.stage.ring({ fine: false }))[0].geometry.getAttribute('position').count < fine / 2, 'and a ring that stands far away has the light one always');
});

// ── What a page decides ─────────────────────────────────────────────────────

const browser = ({ webgl = true, saveData = false, reduced = false, connection = true } = {}) => ({
  ...(webgl ? { WebGL2RenderingContext: class {} } : {}),
  navigator: connection ? { connection: { saveData } } : {},
  matchMedia: (query) => ({ matches: reduced && query === '(prefers-reduced-data: reduce)' }),
});

test('the scene starts only in a browser that has WebGL 2 and asks for no saving of data', () => {
  assert.equal(mayStart(browser()), true);
  assert.equal(mayStart(browser({ connection: false })), true, 'most browsers say nothing about it');
  assert.equal(mayStart(browser({ webgl: false })), false);
  assert.equal(mayStart(browser({ saveData: true })), false);
  assert.equal(mayStart(browser({ reduced: true })), false);
});

test('a scene is ready for every position of its control: on a slider that is every step, and the first is where it starts', () => {
  assert.deepEqual(positionsOf({ control: 'steps' }, ['tube', 'blank', 'ring']), { all: ['tube', 'blank', 'ring'], shown: ['tube', 'blank', 'ring'], first: 'tube' });
  assert.deepEqual(positionsOf({ control: 'slider', min: 1.5, max: 4, step: 0.5, start: 2.5 }, ['3.5']), { all: [1.5, 2, 2.5, 3, 3.5, 4], shown: [1.5, 2.5, 3.5, 4], first: 2.5 });
  // To look at: both ends, the marks and the start, each once.
  assert.deepEqual(positionsOf({ control: 'slider', min: 14, max: 23, step: 0.25, start: 20 }, ['20', '14']).shown, [14, 20, 23]);
  // 1.5 and three times 0.1 is 1.8000000000000003 for a computer, and 1.8 on the slider.
  assert.deepEqual(positionsOf({ control: 'slider', min: 1.5, max: 2, step: 0.1, start: 1.5 }, ['1.8']).all, [1.5, 1.6, 1.7, 1.8, 1.9, 2]);
});

test('on a slider the sentence is that of the nearest mark', () => {
  assert.equal(nearest([17.5, 20], 14), 17.5);
  assert.equal(nearest([17.5, 20], 18.7), 17.5);
  assert.equal(nearest([17.5, 20], 18.8), 20);
  assert.equal(nearest([17.5, 20], 24), 20);
});

test('a figure stands there as the language of the page writes it', () => {
  assert.deepEqual(written(58.5, '%', 'en'), ['58.5%', '']);
  assert.deepEqual(written(58.5, '%', 'nl'), ['58,5%', '']);
  assert.deepEqual(written(4.5, 'mm', 'nl'), ['4,5', '\u00a0mm'], 'a unit stands apart, because it is smaller');
  assert.deepEqual(written(75, undefined, 'en'), ['75', '']);
  assert.deepEqual(written('17¼', undefined, 'nl'), ['17¼', ''], 'a size stays as it is');
});

test('the page and the stage ask for nothing by a name that is not there', () => {
  const page = readFileSync(new URL('../guide/page.js', import.meta.url), 'utf8');
  const stage = readFileSync(new URL('../guide/scene.js', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /^import\s/m, 'a page without a scene loads nothing else, and one with a scene only when it starts');
  // Of the library the stage fetches what the core takes for a ring, and neither prices nor words.
  assert.doesNotMatch(stage, /prices\.json|facts\.json|i18n/);
});
