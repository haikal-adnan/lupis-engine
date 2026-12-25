import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import ShapeTool from '@core/Editor/ShapeTool.js';
import { ShapeOperations } from '@core/Editor/Shape/ShapeOperations.js';
import ShapeRenderer from '@core/Renderer/Entity/ShapeRenderer.js';
import World from '@core/Core/World.js';
import { useSceneStore } from '@scenes/scenes.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useProjectStore } from '@projects/projects.js';
import { useShapeEditorLogic } from '@builders/builders.js';
import { useAnimatorLogic } from '@animators/animators.js';
import { useAnimatorHistory } from '@historys/historys.js';
import { engineBridge } from '@engines/engines.js';
import { setupMockOPFS, setupMockSceneEnvironment, createMockEntity } from '@tests/tests.js';

vi.mock('@composables/composables.js', () => ({
  usePopAlert: () => ({ showPop: vi.fn() }),
  usePrompt: () => ({ prompt: vi.fn() }),
  useConfirm: () => ({ confirm: vi.fn().mockResolvedValue(true) })
}));

function createMockGL() {
  return {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    ARRAY_BUFFER: 3,
    DYNAMIC_DRAW: 4,
    FLOAT: 5,
    TRIANGLES: 6,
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
    uniformMatrix4fv: vi.fn(),
    drawArrays: vi.fn()
  };
}

describe('Mobile Optimization Fase 5 — Shape, Animator & Tilemap Tabs', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    setupMockOPFS();
  });

  afterEach(() => {
    engineBridge.disconnect();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('ShapeTool defers notifyUpdate during point drag and cancels cleanly on pinch', () => {
    const world = new World();
    world.setupLayers([{ id: 'lw', active: true, visible: true, entities: [] }], []);
    const pt = { id: 'pt_1', type: 'point', x: 0, y: 0 };
    const entity = {
      id: 'shape_1',
      layerId: 'lw',
      components: {
        Transform: { x: 0, y: 0, width: 100, height: 100, scaleX: 1, scaleY: 1, rotation: 0 },
        ShapeRenderer: { type: 'custom', elements: [pt] }
      }
    };
    world.addEntity(entity);
    world._editors = {
      activeTool: 'select',
      activeTabId: 'shape_1',
      tabs: [{ id: 'shape_1', type: 'shape_editor' }],
      shapeSelectedPoints: []
    };

    const ptr = { x: 100, y: 100, down: false, rightDown: false, isTouch: true };
    let pinching = false;
    const game = {
      world,
      camera: { x: 0, y: 0, scale: 1 },
      renderer: { canvas: { width: 200, height: 200 } },
      input: {
        getPointer: () => ptr,
        isPinching: () => pinching,
        keyboard: { isDown: () => false },
        mouse: { isDown: () => false, x: ptr.x, y: ptr.y }
      },
      markEditorDirty: vi.fn()
    };

    const notifySpy = vi.spyOn(ShapeOperations, 'notifyUpdate').mockImplementation(() => {});
    const tool = new ShapeTool(game);

    // 1. Pointer down on pt_1
    ptr.down = true;
    tool.update();
    expect(tool._isDragging).toBe(true);

    // 2. Drag move should NOT call notifyUpdate mid-drag
    ptr.x = 120;
    ptr.y = 110;
    tool.update();
    expect(pt.x).toBe(20);
    expect(pt.y).toBe(10);
    expect(notifySpy).not.toHaveBeenCalled();

    // 3. Pinch cancels drag and restores original point coords
    pinching = true;
    tool.update();
    expect(tool._isDragging).toBe(false);
    expect(pt.x).toBe(0);
    expect(pt.y).toBe(0);

    // 4. Normal drag release commits notifyUpdate once
    pinching = false;
    ptr.down = false;
    tool.update();
    ptr.x = 100;
    ptr.y = 100;
    ptr.down = true;
    tool.update();
    ptr.x = 115;
    ptr.y = 100;
    tool.update();
    expect(notifySpy).not.toHaveBeenCalled();
    ptr.down = false;
    tool.update();
    expect(notifySpy).toHaveBeenCalledTimes(1);
  });

  it('ShapeRenderer caches topology WeakMap across frames for unchanged elements', () => {
    const gl = createMockGL();
    const renderer = new ShapeRenderer(
      { gl, createVAO: () => ({}), camera: { scale: 1 } },
      { useProgram: vi.fn(), bindVAO: vi.fn() }
    );
    const elements = [
      { id: 'p1', type: 'point', x: -10, y: -10 },
      { id: 'p2', type: 'point', x: 10, y: 10 },
      { id: 'l1', type: 'line', p1: 'p1', p2: 'p2' }
    ];
    const proj = new Float32Array(16);

    renderer.drawCustomShape(elements, 0, 0, 100, 100, proj);
    const firstTopo = renderer._topologyCache.get(elements);
    expect(firstTopo).toBeDefined();

    renderer.drawCustomShape(elements, 0, 0, 100, 100, proj);
    const secondTopo = renderer._topologyCache.get(elements);
    expect(secondTopo).toBe(firstTopo);

    elements.push({ id: 'p3', type: 'point', x: 20, y: 0 });
    renderer.drawCustomShape(elements, 0, 0, 100, 100, proj);
    const thirdTopo = renderer._topologyCache.get(elements);
    expect(thirdTopo).not.toBe(firstTopo);
    expect(thirdTopo.len).toBe(4);
  });

  it('useShapeEditorLogic does not emit duplicate engineBridge.updateComponentProp calls', () => {
    const workspaceStore = useWorkspaceStore();
    const emitSpy = vi.fn();
    workspaceStore.setEngine({ bus: { emit: emitSpy, on: vi.fn(), off: vi.fn() } });

    const entity = createMockEntity({
      name: 'Shape',
      entityType: 'shape',
      attachComponents: { ShapeRenderer: { type: 'custom', color: '#000000', elements: [] } }
    });
    setupMockSceneEnvironment({ entities: [entity], selectedEntityIds: [entity.id] });
    workspaceStore.openTab({ id: entity.id, name: 'Shape', type: 'shape_editor', fixed: false });
    workspaceStore.setActiveTab(entity.id);

    const bridgeSpy = vi.spyOn(engineBridge, 'updateComponentProp').mockImplementation(() => {});
    const logic = useShapeEditorLogic();
    logic.bindComponentProp('ShapeRenderer', 'color', '#000000').value = '#ffffff';

    expect(bridgeSpy).toHaveBeenCalledTimes(1);
  });

  it('useAnimatorLogic plays via local previewFrameIndex without calling patchComponent or marking dirty', () => {
    vi.useFakeTimers();
    const sceneStore = useSceneStore();
    const workspaceStore = useWorkspaceStore();
    const projectStore = useProjectStore();
    const entity = createMockEntity({
      name: 'Hero',
      entityType: 'sprite',
      attachComponents: {
        SpriteAnimator: {
          active: true,
          isPlaying: false,
          currentClip: 'c1',
          clips: [{
            id: 'c1',
            type: 'clip',
            scriptId: 'Idle',
            fps: 12,
            isLooping: true,
            frameIndex: 0,
            frames: ['s_0', 's_1'],
            sources: {
              s_0: { x: 0, y: 0, w: 32, h: 32 },
              s_1: { x: 32, y: 0, w: 32, h: 32 }
            }
          }]
        }
      }
    });
    setupMockSceneEnvironment({ entities: [entity], selectedEntityIds: [entity.id] });
    workspaceStore.openTab({ id: entity.id, name: 'Hero', type: 'animator', fixed: false });
    workspaceStore.setActiveTab(entity.id);

    const patchSpy = vi.spyOn(sceneStore, 'patchComponent');
    const dirtySpy = vi.spyOn(projectStore, 'markAsDirty');
    const logic = useAnimatorLogic();

    logic.togglePlay();
    expect(logic.isPlaying.value).toBe(true);
    vi.advanceTimersByTime(120);

    expect(logic.currentFrameIndex.value).toBe(1);
    expect(entity.components.SpriteAnimator.clips[0].frameIndex).toBe(0);
    expect(patchSpy).not.toHaveBeenCalled();
    expect(dirtySpy).not.toHaveBeenCalled();

    logic.stopPlayback();
    expect(logic.isPlaying.value).toBe(false);
    expect(logic.currentFrameIndex.value).toBe(0);
  });

  it('useAnimatorLogic.toggleCategory mutates in-place without patchComponent', () => {
    const sceneStore = useSceneStore();
    const workspaceStore = useWorkspaceStore();
    const entity = createMockEntity({
      name: 'Hero',
      entityType: 'sprite',
      attachComponents: {
        SpriteAnimator: {
          active: true,
          currentClip: null,
          clips: [{ id: 'cat_1', type: 'category', scriptId: 'Walk', isOpen: true }]
        }
      }
    });
    setupMockSceneEnvironment({ entities: [entity], selectedEntityIds: [entity.id] });
    workspaceStore.openTab({ id: entity.id, name: 'Hero', type: 'animator', fixed: false });
    workspaceStore.setActiveTab(entity.id);

    const patchSpy = vi.spyOn(sceneStore, 'patchComponent');
    const logic = useAnimatorLogic();
    logic.toggleCategory('cat_1');

    expect(sceneStore.activeScene.entities[0].components.SpriteAnimator.clips[0].isOpen).toBe(false);
    expect(patchSpy).not.toHaveBeenCalled();
  });

  it('useAnimatorHistory.recordClipDataChange restores frames and sources in one atomic undo', () => {
    const workspaceStore = useWorkspaceStore();
    const entity = createMockEntity({
      name: 'Hero',
      entityType: 'sprite',
      attachComponents: {
        SpriteAnimator: {
          active: true,
          currentClip: 'c1',
          clips: [{
            id: 'c1',
            type: 'clip',
            scriptId: 'Idle',
            frames: ['s_0'],
            sources: { s_0: { x: 0, y: 0, w: 32, h: 32 } }
          }]
        }
      }
    });
    setupMockSceneEnvironment({ entities: [entity], selectedEntityIds: [entity.id] });
    workspaceStore.openTab({ id: entity.id, name: 'Hero', type: 'animator', fixed: false });

    const sceneStore = useSceneStore();
    const history = useAnimatorHistory();
    const storeEntity = sceneStore.activeScene.entities[0];
    const clip = storeEntity.components.SpriteAnimator.clips[0];
    const oldState = { frames: ['s_0'], sources: { s_0: { x: 0, y: 0, w: 32, h: 32 } } };
    const newState = {
      frames: ['s_0', 's_1'],
      sources: {
        s_0: { x: 0, y: 0, w: 32, h: 32 },
        s_1: { x: 32, y: 0, w: 32, h: 32 }
      }
    };
    clip.frames = [...newState.frames];
    clip.sources = { ...newState.sources };
    history.recordClipDataChange(storeEntity.id, 'c1', 'Add Frame', oldState, newState);

    history.undo();
    const afterUndo = sceneStore.activeScene.entities[0].components.SpriteAnimator.clips[0];
    expect(afterUndo.frames).toEqual(['s_0']);
    expect(Object.keys(afterUndo.sources)).toEqual(['s_0']);

    history.redo();
    const afterRedo = sceneStore.activeScene.entities[0].components.SpriteAnimator.clips[0];
    expect(afterRedo.frames).toEqual(['s_0', 's_1']);
    expect(Object.keys(afterRedo.sources)).toEqual(['s_0', 's_1']);
  });
});
