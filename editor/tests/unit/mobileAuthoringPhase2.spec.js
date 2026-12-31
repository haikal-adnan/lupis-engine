import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import GraphPanel from '@/features/nodes/graph/layouts/GraphPanel.vue';
import EditorView from '@/layouts/EditorView.vue';
import { useNodeMenu } from '@nodes/graph/composables/useNodeMenu.js';
import { useScriptStore } from '@scripts/scripts.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useMobileEditor } from '@composables/composables.js';

vi.mock('@composables/composables.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    usePopAlert: vi.fn(() => ({ showPop: vi.fn() })),
    usePrompt: vi.fn(() => ({ prompt: vi.fn().mockResolvedValue('Renamed') })),
    useConfirm: vi.fn(() => ({ confirm: vi.fn().mockResolvedValue(true) })),
    useAppInit: vi.fn(() => ({ isLoading: { value: false } })),
    usePreview: vi.fn(() => ({
      isPreviewing: { value: false },
      openOrUpdatePreview: vi.fn(),
      isInPagePreviewOpen: { value: false },
      inPagePreviewUrl: { value: '' },
      closeInPagePreview: vi.fn()
    }))
  };
});

describe('Mobile Authoring Phase 2 — Group Menu, Clipboard Menu & Tool Normalization', () => {
  let scriptStore;
  let workspaceStore;
  let mobile;

  beforeEach(() => {
    setActivePinia(createPinia());
    mobile = useMobileEditor();
    mobile.resetPrefs();

    workspaceStore = useWorkspaceStore();
    workspaceStore.tabs = [{ id: 'script_p2', name: 'Script', type: 'diagram' }];
    workspaceStore.activeTabId = 'script_p2';

    scriptStore = useScriptStore();
    scriptStore.setActiveScript({
      id: 'script_p2',
      camera: { x: 0, y: 0, scale: 1 },
      nodes: [
        { id: 'n1', type: 'a', position: { x: 100, y: 100 }, settings: { headerTitle: 'A' }, inputs: [], outputs: [] },
        { id: 'n2', type: 'b', position: { x: 350, y: 100 }, settings: { headerTitle: 'B' }, inputs: [], outputs: [] }
      ],
      edges: [],
      groups: [
        { id: 'g1', title: 'Movement', nodeIds: ['n1', 'n2'], collapsed: false }
      ]
    });
  });

  it('shows mobile group menu button and enlarged toggle when largeTouchActive is true', async () => {
    mobile.mobilePrefs.authoringMobileMode = 'active';
    const wrapper = mount(GraphPanel, { attachTo: document.body });

    const toggleBtn = wrapper.find('[data-testid="graph-group-toggle"]');
    const menuBtn = wrapper.find('[data-testid="graph-group-menu-btn"]');
    expect(toggleBtn.classes()).toContain('w-7');
    expect(toggleBtn.classes()).toContain('h-7');
    expect(menuBtn.exists()).toBe(true);

    // Click menu button opens group context menu without needing contextmenu event
    await menuBtn.trigger('click');
    const menu = document.body.querySelector('[data-testid="context-menu"]');
    expect(menu).toBeTruthy();
    expect(menu.textContent).toContain('Rename Group');
    expect(menu.textContent).toContain('Ungroup (Keep Nodes)');
    expect(menu.textContent).toContain('Delete Group & Nodes');

    wrapper.unmount();

    // Collapsed card also renders group menu button
    scriptStore.updateGroupInActive('g1', { collapsed: true });
    const wrapperCollapsed = mount(GraphPanel, { attachTo: document.body });
    expect(wrapperCollapsed.find('[data-testid="graph-group-menu-btn"]').exists()).toBe(true);
    wrapperCollapsed.unmount();
  });

  it('hides mobile group menu button and keeps compact toggle on desktop mode', () => {
    mobile.mobilePrefs.authoringMobileMode = 'disable';
    const wrapper = mount(GraphPanel, { attachTo: document.body });

    expect(wrapper.find('[data-testid="graph-group-menu-btn"]').exists()).toBe(false);
    const toggleBtn = wrapper.find('[data-testid="graph-group-toggle"]');
    expect(toggleBtn.classes()).toContain('w-4');
    expect(toggleBtn.classes()).toContain('h-4');
    wrapper.unmount();
  });

  it('exposes Copy, Cut, and Paste actions in useNodeMenu with dynamic selection labels', () => {
    const copySelectedNodes = vi.fn(() => true);
    const cutSelectedNodes = vi.fn(() => true);
    const pasteNodes = vi.fn(() => true);

    const menu = useNodeMenu({ copySelectedNodes, cutSelectedNodes, pasteNodes });
    expect(menu.copySelectedNodes).toBe(copySelectedNodes);
    expect(menu.cutSelectedNodes).toBe(cutSelectedNodes);
    expect(menu.pasteNodes).toBe(pasteNodes);

    const n1 = scriptStore.activeScript.nodes[0];
    menu.openMenu({ clientX: 10, clientY: 10 }, n1);
    const copyItem = menu.contextMenu.value.items.find(i => i.label === 'Copy Node');
    const cutItem = menu.contextMenu.value.items.find(i => i.label === 'Cut Node');
    expect(copyItem).toBeDefined();
    expect(cutItem).toBeDefined();
    copyItem.action();
    cutItem.action();
    expect(copySelectedNodes).toHaveBeenCalledTimes(1);
    expect(cutSelectedNodes).toHaveBeenCalledTimes(1);

    // Multi-select labels
    scriptStore.setSelectedNodes(['n1', 'n2']);
    menu.openMenu({ clientX: 10, clientY: 10 }, n1);
    expect(menu.contextMenu.value.items.find(i => i.label === 'Copy Selected (2)')).toBeDefined();
    expect(menu.contextMenu.value.items.find(i => i.label === 'Cut Selected (2)')).toBeDefined();

    // Background menu Paste disabled without graph_nodes clipboard
    workspaceStore.clearClipboard();
    menu.openBackgroundMenu({ clientX: 20, clientY: 20 }, { x: 0, y: 0 });
    let pasteItem = menu.contextMenu.value.items.find(i => i.label === 'Paste');
    expect(pasteItem).toBeDefined();
    expect(pasteItem.disabled).toBe(true);

    // Background menu Paste enabled with graph_nodes clipboard
    workspaceStore.setClipboard('graph_nodes', { nodes: [n1], edges: [], groups: [] }, 'copy');
    menu.openBackgroundMenu({ clientX: 20, clientY: 20 }, { x: 0, y: 0 });
    pasteItem = menu.contextMenu.value.items.find(i => i.label === 'Paste');
    expect(pasteItem.disabled).toBe(false);
    pasteItem.action();
    expect(pasteNodes).toHaveBeenCalledTimes(1);
  });

  it('normalizes activeMobileTool from move/resize to pan when entering diagram tab in mobile mode', async () => {
    mobile.mobilePrefs.authoringMobileMode = 'active';
    workspaceStore.tabs = [
      { id: 'scene', name: 'Scene', type: 'scene' },
      { id: 'script_p2', name: 'Script', type: 'diagram' }
    ];
    workspaceStore.activeTabId = 'scene';
    mobile.setMobileTool('resize');

    const wrapper = mount(EditorView, {
      global: {
        stubs: {
          EditorLayout: { template: '<div><slot name="canvas" /></div>' },
          TopBar: true,
          LeftPanel: true,
          RightPanel: true,
          BottomBar: true,
          BottomOverlay: true,
          AppLoading: true
        }
      }
    });

    workspaceStore.activeTabId = 'script_p2';
    await wrapper.vm.$nextTick();
    expect(mobile.activeMobileTool.value).toBe('pan');

    // Moving back to scene and setting move -> switching to diagram normalizes to pan
    workspaceStore.activeTabId = 'scene';
    await wrapper.vm.$nextTick();
    mobile.setMobileTool('move');
    workspaceStore.activeTabId = 'script_p2';
    await wrapper.vm.$nextTick();
    expect(mobile.activeMobileTool.value).toBe('pan');

    // Connect tool is preserved
    workspaceStore.activeTabId = 'scene';
    await wrapper.vm.$nextTick();
    mobile.setMobileTool('connect');
    workspaceStore.activeTabId = 'script_p2';
    await wrapper.vm.$nextTick();
    expect(mobile.activeMobileTool.value).toBe('connect');

    wrapper.unmount();
  });

  it('does not switch to pan tool or grabbing cursor on desktop when opening diagram tab', async () => {
    mobile.mobilePrefs.authoringMobileMode = 'disable';
    workspaceStore.tabs = [
      { id: 'scene', name: 'Scene', type: 'scene' },
      { id: 'script_p2', name: 'Script', type: 'diagram' }
    ];
    workspaceStore.activeTabId = 'scene';
    mobile.setMobileTool('move');

    const editorWrapper = mount(EditorView, {
      global: {
        stubs: {
          EditorLayout: { template: '<div><slot name="canvas" /></div>' },
          TopBar: true,
          LeftPanel: true,
          RightPanel: true,
          BottomBar: true,
          BottomOverlay: true,
          AppLoading: true
        }
      }
    });

    workspaceStore.activeTabId = 'script_p2';
    await editorWrapper.vm.$nextTick();
    expect(mobile.activeMobileTool.value).toBe('move');
    editorWrapper.unmount();

    // Even if activeMobileTool was left as pan, desktop GraphPanel keeps cursor-default
    mobile.setMobileTool('pan');
    const graphWrapper = mount(GraphPanel, { attachTo: document.body });
    const panel = graphWrapper.find('[data-testid="graph-canvas-panel"]');
    expect(panel.classes()).toContain('cursor-default');
    expect(panel.classes()).not.toContain('cursor-grabbing');
    graphWrapper.unmount();
  });
});
