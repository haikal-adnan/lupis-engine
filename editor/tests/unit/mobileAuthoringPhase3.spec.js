import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import EditorLayout from '@/layouts/EditorLayout.vue';
import BottomOverlay from '@/layouts/parts/BottomOverlay.vue';
import NodeBlueprintPanel from '@/features/nodes/library/layouts/NodeBlueprintPanel.vue';
import VariablePanel from '@/features/nodes/variable/layouts/VariablePanel.vue';
import VariableManagerPanel from '@/features/nodes/variable/layouts/VariableManagerPanel.vue';
import { useMobileEditor } from '@composables/composables.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useScriptStore } from '@scripts/scripts.js';
import { useProjectStore } from '@projects/projects.js';
import { useGraphPreferences, resetGraphPrefs } from '@nodes/graph/composables/useGraphPreferences.js';

vi.mock('@composables/composables.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    usePopAlert: vi.fn(() => ({ showPop: vi.fn() })),
    usePreview: vi.fn(() => ({
      isPreviewing: { value: false },
      openOrUpdatePreview: vi.fn()
    }))
  };
});

describe('Mobile Authoring Phase 3 — Responsive Layout, Toolbar & Variables', () => {
  let mobile;
  let workspaceStore;
  let scriptStore;
  let projectStore;
  const origInnerHeight = window.innerHeight;

  beforeEach(() => {
    setActivePinia(createPinia());
    resetGraphPrefs();
    mobile = useMobileEditor();
    mobile.resetPrefs();
    mobile.mobilePrefs.authoringMobileMode = 'active';

    workspaceStore = useWorkspaceStore();
    scriptStore = useScriptStore();
    projectStore = useProjectStore();

    projectStore.project = {
      settings: { grid: { snap: true, visible: true } },
      globalVariables: [
        { id: 'v1', name: 'score', type: 'number', defaultValue: 0, isExposed: true },
        { id: 'v2', name: 'lives', type: 'number', defaultValue: 3, isExposed: true }
      ]
    };
    scriptStore.setActiveScript({
      id: 'script_p3',
      camera: { x: 0, y: 0, scale: 1 },
      nodes: [],
      edges: [],
      variables: []
    });
    workspaceStore.tabs = [
      { id: 'script_p3', name: 'Script', type: 'diagram' },
      { id: 'scene', name: 'Scene', type: 'scene' }
    ];
    workspaceStore.activeTabId = 'script_p3';
  });

  afterEach(() => {
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: origInnerHeight });
  });

  it('caps bottom panel height and uses compact overlay margin on mobile EditorLayout', async () => {
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 390 });

    const wrapper = mount(EditorLayout, {
      props: { isLeftCollapsed: true, isRightCollapsed: true, hideBottom: false },
      slots: { overlays: '<div data-testid="test-overlay">Overlay</div>' }
    });

    wrapper.vm.setBottomPanel(true);
    await wrapper.vm.$nextTick();

    // 45% of 390 = 176 (<= 200)
    expect(wrapper.vm.bottomHeight).toBe(176);

    const overlayWrapper = wrapper.find('[data-testid="test-overlay"]').element.parentElement;
    // 176 + 40 (bottom bar) + 12 (mobile margin) = 228px
    expect(overlayWrapper.style.bottom).toBe('228px');

    wrapper.unmount();
  });

  it('switches NodeBlueprintPanel categories to horizontal row in mobile layout', async () => {
    const wrapper = mount(NodeBlueprintPanel);
    const nav = wrapper.find('[data-testid="node-library-panel-categories"]');
    expect(nav.classes()).toContain('flex-row');
    expect(nav.classes()).toContain('overflow-x-auto');

    mobile.mobilePrefs.authoringMobileMode = 'disable';
    await wrapper.vm.$nextTick();
    expect(nav.classes()).toContain('w-44');

    wrapper.unmount();
  });

  it('renders and toggles quick graph buttons inside mobile BottomOverlay on diagram tab', async () => {
    const { graphPrefs } = useGraphPreferences();
    const wrapper = mount(BottomOverlay);

    const snapBtn = wrapper.find('[data-testid="mobile-graph-snap-button"]');
    const wiresBtn = wrapper.find('[data-testid="mobile-graph-wires-button"]');
    expect(snapBtn.exists()).toBe(true);
    expect(wiresBtn.exists()).toBe(true);

    expect(graphPrefs.snapToGrid).toBe(true);
    await snapBtn.trigger('click');
    expect(graphPrefs.snapToGrid).toBe(false);

    expect(graphPrefs.hideWires).toBe(false);
    await wiresBtn.trigger('click');
    expect(graphPrefs.hideWires).toBe(true);

    // Hidden on scene tab
    workspaceStore.activeTabId = 'scene';
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="mobile-graph-snap-button"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="mobile-graph-wires-button"]').exists()).toBe(false);

    wrapper.unmount();
  });

  it('shows Get/Set buttons instead of Ctrl/Alt+Drag hint on VariablePanel in mobile mode', async () => {
    const wrapper = mount(VariablePanel);

    expect(wrapper.find('[data-testid="variable-panel-drag-hint"]').exists()).toBe(false);
    const getBtns = wrapper.findAll('[data-testid="variable-panel-add-get-btn"]');
    const setBtns = wrapper.findAll('[data-testid="variable-panel-add-set-btn"]');
    expect(getBtns.length).toBe(2);
    expect(setBtns.length).toBe(2);

    await getBtns[0].trigger('click');
    expect(scriptStore.activeScript.nodes.length).toBe(1);
    expect(scriptStore.activeScript.nodes[0].type).toBe('variableGet');
    expect(scriptStore.activeScript.nodes[0].data.variableName).toBe('score');

    await setBtns[1].trigger('click');
    expect(scriptStore.activeScript.nodes.length).toBe(2);
    expect(scriptStore.activeScript.nodes[1].type).toBe('variableSet');
    expect(scriptStore.activeScript.nodes[1].data.variableName).toBe('lives');

    wrapper.unmount();
  });

  it('wraps VariableManagerPanel rows in overflow-x-auto and supports Move Up / Move Down reorder', async () => {
    workspaceStore.variableManagerScope = 'Global';
    const wrapper = mount(VariableManagerPanel, {
      attachTo: document.body,
      global: {
        stubs: {
          BaseDropdown: {
            template: '<div><slot name="trigger" /><slot :close="() => {}" /></div>'
          }
        }
      }
    });

    expect(wrapper.find('[data-testid="variable-modal-scroll-area"]').classes()).toContain('overflow-x-auto');
    expect(projectStore.project.globalVariables.map(v => v.name)).toEqual(['score', 'lives']);

    const moveDownBtns = wrapper.findAll('[data-testid="variable-modal-move-down-btn"]');
    expect(moveDownBtns.length).toBe(2);
    expect(moveDownBtns[1].attributes('disabled')).toBeDefined();

    await moveDownBtns[0].trigger('click');
    expect(projectStore.project.globalVariables.map(v => v.name)).toEqual(['lives', 'score']);

    const moveUpBtns = wrapper.findAll('[data-testid="variable-modal-move-up-btn"]');
    expect(moveUpBtns[0].attributes('disabled')).toBeDefined();
    await moveUpBtns[1].trigger('click');
    expect(projectStore.project.globalVariables.map(v => v.name)).toEqual(['score', 'lives']);

    wrapper.unmount();
  });
});
