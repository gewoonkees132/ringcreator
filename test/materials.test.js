// What a ring is drawn in (design document, section 34, "Two materials per ring" and "The
// grain"). three.js makes its materials without a graphics card, so all but the look is
// tested here; the look is judged by eye.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, loadScene } from './helpers/library.js';
import { createMaterials } from '../render/materials.js';
import { RepeatWrapping } from '../vendor/three-r188/three.module.js';

const library = loadLibrary();
const scene = loadScene();
const { dots } = library.rules.grain;
const finishOf = (id) => library.finishes.find((finish) => finish.id === id);

/** The materials with a worker of paper: `asked` is what was asked of it, `prepared` what the card was readied for. */
function make({ grain = async () => new Uint8Array(dots * dots), prepare = async () => {} } = {}) {
  const [asked, prepared] = [[], []];
  const materials = createMaterials(library, scene, {
    grain: (surface) => { asked.push(surface); return grain(surface); },
    sharpest: 16,
    prepare: (material) => { prepared.push(material); return prepare(material); },
  });
  return { materials, asked, prepared };
}

test('a polished ring is drawn in one material, any other in two: its polished parts and its surface', async () => {
  const { materials } = make();
  for (const { id: metal, colour } of library.metals) {
    const polished = materials.of(metal, 'polished');
    assert.deepEqual([polished.roughness, polished.metalness, polished.bumpMap], [finishOf('polished').roughness, 1, null]);
    assert.deepEqual(polished.color.toArray(), colour);
    for (const { id: surface, roughness, anisotropy = 0 } of library.finishes.slice(1)) {
      await materials.ready(surface);
      const both = materials.of(metal, surface);
      assert.equal(both.length, 2, surface);
      assert.equal(both[0], polished, 'the polished parts of a ring look like a polished ring');
      assert.deepEqual([both[1].roughness, both[1].anisotropy, both[1].metalness], [roughness, anisotropy, 1], surface);
      assert.deepEqual(both[1].color.toArray(), colour, surface);
      assert.equal(materials.of(metal, surface), both, 'the same ones every time: nothing is made anew for a mesh');
    }
  }
});

test('section 34: hammered and sparkle are polished metal without a grain', async () => {
  const { materials, asked } = make();
  for (const surface of ['hammered', 'sparkle']) {
    await materials.ready(surface);
    const [polished, own] = materials.of('platinum-950', surface);
    assert.deepEqual([own.roughness, own.anisotropy, own.bumpMap], [polished.roughness, polished.anisotropy, null], surface);
  }
  assert.deepEqual(asked, []);
});

test('a grain is asked for the first time its surface is shown, once, and kept for the visit', async () => {
  const heights = new Uint8Array(dots * dots).fill(7);
  const { materials, asked, prepared } = make({ grain: async () => heights });
  assert.deepEqual(asked, [], 'not before');
  await Promise.all([materials.ready('matte'), materials.ready('brushed'), materials.ready('brushed')]);
  await materials.ready('brushed');
  assert.deepEqual(asked, ['brushed']);
  assert.deepEqual(prepared.map((material) => material.bumpMap.image.data), [heights], 'the card is ready for it before it shows');
  const [yellow, silver] = ['gold-yellow-14k', 'silver-925'].map((metal) => materials.of(metal, 'brushed')[1]);
  assert.equal(yellow.bumpMap, silver.bumpMap, 'one picture for all metals');
  assert.equal(yellow.bumpScale, finishOf('brushed').grain.strength);
  // It lies all over the ring: it repeats both ways, and stays sharp where it is seen at a slant.
  const { wrapS, wrapT, image, anisotropy, generateMipmaps } = yellow.bumpMap;
  assert.deepEqual([wrapS, wrapT, image.width, image.height, anisotropy, generateMipmaps], [RepeatWrapping, RepeatWrapping, dots, dots, 16, true]);
  assert.ok(yellow.bumpMap.version > 0, 'three.js sends a picture to the card once its version has gone up');
});

test('a surface whose grain does not come is shown without it', async () => {
  // The worker did not load, or the card could not be readied: the ring shows all the same.
  for (const broken of [{ grain: () => Promise.reject(new Error('no worker')) }, { prepare: () => Promise.reject(new Error('no program')) }]) {
    const { materials, asked } = make(broken);
    await materials.ready('sandblasted');
    await materials.ready('sandblasted');
    assert.deepEqual(asked, ['sandblasted'], 'it is not asked for again and again');
    const [polished, own] = materials.of('gold-rose-18k', 'sandblasted');
    assert.equal(own.roughness, finishOf('sandblasted').roughness);
    assert.notEqual(own.roughness, polished.roughness);
    assert.equal(own.bumpMap === null, Boolean(broken.grain));
  }
});

test('every material reflects the tent of its metal, also after the tents were made again', () => {
  const { materials } = make();
  const all = () => library.metals.flatMap(({ id, tent }) => materials.of(id, 'matte').map((material) => [material, tent]));
  materials.setMaps({ warm: 'warm 1', neutral: 'neutral 1' });
  for (const [material, tent] of all()) assert.equal(material.envMap, `${tent} 1`);
  materials.setMaps({ warm: 'warm 2', neutral: 'neutral 2' });
  for (const [material, tent] of all()) assert.equal(material.envMap, `${tent} 2`);
});
