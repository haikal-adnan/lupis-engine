import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import NodePanel from '@/features/nodes/inspector/layouts/NodePanel.vue';
import NodeListItem from '@/features/nodes/library/layouts/NodeListItem.vue';
import NodeBlueprintPanel from '@/features/nodes/library/layouts/NodeBlueprintPanel.vue';
import GraphPanel from '@/features/nodes/graph/layouts/GraphPanel.vue';
import GraphNode from '@/features/nodes/graph/layouts/GraphNode.vue';
import BaseContextMenu from '@/components/overlay/BaseContextMenu.vue';
import { useMobileEditor } from '@composables/composables.js';
import { useScriptStore } from '@scripts/scripts.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useProjectStore } from '@projects/projects.js';

vi.mock('@composables/composables.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    usePopAlert: vi.fn(() => ({ showPop: vi.fn() }))
  };
});

describe('Mobile Authoring Phase 4 — Validation Info & Touch Consistency', () => {
  let mobile;
  let scriptStore;
  let workspaceStore;
  let projectStore;

  beforeEach(() => {
    setActivePinia(createPinia());
    mobile = useMobileEditor();
    mobile.resetPrefs();

    workspaceStore = useWorkspaceStore();
    scriptStore = useScriptStore();
    projectStore = useProjectStore();
    projectStore.project = { globalVariables: [] };

    workspaceStore.tabs = [{ id: 'script_p4', name: 'Script', type: 'diagram' }];
    workspaceStore.activeTabId = 'script_p4';
  });

  it('displays validation issues for selected node inside NodePanel without hover', async () => {
    scriptStore.setActiveScript({
      id: 'script_p4',
      nodes: [
        {
          id: 'n_bad',
          type: 'actionSetGameState',
          position: { x: 0, y: 0 },
          settings: { headerTitle: 'Bad Node' },
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: {
            code: 'const = ;'
          }
        },
        {
          id: 'n_clean',
          type: 'actionLog',
          position: { x: 200, y: 0 },
          settings: { headerTitle: 'Clean Node' },
          inputs: [],
          outputs: [],
          data: { code: '' }
        }
      ],
      edges: []
    });
    scriptStore.setSelectedNode('n_bad');

    const wrapper = mount(NodePanel, {
      global: {
        stubs: {
          NodeHeader: true,
          NodeData: true,
          NodePorts: true,
          NodeEdge: true,
          GraphSettings: true
        }
      }
    });

    const list = wrapper.find('[data-testid="node-inspector-validation-list"]');
    expect(list.exists()).toBe(true);
    expect(list.text()).toContain('ERR');
    expect(wrapper.findAll('[data-testid="node-inspector-validation-item"]').length).toBeGreaterThan(0);

    scriptStore.setSelectedNode('n_clean');
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="node-inspector-validation-list"]').exists()).toBe(false);

    wrapper.unmount();
  });

  it('treats authoringMobileMode=active as touch in NodeListItem and NodeBlueprintPanel', async () => {
    mobile.mobilePrefs.authoringMobileMode = 'active';
    const item = { type: 'actionLog', label: 'Log', defaultData: {} };

    const itemWrapper = mount(NodeListItem, { props: { item } });
    await itemWrapper.trigger('click');
    expect(itemWrapper.emitted('add')?.length).toBe(1);
    itemWrapper.unmount();

    const bpWrapper = mount(NodeBlueprintPanel);
    const listItem = bpWrapper.findComponent(NodeListItem);
    expect(listItem.exists()).toBe(true);
    expect(listItem.props('draggable')).toBe(false);
    bpWrapper.unmount();
  });

  it('suppresses port hover tooltips in GraphPanel when authoringMobileMode=active', async () => {
    mobile.mobilePrefs.authoringMobileMode = 'active';
    scriptStore.setActiveScript({
      id: 'script_p4',
      camera: { x: 0, y: 0, scale: 1 },
      nodes: [
        {
          id: 'n1',
          type: 'a',
          position: { x: 100, y: 100 },
          settings: { headerTitle: 'Node A' },
          inputs: [{ id: 'in_num', label: 'Num', dataType: 'number' }],
          outputs: []
        }
      ],
      edges: []
    });

    const wrapper = mount(GraphPanel, { attachTo: document.body });
    const port = wrapper.findComponent(GraphNode).find('[data-testid="graph-node-input-port"]');
    await port.trigger('mouseenter');
    expect(wrapper.find('[data-testid="graph-node-tooltip"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('hides shortcuts, toggles submenu by click, and closes on outside pointerdown in BaseContextMenu', async () => {
    vi.useFakeTimers();
    mobile.mobilePrefs.authoringMobileMode = 'active';

    const items = [
      { label: 'Duplicate', shortcut: 'Ctrl+D', action: vi.fn() },
      {
        label: 'More',
        children: [{ label: 'Sub Action', action: vi.fn() }]
      }
    ];

    const wrapper = mount(BaseContextMenu, {
      attachTo: document.body,
      props: { position: { x: 20, y: 20 }, items }
    });
    vi.advanceTimersByTime(60);
    await wrapper.vm.$nextTick();

    const menuEl = document.body.querySelector('[data-testid="context-menu"]');
    expect(menuEl.textContent).not.toContain('Ctrl+D');

    // Toggle submenu open by click
    const moreBtn = menuEl.querySelector('[data-menu-item="More"]');
    moreBtn.click();
    await wrapper.vm.$nextTick();
    expect(document.body.querySelectorAll('[data-testid="context-menu"]').length).toBe(2);

    // Toggle submenu closed by clicking again
    moreBtn.click();
    await wrapper.vm.$nextTick();
    expect(document.body.querySelectorAll('[data-testid="context-menu"]').length).toBe(1);

    // Close on outside pointerdown
    document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('close')).toBeTruthy();

    wrapper.unmount();
    vi.useRealTimers();
  });
});
