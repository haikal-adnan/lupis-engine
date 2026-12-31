import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import { StorageContextHandler } from '@core/Script/Context/StorageContextHandler.js';
import VariableManager from '@core/Script/VariableManager.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import { BlueprintSystem } from '@nodes/library/blueprints/BlueprintSystem.js';
import { projectSchema } from '@projects/projectSchema.js';

function createGameWithStorage(id = 'proj_a') {
  const game = {
    id,
    events: { emit: vi.fn(), on: vi.fn(), once: vi.fn(), off: vi.fn() },
    world: { entities: [], layersWorld: [], layersUI: [] }
  };
  game.variables = new VariableManager(game);
  game.contextSystem = new ContextSystem(game);
  return game;
}

describe('StorageContextHandler, Storage Nodes & Persistent Global Variables', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('namespaces keys per project ID and converts types safely', () => {
    const gameA = createGameWithStorage('alpha');
    const gameB = createGameWithStorage('beta');
    const storeA = gameA.contextSystem.storageHandler;
    const storeB = gameB.contextSystem.storageHandler;

    // Missing key returns defaultValue, never Number(null) === 0
    expect(storeA.has('bestScore')).toBe(false);
    expect(storeA.get('bestScore', 'number', 42)).toBe(42);
    expect(storeA.get('isMuted', 'boolean', true)).toBe(true);

    storeA.set('bestScore', 900);
    storeB.set('bestScore', 120);
    storeA.set('isMuted', false);
    storeA.set('saveSlot', { stage: 3, coins: 25 });

    expect(storeA.has('bestScore')).toBe(true);
    expect(storeA.get('bestScore', 'number', 0)).toBe(900);
    expect(storeB.get('bestScore', 'number', 0)).toBe(120);
    expect(storeA.get('isMuted', 'boolean', true)).toBe(false);
    expect(storeA.get('saveSlot', 'json', null)).toEqual({ stage: 3, coins: 25 });

    // Corrupted JSON falls back safely
    window.localStorage.setItem('lupis:alpha:broken', '{bad json');
    expect(storeA.get('broken', 'json', { ok: false })).toEqual({ ok: false });

    storeA.remove('bestScore');
    expect(storeA.has('bestScore')).toBe(false);
  });

  it('falls back to in-memory storage when localStorage throws', () => {
    const getSpy = vi.spyOn(window.localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const setSpy = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    const handler = new StorageContextHandler({ id: 'iframe_game' });
    expect(handler.set('score', 50)).toBe(false);
    expect(handler.has('score')).toBe(true);
    expect(handler.get('score', 'number', 0)).toBe(50);
    handler.remove('score');
    expect(handler.has('score')).toBe(false);

    getSpy.mockRestore();
    setSpy.mockRestore();
  });

  it('VariableManager persists flagged global variables across resetGlobals', () => {
    const game = createGameWithStorage('persist_proj');
    game.variables.initGlobals([
      { id: 'v_best', name: 'bestScore', type: 'number', defaultValue: 0, persist: true },
      { id: 'v_score', name: 'score', type: 'number', defaultValue: 0, persist: false },
      { id: 'v_mute', name: 'isMuted', type: 'boolean', defaultValue: false, persist: true },
      { id: 'v_flags', name: 'flags', type: 'map', defaultValue: { introDone: false }, persist: true }
    ]);

    game.variables.setGlobal('bestScore', 750);
    game.variables.setGlobal('score', 100);
    game.variables.setGlobal('isMuted', true);
    game.variables.setGlobal('flags', { introDone: true });

    game.variables.resetGlobals();
    expect(game.variables.getGlobal('bestScore')).toBe(750);
    expect(game.variables.getGlobal('score')).toBe(0);
    expect(game.variables.getGlobal('isMuted')).toBe(true);
    expect(game.variables.getGlobal('flags')).toEqual({ introDone: true });

    // Fresh instance on the same origin still restores persisted globals
    const gameRestart = createGameWithStorage('persist_proj');
    gameRestart.variables.initGlobals([
      { id: 'v_best', name: 'bestScore', type: 'number', defaultValue: 0, persist: true },
      { id: 'v_score', name: 'score', type: 'number', defaultValue: 0, persist: false }
    ]);
    expect(gameRestart.variables.getGlobal('bestScore')).toBe(750);
    expect(gameRestart.variables.getGlobal('score')).toBe(0);
  });

  it('removes storageGet, storageSet, and storageRemove blueprint nodes', () => {
    expect(BlueprintSystem.items.find((i) => i.type === 'storageGet')).toBeUndefined();
    expect(BlueprintSystem.items.find((i) => i.type === 'storageSet')).toBeUndefined();
    expect(BlueprintSystem.items.find((i) => i.type === 'storageRemove')).toBeUndefined();
  });

  it('projectSchema preserves persist and isExposed on globalVariables', () => {
    const project = projectSchema({
      id: 'schema_proj',
      globalVariables: [
        { id: 'v1', name: 'bestScore', type: 'number', defaultValue: 0, persist: true, isExposed: true },
        { id: 'v2', name: 'tempScore', type: 'number', defaultValue: 0 }
      ]
    });
    expect(project.globalVariables[0]).toMatchObject({
      id: 'v1',
      name: 'bestScore',
      type: 'number',
      defaultValue: 0,
      persist: true,
      isExposed: true
    });
    expect(project.globalVariables[1]).toMatchObject({
      id: 'v2',
      name: 'tempScore',
      persist: false,
      isExposed: false
    });
  });

  it('VariableManager emits globalChanged events and resets persisted globals safely', () => {
    window.localStorage.setItem('theme', 'dark');
    const game = createGameWithStorage('evt_proj');
    game.variables.initGlobals([
      { id: 'v_best', name: 'bestScore', type: 'number', defaultValue: 0, persist: true },
      { id: 'v_slot', name: 'saveData', type: 'map', defaultValue: { slot1: null }, persist: true },
      { id: 'v_temp', name: 'temp', type: 'number', defaultValue: 5, persist: false }
    ]);

    game.variables.setGlobal('bestScore', 420);
    expect(game.events.emit).toHaveBeenCalledWith('variable:globalChanged', {
      id: 'v_best',
      name: 'bestScore',
      value: 420,
      persist: true
    });
    expect(window.localStorage.getItem('lupis:evt_proj:var:v_best')).toBe('420');

    game.variables.setGlobal('saveData', { slot1: { stage: 2 } });
    expect(game.variables.resetPersistedGlobal('bestScore')).toBe(true);
    expect(game.variables.getGlobal('bestScore')).toBe(0);
    expect(window.localStorage.getItem('lupis:evt_proj:var:v_best')).toBeNull();
    expect(game.variables.getGlobal('saveData')).toEqual({ slot1: { stage: 2 } });

    game.variables.resetPersistedGlobal(null);
    expect(game.variables.getGlobal('saveData')).toEqual({ slot1: null });
    expect(window.localStorage.getItem('lupis:evt_proj:var:v_slot')).toBeNull();
    expect(window.localStorage.getItem('theme')).toBe('dark');
  });

  it('VariableManagerPanel shows Persist, Saved value, and Reset Saved scoped to active project', async () => {
    window.localStorage.setItem('theme', 'dark');
    window.localStorage.setItem('lupis:proj_ui:var:g1', '750');

    const globalVars = ref([
      { id: 'g1', name: 'bestScore', type: 'number', defaultValue: 0, isExposed: false, persist: false }
    ]);
    const localVars = ref([
      { id: 'l1', name: 'timer', type: 'number', defaultValue: 0, isExposed: false }
    ]);
    const updateVariable = vi.fn((id, key, val) => {
      const target = globalVars.value.find((v) => v.id === id);
      if (target) target[key] = val;
    });

    const scripts = [
      { id: 's1', scriptId: 'PlayerScript', localVariables: localVars.value },
      { id: 's2', scriptId: 'EnemyScript', localVariables: [] }
    ];
    const setActiveScript = vi.fn((s) => {
      mockScriptStore.activeScript = s;
    });
    const mockScriptStore = {
      scripts,
      activeScript: scripts[0],
      setActiveScript
    };

    vi.resetModules();
    vi.doMock('@composables/composables.js', () => ({
      usePopAlert: () => ({ showPop: vi.fn() })
    }));
    vi.doMock('@workspaces/workspaces.js', () => ({
      useWorkspaceStore: () => ({ variableManagerScope: 'Global', activeProjectId: 'proj_ui' })
    }));
    vi.doMock('@scripts/useScriptStore.js', () => ({
      useScriptStore: () => mockScriptStore
    }));
    vi.doMock('@nodes/nodes.js', () => ({
      useVariableConfig: () => ({
        getVarColor: () => '#64B5F6',
        typeOptions: [{ label: 'Number', value: 'number' }],
        isCollectionType: () => false,
        getDefaultValueForType: () => 0
      }),
      useVariableLogic: (scopeGetter) => ({
        variables: {
          get value() {
            return (typeof scopeGetter === 'function' ? scopeGetter() : scopeGetter) === 'Global'
              ? globalVars.value
              : localVars.value;
          }
        },
        addVariable: vi.fn(),
        updateVariable,
        duplicateVariable: vi.fn(),
        deleteVariable: vi.fn(),
        reorderVariables: vi.fn()
      })
    }));

    const { default: VariableManagerPanel } = await import('@nodes/variable/layouts/VariableManagerPanel.vue');
    const wrapper = mount(VariableManagerPanel, {
      props: { initialScope: 'Global' },
      global: {
        stubs: {
          TransitionGroup: { template: '<div><slot /></div>' },
          BaseDropdown: { template: '<div><slot name="trigger" /><slot :close="() => {}" /></div>' },
          BaseSearchInput: true,
          BaseSelect: { template: '<select />' },
          BaseNumber: { template: '<input type="number" />' },
          BaseInput: { template: '<input type="text" />' },
          BaseButton: { template: '<button @click="$emit(\'click\')"><slot /></button>' }
        }
      }
    });

    expect(wrapper.find('[data-testid="variable-modal-add-get-btn"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="variable-modal-add-set-btn"]').exists()).toBe(false);

    // Initially not persisted
    expect(wrapper.find('[data-testid="variable-modal-persist-badge"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="variable-modal-saved-value"]').exists()).toBe(false);
    const persistBtn = wrapper.find('[data-testid="variable-modal-persist-btn"]');
    expect(persistBtn.exists()).toBe(true);
    expect(persistBtn.text()).toBe('Set to Persist');

    // Enable persist
    await persistBtn.trigger('click');
    expect(updateVariable).toHaveBeenCalledWith('g1', 'persist', true);
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="variable-modal-persist-badge"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="variable-modal-persist-btn"]').text()).toBe('Disable Persist');
    expect(wrapper.find('[data-testid="variable-modal-saved-value"]').text()).toBe('Saved: 750');

    // Reset Saved clears only project var key, keeps unrelated editor localStorage
    await wrapper.find('[data-testid="variable-modal-reset-saved-btn"]').trigger('click');
    await wrapper.vm.$nextTick();
    expect(window.localStorage.getItem('lupis:proj_ui:var:g1')).toBeNull();
    expect(window.localStorage.getItem('theme')).toBe('dark');
    expect(wrapper.find('[data-testid="variable-modal-saved-value"]').exists()).toBe(false);

    // Always Reset checkbox toggles per-project preference and stays hidden in Local scope
    const alwaysResetCheckbox = wrapper.find('[data-testid="variable-modal-always-reset-checkbox"]');
    expect(alwaysResetCheckbox.exists()).toBe(true);
    expect(alwaysResetCheckbox.element.checked).toBe(false);
    await alwaysResetCheckbox.setValue(true);
    expect(window.localStorage.getItem('lupis_preview_always_reset_proj_ui')).toBe('true');
    expect(alwaysResetCheckbox.element.checked).toBe(true);
    await alwaysResetCheckbox.setValue(false);
    expect(window.localStorage.getItem('lupis_preview_always_reset_proj_ui')).toBeNull();

    // Switch to Local scope: no Persist menu item, badge, or Always Reset checkbox
    await wrapper.find('[data-testid="variable-modal-scope-local-btn"]').trigger('click');
    expect(wrapper.find('[data-testid="variable-modal-persist-btn"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="variable-modal-persist-badge"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="variable-modal-always-reset-checkbox"]').exists()).toBe(false);
  });
});
