import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

// 1. Mock useNodeBlueprint untuk mencegah Top-Level Circular Import Error pada useScriptStore
vi.mock('@nodes/nodes.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useNodeBlueprint: vi.fn(() => ({
      syncDynamicInputsAndCode: vi.fn()
    }))
  }
})

// 2. Mock composables UI / alert agar tidak berinteraksi dengan DOM
vi.mock('@composables/composables.js', () => ({
  usePopAlert: vi.fn(() => ({
    showPop: vi.fn()
  }))
}))

// Import modul setelah vi.mock terdaftar
import { useGraphEditor } from '@nodes/graph/composables/useGraphEditor.js' // Sesuaikan path jika berbeda
import { useScriptStore } from '@scripts/scripts.js'
import { useProjectStore } from '@projects/projects.js'
import { useScriptHistory } from '@historys/historys.js'
import { useVariableLogic } from '@nodes/nodes.js'
import { 
  setupMockOPFS, 
  createMockEmptyProject, 
  setupMockScriptEnvironment 
} from '@tests/tests.js'

describe('Graph Editor Integration', () => {
  let pinia
  let scriptStore
  let projectStore
  let mockStoreRef

  beforeEach(async () => {
    // Isolasi instance Pinia untuk setiap skenario tes
    pinia = createPinia()
    setActivePinia(pinia)

    // Setup in-memory mock OPFS & project environment
    mockStoreRef = setupMockOPFS()
    
    projectStore = useProjectStore()
    scriptStore = useScriptStore()

    const mockProject = await createMockEmptyProject({ projectName: 'Integration Test Project' })
    projectStore.project = mockProject
  })

  afterEach(() => {
    vi.restoreAllMocks()
    if (mockStoreRef?.store) {
      mockStoreRef.store.clear()
    }
  })

  describe('Node & Edge Management Integration', () => {
    it('deletes selected nodes and records the action into script history', async () => {
      // Arrange
      const nodeA = { id: 'node_a', position: { x: 100, y: 100 } }
      const nodeB = { id: 'node_b', position: { x: 300, y: 100 } }
      const edge = { id: 'e_1', source: 'node_a', target: 'node_b', sourceHandle: 'out_0', targetHandle: 'in_0' }

      await setupMockScriptEnvironment({
        scriptId: 'script_1',
        nodes: [nodeA, nodeB],
        edges: [edge]
      })

      const targetScript = scriptStore.getScriptById('script_1')
      scriptStore.setActiveScript(targetScript)

      const graphEditor = useGraphEditor()
      const history = useScriptHistory()

      scriptStore.setSelectedNodes(['node_a'])

      // Act
      graphEditor.deleteSelectedNodes()

      // Assert: Node A dan Edge terhubung terhapus dari state active script
      expect(scriptStore.activeScript.nodes.find(n => n.id === 'node_a')).toBeUndefined()
      expect(scriptStore.activeScript.edges.find(e => e.id === 'e_1')).toBeUndefined()
      expect(scriptStore.activeScript.nodes.length).toBe(1)
      expect(projectStore.syncStatus).toBe('dirty')

      // Undo penghapusan via History
      history.undo()

      // Assert: State dikembalikan
      expect(scriptStore.activeScript.nodes.find(n => n.id === 'node_a')).toBeDefined()
      expect(scriptStore.activeScript.edges.find(e => e.id === 'e_1')).toBeDefined()
    })

    it('creates a new connection edge between compatible ports on mouse release', async () => {
      // Arrange
      const nodeSource = {
        id: 'node_src',
        outputs: [{ id: 'out_val', dataType: 'number' }]
      }
      const nodeTarget = {
        id: 'node_tgt',
        inputs: [{ id: 'in_val', dataType: 'number' }]
      }

      await setupMockScriptEnvironment({
        scriptId: 'script_connect',
        nodes: [nodeSource, nodeTarget],
        edges: []
      })

      scriptStore.setActiveScript(scriptStore.getScriptById('script_connect'))
      const graphEditor = useGraphEditor()

      graphEditor.panelRef.value = {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 1000 })
      }

      // Act
      graphEditor.startConnect(
        { button: 0, preventDefault: vi.fn(), stopPropagation: vi.fn(), clientX: 10, clientY: 10 },
        'node_src',
        'out_val',
        'output'
      )

      graphEditor.interaction.candidate = {
        nodeId: 'node_tgt',
        portId: 'in_val',
        dataType: 'number'
      }

      graphEditor.handleGlobalMouseUp()

      // Assert: Edge berhasil dibuat
      expect(scriptStore.activeScript.edges.length).toBe(1)
      const addedEdge = scriptStore.activeScript.edges[0]
      expect(addedEdge.source).toBe('node_src')
      expect(addedEdge.target).toBe('node_tgt')
      expect(scriptStore.selectedEdgeId).toBe(addedEdge.id)
      expect(projectStore.syncStatus).toBe('dirty')
    })
  })

  describe('Variable Logic Integration with Canvas', () => {
    it('instantiates variable node onto graph canvas through drop payload', async () => {
      // Arrange
      await setupMockScriptEnvironment({ scriptId: 'script_vars', nodes: [] })
      scriptStore.setActiveScript(scriptStore.getScriptById('script_vars'))

      const variableLogic = useVariableLogic('Local')

      const createdVar = variableLogic.addVariable('String')
      const dropPos = { x: 96, y: 144 }

      // Act
      variableLogic.addNodeToCanvas(createdVar, dropPos, 'variable_get', false)

      // Assert
      const addedNode = scriptStore.activeScript.nodes.find(n => n.type === 'variable_get')
      expect(addedNode).toBeDefined()
      
      // Periksa label di level root / name / settings.headerTitle sesuai skema
      const nodeTitle = addedNode.label || addedNode.name || addedNode.settings?.headerTitle
      expect(nodeTitle).toBe(`Get ${createdVar.name}`)
      expect(addedNode.position).toEqual(dropPos)
      expect(addedNode.data.variableId).toBe(createdVar.id)
      expect(projectStore.syncStatus).toBe('dirty')
    })

    it('synchronizes all existing node attributes when a variable is updated', async () => {
      await setupMockScriptEnvironment({ scriptId: 'script_sync', nodes: [] })
      scriptStore.setActiveScript(scriptStore.getScriptById('script_sync'))

      const variableLogic = useVariableLogic('Local')
      const targetVar = variableLogic.addVariable('String')

      variableLogic.addNodeToCanvas(targetVar, { x: 0, y: 0 }, 'variable_get', false)
      variableLogic.addNodeToCanvas(targetVar, { x: 200, y: 0 }, 'variable_set', false)

      const varIndex = variableLogic.variables.value.findIndex(v => v.id === targetVar.id)
      variableLogic.updateVariable(varIndex, 'name', 'healthPoints')
      variableLogic.updateVariable(varIndex, 'type', 'Number')

      // Assert
      const updatedNodes = scriptStore.activeScript.nodes
      const getNode = updatedNodes.find(n => n.type === 'variable_get')
      const setNode = updatedNodes.find(n => n.type === 'variable_set')

      expect(getNode).toBeDefined()
      const getTitle = getNode.label || getNode.name || getNode.settings?.headerTitle
      expect(getTitle).toBe('Get healthPoints')
      expect(getNode.outputs[0].dataType).toBe('number')

      expect(setNode).toBeDefined()
      const setTitle = setNode.label || setNode.name || setNode.settings?.headerTitle
      expect(setTitle).toBe('Set healthPoints')
      expect(setNode.inputs.find(i => i.dataType !== 'execution').dataType).toBe('number')
      expect(setNode.data.code).toContain('healthPoints')
    })
  })

  describe('Canvas Navigation & Camera State', () => {
    it('updates camera zoom scale within limits during wheel event', () => {
      // Arrange
      scriptStore.setActiveScript({ id: 'script_cam', nodes: [], edges: [] })
      const graphEditor = useGraphEditor()

      graphEditor.panelRef.value = {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 })
      }

      // Act
      graphEditor.handleWheel({
        preventDefault: vi.fn(),
        clientX: 100,
        clientY: 100,
        deltaY: -100,
        ctrlKey: false,
        shiftKey: false,
        altKey: false
      })

      // Assert: local camera updates on wheel and commits to Pinia after commitCamera / idle delay
      graphEditor.commitCamera()
      expect(scriptStore.camera.scale).toBeGreaterThan(1.0)
    })
  })

  describe('Node Relationship & Selection Visibility (isRelated)', () => {
    it('returns true for all nodes when no node is selected, ignoring hover states', async () => {
      const nodeA = { id: 'node_1' }
      const nodeB = { id: 'node_2' }
      const nodeC = { id: 'node_3' }
      const edge = { id: 'e_1', source: 'node_1', target: 'node_2' }

      await setupMockScriptEnvironment({
        scriptId: 'script_related_test',
        nodes: [nodeA, nodeB, nodeC],
        edges: [edge]
      })
      scriptStore.setActiveScript(scriptStore.getScriptById('script_related_test'))
      scriptStore.setSelectedNodes([])

      const graphEditor = useGraphEditor()

      // Set hoveredId (e.g. from hovering an edge or previous hover)
      graphEditor.interaction.hoveredId = 'node_1'

      // All nodes and edges should remain related (not dimmed) when nothing is selected
      expect(graphEditor.isRelated('node_1')).toBe(true)
      expect(graphEditor.isRelated('node_2')).toBe(true)
      expect(graphEditor.isRelated('node_3')).toBe(true)
      expect(graphEditor.isRelated('e_1')).toBe(true)
    })

    it('highlights selected node and its connected nodes and edges while dimming unrelated ones', async () => {
      const nodeA = { id: 'node_a' }
      const nodeB = { id: 'node_b' }
      const nodeC = { id: 'node_c' }
      const edgeAB = { id: 'e_ab', source: 'node_a', target: 'node_b' }
      const edgeBC = { id: 'e_bc', source: 'node_b', target: 'node_c' }

      await setupMockScriptEnvironment({
        scriptId: 'script_related_single',
        nodes: [nodeA, nodeB, nodeC],
        edges: [edgeAB, edgeBC]
      })
      scriptStore.setActiveScript(scriptStore.getScriptById('script_related_single'))
      scriptStore.setSelectedNodes(['node_a'])

      const graphEditor = useGraphEditor()

      // Selected node and connected nodeB / edgeAB should be related
      expect(graphEditor.isRelated('node_a')).toBe(true)
      expect(graphEditor.isRelated('node_b')).toBe(true)
      expect(graphEditor.isRelated('e_ab')).toBe(true)

      // Unconnected nodeC and edgeBC should NOT be related (dimmed)
      expect(graphEditor.isRelated('node_c')).toBe(false)
      expect(graphEditor.isRelated('e_bc')).toBe(false)
    })

    it('filters strictly to selected nodes when multiple nodes are selected', async () => {
      const nodeA = { id: 'node_a' }
      const nodeB = { id: 'node_b' }
      const nodeC = { id: 'node_c' }

      await setupMockScriptEnvironment({
        scriptId: 'script_related_multi',
        nodes: [nodeA, nodeB, nodeC],
        edges: []
      })
      scriptStore.setActiveScript(scriptStore.getScriptById('script_related_multi'))
      scriptStore.setSelectedNodes(['node_a', 'node_b'])

      const graphEditor = useGraphEditor()

      expect(graphEditor.isRelated('node_a')).toBe(true)
      expect(graphEditor.isRelated('node_b')).toBe(true)
      expect(graphEditor.isRelated('node_c')).toBe(false)
    })
  })

  describe('Negative & Edge Cases', () => {
    it('[Bad Path] rejects connection between incompatible port data types and triggers pop alert', async () => {
      // Arrange
      const nodeA = {
        id: 'node_exec',
        outputs: [{ id: 'out_exec', dataType: 'execution' }]
      }
      const nodeB = {
        id: 'node_num',
        inputs: [{ id: 'in_num', dataType: 'number' }]
      }

      await setupMockScriptEnvironment({
        scriptId: 'script_bad_connect',
        nodes: [nodeA, nodeB],
        edges: []
      })

      scriptStore.setActiveScript(scriptStore.getScriptById('script_bad_connect'))
      const graphEditor = useGraphEditor()

      graphEditor.panelRef.value = {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 })
      }

      // Act
      graphEditor.startConnect(
        { button: 0, preventDefault: vi.fn(), stopPropagation: vi.fn(), clientX: 0, clientY: 0 },
        'node_exec',
        'out_exec',
        'output'
      )

      graphEditor.interaction.activeDataType = 'execution'
      graphEditor.interaction.candidate = {
        nodeId: 'node_num',
        portId: 'in_num',
        dataType: 'number'
      }

      graphEditor.handleGlobalMouseUp()

      // Assert: Koneksi ditolak karena tipe tidak kompatibel
      expect(scriptStore.activeScript.edges.length).toBe(0)
    })

    it('[Bad Path] ignores keydown delete action when user is focused on text input element', async () => {
      // Arrange
      await setupMockScriptEnvironment({
        scriptId: 'script_input_focus',
        nodes: [{ id: 'node_protected' }],
        edges: []
      })

      scriptStore.setActiveScript(scriptStore.getScriptById('script_input_focus'))
      scriptStore.setSelectedNodes(['node_protected'])

      const graphEditor = useGraphEditor()
      const mockEvent = {
        target: { tagName: 'INPUT' },
        key: 'Delete',
        preventDefault: vi.fn()
      }

      // Act
      graphEditor.handleKeyDown(mockEvent)

      // Assert: Node tidak terhapus saat input teks sedang aktif
      expect(scriptStore.activeScript.nodes.length).toBe(1)
      expect(mockEvent.preventDefault).not.toHaveBeenCalled()
    })

    it('copies and pastes selected nodes via Ctrl+C and Ctrl+V with 24px step offsets', async () => {
      const nodeA = { id: 'node_a', position: { x: 96, y: 144 }, name: 'Node A' }
      const nodeB = { id: 'node_b', position: { x: 240, y: 144 }, name: 'Node B' }

      await setupMockScriptEnvironment({
        scriptId: 'script_copypaste',
        nodes: [nodeA, nodeB],
        edges: []
      })

      scriptStore.setActiveScript(scriptStore.getScriptById('script_copypaste'))
      scriptStore.setSelectedNodes(['node_a', 'node_b'])

      const graphEditor = useGraphEditor()
      const history = useScriptHistory()

      const copyEvent = { target: { tagName: 'DIV' }, key: 'c', ctrlKey: true, metaKey: false, preventDefault: vi.fn() }
      graphEditor.handleKeyDown(copyEvent)
      expect(copyEvent.preventDefault).toHaveBeenCalled()

      const pasteEvent1 = { target: { tagName: 'DIV' }, key: 'v', ctrlKey: true, metaKey: false, preventDefault: vi.fn() }
      graphEditor.handleKeyDown(pasteEvent1)
      expect(pasteEvent1.preventDefault).toHaveBeenCalled()
      expect(scriptStore.activeScript.nodes.length).toBe(4)
      expect(scriptStore.selectedNodeIds.length).toBe(2)

      const pasted1A = scriptStore.activeScript.nodes[2]
      const pasted1B = scriptStore.activeScript.nodes[3]
      expect(pasted1A.id).not.toBe('node_a')
      expect(pasted1A.position).toEqual({ x: 120, y: 168 })
      expect(pasted1B.position).toEqual({ x: 264, y: 168 })

      const pasteEvent2 = { target: { tagName: 'DIV' }, key: 'v', ctrlKey: true, metaKey: false, preventDefault: vi.fn() }
      graphEditor.handleKeyDown(pasteEvent2)
      expect(scriptStore.activeScript.nodes.length).toBe(6)
      expect(scriptStore.activeScript.nodes[4].position).toEqual({ x: 144, y: 192 })
      expect(scriptStore.activeScript.nodes[5].position).toEqual({ x: 288, y: 192 })

      history.undo()
      expect(scriptStore.activeScript.nodes.length).toBe(4)
    })

    it('copies a group with internal edges to another script preserving coordinates on first paste', async () => {
      const nodeA = { id: 'ga', position: { x: 96, y: 144 }, name: 'A' }
      const nodeB = { id: 'gb', position: { x: 336, y: 144 }, name: 'B' }
      const nodeExt = { id: 'ext', position: { x: 576, y: 144 }, name: 'Ext' }
      const edgeInternal = { id: 'e_int', source: 'ga', sourceHandle: 'execOut', target: 'gb', targetHandle: 'execIn' }
      const edgeExternal = { id: 'e_ext', source: 'gb', sourceHandle: 'execOut', target: 'ext', targetHandle: 'execIn' }

      await setupMockScriptEnvironment({
        scriptId: 'script_src_group',
        nodes: [nodeA, nodeB, nodeExt],
        edges: [edgeInternal, edgeExternal]
      })

      const src = scriptStore.getScriptById('script_src_group')
      const dst = { id: 'script_dst_group', scriptId: 'script_dst_group', type: 'component', localVariables: [], nodes: [], edges: [], groups: [] }
      scriptStore.scripts.push(dst)
      src.groups = [{ id: 'g1', title: 'Movement', color: '#52525b', nodeIds: ['ga', 'gb'], collapsed: true }]
      scriptStore.setActiveScript(src)
      scriptStore.setSelectedNodes(['ga', 'gb'])
      scriptStore.setSelectedGroupIds(['g1'])

      const editor = useGraphEditor()
      const history = useScriptHistory()

      editor.handleKeyDown({ target: { tagName: 'DIV' }, key: 'c', ctrlKey: true, preventDefault: vi.fn() })

      scriptStore.setActiveScript(scriptStore.getScriptById('script_dst_group'))
      editor.handleKeyDown({ target: { tagName: 'DIV' }, key: 'v', ctrlKey: true, preventDefault: vi.fn() })

      expect(scriptStore.activeScript.nodes.length).toBe(2)
      expect(scriptStore.activeScript.edges.length).toBe(1)
      expect(scriptStore.activeScript.groups.length).toBe(1)

      const [pA, pB] = scriptStore.activeScript.nodes
      expect(pA.id).not.toBe('ga')
      expect(pB.id).not.toBe('gb')
      expect(pA.position).toEqual({ x: 96, y: 144 })
      expect(pB.position).toEqual({ x: 336, y: 144 })

      const pEdge = scriptStore.activeScript.edges[0]
      expect(pEdge.source).toBe(pA.id)
      expect(pEdge.target).toBe(pB.id)

      const pGroup = scriptStore.activeScript.groups[0]
      expect(pGroup.id).not.toBe('g1')
      expect(pGroup.title).toBe('Movement')
      expect(pGroup.collapsed).toBe(true)
      expect(pGroup.nodeIds).toEqual([pA.id, pB.id])
      expect(scriptStore.selectedGroupIds).toEqual([pGroup.id])

      // Second paste in target script steps by +24px
      editor.handleKeyDown({ target: { tagName: 'DIV' }, key: 'v', ctrlKey: true, preventDefault: vi.fn() })
      expect(scriptStore.activeScript.nodes.length).toBe(4)
      expect(scriptStore.activeScript.nodes[2].position).toEqual({ x: 120, y: 168 })

      // Undo removes entire second paste atomically
      history.undo()
      expect(scriptStore.activeScript.nodes.length).toBe(2)
      expect(scriptStore.activeScript.edges.length).toBe(1)
      expect(scriptStore.activeScript.groups.length).toBe(1)
    })

    it('cuts a group via Ctrl+X, pastes into another script once, and clears clipboard', async () => {
      const nodeA = { id: 'ca', position: { x: 48, y: 48 } }
      const nodeB = { id: 'cb', position: { x: 240, y: 48 } }
      const edgeInternal = { id: 'e_cut', source: 'ca', sourceHandle: 'out', target: 'cb', targetHandle: 'in' }

      await setupMockScriptEnvironment({
        scriptId: 'script_cut_src',
        nodes: [nodeA, nodeB],
        edges: [edgeInternal]
      })

      const src = scriptStore.getScriptById('script_cut_src')
      const dst = { id: 'script_cut_dst', scriptId: 'script_cut_dst', type: 'component', localVariables: [], nodes: [], edges: [], groups: [] }
      scriptStore.scripts.push(dst)
      src.groups = [{ id: 'gcut', title: 'CutGroup', color: '#52525b', nodeIds: ['ca', 'cb'], collapsed: false }]
      scriptStore.setActiveScript(src)
      scriptStore.setSelectedNodes(['ca', 'cb'])

      const editor = useGraphEditor()

      editor.handleKeyDown({ target: { tagName: 'DIV' }, key: 'x', ctrlKey: true, preventDefault: vi.fn() })
      expect(scriptStore.activeScript.nodes.length).toBe(0)
      expect(scriptStore.activeScript.edges.length).toBe(0)
      expect(scriptStore.activeScript.groups.length).toBe(0)

      scriptStore.setActiveScript(scriptStore.getScriptById('script_cut_dst'))
      editor.handleKeyDown({ target: { tagName: 'DIV' }, key: 'v', ctrlKey: true, preventDefault: vi.fn() })

      expect(scriptStore.activeScript.nodes.length).toBe(2)
      expect(scriptStore.activeScript.edges.length).toBe(1)
      expect(scriptStore.activeScript.groups.length).toBe(1)
      expect(scriptStore.activeScript.nodes[0].position).toEqual({ x: 48, y: 48 })

      // Second paste does nothing because cut cleared the clipboard
      const pasteAgain = { target: { tagName: 'DIV' }, key: 'v', ctrlKey: true, preventDefault: vi.fn() }
      editor.handleKeyDown(pasteAgain)
      expect(pasteAgain.preventDefault).not.toHaveBeenCalled()
      expect(scriptStore.activeScript.nodes.length).toBe(2)
    })

    it('centers pasted nodes in the viewport frame when copied nodes are outside the current view', async () => {
      const nodeA = { id: 'far_a', position: { x: 2000, y: 2000 } }
      const nodeB = { id: 'far_b', position: { x: 2240, y: 2000 } }

      await setupMockScriptEnvironment({
        scriptId: 'script_far_copy',
        nodes: [nodeA, nodeB],
        edges: []
      })
      scriptStore.setActiveScript(scriptStore.getScriptById('script_far_copy'))
      scriptStore.setSelectedNodes(['far_a', 'far_b'])

      const editor = useGraphEditor()
      editor.updateCachedRect({ left: 0, top: 0, width: 800, height: 600 })

      editor.handleKeyDown({ target: { tagName: 'DIV' }, key: 'c', ctrlKey: true, preventDefault: vi.fn() })
      editor.handleKeyDown({ target: { tagName: 'DIV' }, key: 'v', ctrlKey: true, preventDefault: vi.fn() })

      expect(scriptStore.activeScript.nodes.length).toBe(4)
      const p1A = scriptStore.activeScript.nodes[2]
      const p1B = scriptStore.activeScript.nodes[3]
      // Relative distance between A and B stays 240px and both sit inside 0..800 x 0..600
      expect(p1B.position.x - p1A.position.x).toBe(240)
      expect(p1B.position.y - p1A.position.y).toBe(0)
      expect(p1A.position.x).toBeGreaterThanOrEqual(0)
      expect(p1B.position.x + 200).toBeLessThanOrEqual(800)
      expect(p1A.position.y).toBeGreaterThanOrEqual(0)
      expect(p1A.position.y).toBeLessThanOrEqual(600)
      expect(p1A.position.x % 24).toBe(0)
      expect(p1A.position.y % 24).toBe(0)

      // Second paste in the same viewport steps by +24px
      editor.handleKeyDown({ target: { tagName: 'DIV' }, key: 'v', ctrlKey: true, preventDefault: vi.fn() })
      expect(scriptStore.activeScript.nodes.length).toBe(6)
      expect(scriptStore.activeScript.nodes[4].position).toEqual({
        x: p1A.position.x + 24,
        y: p1A.position.y + 24
      })
    })

    it('[Bad Path] ignores Ctrl+C, Ctrl+X and Ctrl+V when focused on text input element', async () => {
      await setupMockScriptEnvironment({
        scriptId: 'script_copypaste_input',
        nodes: [{ id: 'node_orig', position: { x: 96, y: 96 } }],
        edges: []
      })

      scriptStore.setActiveScript(scriptStore.getScriptById('script_copypaste_input'))
      scriptStore.setSelectedNodes(['node_orig'])

      const graphEditor = useGraphEditor()
      const copyEvent = { target: { tagName: 'INPUT' }, key: 'c', ctrlKey: true, preventDefault: vi.fn() }
      const cutEvent = { target: { tagName: 'INPUT' }, key: 'x', ctrlKey: true, preventDefault: vi.fn() }
      const pasteEvent = { target: { tagName: 'TEXTAREA' }, key: 'v', ctrlKey: true, preventDefault: vi.fn() }

      graphEditor.handleKeyDown(copyEvent)
      graphEditor.handleKeyDown(cutEvent)
      graphEditor.handleKeyDown(pasteEvent)

      expect(copyEvent.preventDefault).not.toHaveBeenCalled()
      expect(cutEvent.preventDefault).not.toHaveBeenCalled()
      expect(pasteEvent.preventDefault).not.toHaveBeenCalled()
      expect(scriptStore.activeScript.nodes.length).toBe(1)
    })

    it('marquee selects collapsed group cards and expanded group headers, and preserves multi-selection when dragging a group header', async () => {
      await setupMockScriptEnvironment({
        scriptId: 'script_group_marquee',
        nodes: [
          { id: 'c1', position: { x: 100, y: 100 } },
          { id: 'c2', position: { x: 600, y: 600 } },
          { id: 'e1', position: { x: 100, y: 300 } },
          { id: 'e2', position: { x: 420, y: 300 } },
          { id: 'solo', position: { x: 100, y: 500 } }
        ],
        edges: []
      })

      const active = scriptStore.getScriptById('script_group_marquee')
      active.groups = [
        { id: 'g_col', title: 'Collapsed', color: '#52525b', nodeIds: ['c1', 'c2'], collapsed: true },
        { id: 'g_exp', title: 'Expanded', color: '#52525b', nodeIds: ['e1', 'e2'], collapsed: false }
      ]
      scriptStore.setActiveScript(active)

      const editor = useGraphEditor()
      editor.updateCachedRect({ left: 0, top: 0, width: 1000, height: 1000 })

      // 1. Marquee over hidden node c2 only (outside collapsed card) selects nothing
      editor.onCanvasMouseDown({ button: 0, ctrlKey: true, shiftKey: false, clientX: 590, clientY: 590 })
      editor.handleGlobalMouseMove({ clientX: 820, clientY: 750, shiftKey: false })
      expect(scriptStore.selectedNodeIds).toEqual([])
      editor.handleGlobalMouseUp()

      // 2. Marquee over collapsed card selects both c1 and c2
      editor.onCanvasMouseDown({ button: 0, ctrlKey: true, shiftKey: false, clientX: 85, clientY: 60 })
      editor.handleGlobalMouseMove({ clientX: 160, clientY: 110, shiftKey: false })
      expect(new Set(scriptStore.selectedNodeIds)).toEqual(new Set(['c1', 'c2']))
      expect(scriptStore.selectedGroupIds).toEqual(['g_col'])
      editor.handleGlobalMouseUp()

      // 3. Marquee touching expanded group header selects both e1 and e2
      editor.onCanvasMouseDown({ button: 0, ctrlKey: true, shiftKey: false, clientX: 90, clientY: 260 })
      editor.handleGlobalMouseMove({ clientX: 150, clientY: 280, shiftKey: false })
      expect(new Set(scriptStore.selectedNodeIds)).toEqual(new Set(['e1', 'e2']))
      expect(scriptStore.selectedGroupIds).toEqual(['g_exp'])
      editor.handleGlobalMouseUp()

      // 3b. Selecting an individual node inside a currently selected group switches to node selection
      editor.startDragGroupHeader(
        { button: 0, clientX: 120, clientY: 270, preventDefault: vi.fn(), stopPropagation: vi.fn() },
        scriptStore.activeScript.groups[1]
      )
      editor.handleGlobalMouseUp()
      expect(scriptStore.selectedGroupIds).toEqual(['g_exp'])
      expect(new Set(scriptStore.selectedNodeIds)).toEqual(new Set(['e1', 'e2']))

      editor.startDragNode(
        { button: 0, clientX: 120, clientY: 320, preventDefault: vi.fn(), stopPropagation: vi.fn() },
        scriptStore.activeScript.nodes.find(n => n.id === 'e1')
      )
      expect(scriptStore.selectedGroupIds).toEqual([])
      expect(scriptStore.selectedNodeIds).toEqual(['e1'])
      editor.handleGlobalMouseUp()

      // 4. Dragging a selected group header preserves full multi-selection (including solo & collapsed group)
      scriptStore.setSelectedNodes(['c1', 'c2', 'e1', 'e2', 'solo'])
      scriptStore.setSelectedGroupIds(['g_col', 'g_exp'])
      editor.startDragGroupHeader(
        { button: 0, clientX: 120, clientY: 270, preventDefault: vi.fn(), stopPropagation: vi.fn() },
        scriptStore.activeScript.groups[1]
      )
      expect(new Set(scriptStore.selectedNodeIds)).toEqual(new Set(['c1', 'c2', 'e1', 'e2', 'solo']))
      expect(new Set(scriptStore.selectedGroupIds)).toEqual(new Set(['g_col', 'g_exp']))
      expect(Object.keys(editor.interaction.initialNodePositions).sort()).toEqual(['c1', 'c2', 'e1', 'e2', 'solo'])
      editor.handleGlobalMouseUp()
    })
  })
})