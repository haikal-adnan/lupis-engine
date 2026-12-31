<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div 
        v-if="state.isOpen" 
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-0 md:p-6"
        @click.self="closeImage"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pop-image-title"
        data-testid="pop-image-dialog"
      >
        <div 
          class="bg-background flex flex-col transform transition-all overflow-hidden w-full h-[100dvh] max-h-[100dvh] rounded-none border-0 md:max-w-3xl md:h-auto md:max-h-[calc(100dvh-2.5rem)] md:rounded-lg md:border md:border-border md:shadow-2xl"
          :class="{ 'scale-100': state.isOpen, 'scale-95': !state.isOpen }"
        >
          <div
            class="py-2.5 md:py-3 border-b border-border bg-muted/30 flex justify-between items-center shrink-0"
            style="padding-top: max(0.625rem, env(safe-area-inset-top, 0px)); padding-left: max(1rem, env(safe-area-inset-left, 0px)); padding-right: max(1rem, env(safe-area-inset-right, 0px));"
          >
            <h3 id="pop-image-title" class="text-sm font-semibold text-foreground truncate pr-4" data-testid="pop-image-title">
              {{ state.title }}
            </h3>
            <button 
              @click="closeImage"
              class="text-muted-foreground hover:bg-destructive/10 hover:text-destructive p-1.5 md:p-1 rounded transition-colors shrink-0"
              title="Close (Esc)"
              aria-label="Close image modal"
              data-testid="pop-image-close-btn"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
              </svg>
            </button>
          </div>

          <div 
            class="relative w-full flex-1 min-h-0 md:flex-none md:h-[min(70dvh,560px)] overflow-hidden bg-black flex items-center justify-center md:rounded-b-lg select-none touch-none group"
            :class="isDragging ? 'cursor-grabbing' : 'cursor-grab'"
            @wheel.prevent="handleZoom"
            @pointerdown="startDrag"
            @pointermove="onDrag"
            @pointerup="stopDrag"
            @pointercancel="stopDrag"
            @dblclick="resetView"
            data-testid="pop-image-viewport"
            :data-zoom="Math.round(scale * 100)"
          >
            <img 
              :src="state.imageUrl" 
              :alt="state.title || 'Preview image'"
              class="max-w-full max-h-full object-contain pixelated pointer-events-none"
              :class="isDragging || isPinching ? '' : 'transition-transform duration-75 ease-out'"
              :style="{ transform: `translate(${position.x}px, ${position.y}px) scale(${scale})` }"
              draggable="false"
              data-testid="pop-image-element"
            />

            <div class="hidden md:block absolute top-4 left-4 text-[10px] text-white/50 bg-black/40 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" aria-hidden="true">
              Scroll to zoom • Drag to pan • Double click to reset
            </div>

            <div 
              class="absolute left-1/2 -translate-x-1/2 flex items-center gap-1 bg-background p-1 rounded-md border border-border shadow-lg" 
              style="bottom: max(1rem, env(safe-area-inset-bottom, 0px));"
              @pointerdown.stop
              @dblclick.stop
              role="toolbar"
              aria-label="Image zoom controls"
              data-testid="pop-image-toolbar"
            >
              <button 
                @click="zoomOut" 
                class="p-2 md:p-1.5 hover:bg-secondary rounded text-muted-foreground hover:text-foreground transition-colors" 
                title="Zoom Out"
                aria-label="Zoom out"
                data-testid="pop-image-zoom-out-btn"
              >
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14"/></svg>
              </button>
              
              <button 
                type="button"
                class="w-16 py-1 md:py-0 text-center text-xs font-bold text-foreground tabular-nums cursor-pointer hover:text-primary transition-colors bg-transparent border-0" 
                @click="resetView"
                aria-label="Reset zoom scale"
                data-testid="pop-image-zoom-reset-btn"
              >
                {{ Math.round(scale * 100) }}%
              </button>

              <button 
                @click="zoomIn" 
                class="p-2 md:p-1.5 hover:bg-secondary rounded text-muted-foreground hover:text-foreground transition-colors" 
                title="Zoom In"
                aria-label="Zoom in"
                data-testid="pop-image-zoom-in-btn"
              >
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { usePopImage } from '@composables/composables.js';

const { state, closeImage } = usePopImage();

const scale = ref(1);
const position = ref({ x: 0, y: 0 });
const isDragging = ref(false);
const isPinching = ref(false);
const dragStart = ref({ x: 0, y: 0 });
const activePointers = new Map();
let activePanPointerId = null;
let pinchState = null;

const MIN_SCALE = 0.1; 
const MAX_SCALE = 30;  

const clampScale = (value) => Math.max(MIN_SCALE, Math.min(value, MAX_SCALE));

const clearInteractions = () => {
  activePointers.clear();
  activePanPointerId = null;
  pinchState = null;
  isDragging.value = false;
  isPinching.value = false;
};

const resetView = () => {
  scale.value = 1;
  position.value = { x: 0, y: 0 };
};

watch(() => state.value.isOpen, (newVal) => {
  clearInteractions();
  if (newVal) resetView();
});

const handleZoom = (e) => {
  const zoomSensitivity = 0.15;
  const delta = e.deltaY < 0 ? 1 : -1;
  scale.value = clampScale(scale.value * (1 + delta * zoomSensitivity));
};

const zoomIn = () => { scale.value = clampScale(scale.value * 1.5); };
const zoomOut = () => { scale.value = clampScale(scale.value / 1.5); };

const getPinchMetrics = () => {
  const pts = Array.from(activePointers.values());
  const dx = pts[1].x - pts[0].x;
  const dy = pts[1].y - pts[0].y;
  return {
    distance: Math.hypot(dx, dy) || 1,
    midX: (pts[0].x + pts[1].x) / 2,
    midY: (pts[0].y + pts[1].y) / 2
  };
};

const startDrag = (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
  if (e.pointerId != null) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  }

  if (activePointers.size >= 2) {
    const { distance, midX, midY } = getPinchMetrics();
    pinchState = {
      startDistance: distance,
      startMidX: midX,
      startMidY: midY,
      startScale: scale.value,
      startPosX: position.value.x,
      startPosY: position.value.y
    };
    isPinching.value = true;
    isDragging.value = false;
    activePanPointerId = null;
    return;
  }

  isDragging.value = true;
  activePanPointerId = e.pointerId ?? null;
  dragStart.value = {
    x: e.clientX - position.value.x,
    y: e.clientY - position.value.y
  };
};

const onDrag = (e) => {
  if (e.pointerId != null && activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  if (pinchState && activePointers.size >= 2) {
    const { distance, midX, midY } = getPinchMetrics();
    scale.value = clampScale(pinchState.startScale * (distance / pinchState.startDistance));
    position.value = {
      x: pinchState.startPosX + (midX - pinchState.startMidX),
      y: pinchState.startPosY + (midY - pinchState.startMidY)
    };
    return;
  }

  if (!isDragging.value) return;
  if (activePanPointerId != null && e.pointerId != null && e.pointerId !== activePanPointerId) return;
  position.value = {
    x: e.clientX - dragStart.value.x,
    y: e.clientY - dragStart.value.y
  };
};

const stopDrag = (e) => {
  if (e?.pointerId != null) {
    activePointers.delete(e.pointerId);
  } else {
    activePointers.clear();
  }

  if (pinchState && activePointers.size < 2) {
    pinchState = null;
    isPinching.value = false;
    if (activePointers.size === 1) {
      const [[remainingId, pt]] = activePointers.entries();
      isDragging.value = true;
      activePanPointerId = remainingId;
      dragStart.value = {
        x: pt.x - position.value.x,
        y: pt.y - position.value.y
      };
      return;
    }
  }

  if (activePanPointerId == null || e?.pointerId == null || e.pointerId === activePanPointerId) {
    isDragging.value = false;
    activePanPointerId = null;
  }
};

const handleKeydown = (e) => {
  if (e.key === 'Escape' && state.value.isOpen) {
    closeImage();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
.pixelated { 
  image-rendering: pixelated; 
  image-rendering: -moz-crisp-edges;
  image-rendering: crisp-edges;
}

.aspect-square {
  aspect-ratio: 1 / 1;
}
</style>