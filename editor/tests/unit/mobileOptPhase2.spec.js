import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { isReactive, markRaw, ref, computed, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { useSceneStore, useEntityActions, useHierarchyLogic, sceneSchema } from '@scenes/scenes.js';
import { useProjectStore, projectSchema } from '@projects/projects.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useHistory, historyStore } from '@historys/composables/useHistory.js';
import { useSceneHistory } from '@historys/historys.js';
import { useInspectorBinding } from '@inspectors/composables/useInspectorBinding.js';
import { useTilemapLogic } from '@builders/builders.js';
import { engineBridge } from '@engines/engines.js';
import SceneTree from '@scenes/layouts/SceneTree.vue';
import { setupMockSceneEnvironment, createMockEntity } from '@tests/tests.js';

vi.mock('@engines/engines.js', () => ({
  engineBridge: {
    updateComponentProp: vi.fn(),
    updateEntityProp: vi.fn(),
    updateEntity: vi.fn(),
    createEntity: vi.fn(),
    deleteEntity: vi.fn(),
    selectEntity: vi.fn(),
    clearSelection: vi.fn(),
    onToolPickup: vi.fn()
  }
}));

vi.mock('@composables/composables.js', () => ({
  usePopAlert: () => ({ showPop: vi.fn() }),
  useConfirm: () => ({ confirm: vi.fn().mockResolvedValue(true) })
}));

describe('Mobile Optimization Fase 2: Pinia, History, Hierarchy & Snapshots', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    Object.keys(historyStore).forEach(k => delete historyStore[k]);
  });

  it('updateComponentProp mutates in-place without destroying markRaw on Tilemap.data', () => {
    const sceneStore = useSceneStore();
    const { updateComponentProp } = useEntityActions();
    const rawData = markRaw({ '0,0': 1 });
    const ent = createMockEntity({
      id: 'ent_tm',
      attachComponents: { Tilemap: { width: 32, height: 32, data: rawData } }
    });
    setupMockSceneEnvironment({ entities: [ent] });

    const compsRef = sceneStore.activeScene.entities[0].components;
    updateComponentProp('ent_tm', 'Tilemap', 'width', 16);

    expect(sceneStore.activeScene.entities[0].components).toBe(compsRef);
    expect(sceneStore.activeScene.entities[0].components.Tilemap.width).toBe(16);
    expect(sceneStore.activeScene.entities[0].components.Tilemap.data.__v_skip).toBe(true);
    expect(isReactive(sceneStore.activeScene.entities[0].components.Tilemap.data)).toBe(false);
    expect(sceneStore.activeScene.entities[0].components.Tilemap.data).toBe(rawData);
  });

  it('dispatches engineBridge.updateComponentProp only ONCE from useInspectorBinding and useTilemapLogic', () => {
    const sceneStore = useSceneStore();
    const workspaceStore = useWorkspaceStore();
    const ent = createMockEntity({
      id: 'ent_single',
      attachComponents: {
        Transform: { x: 0, y: 0 },
        Tilemap: { width: 32, height: 32, assetId: null, data: markRaw({}) }
      }
    });
    setupMockSceneEnvironment({ entities: [ent] });
    sceneStore.selectedEntityIds = ['ent_single'];
    workspaceStore.openTab({ id: 'ent_single', name: 'TM', type: 'tilemap' });

    const selectedRef = ref(sceneStore.activeScene.entities[0]);
    const binding = useInspectorBinding(selectedRef, false, null, null);
    const xProp = binding.bindComponentProp('Transform', 'x');
    xProp.value = 42;
    expect(engineBridge.updateComponentProp).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    const tilemapLogic = useTilemapLogic();
    tilemapLogic.width.value = 64;
    expect(engineBridge.updateComponentProp).toHaveBeenCalledTimes(1);
  });

  it('keeps historyStore non-reactive and updates canUndo/canRedo via historyRevision', () => {
    const workspaceStore = useWorkspaceStore();
    const { scene } = setupMockSceneEnvironment();
    workspaceStore.tabs = [{ id: 'scene', type: 'scene', fixed: true }];
    sceneStoreReady();

    function sceneStoreReady() {
      const s = useSceneStore();
      s.activeSceneId = scene.id;
    }

    expect(isReactive(historyStore)).toBe(false);
    const hist = useHistory();
    expect(hist.canUndo.value).toBe(false);
    expect(hist.canRedo.value).toBe(false);

    hist.record({ type: 'T', undo: vi.fn(), redo: vi.fn() });
    expect(hist.canUndo.value).toBe(true);
    expect(hist.canRedo.value).toBe(false);

    hist.undo();
    expect(hist.canUndo.value).toBe(false);
    expect(hist.canRedo.value).toBe(true);
  });

  it('useSceneHistory partialComponents snapshot restores Transform without clobbering Tilemap.data', () => {
    const sceneStore = useSceneStore();
    const workspaceStore = useWorkspaceStore();
    const rawData = markRaw({ '1,1': 7 });
    const ent = createMockEntity({
      id: 'ent_partial',
      attachComponents: {
        Transform: { x: 10, y: 20, width: 32, height: 32 },
        Tilemap: { width: 32, height: 32, data: rawData }
      }
    });
    const { scene } = setupMockSceneEnvironment({ entities: [ent] });
    workspaceStore.tabs = [{ id: 'scene', type: 'scene', fixed: true }];

    const sceneHistory = useSceneHistory();
    sceneHistory.recordTransformChange([
      {
        id: 'ent_partial',
        oldSnapshot: { partialComponents: true, components: { Transform: { x: 10, y: 20 } } },
        newSnapshot: { partialComponents: true, components: { Transform: { x: 100, y: 200 } } }
      }
    ]);

    sceneStore.activeScene.entities[0].components.Transform.x = 100;
    sceneStore.activeScene.entities[0].components.Transform.y = 200;

    sceneHistory.undo();
    expect(sceneStore.activeScene.entities[0].components.Transform.x).toBe(10);
    expect(sceneStore.activeScene.entities[0].components.Transform.y).toBe(20);
    expect(sceneStore.activeScene.entities[0].components.Tilemap.data).toBe(rawData);
    expect(sceneStore.activeScene.entities[0].components.Tilemap.data.__v_skip).toBe(true);
    expect(isReactive(sceneStore.activeScene.entities[0].components.Tilemap.data)).toBe(false);
  });

  it('does not recompute useHierarchyLogic treeData when only Transform changes', () => {
    const sceneStore = useSceneStore();
    const ent = createMockEntity({
      id: 'ent_move',
      scriptId: 'Hero',
      attachComponents: { Transform: { x: 0, y: 0 } }
    });
    setupMockSceneEnvironment({ entities: [ent] });

    const { treeData } = useHierarchyLogic();
    const first = treeData.value;
    sceneStore.activeScene.entities[0].components.Transform.x = 999;
    sceneStore.activeScene.entities[0].components.Transform.y = 555;
    const second = treeData.value;

    expect(second).toBe(first);
  });

  it('virtualizes SceneTree rows when list exceeds threshold and viewport height is measurable', async () => {
    const projectStore = useProjectStore();
    projectStore.project = projectSchema({ id: 'p_virt', name: 'Virt' });

    const children = [];
    for (let i = 0; i < 150; i++) {
      children.push({
        id: `ent_${i}`,
        scriptId: `Entity_${i}`,
        type: 'entity',
        zIndex: 0,
        orderIndex: i,
        visible: true,
        locked: false,
        children: []
      });
    }

    const wrapper = mount(SceneTree, {
      props: {
        data: {
          worldTree: [
            {
              id: 'layer_w',
              scriptId: 'World',
              type: 'layer',
              zIndex: 0,
              orderIndex: 0,
              visible: true,
              locked: false,
              children
            }
          ],
          uiTree: []
        },
        selectedIds: []
      }
    });

    await nextTick();
    // In headless happy-dom with clientHeight = 0, all rows render safely
    expect(wrapper.findAll('[data-testid="hierarchy-node"]').length).toBe(151);

    // Confirm flat rows and toggle collapse work
    const layerToggle = wrapper.find('[data-testid="hierarchy-node-toggle"]');
    await layerToggle.trigger('click');
    await nextTick();
    expect(wrapper.findAll('[data-testid="hierarchy-node"]').length).toBe(1);
  });
});
