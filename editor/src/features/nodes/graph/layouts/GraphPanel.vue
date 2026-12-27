<template>
  <div 
    ref="panelRef"
    data-testid="graph-canvas-panel"
    class="w-full h-full relative overflow-hidden font-sans select-none touch-none transition-colors duration-300"
    :class="[
      isDark ? 'bg-[#1e1e1e]' : 'bg-gray-50',
      interaction.mode === 'pan' || activeMobileTool === 'pan' ? 'cursor-grabbing' : 'cursor-default'
    ]"
    @pointerdown="handleCanvasPointerDown"
    @wheel.prevent="handleWheel"
    @contextmenu.prevent="handleBackgroundContext"
    @dragover.prevent 
    @drop="onDrop"
  >
    <div 
      ref="gridLayerRef"
      class="absolute pointer-events-none graph-grid-layer"
      :class="selectedNodeIds.length || selectedEdgeId ? 'opacity-5' : 'opacity-10'"
      :style="{
        inset: '-128px',
        backgroundImage: isDark 
          ? 'radial-gradient(#ffffff 1px, transparent 1px)' 
          : 'radial-gradient(#232323 1px, transparent 1px)'
      }"
    ></div>

    <div 
      ref="worldLayerRef"
      class="absolute top-0 left-0 w-full h-full origin-top-left gpu-layer"
      :class="{ 'is-interacting': interaction.mode !== null }"
    >
      <svg class="absolute inset-0 w-full h-full overflow-visible pointer-events-none z-10">
        <g v-for="item in renderedEdges" :key="item.edge.id">
          <path 
            :d="item.path"
            stroke="transparent" 
            stroke-width="20" 
            fill="none"
            class="pointer-events-auto cursor-pointer"
            @mouseenter="interaction.hoveredId = item.edge.id"
            @mouseleave="interaction.hoveredId = null"
            @pointerdown.stop="handleEdgePointerDown($event, item.edge)"
          />

          <path 
            data-testid="graph-canvas-edge"
            :data-edge-id="item.edge.id"
            :d="item.path"
            stroke-width="2.5" 
            fill="none"
            class="pointer-events-none"
            :class="[
              item.strokeClass,
              item.isDimmed ? 'opacity-20' : 'opacity-100'
            ]"
          />

          <g 
            v-if="item.hasBadge" 
            :transform="`translate(${item.center.x}, ${item.center.y})`"
            class="pointer-events-none select-none"
          >
            <rect 
              :x="-item.badgeWidth / 2" 
              y="-9" 
              :width="item.badgeWidth" 
              height="18" 
              rx="4" 
              class="fill-background stroke-primary border shadow-sm"
              stroke-width="1"
            />
            <text 
              text-anchor="middle" 
              dominant-baseline="central" 
              class="text-[9px] font-mono font-bold fill-foreground"
            >
              {{ item.badgeText }}
            </text>
          </g>
        </g>

        <g v-if="interaction.mode === 'connect' && interaction.tempParams">
          <path 
            :d="getPathD(interaction.tempParams.p1, interaction.tempParams.p2)"
            stroke="#3b82f6" 
            stroke-width="3" 
            stroke-dasharray="8,4"  
            fill="none" 
            class="pointer-events-none opacity-80" 
          />
          <circle 
            v-if="interaction.candidate"
            :cx="interaction.tempParams.p2.x" 
            :cy="interaction.tempParams.p2.y" 
            r="6" 
            fill="#3b82f6"
            stroke="white"
            stroke-width="2"
          />
        </g>

        <g v-if="marqueeBox">
          <rect 
            :x="marqueeBox.x"
            :y="marqueeBox.y"
            :width="marqueeBox.w"
            :height="marqueeBox.h"
            fill="rgba(59, 130, 246, 0.2)"
            stroke="#3b82f6"
            stroke-width="1.5"
            stroke-dasharray="6,4"
            class="pointer-events-none"
          />
        </g>
      </svg>

      <div class="relative z-20 pointer-events-auto">
        <GraphNode 
          v-for="node in visibleNodes" 
          :key="node.id"
          :data="node"
          :position="selectedNodeIdSet.has(node.id) 
            ? { 
                x: node.position.x + interaction.dragDelta.x, 
                y: node.position.y + interaction.dragDelta.y 
              } 
            : node.position"
          :is-selected="selectedNodeIdSet.has(node.id) || selectedNodeId === node.id"
          :is-dimmed="relatedIdSet ? !relatedIdSet.has(node.id) : false" 
          :is-dragging="interaction.mode === 'drag' && selectedNodeIdSet.has(node.id)"
          :pending-port="pendingPort"
          :large-touch="largeTouchActive"
          :is-exec-in-connected="connectedInputPortSet.has(`${node.id}:execIn`)"
          :variable-name-map="variableNameMap"
          :validation-issues="validationByNodeId.get(node.id) || []"
          :is-touch-device="isTouchMode"
          @drag-start="handleNodeDragStart($event, node)"
          @connect-start="(e, portId, portType) => handlePortStart(e, node.id, portId, portType)"
          @port-tap="(portId, portType) => handlePortTap(node.id, portId, portType)"
          @port-hover="showPortTooltip"
          @port-leave="hidePortTooltip"
          @node-contextmenu="openMenu"
        />
      </div>
    </div>

    <div class="absolute bottom-5 right-5 flex gap-2 pointer-events-none z-30">
      <div 
        ref="cameraBadgeRef"
        data-testid="graph-canvas-camera-badge"
        class="px-3 py-1 text-[10px] rounded border font-mono tabular-nums shadow-sm"
        :class="isDark 
          ? 'bg-zinc-900/90 text-slate-300 border-white/10' 
          : 'bg-background/90 text-foreground border-border'"
      >
        X: {{ camera.x.toFixed(0) }} Y: {{ camera.y.toFixed(0) }} | Zoom: {{ (camera.scale * 100).toFixed(0) }}%
      </div>
    </div>

    <BaseContextMenu 
      v-if="contextMenu.visible"
      :position="{ x: contextMenu.x, y: contextMenu.y }"
      :items="contextMenu.items"
      @close="closeMenu"
    />

    <div
      v-if="!isTouchMode && portTooltip.visible"
      data-testid="graph-node-tooltip"
      class="fixed z-[9999] px-2 py-1 text-[10px] font-mono rounded border pointer-events-none transform -translate-x-1/2 -translate-y-full -mt-2 shadow-sm capitalize bg-white/95 text-slate-800 border-slate-200 dark:bg-black/80 dark:text-white dark:border-white/10"
      :style="{ left: portTooltip.x + 'px', top: portTooltip.y + 'px' }"
    >
      {{ portTooltip.text }}
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { BaseContextMenu } from "@components/components.js";
import { useGraphEditor, useNodeMenu, GraphNode } from '@nodes/nodes.js'
import { useTheme, useMobileEditor } from '@composables/composables.js';
import { useScriptHistory } from '@historys/historys.js';
import { useProjectStore } from '@projects/projects.js';
import { useSceneStore } from '@scenes/scenes.js';
import { validateScriptGraph } from '@core/Script/ScriptValidator.js';

const { isDark } = useTheme()
const { mobilePrefs, activeMobileTool, isPhoneDevice, showFloatingToolbar } = useMobileEditor()
const scriptHistory = useScriptHistory()
const projectStore = useProjectStore()
const sceneStore = useSceneStore()

const largeTouchActive = computed(() => Boolean(mobilePrefs.largeTouchHandles && (isPhoneDevice.value || showFloatingToolbar.value)))
const isTouchMode = computed(() => Boolean(isPhoneDevice.value))
const pendingPort = ref(null)

const validationByNodeId = computed(() => {
  const active = store.activeScript
  if (!active) return new Map()
  return validateScriptGraph(active, {
    variables: projectStore.activeProject?.globalVariables || [],
    sceneEntities: sceneStore.activeScene?.entities
  }).byNodeId
})

const portTooltip = reactive({ visible: false, text: '', x: 0, y: 0 })
const showPortTooltip = (event, text) => {
  if (isTouchMode.value || !text || !event?.target) return
  const rect = event.target.getBoundingClientRect()
  portTooltip.text = text
  portTooltip.x = rect.left + rect.width * 0.5
  portTooltip.y = rect.top
  portTooltip.visible = true
}
const hidePortTooltip = () => {
  portTooltip.visible = false
}

const {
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
  store,
  handleWheel, 
  startPan, 
  startDragNode, 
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
  handleGlobalMouseMove, 
  handleGlobalMouseUp, 
  onCanvasMouseDown, 
  onDrop,
  getEdgeData, 
  getPathD, 
  getModifierBadgeText, 
  getModifierBadgeWidth,
  GRID_SIZE,
  deleteSelectedNodes,
  fitView,
  connectPorts,
  handleKeyDown
} = useGraphEditor()

const { contextMenu, openMenu, openBackgroundMenu, closeMenu } = useNodeMenu()

// Multi-pointer tracking for touch pinch zoom + 2-finger pan
const activePointers = new Map()
let pinchState = null

const getPinchMetrics = () => {
  const pts = Array.from(activePointers.values())
  const p1 = pts[0]
  const p2 = pts[1]
  return {
    midX: (p1.x + p2.x) * 0.5,
    midY: (p1.y + p2.y) * 0.5,
    dist: Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1
  }
}

const handleCanvasPointerDown = (e) => {
  closeMenu()
  if (e.pointerType === 'touch') {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (activePointers.size === 2) {
      interaction.mode = null
      const m = getPinchMetrics()
      pinchState = {
        startDist: m.dist,
        startScale: camera.value.scale,
        lastMidX: m.midX,
        lastMidY: m.midY
      }
      return
    }
  }

  if (e.button === 1 || activeMobileTool.value === 'pan') {
    pendingPort.value = null
    startPan(e)
    return
  }

  if (e.button === 0) {
    pendingPort.value = null
    onCanvasMouseDown(e, { forceMarquee: activeMobileTool.value === 'marquee' })
  }
}

const handleNodeDragStart = (e, node) => {
  if (activeMobileTool.value === 'pan') {
    startPan(e)
    return
  }
  if (activeMobileTool.value === 'connect') return
  startDragNode(e, node)
}

const handleEdgePointerDown = (e, edge) => {
  if (activeMobileTool.value === 'pan') {
    startPan(e)
    return
  }
  startMoveEdge(e, edge)
}

const handlePortStart = (e, nodeId, portId, portType) => {
  if (activeMobileTool.value === 'pan') {
    startPan(e)
    return
  }
  if (activeMobileTool.value === 'connect' || (e.pointerType === 'touch' && mobilePrefs.tapToConnectPins)) {
    return
  }
  startConnect(e, nodeId, portId, portType)
}

const handlePortTap = (nodeId, portId, portType) => {
  if (activeMobileTool.value !== 'connect' && !(mobilePrefs.tapToConnectPins && (isPhoneDevice.value || showFloatingToolbar.value))) {
    return
  }
  if (!pendingPort.value) {
    pendingPort.value = { nodeId, portId, direction: portType }
    return
  }
  if (pendingPort.value.nodeId === nodeId && pendingPort.value.portId === portId) {
    pendingPort.value = null
    return
  }
  if (pendingPort.value.direction === portType) {
    pendingPort.value = { nodeId, portId, direction: portType }
    return
  }
  connectPorts(
    pendingPort.value.nodeId,
    pendingPort.value.portId,
    pendingPort.value.direction,
    nodeId,
    portId,
    portType
  )
  pendingPort.value = null
}

const handleGlobalPointerMove = (e) => {
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  if (activePointers.size === 2 && pinchState) {
    const r = getCachedRect() || { left: 0, top: 0 }
    const m = getPinchMetrics()
    const dx = m.midX - pinchState.lastMidX
    const dy = m.midY - pinchState.lastMidY
    pinchState.lastMidX = m.midX
    pinchState.lastMidY = m.midY

    const oldScale = localCamera.scale
    const nextScale = Math.max(0.25, Math.min(5.0, pinchState.startScale * (m.dist / pinchState.startDist)))
    const localX = m.midX - r.left
    const localY = m.midY - r.top
    const graphX = (localX - localCamera.x) / oldScale
    const graphY = (localY - localCamera.y) / oldScale

    setLocalCamera({
      scale: nextScale,
      x: localX - graphX * nextScale + dx,
      y: localY - graphY * nextScale + dy
    })
    return
  }
  handleGlobalMouseMove(e)
}

const handleGlobalPointerUp = (e) => {
  if (activePointers.has(e.pointerId)) {
    activePointers.delete(e.pointerId)
    if (activePointers.size < 2 && pinchState) {
      pinchState = null
      commitCamera()
    }
  }
  handleGlobalMouseUp(e)
}

const handleBackgroundContext = (event) => {
  const r = getCachedRect() || { left: 0, top: 0 }
  const graphX = Math.round(((event.clientX - r.left - localCamera.x) / localCamera.scale) / GRID_SIZE) * GRID_SIZE
  const graphY = Math.round(((event.clientY - r.top - localCamera.y) / localCamera.scale) / GRID_SIZE) * GRID_SIZE

  openBackgroundMenu(event, { x: graphX, y: graphY })
}

const handleGraphAddNode = () => {
  const r = getCachedRect() || { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
  const centerX = r.left + r.width * 0.5
  const centerY = r.top + r.height * 0.5
  const graphX = Math.round(((r.width * 0.5 - localCamera.x) / localCamera.scale) / GRID_SIZE) * GRID_SIZE
  const graphY = Math.round(((r.height * 0.5 - localCamera.y) / localCamera.scale) / GRID_SIZE) * GRID_SIZE
  openBackgroundMenu({ clientX: centerX, clientY: centerY }, { x: graphX, y: graphY })
}

const handleGraphDelete = () => {
  if (selectedEdgeId.value) {
    const edge = edges.value.find(e => e.id === selectedEdgeId.value)
    if (edge) {
      scriptHistory.recordRemoveEdge(edge)
      store.removeEdgeFromActive(edge.id)
      store.setSelectedEdge(null)
    }
    return
  }
  deleteSelectedNodes()
}

const worldLayerRef = ref(null)
const gridLayerRef = ref(null)
const cameraBadgeRef = ref(null)
let lastGridStep = 0
const GRID_OVERSCAN = 128

// Applies pan/zoom directly to DOM compositor layers with zero Vue re-render
const applyCameraTransform = (cam) => {
  const x = cam.x
  const y = cam.y
  const scale = cam.scale

  if (worldLayerRef.value) {
    if (interaction.mode !== null) {
      worldLayerRef.value.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`
    } else {
      worldLayerRef.value.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${scale})`
    }
  }

  if (gridLayerRef.value) {
    let step = GRID_SIZE * scale
    while (step < 10) step *= 2
    if (step !== lastGridStep) {
      lastGridStep = step
      gridLayerRef.value.style.backgroundSize = `${step}px ${step}px`
    }
    const ox = (((x + GRID_OVERSCAN) % step) + step) % step
    const oy = (((y + GRID_OVERSCAN) % step) + step) % step
    gridLayerRef.value.style.transform = `translate3d(${ox}px, ${oy}px, 0)`
  }

  if (cameraBadgeRef.value) {
    cameraBadgeRef.value.textContent = `X: ${x.toFixed(0)} Y: ${y.toFixed(0)} | Zoom: ${(scale * 100).toFixed(0)}%`
  }
}

const CULL_MARGIN = 450
const viewportSize = reactive({ width: 0, height: 0 })
let panelResizeObserver = null

const getCullBounds = () => {
  const scale = Math.max(0.05, camera.value.scale || 1)
  return {
    minX: (-camera.value.x / scale) - CULL_MARGIN,
    maxX: ((viewportSize.width - camera.value.x) / scale) + CULL_MARGIN,
    minY: (-camera.value.y / scale) - CULL_MARGIN,
    maxY: ((viewportSize.height - camera.value.y) / scale) + CULL_MARGIN
  }
}

const visibleNodes = computed(() => {
  const list = nodes.value
  if (list.length <= 30 || viewportSize.width <= 0 || viewportSize.height <= 0) {
    return list
  }
  const b = getCullBounds()
  const dx = interaction.mode === 'drag' ? (interaction.dragDelta.x || 0) : 0
  const dy = interaction.mode === 'drag' ? (interaction.dragDelta.y || 0) : 0
  const selectedSet = selectedNodeIdSet.value
  const out = []
  for (let i = 0; i < list.length; i++) {
    const n = list[i]
    if (
      selectedSet.has(n.id) ||
      selectedNodeId.value === n.id ||
      pendingPort.value?.nodeId === n.id ||
      interaction.activeId === n.id
    ) {
      out.push(n)
      continue
    }
    const nx = n.position.x + (selectedSet.has(n.id) ? dx : 0)
    const ny = n.position.y + (selectedSet.has(n.id) ? dy : 0)
    const nh = getNodeHeight ? getNodeHeight(n) : 140
    if (nx + 220 >= b.minX && nx <= b.maxX && ny + nh >= b.minY && ny <= b.maxY) {
      out.push(n)
    }
  }
  return out
})

const visibleEdges = computed(() => {
  const list = edges.value
  if (list.length <= 40 || viewportSize.width <= 0 || viewportSize.height <= 0) {
    return list
  }
  const visNodeIds = new Set()
  const vNodes = visibleNodes.value
  for (let i = 0; i < vNodes.length; i++) {
    visNodeIds.add(vNodes[i].id)
  }
  const b = getCullBounds()
  const out = []
  for (let i = 0; i < list.length; i++) {
    const e = list[i]
    if (selectedEdgeId.value === e.id || visNodeIds.has(e.source) || visNodeIds.has(e.target)) {
      out.push(e)
      continue
    }
    const src = nodeMap?.value?.get(e.source)
    const tgt = nodeMap?.value?.get(e.target)
    if (!src || !tgt) continue
    const minX = Math.min(src.position.x, tgt.position.x)
    const maxX = Math.max(src.position.x, tgt.position.x) + 220
    const minY = Math.min(src.position.y, tgt.position.y)
    const maxY = Math.max(src.position.y, tgt.position.y) + 140
    if (maxX >= b.minX && minX <= b.maxX && maxY >= b.minY && minY <= b.maxY) {
      out.push(e)
    }
  }
  return out
})

// Precompute path, center, badge metrics, and dim/stroke state once per visible edge
const renderedEdges = computed(() => {
  const list = visibleEdges.value
  const selEdge = selectedEdgeId.value
  const hovered = interaction.hoveredId
  const selSet = selectedNodeIdSet.value
  const multiSelect = selSet.size >= 2
  const relSet = relatedIdSet.value
  const dark = isDark.value
  const out = new Array(list.length)

  for (let i = 0; i < list.length; i++) {
    const edge = list[i]
    const data = getEdgeData(edge)
    const isSelected = selEdge === edge.id
    const isHovered = hovered === edge.id && !isSelected

    let isDimmed = false
    if (!isHovered && !isSelected) {
      if (multiSelect) {
        isDimmed = !(selSet.has(edge.source) && selSet.has(edge.target))
      } else if (relSet) {
        isDimmed = !relSet.has(edge.id)
      }
    }

    let strokeClass
    if (isSelected) {
      strokeClass = 'stroke-blue-500'
    } else if (isHovered) {
      strokeClass = dark ? 'stroke-white' : 'stroke-black'
    } else if (edge.sourceHandle && edge.sourceHandle.includes('exec')) {
      strokeClass = dark ? 'stroke-slate-400' : 'stroke-slate-500'
    } else {
      strokeClass = dark ? 'stroke-emerald-500' : 'stroke-emerald-600'
    }

    const mod = edge.modifier
    const hasBadge = Boolean(mod && mod.type && mod.type !== 'none')
    let badgeText = ''
    let badgeWidth = 28
    if (hasBadge) {
      badgeText = getModifierBadgeText(mod)
      badgeWidth = badgeText ? Math.max(28, badgeText.length * 6.5 + 12) : 28
    }

    out[i] = {
      edge,
      path: data.path,
      center: data.center,
      isSelected,
      isDimmed,
      strokeClass,
      hasBadge,
      badgeText,
      badgeWidth
    }
  }
  return out
})

watch(
  () => interaction.mode,
  (mode) => {
    if (mode === null) {
      applyCameraTransform(localCamera)
    }
  }
)

onMounted(() => {
  setVisibleNodesProvider(() => visibleNodes.value)
  setCameraVisualListener(applyCameraTransform)
  applyCameraTransform(localCamera)
  if (panelRef.value) {
    const rect = panelRef.value.getBoundingClientRect()
    updateCachedRect(rect)
    viewportSize.width = rect.width || 0
    viewportSize.height = rect.height || 0
    if (typeof ResizeObserver !== 'undefined') {
      panelResizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0]
        if (entry?.contentRect) {
          viewportSize.width = entry.contentRect.width || 0
          viewportSize.height = entry.contentRect.height || 0
          updateCachedRect(panelRef.value?.getBoundingClientRect())
        }
      })
      panelResizeObserver.observe(panelRef.value)
    }
  }
  window.addEventListener('pointermove', handleGlobalPointerMove)
  window.addEventListener('pointerup', handleGlobalPointerUp)
  window.addEventListener('pointercancel', handleGlobalPointerUp)
  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('lupis:graph-fit', fitView)
  window.addEventListener('lupis:graph-add-node', handleGraphAddNode)
  window.addEventListener('lupis:graph-delete', handleGraphDelete)
})

onBeforeUnmount(() => {
  cleanupGraphEditor()
  if (panelResizeObserver) {
    panelResizeObserver.disconnect()
    panelResizeObserver = null
  }
  activePointers.clear()
  pinchState = null
  window.removeEventListener('pointermove', handleGlobalPointerMove)
  window.removeEventListener('pointerup', handleGlobalPointerUp)
  window.removeEventListener('pointercancel', handleGlobalPointerUp)
  window.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('lupis:graph-fit', fitView)
  window.removeEventListener('lupis:graph-add-node', handleGraphAddNode)
  window.removeEventListener('lupis:graph-delete', handleGraphDelete)
})
</script>

<style scoped>
.gpu-layer {
  contain: layout style;
}

.gpu-layer.is-interacting {
  will-change: transform;
}

.graph-grid-layer {
  will-change: transform;
  contain: strict;
}

.is-interacting :deep(.node-container) {
  box-shadow: none !important;
  transition: none !important;
}
</style>