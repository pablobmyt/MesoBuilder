// GPU Instanced Sprite Pass for PixiJS v8 (WebGL2 drawElementsInstanced).
// Renders thousands of quads from a flat Float32Array in a single draw call per atlas page.

import { INSTANCE_STRIDE } from './render-soa-buffer.js';

const VERTEX_SHADER = `
  in vec2 aPosition;
  in vec4 aInstPosScale; // x, y, w, h
  in vec4 aInstUV;       // u0, v0, u1, v1
  in vec4 aInstParams;   // alpha, shear, rotation, pageIndex

  uniform mat3 uProjectionMatrix;
  uniform mat3 uWorldTransformMatrix;
  uniform mat3 uTransformMatrix;

  out vec2 vUV;
  out float vAlpha;

  void main(void) {
    vec2 local = aPosition * aInstPosScale.zw;
    // Apply wind shear relative to bottom edge (aPosition.y == 1.0 is bottom)
    local.x += (aPosition.y - 1.0) * aInstParams.y * aInstPosScale.w;
    if (aInstParams.z != 0.0) {
      float c = cos(aInstParams.z);
      float s = sin(aInstParams.z);
      vec2 halfSz = aInstPosScale.zw * 0.5;
      vec2 centered = local - halfSz;
      local = vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + halfSz;
    }
    vec2 worldPos = aInstPosScale.xy + local;
    vec3 projected = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(worldPos, 1.0);
    gl_Position = vec4(projected.xy, 0.0, 1.0);

    vUV = mix(aInstUV.xy, aInstUV.zw, aPosition);
    vAlpha = aInstParams.x;
  }
`;

const FRAGMENT_SHADER = `
  in vec2 vUV;
  in float vAlpha;

  uniform sampler2D uTexture;

  out vec4 finalColor;

  void main(void) {
    vec4 tex = texture(uTexture, vUV);
    finalColor = vec4(tex.rgb * vAlpha, tex.a * vAlpha);
  }
`;

export function createInstancedSpritePass(PIXI, parentContainer, initialCapacity = 4096) {
  let capacity = Math.max(256, initialCapacity | 0);
  let instanceData = new Float32Array(capacity * INSTANCE_STRIDE);

  const quadBuffer = new PIXI.Buffer({
    data: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.STATIC
  });
  const indexBuffer = new PIXI.Buffer({
    data: new Uint16Array([0, 1, 2, 0, 2, 3]),
    usage: PIXI.BufferUsage.INDEX | PIXI.BufferUsage.STATIC
  });
  let instBuffer = new PIXI.Buffer({
    data: instanceData,
    usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.DYNAMIC
  });

  const strideBytes = INSTANCE_STRIDE * 4;
  const geometry = new PIXI.Geometry({
    attributes: {
      aPosition: { buffer: quadBuffer, format: 'float32x2', stride: 8, offset: 0 },
      aInstPosScale: { buffer: instBuffer, format: 'float32x4', stride: strideBytes, offset: 0, instance: true },
      aInstUV: { buffer: instBuffer, format: 'float32x4', stride: strideBytes, offset: 16, instance: true },
      aInstParams: { buffer: instBuffer, format: 'float32x4', stride: strideBytes, offset: 32, instance: true }
    },
    indexBuffer,
    instanceCount: 0
  });

  const glProgram = PIXI.GlProgram.from({
    vertex: VERTEX_SHADER,
    fragment: FRAGMENT_SHADER,
    name: 'meso-instanced-sprite'
  });

  const shader = new PIXI.Shader({
    glProgram,
    resources: {
      uTexture: PIXI.Texture.WHITE.source
    }
  });

  const mesh = new PIXI.Mesh({ geometry, shader });
  mesh.visible = false;
  parentContainer.addChild(mesh);

  function ensureCapacity(required) {
    if (required <= capacity) return;
    while (capacity < required) capacity *= 2;
    instanceData = new Float32Array(capacity * INSTANCE_STRIDE);
    instBuffer.destroy();
    instBuffer = new PIXI.Buffer({
      data: instanceData,
      usage: PIXI.BufferUsage.VERTEX | PIXI.BufferUsage.DYNAMIC
    });
    geometry.attributes.aInstPosScale.buffer = instBuffer;
    geometry.attributes.aInstUV.buffer = instBuffer;
    geometry.attributes.aInstParams.buffer = instBuffer;
  }

  // Uploads flat Float32Array slice directly to GPU via bufferSubData (Buffer.update)
  function renderBatch(texture, flatData, count) {
    if (!count || !texture) {
      mesh.visible = false;
      return;
    }
    ensureCapacity(count);
    const floatCount = count * INSTANCE_STRIDE;
    instanceData.set(flatData.subarray(0, floatCount));
    instBuffer.update(floatCount * 4);
    geometry.instanceCount = count;
    shader.resources.uTexture = texture.source;
    mesh.visible = true;
  }

  function hide() {
    mesh.visible = false;
    geometry.instanceCount = 0;
  }

  function destroy() {
    mesh.destroy();
    geometry.destroy();
    quadBuffer.destroy();
    indexBuffer.destroy();
    instBuffer.destroy();
  }

  return { mesh, renderBatch, hide, destroy };
}
