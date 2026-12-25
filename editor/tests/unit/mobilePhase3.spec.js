import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import Config from '@core/Core/Config.js';
import Game from '@core/Core/Game.js';
import GLContext from '@core/Renderer/Graphic/GLContext.js';
import GLImageResource from '@core/Renderer/Graphic/GLImageResource.js';
import RendererManager from '@core/Renderer/RendererManager.js';
import RenderUtils from '@core/Renderer/Scene/RenderUtils.js';
import WorldRenderer from '@core/Renderer/Scene/WorldRenderer.js';
import ImageRenderer from '@core/Renderer/Entity/ImageRenderer.js';
import TilemapRenderer from '@core/Renderer/Scene/TilemapRenderer.js';
import { TilemapMath } from '@core/System/TilemapSystem/TilemapMath.js';
import TransformTool from '@core/Editor/TransformTool.js';
import { MapToCanvasPixels } from '@core/Util/MapToCanvasPixels.js';
import AssetLoader from '@core/Loader/AssetLoader.js';
import AudioSystem from '@core/System/AudioSystem.js';

function createMockGL() {
  return {
    BLEND: 1,
    SRC_ALPHA: 2,
    ONE_MINUS_SRC_ALPHA: 3,
    DEPTH_TEST: 4,
    CULL_FACE: 5,
    DITHER: 6,
    enable: vi.fn(),
    disable: vi.fn(),
    blendFunc: vi.fn(),
    getExtension: vi.fn(() => null),
    deleteTexture: vi.fn()
  };
}

describe('Mobile Phase 3 — Performance, Memory & Runtime Lifecycle', () => {
  const prevMode = Config.ENGINE_MODE;

  afterEach(() => {
    Config.ENGINE_MODE = prevMode;
    vi.restoreAllMocks();
  });

  describe('GLContext options & context recovery', () => {
    it('disables preserveDrawingBuffer and uses default powerPreference in runtime mode', () => {
      Config.ENGINE_MODE = 'runtime';
      const mockGL = createMockGL();
      const canvas = document.createElement('canvas');
      canvas.getContext = vi.fn(() => mockGL);

      const ctx = new GLContext(canvas);
      expect(canvas.getContext).toHaveBeenCalledWith(
        'webgl2',
        expect.objectContaining({
          preserveDrawingBuffer: false,
          powerPreference: 'default'
        })
      );
      ctx.destroy();
    });

    it('disables preserveDrawingBuffer and keeps high-performance in editor mode', () => {
      Config.ENGINE_MODE = 'editor';
      const mockGL = createMockGL();
      const canvas = document.createElement('canvas');
      canvas.getContext = vi.fn(() => mockGL);

      const ctx = new GLContext(canvas);
      expect(canvas.getContext).toHaveBeenCalledWith(
        'webgl2',
        expect.objectContaining({
          preserveDrawingBuffer: false,
          powerPreference: 'high-performance'
        })
      );
      ctx.destroy();
    });

    it('handles webglcontextlost and webglcontextrestored cleanly', () => {
      Config.ENGINE_MODE = 'runtime';
      const mockGL = createMockGL();
      const canvas = document.createElement('canvas');
      canvas.getContext = vi.fn(() => mockGL);

      const onLost = vi.fn();
      const onRestored = vi.fn();
      const ctx = new GLContext(canvas, { onContextLost: onLost, onContextRestored: onRestored });

      const lostEvent = new Event('webglcontextlost', { cancelable: true });
      canvas.dispatchEvent(lostEvent);
      expect(lostEvent.defaultPrevented).toBe(true);
      expect(ctx.isContextLost).toBe(true);
      expect(onLost).toHaveBeenCalledTimes(1);

      mockGL.enable.mockClear();
      canvas.dispatchEvent(new Event('webglcontextrestored'));
      expect(ctx.isContextLost).toBe(false);
      expect(mockGL.enable).toHaveBeenCalledWith(mockGL.BLEND);
      expect(onRestored).toHaveBeenCalledTimes(1);

      ctx.destroy();
    });
  });

  describe('GameLoop background suspend & resume', () => {
    let origHidden;

    beforeEach(() => {
      origHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    });

    afterEach(() => {
      if (origHidden) {
        Object.defineProperty(document, 'hidden', origHidden);
      } else {
        delete document.hidden;
      }
    });

    it('suspends loop and audio on visibilitychange hidden and resumes cleanly', () => {
      Config.ENGINE_MODE = 'runtime';
      const game = new Game();
      game.initLoop();

      const suspendAudio = vi.fn(async () => {});
      const unlockAudio = vi.fn(async () => {});
      game.audioSystem.context = { state: 'running', suspend: suspendAudio, resume: vi.fn(async () => {}) };
      game.audioSystem.unlockAudio = unlockAudio;

      const suspendSpy = vi.fn();
      const resumeSpy = vi.fn();
      game.events.on('game:suspend', suspendSpy);
      game.events.on('game:resume-visibility', resumeSpy);

      game.loop.start();
      expect(game.isRunning).toBe(true);
      expect(game.loop.isSuspended).toBe(false);

      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));

      expect(game.loop.isSuspended).toBe(true);
      expect(suspendAudio).toHaveBeenCalledTimes(1);
      expect(suspendSpy).toHaveBeenCalledTimes(1);

      game.loop.accumulator = 999;
      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));

      expect(game.loop.isSuspended).toBe(false);
      expect(game.loop.accumulator).toBe(0);
      expect(unlockAudio).toHaveBeenCalledTimes(1);
      expect(resumeSpy).toHaveBeenCalledTimes(1);

      game.destroy();
    });

    it('suspends and resumes loop on visibilitychange hidden in editor mode', () => {
      Config.ENGINE_MODE = 'editor';
      const game = new Game();
      game.initLoop();

      game.loop.start();
      expect(game.isRunning).toBe(true);
      expect(game.loop.isSuspended).toBe(false);

      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(game.loop.isSuspended).toBe(true);

      Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(game.loop.isSuspended).toBe(false);

      game.destroy();
    });
  });

  describe('MapToCanvasPixels cachedRect & mobile DPR cap', () => {
    it('uses cachedRect without calling getBoundingClientRect when provided', () => {
      const getRect = vi.fn(() => ({ left: 0, top: 0, width: 100, height: 100 }));
      const canvas = { width: 400, height: 200, getBoundingClientRect: getRect };
      const cachedRect = { left: 10, top: 20, width: 200, height: 100 };

      const p = MapToCanvasPixels({ clientX: 60, clientY: 70 }, canvas, cachedRect);
      expect(getRect).not.toHaveBeenCalled();
      expect(p).toEqual({ px: 100, py: 100 });
    });

    it('caps mobile editor DPR to 1.25 when game.isMobileEditor is true', () => {
      Config.ENGINE_MODE = 'editor';
      const origDpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
      Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
      try {
        const dpr = RendererManager.prototype._getEffectiveDPR.call({
          game: { isMobileEditor: true, world: { settings: {} } }
        });
        expect(dpr).toBe(1.25);

        const desktopDpr = RendererManager.prototype._getEffectiveDPR.call({
          game: { isMobileEditor: false, world: { settings: {} } }
        });
        expect(desktopDpr).toBe(2);
      } finally {
        if (origDpr) {
          Object.defineProperty(window, 'devicePixelRatio', origDpr);
        } else {
          delete window.devicePixelRatio;
        }
      }
    });

    it('preserves Tilemap.data and _placedTiles by reference in TransformTool._createSnapshot', () => {
      const tileData = { '0,0': 1 };
      const placedTiles = [{ x: 0, y: 0, tileId: 1 }];
      const ent = {
        id: 'ent_map',
        active: true,
        visible: true,
        components: {
          Transform: { x: 10, y: 20, width: 32, height: 32 },
          Tilemap: { width: 32, height: 32, data: tileData, _placedTiles: placedTiles }
        },
        _editor: {}
      };
      const fakeTool = {
        selection: { selectedList: [ent] },
        _isInteractive: () => true,
        _cloneComponentsForTransform: TransformTool.prototype._cloneComponentsForTransform
      };
      const snap = TransformTool.prototype._createSnapshot.call(fakeTool);
      expect(snap[0].components.Transform).not.toBe(ent.components.Transform);
      expect(snap[0].components.Tilemap.data).toBe(tileData);
      expect(snap[0].components.Tilemap._placedTiles).toBe(placedTiles);
    });
  });

  describe('Fase 3 — Frame Cache, Frustum Culling & Adaptive Editor Loop', () => {
    it('builds and clears O(1) entity and layer cache via RenderUtils.beginFrameCache/endFrameCache', () => {
      const parent = { id: 'p1', active: true, visible: true, layerId: 'l1' };
      const child = { id: 'c1', active: true, visible: true, parentId: 'p1', layerId: 'l1' };
      const layer = { id: 'l1', active: true, visible: true, entities: [parent, child] };
      const world = { entities: [], layersWorld: [layer], layersUI: [] };

      RenderUtils.beginFrameCache(world);
      expect(world._frameCacheActive).toBe(true);
      expect(RenderUtils.findEntityById(world, 'c1')).toBe(child);
      expect(RenderUtils.isEntityEffectivelyVisible(child, world)).toBe(true);

      // Next frame invalidates memoized visibility state
      parent.visible = false;
      RenderUtils.beginFrameCache(world);
      expect(RenderUtils.isEntityEffectivelyVisible(child, world)).toBe(false);

      RenderUtils.endFrameCache(world);
      expect(world._frameCacheActive).toBe(false);
    });

    it('culls off-screen entities in WorldRenderer._processEntity and keeps visible ones', () => {
      const wr = new WorldRenderer({}, {}, {}, {}, null);
      wr._viewBounds = { left: -200, right: 200, top: -200, bottom: 200 };
      const world = { entities: [], layersWorld: [], layersUI: [], assets: { textures: {} }, settings: {} };

      const offscreen = {
        id: 'off',
        active: true,
        visible: true,
        components: {
          Transform: { x: 5000, y: 5000, width: 32, height: 32, scaleX: 1, scaleY: 1, rotation: 0 },
          SpriteRenderer: { assetId: '' }
        }
      };
      const onscreen = {
        id: 'on',
        active: true,
        visible: true,
        components: {
          Transform: { x: 0, y: 0, width: 32, height: 32, scaleX: 1, scaleY: 1, rotation: 0 },
          SpriteRenderer: { assetId: '' }
        }
      };

      wr._processEntity(offscreen, world, null, 1.0, 1.0);
      expect(wr.renderQueue).toHaveLength(0);

      wr._processEntity(onscreen, world, null, 1.0, 1.0);
      expect(wr.renderQueue).toHaveLength(1);
    });

    it('stops rAF when editor is idle and wakes immediately when markEditorDirty is called', () => {
      Config.ENGINE_MODE = 'editor';
      const game = new Game();
      game.initLoop();
      game.isRunning = true;
      const renderSpy = vi.spyOn(game, 'render').mockImplementation(() => {});
      vi.spyOn(game, 'update').mockImplementation(() => {});
      const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 42);

      const base = performance.now();
      game.loop.lastTime = base;
      game._editorActiveUntil = 0;

      // Idle frame should NOT render and should NOT schedule another rAF
      game.loop.loop(base + 50);
      expect(renderSpy).toHaveBeenCalledTimes(0);
      expect(rafSpy).toHaveBeenCalledTimes(0);
      expect(game.loop.rafId).toBeNull();

      // Still idle after 260ms -> still 0 renders, no rAF
      game.loop.loop(base + 260);
      expect(renderSpy).toHaveBeenCalledTimes(0);
      expect(rafSpy).toHaveBeenCalledTimes(0);

      // markEditorDirty wakes the loop immediately
      game.markEditorDirty(500);
      expect(rafSpy).toHaveBeenCalledTimes(1);
      expect(game.loop.rafId).toBe(42);

      // Dirty tick renders and schedules next rAF
      game.loop.loop(base + 280);
      expect(renderSpy).toHaveBeenCalledTimes(1);

      game.destroy();
    });
  });

  describe('Fase 4 — Multi-Texture Batching, Filter Cache & Tilemap Chunk Culling', () => {
    it('batches multiple textures into a single indexed drawElements call and caches texParameteri', () => {
      const mockGL = {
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
        TEXTURE_MIN_FILTER: 13,
        TEXTURE_MAG_FILTER: 14,
        getParameter: vi.fn(() => 8),
        getExtension: vi.fn(() => null),
        createTexture: vi.fn(() => ({ id: 'white' })),
        bindTexture: vi.fn(),
        texImage2D: vi.fn(),
        texParameteri: vi.fn(),
        createShader: vi.fn(() => ({})),
        shaderSource: vi.fn(),
        compileShader: vi.fn(),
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
        uniform1f: vi.fn(),
        drawArrays: vi.fn(),
        drawElements: vi.fn()
      };
      const ctx = { gl: mockGL, createVAO: () => ({}) };
      const cache = { useProgram: vi.fn(), bindVAO: vi.fn(), currentTexture: null };
      const renderer = new ImageRenderer(ctx, cache);
      mockGL.texParameteri.mockClear();

      const t1 = { glTexture: { id: 't1' }, width: 32, height: 32 };
      const t2 = { glTexture: { id: 't2' }, width: 32, height: 32 };
      const t3 = { glTexture: { id: 't3' }, width: 32, height: 32 };
      const src = { x: 0, y: 0, w: 32, h: 32 };
      const tf = { x: 0, y: 0, width: 32, height: 32, rotation: 0 };
      const proj = new Float32Array(16);

      renderer.draw(t1, src, tf, { filterMode: 'pixelated' }, proj);
      renderer.draw(t2, src, tf, { filterMode: 'pixelated' }, proj);
      renderer.draw(t3, src, tf, { filterMode: 'pixelated' }, proj);
      renderer.flush();

      expect(mockGL.drawElements).toHaveBeenCalledTimes(1);
      expect(mockGL.drawElements).toHaveBeenCalledWith(mockGL.TRIANGLES, 18, mockGL.UNSIGNED_SHORT, 0);
      expect(mockGL.texParameteri).toHaveBeenCalledTimes(6); // 2 calls per texture x 3 textures

      // Second flush with same textures & filter should skip texParameteri
      mockGL.texParameteri.mockClear();
      renderer.draw(t1, src, tf, { filterMode: 'pixelated' }, proj);
      renderer.draw(t2, src, tf, { filterMode: 'pixelated' }, proj);
      renderer.flush();

      expect(mockGL.drawElements).toHaveBeenCalledTimes(2);
      expect(mockGL.texParameteri).toHaveBeenCalledTimes(0);
    });

    it('builds 16x16 spatial chunks in TilemapMath and culls off-screen chunks in TilemapRenderer', () => {
      const tm = {
        assetId: 'tiles',
        width: 32,
        height: 32,
        data: {
          '0,0': 1,
          '1,1': 2,
          '100,100': 3
        }
      };
      TilemapMath.getBounds(tm);
      expect(tm._chunks).toBeInstanceOf(Map);
      expect(tm._chunks.size).toBe(2);

      const drawQuad = vi.fn();
      const image = { drawQuad, flush: vi.fn() };
      const game = {
        camera: { x: 0, y: 0, scale: 1 },
        renderer: { canvas: { width: 640, height: 480 } }
      };
      const tilemapRenderer = new TilemapRenderer(image, {}, game);
      const entity = { id: 'map1', components: { Transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 }, Tilemap: tm } };
      const world = { assets: { textures: { tiles: { width: 128, height: 128, glTexture: {} } } } };

      tilemapRenderer.renderEntity(entity, world, new Float32Array(16), 1.0);
      expect(drawQuad).toHaveBeenCalledTimes(2);
    });
  });

  describe('AudioSystem mobile panning', () => {
    it('defaults spatial panningModel to equalpower', () => {
      const game = new Game();
      const panner = {
        panningModel: '',
        distanceModel: '',
        refDistance: 0,
        maxDistance: 0,
        rolloffFactor: 0,
        positionX: { value: 0 },
        positionY: { value: 0 },
        positionZ: { value: 0 },
        connect() {}
      };
      const audio = new AudioSystem(game);
      audio.context = {
        state: 'running',
        currentTime: 0,
        destination: {},
        createGain: () => ({ gain: { value: 1 }, connect() {} }),
        createBufferSource: () => ({ buffer: null, playbackRate: { value: 1 }, loop: false, connect() {}, start() {}, stop() {} }),
        createPanner: () => panner
      };
      audio.isUnlocked = true;
      audio.buses.sfx.gain = { gain: { value: 1 }, connect() {} };
      game.world.audios = { sfx_1: {} };

      audio.play({ id: 'e1', components: { Audio: { assetId: 'sfx_1', spatial: true }, Transform: { x: 10, y: 20 } } });
      expect(panner.panningModel).toBe('equalpower');

      audio.destroy();
      game.destroy();
    });
  });

  describe('AssetLoader & GLImageResource disposal', () => {
    it('disposes unused textures once and keeps retained assets', () => {
      const mockGL = createMockGL();
      const imgRes = new GLImageResource(mockGL);
      const loader = new AssetLoader(imgRes, null, null);

      const texKeep = { id: 'keep_id', glTexture: { handle: 1 } };
      const texDrop = { id: 'drop_id', glTexture: { handle: 2 } };
      const world = {
        textures: {
          keep_id: texKeep,
          keep_alias: texKeep,
          drop_id: texDrop,
          drop_alias: texDrop
        },
        audios: {
          bgm_keep: { id: 'a1' },
          sfx_drop: { id: 'a2' }
        }
      };

      loader.releaseUnusedAssets(world, ['keep_id', 'bgm_keep']);

      expect(mockGL.deleteTexture).toHaveBeenCalledTimes(1);
      expect(mockGL.deleteTexture).toHaveBeenCalledWith({ handle: 2 });
      expect(world.textures.keep_id).toBe(texKeep);
      expect(world.textures.keep_alias).toBe(texKeep);
      expect(world.textures.drop_id).toBeUndefined();
      expect(world.textures.drop_alias).toBeUndefined();
      expect(world.audios.bgm_keep).toBeDefined();
      expect(world.audios.sfx_drop).toBeUndefined();
    });
  });
});
