// The metals (design document, sections 9, 17 and 34): one physically based material per metal
// and surface, with metalness 1. The colour and the tent come from library/metals.json, how a
// surface looks from library/finishes.json. The grain of a surface is a height picture that
// the worker draws the first time the surface is shown; it is kept for the visit.

import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalMaterial, RedFormat, RepeatWrapping,
} from '../vendor/three-r188/three.module.js';
import { findFinish, findMetal } from '../core/library.js';

const POLISHED = 'polished';

/**
 * @param {object} library
 * @param {object} scene library/scene.json
 * @param {{
 *   grain: (surfaceId: string) => Promise<Uint8Array>,
 *   sharpest: number,
 *   prepare: (material: MeshPhysicalMaterial) => Promise<unknown>,
 * }} with_ `grain` asks the worker for a height picture; `sharpest` is the most the graphics
 *   card can do for a picture that is seen at a slant; `prepare` readies the card for a material
 * @returns {{
 *   of: (metalId: string, surfaceId: string) => MeshPhysicalMaterial | MeshPhysicalMaterial[],
 *   ready: (surfaceId: string) => Promise<void>,
 *   setMaps: (maps: Record<string, object>) => void,
 *   dispose: () => void,
 * }} `of` gives what a ring is drawn in: one material for a polished ring, otherwise two, for
 *   its polished parts and for its surface. The same metal and surface give the same ones every
 *   time. `ready` resolves once a surface can be shown whole; `setMaps` hands over the
 *   environment maps, at start and after they were made again
 */
export function createMaterials(library, scene, { grain, sharpest, prepare }) {
  const made = new Map(); // "metal surface" → { material, tent }
  const drawn = new Map(); // "metal surface" → what a ring is drawn in
  const grains = new Map(); // a surface → the promise of its grain
  const textures = new Map(); // a surface → its grain, once it is there
  let maps = {};

  function make(metalId, surfaceId) {
    const key = `${metalId} ${surfaceId}`;
    if (!made.has(key)) {
      const metal = findMetal(library, metalId);
      const finish = findFinish(library, surfaceId);
      const material = new MeshPhysicalMaterial({
        metalness: 1, roughness: finish.roughness, anisotropy: finish.anisotropy ?? 0,
        bumpMap: textures.get(surfaceId) ?? null, bumpScale: finish.grain?.strength ?? 1,
      });
      // The colours of the library are linear sRGB, which is what three.js works in.
      material.color.setRGB(metal.colour[0], metal.colour[1], metal.colour[2]);
      material.envMap = maps[metal.tent] ?? null;
      material.envMapIntensity = scene.renderer.environmentIntensity;
      made.set(key, { material, tent: metal.tent });
    }
    return made.get(key).material;
  }

  async function fetchGrain(surfaceId) {
    const heights = await grain(surfaceId);
    const { dots } = library.rules.grain;
    const texture = new DataTexture(heights, dots, dots, RedFormat);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = sharpest;
    texture.needsUpdate = true;
    textures.set(surfaceId, texture);
    // A ring may have been given this surface already.
    for (const [key, { material }] of made) if (key.endsWith(` ${surfaceId}`)) { material.bumpMap = texture; material.needsUpdate = true; }
    // Any metal will do: the card's program is the same for all of them.
    await prepare(make(library.metals[0].id, surfaceId));
  }

  return {
    of(metalId, surfaceId) {
      if (surfaceId === POLISHED) return make(metalId, POLISHED);
      const key = `${metalId} ${surfaceId}`;
      if (!drawn.has(key)) drawn.set(key, [make(metalId, POLISHED), make(metalId, surfaceId)]);
      return drawn.get(key);
    },
    ready(surfaceId) {
      if (!findFinish(library, surfaceId).grain) return Promise.resolve();
      // Without its grain a surface shows all the same: by its roughness alone.
      if (!grains.has(surfaceId)) grains.set(surfaceId, fetchGrain(surfaceId).catch(() => {}));
      return grains.get(surfaceId);
    },
    setMaps(next) {
      maps = next;
      for (const { material, tent } of made.values()) {
        material.envMap = maps[tent] ?? null;
        material.needsUpdate = true;
      }
    },
    dispose() {
      for (const { material } of made.values()) material.dispose();
      for (const texture of textures.values()) texture.dispose();
      made.clear();
      drawn.clear();
      textures.clear();
    },
  };
}
