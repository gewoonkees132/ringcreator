// The metals (design document, sections 9 and 17): one physically based material per metal
// and finish, with metalness 1. The colour and the tent come from library/metals.json, the
// roughness from library/finishes.json.

import { MeshPhysicalMaterial } from '../vendor/three-r188/three.module.js';
import { findFinish, findMetal } from '../core/library.js';
import { createOcclusionMap } from './occlusion.js';

/**
 * @param {object} library
 * @param {object} scene library/scene.json
 * @param {{oneTent?: boolean}} [options] `oneTent` is the experiment of section 17: every
 *   metal in the one tent the scene names for it, with reflections darkened where the ring
 *   faces itself; the rings then need their places on the occlusion map (render/occlusion.js)
 * @returns {{
 *   of: (metalId: string, finishId: string) => MeshPhysicalMaterial,
 *   setMaps: (maps: Record<string, object>) => void,
 *   dispose: () => void,
 * }} `of` gives the same material for the same metal and finish every time; `setMaps`
 *   hands over the environment maps, at start and after they were made again
 */
export function createMaterials(library, scene, { oneTent = false } = {}) {
  const made = new Map(); // "metal finish" → { material, tent }
  let maps = {};
  const occlusion = oneTent ? createOcclusionMap() : null;

  return {
    of(metalId, finishId) {
      const key = `${metalId} ${finishId}`;
      if (!made.has(key)) {
        const metal = findMetal(library, metalId);
        const finish = findFinish(library, finishId);
        const material = new MeshPhysicalMaterial({ metalness: 1, roughness: finish.roughness });
        // The colours of the library are linear sRGB, which is what three.js works in.
        material.color.setRGB(metal.colour[0], metal.colour[1], metal.colour[2]);
        const tent = oneTent ? scene.experiment.oneTent.tent : metal.tent;
        material.envMap = maps[tent] ?? null;
        material.envMapIntensity = scene.renderer.environmentIntensity;
        material.aoMap = occlusion;
        made.set(key, { material, tent });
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
      occlusion?.dispose();
    },
  };
}
