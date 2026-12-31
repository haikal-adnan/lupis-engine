<template>
  <div class="select-none font-sans relative min-w-full w-full" data-testid="hierarchy-node-root">
    <div
      v-if="!isTouchDevice"
      ref="dragGhostRef"
      class="fixed -top-[9999px] bg-foreground text-background px-2 py-1 rounded text-xs font-bold z-50 shadow-md border border-border"
    >
      {{ node.scriptId }}
    </div>

    <div
      v-if="flat && depth > 0"
      v-for="lvl in depth"
      :key="lvl"
      class="absolute top-0 bottom-0 w-[1px] z-0 pointer-events-none bg-zinc-300 dark:bg-zinc-700"
      :style="{ left: `${((lvl - 1) * 16) + 18}px` }"
    ></div>

    <div
      v-show="isDragOver && dragPosition === 'top'"
      class="absolute z-[100] h-[2px] bg-blue-500 pointer-events-none -top-[1px]"
      :style="{ left: `${indentation}px`, width: `calc(100% - ${indentation}px)` }"
    >
      <div class="absolute -left-[3px] -top-[2px] w-[6px] h-[6px] rounded-full border-2 border-blue-500 bg-background"></div>
    </div>

    <div
      class="group/node relative flex items-center w-full min-w-full border border-transparent py-0.5 pr-1 text-xs cursor-default transition-none whitespace-nowrap"
      data-testid="hierarchy-node"
      :data-node-id="node.id"
      :data-node-name="node.scriptId"
      :data-node-script-id="node.scriptId"
      :data-node-type="node.type"
      :data-parent-id="node.parentId || null"
      :data-prefab="isPrefab ? 'true' : 'false'"
      :data-locked="locked ? 'true' : 'false'"
      :data-visible="visible ? 'true' : 'false'"
      :aria-selected="isSelected ? 'true' : 'false'"
      :aria-disabled="isInactive || isDisabledInMode ? 'true' : 'false'"
      :class="[
        isSelected
          ? 'bg-blue-600/15 text-foreground dark:bg-blue-600/20 dark:text-white'
          : (isDisabledInMode
            ? 'text-muted-foreground opacity-40 cursor-not-allowed'
            : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'),
        isDragOver && dragPosition === 'inside'
          ? 'ring-2 ring-blue-500 ring-inset z-10'
          : ''
      ]"
      :style="{ paddingLeft: `${indentation}px` }"
      @click.stop="handleSelect($event)"
      @contextmenu.prevent="handleContextMenu"
      :draggable="!isDisabledInMode"
      @dragstart="onDragStart"
      @dragenter.prevent.stop="onDragOver"
      @dragover.prevent.stop="onDragOver"
      @dragleave="onDragLeave"
      @drop.prevent.stop="onDrop"
    >
      <button
        type="button"
        class="w-4 h-5 flex items-center justify-center -ml-1 mr-0.5 shrink-0 cursor-pointer hover:bg-muted rounded border-none bg-transparent p-0"
        data-testid="hierarchy-node-toggle"
        :aria-label="isOpen ? 'Collapse node' : 'Expand node'"
        @click.stop="toggle"
        @mousedown.stop
      >
        <component
          :is="isOpenState ? ChevronDown : ChevronRight"
          class="w-3 h-3 transition-transform pointer-events-none"
          :class="[
            (!hasChildren && node.type !== 'layer') ? 'opacity-0' : 'opacity-70',
            isSelected ? 'text-foreground dark:text-white' : 'text-muted-foreground'
          ]"
        />
      </button>

      <component
        :is="getIcon"
        class="w-3.5 h-3.5 mr-2 shrink-0 pointer-events-none"
        :class="[
            isSelected ? 'text-foreground dark:text-white' : '',
            node.type === 'layer' ? 'text-blue-500' : 
            (isPrefab && !isSelected ? 'text-sky-400' : 'opacity-70')
        ]"
      />

      <span 
        class="py-1 pointer-events-none mr-2 flex-grow flex items-center gap-2 whitespace-nowrap" 
        :class="{ 
            'font-bold': node.type === 'layer',
            'text-sky-400 font-medium': isPrefab && !isSelected,
            'opacity-50': !visible || isInactive 
        }"
      >
        <span class="whitespace-nowrap">{{ node.scriptId }}</span>
        
        <span 
          v-if="node.zIndex !== undefined && node.zIndex !== null" 
          class="text-[9px] bg-muted px-1 rounded text-muted-foreground font-mono min-w-[14px] text-center"
          title="Z-Index Layer"
          data-z-index
        >
          {{ node.zIndex }}
        </span>
      </span>

      <div 
        v-if="!isDisabledInMode"
        class="sticky right-1 ml-auto shrink-0 flex items-center gap-0.5 z-20 px-1 py-0.5 rounded"
        :class="[
          (locked || !visible || isSelected)
            ? 'opacity-100 pointer-events-auto' 
            : 'opacity-0 pointer-events-none group-hover/node:opacity-100 group-hover/node:pointer-events-auto',
          isSelected 
            ? 'bg-blue-100 text-foreground dark:bg-[#1e293b] dark:text-white' 
            : 'bg-background group-hover/node:bg-muted'
        ]"
      >
        <button
          type="button"
          class="w-5 h-5 flex items-center justify-center p-0.5 rounded hover:bg-muted cursor-pointer border-none bg-transparent"
          :class="isSelected ? 'opacity-100 text-foreground dark:text-white' : 'opacity-0 group-hover/node:opacity-100 text-muted-foreground hover:text-foreground'"
          data-testid="hierarchy-node-actions-btn"
          aria-label="Node actions"
          title="Actions"
          @click.stop="openMobileActionMenu"
        >
          <MoreVertical class="w-3.5 h-3.5" />
        </button>
        <button 
          type="button"
          class="w-5 h-5 flex items-center justify-center p-0.5 rounded hover:bg-muted cursor-pointer border-none bg-transparent" 
          :class="(locked || isSelected) ? 'opacity-100' : 'opacity-0 group-hover/node:opacity-100'"
          data-testid="hierarchy-node-lock-button"
          :aria-label="locked ? 'Unlock node' : 'Lock node'"
          :title="locked ? 'Unlock node' : 'Lock node'"
          @click.stop="toggleLock"
        >
            <Lock v-if="locked" class="w-3 h-3 text-amber-500" />
            <Unlock v-else class="w-3 h-3 text-muted-foreground opacity-50 hover:opacity-100" />
        </button>
        <button 
          type="button"
          class="w-5 h-5 flex items-center justify-center p-0.5 rounded hover:bg-muted cursor-pointer border-none bg-transparent" 
          :class="(!visible || isSelected) ? 'opacity-100' : 'opacity-0 group-hover/node:opacity-100'"
          data-testid="hierarchy-node-visibility-button"
          :aria-label="visible ? 'Hide node' : 'Show node'"
          :title="visible ? 'Hide node' : 'Show node'"
          @click.stop="toggleVisibility"
        >
            <EyeOff v-if="!visible" class="w-3.5 h-3.5 text-amber-500/80" />
            <Eye v-else class="w-3.5 h-3.5 text-muted-foreground opacity-50 hover:opacity-100" />
        </button>
      </div>
    </div>

    <div
      v-show="isDragOver && dragPosition === 'bottom'"
      class="absolute z-[100] h-[2px] bg-blue-500 pointer-events-none -bottom-[1px]"
      :style="{ left: `${indentation}px`, width: `calc(100% - ${indentation}px)` }"
    >
      <div class="absolute -left-[3px] -top-[2px] w-[6px] h-[6px] rounded-full border-2 border-blue-500 bg-background"></div>
    </div>

    <div v-if="!flat && isOpen" class="relative">
      <div
        v-if="hasChildren"
        class="absolute top-0 bottom-0 w-[1px] z-0 pointer-events-none"
        :class="isSelected ? 'bg-foreground/20 dark:bg-white/30' : 'bg-zinc-300 dark:bg-zinc-700'"
        :style="{ left: `${indentation + 6}px` }"
      ></div>

      <template v-if="hasChildren">
        <SceneNode
          v-for="child in sortedChildren"
          :key="child.id"
          :node="child"
          :depth="depth + 1"
          :selected-ids="selectedIds"
          :selected-id-set="selectedIdSet"
          :tilemap-only="tilemapOnly"
          @select="$emit('select',$event)"
          @contextmenu="(p) => $emit('contextmenu', p)"
          @node-drop="(p) => $emit('node-drop', p)"
        />
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import {
  ChevronRight, ChevronDown, Layers, Folder, FolderOpen, Cuboid,
  Type, Image, Box, Lock, Unlock, Eye, EyeOff, FileCode, MoreVertical
} from 'lucide-vue-next'
import { useSceneStore, useNodeDragDrop, useEntityActions, useLayerActions } from '@scenes/scenes.js';

defineOptions({ name: 'SceneNode' })

const props = defineProps({
  node: { type: Object, required: true },
  depth: { type: Number, default: 0 },
  selectedIds: { type: Array, default: () => [] },
  selectedIdSet: { type: Object, default: null },
  flat: { type: Boolean, default: false },
  flatIsOpen: { type: Boolean, default: true },
  flatHasChildren: { type: Boolean, default: false },
  tilemapOnly: { type: Boolean, default: false }
})

const emit = defineEmits(['select', 'contextmenu', 'node-drop', 'toggle'])
const sceneStore = useSceneStore()
const { updateEntityProp } = useEntityActions()
const { updateLayerProp } = useLayerActions()

const isTouchDevice = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)')?.matches)
const isOpen = ref(true)
const isOpenState = computed(() => (props.flat ? props.flatIsOpen : isOpen.value))

const isLayer = computed(() => props.node.type === 'layer')

const isPrefab = computed(() => !!props.node.prefabId)
const isSelectableInMode = computed(() => isLayer.value || (!isPrefab.value && Boolean(props.node.hasTilemap)))
const isDisabledInMode = computed(() => props.tilemapOnly && !isSelectableInMode.value)

const sortedChildren = computed(() => {
  if (props.flat || !props.node.children) return []
  return [...props.node.children].sort((a, b) => {
    const zA = a.zIndex ?? 0
    const zB = b.zIndex ?? 0
    if (zA !== zB) return zA - zB
    
    const oA = a.orderIndex ?? 0
    const oB = b.orderIndex ?? 0
    if (oA !== oB) return oA - oB

    const idA = a.id || ""
    const idB = b.id || ""
    return idA < idB ? -1 : (idA > idB ? 1 : 0)
  })
})

const indentation = computed(() => (props.depth * 16) + 12)
const isSelected = computed(() => (
  props.selectedIdSet
    ? props.selectedIdSet.has(String(props.node.id))
    : props.selectedIds.some(id => String(id) === String(props.node.id))
))
const hasChildren = computed(() => (props.flat ? props.flatHasChildren : sortedChildren.value.length > 0))

const ownLocked = computed(() => {
    if (isLayer.value) return !!props.node.locked;
    return Boolean(props.node._editor?.locked || props.node.locked);
})

const ownVisible = computed(() => {
    return props.node.visible !== false;
})

const locked = computed(() => {
    if (props.node.effectiveLocked !== undefined) return props.node.effectiveLocked;
    return ownLocked.value;
})

const visible = computed(() => {
    if (props.node.effectiveVisible !== undefined) return props.node.effectiveVisible;
    return ownVisible.value;
})

const isInactive = computed(() => {
    if (props.node.effectiveActive !== undefined) return !props.node.effectiveActive;
    return props.node.active === false;
})

const {
  dragGhostRef, isDragOver, dragPosition,
  onDragStart, onDragOver, onDragLeave, onDrop
} = useNodeDragDrop(props, emit)

const getIcon = computed(() => {
  if (isLayer.value) return Layers
  
  if (isPrefab.value) return Box
  
  const scriptId = (props.node.scriptId || '').toLowerCase()
  if (scriptId.includes('empty')) return isOpenState.value ? FolderOpen : Folder
  if (scriptId.includes('text')) return Type
  if (scriptId.includes('sprite')) return Image
  if (scriptId.includes('script')) return FileCode
  if (scriptId.includes('chest') || scriptId.includes('box')) return Box
  return Cuboid
})

const toggle = () => {
  if (props.flat) emit('toggle', props.node.id)
  else isOpen.value = !isOpen.value
}

const handleSelect = (event) => {
  if (isDisabledInMode.value) return
  emit('select', { 
    id: props.node.id, 
    event: event 
  })
}

const handleContextMenu = (e) => {
  if (isDisabledInMode.value) return
  emit('contextmenu', { event: e, node: props.node })
}

const openMobileActionMenu = (e) => {
  const rect = e.currentTarget.getBoundingClientRect()
  emit('contextmenu', {
    event: {
      clientX: rect.left,
      clientY: rect.bottom,
      preventDefault() {},
      stopPropagation() {}
    },
    node: props.node
  })
}

const toggleVisibility = () => {
    const id = props.node.id;
    const newVal = !ownVisible.value;
    
    if (isLayer.value) {
        updateLayerProp(id, 'visible', newVal);
    } else {
        updateEntityProp(id, 'visible', newVal); 
    }
}

const toggleLock = () => {
    const id = props.node.id;
    const newVal = !ownLocked.value;
    
    if (isLayer.value) {
        updateLayerProp(id, 'locked', newVal);
    } else {
        updateEntityProp(id, 'locked', newVal);
    }
}
</script>
