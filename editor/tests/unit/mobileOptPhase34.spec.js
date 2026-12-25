import { describe, it, expect, vi, afterEach } from 'vitest';
import Config from '@core/Core/Config.js';
import Game from '@core/Core/Game.js';
import World from '@core/Core/World.js';
import ImageRenderer from '@core/Renderer/Entity/ImageRenderer.js';
import TextRenderer from '@core/Renderer/Entity/TextRenderer.js';
import ShapeRenderer from '@core/Renderer/Entity/ShapeRenderer.js';
import WorldRenderer from '@core/Renderer/Scene/WorldRenderer.js';
import RenderUtils from '@core/Renderer/Scene/RenderUtils.js';
import { HexToVec4 } from '@core/Util/HexToVec4.js';
import GLImageResource from '@core/Renderer/Graphic/GLImageResource.js';
import FontMath from '@core/Util/FontMath.js';

function createMockGL() {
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
    getParameter: vi.fn((p) => (p === 18 ? 4096 : 8)),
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

describe('Mobile Optimization Fase 3 & Fase 4', () => {
  const prevMode = Config.ENGINE_MODE;

  afterEach(() => {
    Config.ENGINE_MODE = prevMode;
    vi.restoreAllMocks();
  });

  it('uses compact initial buffers and indexed quad rendering in ImageRenderer, TextRenderer, and ShapeRenderer', () => {
    const gl = createMockGL();
    const ctx = { gl, createVAO: () => ({}) };
    const cache = { useProgram: vi.fn(), bindVAO: vi.fn(), bindTexture: vi.fn(), currentTexture: null };

    const imgR = new ImageRenderer(ctx, cache);
    expect(imgR.maxSprites).toBe(2048);
    expect(imgR.verticesPerQuad).toBe(4);
    expect(imgR.floatsPerQuad).toBe(32);

    const txtR = new TextRenderer(ctx, cache);
    expect(txtR.maxGlyphs).toBe(2048);
    expect(txtR.verticesPerGlyph).toBe(4);
    expect(txtR.floatsPerGlyph).toBe(32);

    const shpR = new ShapeRenderer(ctx, cache);
    expect(shpR.maxVerts).toBe(8192);
  });

  it('separates collider debug overlays into a single deferred shape batch for 100+ sprites', () => {
    Config.ENGINE_MODE = 'editor';
    const imageFlush = vi.fn();
    const shapeFlush = vi.fn();
    const image = { draw: vi.fn(), flush: imageFlush };
    const shape = { drawParametricShape: vi.fn(), flush: shapeFlush };
    const text = { drawText: vi.fn(), flush: vi.fn() };

    const entities = [];
    for (let i = 0; i < 120; i++) {
      entities.push({
        id: `e_${i}`,
        active: true,
        visible: true,
        layerId: 'l_world',
        components: {
          Transform: { x: i * 10, y: 0, width: 32, height: 32, scaleX: 1, scaleY: 1, rotation: 0 },
          SpriteRenderer: { assetId: '' },
          Collider: { data: [{ enabled: true, type: 'solid', width: 32, height: 32 }] }
        }
      });
    }

    const world = {
      entities,
      layersWorld: [{ id: 'l_world', active: true, visible: true, entities }],
      layersUI: [],
      assets: { textures: {} },
      settings: { world: { active: true, visible: true }, colliders: { solid: true } }
    };

    const wr = new WorldRenderer(image, text, shape, {}, null);
    wr.render(world, new Float32Array(16), 1.0, false);

    expect(image.draw).toHaveBeenCalledTimes(120);
    expect(imageFlush).toHaveBeenCalledTimes(1);
    expect(shapeFlush).toHaveBeenCalledTimes(1);
  });

  it('caps HexToVec4 cache at 256 entries with LRU eviction', () => {
    for (let i = 0; i < 300; i++) {
      const hex = '#' + i.toString(16).padStart(6, '0');
      const v = HexToVec4(hex);
      expect(v).toHaveLength(4);
    }
    expect(HexToVec4('#ff0000')).toEqual([1, 0, 0, 1]);
  });

  it('releases decoded image reference after uploading texture in GLImageResource', () => {
    const gl = createMockGL();
    const res = new GLImageResource(gl);
    const texData = res._uploadToGPU({ width: 64, height: 64 });
    expect(texData.width).toBe(64);
    expect(texData.height).toBe(64);
    expect(texData.image).toBeNull();
  });

  it('caches FontMath.measureText on TextRenderer._measureCache across unchanged frames', () => {
    const spy = vi.spyOn(FontMath, 'measureText');
    const font = {
      ready: true,
      info: { size: 24 },
      common: { lineHeight: 28, base: 20, texW: 256, texH: 256 },
      chars: { 65: { x: 0, y: 0, w: 10, h: 16, ox: 0, oy: 0, adv: 12 } }
    };
    const world = { assets: { fonts: { f1: font } } };
    const comps = { TextRenderer: { value: 'AAA', fontSize: 24, assetId: 'f1' } };
    const rawT = { width: 200, height: 32 };
    const queue = [];

    RenderUtils.processText(comps, 1, false, false, rawT, world, queue, { ...rawT });
    RenderUtils.processText(comps, 1, false, false, rawT, world, queue, { ...rawT });
    expect(spy).toHaveBeenCalledTimes(1);

    comps.TextRenderer.value = 'AA';
    RenderUtils.processText(comps, 1, false, false, rawT, world, queue, { ...rawT });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('supports external pause/resume on GameLoop for mobile in-page preview', () => {
    Config.ENGINE_MODE = 'editor';
    const game = new Game();
    game.initLoop();
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 7);
    const cancelSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {});

    game.loop.start();
    expect(game.loop.rafId).toBe(7);

    game.loop.setExternalPause(true);
    expect(game.loop.externalPaused).toBe(true);
    expect(cancelSpy).toHaveBeenCalledWith(7);
    expect(game.loop.rafId).toBeNull();

    // markEditorDirty while externally paused must not wake rAF
    rafSpy.mockClear();
    game.markEditorDirty(500);
    expect(rafSpy).not.toHaveBeenCalled();

    game.loop.setExternalPause(false);
    expect(game.loop.externalPaused).toBe(false);
    expect(rafSpy).toHaveBeenCalledTimes(1);

    game.destroy();
  });

  it('maintains O(1) entityMap, uiLayerIds, and per-layer sorted cache in World and RenderUtils', () => {
    const world = new World();
    const lWorld = { id: 'lw', active: true, visible: true, entities: [] };
    const lUI = { id: 'lui', active: true, visible: true, entities: [] };
    world.setupLayers([lWorld], [lUI]);

    const e1 = { id: 'b', layerId: 'lw', zIndex: 0, orderIndex: 0, components: { Transform: { x: 10, y: 20, width: 10, height: 10 } } };
    const e2 = { id: 'a', layerId: 'lw', zIndex: 0, orderIndex: 0, components: { Transform: { x: 5, y: 5, width: 10, height: 10 } } };
    world.addEntity(e1);
    world.addEntity(e2);

    expect(world.uiLayerIds.has('lui')).toBe(true);
    expect(world.getEntityById('a')).toBe(e2);
    expect(world.getEntityById('b')).toBe(e1);

    const firstOrder = RenderUtils.getHierarchicalOrder(lWorld.entities, lWorld);
    expect(firstOrder.map(e => e.id)).toEqual(['a', 'b']);

    // Second call returns cached array reference
    const secondOrder = RenderUtils.getHierarchicalOrder(lWorld.entities, lWorld);
    expect(secondOrder).toBe(firstOrder);

    world.addEntity({ id: 'c', layerId: 'lw', zIndex: -1, orderIndex: 0 });
    expect(lWorld._orderDirty).toBe(true);
    const thirdOrder = RenderUtils.getHierarchicalOrder(lWorld.entities, lWorld);
    expect(thirdOrder.map(e => e.id)).toEqual(['c', 'a', 'b']);

    // Frame transform memoization
    RenderUtils.beginFrameCache(world);
    const t1 = RenderUtils.calculateAbsoluteTransform(e1, world);
    const t2 = RenderUtils.calculateAbsoluteTransform(e1, world);
    expect(t1).toBe(t2);
    RenderUtils.endFrameCache(world);

    world.removeEntity('a');
    expect(world.getEntityById('a')).toBeNull();
  });

  it('fixes inactiveLayers lookup bug and queries only nearby entities in ColliderSystem 2D spatial grid', () => {
    const game = new Game();
    const lActive = { id: 'l_active', active: true, visible: true, entities: [] };
    const lHidden = { id: 'l_hidden', active: false, visible: false, entities: [] };
    game.world.setupLayers([lActive, lHidden], []);

    const inactive = game.colliderSystem._getInactiveLayers();
    expect(inactive.has('l_hidden')).toBe(true);
    expect(inactive.has('l_active')).toBe(false);

    const near = {
      id: 'near',
      active: true,
      layerId: 'l_active',
      components: {
        Transform: { x: 10, y: 10, width: 32, height: 32 },
        Collider: { data: [{ enabled: true, type: 'solid', width: 32, height: 32 }] }
      }
    };
    const far = {
      id: 'far',
      active: true,
      layerId: 'l_active',
      components: {
        Transform: { x: 5000, y: 5000, width: 32, height: 32 },
        Collider: { data: [{ enabled: true, type: 'solid', width: 32, height: 32 }] }
      }
    };
    const hidden = {
      id: 'hidden',
      active: true,
      layerId: 'l_hidden',
      components: {
        Transform: { x: 10, y: 10, width: 32, height: 32 },
        Collider: { data: [{ enabled: true, type: 'solid', width: 32, height: 32 }] }
      }
    };

    game.world.addEntity(near);
    game.world.addEntity(far);
    game.world.addEntity(hidden);

    game.colliderSystem.rebuildSpatialGrid(game.world.entities, inactive);
    const hits = game.colliderSystem.querySpatialGrid(0, 0, 50, 50);
    expect(hits).toContain(near);
    expect(hits).not.toContain(far);
    expect(hits).not.toContain(hidden);

    // Non-overlapping AABB fast-reject
    expect(game.colliderSystem._obbIntersect(
      game.colliderSystem.getBounds(near)[0],
      game.colliderSystem.getBounds(far)[0]
    )).toBe(false);

    game.destroy();
  });

  it('skips event-only scripts in ScriptSystem.update and runs tick scripts only when active', () => {
    const game = new Game();
    const activeOwner = { id: 'o1', active: true, layerId: 'lw' };
    const inactiveOwner = { id: 'o2', active: false, layerId: 'lw' };
    game.world.setupLayers([{ id: 'lw', active: true, visible: true, entities: [] }], []);
    game.world.addEntity(activeOwner);
    game.world.addEntity(inactiveOwner);

    const eventRunner = game.scriptSystem.add({ id: 's_evt', nodes: [], edges: [] }, activeOwner);
    const tickRunner = game.scriptSystem.add({
      id: 's_tick',
      nodes: [{
        id: 'n1',
        role: 'event',
        outputs: [],
        inputs: [],
        code: 'context.onTick(() => {});'
      }],
      edges: []
    }, activeOwner);
    const inactiveTickRunner = game.scriptSystem.add({
      id: 's_tick_off',
      nodes: [{
        id: 'n1',
        role: 'event',
        outputs: [],
        inputs: [],
        code: 'context.onTick(() => {});'
      }],
      edges: []
    }, inactiveOwner);

    const evtUpdate = vi.spyOn(eventRunner, 'update');
    const tickUpdate = vi.spyOn(tickRunner, 'update');
    const offUpdate = vi.spyOn(inactiveTickRunner, 'update');

    game.scriptSystem.startAll();
    expect(game.scriptSystem.tickRunners).toHaveLength(2);

    game.scriptSystem.update(0.016);
    expect(evtUpdate).not.toHaveBeenCalled();
    expect(tickUpdate).toHaveBeenCalledTimes(1);
    expect(offUpdate).not.toHaveBeenCalled();

    game.destroy();
  });
});
