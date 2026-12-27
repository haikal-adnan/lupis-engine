import { describe, it, expect } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import { useScriptStore } from '@scripts/scripts.js';

describe('Multi-Input Execution Ports (fan-in execIn, single-wire data)', () => {
  it('useScriptStore.addEdgeToActive allows multiple execution wires into execIn while keeping single-wire for data inputs', () => {
    setActivePinia(createPinia());
    const scriptStore = useScriptStore();
    scriptStore.saveActiveScript = () => {};
    scriptStore.activeScript = {
      id: 'fanInScript',
      nodes: [
        { id: 'a', inputs: [], outputs: [{ id: 'execOut', dataType: 'execution' }, { id: 'val', dataType: 'number' }] },
        { id: 'b', inputs: [], outputs: [{ id: 'execOut', dataType: 'execution' }, { id: 'val', dataType: 'number' }] },
        { id: 't', inputs: [{ id: 'execIn', dataType: 'execution' }, { id: 'numIn', dataType: 'number' }], outputs: [] }
      ],
      edges: []
    };

    // Two execution wires into t:execIn must both survive
    scriptStore.addEdgeToActive({ id: 'e1', source: 'a', sourceHandle: 'execOut', target: 't', targetHandle: 'execIn' });
    scriptStore.addEdgeToActive({ id: 'e2', source: 'b', sourceHandle: 'execOut', target: 't', targetHandle: 'execIn' });
    // Exact duplicate must not be added twice
    scriptStore.addEdgeToActive({ id: 'e2_dup', source: 'b', sourceHandle: 'execOut', target: 't', targetHandle: 'execIn' });

    const execEdges = scriptStore.activeScript.edges.filter((e) => e.target === 't' && e.targetHandle === 'execIn');
    expect(execEdges.length).toBe(2);

    // Data wires into t:numIn must remain single-wire (last wins)
    scriptStore.addEdgeToActive({ id: 'd1', source: 'a', sourceHandle: 'val', target: 't', targetHandle: 'numIn' });
    scriptStore.addEdgeToActive({ id: 'd2', source: 'b', sourceHandle: 'val', target: 't', targetHandle: 'numIn' });

    const dataEdges = scriptStore.activeScript.edges.filter((e) => e.target === 't' && e.targetHandle === 'numIn');
    expect(dataEdges.length).toBe(1);
    expect(dataEdges[0].source).toBe('b');
  });

  it('ScriptRunner fires target node from every incoming execution wire while keeping last-wire-wins for data ports', () => {
    const game = {
      events: { emit: () => {}, on: () => {}, once: () => {}, off: () => {} },
      world: { entities: [], layersWorld: [], layersUI: [] }
    };
    game.contextSystem = new ContextSystem(game);
    let runs = 0;
    game._record = () => { runs++; };

    const scriptData = {
      id: 'fanInRuntime',
      nodes: [
        { id: 'srcA', type: 'customScript', role: 'pure', outputs: [{ id: 'execOut', dataType: 'execution' }, { id: 'val', dataType: 'number' }], data: { code: 'outputs.val = 10;' } },
        { id: 'srcB', type: 'customScript', role: 'pure', outputs: [{ id: 'execOut', dataType: 'execution' }, { id: 'val', dataType: 'number' }], data: { code: 'outputs.val = 99;' } },
        {
          id: 'target',
          type: 'customScript',
          inputs: [{ id: 'execIn', dataType: 'execution' }, { id: 'numIn', dataType: 'number' }],
          outputs: [],
          data: { code: 'context.game._record();' }
        }
      ],
      edges: [
        { id: 'e1', source: 'srcA', sourceHandle: 'execOut', target: 'target', targetHandle: 'execIn' },
        { id: 'e2', source: 'srcB', sourceHandle: 'execOut', target: 'target', targetHandle: 'execIn' },
        { id: 'd1', source: 'srcA', sourceHandle: 'val', target: 'target', targetHandle: 'numIn' },
        { id: 'd2', source: 'srcB', sourceHandle: 'val', target: 'target', targetHandle: 'numIn' }
      ]
    };

    const runner = new ScriptRunner(game, scriptData, null);
    runner.start();

    runner.executeFlow('srcA', 'execOut');
    expect(runs).toBe(1);
    runner.executeFlow('srcB', 'execOut');
    expect(runs).toBe(2);

    const resolved = runner.getAllInputValues(runner.nodeMap.get('target'));
    expect(resolved.numIn).toBe(99);
  });
});
