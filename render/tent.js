// The light tents (design document, section 17, "The tent"): a bright dome, four soft-box
// cards and three narrow dark cards, built in code and turned into an environment map once
// at start. A polished ring shows little else than its surroundings, so this is the look.
// Two tents: warm for yellow and rose gold, neutral for the white metals. Every number
// comes from library/scene.json. Scene units are millimetres, y is up; radiance is linear.

import {
  BackSide, Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene,
  ShaderMaterial, SphereGeometry, Vector3,
} from '../vendor/three-r188/three.module.js';

// The shader takes at most this many stops of the dome; test/scene.test.js keeps the data within it.
const MAX_STOPS = 8;

const DOME_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The radiance of the dome by the angle from the zenith, as a share of the half circle
// down to the nadir, with straight lines between the stops.
const DOME_FRAGMENT = /* glsl */ `
  uniform float stopAt[${MAX_STOPS}];
  uniform vec3 stopRadiance[${MAX_STOPS}];
  uniform int stops;
  varying vec3 vDirection;
  void main() {
    float share = acos(clamp(normalize(vDirection).y, -1.0, 1.0)) / 3.141592653589793;
    vec3 radiance = stopRadiance[0];
    for (int i = 1; i < ${MAX_STOPS}; i++) {
      if (i >= stops) break;
      float t = clamp((share - stopAt[i - 1]) / (stopAt[i] - stopAt[i - 1]), 0.0, 1.0);
      radiance = mix(radiance, stopRadiance[i], t);
    }
    gl_FragColor = vec4(radiance, 1.0);
  }
`;

/**
 * One tent as a scene, ready to be turned into an environment map.
 * @param {string} name a key of `tents` in library/scene.json: 'warm' or 'neutral'
 * @param {object} scene library/scene.json
 * @returns {{scene: Scene, dispose: () => void}}
 */
export function buildTent(name, scene) {
  const { tent } = scene;
  const { dome, tint } = scene.tents[name];
  const tentScene = new Scene();
  const disposables = [];

  // The dome. Below the horizon it takes the tent's tint; the horizon itself does not, so
  // the colour runs in from there to the next stop.
  const stopAt = new Array(MAX_STOPS).fill(1);
  const stopRadiance = Array.from({ length: MAX_STOPS }, () => new Vector3());
  dome.forEach(([share, radiance], i) => {
    const tinted = share > tent.horizon ? tint : [1, 1, 1];
    stopAt[i] = share;
    stopRadiance[i].set(radiance * tinted[0], radiance * tinted[1], radiance * tinted[2]);
  });
  const domeGeometry = new SphereGeometry(tent.domeRadius, 48, 32);
  const domeMaterial = new ShaderMaterial({
    uniforms: { stopAt: { value: stopAt }, stopRadiance: { value: stopRadiance }, stops: { value: dome.length } },
    vertexShader: DOME_VERTEX,
    fragmentShader: DOME_FRAGMENT,
    side: BackSide,
    depthWrite: false,
  });
  tentScene.add(new Mesh(domeGeometry, domeMaterial));
  disposables.push(domeGeometry, domeMaterial);

  // The cards: flat rectangles that face one point. A dark card takes the tent's tint.
  const faces = new Vector3(...tent.faces);
  for (const card of tent.cards) {
    const radiance = card.radiance[name];
    const tinted = card.tinted ? tint : [1, 1, 1];
    const geometry = new PlaneGeometry(card.size[0], card.size[1]);
    const material = new MeshBasicMaterial({
      color: new Color().setRGB(radiance * tinted[0], radiance * tinted[1], radiance * tinted[2]),
      side: DoubleSide,
    });
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...card.centre);
    mesh.lookAt(faces);
    tentScene.add(mesh);
    disposables.push(geometry, material);
  }

  return { scene: tentScene, dispose: () => disposables.forEach((item) => item.dispose()) };
}

/**
 * Turns every tent into an environment map. Run once at start, and again after the
 * browser lost the 3D context: the maps live on the graphics card.
 * @param {import('../vendor/three-r188/three.module.js').WebGLRenderer} renderer
 * @param {object} scene library/scene.json
 * @returns {{maps: Record<string, import('../vendor/three-r188/three.module.js').Texture>, dispose: () => void}}
 *   a map per tent name
 */
export function bakeTents(renderer, scene) {
  const { sigma, near, far } = scene.tent.bake;
  const generator = new PMREMGenerator(renderer);
  const targets = [];
  const maps = {};
  for (const name of Object.keys(scene.tents)) {
    const tent = buildTent(name, scene);
    const target = generator.fromScene(tent.scene, sigma, near, far);
    tent.dispose();
    targets.push(target);
    maps[name] = target.texture;
  }
  generator.dispose();
  return { maps, dispose: () => targets.forEach((target) => target.dispose()) };
}
