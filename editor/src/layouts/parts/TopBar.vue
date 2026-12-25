<template>
  <header class="h-12 flex items-center justify-between bg-background border-b border-border select-none text-foreground font-sans z-50 relative shadow-sm">
    
    <div class="shrink-0 h-full">
      <HeaderProjectMenu />
    </div>

    <div class="flex-1 h-full min-w-0 border-l border-border">
      <HeaderTabs />
    </div>

    <button
      type="button"
      data-testid="topbar-undo-btn"
      aria-label="Undo"
      title="Undo"
      :disabled="!canUndo"
      class="shrink-0 h-full w-10 flex items-center justify-center border-l border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
      @click="undo"
    >
      <Undo2 class="w-4 h-4" />
    </button>

    <button
      type="button"
      data-testid="topbar-redo-btn"
      aria-label="Redo"
      title="Redo"
      :disabled="!canRedo"
      class="shrink-0 h-full w-10 flex items-center justify-center border-l border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
      @click="redo"
    >
      <Redo2 class="w-4 h-4" />
    </button>

    <button
      v-if="isSupported"
      type="button"
      data-testid="topbar-fullscreen-btn"
      :aria-label="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
      :title="isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'"
      class="shrink-0 h-full w-10 flex items-center justify-center border-l border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
      @click="toggleFullscreen"
    >
      <Minimize v-if="isFullscreen" class="w-4 h-4" />
      <Maximize v-else class="w-4 h-4" />
    </button>

  </header>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { Maximize, Minimize, Undo2, Redo2 } from 'lucide-vue-next'
import { HeaderProjectMenu, HeaderTabs } from '@viewports/viewports.js'
import { useHistory } from '@historys/historys.js'

defineEmits(['settings']);

const { undo, redo, canUndo, canRedo } = useHistory()

const isFullscreen = ref(false)
const isSupported = ref(false)

const syncState = () => {
  isFullscreen.value = Boolean(document.fullscreenElement || document.webkitFullscreenElement)
}

const toggleFullscreen = () => {
  const docEl = document.documentElement
  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    const req = docEl?.requestFullscreen || docEl?.webkitRequestFullscreen || docEl?.msRequestFullscreen
    if (req) {
      const p = req === docEl.requestFullscreen
        ? req.call(docEl, { navigationUI: 'show' })
        : req.call(docEl)
      if (p && typeof p.catch === 'function') p.catch(() => {})
    }
  } else {
    const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen
    if (exit) {
      const p = exit.call(document)
      if (p && typeof p.catch === 'function') p.catch(() => {})
    }
  }
}

onMounted(() => {
  const docEl = document.documentElement
  isSupported.value = Boolean(
    document.fullscreenEnabled ||
    document.webkitFullscreenEnabled ||
    docEl?.requestFullscreen ||
    docEl?.webkitRequestFullscreen ||
    docEl?.msRequestFullscreen
  )
  syncState()
  document.addEventListener('fullscreenchange', syncState)
  document.addEventListener('webkitfullscreenchange', syncState)
})

onUnmounted(() => {
  document.removeEventListener('fullscreenchange', syncState)
  document.removeEventListener('webkitfullscreenchange', syncState)
})
</script>