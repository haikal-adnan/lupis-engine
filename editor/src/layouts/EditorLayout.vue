<!-- EditorLayout.vue -->
<script setup>
import { ref, computed, onUnmounted, watch } from 'vue'
import { PanelLeftOpen, PanelLeftClose, PanelRightOpen, PanelRightClose } from 'lucide-vue-next'
import { useMobileEditor } from '@composables/composables.js'

const { isMobileLayout: isNarrowScreen } = useMobileEditor()

const props = defineProps({
  isLeftCollapsed: { type: Boolean, default: false },
  isRightCollapsed: { type: Boolean, default: false },
  
  hideLeft: { type: Boolean, default: false },
  hideRight: { type: Boolean, default: false },
  hideBottom: { type: Boolean, default: false }
})

const emit = defineEmits(['update:isLeftCollapsed', 'update:isRightCollapsed', 'close', 'drag-open'])

const CONFIG = {
  HEADER_HEIGHT: 48,
  BOTTOM_BAR_HEIGHT: 40,
  COLLAPSED_WIDTH: 50, 
  MIN_WIDTH: 200,      
  MAX_WIDTH: 600,      
  SNAP_CLOSE: 80,      
  SNAP_OPEN: 100,      
  DEFAULT_LEFT: 288,
  DEFAULT_RIGHT: 320,
  TRANSITION: '150ms cubic-bezier(0.16, 1, 0.3, 1)',
  OVERLAY_MARGIN: 48 
}

const usePanelResize = (side, defaultWidth, collapsedProp, updateCollapsed, isHiddenProp) => {
  const width = ref(defaultWidth)
  const isResizing = ref(false)
  
  const activeWidth = computed(() => {
    if (isHiddenProp.value) return 0
    return isResizing.value || !collapsedProp.value ? width.value : CONFIG.COLLAPSED_WIDTH
  })

  const panelStyle = computed(() => ({
    width: `${activeWidth.value}px`,
    transition: isResizing.value ? 'none' : `width ${CONFIG.TRANSITION}`
  }))

  watch(collapsedProp, (isCollapsed) => {
    if (isResizing.value) return
    if (!isCollapsed && width.value < CONFIG.MIN_WIDTH) {
      width.value = defaultWidth
    }
  })

  const handleMove = (e) => {
    let newW = side === 'left' ? e.clientX : window.innerWidth - e.clientX
    
    if (!collapsedProp.value) {
      if (newW < CONFIG.SNAP_CLOSE) {
        updateCollapsed(true)
        width.value = CONFIG.COLLAPSED_WIDTH
        stop()
        return
      }
      if (newW < CONFIG.MIN_WIDTH) newW = Math.max(newW, CONFIG.SNAP_CLOSE)
      if (newW > CONFIG.MAX_WIDTH) newW = CONFIG.MAX_WIDTH
    } else {
      if (newW > CONFIG.SNAP_OPEN) updateCollapsed(false)
    }
    width.value = newW
  }

  const start = () => {
    if (isHiddenProp.value || isNarrowScreen.value) return 
    if (collapsedProp.value) width.value = CONFIG.COLLAPSED_WIDTH
    isResizing.value = true
    document.addEventListener('pointermove', handleMove)
    document.addEventListener('pointerup', stop)
    document.addEventListener('pointercancel', stop)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    document.body.classList.add('resizing') 
  }

  const stop = () => {
    isResizing.value = false
    document.removeEventListener('pointermove', handleMove)
    document.removeEventListener('pointerup', stop)
    document.removeEventListener('pointercancel', stop)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    document.body.classList.remove('resizing')

    setTimeout(() => {
      if (!collapsedProp.value) {
        width.value = Math.max(Math.min(width.value, CONFIG.MAX_WIDTH), CONFIG.MIN_WIDTH)
      }
    }, 10)
  }

  onUnmounted(() => stop())

  return { width, activeWidth, isResizing, start, panelStyle }
}

const left = usePanelResize(
  'left', 
  CONFIG.DEFAULT_LEFT, 
  computed(() => props.isLeftCollapsed), 
  (val) => emit('update:isLeftCollapsed', val),
  computed(() => props.hideLeft)
)

const right = usePanelResize(
  'right', 
  CONFIG.DEFAULT_RIGHT, 
  computed(() => props.isRightCollapsed), 
  (val) => emit('update:isRightCollapsed', val),
  computed(() => props.hideRight)
)

const bottomHeight = ref(0)
const isBottomResizing = ref(false)
const lastOpenHeight = ref(250)

const isAnyPanelResizing = computed(() => {
  return left.isResizing.value || right.isResizing.value || isBottomResizing.value
})

const currentBottomHeight = computed(() => {
  if (props.hideBottom) return 0 
  return isBottomResizing.value ? bottomHeight.value : bottomHeight.value
})

const actualBottomBarHeight = computed(() => props.hideBottom ? 0 : CONFIG.BOTTOM_BAR_HEIGHT)

const overlayBottomStyle = computed(() => {
  const h = currentBottomHeight.value > 0 ? currentBottomHeight.value : 0
  const margin = isNarrowScreen.value ? 12 : CONFIG.OVERLAY_MARGIN
  const totalBottom = h + actualBottomBarHeight.value + margin
  return { 
    bottom: `${totalBottom}px`, 
    transition: isBottomResizing.value ? 'none' : `bottom ${CONFIG.TRANSITION}`
  }
})

const isOverlayObstructed = computed(() => {
  if (!isNarrowScreen.value || currentBottomHeight.value <= 0) return false
  if (typeof window === 'undefined') return false
  const remaining = window.innerHeight - CONFIG.HEADER_HEIGHT - actualBottomBarHeight.value - currentBottomHeight.value
  return remaining < 110
})

const startBottomResize = () => {
    if (props.hideBottom) return
    if (bottomHeight.value === 0) {
        emit('drag-open')
        bottomHeight.value = 10
    }
    isBottomResizing.value = true
    document.addEventListener('pointermove', handleBottomMove)
    document.addEventListener('pointerup', stopBottomResize)
    document.addEventListener('pointercancel', stopBottomResize)
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
}
const handleBottomMove = (e) => {
    const windowHeight = window.innerHeight
    let newH = windowHeight - e.clientY - CONFIG.BOTTOM_BAR_HEIGHT
    const maxH = windowHeight * (isNarrowScreen.value ? 0.60 : 0.50)
    if (newH > maxH) newH = maxH
    bottomHeight.value = Math.max(0, newH)
}
const stopBottomResize = () => {
    isBottomResizing.value = false
    document.removeEventListener('pointermove', handleBottomMove)
    document.removeEventListener('pointerup', stopBottomResize)
    document.removeEventListener('pointercancel', stopBottomResize)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    if (bottomHeight.value < 50) handleClose()
    else lastOpenHeight.value = bottomHeight.value
}
const handleClose = () => {
    lastOpenHeight.value = bottomHeight.value > 50 ? bottomHeight.value : 250
    bottomHeight.value = 0
    emit('close')
}
onUnmounted(() => stopBottomResize())

const hasOpenMobileDrawer = computed(() => {
  if (!isNarrowScreen.value) return false
  return (!props.hideLeft && !props.isLeftCollapsed) || (!props.hideRight && !props.isRightCollapsed)
})

const closeMobileDrawers = () => {
  if (!props.isLeftCollapsed) emit('update:isLeftCollapsed', true)
  if (!props.isRightCollapsed) emit('update:isRightCollapsed', true)
}

watch(() => props.isLeftCollapsed, (collapsed) => {
  if (isNarrowScreen.value && !collapsed && !props.isRightCollapsed) {
    emit('update:isRightCollapsed', true)
  }
})

watch(() => props.isRightCollapsed, (collapsed) => {
  if (isNarrowScreen.value && !collapsed && !props.isLeftCollapsed) {
    emit('update:isLeftCollapsed', true)
  }
})

const leftPanelInlineStyle = computed(() => {
  if (isNarrowScreen.value) {
    return {
      width: props.isLeftCollapsed ? '0px' : 'min(85vw, 320px)',
      transform: props.isLeftCollapsed ? 'translateX(-100%)' : 'translateX(0)',
      bottom: actualBottomBarHeight.value + 'px',
      transition: `transform ${CONFIG.TRANSITION}, width ${CONFIG.TRANSITION}`
    }
  }
  return {
    ...left.panelStyle.value,
    bottom: (actualBottomBarHeight.value + currentBottomHeight.value) + 'px'
  }
})

const rightPanelInlineStyle = computed(() => {
  if (isNarrowScreen.value) {
    return {
      width: props.isRightCollapsed ? '0px' : 'min(85vw, 320px)',
      transform: props.isRightCollapsed ? 'translateX(100%)' : 'translateX(0)',
      bottom: actualBottomBarHeight.value + 'px',
      transition: `transform ${CONFIG.TRANSITION}, width ${CONFIG.TRANSITION}`
    }
  }
  return {
    ...right.panelStyle.value,
    bottom: (actualBottomBarHeight.value + currentBottomHeight.value) + 'px'
  }
})

defineExpose({
    setBottomPanel: (isOpen) => {
        if (isOpen) {
          if (isNarrowScreen.value) {
            const winH = typeof window !== 'undefined' ? window.innerHeight : 600
            const maxDefault = Math.min(200, Math.round(winH * 0.45))
            bottomHeight.value = lastOpenHeight.value < 120 ? maxDefault : Math.min(lastOpenHeight.value, maxDefault)
          } else {
            bottomHeight.value = lastOpenHeight.value < 150 ? 250 : lastOpenHeight.value
          }
        }
        else handleClose()
    },
    bottomHeight
})

const canvasStyle = computed(() => ({
  '--left-width': isNarrowScreen.value ? '0px' : `${left.activeWidth.value}px`,
  '--right-width': isNarrowScreen.value ? '0px' : `${right.activeWidth.value}px`,
  bottom: `${actualBottomBarHeight.value + (isNarrowScreen.value ? 0 : currentBottomHeight.value)}px`, 
  transition: 'none'
}))
</script>

<template>
  <div 
    class="w-full relative bg-background text-foreground overflow-hidden font-sans"
    style="height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));"
    :class="{ 'select-none pointer-events-none-panels': isAnyPanelResizing }"
  >
    
    <header 
      class="absolute inset-x-0 top-0 z-30 border-b border-border bg-background"
      :style="{ height: CONFIG.HEADER_HEIGHT + 'px' }"
    >
      <slot name="topbar" />
    </header>

    <div 
      class="absolute inset-x-0 z-0 bg-editor-bg"
      :style="{ top: CONFIG.HEADER_HEIGHT + 'px', bottom: 0 }"
    >
      
      <div 
        class="absolute inset-x-0 top-0 z-0 pl-[var(--left-width)] pr-[var(--right-width)]"
        :style="canvasStyle"
      >
        <div class="h-full w-full overflow-hidden relative bg-editor-canvas">
          <slot name="canvas" />
        </div>
      </div>

      <div
        v-if="hasOpenMobileDrawer"
        class="absolute inset-0 z-30 bg-black/40"
        data-testid="mobile-drawer-backdrop"
        @click="closeMobileDrawers"
      ></div>

      <button
        v-if="isNarrowScreen && !hideLeft && isLeftCollapsed"
        type="button"
        data-testid="mobile-open-left-drawer"
        aria-label="Open Left Panel"
        class="absolute top-2 left-2 z-25 w-10 h-10 rounded-lg border border-border bg-background text-foreground flex items-center justify-center shadow-sm cursor-pointer"
        @click="emit('update:isLeftCollapsed', false)"
      >
        <PanelLeftOpen class="w-4 h-4" />
      </button>

      <button
        v-if="isNarrowScreen && !hideLeft && !isLeftCollapsed"
        type="button"
        data-testid="mobile-close-left-drawer"
        aria-label="Close Left Panel"
        class="absolute top-2 z-50 w-9 h-9 rounded-lg border border-border bg-background text-foreground flex items-center justify-center shadow-sm cursor-pointer"
        style="left: calc(min(85vw, 320px) + 8px);"
        @click="emit('update:isLeftCollapsed', true)"
      >
        <PanelLeftClose class="w-4 h-4" />
      </button>

      <button
        v-if="isNarrowScreen && !hideRight && isRightCollapsed"
        type="button"
        data-testid="mobile-open-right-drawer"
        aria-label="Open Right Panel"
        class="absolute top-2 right-2 z-25 w-10 h-10 rounded-lg border border-border bg-background text-foreground flex items-center justify-center shadow-sm cursor-pointer"
        @click="emit('update:isRightCollapsed', false)"
      >
        <PanelRightOpen class="w-4 h-4" />
      </button>

      <button
        v-if="isNarrowScreen && !hideRight && !isRightCollapsed"
        type="button"
        data-testid="mobile-close-right-drawer"
        aria-label="Close Right Panel"
        class="absolute top-2 z-50 w-9 h-9 rounded-lg border border-border bg-background text-foreground flex items-center justify-center shadow-sm cursor-pointer"
        style="right: calc(min(85vw, 320px) + 8px);"
        @click="emit('update:isRightCollapsed', true)"
      >
        <PanelRightClose class="w-4 h-4" />
      </button>

      <aside 
        v-if="!hideLeft"
        class="absolute top-0 left-0 bg-background flex border-r border-border group/left will-change-[width]"
        :class="isNarrowScreen ? 'z-40 shadow-xl' : 'z-20'"
        :style="leftPanelInlineStyle"
      >
        <div class="flex-1 overflow-hidden h-full w-full relative">
          <div :style="{ minWidth: isLeftCollapsed || isNarrowScreen ? 'auto' : CONFIG.MIN_WIDTH + 'px' }" class="h-full">
            <slot name="left-panel" />
          </div>
        </div>
        
        <div 
          v-if="!isNarrowScreen"
          class="w-4 -right-2 h-full cursor-col-resize absolute z-50 flex justify-center items-center group touch-none"
          @pointerdown.prevent="left.start"
        >
          <div class="w-1 h-full transition-colors duration-200 rounded-full group-hover:bg-primary/50 active:bg-primary"></div>
        </div>
      </aside>

      <aside 
        v-if="!hideRight"
        class="absolute top-0 right-0 bg-background flex border-l border-border will-change-[width]"
        :class="isNarrowScreen ? 'z-40 shadow-xl' : 'z-20'"
        :style="rightPanelInlineStyle"
      >
        <div 
          v-if="!isNarrowScreen"
          class="w-4 -left-2 h-full cursor-col-resize absolute z-50 flex justify-center items-center group touch-none"
          @pointerdown.prevent="right.start"
        >
          <div class="w-1 h-full transition-colors duration-200 rounded-full group-hover:bg-primary/50 active:bg-primary"></div>
        </div>

        <div class="flex-1 overflow-hidden h-full w-full relative">
          <div :style="{ minWidth: isRightCollapsed || isNarrowScreen ? 'auto' : CONFIG.MIN_WIDTH + 'px' }" class="h-full">
            <slot name="right-panel" />
          </div>
        </div>
      </aside>

      <div 
        v-if="!hideBottom"
        class="absolute inset-x-0 z-20 bg-background border-t border-border flex flex-col shadow-2xl shadow-black/50"
        :style="{ 
          height: currentBottomHeight + 'px', 
          bottom: actualBottomBarHeight + 'px',
          transition: isBottomResizing ? 'none' : `height ${CONFIG.TRANSITION}`
        }"
      >
        <div class="flex-1 overflow-hidden relative flex flex-col" v-if="currentBottomHeight > 0">
           <slot name="bottom-panel" :close="handleClose" />
        </div>
      </div>

      <div 
        v-if="!hideBottom"
        class="absolute inset-x-0 z-[60] h-4 cursor-row-resize flex items-center justify-center group touch-none hover:bg-primary/5 transition-colors"
        :style="{ bottom: (actualBottomBarHeight + currentBottomHeight - 8) + 'px' }" 
        @pointerdown.prevent="startBottomResize"
      >
         <div class="w-12 h-1 rounded-full bg-border/40 group-hover:bg-primary/50 transition-colors"></div>
      </div>

      <div 
        v-if="!hideBottom"
        class="absolute bottom-0 inset-x-0 z-30"
        :style="{ height: CONFIG.BOTTOM_BAR_HEIGHT + 'px' }"
      >
        <slot name="bottom-bar" />
      </div>

      <div v-show="!isOverlayObstructed" class="absolute inset-x-0 z-40 pointer-events-none" :style="overlayBottomStyle">
         <slot name="overlays" />
      </div>

    </div>
  </div>
</template>