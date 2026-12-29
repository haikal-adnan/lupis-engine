import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useGraphEditor } from '@/features/nodes/graph/composables/useGraphEditor.js';
import { useScriptStore } from '@scripts/scripts.js';
import { usePopAlert } from '@composables/composables.js';

vi.mock('@composables/composables.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    usePopAlert: vi.fn(() => ({ showPop: vi.fn() }))
  };
});

describe('Mobile Editor Phase E4 — Graph fitView & Tap-to-Connect Ports', () => {
  let scriptStore;
  let mockShowPop;

  beforeEach(() => {
    setActivePinia(createPinia());
    mockShowPop = vi.fn();
    vi.mocked(usePopAlert).mockReturnValue({ showPop: mockShowPop });

    scriptStore = useScriptStore();
    scriptStore.setActiveScript({
      id: 'script_e4',
      nodes: [
        {
          id: 'n1',
          type: 'a',
          position: { x: 100, y: 100 },
          inputs: [{ id: 'in_str', dataType: 'string' }],
          outputs: [
            { id: 'out_exec', dataType: 'execution' },
            { id: 'out_num', dataType: 'number' }
          ]
        },
        {
          id: 'n2',
          type: 'b',
          position: { x: 500, y: 300 },
          inputs: [
            { id: 'in_exec', dataType: 'execution' },
            { id: 'in_str', dataType: 'string' }
          ],
          outputs: []
        }
      ],
      edges: []
    });
  });

  it('connects compatible output/input ports via connectPorts() regardless of tap order', () => {
    const graph = useGraphEditor();

    // Input tapped first, then output
    const ok = graph.connectPorts('n2', 'in_exec', 'input', 'n1', 'out_exec', 'output');
    expect(ok).toBe(true);
    expect(graph.edges.value.length).toBe(1);
    expect(graph.edges.value[0]).toMatchObject({
      source: 'n1',
      sourceHandle: 'out_exec',
      target: 'n2',
      targetHandle: 'in_exec'
    });
  });

  it('rejects same-node, same-direction, and incompatible port connections', () => {
    const graph = useGraphEditor();

    expect(graph.connectPorts('n1', 'out_exec', 'output', 'n1', 'in_str', 'input')).toBe(false);
    expect(graph.connectPorts('n1', 'out_exec', 'output', 'n2', 'in_exec', 'output')).toBe(false);

    expect(graph.connectPorts('n1', 'out_num', 'output', 'n2', 'in_str', 'input')).toBe(false);
    expect(mockShowPop).toHaveBeenCalledWith(expect.objectContaining({ type: 'warning', title: 'Incompatible Port' }));
    expect(graph.edges.value.length).toBe(0);
  });
});
