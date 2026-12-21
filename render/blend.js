// The picture at rest (design document, section 17, "Quality ramp"): a few frames, each
// shifted by part of a pixel, blended into one. That smooths every edge and every glint
// far beyond what one frame can. three.js r188 no longer ships a pass for it, so this is
// own code: each frame is drawn on the canvas as usual, copied, added to a sum, and the
// mean so far is put back on the canvas.

import {
  AddEquation, ConstantAlphaFactor, CustomBlending, FramebufferTexture, HalfFloatType, Mesh, NearestFilter, NoBlending,
  OneFactor, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget,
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
 * @returns {{take: (index: number) => void, show: (count: number) => void, dispose: () => void} | null} null where the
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
    /**
     * Puts the mean of the first `count` frames back on the canvas, after something else
     * was drawn there (a small picture). Only while the canvas has the size it had then.
     * @returns {boolean} false when there is nothing to put back
     */
    show(count) {
      renderer.getDrawingBufferSize(size);
      if (!sum || count < 1 || frame.image.width !== size.x || frame.image.height !== size.y) return false;
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      draw(sum.texture, 1 / count, NoBlending, null);
      renderer.autoClear = autoClear;
      return true;
    },
    /** The graphics card lost everything: what was kept is gone. */
    forget() {
      frame?.dispose();
      sum?.dispose();
      frame = null;
      sum = null;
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

/**
 * A cross-fade from one picture to the next (section 9: with "reduce motion" set, views
 * cross-fade; so does the move to and from the flat Real size view). The picture on the
 * canvas is kept, and laid over the frames that follow, fading out.
 * @param {import('../vendor/three-r188/three.module.js').WebGLRenderer} renderer
 * @returns {{keep: () => void, over: (share: number) => void, drop: () => void, dispose: () => void}}
 */
export function createFader(renderer) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new PlaneGeometry(2, 2);
  // The canvas becomes the kept picture × (1 − share) + what is on it × share.
  const material = new ShaderMaterial({
    uniforms: { map: { value: null }, scale: { value: 1 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    depthTest: false,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: ConstantAlphaFactor,
  });
  const quad = new Mesh(geometry, material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const size = new Vector2();
  let kept = null;

  return {
    /** Keeps the picture that was just drawn on the canvas. */
    keep() {
      renderer.getDrawingBufferSize(size);
      if (!kept || kept.image.width !== size.x || kept.image.height !== size.y) {
        kept?.dispose();
        kept = new FramebufferTexture(size.x, size.y);
      }
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(kept);
    },
    /** Lays the kept picture over the canvas: `share` is how much of the new picture shows, from 0 to 1. */
    over(share) {
      renderer.getDrawingBufferSize(size);
      if (!kept || kept.image.width !== size.x || kept.image.height !== size.y) return;
      material.uniforms.map.value = kept;
      material.uniforms.scale.value = 1 - share;
      material.blendAlpha = share;
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.autoClear = autoClear;
    },
    drop() {
      kept?.dispose();
      kept = null;
    },
    dispose() {
      kept?.dispose();
      geometry.dispose();
      material.dispose();
      kept = null;
    },
  };
}
