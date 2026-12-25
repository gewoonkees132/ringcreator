// A rig: the rings of one picture as objects of the 3D scene, standing where a shot of
// render/views.js puts them. The stage has two: one for the live picture and one for the
// small pictures, so that making a small picture disturbs nothing on show.
//
// Each ring has a slot. A slot keeps the ring whole and, when asked, cut open, each as one
// geometry per level of detail that is filled anew with every mesh from the worker. A mesh
// brings the surface it was made for; where the outside carries one, its triangles come in two
// parts and are drawn in two materials (section 34).

import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, Sphere, Vector3,
} from '../vendor/three-r188/three.module.js';
import { buildBand } from '../core/band.js';

const SLOTS = ['a', 'b'];
const TAP = 48; // the steps round a ring that a tap looks at

/**
 * @param {{name: string, materials: object, shadows: object, cutFaces: object, keep: number[]}} options
 *   `name` tells the rigs apart for the worker; `keep` is the part of the circle a cut ring keeps
 */
export function createRig({ name, materials, shadows, cutFaces, keep }) {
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
      metal: null,
      asked: { whole: null, cut: null }, // what was last asked of the worker, as text
      number: { whole: 0, cut: 0 }, // which request the mesh on show answers
      showsCut: false,
    };
  });

  /** Whether a slot shows its ring cut open: where the figure is cut and its mesh is in. */
  const isOpen = (slot) => slot.showsCut && slot.cut !== null;

  /** Gives a slot the geometry it shows, whole or cut open, and the materials for it. */
  function dress(slot) {
    const cut = isOpen(slot);
    slot.mesh.geometry = cut ? slot.cut : slot.whole;
    slot.twinMesh.geometry = slot.whole;
    for (const mesh of [slot.mesh, slot.twinMesh]) {
      if (mesh.geometry) mesh.material = materials.of(slot.metal, mesh.geometry.userData.surface);
    }
    slot.faces.visible = cut;
  }

  function fill(slot, key, mesh, ring, drawn) {
    const attributes = [['position', mesh.positions, 3], ['normal', mesh.normals, 3], ...(mesh.places ? [['uv', mesh.places, 2]] : [])];
    let geometry = slot.geometries.get(key);
    // The grid keeps its size and its triangles, as long as the same part of the outside carries
    // the surface; only the points move with the design. Under a relief (`bumps`) its triangles change too.
    if (geometry && !mesh.bumps && geometry.userData.carries === mesh.carries && geometry.getAttribute('position').array.length === mesh.positions.length) {
      for (const [attribute, array] of attributes) {
        const target = geometry.getAttribute(attribute);
        target.array.set(array);
        target.needsUpdate = true;
      }
    } else {
      geometry?.dispose();
      geometry = new BufferGeometry();
      for (const [attribute, array, size] of attributes) geometry.setAttribute(attribute, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
      geometry.setIndex(new BufferAttribute(mesh.indices, 1));
      if (mesh.places) {
        geometry.addGroup(0, mesh.split, 0);
        geometry.addGroup(mesh.split, drawn - mesh.split, 1);
      }
      geometry.userData.carries = mesh.bumps ? null : mesh.carries; // null: nor can a ring without a relief take these over
      slot.geometries.set(key, geometry);
    }
    geometry.userData.surface = mesh.places ? ring.surface.type : 'polished';
    geometry.setDrawRange(0, drawn);
    // For a tap and for the order of drawing. Without it three.js goes through every point.
    geometry.boundingSphere = new Sphere(new Vector3(0, 0, ring.width / 2), Math.hypot(ring.diameter / 2 + ring.thickness, ring.width / 2));
    return geometry;
  }

  return {
    group,
    slots,

    /** Puts a mesh from the worker on show: what buildPicture gives for this ring, whole or cut open. */
    put(slot, mesh, ring, detail) {
      if (mesh.capStart === undefined) {
        slot.whole = fill(slot, `whole ${detail}`, mesh, ring, mesh.indices.length);
        slot.ring = ring;
        slot.body.position.z = -ring.width / 2;
        slot.twinMesh.position.z = -ring.width / 2;
      } else {
        // The caps have their own look: only the band is drawn in the metal.
        slot.cut = fill(slot, `cut ${detail}`, mesh, ring, mesh.capStart);
        cutFaces.fill(slot.faces, mesh, keep);
      }
      dress(slot);
    },

    /** Whether the whole mesh of a slot is in view. With the band cut open that of neither ring is. */
    showsWhole: (slot) => slot.twin.visible || (slot.main.visible && !isOpen(slot)),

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

    /** The metal shows at once; a surface comes with the mesh that carries it. */
    setMetal(slot, metal) {
      slot.metal = metal;
      dress(slot);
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
        // Lying, the ring rests on the right side of its band and turns its outside to the viewer.
        object.rotation.set(figure.lying ? Math.PI / 2 : 0, figure.turn, 0);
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

    /** What a tap can land on: the rings on show as plain bands, which have few triangles. */
    targets(library) {
      return slots.flatMap((slot, ring) => [[slot.main, slot.mesh], [slot.twin, slot.twinMesh]].filter(([figure]) => figure.visible).map(([, { matrixWorld }]) => {
        const { profile, width, thickness, diameter } = slot.ring;
        const { positions, indices } = buildBand({ profile, width, thickness, diameter }, 'drag', library, TAP);
        const target = new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3)).setIndex(new BufferAttribute(indices, 1)));
        return Object.assign(target, { matrixWorld, userData: { ring } });
      }));
    },

    dispose() {
      for (const slot of slots) for (const geometry of slot.geometries.values()) geometry.dispose();
    },
  };
}
