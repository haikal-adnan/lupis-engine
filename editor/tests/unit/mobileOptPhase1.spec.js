import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { isReactive, markRaw } from 'vue';
import { TilemapMath } from '@core/System/TilemapSystem/TilemapMath.js';
import { TilemapOperations } from '@core/Editor/Tilemap/TilemapOperations.js';
import { TilemapSelection } from '@core/Editor/Tilemap/TilemapSelection.js';
import TilemapTool from '@core/Editor/TilemapTool.js';
import TilemapRenderer from '@core/Renderer/Scene/TilemapRenderer.js';
import WorldRenderer from '@core/Renderer/Scene/WorldRenderer.js';
import ColliderSystem from '@core/System/ColliderSystem.js';
import { bus } from '@core/Util/EventBus.js';
import { useTilemapHistory } from '@historys/historys.js';
import { useSceneStore } from '@scenes/scenes.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { setupMockSceneEnvironment, createMockEntity } from '@tests/tests.js';

vi.mock('@engines/engines.js', () => ({
  engineBridge: {
    updateComponentProp: vi.fn(),
    updateEntityProp: vi.fn(),
    createEntity: vi.fn(),
    deleteEntity: vi.fn(),
    selectEntity: vi.fn(),
    clearSelection: vi.fn()
  }
}));

describe('Mobile Optimization Fase 1: Tilemap', () => {
  afterEach(() => {
    bus.off('editor:tilemap:update-data');
    vi.restoreAllMocks();
  });

  it('updates _chunks, _tileIndex, and _bounds incrementally without rebuilding untouched chunks', () => {
    const tm = {
      width: 32,
      height: 32,
      data: { '0,0': 1, '20,20': 2 }
    };

    const b1 = TilemapMath.getBounds(tm);
    expect(b1.minX).toBe(0);
    expect(b1.maxX).toBe(20);
    const chunk0Key = TilemapMath.packChunkCoord(0, 0);
    const chunkFarKey = TilemapMath.packChunkCoord(20, 20);
    const farBucketRef = tm._chunks.get(chunkFarKey);

    expect(TilemapMath.getTileFast(tm, 0, 0)).toBe(1);
    expect(TilemapMath.getTileFast(tm, 20, 20)).toBe(2);

    // Update inside chunk (0,0)
    expect(TilemapMath.updateCell(tm, 2, 3, 5)).toBe(true);
    expect(TilemapMath.getTileFast(tm, 2, 3)).toBe(5);
    expect(tm.data['2,3']).toBe(5);
    // Untouched chunk reference must stay identical
    expect(tm._chunks.get(chunkFarKey)).toBe(farBucketRef);
    expect(tm._chunks.get(chunk0Key).length).toBe(2);

    // Expanding bounds works in-place
    TilemapMath.updateCell(tm, 25, 0, 3);
    expect(tm._bounds.maxX).toBe(25);
    expect(tm._bounds.width).toBe(26 * 32);

    // Deleting boundary tile marks bounds dirty and recomputes accurately
    TilemapMath.updateCell(tm, 25, 0, 0);
    expect(tm.data['25,0']).toBeUndefined();
    expect(TilemapMath.getTileFast(tm, 25, 0)).toBe(0);
    const bAfter = TilemapMath.getBounds(tm);
    expect(bAfter.maxX).toBe(20);
  });

  it('hits tiles accurately via ColliderSystem._getTilemapHitBounds using numeric _tileIndex', () => {
    const world = {
      layersWorld: [],
      layersUI: [],
      entities: []
    };
    const colSys = new ColliderSystem({ world });
    const tmEntity = {
      id: 'tm_col',
      components: {
        Transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
        Tilemap: {
          width: 32,
          height: 32,
          isSolid: true,
          data: { '1,1': 4 }
        }
      }
    };

    const playerBox = { x: 48, y: 48, w: 20, h: 20, rotation: 0, pivotX: 0.5, pivotY: 0.5 };
    const hit = colSys._getTilemapHitBounds(playerBox, tmEntity);
    expect(hit).not.toBeNull();
    expect(hit.x).toBe(32);
    expect(hit.y).toBe(32);

    const missBox = { x: 300, y: 300, w: 20, h: 20, rotation: 0, pivotX: 0.5, pivotY: 0.5 };
    expect(colSys._getTilemapHitBounds(missBox, tmEntity)).toBeNull();
  });

  it('mutates in-place during stroke, emits delta once on endStroke, and reverts on cancelStroke', () => {
    const ops = new TilemapOperations();
    const emitted = [];
    bus.on('editor:tilemap:update-data', (p) => emitted.push(p));

    const world = {
      assets: { textures: { tex_1: { width: 128, height: 128 } } }
    };
    const tm = { width: 32, height: 32, assetId: 'tex_1', data: { '0,0': 1 } };
    const dataRef = tm.data;
    const entity = { id: 'tm_1', components: { Tilemap: tm } };
    const sel = { x: 0, y: 0, w: 1, h: 1 };

    ops.startStroke(entity, tm, 'Paint');
    ops.paint(world, entity, tm, 1, 0, 'tex_1', sel, false);
    ops.paint(world, entity, tm, 2, 0, 'tex_1', sel, false);

    // Same reference (in-place) and zero emission mid-stroke
    expect(tm.data).toBe(dataRef);
    expect(tm.data['1,0']).toBe(1);
    expect(tm.data['2,0']).toBe(1);
    expect(emitted).toHaveLength(0);

    ops.endStroke(entity, tm);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].deltas).toEqual([
      ['1,0', 0, 1],
      ['2,0', 0, 1]
    ]);

    // Test cancelStroke reverts cells without emitting
    ops.startStroke(entity, tm, 'Paint');
    ops.paint(world, entity, tm, 3, 0, 'tex_1', sel, false);
    expect(tm.data['3,0']).toBe(1);
    ops.cancelStroke(entity, tm);
    expect(tm.data['3,0']).toBeUndefined();
    expect(emitted).toHaveLength(1);
  });

  it('cancels active stroke in TilemapTool when a 2-finger pinch starts', () => {
    const tm = { width: 32, height: 32, assetId: 'tex_1', data: {} };
    const entity = { id: 'tm_pinch', components: { Tilemap: tm } };
    const game = {
      world: {
        layersWorld: [{ entities: [entity] }],
        layersUI: [],
        assets: { textures: { tex_1: { width: 64, height: 64 } } },
        _editors: {
          activeTabId: 'tm_pinch',
          activeTool: 'brush',
          tileSelection: { x: 0, y: 0, w: 1, h: 1 }
        }
      },
      camera: { x: 0, y: 0, scale: 1 },
      cameraController: { touchMode: 'none' },
      input: {
        mouse: { isDown: () => false, isPressed: () => false },
        keyboard: { isDown: () => false, isPressed: () => false },
        touch: { active: true, isDown: true, touches: [{ id: 1, x: 10, y: 10 }, { id: 2, x: 50, y: 50 }] }
      }
    };

    const tool = new TilemapTool(game);
    tool.operations.startStroke(entity, tm, 'Paint');
    tool.operations.paint(game.world, entity, tm, 0, 0, 'tex_1', { x: 0, y: 0, w: 1, h: 1 }, false);
    expect(tm.data['0,0']).toBe(1);

    tool.update();
    expect(tool.operations.activeStroke).toBeNull();
    expect(tm.data['0,0']).toBeUndefined();
  });

  it('flood-fills using flat numeric stack and emits cell deltas', () => {
    const ops = new TilemapOperations();
    const emitted = [];
    bus.on('editor:tilemap:update-data', (p) => emitted.push(p));

    const world = { assets: { textures: { t1: { width: 128, height: 128 } } } };
    const tm = {
      width: 32,
      height: 32,
      assetId: 't1',
      data: { '0,0': 1, '1,0': 1, '0,1': 1, '1,1': 1 }
    };
    const entity = { id: 'tm_fill', components: { Tilemap: tm } };

    ops.handleBucket(world, entity, tm, 0, 0, { x: 1, y: 0, w: 1, h: 1 });
    expect(tm.data['0,0']).toBe(2);
    expect(tm.data['1,1']).toBe(2);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].deltas.length).toBe(4);
  });

  it('commits tile move in-place with deltas', () => {
    const ops = new TilemapOperations();
    const sel = new TilemapSelection(ops);
    const emitted = [];
    bus.on('editor:tilemap:update-data', (p) => emitted.push(p));

    const tm = { width: 32, height: 32, data: { '0,0': 3, '1,0': 4 } };
    const entity = { id: 'tm_move', components: { Tilemap: tm } };
    sel.commitMove(entity, tm, { data: [3, 4], w: 2, h: 1, sourceX: 0, sourceY: 0 }, 5, 5);

    expect(tm.data['0,0']).toBeUndefined();
    expect(tm.data['1,0']).toBeUndefined();
    expect(tm.data['5,5']).toBe(3);
    expect(tm.data['6,5']).toBe(4);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].deltas.length).toBe(4);
  });

  it('defers ImageRenderer flush when TilemapRenderer runs inside WorldRenderer batch', () => {
    const image = { drawQuad: vi.fn(), draw: vi.fn(), flush: vi.fn() };
    const shape = { drawLine: vi.fn(), drawParametricShape: vi.fn(), flush: vi.fn() };
    const text = { drawText: vi.fn(), flush: vi.fn() };
    const game = {
      camera: { x: 0, y: 0, scale: 1 },
      renderer: { canvas: { width: 800, height: 600 } }
    };
    const tmRenderer = new TilemapRenderer(image, shape, game);
    const worldRenderer = new WorldRenderer(image, text, shape, game, tmRenderer);

    const world = {
      settings: { world: { active: true, visible: true } },
      assets: { textures: { t1: { width: 64, height: 64, glTexture: {} } } },
      layersWorld: [
        {
          id: 'l1',
          visible: true,
          active: true,
          entities: [
            {
              id: 'sp_1',
              zIndex: 0,
              components: {
                Transform: { x: 0, y: 0, width: 32, height: 32 },
                SpriteRenderer: { assetId: 't1', sourceWidth: 32, sourceHeight: 32 }
              }
            },
            {
              id: 'tm_1',
              zIndex: 1,
              components: {
                Transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
                Tilemap: { width: 32, height: 32, assetId: 't1', data: { '0,0': 1 } }
              }
            }
          ]
        }
      ],
      layersUI: []
    };

    worldRenderer.render(world, new Float32Array(16), 1, false);
    // Sprite + Tilemap share a single ImageRenderer batch -> 1 flush total
    expect(image.draw).toHaveBeenCalledTimes(1);
    expect(image.drawQuad).toHaveBeenCalledTimes(1);
    expect(image.flush).toHaveBeenCalledTimes(1);
  });

  it('undoes and redoes tilemap cell-diffs while preserving markRaw', () => {
    setActivePinia(createPinia());
    const workspaceStore = useWorkspaceStore();
    const { scene } = setupMockSceneEnvironment();
    workspaceStore.tabs = [{ id: 'tab_scene_1', type: 'scene', sceneId: scene.id }];

    const rawMap = markRaw({ '0,0': 1, '1,0': 2 });
    const entity = createMockEntity({
      id: 'tm_hist',
      name: 'TM',
      attachComponents: { Tilemap: { width: 32, height: 32, data: rawMap } }
    });
    scene.entities.push(entity);

    const history = useTilemapHistory();
    // Simulate engine already mutated cell (2,0) to 5 and deleted (0,0)
    rawMap['2,0'] = 5;
    delete rawMap['0,0'];

    history.recordTilemapDelta('tm_hist', [['0,0', 1, 0], ['2,0', 0, 5]], 'Paint');
    history.undo();

    expect(entity.components.Tilemap.data['0,0']).toBe(1);
    expect(entity.components.Tilemap.data['2,0']).toBeUndefined();
    expect(entity.components.Tilemap.data.__v_skip).toBe(true);
    expect(isReactive(entity.components.Tilemap.data)).toBe(false);

    history.redo();
    expect(entity.components.Tilemap.data['0,0']).toBeUndefined();
    expect(entity.components.Tilemap.data['2,0']).toBe(5);
    expect(entity.components.Tilemap.data.__v_skip).toBe(true);
    expect(isReactive(entity.components.Tilemap.data)).toBe(false);
  });
});
