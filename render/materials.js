// The metals (design document, sections 9 and 17): one physically based material per metal
// and finish, with metalness 1. The colour and the tent come from library/metals.json, the
// roughness from library/finishes.json.

import { MeshPhysicalMaterial } from '../vendor/three-r188/three.module.js';
import { findFinish, findMetal } from '../core/library.js';

/**
 * @param {object} library
 * @param {object} scene library/scene.json
 * @returns {{
 *   of: (metalId: string, finishId: string) => MeshPhysicalMaterial,
 *   setMaps: (maps: Record<string, object>) => void,
 *   dispose: () => void,
 * }} `of` gives the same material for the same metal and finish every time; `setMaps`
 *   hands over the environment maps, at start and after they were made again
 */
export function createMaterials(library, scene) {
  const made = new Map(); // "metal finish" → { material, tent }
  let maps = {};

  return {
    of(metalId, finishId) {
      const key = `${metalId} ${finishId}`;
      if (!made.has(key)) {
        const metal = findMetal(library, metalId);
        const finish = findFinish(library, finishId);
        const material = new MeshPhysicalMaterial({ metalness: 1, roughness: finish.roughness });
        // The colours of the library are linear sRGB, which is what three.js works in.
        material.color.setRGB(metal.colour[0], metal.colour[1], metal.colour[2]);
        material.envMap = maps[metal.tent] ?? null;
        material.envMapIntensity = scene.renderer.environmentIntensity;
        made.set(key, { material, tent: metal.tent });
      }
      return made.get(key).material;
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
      made.clear();
    },
  };
}
