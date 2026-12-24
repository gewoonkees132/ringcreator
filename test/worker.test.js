// The worker that makes the meshes, the files and the grain of a surface, and its client
// (design document, sections 16, "Web Worker: yes, from M1", and 34). What the worker wraps is
// tested elsewhere, so buildBand, buildPicture, ringStl, testRingsStl and drawGrain called
// directly are the yardstick here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { loadLibrary } from './helpers/library.js';
import { firstDesign, ringDesign } from '../core/design.js';
import { pictureRing } from '../core/details.js';
import { applyOperation } from '../core/ops.js';
import { ringOf } from '../core/profile.js';
import { buildBand, buildCutBand, buildPicture } from '../core/band.js';
import { drawGrain } from '../core/grain.js';
import { STL_TYPE, ringStl } from '../core/stl.js';
import { testRingsStl } from '../core/testrings.js';
import { createEngine } from '../worker/engine.js';
import { createMeshClient } from '../worker/client.js';

const library = loadLibrary();

// Three rings that differ, so that a mixed-up answer cannot pass: the Classic pair
// (two sizes) and a knife-edge.
const ringA = ringOf(firstDesign(library), 0);
const ringB = ringOf(firstDesign(library), 1);
const ridge = ringOf(applyOperation(firstDesign(library), 'startFrom', { design: 'ridge' }, library).design, 0);
// The first of them as the stage asks for it, brushed.
const brushed = pictureRing({ ...ringDesign(firstDesign(library), 0), surface: { type: 'brushed', direction: 'along', where: 'between' } }, ringA.diameter, library);

/** An engine whose answers are kept; `answered(n)` resolves once there are n of them. */
function engine({ init = true } = {}) {
  const answers = [];
  let wake = () => {};
  const receive = createEngine((message, transfer) => {
    answers.push({ message, transfer });
    wake();
  });
  if (init) receive({ type: 'init', library });
  const answered = async (count) => {
    while (answers.length < count) await new Promise((resolve) => { wake = resolve; });
    return answers;
  };
  return { receive, answers, answered };
}

/** The same bytes. A set of test rings or a grain is large: the difference is not worth writing out. */
const sameBytes = (found, expected) => assert.ok(found instanceof Uint8Array && Buffer.compare(found, expected) === 0, 'other bytes than expected');

/** A 3D file as the browser saves it: a Blob, ready to be handed on, with these very bytes in it (section 12: saving never holds the page). */
async function sameFile(found, expected) {
  assert.ok(found instanceof Blob, 'the worker hands over a Blob');
  assert.equal(found.type, STL_TYPE);
  sameBytes(new Uint8Array(await found.arrayBuffer()), expected);
}

/** What deepStrictEqual asks, of answers with a mesh or a file: node takes minutes to write out how two of those differ. */
const sameAnswer = (found, expected) => assert.ok(isDeepStrictEqual(found, expected), 'another mesh or file than expected');

/** Lets every setTimeout(0) set so far run. */
const afterTimers = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A stand-in worker running the engine: each message is copied or moved, and arrives later. */
function standIn() {
  const worker = {
    terminated: false,
    onmessage: null,
    onerror: null,
    postMessage(message) {
      const copy = structuredClone(message);
      queueMicrotask(() => { if (!worker.terminated) receive(copy); });
    },
    terminate() { worker.terminated = true; },
  };
  const receive = createEngine((message, transfer) => {
    const copy = structuredClone(message, { transfer });
    queueMicrotask(() => { if (!worker.terminated) worker.onmessage({ data: copy }); });
  });
  return worker;
}

/** A stand-in that answers only when the test says so. */
function silent() {
  const worker = {
    posted: [],
    terminated: false,
    onmessage: null,
    onerror: null,
    postMessage(message) { worker.posted.push(structuredClone(message)); },
    terminate() { worker.terminated = true; },
    answer(data) { worker.onmessage({ data }); },
  };
  return worker;
}

// ── The engine ──────────────────────────────────────────────────────────────

for (const detail of ['rest', 'drag']) {
  test(`a mesh answer is what buildBand gives at '${detail}', its three buffers passed without copying`, async () => {
    const { receive, answered } = engine();
    receive({ type: 'mesh', id: 7, slot: 'a', ring: ringA, detail });
    const [{ message, transfer }] = await answered(1);
    sameAnswer(message, { id: 7, result: buildBand(ringA, detail, library) });
    const { positions, normals, indices } = message.result;
    assert.equal(transfer.length, 3);
    [positions, normals, indices].forEach((array, i) => assert.equal(transfer[i], array.buffer));
  });
}

test('a mesh asked for cut open is what buildCutBand gives, its four buffers passed without copying', async () => {
  const { receive, answered } = engine();
  const cut = { from: 0.25, to: 0.75 };
  receive({ type: 'mesh', id: 8, slot: 'a', ring: ridge, detail: 'drag', cut });
  const [{ message, transfer }] = await answered(1);
  sameAnswer(message, { id: 8, result: buildCutBand(ridge, 'drag', library, cut) });
  const { positions, normals, indices, outline } = message.result;
  assert.equal(transfer.length, 4);
  [positions, normals, indices, outline].forEach((array, i) => assert.equal(transfer[i], array.buffer));
});

test('a mesh with a surface is what buildPicture gives, whole and cut open, all its buffers passed without copying', async () => {
  const { receive, answered } = engine();
  const cut = { from: 0.25, to: 0.75 };
  receive({ type: 'mesh', id: 1, slot: 'a', ring: brushed, detail: 'drag' });
  receive({ type: 'mesh', id: 2, slot: 'a-cut', ring: brushed, detail: 'drag', cut });
  const answers = await answered(2);
  sameAnswer(answers.map((a) => a.message), [
    { id: 1, result: buildPicture(brushed, 'drag', library) },
    { id: 2, result: buildPicture(brushed, 'drag', library, cut) },
  ]);
  for (const { message: { result }, transfer } of answers) {
    const arrays = ['positions', 'normals', 'indices', 'places', ...(result.outline ? ['outline'] : [])].map((key) => result[key].buffer);
    assert.equal(transfer.length, arrays.length);
    for (const buffer of arrays) assert.ok(transfer.includes(buffer));
  }
});

test('in a burst for one slot only the last request is computed', async () => {
  const { receive, answers, answered } = engine();
  receive({ type: 'mesh', id: 1, slot: 'a', ring: ringA, detail: 'drag' });
  receive({ type: 'mesh', id: 2, slot: 'a', ring: ringB, detail: 'drag' });
  receive({ type: 'mesh', id: 3, slot: 'a', ring: ridge, detail: 'drag' });
  await answered(3);
  await afterTimers();
  sameAnswer(answers.map((a) => a.message), [
    { id: 1, superseded: true },
    { id: 2, superseded: true },
    { id: 3, result: buildBand(ridge, 'drag', library) },
  ]);
});

test('a slot is computed again after its burst is done', async () => {
  const { receive, answered } = engine();
  receive({ type: 'mesh', id: 1, slot: 'a', ring: ringA, detail: 'drag' });
  await answered(1);
  receive({ type: 'mesh', id: 2, slot: 'a', ring: ringB, detail: 'drag' });
  const answers = await answered(2);
  sameAnswer(answers[1].message, { id: 2, result: buildBand(ringB, 'drag', library) });
});

test('requests for two slots in one burst are both computed', async () => {
  const { receive, answered } = engine();
  receive({ type: 'mesh', id: 1, slot: 'a', ring: ringA, detail: 'drag' });
  receive({ type: 'mesh', id: 2, slot: 'b', ring: ringB, detail: 'drag' });
  const answers = await answered(2);
  sameAnswer(answers.map((a) => a.message), [
    { id: 1, result: buildBand(ringA, 'drag', library) },
    { id: 2, result: buildBand(ringB, 'drag', library) },
  ]);
});

test('a file is a Blob with the bytes of ringStl, made here so that the page need not copy 50 MB', async () => {
  const { receive, answered } = engine();
  receive({ type: 'stl', id: 4, ring: ridge });
  const [{ message, transfer }] = await answered(1);
  assert.deepEqual(Object.keys(message), ['id', 'result']);
  assert.equal(message.id, 4);
  await sameFile(message.result, ringStl(ridge, library));
  assert.deepEqual(transfer, [], 'a Blob cannot be transferred: the browser refuses the whole message');
});

test('a set of test rings is a Blob with the bytes of testRingsStl', async () => {
  const { receive, answered } = engine();
  receive({ type: 'testrings', id: 6, ring: ridge, sizes: [17, 17.25] });
  const [{ message, transfer }] = await answered(1);
  assert.equal(message.id, 6);
  await sameFile(message.result, testRingsStl(ridge, [17, 17.25], library));
  assert.deepEqual(transfer, []);
});

test('a grain is the height picture of drawGrain, passed without copying', async () => {
  const { receive, answered } = engine();
  receive({ type: 'grain', id: 9, surface: 'ice-matte' });
  const [{ message, transfer }] = await answered(1);
  assert.equal(message.id, 9);
  sameBytes(message.result, drawGrain('ice-matte', library));
  assert.equal(transfer.length, 1);
  assert.equal(transfer[0], message.result.buffer);
});

test('a file asked for between meshes is neither superseded nor supersedes', async () => {
  const { receive, answers, answered } = engine();
  receive({ type: 'mesh', id: 1, slot: 'a', ring: ringA, detail: 'drag' });
  receive({ type: 'stl', id: 2, ring: ringB });
  receive({ type: 'stl', id: 3, ring: ridge });
  receive({ type: 'mesh', id: 4, slot: 'a', ring: ridge, detail: 'drag' });
  await answered(4);
  const byId = new Map(answers.map((a) => [a.message.id, a.message]));
  assert.deepStrictEqual(byId.get(1), { id: 1, superseded: true });
  await sameFile(byId.get(2).result, ringStl(ringB, library));
  await sameFile(byId.get(3).result, ringStl(ridge, library));
  sameAnswer(byId.get(4).result, buildBand(ridge, 'drag', library));
});

test('a request before init is an error', async () => {
  const { receive, answered } = engine({ init: false });
  receive({ type: 'mesh', id: 1, slot: 'a', ring: ringA, detail: 'rest' });
  receive({ type: 'stl', id: 2, ring: ringA });
  const answers = await answered(2);
  answers.forEach(({ message }, i) => {
    assert.equal(message.id, i + 1);
    assert.equal(message.name, 'Error');
    assert.match(message.error, /init/);
  });
});

test('an unknown type is an error', async () => {
  const { receive, answered } = engine();
  receive({ type: 'gcode', id: 5 });
  const [{ message }] = await answered(1);
  assert.deepStrictEqual(message, { id: 5, error: 'Unknown engine request: gcode', name: 'Error' });
});

test('an error thrown by core is answered with its message and name', async () => {
  const { receive, answered } = engine();
  receive({ type: 'mesh', id: 1, slot: 'a', ring: ringA, detail: 'fine' });
  receive({ type: 'stl', id: 2, ring: { ...ringA, profile: { ...ringA.profile, type: 'square' } } });
  receive({ type: 'grain', id: 3, surface: 'matte' });
  const answers = await answered(3);
  const byId = new Map(answers.map((a) => [a.message.id, a.message]));
  assert.deepStrictEqual(byId.get(1), { id: 1, error: 'Unknown level of detail: fine', name: 'RangeError' });
  assert.deepStrictEqual(byId.get(2), { id: 2, error: 'Unknown shape: square', name: 'RangeError' });
  assert.deepStrictEqual(byId.get(3), { id: 3, error: 'A surface without a grain: matte', name: 'RangeError' });
});

// ── The client ──────────────────────────────────────────────────────────────

test('the client posts the library first, to both workers', () => {
  const workers = [silent(), silent()];
  createMeshClient({ library, workers });
  for (const { posted } of workers) assert.deepStrictEqual(posted, [{ type: 'init', library }]);
});

test('without stand-ins the client starts engine.js twice, as a module worker: first the one for what takes longer', (t) => {
  const started = [];
  const before = globalThis.Worker;
  t.after(() => { globalThis.Worker = before; });
  globalThis.Worker = class {
    posted = [];
    constructor(url, options) { this.made = [String(url), options]; started.push(this); }
    postMessage(message) { this.posted.push(message); }
  };
  const client = createMeshClient({ library });
  const one = [new URL('../worker/engine.js', import.meta.url).href, { type: 'module' }];
  assert.deepStrictEqual(started.map(({ made }) => made), [one, one]);
  // The first picture of a pair without a pattern is a mesh at rest. The worker that starts first is ready first.
  client.mesh('a', ringA, 'rest');
  client.mesh('a', ringA, 'drag');
  assert.deepStrictEqual(started.map(({ posted }) => posted.at(-1).detail), ['rest', 'drag']);
});

test('a light mesh has a worker of its own: it never waits for a mesh at rest, a file or a grain', () => {
  const [quick, slow] = [silent(), silent()];
  const client = createMeshClient({ library, workers: [quick, slow] });
  client.mesh('a', ringA, 'rest');
  client.stl(ringA);
  client.mesh('a', ringB, 'drag');
  client.testRings(ringA, [17.5]);
  client.grain('brushed');
  client.mesh('a-cut', ringB, 'drag', { from: 0.25, to: 0.75 });
  client.mesh('a-cut', ringB, 'rest', { from: 0.25, to: 0.75 });
  const typesOf = ({ posted }) => posted.slice(1).map(({ type, detail }) => (detail ? `${type} ${detail}` : type));
  assert.deepStrictEqual(typesOf(quick), ['mesh drag', 'mesh drag']);
  assert.deepStrictEqual(typesOf(slow), ['mesh rest', 'stl', 'testrings', 'grain', 'mesh rest']);
});

test('of two meshes for one slot the newest stays, whichever worker made it', async () => {
  const [quick, slow] = [silent(), silent()];
  const client = createMeshClient({ library, workers: [quick, slow] });
  // The hand lifts: a light mesh and then the one at rest. Both are shown.
  const light = client.mesh('a', ringA, 'drag');
  const full = client.mesh('a', ringA, 'rest');
  quick.answer({ id: quick.posted[1].id, result: 'light' });
  slow.answer({ id: slow.posted[1].id, result: 'full' });
  assert.deepStrictEqual(await Promise.all([light, full]), ['light', 'full']);
  // It takes the ring again while the one at rest is being made: that one comes in too late.
  const late = client.mesh('a', ringA, 'rest');
  const next = client.mesh('a', ringB, 'drag');
  quick.answer({ id: quick.posted[2].id, result: 'next' });
  slow.answer({ id: slow.posted[2].id, result: 'late' });
  assert.deepStrictEqual(await Promise.all([late, next]), [null, 'next']);
});

test('mesh and stl resolve with what the engine made', async () => {
  const client = createMeshClient({ library, workers: [standIn()] });
  sameAnswer(await client.mesh('a', ringA, 'rest'), buildBand(ringA, 'rest', library));
  await sameFile(await client.stl(ringB), ringStl(ringB, library));
});

test('a set of test rings resolves with its file, for the ring and the sizes asked for', async () => {
  const client = createMeshClient({ library, workers: [standIn()] });
  const [a, b] = await Promise.all([client.testRings(ringA, [17.5]), client.testRings(ridge, [20, 20.25])]);
  await sameFile(a, testRingsStl(ringA, [17.5], library));
  await sameFile(b, testRingsStl(ridge, [20, 20.25], library));
});

test('a grain resolves with its height picture, for the surface asked for', async () => {
  const client = createMeshClient({ library, workers: [standIn()] });
  const [a, b] = await Promise.all([client.grain('sandblasted'), client.grain('brushed')]);
  sameBytes(a, drawGrain('sandblasted', library));
  sameBytes(b, drawGrain('brushed', library));
});

test('a mesh asked for cut open resolves with the cut mesh', async () => {
  const client = createMeshClient({ library, workers: [standIn()] });
  const cut = { from: 0.25, to: 0.75 };
  sameAnswer(await client.mesh('a', ringB, 'rest', cut), buildCutBand(ringB, 'rest', library, cut));
  sameAnswer(await client.mesh('a', ringB, 'rest'), buildBand(ringB, 'rest', library));
});

test('an overtaken mesh resolves null and the newest its mesh; another slot resolves too', async () => {
  const client = createMeshClient({ library, workers: [standIn()] });
  const [first, other, newest] = await Promise.all([
    client.mesh('a', ringA, 'drag'),
    client.mesh('b', ringB, 'drag'),
    client.mesh('a', ridge, 'drag'),
  ]);
  assert.equal(first, null);
  sameAnswer(other, buildBand(ringB, 'drag', library));
  sameAnswer(newest, buildBand(ridge, 'drag', library));
});

test('a finished mesh is delivered though a newer one waits; one older than that delivered is dropped', async () => {
  const worker = silent();
  const client = createMeshClient({ library, workers: [worker] });
  const one = client.mesh('a', ringA, 'drag');
  const two = client.mesh('a', ringB, 'drag');
  const three = client.mesh('a', ridge, 'drag');
  const other = client.mesh('b', ringA, 'drag');
  const [, first, second, third, fourth] = worker.posted;
  worker.answer({ id: second.id, result: 'two' });
  worker.answer({ id: first.id, result: 'one' });
  worker.answer({ id: third.id, result: 'three' });
  worker.answer({ id: fourth.id, result: 'other' });
  assert.deepStrictEqual(await Promise.all([one, two, three, other]), [null, 'two', 'three', 'other']);
});

test('an error answer rejects with its message and name, unless the mesh is no longer wanted', async () => {
  const worker = silent();
  const client = createMeshClient({ library, workers: [worker] });
  const stale = client.mesh('a', ringA, 'drag');
  const newest = client.mesh('a', ringB, 'drag');
  const file = client.stl(ringA);
  const [, first, second, third] = worker.posted;
  for (const { id } of [first, second, third]) worker.answer({ id, error: 'no', name: 'RangeError' });
  assert.equal(await stale, null);
  await assert.rejects(newest, { name: 'RangeError', message: 'no' });
  await assert.rejects(file, { name: 'RangeError', message: 'no' });
});

test('an error from the engine reaches the caller', async () => {
  const client = createMeshClient({ library, workers: [standIn()] });
  await assert.rejects(client.mesh('a', ringA, 'fine'), { name: 'RangeError', message: 'Unknown level of detail: fine' });
});

test('a ring that cannot be posted rejects and overtakes nothing', async () => {
  const client = createMeshClient({ library, workers: [standIn()] });
  const good = client.mesh('a', ringA, 'drag');
  await assert.rejects(client.mesh('a', { profile: () => {} }, 'drag'), { name: 'DataCloneError' });
  sameAnswer(await good, buildBand(ringA, 'drag', library));
});

test('a failed worker, whichever of the two, rejects what waits and what comes after', async () => {
  for (const which of [0, 1]) {
    const workers = [silent(), silent()];
    const client = createMeshClient({ library, workers });
    const mesh = client.mesh('a', ringA, 'drag');
    const file = client.stl(ringA);
    const grain = client.grain('brushed');
    let prevented = false;
    workers[which].onerror({ message: 'the worker did not load', preventDefault: () => { prevented = true; } });
    assert.ok(prevented);
    await assert.rejects(mesh, { message: 'the worker did not load' });
    await assert.rejects(file, { message: 'the worker did not load' });
    await assert.rejects(grain, { message: 'the worker did not load' });
    const posted = workers.map((worker) => worker.posted.length);
    await assert.rejects(client.mesh('a', ringA, 'drag'), { message: 'the worker did not load' });
    await assert.rejects(client.stl(ringA), { message: 'the worker did not load' });
    await assert.rejects(client.grain('brushed'), { message: 'the worker did not load' });
    assert.deepStrictEqual(workers.map((worker) => worker.posted.length), posted);
  }
});

test('dispose ends both workers: waiting meshes resolve null, files and later calls reject', async () => {
  const workers = [standIn(), standIn()];
  const client = createMeshClient({ library, workers });
  const mesh = client.mesh('a', ringA, 'drag');
  const file = client.stl(ringA);
  client.dispose();
  assert.ok(workers.every((worker) => worker.terminated));
  assert.equal(await mesh, null);
  await assert.rejects(file, /closed/);
  await assert.rejects(client.mesh('a', ringA, 'drag'), /closed/);
  await assert.rejects(client.stl(ringA), /closed/);
});
