// The shadows (design document, section 17, "Shadows"): two soft dark patches on the floor
// under each standing ring, a wide faint one and a small darker one at the contact point.
// No shadow maps. A patch is an ellipse that is darkest in the middle: its darkness is its
// opacity × exp(−falloff × r²) × (1 − r⁴), with r = 0 in the middle and r = 1 on the edge.

import { Color, Group, Mesh, PlaneGeometry, ShaderMaterial } from '../vendor/three-r188/three.module.js';

const VERTEX = /* glsl */ `
  varying vec2 vPlace;
  void main() {
    vPlace = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The colour is written as it is, past the tone curve: a shadow is ink on the page's backdrop.
const FRAGMENT = /* glsl */ `
  uniform vec3 colour;
  uniform float opacity;
  uniform float falloff;
  varying vec2 vPlace;
  void main() {
    float r2 = dot(vPlace, vPlace);
    if (r2 >= 1.0) discard;
    gl_FragColor = vec4(colour, opacity * exp(-falloff * r2) * (1.0 - r2 * r2));
    #include <colorspace_fragment>
  }
`;

/**
 * Makes the patches of the shadows.
 * @param {{colour: string, falloff: number}} shadows the `shadows` part of library/scene.json
 * @returns {{
 *   make: () => Group,
 *   fit: (group: Group, patches: {along: number, across: number, opacity: number}[]) => void,
 *   dispose: () => void,
 * }} `make` gives the patches of one ring as a group that lies on the floor: it is turned
 *   with the ring. `fit` sizes them: `along` runs along the ring's diameter and `across`
 *   along its axis
 */
export function createShadows(shadows) {
  // One square on the floor, a millimetre each way; every patch is that square, stretched.
  const geometry = new PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const colour = new Color(shadows.colour);
  const materials = [];

  return {
    make() {
      const group = new Group();
      for (let order = 0; order < 2; order++) {
        const material = new ShaderMaterial({
          uniforms: { colour: { value: colour }, opacity: { value: 0 }, falloff: { value: shadows.falloff } },
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT,
          transparent: true,
          depthWrite: false,
        });
        materials.push(material);
        const mesh = new Mesh(geometry, material);
        // Drawn before the rings, the wide patch first.
        mesh.renderOrder = -2 + order;
        group.add(mesh);
      }
      return group;
    },
    fit(group, patches) {
      patches.forEach((patch, order) => {
        const mesh = group.children[order];
        mesh.scale.set(patch.along, 1, patch.across);
        mesh.material.uniforms.opacity.value = patch.opacity;
      });
    },
    dispose() {
      geometry.dispose();
      materials.forEach((material) => material.dispose());
      materials.length = 0;
    },
  };
}
