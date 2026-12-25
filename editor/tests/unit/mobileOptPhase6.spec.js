import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@nodes/nodes.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useNodeBlueprint: vi.fn(() => ({
      syncDynamicInputsAndCode: vi.fn(),
      nodeGroups: []
    }))
  }
})

vi.mock('@composables/composables.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    usePopAlert: vi.fn(() => ({ showPop: vi.fn() })),
    usePrompt: vi.fn(() => ({ prompt: vi.fn() }))
  }
})

import { useGraphEditor } from '@nodes/graph/composables/useGraphEditor.js'
import { useNodeInspector } from '@nodes/inspector/composables/useNodeInspector.js'
import { useScriptStore } from '@scripts/scripts.js'
import { useProjectStore } from '@projects/projects.js'
import { useScriptHistory } from '@historys/historys.js'
import { useMobileEditor } from '@/composables/useMobileEditor.js'
import {
  setupMockOPFS,
  createMockEmptyProject,
  setupMockScriptEnvironment
} from '@tests/tests.js'

describe('Fase 6 — Node Script Editor Optimizations', () => {
  let scriptStore
  let projectStore
  let mockStoreRef

  beforeEach(async () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    mockStoreRef = setupMockOPFS()
    projectStore = useProjectStore()
    scriptStore = useScriptStore()
    const mockProject = await createMockEmptyProject({ projectName: 'Fase 6 Test' })
    projectStore.project = mockProject
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    if (mockStoreRef?.store) mockStoreRef.store.clear()
  })

  it('provides O(1) connectedInputPortSet and indexed node/edge getters on useScriptStore', async () => {
    await setupMockScriptEnvironment({
      scriptId: 'script_idx',
      nodes: [
        { id: 'n1', position: { x: 0, y: 0 }, inputs: [], outputs: [{ id: 'execOut' }] },
        { id: 'n2', position: { x: 300, y: 0 }, inputs: [{ id: 'execIn' }], outputs: [] }
      ],
      edges: [
        { id: 'e1', source: 'n1', sourceHandle: 'execOut', target: 'n2', targetHandle: 'execIn' }
      ]
    })
    scriptStore.setActiveScript(scriptStore.getScriptById('script_idx'))
    scriptStore.setSelectedNodes(['n1'])

    expect(scriptStore.connectedInputPortSet.has('n2:execIn')).toBe(true)
    expect(scriptStore.isInputConnected('n2', 'execIn')).toBe(true)
    expect(scriptStore.isInputConnected('n1', 'execIn')).toBe(false)
    expect(scriptStore.selectedNode?.id).toBe('n1')
    expect(scriptStore.selectedNodes).toHaveLength(1)

    scriptStore.setSelectedEdge('e1')
    expect(scriptStore.selectedEdge?.id).toBe('e1')
  })

  it('batches local camera updates during pan and commits to Pinia on pointerup', async () => {
    await setupMockScriptEnvironment({
      scriptId: 'script_cam',
      nodes: [{ id: 'n1', position: { x: 0, y: 0 }, inputs: [], outputs: [] }],
      edges: []
    })
    scriptStore.setActiveScript(scriptStore.getScriptById('script_cam'))
    const updateCamSpy = vi.spyOn(scriptStore, 'updateCamera')
    const graph = useGraphEditor()
    graph.updateCachedRect({ left: 0, top: 0, width: 800, height: 600 })

    graph.onCanvasMouseDown({ button: 0, clientX: 100, clientY: 100, ctrlKey: false, metaKey: false })
    graph.handleGlobalMouseMove({ clientX: 160, clientY: 140 })
    graph.handleGlobalMouseMove({ clientX: 200, clientY: 180 })

    // Pinia store camera should not be spammed during active pan
    expect(updateCamSpy).not.toHaveBeenCalled()

    graph.handleGlobalMouseUp()
    expect(updateCamSpy).toHaveBeenCalledTimes(1)
    expect(scriptStore.camera).toEqual({ x: 100, y: 80, scale: 1 })
  })

  it('drives direct visual transform listener without triggering reactive camera updates on small pan deltas', async () => {
    await setupMockScriptEnvironment({
      scriptId: 'script_gpu_pan',
      nodes: [{ id: 'n1', position: { x: 0, y: 0 }, inputs: [], outputs: [] }],
      edges: []
    })
    scriptStore.setActiveScript(scriptStore.getScriptById('script_gpu_pan'))
    const graph = useGraphEditor()
    const visualSpy = vi.fn()
    graph.setCameraVisualListener(visualSpy)
    const initialCamRef = graph.camera.value

    graph.setLocalCamera({ x: 60, y: 40 })
    // Force rAF callback if scheduled
    vi.runAllTimers()
    expect(visualSpy).toHaveBeenCalled()
    expect(graph.camera.value).toBe(initialCamRef)

    graph.setLocalCamera({ x: 260, y: 40 })
    vi.runAllTimers()
    expect(graph.camera.value).toEqual({ x: 260, y: 40, scale: 1 })
  })

  it('computes relatedIdSet and variableNameMap for O(1) dimming and label resolution', async () => {
    projectStore.project.globalVariables = [{ id: 'gv1', name: 'Score' }]
    await setupMockScriptEnvironment({
      scriptId: 'script_rel',
      nodes: [
        { id: 'n1', position: { x: 0, y: 0 }, inputs: [], outputs: [{ id: 'out' }] },
        { id: 'n2', position: { x: 250, y: 0 }, inputs: [{ id: 'in' }], outputs: [] },
        { id: 'n3', position: { x: 500, y: 0 }, inputs: [], outputs: [] }
      ],
      edges: [
        { id: 'e12', source: 'n1', sourceHandle: 'out', target: 'n2', targetHandle: 'in' }
      ],
      localVariables: [{ id: 'lv1', name: 'HP' }]
    })
    scriptStore.setActiveScript(scriptStore.getScriptById('script_rel'))
    const graph = useGraphEditor()

    expect(graph.variableNameMap.value.get('lv1')).toBe('HP')
    expect(graph.variableNameMap.value.get('gv1')).toBe('Score')

    scriptStore.setSelectedNode('n1')
    expect(graph.isRelated('n1')).toBe(true)
    expect(graph.isRelated('n2')).toBe(true)
    expect(graph.isRelated('e12')).toBe(true)
    expect(graph.isRelated('n3')).toBe(false)
  })

  it('supports forceMarquee on background drag without Ctrl key and marquee mobile tool', async () => {
    await setupMockScriptEnvironment({
      scriptId: 'script_mq',
      nodes: [
        { id: 'n1', position: { x: 50, y: 50 }, inputs: [], outputs: [] },
        { id: 'n2', position: { x: 600, y: 600 }, inputs: [], outputs: [] }
      ],
      edges: []
    })
    scriptStore.setActiveScript(scriptStore.getScriptById('script_mq'))
    const { setMobileTool, activeMobileTool } = useMobileEditor()
    setMobileTool('marquee')
    expect(activeMobileTool.value).toBe('marquee')

    const graph = useGraphEditor()
    graph.updateCachedRect({ left: 0, top: 0, width: 800, height: 600 })
    graph.onCanvasMouseDown({ button: 0, clientX: 0, clientY: 0 }, { forceMarquee: true })
    expect(graph.interaction.mode).toBe('marquee')

    graph.handleGlobalMouseMove({ clientX: 300, clientY: 250 })
    expect(scriptStore.selectedNodeIds).toEqual(['n1'])
    graph.handleGlobalMouseUp()
  })

  it('defers saveActiveScript when editing in useNodeInspector and undoing in useScriptHistory', async () => {
    await setupMockScriptEnvironment({
      scriptId: 'script_defer',
      nodes: [{ id: 'n1', type: 'math', position: { x: 0, y: 0 }, data: { values: { a: 1 } } }],
      edges: []
    })
    scriptStore.setActiveScript(scriptStore.getScriptById('script_defer'))
    const scheduleSpy = vi.spyOn(scriptStore, 'scheduleSaveActiveScript')
    const saveSpy = vi.spyOn(scriptStore, 'saveActiveScript')

    scriptStore.setSelectedNode('n1')
    const inspector = useNodeInspector()
    const history = useScriptHistory()

    inspector.updateNodeValue('a', 42)
    expect(scheduleSpy).toHaveBeenCalled()
    expect(saveSpy).not.toHaveBeenCalled()

    scheduleSpy.mockClear()
    history.undo()
    expect(scheduleSpy).toHaveBeenCalledWith(250)
    expect(scriptStore.activeScript.nodes[0].data.values.a).toBe(1)

    vi.advanceTimersByTime(300)
    expect(saveSpy).toHaveBeenCalledTimes(1)
  })
})
