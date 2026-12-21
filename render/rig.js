// A rig: the rings of one picture as objects of the 3D scene, standing where a shot of
// render/views.js puts them. The stage has two: one for the live picture and one for the
// small pictures, so that making a small picture disturbs nothing on show.
//
// Each ring has a slot. A slot keeps the ring whole and, when asked, cut open, each as one
// geometry per level of detail that is filled anew with every mesh from the worker.

import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh,
} from '../vendor/three-r188/three.module.js';
import { occlusionOf } from './occlusion.js';

const SLOTS = ['a', 'b'];

/**
 * @param {{name: string, materials: object, shadows: object, cutFaces: object, keep: number[], occlusion?: number | null}} options
 *   `name` tells the rigs apart for the worker; `keep` is the part of the circle a cut ring keeps;
 *   `occlusion` is the strength of the darkening of the one-tent experiment, or null without it
 */
export function createRig({ name, materials, shadows, cutFaces, keep, occlusion = null }) {
  // What turns when the user turns the picture: the light stays where it is.
  const group = new Group();

  const slots = SLOTS.map((letter) => {
    // A figure is a ring as it stands: its middle at the figure's place, its axis along z.
    const main = new Group();
    const twin = new Group();
    // The core's mesh rests on z = 0: the body brings the ring's middle to the figure's.
    const body = new Group();
    const mesh = new Mesh();
    mesh.frustumCulled = false;
    const faces = cutFaces.make();
    body.add(mesh, faces);
    const shadow = shadows.make();
    main.add(body, shadow);
    const twinMesh = new Mesh();
    twinMesh.frustumCulled = false;
    twin.add(twinMesh);
    main.visible = false;
    twin.visible = false;
    group.add(main, twin);
    return {
      key: `${name}-${letter}`,
      main, twin, body, mesh, twinMesh, faces, shadow,
      geometries: new Map(), // "whole rest", "cut drag" … → its geometry
      whole: null, // the geometry of the whole ring on show
      cut: null, // the geometry of the cut ring, or null when there is none for this ring
      ring: null, // the ring of the whole mesh on show
      asked: { whole: null, cut: null }, // what was last asked of the worker, as text
      showsCut: false,
    };
  });

  /** Which geometry a slot shows: the cut ring where the figure is cut and its mesh is in. */
  function dress(slot) {
    const cut = slot.showsCut && slot.cut !== null;
    slot.mesh.geometry = cut ? slot.cut : slot.whole;
    slot.twinMesh.geometry = slot.whole;
    slot.faces.visible = cut;
  }

  function fill(slot, key, mesh, drawn, ring) {
    let geometry = slot.geometries.get(key);
    const places = occlusion === null ? null : occlusionOf(mesh, ring, occlusion);
    if (!geometry || geometry.getAttribute('position').array.length !== mesh.positions.length) {
      geometry?.dispose();
      geometry = new BufferGeometry();
      // The grid keeps its size and its triangles; only the points move with the design.
      geometry.setAttribute('position', new BufferAttribute(mesh.positions, 3).setUsage(DynamicDrawUsage));
      geometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3).setUsage(DynamicDrawUsage));
      geometry.setIndex(new BufferAttribute(mesh.indices, 1));
      if (places) geometry.setAttribute('uv', new BufferAttribute(places, 2).setUsage(DynamicDrawUsage));
      slot.geometries.set(key, geometry);
    } else {
      if (places) {
        geometry.getAttribute('uv').array.set(places);
        geometry.getAttribute('uv').needsUpdate = true;
      }
      for (const [attribute, array] of [['position', mesh.positions], ['normal', mesh.normals]]) {
        const target = geometry.getAttribute(attribute);
        target.array.set(array);
        target.needsUpdate = true;
      }
    }
    geometry.setDrawRange(0, drawn);
    // A tap looks for the ring under it: the old sphere round the points no longer holds.
    geometry.boundingSphere = null;
    return geometry;
  }

  return {
    group,
    slots,

    /** Puts a mesh from the worker on show: what buildBand gives, or buildCutBand. */
    put(slot, mesh, ring, detail) {
      if (mesh.capStart === undefined) {
        slot.whole = fill(slot, `whole ${detail}`, mesh, mesh.indices.length, ring);
        slot.ring = ring;
        slot.body.position.z = -ring.width / 2;
        slot.twinMesh.position.z = -ring.width / 2;
      } else {
        // The caps have their own look: only the band is drawn in the metal.
        slot.cut = fill(slot, `cut ${detail}`, mesh, mesh.capStart, ring);
        cutFaces.fill(slot.faces, mesh, keep);
      }
      dress(slot);
    },

    /** The cut mesh of a slot no longer is its ring's: the whole ring shows until a new one is in. */
    dropCut(slot) {
      slot.cut = null;
      slot.asked.cut = null;
      dress(slot);
    },

    /** A slot without a ring: one ring instead of a pair. */
    clear(slot) {
      slot.ring = null;
      slot.whole = null;
      slot.cut = null;
      slot.asked.whole = null;
      slot.asked.cut = null;
      slot.main.visible = false;
      slot.twin.visible = false;
    },

    setMaterial(slot, metal, finish) {
      slot.mesh.material = materials.of(metal, finish);
      slot.twinMesh.material = slot.mesh.material;
    },

    /**
     * Stands the rings where the figures say, and turns the whole about the vertical axis
     * through the pivot.
     * @param {import('./views.js').Figure[]} figures
     * @param {number[]} pivot the point the camera looks at
     * @param {number} turn in radians
     */
    place(figures, pivot, turn) {
      group.position.set(pivot[0], 0, pivot[2]);
      group.rotation.y = turn;
      for (const slot of slots) {
        slot.main.visible = false;
        slot.twin.visible = false;
      }
      for (const figure of figures) {
        const slot = slots[figure.ring];
        if (!slot.whole) continue;
        const object = figure.twin ? slot.twin : slot.main;
        object.position.set(figure.position[0] - pivot[0], figure.position[1], figure.position[2] - pivot[2]);
        object.rotation.y = figure.turn;
        object.visible = true;
        if (figure.twin) continue;
        slot.showsCut = figure.cut;
        dress(slot);
        slot.shadow.visible = figure.patches !== null;
        if (figure.patches) {
          // The patches lie on the floor, under the ring's middle.
          slot.shadow.position.y = -figure.position[1];
          shadows.fit(slot.shadow, figure.patches);
        }
      }
    },

    /** The meshes that a tap can land on, with the number of their ring. */
    targets() {
      const list = [];
      slots.forEach((slot, ring) => {
        if (slot.main.visible) list.push({ object: slot.mesh, ring });
        if (slot.twin.visible) list.push({ object: slot.twinMesh, ring });
      });
      return list;
    },

    dispose() {
      for (const slot of slots) for (const geometry of slot.geometries.values()) geometry.dispose();
    },
  };
}
