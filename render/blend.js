// The picture at rest (design document, section 17, "Quality ramp"): a few frames, each
// shifted by part of a pixel, blended into one. That smooths every edge and every glint
// far beyond what one frame can. three.js r188 no longer ships a pass for it, so this is
// own code: each frame is drawn on the canvas as usual, copied, added to a sum, and the
// mean so far is put back on the canvas.

import {
  AddEquation, CustomBlending, FramebufferTexture, HalfFloatType, Mesh, NearestFilter, NoBlending, OneFactor,
  OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget,
} from '../vendor/three-r188/three.module.js';

/**
 * Where each frame of a blend is shifted to, in pixels from the middle: eight places
 * that share no row and no column of a 16 × 16 grid, and whose mean is the middle, so
 * the blended picture lies where a single frame does.
 */
export const SHIFTS = [[1, -3], [-1, 3], [5, 1], [-3, -5], [-5, 5], [-7, -1], [3, 7], [7, -7]]
  .map(([x, y]) => [x / 16, y / 16]);

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// The values are passed on as they are: they were tone mapped and coded when the frame was drawn.
const FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform float scale;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(map, vUv) * scale;
  }
`;

/**
 * @param {import('../vendor/three-r188/three.module.js').WebGLRenderer} renderer
 * @returns {{take: (index: number) => void, dispose: () => void} | null} null where the
 *   graphics card cannot keep the sum (no float render targets): the picture then stays
 *   at one frame
 */
export function createBlender(renderer) {
  if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) return null;

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new PlaneGeometry(2, 2);
  const material = new ShaderMaterial({
    uniforms: { map: { value: null }, scale: { value: 1 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    depthTest: false,
    depthWrite: false,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneFactor,
  });
  const quad = new Mesh(geometry, material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);

  const size = new Vector2();
  let frame = null; // the frame just drawn, copied from the canvas
  let sum = null; // the frames so far, added up

  function fit() {
    renderer.getDrawingBufferSize(size);
    if (frame && frame.image.width === size.x && frame.image.height === size.y) return;
    frame?.dispose();
    sum?.dispose();
    frame = new FramebufferTexture(size.x, size.y);
    sum = new WebGLRenderTarget(size.x, size.y, {
      type: HalfFloatType, depthBuffer: false, magFilter: NearestFilter, minFilter: NearestFilter,
    });
  }

  function draw(map, scale, blending, target) {
    material.uniforms.map.value = map;
    material.uniforms.scale.value = scale;
    material.blending = blending;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }

  return {
    /**
     * Takes the frame that was just drawn on the canvas as frame `index` of a blend (0 for
     * the first), and leaves the mean of the frames so far on the canvas.
     */
    take(index) {
      fit();
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(frame);
      // The first frame replaces the sum, the others are added to it.
      draw(frame, 1, index === 0 ? NoBlending : CustomBlending, sum);
      // The first frame is on the canvas already; from the second on, the mean takes its place.
      if (index > 0) draw(sum.texture, 1 / (index + 1), NoBlending, null);
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClear;
    },
    dispose() {
      frame?.dispose();
      sum?.dispose();
      geometry.dispose();
      material.dispose();
      frame = null;
      sum = null;
    },
  };
}
