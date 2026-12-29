import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import ScriptRunner from '@core/Script/ScriptRunner.js';
import { validateScriptGraph } from '@core/Script/ScriptValidator.js';
import { scriptSchema, createScriptNode, createScriptGroup } from '@scripts/scriptSchema.js';
import { useScriptStore } from '@scripts/useScriptStore.js';
import { useScriptHistory } from '@historys/composables/useScriptHistory.js';
import { useHistory } from '@historys/composables/useHistory.js';
import {
  computeGroupBounds,
  computeCollapsedCardBounds,
  summarizeGroupTriggers,
  findGroupForNode,
  GROUP_NODE_WIDTH,
  GROUP_HEADER_HEIGHT,
  GROUP_PADDING_X,
  GROUP_PADDING_TOP,
  GROUP_PADDING_BOTTOM
} from '@nodes/graph/composables/useGroupFrames.js';

function makeNode(id, role, position = { x: 0, y: 0 }, extra = {}) {
  return createScriptNode({
    id,
    type: extra.type || (role === 'event' ? 'eventOnStart' : 'customScript'),
    role,
    position,
    settings: { headerTitle: extra.title || id },
    inputs: extra.inputs || [],
    outputs: extra.outputs || [],
    data: { code: extra.code || 'return;', values: {}, ...(extra.data || {}) }
  });
}

describe('Visual Group Frames', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const history = useHistory();
    if (typeof history.clearHistory === 'function') {
      history.clearHistory();
    }
  });

  it('normalizes groups in scriptSchema and deduplicates member nodeIds', () => {
    const g = createScriptGroup({ id: 'g1', title: '  HUD  ', nodeIds: ['a', 'b', 'a', '', null] });
    expect(g.title).toBe('HUD');
    expect(g.nodeIds).toEqual(['a', 'b']);
    expect(g.collapsed).toBe(false);

    const s = scriptSchema({
      id: 's1',
      scriptId: 'Test',
      nodes: [makeNode('a', 'action'), makeNode('b', 'action')],
      edges: [],
      groups: [g]
    });
    expect(s.groups).toHaveLength(1);
    expect(s.groups[0]).toMatchObject({ id: 'g1', title: 'HUD', nodeIds: ['a', 'b'], collapsed: false });
  });

  it('enforces single ownership and auto-cleans empty groups on node removal', () => {
    const store = useScriptStore();
    store.setActiveScript(scriptSchema({
      id: 's1',
      scriptId: 'PieceController',
      nodes: [
        makeNode('n1', 'action', { x: 0, y: 0 }),
        makeNode('n2', 'action', { x: 240, y: 0 }),
        makeNode('n3', 'action', { x: 480, y: 0 })
      ],
      edges: []
    }));

    expect(store.createGroupInActive(['n1'], 'TooSmall')).toBeNull();

    const g1 = store.createGroupInActive(['n1', 'n2'], 'First');
    expect(g1).not.toBeNull();
    expect(store.activeScript.groups).toHaveLength(1);

    // Moving n1 and n2 to a new group empties and removes First
    const g2 = store.createGroupInActive(['n1', 'n2'], 'Second');
    expect(store.activeScript.groups).toHaveLength(1);
    expect(store.activeScript.groups[0].id).toBe(g2.id);

    // Moving n2 + n3 leaves only n1 in Second
    const g3 = store.createGroupInActive(['n2', 'n3'], 'Third');
    expect(store.activeScript.groups).toHaveLength(2);
    expect(findGroupForNode(store.activeScript.groups, 'n1')?.id).toBe(g2.id);
    expect(findGroupForNode(store.activeScript.groups, 'n2')?.id).toBe(g3.id);

    // Deleting n1 empties and deletes Second automatically
    store.removeNodeFromActive('n1');
    expect(store.activeScript.groups.map(g => g.id)).toEqual([g3.id]);

    // updateGroupInActive, ungroupNodeIdsInActive, deleteGroupInActive
    store.updateGroupInActive(g3.id, { title: 'Renamed', color: '#3b82f6', collapsed: true });
    expect(store.activeScript.groups[0]).toMatchObject({ title: 'Renamed', color: '#3b82f6', collapsed: true });

    expect(store.ungroupNodeIdsInActive('n2')).toBe(true);
    expect(store.activeScript.groups[0].nodeIds).toEqual(['n3']);

    expect(store.deleteGroupInActive(g3.id)).toBe(true);
    expect(store.activeScript.groups).toEqual([]);
    expect(store.activeScript.nodes.map(n => n.id)).toEqual(['n2', 'n3']);
  });

  it('computes expanded bounds, drag offsets, trigger summaries, and collapsed card bounds', () => {
    const n1 = makeNode('n1', 'action', { x: 100, y: 100 }, {
      inputs: [{ id: 'execIn', dataType: 'execution' }],
      data: { execInMode: 'onSignal', execInSignal: 'lockPiece' }
    });
    const n2 = makeNode('n2', 'event', { x: 350, y: 180 }, { title: 'On Tick' });
    const n3 = makeNode('n3', 'action', { x: 350, y: 300 }, {
      inputs: [{ id: 'execIn', dataType: 'execution' }],
      data: { execInMode: 'onSceneStart' }
    });
    const nodeMap = new Map([[n1.id, n1], [n2.id, n2], [n3.id, n3]]);
    const group = createScriptGroup({ id: 'g1', title: 'Gravity', nodeIds: ['n1', 'n2', 'n3'] });

    const bounds = computeGroupBounds(group, nodeMap, { getNodeHeight: () => 80 });
    expect(bounds).toEqual({
      x: 100 - GROUP_PADDING_X,
      y: 100 - GROUP_PADDING_TOP - GROUP_HEADER_HEIGHT,
      w: (350 + GROUP_NODE_WIDTH - 100) + GROUP_PADDING_X * 2,
      h: (300 + 80 - 100) + GROUP_PADDING_TOP + GROUP_PADDING_BOTTOM + GROUP_HEADER_HEIGHT,
      headerHeight: GROUP_HEADER_HEIGHT,
      memberCount: 3
    });

    const dragged = computeGroupBounds(group, nodeMap, {
      getNodeHeight: () => 80,
      dragDelta: { x: 48, y: -24 },
      selectedNodeIdSet: new Set(['n1', 'n2', 'n3'])
    });
    expect(dragged.x).toBe(bounds.x + 48);
    expect(dragged.y).toBe(bounds.y - 24);

    expect(summarizeGroupTriggers(group, nodeMap)).toEqual([
      'onSignal: lockPiece',
      'On Tick',
      'onSceneStart'
    ]);

    const collapsed = computeCollapsedCardBounds(group, nodeMap);
    expect(collapsed.x).toBe(bounds.x);
    expect(collapsed.y).toBe(bounds.y);
    expect(collapsed.memberCount).toBe(3);
    expect(collapsed.triggers).toHaveLength(3);
  });

  it('supports undo/redo for group creation, update, node removal, and ungroup', () => {
    const store = useScriptStore();
    const history = useScriptHistory();
    store.setActiveScript(scriptSchema({
      id: 's1',
      scriptId: 'UndoTest',
      nodes: [
        makeNode('a', 'action', { x: 0, y: 0 }),
        makeNode('b', 'action', { x: 240, y: 0 }),
        makeNode('c', 'action', { x: 480, y: 0 })
      ],
      edges: []
    }));

    const g1 = store.createGroupInActive(['a', 'b'], 'Alpha');
    history.recordAddGroup(g1, []);

    const prevAffected = JSON.parse(JSON.stringify(store.activeScript.groups));
    const g2 = store.createGroupInActive(['b', 'c'], 'Beta');
    history.recordAddGroup(g2, prevAffected);
    expect(store.activeScript.groups.find(g => g.id === g1.id).nodeIds).toEqual(['a']);

    // Undo Beta restores b back into Alpha
    history.undo();
    expect(store.activeScript.groups.map(g => g.id)).toEqual([g1.id]);
    expect(store.activeScript.groups[0].nodeIds).toEqual(['a', 'b']);

    // Rename + collapse undo/redo
    store.updateGroupInActive(g1.id, { title: 'Renamed', collapsed: true });
    history.recordUpdateGroup(g1.id, { title: 'Alpha', collapsed: false }, { title: 'Renamed', collapsed: true });
    history.undo();
    expect(store.activeScript.groups[0]).toMatchObject({ title: 'Alpha', collapsed: false });
    history.redo();
    expect(store.activeScript.groups[0]).toMatchObject({ title: 'Renamed', collapsed: true });

    // Remove nodes restores group membership on undo
    const nodeA = store.activeScript.nodes.find(n => n.id === 'a');
    history.recordRemoveNodes([nodeA], []);
    store.removeNodeFromActive('a');
    expect(store.activeScript.groups[0].nodeIds).toEqual(['b']);
    history.undo();
    expect(store.activeScript.groups[0].nodeIds).toEqual(['a', 'b']);

    // Remove group (ungroup keep nodes) undo/redo
    const snap = JSON.parse(JSON.stringify(store.activeScript.groups[0]));
    store.deleteGroupInActive(g1.id);
    history.recordRemoveGroup(snap);
    expect(store.activeScript.groups).toHaveLength(0);
    history.undo();
    expect(store.activeScript.groups).toHaveLength(1);
    expect(store.activeScript.groups[0].id).toBe(g1.id);
  });

  it('reports non-fatal group issues in ScriptValidator', () => {
    const validReport = validateScriptGraph({
      id: 's1',
      nodes: [makeNode('a', 'action'), makeNode('b', 'action')],
      edges: [],
      groups: [createScriptGroup({ id: 'g1', title: 'Valid', nodeIds: ['a', 'b'] })]
    }, { checkOverlap: false });
    expect(validReport.errors).toHaveLength(0);
    expect(validReport.warnings.filter(i => i.code.startsWith('GROUP_'))).toHaveLength(0);

    const badReport = validateScriptGraph({
      id: 's2',
      nodes: [makeNode('a', 'action')],
      edges: [],
      groups: [
        createScriptGroup({ id: 'g_empty', title: 'Empty', nodeIds: [] }),
        createScriptGroup({ id: 'g_1', title: 'One', nodeIds: ['a', 'missing_node'] }),
        createScriptGroup({ id: 'g_2', title: 'Two', nodeIds: ['a'] })
      ]
    }, { checkOverlap: false });

    expect(badReport.valid).toBe(true);
    expect(badReport.infos.some(i => i.code === 'EMPTY_GROUP')).toBe(true);
    expect(badReport.warnings.some(i => i.code === 'GROUP_ORPHAN_NODE')).toBe(true);
    expect(badReport.warnings.some(i => i.code === 'GROUP_DUPLICATE_NODE')).toBe(true);
  });

  it('executes grouped scripts identically in ScriptRunner (onSignal, condition, cooldown)', () => {
    const listeners = new Map();
    const mockGame = {
      events: {
        on: (name, fn) => {
          if (!listeners.has(name)) listeners.set(name, []);
          listeners.get(name).push(fn);
        },
        off: (name, fn) => {
          if (!listeners.has(name)) return;
          listeners.set(name, listeners.get(name).filter(f => f !== fn));
        },
        once: () => {},
        emit: (name, payload) => {
          (listeners.get(name) || []).forEach(fn => fn(payload));
        }
      },
      variables: { hasGlobal: () => false, getGlobal: () => null },
      contextSystem: {
        createExecutionContext: (runner) => ({
          setLocal: (k, v) => runner.setLocalVariable(k, v),
          getLocal: (k) => runner.getLocalVariable(k)
        })
      }
    };

    const scriptData = {
      id: 's_run',
      localVariables: [{ id: 'v_hits', name: 'hits', defaultValue: 0 }],
      nodes: [
        makeNode('sig', 'action', { x: 0, y: 0 }, {
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [{ id: 'execOut', dataType: 'execution' }],
          data: { execInMode: 'onSignal', execInSignal: 'ping', code: 'outputs.execOut = true;' }
        }),
        makeNode('inc', 'action', { x: 240, y: 0 }, {
          inputs: [{ id: 'execIn', dataType: 'execution' }],
          outputs: [],
          data: { code: 'context.setLocal("hits", context.getLocal("hits") + 1);' }
        })
      ],
      edges: [
        {
          id: 'e_cd',
          source: 'sig',
          sourceHandle: 'execOut',
          target: 'inc',
          targetHandle: 'execIn',
          modifier: { type: 'cooldown', duration: 0.5 }
        }
      ],
      groups: [
        createScriptGroup({ id: 'g_ping', title: 'Ping Handler', nodeIds: ['sig', 'inc'], collapsed: true })
      ]
    };

    const runner = new ScriptRunner(mockGame, scriptData);
    runner.start();

    mockGame.events.emit('ping');
    mockGame.events.emit('ping'); // blocked by edge cooldown
    expect(runner.getLocalVariable('hits')).toBe(1);

    runner.update(0.6);
    mockGame.events.emit('ping');
    expect(runner.getLocalVariable('hits')).toBe(2);
  });
});
