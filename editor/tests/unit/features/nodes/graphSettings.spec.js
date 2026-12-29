import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { validateScriptGraph } from '@core/Script/ScriptValidator.js';
import { scriptSchema, createScriptNode, createScriptGroup } from '@scripts/scriptSchema.js';
import { useScriptStore } from '@scripts/useScriptStore.js';
import { useScriptHistory } from '@historys/composables/useScriptHistory.js';
import { useHistory } from '@historys/composables/useHistory.js';
import {
  useGraphPreferences,
  resetGraphPrefs,
  DEFAULT_GRAPH_PREFS,
  GRAPH_PREFS_STORAGE_KEY
} from '@nodes/graph/composables/useGraphPreferences.js';
import {
  resolveNodeOverlap,
  computeSnapAllMoves,
  getOrphanNodeIds
} from '@nodes/graph/composables/useGraphEditor.js';

function makeNode(id, position = { x: 0, y: 0 }, extra = {}) {
  return createScriptNode({
    id,
    type: extra.type || 'customScript',
    role: extra.role || 'action',
    position,
    settings: { headerTitle: id },
    inputs: extra.inputs || [],
    outputs: extra.outputs || [],
    data: { code: extra.code || 'return;', values: {}, ...(extra.data || {}) }
  });
}

describe('Graph QoL Settings', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const history = useHistory();
    if (typeof history.clearHistory === 'function') {
      history.clearHistory();
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
    resetGraphPrefs();
  });

  it('persists preferences to localStorage and falls back safely without window', async () => {
    const { graphPrefs } = useGraphPreferences();
    expect({ ...graphPrefs }).toEqual(DEFAULT_GRAPH_PREFS);

    graphPrefs.hideWires = true;
    graphPrefs.snapToGrid = false;
    graphPrefs.preventOverlap = true;

    const saved = JSON.parse(window.localStorage.getItem(GRAPH_PREFS_STORAGE_KEY));
    expect(saved.hideWires).toBe(true);
    expect(saved.snapToGrid).toBe(false);
    expect(saved.preventOverlap).toBe(true);

    vi.resetModules();
    const reloaded = await import('@nodes/graph/composables/useGraphPreferences.js');
    expect(reloaded.graphPrefs ? reloaded.graphPrefs.hideWires : reloaded.useGraphPreferences().graphPrefs.hideWires).toBe(true);
    expect(reloaded.useGraphPreferences().graphPrefs.snapToGrid).toBe(false);

    vi.stubGlobal('window', undefined);
    vi.resetModules();
    const ssrMod = await import('@nodes/graph/composables/useGraphPreferences.js');
    expect({ ...ssrMod.useGraphPreferences().graphPrefs }).toEqual(DEFAULT_GRAPH_PREFS);
    vi.unstubAllGlobals();
  });

  it('resolves single-node overlap with margin and grid snapping', () => {
    const n1 = makeNode('n1', { x: 0, y: 0 });
    const n2 = makeNode('n2', { x: 240, y: 0 });
    const allNodes = [n1, n2];

    const resolved = resolveNodeOverlap(
      ['n1'],
      new Map([['n1', { x: 240, y: 0 }]]),
      allNodes,
      { nodeWidth: 200, getNodeHeight: () => 120, margin: 24, snapToGrid: true, gridSize: 24 }
    );

    const p1 = resolved.get('n1');
    const overlaps =
      p1.x + 200 + 24 > n2.position.x &&
      n2.position.x + 200 + 24 > p1.x &&
      p1.y + 120 + 24 > n2.position.y &&
      n2.position.y + 120 + 24 > p1.y;
    expect(overlaps).toBe(false);
    expect(p1.x % 24).toBe(0);
    expect(p1.y % 24).toBe(0);
  });

  it('keeps multi-select relative positions rigid when resolving overlap', () => {
    const n1 = makeNode('n1', { x: 0, y: 0 });
    const n2 = makeNode('n2', { x: 240, y: 0 });
    const blocker = makeNode('b', { x: 480, y: 0 });
    const target = new Map([
      ['n1', { x: 480, y: 0 }],
      ['n2', { x: 720, y: 0 }]
    ]);

    const resolved = resolveNodeOverlap(['n1', 'n2'], target, [n1, n2, blocker], {
      nodeWidth: 200,
      getNodeHeight: () => 120,
      margin: 24,
      snapToGrid: false
    });

    const p1 = resolved.get('n1');
    const p2 = resolved.get('n2');
    expect(p2.x - p1.x).toBe(240);
    expect(p2.y - p1.y).toBe(0);
  });

  it('resolves overlap cleanly without oscillation when overlapping multiple nodes', () => {
    const hasAnyOverlap = (pos, stationary, w = 200, h = 120, margin = 24) =>
      stationary.some(s =>
        pos.x + w + margin > s.position.x &&
        s.position.x + w + margin > pos.x &&
        pos.y + h + margin > s.position.y &&
        s.position.y + h + margin > pos.y
      );

    // Side-by-side gap (previously ping-ponged between left and right)
    const left = makeNode('left', { x: 0, y: 0 });
    const right = makeNode('right', { x: 240, y: 0 });
    const moving = makeNode('moving', { x: 0, y: 300 });
    const rGap = resolveNodeOverlap(
      ['moving'],
      new Map([['moving', { x: 120, y: 0 }]]),
      [left, right, moving],
      { nodeWidth: 200, getNodeHeight: () => 120, margin: 24, snapToGrid: true, gridSize: 24 }
    ).get('moving');
    expect(hasAnyOverlap(rGap, [left, right])).toBe(false);
    expect(Math.abs(rGap.x % 24)).toBe(0);
    expect(Math.abs(rGap.y % 24)).toBe(0);

    // 2x2 cluster drop right in the center overlapping all 4 nodes
    const cluster = [
      makeNode('c1', { x: 0, y: 0 }),
      makeNode('c2', { x: 240, y: 0 }),
      makeNode('c3', { x: 0, y: 168 }),
      makeNode('c4', { x: 240, y: 168 })
    ];
    const center = makeNode('center', { x: 600, y: 0 });
    const rCluster = resolveNodeOverlap(
      ['center'],
      new Map([['center', { x: 120, y: 72 }]]),
      [...cluster, center],
      { nodeWidth: 200, getNodeHeight: () => 120, margin: 24, snapToGrid: true, gridSize: 24 }
    ).get('center');
    expect(hasAnyOverlap(rCluster, cluster)).toBe(false);
    expect(Math.abs(rCluster.x % 24)).toBe(0);
    expect(Math.abs(rCluster.y % 24)).toBe(0);

    // Vertical stack gap
    const top = makeNode('top', { x: 0, y: 0 });
    const bottom = makeNode('bottom', { x: 0, y: 168 });
    const vMoving = makeNode('vMoving', { x: 400, y: 0 });
    const rVert = resolveNodeOverlap(
      ['vMoving'],
      new Map([['vMoving', { x: 0, y: 84 }]]),
      [top, bottom, vMoving],
      { nodeWidth: 200, getNodeHeight: () => 120, margin: 24, snapToGrid: false }
    ).get('vMoving');
    expect(hasAnyOverlap(rVert, [top, bottom])).toBe(false);
  });

  it('ignores overlap between nodes in the same collapsed group', () => {
    const n1 = makeNode('n1', { x: 0, y: 0 });
    const n2 = makeNode('n2', { x: 10, y: 10 });
    const groups = [createScriptGroup({ id: 'g1', title: 'G', nodeIds: ['n1', 'n2'], collapsed: true })];

    const resolved = resolveNodeOverlap(['n1'], new Map([['n1', { x: 10, y: 10 }]]), [n1, n2], {
      nodeWidth: 200,
      getNodeHeight: () => 120,
      margin: 24,
      groups
    });

    expect(resolved.get('n1')).toEqual({ x: 10, y: 10 });
  });

  it('collapses, expands, and clears all groups with single-step undo/redo', () => {
    const store = useScriptStore();
    const history = useScriptHistory();
    store.setActiveScript(scriptSchema({
      id: 's1',
      scriptId: 'BulkGroups',
      nodes: [
        makeNode('a', { x: 0, y: 0 }),
        makeNode('b', { x: 240, y: 0 }),
        makeNode('c', { x: 0, y: 240 }),
        makeNode('d', { x: 240, y: 240 })
      ],
      edges: [],
      groups: [
        createScriptGroup({ id: 'g1', title: 'One', nodeIds: ['a', 'b'], collapsed: false }),
        createScriptGroup({ id: 'g2', title: 'Two', nodeIds: ['c', 'd'], collapsed: false })
      ]
    }));

    const collapseRes = store.setAllGroupsCollapsedInActive(true);
    expect(collapseRes).not.toBeNull();
    history.recordBulkUpdateGroups(collapseRes.previousGroups, collapseRes.nextGroups, 'Collapse all groups');
    expect(store.activeScript.groups.every(g => g.collapsed)).toBe(true);

    // Repeating collapse returns null (no change)
    expect(store.setAllGroupsCollapsedInActive(true)).toBeNull();

    history.undo();
    expect(store.activeScript.groups.every(g => !g.collapsed)).toBe(true);
    history.redo();
    expect(store.activeScript.groups.every(g => g.collapsed)).toBe(true);

    const clearRes = store.clearAllGroupsInActive();
    expect(clearRes).not.toBeNull();
    history.recordBulkUpdateGroups(clearRes.previousGroups, clearRes.nextGroups, 'Ungroup all');
    expect(store.activeScript.groups).toEqual([]);

    history.undo();
    expect(store.activeScript.groups).toHaveLength(2);
    expect(store.activeScript.nodes).toHaveLength(4);
    history.redo();
    expect(store.activeScript.groups).toEqual([]);
  });

  it('computes snap-all moves only for off-grid nodes and supports undo', () => {
    const store = useScriptStore();
    const history = useScriptHistory();
    store.setActiveScript(scriptSchema({
      id: 's_snap',
      scriptId: 'SnapTest',
      nodes: [
        makeNode('aligned', { x: 48, y: 96 }),
        makeNode('off', { x: 13, y: 50 })
      ],
      edges: []
    }));

    const moves = computeSnapAllMoves(store.activeScript.nodes, 24);
    expect(moves).toEqual([
      { id: 'off', oldPos: { x: 13, y: 50 }, newPos: { x: 24, y: 48 } }
    ]);

    moves.forEach(m => store.updateNodeInActive(m.id, { position: { ...m.newPos } }));
    history.recordMoveNodes(moves);
    expect(store.activeScript.nodes.find(n => n.id === 'off').position).toEqual({ x: 24, y: 48 });

    history.undo();
    expect(store.activeScript.nodes.find(n => n.id === 'off').position).toEqual({ x: 13, y: 50 });
  });

  it('identifies orphan nodes and invalid nodes accurately', () => {
    const n1 = makeNode('n1', { x: 0, y: 0 }, {
      inputs: [{ id: 'execIn', dataType: 'execution' }],
      outputs: [{ id: 'execOut', dataType: 'execution' }]
    });
    const n2 = makeNode('n2', { x: 240, y: 0 }, {
      inputs: [{ id: 'execIn', dataType: 'execution' }]
    });
    const orphan = makeNode('orphan', { x: 480, y: 0 }, {
      inputs: [{ id: 'execIn', dataType: 'execution' }],
      data: { code: 'return (;' }
    });
    const edges = [{ id: 'e1', source: 'n1', sourceHandle: 'execOut', target: 'n2', targetHandle: 'execIn' }];

    expect(getOrphanNodeIds([n1, n2, orphan], edges)).toEqual(['orphan']);

    const report = validateScriptGraph({ id: 's_val', nodes: [n1, n2, orphan], edges }, { checkOverlap: false });
    expect(report.byNodeId.has('orphan')).toBe(true);
  });
});
