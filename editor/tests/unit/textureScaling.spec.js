import { describe, it, expect, vi, afterEach } from 'vitest';
import GLImageResource from '@core/Renderer/Graphic/GLImageResource.js';
import ImageRenderer from '@core/Renderer/Entity/ImageRenderer.js';
import TilemapRenderer from '@core/Renderer/Scene/TilemapRenderer.js';
import { SettingsSyncHandler } from '@core/Editor/Sync/SettingsSyncHandler.js';

function createMockGL(maxTextureSize = 4096) {
  return {
    TEXTURE_2D: 1,
    TEXTURE0: 100,
    NEAREST: 2,
    LINEAR: 3,
    RGBA: 4,
    UNSIGNED_BYTE: 5,
    ARRAY_BUFFER: 6,
    ELEMENT_ARRAY_BUFFER: 15,
    DYNAMIC_DRAW: 7,
    STATIC_DRAW: 16,
    UNSIGNED_SHORT: 17,
    TRIANGLES: 8,
    FLOAT: 9,
    VERTEX_SHADER: 10,
    FRAGMENT_SHADER: 11,
    MAX_TEXTURE_IMAGE_UNITS: 12,
    MAX_TEXTURE_SIZE: 18,
    TEXTURE_MIN_FILTER: 13,
    TEXTURE_MAG_FILTER: 14,
    TEXTURE_WRAP_S: 19,
    TEXTURE_WRAP_T: 20,
    CLAMP_TO_EDGE: 21,
    UNPACK_ALIGNMENT: 22,
    COMPILE_STATUS: 23,
    getParameter: vi.fn((p) => (p === 18 ? maxTextureSize : 8)),
    getExtension: vi.fn(() => null),
    createTexture: vi.fn(() => ({ id: 'tex' })),
    bindTexture: vi.fn(),
    pixelStorei: vi.fn(),
    texImage2D: vi.fn(),
    texParameteri: vi.fn(),
    createShader: vi.fn(() => ({})),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => true),
    getShaderInfoLog: vi.fn(() => ''),
    createProgram: vi.fn(() => ({})),
    attachShader: vi.fn(),
    bindAttribLocation: vi.fn(),
    linkProgram: vi.fn(),
    getUniformLocation: vi.fn(() => ({})),
    createBuffer: vi.fn(() => ({})),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    bufferSubData: vi.fn(),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    activeTexture: vi.fn(),
    uniformMatrix4fv: vi.fn(),
    uniform1iv: vi.fn(),
    uniform1i: vi.fn(),
    uniform1f: vi.fn(),
    uniform4fv: vi.fn(),
    drawArrays: vi.fn(),
    drawElements: vi.fn()
  };
}

function mockOffscreenCanvas() {
  const drawImage = vi.fn();
  const origCreateElement = document.createElement.bind(document);
  const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
    if (tag === 'canvas') {
      return {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage })
      };
    }
    return origCreateElement(tag);
  });
  return { drawImage, spy };
}

describe('Fase 2 - Texture Downscaling & Logical Dimensions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('downscales GPU upload using textureScale while preserving logical width and height', () => {
    const gl = createMockGL(4096);
    const { drawImage } = mockOffscreenCanvas();
    const res = new GLImageResource(gl, { textureScale: 0.5, maxTextureSize: 0 });

    const tex = res._uploadToGPU({ width: 1024, height: 512 });

    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 512, 256);
    expect(tex.width).toBe(1024);
    expect(tex.height).toBe(512);
    expect(tex.gpuWidth).toBe(512);
    expect(tex.gpuHeight).toBe(256);
    expect(tex.image).toBeNull();
  });

  it('clamps GPU texture dimensions by configured maxTextureSize without losing logical size', () => {
    const gl = createMockGL(4096);
    const { drawImage } = mockOffscreenCanvas();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = new GLImageResource(gl, { textureScale: 1, maxTextureSize: 1024 });

    const tex = res._uploadToGPU({ width: 2048, height: 1024 });

    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1024, 512);
    expect(tex.width).toBe(2048);
    expect(tex.height).toBe(1024);
    expect(tex.gpuWidth).toBe(1024);
    expect(tex.gpuHeight).toBe(512);
  });

  it('applies both textureScale and maxTextureSize together', () => {
    const gl = createMockGL(4096);
    const { drawImage } = mockOffscreenCanvas();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const res = new GLImageResource(gl, { textureScale: 0.75, maxTextureSize: 1024 });

    // 4000 * 0.75 = 3000 -> clamped to 1024x512
    const tex = res._uploadToGPU({ width: 4000, height: 2000 });

    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1024, 512);
    expect(tex.width).toBe(4000);
    expect(tex.height).toBe(2000);
    expect(tex.gpuWidth).toBe(1024);
    expect(tex.gpuHeight).toBe(512);
  });

  it('keeps sprite UVs identical when texture is downscaled to 50%', () => {
    const gl = createMockGL(4096);
    const ctx = { gl, createVAO: () => ({}) };
    const cache = { useProgram: vi.fn(), bindVAO: vi.fn(), bindTexture: vi.fn(), currentTexture: null };
    const renderer = new ImageRenderer(ctx, cache);

    const texFull = { glTexture: { id: 1 }, width: 256, height: 256, gpuWidth: 256, gpuHeight: 256 };
    const texHalf = { glTexture: { id: 2 }, width: 256, height: 256, gpuWidth: 128, gpuHeight: 128 };
    const frame = { x: 64, y: 32, w: 64, h: 64 };
    const tf = { x: 0, y: 0, width: 64, height: 64, rotation: 0 };
    const proj = new Float32Array(16);

    renderer.draw(texFull, frame, tf, {}, proj);
    const uvsFull = [renderer.bufferData[2], renderer.bufferData[3], renderer.bufferData[10], renderer.bufferData[19]];
    renderer.bufferIndex = 0;
    renderer.boundTextures = [];

    renderer.draw(texHalf, frame, tf, {}, proj);
    const uvsHalf = [renderer.bufferData[2], renderer.bufferData[3], renderer.bufferData[10], renderer.bufferData[19]];

    expect(uvsHalf).toEqual(uvsFull);
    expect(uvsHalf).toEqual([0.25, 0.125, 0.5, 0.375]);
  });

  it('keeps tilemap column count and UV sampling aligned when tileset is downscaled', () => {
    const drawQuad = vi.fn();
    const tr = new TilemapRenderer({ drawQuad, flush: vi.fn() }, { flush: vi.fn() }, {});
    const tm = {
      assetId: 'ts1',
      width: 32,
      height: 32,
      data: { '0,0': 3 } // row 0, col 2 on a 4-col tileset (logical 128px wide)
    };
    const entity = { id: 'e1', opacity: 1, components: { Transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 }, Tilemap: tm } };
    const world = {
      assets: {
        textures: {
          ts1: { glTexture: { id: 9 }, width: 128, height: 128, gpuWidth: 64, gpuHeight: 64 }
        }
      }
    };

    tr.renderEntity(entity, world, new Float32Array(16), 1.0, { deferFlush: true });
    expect(drawQuad).toHaveBeenCalledTimes(1);
    const [, src] = drawQuad.mock.calls[0];
    expect(src.x).toBe(64);
    expect(src.y).toBe(0);
    expect(src.w).toBe(32);
    expect(src.h).toBe(32);
  });

  it('updates GLImageResource options live via SettingsSyncHandler', () => {
    const setOptions = vi.fn();
    const ctx = {
      game: { resourceProfile: { maxDpr: 2, textureScale: 1, maxTextureSize: 0 } },
      world: { settings: {} },
      assetLoader: { imageResource: { setOptions } }
    };
    const handler = new SettingsSyncHandler(ctx);

    handler.onUpdateProjectSettings({
      resourceProfile: { textureScale: 0.5, maxTextureSize: 1024 }
    });

    expect(setOptions).toHaveBeenCalledWith({
      textureScale: 0.5,
      maxTextureSize: 1024
    });
  });
});
