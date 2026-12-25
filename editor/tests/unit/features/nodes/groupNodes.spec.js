import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import ScriptRunner, { flattenScriptGraph } from '@core/Script/ScriptRunner.js';
import { groupNodesInGraph, ungroupNodeInGraph } from '@nodes/graph/composables/useGroupNodes.js';
import { createScriptNode, createScriptPort } from '@scripts/scriptSchema.js';
import { useScriptStore } from '@scripts/useScriptStore.js';

function makeNode(id, role, inputs = [], outputs = [], code = 'return;', position = { x: 0, y: 0 }, title = id) {
  return createScriptNode({
    id,
    type: role === 'event' ? 'eventOnStart' : 'customScript',
    role,
    position,
    settings: { headerTitle: title },
    inputs,
    outputs,
    data: { code, values: {} }
  });
}

describe('Group Node MVP', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('preserves port label in createScriptPort', () => {
    const port = createScriptPort({ id: 'in_0', label: 'Speed', dataType: 'number', color: '#64B5F6' });
    expect(port.label).toBe('Speed');
  });

  it('rejects grouping fewer than 2 nodes or event nodes', () => {
    const ev = makeNode('ev', 'event', [], [{ id: 'execOut', dataType: 'execution' }]);
    const a = makeNode('a', 'action', [{ id: 'execIn', dataType: 'execution' }], [{ id: 'execOut', dataType: 'execution' }]);

    expect(groupNodesInGraph([a], [], ['a']).ok).toBe(false);
    expect(groupNodesInGraph([ev, a], [], ['ev', 'a']).ok).toBe(false);
  });

  it('groups nodes with fan-in/fan-out deduplication and preserves edge modifiers', () => {
    const src = makeNode('src', 'pure', [], [{ id: 'val', label: 'Val', dataType: 'number', color: '#64B5F6' }], 'outputs.val = 5;');
    const n1 = makeNode('n1', 'pure', [{ id: 'a', label: 'A', dataType: 'number', color: '#64B5F6' }], [{ id: 'r1', label: 'R1', dataType: 'number', color: '#64B5F6' }], 'outputs.r1 = inputs.a * 2;', { x: 200, y: 0 });
    const n2 = makeNode('n2', 'pure', [
      { id: 'x', label: 'X', dataType: 'number', color: '#64B5F6' },
      { id: 'y', label: 'Y', dataType: 'number', color: '#64B5F6' }
    ], [{ id: 'out', label: 'Sum', dataType: 'number', color: '#64B5F6' }], 'outputs.out = inputs.x + inputs.y;', { x: 400, y: 0 });
    const dst1 = makeNode('dst1', 'action', [{ id: 'v', dataType: 'number' }], [], 'return;');
    const dst2 = makeNode('dst2', 'action', [{ id: 'v', dataType: 'number' }], [], 'return;');

    const edges = [
      // Same external source feeds both n1.a and n2.y -> should deduplicate to 1 group input
      { id: 'e1', source: 'src', sourceHandle: 'val', target: 'n1', targetHandle: 'a', modifier: {} },
      { id: 'e2', source: 'src', sourceHandle: 'val', target: 'n2', targetHandle: 'y', modifier: {} },
      // Internal edge
      { id: 'e3', source: 'n1', sourceHandle: 'r1', target: 'n2', targetHandle: 'x', modifier: {} },
      // Same internal output feeds dst1 and dst2 -> should deduplicate to 1 group output
      { id: 'e4', source: 'n2', sourceHandle: 'out', target: 'dst1', targetHandle: 'v', modifier: { type: 'add', value: 1 } },
      { id: 'e5', source: 'n2', sourceHandle: 'out', target: 'dst2', targetHandle: 'v', modifier: {} }
    ];

    const grouped = groupNodesInGraph([src, n1, n2, dst1, dst2], edges, ['n1', 'n2'], 'MathBlock');
    expect(grouped.ok).toBe(true);
    expect(grouped.groupNode.role).toBe('pure');
    expect(grouped.groupNode.inputs).toHaveLength(1);
    expect(grouped.groupNode.outputs).toHaveLength(1);
    expect(grouped.groupNode.data.subgraph.inputMap[grouped.groupNode.inputs[0].id]).toHaveLength(2);
    expect(grouped.groupNode.data.subgraph.edges).toHaveLength(1);
    expect(grouped.groupNode.data.code).toBe('');

    // Verify modifier preserved on outgoing boundary edge
    const e4Out = grouped.edges.find(e => e.id === 'e4');
    expect(e4Out.source).toBe(grouped.groupNode.id);
    expect(e4Out.modifier).toEqual({ type: 'add', value: 1 });

    // Round-trip ungroup restores all nodes and edges
    grouped.groupNode.position = { x: 480, y: 120 };
    const ungrouped = ungroupNodeInGraph(grouped.nodes, grouped.edges, grouped.groupNode.id);
    expect(ungrouped.ok).toBe(true);
    expect(ungrouped.nodes).toHaveLength(5);
    expect(ungrouped.edges).toHaveLength(5);
    expect(ungrouped.edges.some(e => e.source === 'src' && e.target === 'n1' && e.targetHandle === 'a')).toBe(true);
    expect(ungrouped.edges.some(e => e.source === 'src' && e.target === 'n2' && e.targetHandle === 'y')).toBe(true);
    expect(ungrouped.edges.some(e => e.source === 'n2' && e.target === 'dst1' && e.modifier?.type === 'add')).toBe(true);
  });

  it('flattens nested and duplicated groups without ID collision and executes in ScriptRunner', () => {
    const start = makeNode('start', 'event', [], [{ id: 'execOut', dataType: 'execution' }], 'outputs.execOut = true;');
    const stepA = makeNode('a', 'action', [{ id: 'execIn', dataType: 'execution' }, { id: 'val', dataType: 'number' }], [{ id: 'execOut', dataType: 'execution' }, { id: 'out', dataType: 'number' }], 'outputs.out = inputs.val + 10; outputs.execOut = true;');
    const stepB = makeNode('b', 'action', [{ id: 'execIn', dataType: 'execution' }, { id: 'val', dataType: 'number' }], [{ id: 'execOut', dataType: 'execution' }, { id: 'out', dataType: 'number' }], 'outputs.out = inputs.val * 2; outputs.execOut = true;');
    const baseVal = makeNode('base', 'pure', [], [{ id: 'v', dataType: 'number' }], 'outputs.v = 5;');
    const sink = makeNode('sink', 'action', [{ id: 'execIn', dataType: 'execution' }, { id: 'val', dataType: 'number' }], [], 'context.setLocal("result", inputs.val);');

    const inner = groupNodesInGraph([start, baseVal, stepA, stepB, sink], [
      { id: 'e0', source: 'base', sourceHandle: 'v', target: 'a', targetHandle: 'val' },
      { id: 'e1', source: 'start', sourceHandle: 'execOut', target: 'a', targetHandle: 'execIn' },
      { id: 'e2', source: 'a', sourceHandle: 'execOut', target: 'b', targetHandle: 'execIn' },
      { id: 'e3', source: 'a', sourceHandle: 'out', target: 'b', targetHandle: 'val' },
      { id: 'e4', source: 'b', sourceHandle: 'execOut', target: 'sink', targetHandle: 'execIn' },
      { id: 'e5', source: 'b', sourceHandle: 'out', target: 'sink', targetHandle: 'val' }
    ], ['a', 'b'], 'Inner');

    expect(inner.ok).toBe(true);

    // Duplicate the group node inside the same script to ensure flattening isolates node IDs
    const cloneGroup = JSON.parse(JSON.stringify(inner.groupNode));
    cloneGroup.id = 'group_clone';
    const flat = flattenScriptGraph([...inner.nodes, cloneGroup], inner.edges);
    const ids = flat.nodes.map(n => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(flat.nodes.some(n => n.type === 'groupNode')).toBe(false);

    // Nested group: wrap inner group + baseVal into an outer group
    const outer = groupNodesInGraph(inner.nodes, inner.edges, ['base', inner.groupNode.id], 'Outer');
    expect(outer.ok).toBe(true);

    const mockGame = {
      events: { emit: () => {}, on: () => {}, off: () => {}, once: () => {} },
      variables: { hasGlobal: () => false, getGlobal: () => null },
      contextSystem: {
        createExecutionContext: (runner) => ({
          setLocal: (k, v) => runner.setLocalVariable(k, v)
        })
      }
    };

    const runner = new ScriptRunner(mockGame, {
      id: 's1',
      localVariables: [{ id: 'v_res', name: 'result', defaultValue: 0 }],
      nodes: outer.nodes,
      edges: outer.edges
    });

    runner.start();
    // (5 + 10) * 2 = 30
    expect(runner.getLocalVariable('result')).toBe(30);
  });

  it('navigates into and out of nested groups via useScriptStore', () => {
    const store = useScriptStore();
    const a = makeNode('a', 'pure', [], [{ id: 'r', dataType: 'number' }]);
    const b = makeNode('b', 'pure', [{ id: 'x', dataType: 'number' }], []);
    const grouped = groupNodesInGraph([a, b], [{ id: 'e1', source: 'a', sourceHandle: 'r', target: 'b', targetHandle: 'x' }], ['a', 'b'], 'Calc');

    store.setActiveScript({
      id: 's1',
      scriptId: 'Player',
      localVariables: [],
      nodes: grouped.nodes,
      edges: grouped.edges
    });

    expect(store.groupBreadcrumbs).toHaveLength(1);
    expect(store.currentGraph.nodes).toHaveLength(1);

    expect(store.enterGroup(grouped.groupNode.id)).toBe(true);
    expect(store.groupBreadcrumbs.map(c => c.label)).toEqual(['Player', 'Calc']);
    expect(store.currentGraph.nodes).toHaveLength(2);

    store.exitToGroup(null);
    expect(store.groupBreadcrumbs).toHaveLength(1);
    expect(store.currentGraph.nodes).toHaveLength(1);
  });
});
