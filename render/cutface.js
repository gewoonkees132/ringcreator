// The cut face (design document, section 17, "The cut face"): where the band is cut open,
// the metal shows as a drawing. It is drawn unlit: the cut colour, hatching in drafting
// blue and a blue outline. Every number comes from the `cut` part of library/scene.json.
// The lines keep their thickness on screen however near the camera stands.

import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, Mesh, ShaderMaterial,
} from '../vendor/three-r188/three.module.js';

const FACE_VERTEX = /* glsl */ `
  attribute vec2 place;
  varying vec2 vPlace;
  void main() {
    vPlace = place;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The colours are written as they are, past the tone curve: the cut face is a drawing.
// `place` is the point of the outline in millimetres; a line of the hatching lies where
// the distance across the lines is a whole number of steps.
const FACE_FRAGMENT = /* glsl */ `
  uniform vec3 colour;
  uniform vec3 hatch;
  uniform float opacity;
  uniform vec2 across;
  uniform float every;
  uniform float line;
  varying vec2 vPlace;
  void main() {
    float steps = dot(vPlace, across) / every;
    float perPixel = max(fwidth(steps), 1e-6);
    float fromLine = abs(fract(steps) - 0.5) / perPixel;
    float ink = clamp(line / 2.0 - fromLine + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(mix(colour, hatch, ink * opacity), 1.0);
    #include <colorspace_fragment>
  }
`;

// The outline: a ribbon that starts on the edge of the cut face and reaches inward.
const EDGE_VERTEX = /* glsl */ `
  attribute vec3 inward;
  uniform float reach;
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position + inward * reach, 1.0);
  }
`;

const EDGE_FRAGMENT = /* glsl */ `
  uniform vec3 colour;
  void main() {
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * @param {{colour: string, hatch: {colour: string, opacity: number, angle: number, every: number}, outline: string,
 *   line: {hatch: number, outline: number, apart: number}}} cut the `cut` part of library/scene.json
 */
export function createCutFaces(cut) {
  const angle = (cut.hatch.angle * Math.PI) / 180;
  const faceMaterial = new ShaderMaterial({
    uniforms: {
      colour: { value: new Color(cut.colour) },
      hatch: { value: new Color(cut.hatch.colour) },
      opacity: { value: cut.hatch.opacity },
      // The direction across the lines, in the outline's own x and y. The camera of the
      // cut-open view sees the outline's x run from right to left, so on screen the
      // lines fall from the upper left to the lower right, as in the approved pictures.
      across: { value: [Math.sin(angle), -Math.cos(angle)] },
      every: { value: cut.hatch.every },
      line: { value: 1 },
    },
    vertexShader: FACE_VERTEX,
    fragmentShader: FACE_FRAGMENT,
    side: DoubleSide,
  });
  const edgeMaterial = new ShaderMaterial({
    uniforms: { colour: { value: new Color(cut.outline) }, reach: { value: 0 } },
    vertexShader: EDGE_VERTEX,
    fragmentShader: EDGE_FRAGMENT,
    side: DoubleSide,
    // The ribbon lies in the cut face itself: it is drawn on top of it.
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const made = [];

  return {
    /** The cut faces of one ring: both of them as one object, in the ring's own place. */
    make() {
      const group = new Group();
      const face = new Mesh(undefined, faceMaterial);
      const edge = new Mesh(undefined, edgeMaterial);
      face.frustumCulled = false;
      edge.frustumCulled = false;
      edge.renderOrder = 1;
      group.add(face, edge);
      group.visible = false;
      // A pair of geometries per number of points: the mesh at rest and the lighter one.
      group.userData.sets = new Map();
      return group;
    },

    /**
     * Gives the cut faces the shape of a mesh from buildCutBand.
     * @param {Group} group from `make`
     * @param {{rows: number, along: number, positions: Float32Array, indices: Uint32Array, capStart: number, outline: Float32Array, far?: Float32Array}} mesh
     * @param {number[]} keep the part of the circle that was kept, as two shares: where the two faces are
     */
    fill(group, mesh, keep) {
      const [face, edge] = group.children;
      const { rows, along, positions, indices, capStart, outline, far = outline } = mesh;
      if (!group.userData.sets.has(along)) {
        const pair = [new BufferGeometry(), new BufferGeometry()];
        made.push(...pair);
        group.userData.sets.set(along, pair);
      }
      [face.geometry, edge.geometry] = group.userData.sets.get(along);
      const last = (rows - 1) * along;

      // The faces: the points of the first and of the last row, with their place on the outline.
      const points = new Float32Array(6 * along);
      points.set(positions.subarray(0, 3 * along), 0);
      points.set(positions.subarray(3 * last, 3 * (last + along)), 3 * along);
      const place = new Float32Array(4 * along);
      place.set(outline, 0);
      place.set(far, 2 * along);
      const triangles = new Uint32Array(indices.length - capStart);
      for (let k = 0; k < triangles.length; k++) {
        const index = indices[capStart + k];
        triangles[k] = index < along ? index : index - last + along;
      }
      set(face.geometry, { position: [points, 3], place: [place, 2] }, triangles);

      // The outline: every point twice, once on the edge and once with the way inward, which
      // lies to the left of an outline that runs anticlockwise.
      const edgePoints = new Float32Array(12 * along);
      const inward = new Float32Array(12 * along);
      const strip = new Uint32Array(12 * along);
      for (let cap = 0; cap < 2; cap++) {
        const shape = cap ? far : outline;
        const theta = 2 * Math.PI * keep[cap];
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        for (let v = 0; v < along; v++) {
          const before = (v + along - 1) % along;
          const after = (v + 1) % along;
          const tx = shape[2 * after] - shape[2 * before];
          const ty = shape[2 * after + 1] - shape[2 * before + 1];
          const length = Math.hypot(tx, ty) || 1;
          // Along the finger is the ring's axis; outward is away from the axis.
          const nx = -ty / length;
          const ny = tx / length;
          for (let side = 0; side < 2; side++) {
            const at = 3 * (2 * (cap * along + v) + side);
            edgePoints.set(points.subarray(3 * (cap * along + v), 3 * (cap * along + v) + 3), at);
            if (side === 1) inward.set([ny * cos, ny * sin, nx], at);
          }
          const a = 2 * (cap * along + v);
          const b = 2 * (cap * along + after);
          strip.set([a, b, a + 1, a + 1, b, b + 1], 6 * (cap * along + v));
        }
      }
      set(edge.geometry, { position: [edgePoints, 3], inward: [inward, 3] }, strip);
    },

    /**
     * Sets the thickness of the lines for the picture that is drawn next.
     * @param {number} mmPerPixel how many millimetres a pixel of the picture is, at the cut face
     * @param {number} pixelRatio the picture's pixels per CSS pixel
     * @param {number} [share] how thick the lines are next to those on the stage: less in a small picture
     */
    scale(mmPerPixel, pixelRatio, share = 1) {
      faceMaterial.uniforms.line.value = cut.line.hatch * pixelRatio * share;
      edgeMaterial.uniforms.reach.value = cut.line.outline * pixelRatio * share * mmPerPixel;
      // In a small picture the lines of the hatching would run together: there they stand further apart.
      faceMaterial.uniforms.every.value = Math.max(cut.hatch.every, cut.line.apart * pixelRatio * mmPerPixel);
    },

    dispose() {
      made.forEach((geometry) => geometry.dispose());
      faceMaterial.dispose();
      edgeMaterial.dispose();
    },
  };
}

/** Fills a geometry, keeping its buffers while they have the right size. */
function set(geometry, attributes, indices) {
  for (const [name, [array, size]] of Object.entries(attributes)) {
    const attribute = geometry.getAttribute(name);
    if (attribute && attribute.array.length === array.length) {
      attribute.array.set(array);
      attribute.needsUpdate = true;
    } else {
      geometry.setAttribute(name, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
    }
  }
  const index = geometry.getIndex();
  if (index && index.array.length === indices.length) {
    index.array.set(indices);
    index.needsUpdate = true;
  } else {
    geometry.setIndex(new BufferAttribute(indices, 1));
  }
}
