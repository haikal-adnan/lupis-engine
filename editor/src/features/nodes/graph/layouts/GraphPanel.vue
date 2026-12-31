<template>
  <div 
    ref="panelRef"
    data-testid="graph-canvas-panel"
    class="w-full h-full relative overflow-hidden font-sans select-none touch-none transition-colors duration-300"
    :class="[
      isDark ? 'bg-[#1e1e1e]' : 'bg-gray-50',
      interaction.mode === 'pan' || effectiveMobileTool === 'pan' ? 'cursor-grabbing' : 'cursor-default'
    ]"
    @pointerdown="handleCanvasPointerDown"
    @wheel.prevent="handleWheel"
    @contextmenu.prevent="handleBackgroundContext"
    @dragover.prevent 
    @drop="onDrop"
  >
    <div 
      v-show="!graphPrefs.hideGrid"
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
      <div class="absolute inset-0 pointer-events-none">
        <div
          v-for="frame in renderedGroups"
          :key="frame.group.id"
          data-testid="graph-group-frame"
          :data-group-id="frame.group.id"
          :data-collapsed="frame.isCollapsed ? 'true' : 'false'"
          :data-active="frame.isActive ? 'true' : 'false'"
          :data-selected="frame.isSelected ? 'true' : 'false'"
          class="absolute rounded-md border transition-opacity duration-150 ease-out"
          :class="[
            frame.isCollapsed ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none',
            frame.isSelected ? 'border-blue-500' : '',
            frame.isDimmed ? 'opacity-30' : 'opacity-100'
          ]"
          :style="{
            zIndex: frame.isActive ? 30 : 1,
            transform: `translate(${frame.bounds.x}px, ${frame.bounds.y}px)`,
            width: `${frame.bounds.w}px`,
            height: `${frame.bounds.h}px`,
            borderColor: frame.isSelected ? undefined : frame.borderColor,
            backgroundColor: frame.bgColor
          }"
          @pointerdown="frame.isCollapsed && handleGroupHeaderPointerDown($event, frame.group)"
          @dblclick.stop="frame.isCollapsed && toggleGroupCollapsed(frame.group)"
          @contextmenu="frame.isCollapsed && handleGroupContextMenu($event, frame.group)"
        >
          <div
            data-testid="graph-group-header"
            class="pointer-events-auto flex items-center justify-between gap-2 px-2.5 select-none cursor-grab active:cursor-grabbing"
            :class="[
              'rounded-t-md border-b',
              frame.isSelected ? 'border-blue-500' : ''
            ]"
            :style="{
              height: `${frame.bounds.headerHeight}px`,
              borderColor: frame.isSelected ? undefined : frame.borderColor,
              backgroundColor: frame.headerBgColor
            }"
            @pointerdown.stop="handleGroupHeaderPointerDown($event, frame.group)"
            @dblclick.stop="toggleGroupCollapsed(frame.group)"
            @contextmenu.prevent.stop="openGroupMenu($event, frame.group)"
          >
            <span
              class="text-[11px] font-medium truncate"
              :class="isDark ? 'text-zinc-200' : 'text-zinc-700'"
            >
              {{ frame.group.title }}
            </span>
            <div class="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                data-testid="graph-group-toggle"
                class="shrink-0 flex items-center justify-center rounded leading-none font-mono border-0 bg-transparent cursor-pointer"
                :class="[
                  largeTouchActive ? 'w-7 h-7 text-xs' : 'w-4 h-4 text-[11px]',
                  isDark ? 'text-zinc-300 hover:bg-white/10' : 'text-zinc-600 hover:bg-black/10'
                ]"
                :aria-label="frame.isCollapsed ? 'Expand group' : 'Collapse group'"
                @pointerdown.stop
                @click.stop="toggleGroupCollapsed(frame.group)"
              >
                {{ frame.isCollapsed ? '+' : '-' }}
              </button>
              <button
                v-if="largeTouchActive"
                type="button"
                data-testid="graph-group-menu-btn"
                aria-label="Group actions"
                class="shrink-0 w-7 h-7 -mr-1.5 flex items-center justify-center rounded border-0 bg-transparent cursor-pointer"
                :class="isDark ? 'text-zinc-300 hover:bg-white/10' : 'text-zinc-600 hover:bg-black/10'"
                @pointerdown.stop
                @click.stop="openGroupMenu($event, frame.group)"
              >
                <MoreVertical class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div
            v-if="frame.isCollapsed"
            class="px-2.5 py-1.5 text-[10px] font-mono select-none flex flex-col gap-0.5"
            :class="isDark ? 'text-zinc-400' : 'text-zinc-600'"
          >
            <div>{{ frame.bounds.memberCount }} node</div>
            <div
              v-for="trig in frame.bounds.triggers.slice(0, 4)"
              :key="trig"
              class="truncate"
              :class="isDark ? 'text-zinc-300' : 'text-zinc-700'"
            >
              {{ trig }}
            </div>
            <div v-if="frame.bounds.triggers.length > 4" class="opacity-70">
              +{{ frame.bounds.triggers.length - 4 }} more
            </div>
          </div>
        </div>
      </div>

      <svg class="absolute inset-0 w-full h-full overflow-visible pointer-events-none z-10">
        <g v-for="item in baseEdges" :key="item.edge.id">
          <path 
            v-if="!item.isCollapsedProxy"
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
            :stroke-width="item.isCollapsedProxy ? 1.5 : 2.5"
            :stroke-dasharray="item.isCollapsedProxy ? '4,3' : undefined"
            fill="none"
            class="pointer-events-none transition-opacity duration-150 ease-out"
            :class="[
              item.strokeClass,
              item.isDimmed ? 'opacity-20' : 'opacity-100'
            ]"
          />

          <g 
            v-if="item.hasBadge && !item.isCollapsedProxy" 
            :transform="`translate(${item.center.x}, ${item.center.y})`"
            class="pointer-events-none select-none transition-opacity duration-150 ease-out"
            :class="item.isDimmed ? 'opacity-20' : 'opacity-100'"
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
      </svg>

      <svg
        v-if="raisedEdges.length > 0"
        class="absolute inset-0 w-full h-full overflow-visible pointer-events-none z-[35]"
      >
        <g v-for="item in raisedEdges" :key="item.edge.id">
          <path 
            v-if="!item.isCollapsedProxy"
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
            :stroke-width="item.isCollapsedProxy ? 1.5 : 2.5"
            :stroke-dasharray="item.isCollapsedProxy ? '4,3' : undefined"
            fill="none"
            class="pointer-events-none transition-opacity duration-150 ease-out"
            :class="[
              item.strokeClass,
              item.isDimmed ? 'opacity-20' : 'opacity-100'
            ]"
          />

          <g 
            v-if="item.hasBadge && !item.isCollapsedProxy" 
            :transform="`translate(${item.center.x}, ${item.center.y})`"
            class="pointer-events-none select-none transition-opacity duration-150 ease-out"
            :class="item.isDimmed ? 'opacity-20' : 'opacity-100'"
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
      </svg>

      <svg
        v-if="(interaction.mode === 'connect' && interaction.tempParams) || marqueeBox"
        class="absolute inset-0 w-full h-full overflow-visible pointer-events-none z-[60]"
      >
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

      <div class="relative pointer-events-auto">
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
          :is-selected="!selectedGroupMemberIdSet.has(node.id) && (selectedNodeIdSet.has(node.id) || selectedNodeId === node.id)"
          :is-raised="activeGroupNodeIdSet.has(node.id)"
          :is-dimmed="!graphPrefs.muteSelectionDimming && relatedIdSet ? !relatedIdSet.has(node.id) : false" 
          :is-dragging="interaction.mode === 'drag' && selectedNodeIdSet.has(node.id)"
          :pending-port="pendingPort"
          :connect-mode="effectiveMobileTool === 'connect'"
          :is-port-compatible="isTypeCompatible"
          :large-touch="largeTouchActive"
          :is-exec-in-connected="connectedInputPortSet.has(`${node.id}:execIn`)"
          :variable-name-map="variableNameMap"
          :validation-issues="graphPrefs.hideValidationBadges ? EMPTY_ISSUES : (validationByNodeId.get(node.id) || EMPTY_ISSUES)"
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

    <div
      v-if="pendingPort"
      data-testid="graph-pending-connect-bar"
      class="absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-background/95 shadow-sm text-xs max-w-[calc(100%-24px)]"
      @pointerdown.stop
    >
      <span class="font-mono text-[11px] text-foreground truncate">
        Connecting: {{ pendingPortLabel }}
      </span>
      <button
        type="button"
        data-testid="graph-pending-connect-cancel"
        class="shrink-0 px-2 py-0.5 rounded border border-border text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
        @click="cancelPendingPort"
      >
        Cancel
      </button>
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
import { MoreVertical } from 'lucide-vue-next'
import { BaseContextMenu } from "@components/components.js";
import { useGraphEditor, useNodeMenu, useGraphPreferences, GraphNode, computeGroupBounds, computeCollapsedCardBounds } from '@nodes/nodes.js'
import { useTheme, useMobileEditor, usePopAlert } from '@composables/composables.js';
import { useScriptHistory } from '@historys/historys.js';
import { useProjectStore } from '@projects/projects.js';
import { useSceneStore } from '@scenes/scenes.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { validateScriptGraph } from '@core/Script/ScriptValidator.js';

const { isDark } = useTheme()
const { showPop } = usePopAlert()
const { graphPrefs } = useGraphPreferences()
const EMPTY_ISSUES = []
const { mobilePrefs, activeMobileTool, isPhoneDevice, showFloatingToolbar } = useMobileEditor()
const scriptHistory = useScriptHistory()
const projectStore = useProjectStore()
const sceneStore = useSceneStore()
const workspaceStore = useWorkspaceStore()

const largeTouchActive = computed(() => Boolean(mobilePrefs.largeTouchHandles && (isPhoneDevice.value || showFloatingToolbar.value)))
const isTouchMode = computed(() => Boolean(isPhoneDevice.value || showFloatingToolbar.value))
const effectiveMobileTool = computed(() => showFloatingToolbar.value ? activeMobileTool.value : null)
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
  handleGlobalMouseMove, 
  handleGlobalMouseUp, 
  onCanvasMouseDown, 
  onDrop,
  getEdgeData, 
  getPortPos,
  getPathD, 
  getModifierBadgeText, 
  getModifierBadgeWidth,
  GRID_SIZE,
  copySelectedNodes,
  cutSelectedNodes,
  pasteNodes,
  deleteSelectedNodes,
  fitView,
  connectPorts,
  isTypeCompatible,
  handleKeyDown
} = useGraphEditor()

const { contextMenu, openMenu, openGroupMenu, openBackgroundMenu, closeMenu } = useNodeMenu({
  copySelectedNodes,
  cutSelectedNodes,
  pasteNodes
})

const hiddenNodeIdSet = computed(() => {
  const groups = store.activeScript?.groups
  const set = new Set()
  if (!Array.isArray(groups)) return set
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    if (!g?.collapsed || !Array.isArray(g.nodeIds)) continue
    for (let j = 0; j < g.nodeIds.length; j++) {
      set.add(g.nodeIds[j])
    }
  }
  return set
})

const activeGroupInfo = computed(() => {
  const sel = selectedNodeIdSet.value
  const groupIds = new Set()
  const nodeIds = new Set()
  if (sel.size === 0) return { groupIds, nodeIds }
  const groups = store.activeScript?.groups
  if (!Array.isArray(groups)) return { groupIds, nodeIds }
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    if (!Array.isArray(g?.nodeIds)) continue
    if (g.nodeIds.some(id => sel.has(id))) {
      groupIds.add(g.id)
      for (let j = 0; j < g.nodeIds.length; j++) {
        nodeIds.add(g.nodeIds[j])
      }
    }
  }
  return { groupIds, nodeIds }
})

const activeGroupNodeIdSet = computed(() => activeGroupInfo.value.nodeIds)

const selectedGroupMemberIdSet = computed(() => {
  const set = new Set()
  const selGroups = store.selectedGroupIds
  const groups = store.activeScript?.groups
  if (!Array.isArray(selGroups) || selGroups.length === 0 || !Array.isArray(groups)) {
    return set
  }
  const selGroupSet = new Set(selGroups)
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i]
    if (!selGroupSet.has(g.id) || !Array.isArray(g.nodeIds)) continue
    for (let j = 0; j < g.nodeIds.length; j++) {
      set.add(g.nodeIds[j])
    }
  }
  return set
})

const renderedGroups = computed(() => {
  const groups = store.activeScript?.groups
  if (!Array.isArray(groups) || groups.length === 0) return []
  const map = nodeMap.value
  const isDragging = interaction.mode === 'drag'
  const dark = isDark.value
  const activeIds = activeGroupInfo.value.groupIds
  const selGroupSet = new Set(store.selectedGroupIds || [])
  const dragOpts = {
    getNodeHeight,
    dragDelta: isDragging ? interaction.dragDelta : null,
    selectedNodeIdSet: isDragging ? selectedNodeIdSet.value : null
  }
  const hideOpenGroups = graphPrefs.hideGroups
  const relSet = relatedIdSet.value
  const muteDimming = graphPrefs.muteSelectionDimming
  const out = []

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i]
    const isCollapsed = Boolean(group.collapsed)
    if (hideOpenGroups && !isCollapsed) continue
    const bounds = isCollapsed
      ? computeCollapsedCardBounds(group, map, dragOpts)
      : computeGroupBounds(group, map, dragOpts)
    if (!bounds) continue
    const baseColor = group.color || '#52525b'
    const isActive = activeIds.has(group.id)
    const memberIds = Array.isArray(group.nodeIds) ? group.nodeIds.filter(id => map.has(id)) : []
    const isSelected = selGroupSet.has(group.id) || isActive
    const isDimmed = Boolean(
      !muteDimming &&
      relSet &&
      !isActive &&
      !memberIds.some(id => relSet.has(id))
    )
    out.push({
      group,
      bounds,
      isCollapsed,
      isActive,
      isSelected,
      isDimmed,
      borderColor: `${baseColor}${isActive ? (dark ? '99' : '88') : (dark ? '66' : '55')}`,
      bgColor: isCollapsed
        ? (dark ? 'rgba(39, 39, 42, 0.96)' : 'rgba(250, 250, 250, 0.96)')
        : isActive
          ? (dark ? 'rgba(32, 32, 35, 0.96)' : 'rgba(249, 250, 251, 0.96)')
          : `${baseColor}${dark ? '14' : '0c'}`,
      headerBgColor: `${baseColor}${dark ? '26' : '1a'}`
    })
  }
  return out
})

const collapsedFrameByNodeId = computed(() => {
  const map = new Map()
  const frames = renderedGroups.value
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i]
    if (!f.isCollapsed || !Array.isArray(f.group.nodeIds)) continue
    for (let j = 0; j < f.group.nodeIds.length; j++) {
      map.set(f.group.nodeIds[j], f)
    }
  }
  return map
})

const handleGroupContextMenu = (e, group) => {
  e.preventDefault()
  e.stopPropagation()
  openGroupMenu(e, group)
}

const toggleGroupCollapsed = (group) => {
  const prev = Boolean(group.collapsed)
  const next = !prev
  store.updateGroupInActive(group.id, { collapsed: next })
  scriptHistory.recordUpdateGroup(group.id, { collapsed: prev }, { collapsed: next })
  if (!next && Array.isArray(group.nodeIds) && group.nodeIds.length > 0) {
    const map = nodeMap.value
    const memberIds = group.nodeIds.filter(id => map.has(id))
    if (memberIds.length > 0) {
      store.setSelectedNodes(memberIds)
      store.setSelectedGroupIds([group.id])
    }
  }
}

const handleGroupHeaderPointerDown = (e, group) => {
  if (effectiveMobileTool.value === 'pan') {
    startPan(e)
    return
  }
  if (effectiveMobileTool.value === 'connect') return
  if (e.button === 0) {
    startDragGroupHeader(e, group)
  }
}

// Multi-pointer tracking for touch pinch zoom + 2-finger pan
const activePointers = new Map()
let pinchState = null
const PORT_DRAG_THRESHOLD = 6
let pendingPortDrag = null
let canvasTapPendingClear = null
let suppressNextPortClick = false
let suppressClickTimer = null

const clearSuppressClick = () => {
  suppressNextPortClick = false
  if (suppressClickTimer) {
    clearTimeout(suppressClickTimer)
    suppressClickTimer = null
  }
}

const scheduleClearSuppressClick = () => {
  if (suppressClickTimer) clearTimeout(suppressClickTimer)
  suppressClickTimer = setTimeout(() => {
    suppressNextPortClick = false
    suppressClickTimer = null
  }, 350)
}

const getPortById = (nodeId, portId, direction) => {
  const node = nodeMap.value.get(nodeId)
  if (!node) return null
  const list = direction === 'output' ? node.outputs : node.inputs
  return list?.find(p => p.id === portId) || null
}

const pendingPortLabel = computed(() => {
  const p = pendingPort.value
  if (!p) return ''
  const node = nodeMap.value.get(p.nodeId)
  const port = getPortById(p.nodeId, p.portId, p.direction)
  const nodeTitle = node?.settings?.headerTitle || node?.type || 'Node'
  const portTitle = port?.label || p.portId
  return `${nodeTitle}.${portTitle}`
})

const cancelPendingPort = () => {
  pendingPort.value = null
  pendingPortDrag = null
}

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
    if (activePointers.size >= 2) {
      interaction.mode = null
      pendingPortDrag = null
      if (canvasTapPendingClear) canvasTapPendingClear.cancelled = true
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

  if (e.button === 1 || effectiveMobileTool.value === 'pan') {
    startPan(e)
    return
  }

  if (e.button === 0) {
    if (pendingPort.value && effectiveMobileTool.value !== 'connect') {
      if (e.pointerType === 'touch') {
        canvasTapPendingClear = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          cancelled: false
        }
      } else {
        pendingPort.value = null
      }
    }
    onCanvasMouseDown(e, { forceMarquee: effectiveMobileTool.value === 'marquee' })
  }
}

const handleNodeDragStart = (e, node) => {
  if (effectiveMobileTool.value === 'pan') {
    startPan(e)
    return
  }
  if (effectiveMobileTool.value === 'connect') return
  startDragNode(e, node)
}

const handleEdgePointerDown = (e, edge) => {
  if (effectiveMobileTool.value === 'pan') {
    startPan(e)
    return
  }
  startMoveEdge(e, edge)
}

const handlePortStart = (e, nodeId, portId, portType) => {
  clearSuppressClick()
  if (effectiveMobileTool.value === 'pan') {
    startPan(e)
    return
  }
  const port = getPortById(nodeId, portId, portType)
  if (port && port.enabled === false) return

  const useTapMode = effectiveMobileTool.value === 'connect' || (e.pointerType === 'touch' && mobilePrefs.tapToConnectPins)
  if (useTapMode) {
    pendingPortDrag = {
      pointerId: e.pointerId,
      nodeId,
      portId,
      direction: portType,
      startX: e.clientX,
      startY: e.clientY,
      started: false
    }
    return
  }
  startConnect(e, nodeId, portId, portType)
}

const handlePortTap = (nodeId, portId, portType) => {
  if (suppressNextPortClick) {
    clearSuppressClick()
    return
  }
  if (effectiveMobileTool.value === 'pan') return
  if (effectiveMobileTool.value !== 'connect' && !(mobilePrefs.tapToConnectPins && (isPhoneDevice.value || showFloatingToolbar.value))) {
    return
  }
  const port = getPortById(nodeId, portId, portType)
  if (!port || port.enabled === false) return

  if (!pendingPort.value) {
    pendingPort.value = { nodeId, portId, direction: portType, dataType: port.dataType || 'any' }
    return
  }
  if (pendingPort.value.nodeId === nodeId && pendingPort.value.portId === portId) {
    pendingPort.value = null
    return
  }
  if (pendingPort.value.direction === portType) {
    pendingPort.value = { nodeId, portId, direction: portType, dataType: port.dataType || 'any' }
    return
  }
  if (pendingPort.value.nodeId === nodeId) {
    showPop({
      title: 'Connection Failed',
      message: 'Cannot connect a node to itself.',
      type: 'warning',
      duration: 2000
    })
    return
  }
  const ok = connectPorts(
    pendingPort.value.nodeId,
    pendingPort.value.portId,
    pendingPort.value.direction,
    nodeId,
    portId,
    portType
  )
  if (ok) {
    pendingPort.value = null
  }
}

const handleGlobalPointerMove = (e) => {
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  if (canvasTapPendingClear && !canvasTapPendingClear.cancelled && e.pointerId === canvasTapPendingClear.pointerId) {
    if (Math.hypot(e.clientX - canvasTapPendingClear.startX, e.clientY - canvasTapPendingClear.startY) > PORT_DRAG_THRESHOLD) {
      canvasTapPendingClear.cancelled = true
    }
  }
  if (activePointers.size >= 2 && pinchState) {
    pendingPortDrag = null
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
  if (pendingPortDrag && !pendingPortDrag.started && e.pointerId === pendingPortDrag.pointerId) {
    const dist = Math.hypot(e.clientX - pendingPortDrag.startX, e.clientY - pendingPortDrag.startY)
    if (dist > PORT_DRAG_THRESHOLD) {
      pendingPortDrag.started = true
      pendingPort.value = null
      suppressNextPortClick = true
      startConnect(
        { button: 0, clientX: pendingPortDrag.startX, clientY: pendingPortDrag.startY },
        pendingPortDrag.nodeId,
        pendingPortDrag.portId,
        pendingPortDrag.direction
      )
    }
  }
  handleGlobalMouseMove(e)
}

const handleGlobalPointerUp = (e) => {
  if (canvasTapPendingClear && e.pointerId === canvasTapPendingClear.pointerId) {
    const shouldClear = !canvasTapPendingClear.cancelled && pendingPort.value && effectiveMobileTool.value !== 'connect' && effectiveMobileTool.value !== 'pan'
    canvasTapPendingClear = null
    if (shouldClear) {
      pendingPort.value = null
    }
  }
  if (pendingPortDrag && e.pointerId === pendingPortDrag.pointerId) {
    const wasStarted = pendingPortDrag.started
    pendingPortDrag = null
    if (wasStarted) {
      scheduleClearSuppressClick()
    }
  }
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
let needsCenterOrigin = false

const centerOrigin = (rect = null) => {
  const r = rect || panelRef.value?.getBoundingClientRect() || getCachedRect()
  if (!r || r.width <= 0 || r.height <= 0) return false
  store.updateCamera({
    x: Math.round(r.width * 0.5),
    y: Math.round(r.height * 0.5),
    scale: 1
  })
  return true
}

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
  const hidden = hiddenNodeIdSet.value
  const useCull = list.length > 30 && viewportSize.width > 0 && viewportSize.height > 0
  if (!useCull && hidden.size === 0) {
    return list
  }
  const b = useCull ? getCullBounds() : null
  const dx = interaction.mode === 'drag' ? (interaction.dragDelta.x || 0) : 0
  const dy = interaction.mode === 'drag' ? (interaction.dragDelta.y || 0) : 0
  const selectedSet = selectedNodeIdSet.value
  const out = []
  for (let i = 0; i < list.length; i++) {
    const n = list[i]
    if (hidden.has(n.id)) continue
    if (!useCull) {
      out.push(n)
      continue
    }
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
  const collapsedMap = collapsedFrameByNodeId.value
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
    if (
      selectedEdgeId.value === e.id ||
      visNodeIds.has(e.source) ||
      visNodeIds.has(e.target) ||
      collapsedMap.has(e.source) ||
      collapsedMap.has(e.target)
    ) {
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
  if (graphPrefs.hideWires) return []
  const list = visibleEdges.value
  const selEdge = selectedEdgeId.value
  const hovered = interaction.hoveredId
  const selSet = selectedNodeIdSet.value
  const multiSelect = selSet.size >= 2
  const relSet = relatedIdSet.value
  const dark = isDark.value
  const hideBadges = graphPrefs.hideWireBadges
  const muteDimming = graphPrefs.muteSelectionDimming
  const collapsedMap = collapsedFrameByNodeId.value
  const hasSelectedGroup = renderedGroups.value.some(f => f.isSelected)
  const out = []

  for (let i = 0; i < list.length; i++) {
    const edge = list[i]
    const srcFrame = collapsedMap.get(edge.source)
    const tgtFrame = collapsedMap.get(edge.target)

    if (srcFrame && tgtFrame && srcFrame.group.id === tgtFrame.group.id) {
      continue
    }

    if (srcFrame || tgtFrame) {
      const p1 = srcFrame
        ? { x: srcFrame.bounds.x + srcFrame.bounds.w, y: srcFrame.bounds.y + srcFrame.bounds.h * 0.5 }
        : getPortPos(edge.source, edge.sourceHandle, 'output')
      const p2 = tgtFrame
        ? { x: tgtFrame.bounds.x, y: tgtFrame.bounds.y + tgtFrame.bounds.h * 0.5 }
        : getPortPos(edge.target, edge.targetHandle, 'input')
      if (!p1 || !p2) continue
      out.push({
        edge,
        path: getPathD(p1, p2),
        center: { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 },
        isSelected: false,
        isDimmed: Boolean(!muteDimming && relSet && !relSet.has(edge.id)),
        isCollapsedProxy: true,
        strokeClass: dark ? 'stroke-zinc-500' : 'stroke-zinc-400',
        hasBadge: false,
        badgeText: '',
        badgeWidth: 28
      })
      continue
    }

    const data = getEdgeData(edge)
    const isSelected = selEdge === edge.id
    const isHovered = hovered === edge.id && !isSelected

    let isDimmed = false
    if (!muteDimming && !isHovered && !isSelected) {
      if (multiSelect && !hasSelectedGroup) {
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
    const hasBadge = !hideBadges && Boolean(mod && mod.type && mod.type !== 'none')
    let badgeText = ''
    let badgeWidth = 28
    if (hasBadge) {
      badgeText = getModifierBadgeText(mod)
      badgeWidth = badgeText ? Math.max(28, badgeText.length * 6.5 + 12) : 28
    }

    out.push({
      edge,
      path: data.path,
      center: data.center,
      isSelected,
      isDimmed,
      isCollapsedProxy: false,
      strokeClass,
      hasBadge,
      badgeText,
      badgeWidth
    })
  }
  return out
})

const splitEdges = computed(() => {
  const list = renderedEdges.value
  const raisedNodes = activeGroupNodeIdSet.value
  if (raisedNodes.size === 0) {
    return { base: list, raised: [] }
  }
  const base = []
  const raised = []
  for (let i = 0; i < list.length; i++) {
    const item = list[i]
    if (
      !item.isCollapsedProxy &&
      raisedNodes.has(item.edge.source) &&
      raisedNodes.has(item.edge.target)
    ) {
      raised.push(item)
    } else {
      base.push(item)
    }
  }
  return { base, raised }
})

const baseEdges = computed(() => splitEdges.value.base)
const raisedEdges = computed(() => splitEdges.value.raised)

watch(
  () => interaction.mode,
  (mode) => {
    if (mode === null) {
      applyCameraTransform(localCamera)
    }
  }
)

const onKeyDown = (e) => {
  if (workspaceStore.activeTab?.type !== 'diagram') return
  if (e.key === 'Escape' && pendingPort.value) {
    cancelPendingPort()
    e.preventDefault()
    return
  }
  handleKeyDown(e)
}

watch(
  () => store.activeScript?.id,
  (nextId, prevId) => {
    if (!nextId || nextId === prevId) return
    const rect = panelRef.value?.getBoundingClientRect() || getCachedRect()
    if (!centerOrigin(rect)) {
      needsCenterOrigin = true
    } else {
      needsCenterOrigin = false
    }
  }
)

onMounted(() => {
  setVisibleNodesProvider(() => visibleNodes.value)
  setCameraVisualListener(applyCameraTransform)
  const hasDefaultOrigin = localCamera.x === 0 && localCamera.y === 0 && localCamera.scale === 1
  if (panelRef.value) {
    const rect = panelRef.value.getBoundingClientRect()
    updateCachedRect(rect)
    viewportSize.width = rect.width || 0
    viewportSize.height = rect.height || 0
    if (hasDefaultOrigin && !centerOrigin(rect)) {
      needsCenterOrigin = true
    }
    if (typeof ResizeObserver !== 'undefined') {
      panelResizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0]
        if (entry?.contentRect) {
          viewportSize.width = entry.contentRect.width || 0
          viewportSize.height = entry.contentRect.height || 0
          const nextRect = panelRef.value?.getBoundingClientRect()
          updateCachedRect(nextRect)
          if (needsCenterOrigin && viewportSize.width > 0 && viewportSize.height > 0) {
            needsCenterOrigin = false
            centerOrigin(nextRect || entry.contentRect)
          }
        }
      })
      panelResizeObserver.observe(panelRef.value)
    }
  }
  applyCameraTransform(localCamera)
  window.addEventListener('pointermove', handleGlobalPointerMove)
  window.addEventListener('pointerup', handleGlobalPointerUp)
  window.addEventListener('pointercancel', handleGlobalPointerUp)
  window.addEventListener('keydown', onKeyDown)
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
  pendingPortDrag = null
  canvasTapPendingClear = null
  clearSuppressClick()
  window.removeEventListener('pointermove', handleGlobalPointerMove)
  window.removeEventListener('pointerup', handleGlobalPointerUp)
  window.removeEventListener('pointercancel', handleGlobalPointerUp)
  window.removeEventListener('keydown', onKeyDown)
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