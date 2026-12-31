// Canvas viewport interactions, camera pan/zoom, wire connections, and marquee selection.

import { ref, shallowRef, shallowReactive, computed, watch } from 'vue'
import { useScriptStore, createScriptNode, createScriptEdge, createScriptGroup } from '@scripts/scripts.js'
import { useProjectStore } from '@projects/projects.js'
import { useWorkspaceStore } from '@workspaces/workspaces.js'
import { storeToRefs } from 'pinia'
import { GenerateUUID } from '@utils/utils.js'
import { usePopAlert } from '@composables/composables.js'
import { useScriptHistory } from '@historys/historys.js'
import { useVariableLogic, useNodePreferences } from '@nodes/nodes.js'
import { GRAPH_GRID_SIZE } from '../../nodeConstants.js'
import { useGraphPreferences } from './useGraphPreferences.js'
import { computeGroupBounds, computeCollapsedCardBounds } from './useGroupFrames.js'

export function isTypeCompatible(sourceType, targetType) {
  const s = String(sourceType || 'any').toLowerCase();
  const t = String(targetType || 'any').toLowerCase();

  if (s === 'execution' || t === 'execution') {
    return s === 'execution' && t === 'execution';
  }

  if (s === 'any' || t === 'any') {
    return true;
  }

  return s === t;
}

export function validatePayloadShape(payload) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, error: 'Payload must be an object' };
  }
  if (!payload.id || typeof payload.id !== 'string') {
    return { valid: false, error: 'Payload must have a string id' };
  }
  if (!Array.isArray(payload.nodes)) {
    return { valid: false, error: 'Payload.nodes must be an array' };
  }
  if (!Array.isArray(payload.edges)) {
    return { valid: false, error: 'Payload.edges must be an array' };
  }
  return { valid: true };
}

const GRID_SIZE = GRAPH_GRID_SIZE
let nodePasteStep = 0
let lastPasteKey = ''
const NODE_WIDTH = 200
const HEADER_HEIGHT = 32
const BODY_PADDING_TOP = 12
const PORT_HEIGHT = 24
const MIN_ZOOM = 0.25
const MAX_ZOOM = 5.0
const ZOOM_SPEED = 0.1
const SNAP_THRESHOLD = 20
const TOUCH_SNAP_THRESHOLD = 36
const OVERLAP_MARGIN = 24

function snapStep(value, gridSize) {
  if (value > 0) return Math.ceil(value / gridSize) * gridSize
  if (value < 0) return Math.floor(value / gridSize) * gridSize
  return 0
}

// Resolves AABB overlap between rigidly moved nodes and stationary nodes.
export function resolveNodeOverlap(movedIds, targetPositions, allNodes, options = {}) {
  const result = new Map()
  const movedList = Array.isArray(movedIds) ? movedIds : []
  if (movedList.length === 0) return result

  const nodeWidth = options.nodeWidth ?? NODE_WIDTH
  const margin = options.margin ?? OVERLAP_MARGIN
  const snapToGrid = Boolean(options.snapToGrid)
  const gridSize = options.gridSize ?? GRID_SIZE
  const getHeight = typeof options.getNodeHeight === 'function' ? options.getNodeHeight : () => 140
  const groups = Array.isArray(options.groups) ? options.groups : []
  const movedSet = new Set(movedList)

  const nodeById = new Map()
  for (let i = 0; i < (allNodes?.length || 0); i++) {
    const n = allNodes[i]
    if (n?.id) nodeById.set(n.id, n)
  }

  const collapsedGroupByNode = new Map()
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    if (!g?.collapsed || !Array.isArray(g.nodeIds)) continue
    for (let j = 0; j < g.nodeIds.length; j++) {
      collapsedGroupByNode.set(g.nodeIds[j], g.id)
    }
  }

  const movedItems = []
  for (let i = 0; i < movedList.length; i++) {
    const id = movedList[i]
    const pos = targetPositions instanceof Map ? targetPositions.get(id) : targetPositions?.[id]
    const node = nodeById.get(id)
    if (!pos || !node) continue
    movedItems.push({
      id,
      x: Math.round(pos.x),
      y: Math.round(pos.y),
      h: getHeight(node),
      collapsedGroupId: collapsedGroupByNode.get(id) || null
    })
  }

  if (movedItems.length === 0) return result

  const stationary = []
  for (let i = 0; i < (allNodes?.length || 0); i++) {
    const n = allNodes[i]
    if (!n?.id || movedSet.has(n.id)) continue
    stationary.push({
      id: n.id,
      x: Number(n.position?.x) || 0,
      y: Number(n.position?.y) || 0,
      h: getHeight(n),
      collapsedGroupId: collapsedGroupByNode.get(n.id) || null
    })
  }

  const findFirstOverlap = (ox, oy) => {
    for (let i = 0; i < movedItems.length; i++) {
      const m = movedItems[i]
      const mx = m.x + ox
      const my = m.y + oy

      for (let j = 0; j < stationary.length; j++) {
        const s = stationary[j]
        if (m.collapsedGroupId && m.collapsedGroupId === s.collapsedGroupId) continue

        const overlapRight = (mx + nodeWidth + margin) - s.x
        const overlapLeft = (s.x + nodeWidth + margin) - mx
        const overlapBottom = (my + m.h + margin) - s.y
        const overlapTop = (s.y + s.h + margin) - my

        if (overlapRight > 0 && overlapLeft > 0 && overlapBottom > 0 && overlapTop > 0) {
          return { overlapRight, overlapLeft, overlapBottom, overlapTop }
        }
      }
    }
    return null
  }

  let offsetX = 0
  let offsetY = 0

  if (findFirstOverlap(0, 0)) {
    const visited = new Set(['0,0'])
    const open = [{ ox: 0, oy: 0, distSq: 0 }]
    const maxStates = 160
    let solved = false
    let expanded = 0

    const pushCandidate = (ox, oy) => {
      const key = `${ox},${oy}`
      if (visited.has(key)) return
      visited.add(key)
      open.push({ ox, oy, distSq: ox * ox + oy * oy })
    }

    while (open.length > 0 && expanded < maxStates) {
      let bestIdx = 0
      for (let i = 1; i < open.length; i++) {
        if (open[i].distSq < open[bestIdx].distSq) bestIdx = i
      }
      const current = open.splice(bestIdx, 1)[0]
      const hit = findFirstOverlap(current.ox, current.oy)

      if (!hit) {
        offsetX = current.ox
        offsetY = current.oy
        solved = true
        break
      }

      expanded++
      const pushes = [
        [hit.overlapRight, 0],
        [-hit.overlapLeft, 0],
        [0, hit.overlapBottom],
        [0, -hit.overlapTop]
      ]
      for (let k = 0; k < pushes.length; k++) {
        const dx = snapToGrid ? snapStep(pushes[k][0], gridSize) : Math.round(pushes[k][0])
        const dy = snapToGrid ? snapStep(pushes[k][1], gridSize) : Math.round(pushes[k][1])
        pushCandidate(current.ox + dx, current.oy + dy)
      }
    }

    if (!solved) {
      let mMinX = Infinity, mMinY = Infinity, mMaxX = -Infinity, mMaxY = -Infinity
      for (let i = 0; i < movedItems.length; i++) {
        const m = movedItems[i]
        mMinX = Math.min(mMinX, m.x)
        mMinY = Math.min(mMinY, m.y)
        mMaxX = Math.max(mMaxX, m.x + nodeWidth)
        mMaxY = Math.max(mMaxY, m.y + m.h)
      }
      let sMinX = Infinity, sMinY = Infinity, sMaxX = -Infinity, sMaxY = -Infinity
      for (let j = 0; j < stationary.length; j++) {
        const s = stationary[j]
        sMinX = Math.min(sMinX, s.x)
        sMinY = Math.min(sMinY, s.y)
        sMaxX = Math.max(sMaxX, s.x + nodeWidth)
        sMaxY = Math.max(sMaxY, s.y + s.h)
      }
      const escapes = [
        [sMaxX + margin - mMinX, 0],
        [sMinX - margin - mMaxX, 0],
        [0, sMaxY + margin - mMinY],
        [0, sMinY - margin - mMaxY]
      ].map(([dx, dy]) => {
        const sx = snapToGrid ? snapStep(dx, gridSize) : Math.round(dx)
        const sy = snapToGrid ? snapStep(dy, gridSize) : Math.round(dy)
        return { ox: sx, oy: sy, distSq: sx * sx + sy * sy }
      })
      escapes.sort((a, b) => a.distSq - b.distSq)
      offsetX = escapes[0].ox
      offsetY = escapes[0].oy
    }
  }

  for (let i = 0; i < movedItems.length; i++) {
    const m = movedItems[i]
    result.set(m.id, {
      x: Math.round(m.x + offsetX),
      y: Math.round(m.y + offsetY)
    })
  }

  return result
}

// Computes move entries to align nodes whose positions are off the grid.
export function computeSnapAllMoves(nodes, gridSize = GRID_SIZE) {
  const moves = []
  const list = Array.isArray(nodes) ? nodes : []
  for (let i = 0; i < list.length; i++) {
    const n = list[i]
    if (!n?.id || !n.position) continue
    const oldX = Number(n.position.x) || 0
    const oldY = Number(n.position.y) || 0
    const newX = Math.round(oldX / gridSize) * gridSize
    const newY = Math.round(oldY / gridSize) * gridSize
    if (newX !== oldX || newY !== oldY) {
      moves.push({
        id: n.id,
        oldPos: { x: oldX, y: oldY },
        newPos: { x: newX, y: newY }
      })
    }
  }
  return moves
}

// Returns node IDs that have no incoming or outgoing edges.
export function getOrphanNodeIds(nodes, edges) {
  const connected = new Set()
  const edgeList = Array.isArray(edges) ? edges : []
  for (let i = 0; i < edgeList.length; i++) {
    const e = edgeList[i]
    if (e?.source) connected.add(e.source)
    if (e?.target) connected.add(e.target)
  }
  const nodeList = Array.isArray(nodes) ? nodes : []
  const orphans = []
  for (let i = 0; i < nodeList.length; i++) {
    const id = nodeList[i]?.id
    if (id && !connected.has(id)) orphans.push(id)
  }
  return orphans
}

export function useGraphEditor() {
  const panelRef = ref(null)
  let cachedRect = null
  let visibleNodesProvider = null
  let cameraRafId = null
  let wheelCommitTimer = null
  let cameraDirty = false
  let cameraVisualListener = null
  let lastCullCam = { x: 0, y: 0, scale: 1 }

  const CULL_RECOMPUTE_DIST = 200
  const CULL_RECOMPUTE_SCALE_RATIO = 0.1

  const store = useScriptStore()
  const projectStore = useProjectStore()
  const workspaceStore = useWorkspaceStore()
  const { showPop } = usePopAlert()
  const scriptHistory = useScriptHistory()
  
  const { addNodeToCanvas } = useVariableLogic()
  const { addToRecent } = useNodePreferences()
  const { graphPrefs } = useGraphPreferences()

  const { activeScript, selectedNodeId, selectedNodeIds, selectedEdgeId, camera: storeCamera } = storeToRefs(store)

  // Local camera state for jitter-free pan/pinch/wheel without writing Pinia or re-rendering Vue every frame
  const localCamera = {
    x: storeCamera.value?.x || 0,
    y: storeCamera.value?.y || 0,
    scale: storeCamera.value?.scale || 1
  }
  lastCullCam = { x: localCamera.x, y: localCamera.y, scale: localCamera.scale }
  const camera = shallowRef({ x: localCamera.x, y: localCamera.y, scale: localCamera.scale })

  const setCameraVisualListener = (fn) => {
    cameraVisualListener = typeof fn === 'function' ? fn : null
  }

  const shouldSyncCullCamera = () => {
    const scaleRatio = Math.abs(localCamera.scale - lastCullCam.scale) / Math.max(0.05, lastCullCam.scale)
    if (scaleRatio >= CULL_RECOMPUTE_SCALE_RATIO) return true
    const dx = Math.abs(localCamera.x - lastCullCam.x)
    const dy = Math.abs(localCamera.y - lastCullCam.y)
    return dx >= CULL_RECOMPUTE_DIST || dy >= CULL_RECOMPUTE_DIST
  }

  const syncReactiveCamera = (force = false) => {
    if (!force && !shouldSyncCullCamera()) return
    lastCullCam.x = localCamera.x
    lastCullCam.y = localCamera.y
    lastCullCam.scale = localCamera.scale
    camera.value = { x: localCamera.x, y: localCamera.y, scale: localCamera.scale }
  }

  const syncCameraFromStore = (cam) => {
    if (!cam || cameraDirty) return
    if (localCamera.x === cam.x && localCamera.y === cam.y && localCamera.scale === cam.scale) return
    localCamera.x = cam.x
    localCamera.y = cam.y
    localCamera.scale = cam.scale
    lastCullCam.x = cam.x
    lastCullCam.y = cam.y
    lastCullCam.scale = cam.scale
    camera.value = { x: cam.x, y: cam.y, scale: cam.scale }
    if (cameraVisualListener) cameraVisualListener(localCamera)
  }

  watch(storeCamera, syncCameraFromStore, { flush: 'sync' })
  watch(() => activeScript.value?.id, () => {
    if (wheelCommitTimer) {
      clearTimeout(wheelCommitTimer)
      wheelCommitTimer = null
    }
    if (cameraRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(cameraRafId)
      cameraRafId = null
    }
    cameraDirty = false
    syncCameraFromStore(storeCamera.value)
  }, { flush: 'sync' })

  const flushVisualCamera = () => {
    if (cameraVisualListener) {
      cameraVisualListener(localCamera)
      syncReactiveCamera(false)
    } else {
      syncReactiveCamera(true)
    }
  }

  const scheduleCameraFlush = () => {
    if (typeof requestAnimationFrame !== 'function') {
      flushVisualCamera()
      return
    }
    if (cameraRafId !== null) return
    cameraRafId = requestAnimationFrame(() => {
      cameraRafId = null
      flushVisualCamera()
    })
  }

  const setLocalCamera = (updates) => {
    if (updates.x !== undefined) localCamera.x = updates.x
    if (updates.y !== undefined) localCamera.y = updates.y
    if (updates.scale !== undefined) localCamera.scale = updates.scale
    cameraDirty = true
    scheduleCameraFlush()
  }

  const commitCamera = () => {
    if (wheelCommitTimer) {
      clearTimeout(wheelCommitTimer)
      wheelCommitTimer = null
    }
    if (cameraRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(cameraRafId)
      cameraRafId = null
    }
    if (!cameraDirty) return
    cameraDirty = false
    const snapshot = { x: localCamera.x, y: localCamera.y, scale: localCamera.scale }
    lastCullCam = { x: snapshot.x, y: snapshot.y, scale: snapshot.scale }
    if (cameraVisualListener) cameraVisualListener(localCamera)
    camera.value = snapshot
    store.updateCamera(snapshot)
  }

  const updateCachedRect = (rect) => {
    if (rect) cachedRect = rect
  }

  const getCachedRect = () => {
    if (!cachedRect && panelRef.value) {
      cachedRect = panelRef.value.getBoundingClientRect()
    }
    return cachedRect
  }

  const setVisibleNodesProvider = (fn) => {
    visibleNodesProvider = typeof fn === 'function' ? fn : null
  }

  const nodes = computed(() => activeScript.value?.nodes || [])
  const edges = computed(() => activeScript.value?.edges || [])
  const nodeMap = computed(() => {
    const map = new Map()
    const list = nodes.value
    for (let i = 0; i < list.length; i++) {
      const n = list[i]
      if (n?.id) map.set(n.id, n)
    }
    return map
  })

  const selectedNodeIdSet = computed(() => {
    const set = new Set()
    const list = selectedNodeIds.value
    if (list) {
      for (let i = 0; i < list.length; i++) {
        set.add(list[i])
      }
    }
    return set
  })

  const connectedInputPortSet = computed(() => {
    if (store.connectedInputPortSet) return store.connectedInputPortSet
    const set = new Set()
    const list = edges.value
    for (let i = 0; i < list.length; i++) {
      const e = list[i]
      if (e?.target && e?.targetHandle) set.add(`${e.target}:${e.targetHandle}`)
    }
    return set
  })

  const variableNameMap = computed(() => {
    const map = new Map()
    const locals = activeScript.value?.localVariables
    if (locals) {
      for (let i = 0; i < locals.length; i++) {
        const v = locals[i]
        if (v?.id) map.set(v.id, v.name || 'var')
      }
    }
    const globals = projectStore.activeProject?.globalVariables
    if (globals) {
      for (let i = 0; i < globals.length; i++) {
        const v = globals[i]
        if (v?.id && !map.has(v.id)) map.set(v.id, v.name || 'var')
      }
    }
    return map
  })

  const cleanupGraphEditor = () => {
    commitCamera()
    visibleNodesProvider = null
    cameraVisualListener = null
  }

  const interaction = shallowReactive({
    mode: null, 
    activeId: null,
    activeHandle: null,
    activeType: null, 
    activeDataType: null, 
    hoveredId: null,
    startMouse: { x: 0, y: 0 },
    startCam: { x: 0, y: 0 },
    dragOffset: { x: 0, y: 0 },
    tempParams: null,
    dragPos: { x: 0, y: 0 },
    dragDelta: { x: 0, y: 0 },
    initialNodePositions: {},
    marqueeStart: { x: 0, y: 0 },
    marqueeEnd: { x: 0, y: 0 },
    candidate: null,
    potentialEdge: null,      
    hasMoved: false          
  })

  const snap = (val) => graphPrefs.snapToGrid
    ? Math.round(val / GRID_SIZE) * GRID_SIZE
    : Math.round(val)

  // Calculates viewport center coordinates in graph space
  const getCenterPos = () => {
    const rect = getCachedRect()
    if (!rect) {
      return {
        x: snap((400 - localCamera.x) / localCamera.scale),
        y: snap((300 - localCamera.y) / localCamera.scale)
      }
    }
    const centerX = rect.width / 2
    const centerY = rect.height / 2

    return {
      x: snap((centerX - localCamera.x) / localCamera.scale),
      y: snap((centerY - localCamera.y) / localCamera.scale)
    }
  }

  const NODE_SPAWN_OFFSET_Y = 50

  // Finds an unoccupied canvas position near viewport center
  const getSpawnPos = () => {
    const center = getCenterPos()
    const pos = { x: center.x - NODE_WIDTH / 2, y: center.y - NODE_SPAWN_OFFSET_Y }

    const isOccupied = (p) =>
      nodes.value.some(n => n.position.x === p.x && n.position.y === p.y)

    let guard = 0
    while (isOccupied(pos) && guard++ < 50) {
      pos.x += GRID_SIZE
      pos.y += GRID_SIZE
    }
    return pos
  }

  // Instantiates a blueprint template at target coordinates
  const addNodeFromTemplate = (template, position) => {
    const defaultData = template.defaultData || {}
    const payload = {
      id: GenerateUUID(),
      type: template.type,
      dynamicMode: template.dynamicMode ?? 'none',
      name: template.label,
      position,
      ...defaultData,
      settings: {
        ...defaultData.settings,
        description: defaultData.settings?.description ?? template.description ?? ''
      }
    }

    store.addNodeToActive(payload)
    scriptHistory.recordAddNode(payload)
    addToRecent(template.type)
    return payload
  }

  const addNodeAtSpawn = (template) => addNodeFromTemplate(template, getSpawnPos())

  // Deletes selected nodes and connected edges from the active script
  const deleteSelectedNodes = () => {
    const targets = selectedNodeIds.value.length > 0 
      ? [...selectedNodeIds.value] 
      : (selectedNodeId.value ? [selectedNodeId.value] : [])

    if (targets.length === 0) return

    const nodesToDelete = nodes.value.filter(n => targets.includes(n.id))
    
    const connectedEdges = edges.value.filter(e => 
      targets.includes(e.source) || targets.includes(e.target)
    )

    scriptHistory.recordRemoveNodes(nodesToDelete, connectedEdges)

    targets.forEach(id => {
      store.removeNodeFromActive(id)
    })

    store.setSelectedNodes([])
    store.setSelectedNode(null)
    store.saveActiveScript()
  }

  const buildGraphClipboardPayload = () => {
    const targets = selectedNodeIds.value.length > 0
      ? [...selectedNodeIds.value]
      : (selectedNodeId.value ? [selectedNodeId.value] : [])

    if (targets.length === 0) return null

    const map = nodeMap.value
    const targetSet = new Set()
    const copiedNodes = []
    targets.forEach(id => {
      const node = map.get(id)
      if (node && !targetSet.has(id)) {
        targetSet.add(id)
        copiedNodes.push(node)
      }
    })
    if (copiedNodes.length === 0) return null

    const copiedEdges = edges.value.filter(e => targetSet.has(e.source) && targetSet.has(e.target))
    const copiedGroups = (activeScript.value?.groups || []).filter(g =>
      Array.isArray(g?.nodeIds) &&
      g.nodeIds.length > 0 &&
      g.nodeIds.every(id => targetSet.has(id))
    )

    return {
      sourceScriptId: activeScript.value?.id || null,
      nodes: copiedNodes,
      edges: copiedEdges,
      groups: copiedGroups
    }
  }

  const copySelectedNodes = () => {
    const payload = buildGraphClipboardPayload()
    if (!payload) return false

    workspaceStore.setClipboard('graph_nodes', payload, 'copy')
    nodePasteStep = 0
    lastPasteKey = ''
    return true
  }

  const cutSelectedNodes = () => {
    const payload = buildGraphClipboardPayload()
    if (!payload) return false

    workspaceStore.setClipboard('graph_nodes', payload, 'cut')
    nodePasteStep = 0
    lastPasteKey = ''
    deleteSelectedNodes()
    return true
  }

  const pasteNodes = () => {
    if (!activeScript.value) return false
    const { type, data, mode } = workspaceStore.clipboard
    if (type !== 'graph_nodes' || !data || !Array.isArray(data.nodes) || data.nodes.length === 0) {
      return false
    }

    const targetScriptId = activeScript.value.id
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    data.nodes.forEach(n => {
      if (!n) return
      const px = Number(n.position?.x) || 0
      const py = Number(n.position?.y) || 0
      const nh = getNodeHeight(n)
      if (px < minX) minX = px
      if (py < minY) minY = py
      if (px + NODE_WIDTH > maxX) maxX = px + NODE_WIDTH
      if (py + nh > maxY) maxY = py + nh
    })

    if (!Number.isFinite(minX)) return false

    const rect = getCachedRect() || { width: 800, height: 600 }
    const viewMinX = -localCamera.x / localCamera.scale
    const viewMinY = -localCamera.y / localCamera.scale
    const viewMaxX = (rect.width - localCamera.x) / localCamera.scale
    const viewMaxY = (rect.height - localCamera.y) / localCamera.scale
    const viewCenterX = (viewMinX + viewMaxX) * 0.5
    const viewCenterY = (viewMinY + viewMaxY) * 0.5

    const isInView =
      maxX >= viewMinX &&
      minX <= viewMaxX &&
      maxY >= viewMinY &&
      minY <= viewMaxY

    const pasteKey = isInView
      ? `${targetScriptId}:view`
      : `${targetScriptId}:${Math.round(viewCenterX)},${Math.round(viewCenterY)}`

    if (pasteKey !== lastPasteKey) {
      nodePasteStep = 0
      lastPasteKey = pasteKey
    }

    const isSameScript = Boolean(data.sourceScriptId && data.sourceScriptId === targetScriptId)
    let deltaX = 0
    let deltaY = 0

    if (!isInView) {
      // Figma-style fallback: center copied bounds in current viewport when off-screen
      const targetMinX = snap(viewCenterX - (maxX - minX) * 0.5)
      const targetMinY = snap(viewCenterY - (maxY - minY) * 0.5)
      const stepOffset = mode === 'cut' ? 0 : nodePasteStep * GRID_SIZE
      if (mode !== 'cut') nodePasteStep += 1
      deltaX = (targetMinX - minX) + stepOffset
      deltaY = (targetMinY - minY) + stepOffset
    } else if (mode === 'cut') {
      deltaX = 0
      deltaY = 0
    } else if (isSameScript) {
      nodePasteStep += 1
      deltaX = nodePasteStep * GRID_SIZE
      deltaY = nodePasteStep * GRID_SIZE
    } else {
      deltaX = nodePasteStep * GRID_SIZE
      deltaY = nodePasteStep * GRID_SIZE
      nodePasteStep += 1
    }

    const idMap = new Map()
    const newNodes = []
    const newIds = []

    data.nodes.forEach(originalNode => {
      if (!originalNode) return
      const newId = GenerateUUID()
      idMap.set(originalNode.id, newId)
      const cloned = createScriptNode({
        ...JSON.parse(JSON.stringify(originalNode)),
        id: newId,
        position: {
          x: (Number(originalNode.position?.x) || 0) + deltaX,
          y: (Number(originalNode.position?.y) || 0) + deltaY
        }
      })
      newNodes.push(cloned)
      newIds.push(newId)
    })

    if (newNodes.length === 0) return false

    const newEdges = []
    if (Array.isArray(data.edges)) {
      data.edges.forEach(originalEdge => {
        const src = idMap.get(originalEdge?.source)
        const tgt = idMap.get(originalEdge?.target)
        if (!src || !tgt) return
        newEdges.push(createScriptEdge({
          ...JSON.parse(JSON.stringify(originalEdge)),
          id: `e_${GenerateUUID()}`,
          source: src,
          target: tgt
        }))
      })
    }

    const newGroups = []
    const newGroupIds = []
    if (Array.isArray(data.groups)) {
      data.groups.forEach(originalGroup => {
        if (!originalGroup || !Array.isArray(originalGroup.nodeIds)) return
        const mappedIds = originalGroup.nodeIds.map(id => idMap.get(id)).filter(Boolean)
        if (mappedIds.length < 2) return
        const clonedGroup = createScriptGroup({
          ...JSON.parse(JSON.stringify(originalGroup)),
          id: `grp_${GenerateUUID()}`,
          nodeIds: mappedIds
        })
        newGroups.push(clonedGroup)
        newGroupIds.push(clonedGroup.id)
      })
    }

    activeScript.value.nodes.push(...newNodes)
    if (newEdges.length > 0) {
      activeScript.value.edges.push(...newEdges)
    }
    if (newGroups.length > 0) {
      if (!Array.isArray(activeScript.value.groups)) activeScript.value.groups = []
      activeScript.value.groups.push(...newGroups)
    }

    store.setSelectedNodes(newIds)
    if (newGroupIds.length > 0) {
      store.setSelectedGroupIds(newGroupIds)
    }
    store.saveActiveScript()
    scriptHistory.recordPasteGraph(newNodes, newEdges, newGroups)

    if (mode === 'cut') {
      workspaceStore.clearClipboard()
      nodePasteStep = 0
    }
    return true
  }

  const handleKeyDown = (e) => {
    const target = e.target
    const isEditingText = target.tagName === 'INPUT' || 
                          target.tagName === 'TEXTAREA' || 
                          target.isContentEditable

    if (isEditingText) return

    if (e.ctrlKey || e.metaKey) {
      switch (e.key.toLowerCase()) {
        case 'c':
          if (copySelectedNodes()) e.preventDefault()
          return
        case 'x':
          if (cutSelectedNodes()) e.preventDefault()
          return
        case 'v':
          if (pasteNodes()) e.preventDefault()
          return
      }
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      deleteSelectedNodes()
    }
  }

  // Converts mouse client coordinates to graph world coordinates
  const getClientPos = (e) => {
    const r = getCachedRect() || { left: 0, top: 0 }
    return {
      x: (e.clientX - r.left - localCamera.x) / localCamera.scale,
      y: (e.clientY - r.top - localCamera.y) / localCamera.scale
    }
  }

  const marqueeBox = computed(() => {
    if (interaction.mode !== 'marquee') return null
    const x1 = Math.min(interaction.marqueeStart.x, interaction.marqueeEnd.x)
    const y1 = Math.min(interaction.marqueeStart.y, interaction.marqueeEnd.y)
    const x2 = Math.max(interaction.marqueeStart.x, interaction.marqueeEnd.x)
    const y2 = Math.max(interaction.marqueeStart.y, interaction.marqueeEnd.y)
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
  })

  // Computes rendered node pixel height from port count and visible fields
  const getNodeHeight = (node) => {
    const inputCount = node.inputs?.length || 0
    const outputCount = node.outputs?.length || 0
    const maxPorts = Math.max(inputCount, outputCount)
    const portArea = 12 + (maxPorts * 24)
    const visibleFields = node.settings?.visibleDataFields || []
    const variableArea = visibleFields.length > 0 ? (visibleFields.length * 30) + 10 : 12
    return HEADER_HEIGHT + portArea + variableArea
  }

  // Computes graph space coordinates of a node pin handle
  const getPortPos = (nodeId, portId, type = null) => {
    const node = nodeMap.value.get(nodeId)
    if (!node) return { x: 0, y: 0 }

    let nodeX = node.position.x
    let nodeY = node.position.y
    
    if (interaction.mode === 'drag' && selectedNodeIdSet.value.has(nodeId)) {
      nodeX += interaction.dragDelta.x
      nodeY += interaction.dragDelta.y
    }

    const calculateY = (index) => nodeY + HEADER_HEIGHT + BODY_PADDING_TOP + (index * PORT_HEIGHT) + 8
    const findIdx = (list, pid) => list ? list.findIndex(p => p.id === pid) : -1

    if (type === 'output') {
      const index = findIdx(node.outputs, portId)
      if (index !== -1) return { x: nodeX + NODE_WIDTH, y: calculateY(index) }
    }

    if (type === 'input') {
      const index = findIdx(node.inputs, portId)
      if (index !== -1) return { x: nodeX, y: calculateY(index) }
    }

    if (!type) {
      let index = findIdx(node.outputs, portId)
      if (index !== -1) return { x: nodeX + NODE_WIDTH, y: calculateY(index) }
      index = findIdx(node.inputs, portId)
      if (index !== -1) return { x: nodeX, y: calculateY(index) }
    }
    
    return { x: nodeX + (NODE_WIDTH / 2), y: nodeY + HEADER_HEIGHT }
  }

  // Initiates wire connection drag from a node pin
  const startConnect = (e, nodeId, handleId, type = 'output') => {
    if (e.button !== undefined && e.button !== 0) return
    e.preventDefault?.()
    e.stopPropagation?.()
    
    const node = nodeMap.value.get(nodeId)
    if (!node) return

    const portList = type === 'output' ? node.outputs : node.inputs
    const port = portList?.find(p => p.id === handleId)
    const dataType = port ? (port.dataType || 'any') : 'any' 

    if (type === 'input') {
      const existingEdges = edges.value.filter(
        edge => edge.target === nodeId && edge.targetHandle === handleId
      )
      if (existingEdges.length > 0) {
        const activeEdge = existingEdges[existingEdges.length - 1]
        store.setSelectedEdge(activeEdge.id)
        interaction.startMouse = { x: e.clientX, y: e.clientY }
        interaction.hasMoved = false
        interaction.potentialEdge = activeEdge
        interaction.mode = 'edge_click_or_drag'
        return
      }
    }

    interaction.mode = 'connect'
    interaction.activeId = nodeId
    interaction.activeHandle = handleId
    interaction.activeType = type 
    interaction.activeDataType = dataType 
    interaction.candidate = null 
    
    interaction.tempParams = {
      p1: getPortPos(nodeId, handleId, type),
      p2: getClientPos(e)
    }
  }

  // Handles click or drag on an existing wire connection
  const startMoveEdge = (e, edge) => {
    if (e.button !== 0) return
    e.preventDefault()
    if (e.stopPropagation) e.stopPropagation()

    store.setSelectedEdge(edge.id)

    interaction.startMouse = { x: e.clientX, y: e.clientY }
    interaction.hasMoved = false
    interaction.potentialEdge = edge
    interaction.mode = 'edge_click_or_drag'
  }

  // Initiates dragging for a node or multi-selected group
  const startDragNode = (e, node) => {
    if (e.button !== 0) return
    e.preventDefault()
    if (e.stopPropagation) e.stopPropagation()

    const isModifier = e.ctrlKey || e.metaKey || e.shiftKey

    if (isModifier) {
      store.toggleNodeSelection(node.id)
    } else {
      const selGroups = store.selectedGroupIds
      const isSelectedAsGroupMember = Array.isArray(selGroups) &&
        selGroups.length > 0 &&
        (activeScript.value?.groups || []).some(
          g => selGroups.includes(g.id) && Array.isArray(g.nodeIds) && g.nodeIds.includes(node.id)
        )
      if (!selectedNodeIdSet.value.has(node.id) || isSelectedAsGroupMember) {
        store.setSelectedNode(node.id)
      }
    }

    interaction.mode = 'drag'
    interaction.activeId = node.id
    
    const world = getClientPos(e)
    interaction.startMouse = world
    interaction.dragDelta = { x: 0, y: 0 }
    interaction.dragPos = { ...node.position }
    interaction.dragOffset = { x: node.position.x - world.x, y: node.position.y - world.y }

    const initialPositions = {}
    const selSet = selectedNodeIdSet.value
    const map = nodeMap.value
    selSet.forEach((id) => {
      const n = map.get(id)
      if (n) initialPositions[id] = { x: n.position.x, y: n.position.y }
    })
    interaction.initialNodePositions = initialPositions
  }

  // Selects and drags member nodes of a visual group frame, preserving existing multi-selection
  const startDragGroupHeader = (e, group) => {
    if (e.button !== 0 || !group) return
    e.preventDefault()
    if (e.stopPropagation) e.stopPropagation()

    const map = nodeMap.value
    const memberIds = (Array.isArray(group.nodeIds) ? group.nodeIds : []).filter(id => map.has(id))
    if (memberIds.length === 0) return

    const isModifier = e.ctrlKey || e.metaKey || e.shiftKey
    const currentSet = selectedNodeIdSet.value
    const allGroupSelected = memberIds.every(id => currentSet.has(id))
    const prevGroupIds = Array.isArray(store.selectedGroupIds) ? [...store.selectedGroupIds] : []

    if (isModifier) {
      if (allGroupSelected) {
        const memberSet = new Set(memberIds)
        store.setSelectedNodes(selectedNodeIds.value.filter(id => !memberSet.has(id)))
        store.setSelectedGroupIds(prevGroupIds.filter(id => id !== group.id))
      } else {
        store.setSelectedNodes(Array.from(new Set([...selectedNodeIds.value, ...memberIds])))
        store.setSelectedGroupIds([...prevGroupIds, group.id])
      }
    } else if (!allGroupSelected) {
      store.setSelectedNodes(memberIds)
      store.setSelectedGroupIds([group.id])
    }

    const activeSel = selectedNodeIdSet.value
    if (activeSel.size === 0) return

    interaction.mode = 'drag'
    interaction.activeId = group.id
    interaction.startMouse = getClientPos(e)
    interaction.dragDelta = { x: 0, y: 0 }

    const initialPositions = {}
    activeSel.forEach((id) => {
      const n = map.get(id)
      if (n) initialPositions[id] = { x: n.position.x, y: n.position.y }
    })
    interaction.initialNodePositions = initialPositions
  }

  // Handles background mouse down to initiate panning or marquee selection
  const onCanvasMouseDown = (e, options = {}) => {
    if (e.button === 0) {
      const useMarquee = Boolean(options.forceMarquee || e.ctrlKey || e.metaKey)
      
      if (useMarquee) {
        const world = getClientPos(e)
        
        if (!e.shiftKey) {
          store.setSelectedNodes([])
          store.setSelectedEdge(null)
        }

        interaction.mode = 'marquee'
        interaction.marqueeStart = world
        interaction.marqueeEnd = world
      } else {
        store.setSelectedNodes([])
        store.setSelectedEdge(null)

        interaction.mode = 'pan'
        interaction.startMouse = { x: e.clientX, y: e.clientY }
        interaction.startCam = { x: localCamera.x, y: localCamera.y }
      }
    }
  }

  // Global mouse move handler for panning, marquee, wire drawing, and node dragging
  const handleGlobalMouseMove = (e) => {
    if (!interaction.mode) return

    if (interaction.mode === 'marquee') {
      interaction.marqueeEnd = getClientPos(e)
      const box = marqueeBox.value
      if (!box) return

      const overlapsBox = (rx, ry, rw, rh) => !(
        box.x + box.w < rx ||
        box.x > rx + rw ||
        box.y + box.h < ry ||
        box.y > ry + rh
      )

      const map = nodeMap.value
      const groups = Array.isArray(activeScript.value?.groups) ? activeScript.value.groups : []
      const hiddenInCollapsed = new Set()
      const selectedSet = new Set()
      const hitGroupIds = []

      for (let i = 0; i < groups.length; i++) {
        const g = groups[i]
        if (!g?.collapsed || !Array.isArray(g.nodeIds)) continue
        for (let j = 0; j < g.nodeIds.length; j++) {
          hiddenInCollapsed.add(g.nodeIds[j])
        }
      }

      nodes.value.forEach(node => {
        if (hiddenInCollapsed.has(node.id)) return
        if (overlapsBox(node.position.x, node.position.y, NODE_WIDTH, getNodeHeight(node))) {
          selectedSet.add(node.id)
        }
      })

      for (let i = 0; i < groups.length; i++) {
        const g = groups[i]
        const memberIds = Array.isArray(g?.nodeIds) ? g.nodeIds.filter(id => map.has(id)) : []
        if (memberIds.length === 0) continue

        if (g.collapsed) {
          const card = computeCollapsedCardBounds(g, map, { getNodeHeight })
          if (card && overlapsBox(card.x, card.y, card.w, card.h)) {
            hitGroupIds.push(g.id)
            memberIds.forEach(id => selectedSet.add(id))
          }
        } else if (!graphPrefs.hideGroups) {
          const frame = computeGroupBounds(g, map, { getNodeHeight })
          if (frame && overlapsBox(frame.x, frame.y, frame.w, frame.headerHeight)) {
            hitGroupIds.push(g.id)
            memberIds.forEach(id => selectedSet.add(id))
          }
        }
      }

      const inBoxIds = Array.from(selectedSet)
      if (e.shiftKey) {
        const prevGroupIds = Array.isArray(store.selectedGroupIds) ? [...store.selectedGroupIds] : []
        const combined = Array.from(new Set([...selectedNodeIds.value, ...inBoxIds]))
        store.setSelectedNodes(combined)
        store.setSelectedGroupIds([...prevGroupIds, ...hitGroupIds])
      } else {
        store.setSelectedNodes(inBoxIds)
        store.setSelectedGroupIds(hitGroupIds)
      }
      return
    }

    if (interaction.mode === 'edge_click_or_drag') {
      const dist = Math.hypot(e.clientX - interaction.startMouse.x, e.clientY - interaction.startMouse.y)
      if (dist > 4) {
        interaction.hasMoved = true
        const edge = interaction.potentialEdge
        
        if (edge) {
          const node = nodeMap.value.get(edge.source)
          const port = node?.outputs?.find(p => p.id === edge.sourceHandle)
          const dataType = port ? (port.dataType || 'any') : 'any'

          scriptHistory.recordRemoveEdge(edge)
          store.removeEdgeFromActive(edge.id)

          interaction.mode = 'connect'
          interaction.activeId = edge.source
          interaction.activeHandle = edge.sourceHandle
          interaction.activeType = 'output'
          interaction.activeDataType = dataType
          interaction.candidate = null

          interaction.tempParams = {
            p1: getPortPos(edge.source, edge.sourceHandle, 'output'),
            p2: getClientPos(e)
          }
        }
      }
      return
    }

    if (interaction.mode === 'pan') {
      setLocalCamera({
        x: interaction.startCam.x + (e.clientX - interaction.startMouse.x),
        y: interaction.startCam.y + (e.clientY - interaction.startMouse.y)
      })
    } else if (interaction.mode === 'drag') {
      const world = getClientPos(e)
      const dx = snap(world.x - interaction.startMouse.x)
      const dy = snap(world.y - interaction.startMouse.y)

      interaction.dragDelta = { x: dx, y: dy }
    } else if (interaction.mode === 'connect') {
      const mousePos = getClientPos(e)
      const snapThreshold = e.pointerType === 'touch' ? TOUCH_SNAP_THRESHOLD : SNAP_THRESHOLD
      let nearestDist = snapThreshold
      let foundCandidate = null
      let snapPos = mousePos

      const targetType = interaction.activeType === 'output' ? 'input' : 'output'
      const candidateNodes = visibleNodesProvider ? visibleNodesProvider() : nodes.value
      const pad = snapThreshold + 8

      for (let i = 0; i < candidateNodes.length; i++) {
        const node = candidateNodes[i]
        if (node.id === interaction.activeId) continue
        // Fast bounding-box pre-reject around pointer position
        const nx = node.position?.x || 0
        const ny = node.position?.y || 0
        if (mousePos.x < nx - pad || mousePos.x > nx + NODE_WIDTH + pad) continue
        const nh = getNodeHeight(node)
        if (mousePos.y < ny - pad || mousePos.y > ny + nh + pad) continue

        const targetPorts = targetType === 'input' ? (node.inputs || []) : (node.outputs || [])

        for (let j = 0; j < targetPorts.length; j++) {
          const port = targetPorts[j]
          if (port.enabled === false) continue
          const portPos = getPortPos(node.id, port.id, targetType)
          const dist = Math.hypot(portPos.x - mousePos.x, portPos.y - mousePos.y)

          if (dist < nearestDist) {
            nearestDist = dist
            foundCandidate = { nodeId: node.id, portId: port.id, dataType: port.dataType || 'any' }
            snapPos = portPos
          }
        }
      }

      interaction.candidate = foundCandidate
      if (interaction.tempParams) {
        interaction.tempParams = { ...interaction.tempParams, p2: snapPos }
      }
    }
  }

  // Global mouse up handler committing moves, connections, or panning
  const handleGlobalMouseUp = () => {
    if (interaction.mode === 'edge_click_or_drag') {
      interaction.mode = null
      interaction.potentialEdge = null
      return
    }

    if (interaction.mode === 'drag') {
      const { x: dx, y: dy } = interaction.dragDelta

      if (dx !== 0 || dy !== 0) {
        const movedIds = []
        const targetPositions = new Map()
        selectedNodeIds.value.forEach(id => {
          const initPos = interaction.initialNodePositions[id]
          if (initPos) {
            movedIds.push(id)
            targetPositions.set(id, { x: initPos.x + dx, y: initPos.y + dy })
          }
        })

        const finalPositions = graphPrefs.preventOverlap
          ? resolveNodeOverlap(movedIds, targetPositions, nodes.value, {
              nodeWidth: NODE_WIDTH,
              getNodeHeight,
              margin: OVERLAP_MARGIN,
              snapToGrid: graphPrefs.snapToGrid,
              gridSize: GRID_SIZE,
              groups: activeScript.value?.groups || []
            })
          : targetPositions

        const movedNodes = []
        movedIds.forEach(id => {
          const initPos = interaction.initialNodePositions[id]
          const newPos = finalPositions.get(id)
          if (initPos && newPos && (newPos.x !== initPos.x || newPos.y !== initPos.y)) {
            movedNodes.push({ id, oldPos: { ...initPos }, newPos })
            store.updateNodeInActive(id, { position: newPos }, { deferSave: true })
          }
        })

        if (movedNodes.length > 0) {
          store.scheduleSaveActiveScript ? store.scheduleSaveActiveScript(250) : store.saveActiveScript()
          scriptHistory.recordMoveNodes(movedNodes)
        }
      }
      interaction.dragDelta = { x: 0, y: 0 }
    }

    if (interaction.mode === 'connect' && interaction.candidate) {
      const sourceType = (interaction.activeDataType || 'any').toLowerCase()
      const targetType = (interaction.candidate.dataType || 'any').toLowerCase()

      const isValid = isTypeCompatible(sourceType, targetType);

      if (!isValid) {
        showPop({
          title: 'Connection Failed',
          message: `Incompatible types: ${sourceType} and ${targetType}`,
          type: 'error',
          duration: 2500
        })
      } else {
        const isOutputDrag = interaction.activeType === 'output'
        const finalSource = isOutputDrag ? interaction.activeId : interaction.candidate.nodeId
        const finalSourceHandle = isOutputDrag ? interaction.activeHandle : interaction.candidate.portId
        const finalTarget = isOutputDrag ? interaction.candidate.nodeId : interaction.activeId
        const finalTargetHandle = isOutputDrag ? interaction.candidate.portId : interaction.activeHandle

        const targetNodeObj = nodeMap.value.get(finalTarget)
        const targetPortObj = targetNodeObj?.inputs?.find(p => p.id === finalTargetHandle)
        const sourceNodeObj = nodeMap.value.get(finalSource)
        const sourcePortObj = sourceNodeObj?.outputs?.find(p => p.id === finalSourceHandle)
        const isExecutionWire = targetPortObj
          ? String(targetPortObj.dataType || '').toLowerCase() === 'execution'
          : (sourcePortObj
              ? String(sourcePortObj.dataType || '').toLowerCase() === 'execution'
              : finalTargetHandle === 'execIn')

        let replacedEdge = null
        if (!isExecutionWire) {
          const existingEdges = edges.value.filter(e => 
            e.target === finalTarget && 
            e.targetHandle === finalTargetHandle
          )

          if (existingEdges.length > 0) {
            replacedEdge = existingEdges[existingEdges.length - 1]
            existingEdges.forEach(existingEdge => {
              store.removeEdgeFromActive(existingEdge.id)
            })
          }
        }

        const newEdgePayload = {
          id: `e_${GenerateUUID()}`,
          source: finalSource,
          sourceHandle: finalSourceHandle,
          target: finalTarget,
          targetHandle: finalTargetHandle
        };

        store.addEdgeToActive(newEdgePayload)
        store.setSelectedEdge(newEdgePayload.id)

        scriptHistory.recordAddEdge(newEdgePayload, replacedEdge)
      }
    }

    if (interaction.mode === 'pan') {
      commitCamera()
    }

    interaction.mode = null
    interaction.activeId = null
    interaction.activeHandle = null
    interaction.activeType = null
    interaction.activeDataType = null
    interaction.candidate = null
    interaction.tempParams = null
    interaction.potentialEdge = null
  }

  // O(1) lookup set of node and edge IDs connected to the current selection (null = no dimming)
  const relatedIdSet = computed(() => {
    if (interaction.mode === 'connect' || interaction.mode === 'drag') return null

    const selSet = selectedNodeIdSet.value
    const selectedCount = selSet.size
    if (selectedCount >= 2) {
      const groups = activeScript.value?.groups
      const hasSelectedGroup = Array.isArray(groups) && groups.some(g => {
        const ids = Array.isArray(g?.nodeIds) ? g.nodeIds : []
        return ids.length > 0 && ids.every(id => selSet.has(id))
      })
      if (!hasSelectedGroup) {
        return selSet
      }

      const set = new Set(selSet)
      const list = edges.value
      for (let i = 0; i < list.length; i++) {
        const e = list[i]
        const srcIn = selSet.has(e.source)
        const tgtIn = selSet.has(e.target)
        if (srcIn || tgtIn) {
          set.add(e.id)
          if (srcIn) set.add(e.target)
          if (tgtIn) set.add(e.source)
        }
      }
      return set
    }

    const subjectId = selectedCount === 1 ? selectedNodeIds.value[0] : selectedNodeId.value
    if (!subjectId) {
      const selEdgeId = selectedEdgeId.value
      if (!selEdgeId) return null
      const edge = edges.value.find(e => e.id === selEdgeId)
      if (!edge) return null
      const set = new Set([edge.id])
      if (edge.source) set.add(edge.source)
      if (edge.target) set.add(edge.target)
      return set
    }

    const set = new Set([subjectId])
    const list = edges.value
    for (let i = 0; i < list.length; i++) {
      const e = list[i]
      if (e.source === subjectId) {
        set.add(e.id)
        set.add(e.target)
      } else if (e.target === subjectId) {
        set.add(e.id)
        set.add(e.source)
      }
    }
    return set
  })

  // Checks if a node or edge is related to current selection for canvas dimming
  const isRelated = (targetId) => {
    const set = relatedIdSet.value
    if (!set) return true
    return set.has(targetId)
  }

  // Handles mouse wheel events for zoom and axis scrolling
  const handleWheel = (e) => {
    if (e.ctrlKey) e.preventDefault()
    if (!panelRef.value) return
    const rect = getCachedRect()
    if (!rect) return

    const scheduleWheelCommit = () => {
      if (wheelCommitTimer) clearTimeout(wheelCommitTimer)
      wheelCommitTimer = setTimeout(() => {
        wheelCommitTimer = null
        commitCamera()
      }, 120)
    }
    
    if (e.shiftKey) { 
      setLocalCamera({ y: localCamera.y - (e.deltaY / localCamera.scale) })
      scheduleWheelCommit()
      return 
    }
    if (e.altKey) { 
      setLocalCamera({ x: localCamera.x - (e.deltaY / localCamera.scale) })
      scheduleWheelCommit()
      return 
    }

    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const delta = e.deltaY < 0 ? 1 : -1
    const oldScale = localCamera.scale
    let newScale = oldScale * (1 + (delta * ZOOM_SPEED))
    newScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newScale))
    
    if (newScale === oldScale) return 
    
    const worldX = (mouseX - localCamera.x) / oldScale
    const worldY = (mouseY - localCamera.y) / oldScale
    
    setLocalCamera({
      scale: newScale,
      x: mouseX - (worldX * newScale),
      y: mouseY - (worldY * newScale)
    })
    scheduleWheelCommit()
  }

  const startPan = (e) => {
    interaction.mode = 'pan'
    interaction.startMouse = { x: e.clientX, y: e.clientY }
    interaction.startCam = { x: localCamera.x, y: localCamera.y }
  }

  // Generates SVG cubic bezier path string between two port coordinates
  const getPathD = (p1, p2) => {
    const dist = Math.abs(p1.x - p2.x)
    const controlDist = Math.min(dist * 0.5, 150)
    const isBackwards = p2.x < p1.x
    const finalControl = isBackwards ? Math.max(controlDist, 120) : controlDist
    return `M ${p1.x} ${p1.y} C ${p1.x + finalControl} ${p1.y}, ${p2.x - finalControl} ${p2.y}, ${p2.x} ${p2.y}`
  }

  const getEdgeData = (edge) => {
    const p1 = getPortPos(edge.source, edge.sourceHandle, 'output')
    const p2 = getPortPos(edge.target, edge.targetHandle, 'input')
    const center = {
      x: (p1.x + p2.x) / 2,
      y: (p1.y + p2.y) / 2
    }
    return { path: getPathD(p1, p2), center }
  }

  const resolveVariableName = (varId) => {
    if (!varId) return '?'
    return variableNameMap.value.get(varId) || 'var'
  }

  const getModifierBadgeText = (modifier) => {
    if (!modifier || !modifier.type || modifier.type === 'none') return ''
    const val = modifier.valueMode === 'variable'
      ? resolveVariableName(modifier.valueVariableId)
      : (modifier.value ?? '')
    switch (modifier.type) {
      case 'add': return `+${val}`
      case 'subtract': return `-${val}`
      case 'multiply': return `x${val}`
      case 'divide': return `÷${val}`
      case 'invert': return `-X`
      case 'abs': return `|X|`
      case 'not': return `!`
      case 'append': return modifier.valueMode === 'variable' ? `+ ${val}` : `+ "${val}"`
      case 'prepend': return modifier.valueMode === 'variable' ? `${val} +` : `"${val}" +`
      case 'uppercase': return `AA`
      case 'lowercase': return `aa`
      case 'trim': return `trim`
      case 'at_index': return `[${val}]`
      case 'first': return `first`
      case 'last': return `last`
      case 'random': return `rand`
      case 'count': return `len`
      case 'condition': {
        if (!modifier.variableId) return '?'
        const rhs = modifier.valueMode === 'variable'
          ? resolveVariableName(modifier.valueVariableId)
          : val
        return `${resolveVariableName(modifier.variableId)} ${modifier.operator || '=='} ${rhs}`
      }
      case 'delay': {
        const dur = modifier.durationMode === 'variable'
          ? resolveVariableName(modifier.durationVariableId)
          : (modifier.duration ?? 0)
        return `delay ${dur}s`
      }
      case 'cooldown': {
        const dur = modifier.durationMode === 'variable'
          ? resolveVariableName(modifier.durationVariableId)
          : (modifier.duration ?? 0)
        return `cd ${dur}s`
      }
      default: return modifier.type.toUpperCase()
    }
  }

  const getModifierBadgeWidth = (modifier) => {
    const text = getModifierBadgeText(modifier)
    if (!text) return 28
    return Math.max(28, text.length * 6.5 + 12)
  }

  // Handles dropping blueprint templates and variables onto the graph canvas
  const onDrop = (event) => {
    const worldPos = getClientPos(event)
    const finalPos = { x: snap(worldPos.x), y: snap(worldPos.y) }
    
    const varJson = event.dataTransfer.getData('application/script-variable')
    if (varJson) {
      try {
        const variable = JSON.parse(varJson)
        const actionType = variable.actionType || 'variableGet'
        addNodeToCanvas(variable, finalPos, actionType, false)
        return
      } catch (err) { 
        console.error("Failed to parse dropped variable payload:", err) 
      }
    }
    
    const templateJson = event.dataTransfer.getData('application/node-template')
    if (templateJson) {
      try {
        addNodeFromTemplate(JSON.parse(templateJson), finalPos)
      } catch (err) { console.error(err) }
    }
  }

  const fitView = () => {
    if (wheelCommitTimer) {
      clearTimeout(wheelCommitTimer)
      wheelCommitTimer = null
    }
    if (cameraRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(cameraRafId)
      cameraRafId = null
    }
    cameraDirty = false
    const list = nodes.value || []
    if (!list.length) {
      const emptyRect = getCachedRect()
      store.updateCamera({
        x: emptyRect && emptyRect.width > 0 ? Math.round(emptyRect.width * 0.5) : 0,
        y: emptyRect && emptyRect.height > 0 ? Math.round(emptyRect.height * 0.5) : 0,
        scale: 1
      })
      return
    }
    const rect = getCachedRect() || { width: 800, height: 600 }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const n of list) {
      const px = Number(n.position?.x) || 0
      const py = Number(n.position?.y) || 0
      minX = Math.min(minX, px)
      minY = Math.min(minY, py)
      maxX = Math.max(maxX, px + NODE_WIDTH)
      maxY = Math.max(maxY, py + 120)
    }
    const boundsW = Math.max(100, maxX - minX)
    const boundsH = Math.max(100, maxY - minY)
    const scaleX = (rect.width * 0.85) / boundsW
    const scaleY = (rect.height * 0.85) / boundsH
    const nextScale = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(scaleX, scaleY)))
    const centerX = (minX + maxX) * 0.5
    const centerY = (minY + maxY) * 0.5
    store.updateCamera({
      scale: nextScale,
      x: rect.width * 0.5 - centerX * nextScale,
      y: rect.height * 0.5 - centerY * nextScale
    })
  }

  const connectPorts = (aNodeId, aPortId, aDirection, bNodeId, bPortId, bDirection) => {
    if (!aNodeId || !bNodeId || aNodeId === bNodeId) return false
    if (aDirection === bDirection) return false

    const sourceNodeId = aDirection === 'output' ? aNodeId : bNodeId
    const sourcePortId = aDirection === 'output' ? aPortId : bPortId
    const targetNodeId = aDirection === 'output' ? bNodeId : aNodeId
    const targetPortId = aDirection === 'output' ? bPortId : aPortId

    const srcNode = nodeMap.value.get(sourceNodeId)
    const tgtNode = nodeMap.value.get(targetNodeId)
    const srcPort = srcNode?.outputs?.find(p => p.id === sourcePortId)
    const tgtPort = tgtNode?.inputs?.find(p => p.id === targetPortId)
    if (!srcPort || !tgtPort) return false
    if (srcPort.enabled === false || tgtPort.enabled === false) return false

    if (!isTypeCompatible(srcPort.dataType, tgtPort.dataType)) {
      showPop({
        title: 'Incompatible Port',
        message: `Cannot connect ${srcPort.dataType || 'any'} to ${tgtPort.dataType || 'any'}.`,
        type: 'warning'
      })
      return false
    }

    const targetNodeObj = nodeMap.value.get(targetNodeId)
    const targetPortObj = targetNodeObj?.inputs?.find(p => p.id === targetPortId)
    const sourceNodeObj = nodeMap.value.get(sourceNodeId)
    const sourcePortObj = sourceNodeObj?.outputs?.find(p => p.id === sourcePortId)
    const isExecutionWire = targetPortObj
      ? String(targetPortObj.dataType || '').toLowerCase() === 'execution'
      : (sourcePortObj
          ? String(sourcePortObj.dataType || '').toLowerCase() === 'execution'
          : targetPortId === 'execIn')

    let replacedEdge = null
    if (!isExecutionWire) {
      const existingEdges = edges.value.filter(e =>
        e.target === targetNodeId && e.targetHandle === targetPortId
      )
      if (existingEdges.length > 0) {
        replacedEdge = existingEdges[existingEdges.length - 1]
        existingEdges.forEach(existingEdge => store.removeEdgeFromActive(existingEdge.id))
      }
    }

    const newEdgePayload = {
      id: `e_${GenerateUUID()}`,
      source: sourceNodeId,
      sourceHandle: sourcePortId,
      target: targetNodeId,
      targetHandle: targetPortId
    }
    store.addEdgeToActive(newEdgePayload)
    store.setSelectedEdge(newEdgePayload.id)
    scriptHistory.recordAddEdge(newEdgePayload, replacedEdge)
    return true
  }

  return {
    panelRef,
    camera,
    nodes,
    edges,
    nodeMap,
    selectedNodeIdSet,
    connectedInputPortSet,
    relatedIdSet,
    variableNameMap,
    getNodeHeight,
    interaction,
    selectedNodeId,
    selectedNodeIds,
    selectedEdgeId,
    marqueeBox,
    getCenterPos,
    handleWheel,
    startPan,
    startDragNode,
    startDragGroupHeader,
    startConnect,
    startMoveEdge,
    setLocalCamera,
    commitCamera,
    setCameraVisualListener,
    localCamera,
    updateCachedRect,
    getCachedRect,
    setVisibleNodesProvider,
    cleanupGraphEditor,
    getModifierBadgeText,
    getModifierBadgeWidth,
    handleGlobalMouseMove,
    handleGlobalMouseUp,
    onCanvasMouseDown,
    onDrop,
    store,
    getEdgeData,
    getPortPos,
    getPathD,
    isRelated,
    GRID_SIZE,
    copySelectedNodes,
    cutSelectedNodes,
    pasteNodes,
    deleteSelectedNodes,
    handleKeyDown,
    getSpawnPos,
    addNodeFromTemplate,
    addNodeAtSpawn,
    fitView,
    connectPorts,
    isTypeCompatible,
    validatePayloadShape
  }
}
