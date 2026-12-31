import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { useGraphEditor } from '@/features/nodes/graph/composables/useGraphEditor.js';
import GraphNode from '@/features/nodes/graph/layouts/GraphNode.vue';
import GraphPanel from '@/features/nodes/graph/layouts/GraphPanel.vue';
import { useScriptStore } from '@scripts/scripts.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useMobileEditor, usePopAlert } from '@composables/composables.js';

vi.mock('@composables/composables.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    usePopAlert: vi.fn(() => ({ showPop: vi.fn() }))
  };
});

describe('Mobile Authoring Phase 1 — Connect Wire', () => {
  let scriptStore;
  let workspaceStore;
  let mockShowPop;
  let mobile;

  beforeEach(() => {
    setActivePinia(createPinia());
    mockShowPop = vi.fn();
    vi.mocked(usePopAlert).mockReturnValue({ showPop: mockShowPop });

    mobile = useMobileEditor();
    mobile.resetPrefs();
    mobile.mobilePrefs.authoringMobileMode = 'active';
    mobile.setMobileTool('connect');

    workspaceStore = useWorkspaceStore();
    workspaceStore.tabs = [{ id: 'script_p1', name: 'Script', type: 'diagram' }];
    workspaceStore.activeTabId = 'script_p1';

    scriptStore = useScriptStore();
    scriptStore.setActiveScript({
      id: 'script_p1',
      camera: { x: 0, y: 0, scale: 1 },
      nodes: [
        {
          id: 'n1',
          type: 'a',
          position: { x: 100, y: 100 },
          settings: { headerTitle: 'Start' },
          inputs: [{ id: 'in_num', label: 'InNum', dataType: 'number' }],
          outputs: [
            { id: 'out_exec', label: 'Exec', dataType: 'execution' },
            { id: 'out_num', label: 'Num', dataType: 'number' },
            { id: 'out_disabled', label: 'Off', dataType: 'number', enabled: false }
          ]
        },
        {
          id: 'n2',
          type: 'b',
          position: { x: 400, y: 100 },
          settings: { headerTitle: 'Target' },
          inputs: [
            { id: 'in_exec', label: 'Exec', dataType: 'execution' },
            { id: 'in_str', label: 'Str', dataType: 'string' },
            { id: 'in_num', label: 'Num', dataType: 'number' }
          ],
          outputs: []
        }
      ],
      edges: [],
      groups: [
        { id: 'g1', title: 'Group 1', nodeIds: ['n1', 'n2'], collapsed: false }
      ]
    });
  });

  it('uses larger snap threshold for touch pointer during drag-to-connect', () => {
    const graph = useGraphEditor();
    graph.updateCachedRect({ left: 0, top: 0, width: 1000, height: 800 });

    const targetPortPos = graph.getPortPos('n2', 'in_exec', 'input');
    graph.startConnect({ button: 0, clientX: 300, clientY: 156 }, 'n1', 'out_exec', 'output');

    // 28px away: outside mouse threshold (20), inside touch threshold (36)
    graph.handleGlobalMouseMove({
      pointerType: 'mouse',
      clientX: targetPortPos.x - 28,
      clientY: targetPortPos.y
    });
    expect(graph.interaction.candidate).toBeNull();

    graph.handleGlobalMouseMove({
      pointerType: 'touch',
      clientX: targetPortPos.x - 28,
      clientY: targetPortPos.y
    });
    expect(graph.interaction.candidate).toMatchObject({ nodeId: 'n2', portId: 'in_exec' });
  });

  it('sizes touch pin hit area without vertical overlap and supports label tap & port highlights', async () => {
    const node = scriptStore.activeScript.nodes[1];
    const wrapper = mount(GraphNode, {
      props: {
        data: node,
        position: node.position,
        largeTouch: true,
        connectMode: true,
        pendingPort: { nodeId: 'n1', portId: 'out_num', direction: 'output', dataType: 'number' },
        isPortCompatible: (a, b) => a === b
      }
    });

    const inputPorts = wrapper.findAll('[data-testid="graph-node-input-port"]');
    expect(inputPorts[0].classes()).toContain('before:-inset-x-3');
    expect(inputPorts[0].classes()).toContain('before:-inset-y-1.5');
    expect(inputPorts[0].classes()).not.toContain('before:-inset-2.5');

    // exec incompatible -> dimmed; num compatible -> highlighted
    expect(inputPorts[0].classes()).toContain('opacity-30');
    expect(inputPorts[2].classes()).toContain('ring-emerald-500/80');

    // Label tap emits port-tap
    const labels = wrapper.findAll('[data-testid="graph-node-input-label"]');
    await labels[2].trigger('click');
    expect(wrapper.emitted('port-tap')?.[0]).toEqual(['in_num', 'input']);
    expect(wrapper.emitted('connect-end')).toBeUndefined();
  });

  it('preserves pendingPort across pan tool and 2-finger pinch, ignores pan port taps, and connects nodes', async () => {
    const wrapper = mount(GraphPanel, { attachTo: document.body });
    const nodes = wrapper.findAllComponents(GraphNode);
    const n1 = nodes[0];
    const n2 = nodes[1];

    // Select output pin on n1
    await n1.find('[data-testid="graph-node-output-port"][data-port-id="out_num"]').trigger('click');
    const bar = wrapper.find('[data-testid="graph-pending-connect-bar"]');
    expect(bar.exists()).toBe(true);
    expect(bar.text()).toContain('Connecting: Start.Num');

    // Switch to pan tool and pan canvas -> pendingPort stays alive
    mobile.setMobileTool('pan');
    await wrapper.vm.$nextTick();
    await wrapper.find('[data-testid="graph-canvas-panel"]').trigger('pointerdown', {
      pointerType: 'touch',
      pointerId: 1,
      button: 0,
      clientX: 50,
      clientY: 50
    });
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(true);

    // Tapping a port while pan tool is active does nothing
    await n2.find('[data-testid="graph-node-input-port"][data-port-id="in_num"]').trigger('click');
    expect(scriptStore.activeScript.edges.length).toBe(0);
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(true);

    // 2-finger pinch while in connect tool preserves pendingPort
    mobile.setMobileTool('connect');
    await wrapper.vm.$nextTick();
    const panel = wrapper.find('[data-testid="graph-canvas-panel"]');
    await panel.trigger('pointerdown', { pointerType: 'touch', pointerId: 10, button: 0, clientX: 100, clientY: 100 });
    await panel.trigger('pointerdown', { pointerType: 'touch', pointerId: 11, button: 0, clientX: 200, clientY: 100 });
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(true);
    window.dispatchEvent(new Event('pointerup'));

    // Same-node opposite direction warns and keeps pendingPort
    await n1.find('[data-testid="graph-node-input-port"][data-port-id="in_num"]').trigger('click');
    expect(mockShowPop).toHaveBeenCalledWith(expect.objectContaining({ title: 'Connection Failed' }));
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(true);

    // Incompatible port on n2 keeps pendingPort
    await n2.find('[data-testid="graph-node-input-port"][data-port-id="in_str"]').trigger('click');
    expect(mockShowPop).toHaveBeenCalledWith(expect.objectContaining({ title: 'Incompatible Port' }));
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(true);

    // Compatible port connects and clears pendingPort
    await n2.find('[data-testid="graph-node-input-port"][data-port-id="in_num"]').trigger('click');
    expect(scriptStore.activeScript.edges.length).toBe(1);
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(false);

    wrapper.unmount();
  });

  it('cancels pendingPort via Cancel button and Escape key, and ignores disabled ports', async () => {
    const wrapper = mount(GraphPanel, { attachTo: document.body });
    const n1 = wrapper.findAllComponents(GraphNode)[0];

    // Disabled port ignored
    await n1.find('[data-testid="graph-node-output-port"][data-port-id="out_disabled"]').trigger('click');
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(false);

    // Cancel button
    await n1.find('[data-testid="graph-node-output-port"][data-port-id="out_exec"]').trigger('click');
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(true);
    await wrapper.find('[data-testid="graph-pending-connect-cancel"]').trigger('click');
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(false);

    // Escape key
    await n1.find('[data-testid="graph-node-output-port"][data-port-id="out_exec"]').trigger('click');
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-testid="graph-pending-connect-bar"]').exists()).toBe(false);

    wrapper.unmount();
  });

  it('allows drag-to-connect beyond threshold in connect mode and guards group header drag', async () => {
    const wrapper = mount(GraphPanel, { attachTo: document.body });
    const n1 = wrapper.findAllComponents(GraphNode)[0];

    // Group header pointerdown in connect mode should not start drag
    const groupHeader = wrapper.find('[data-testid="graph-group-header"]');
    await groupHeader.trigger('pointerdown', { button: 0, clientX: 120, clientY: 60 });
    expect(scriptStore.selectedGroupIds.length).toBe(0);

    // Start touch on port, move > 6px -> initiates wire connect drag
    const outPort = n1.find('[data-testid="graph-node-output-port"][data-port-id="out_exec"]');
    await outPort.trigger('pointerdown', { pointerType: 'touch', pointerId: 5, button: 0, clientX: 300, clientY: 156 });
    const moveEv = new Event('pointermove');
    Object.assign(moveEv, { pointerType: 'touch', pointerId: 5, clientX: 320, clientY: 156 });
    window.dispatchEvent(moveEv);
    await wrapper.vm.$nextTick();

    // Temp drag wire svg is rendered
    expect(wrapper.find('path[stroke="#3b82f6"]').exists()).toBe(true);

    const upEv = new Event('pointerup');
    Object.assign(upEv, { pointerType: 'touch', pointerId: 5, clientX: 320, clientY: 156 });
    window.dispatchEvent(upEv);

    wrapper.unmount();
  });
});
