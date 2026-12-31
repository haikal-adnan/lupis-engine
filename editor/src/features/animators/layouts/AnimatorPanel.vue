<template>
  <div 
    ref="panelRef" 
    class="relative w-full h-full bg-[#111] overflow-hidden select-none touch-none" 
    :class="[ isPanning ? 'cursor-grabbing' : 'cursor-grab' ]"
    @pointerdown="handlePointerDown" 
    @wheel.prevent="handleWheel" 
    data-testid="animator-panel-viewport"
  >
    <!-- Grid Overlay Custom -->
    <div 
      v-if="showGrid" 
      class="absolute inset-0 opacity-15 pointer-events-none" 
      :style="gridStyle"
    ></div>
    
    <div 
      class="absolute top-0 left-0 w-full h-full origin-top-left pointer-events-none" 
      :style="{ transform: `translate3d(${Math.round(camera.x)}px, ${Math.round(camera.y)}px, 0) scale(${camera.scale})` }"
    >
      <div class="absolute top-0 left-0">
        <div v-if="!activeClipData || !activeClipData.assetId" class="chess-pattern absolute border border-muted/30 shadow-lg" :style="fallbackStyle">
          <Film class="w-8 h-8 text-muted-foreground/30 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
        
        <template v-else>
          <!-- Shadow Frames -->
          <template v-if="showShadow">
            <div 
              v-for="shadow in shadowFramesList" 
              :key="shadow.key" 
              class="absolute bg-no-repeat filter brightness-125 contrast-75 pointer-events-none z-0" 
              :style="shadow.style"
            ></div>
          </template>

          <!-- Current Active Frame -->
          <div class="absolute bg-no-repeat shadow-lg z-10" :style="frameStyle"></div>
        </template>
      </div>
    </div>

    <div class="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 flex justify-between items-center gap-3 text-[10px] text-muted-foreground uppercase font-bold tracking-widest pointer-events-none">
      <button
        type="button"
        class="pointer-events-auto shrink-0 cursor-pointer bg-transparent border-0 p-0 text-inherit uppercase font-bold tracking-widest hover:text-foreground transition-colors"
        title="Reset view"
        data-testid="animator-panel-zoom-text"
        @pointerdown.stop
        @click.stop="centerCamera"
      >Zoom: {{ Math.round(camera.scale * 100) }}%</button>
      <span class="truncate min-w-0 text-right" data-testid="animator-panel-entity-text">Entity ID: {{ activeEntityId || 'None' }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { Film } from 'lucide-vue-next';
import { useAnimatorLogic } from '@animators/animators.js';

const panelRef = ref(null);
const { activeClipData, activeEntityId, currentFrameIndex, resolvedAssetUrl, showShadow, shadowFrameCount, shadowOpacity, showGrid, gridSize } = useAnimatorLogic();

const camera = ref({ x: 0, y: 0, scale: 1 });
const isPanning = ref(false);
const startMouse = { x: 0, y: 0 };
const startCam = { x: 0, y: 0 };
let cachedRect = null;
let resizeObserver = null;
let hasCenteredInitially = false;
let activePanPointerId = null;
const activePointers = new Map();
let pinchState = null;

const refreshRect = () => {
  if (panelRef.value) {
    cachedRect = panelRef.value.getBoundingClientRect();
  }
};

const getPinchMetrics = () => {
  const pts = Array.from(activePointers.values());
  const p1 = pts[0];
  const p2 = pts[1];
  return {
    midX: (p1.x + p2.x) * 0.5,
    midY: (p1.y + p2.y) * 0.5,
    dist: Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1
  };
};

const beginPan = (pointerId, clientX, clientY) => {
  isPanning.value = true;
  activePanPointerId = pointerId ?? null;
  startMouse.x = clientX;
  startMouse.y = clientY;
  startCam.x = camera.value.x;
  startCam.y = camera.value.y;
};

const handlePointerDown = (e) => {
  try {
    e.currentTarget?.setPointerCapture?.(e.pointerId);
  } catch {
    // Ignore unsupported pointer capture environments
  }

  if (e.pointerType === 'touch') {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 2) {
      isPanning.value = false;
      activePanPointerId = null;
      const m = getPinchMetrics();
      pinchState = {
        startDist: m.dist,
        startScale: camera.value.scale,
        lastMidX: m.midX,
        lastMidY: m.midY
      };
      return;
    }
    if (activePointers.size === 1) {
      beginPan(e.pointerId, e.clientX, e.clientY);
    }
    return;
  }

  if (e.button === 0 || e.button === 1) {
    if (e.button === 1) e.preventDefault();
    beginPan(e.pointerId, e.clientX, e.clientY);
  }
};

const handleGlobalPointerMove = (e) => {
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  if (activePointers.size === 2 && pinchState) {
    if (!cachedRect) refreshRect();
    const r = cachedRect || { left: 0, top: 0 };
    const m = getPinchMetrics();
    const dx = m.midX - pinchState.lastMidX;
    const dy = m.midY - pinchState.lastMidY;
    pinchState.lastMidX = m.midX;
    pinchState.lastMidY = m.midY;

    const oldScale = camera.value.scale;
    const nextScale = Math.max(0.1, Math.min(10.0, pinchState.startScale * (m.dist / pinchState.startDist)));
    const localX = m.midX - r.left;
    const localY = m.midY - r.top;
    const worldX = (localX - camera.value.x) / oldScale;
    const worldY = (localY - camera.value.y) / oldScale;

    camera.value.scale = nextScale;
    camera.value.x = localX - worldX * nextScale + dx;
    camera.value.y = localY - worldY * nextScale + dy;
    return;
  }

  if (isPanning.value && (activePanPointerId === null || e.pointerId === activePanPointerId)) {
    camera.value.x = startCam.x + (e.clientX - startMouse.x);
    camera.value.y = startCam.y + (e.clientY - startMouse.y);
  }
};

const handleGlobalPointerUp = (e) => {
  if (activePointers.has(e.pointerId)) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      pinchState = null;
    }
    if (activePointers.size === 1) {
      const [[remainingId, pt]] = activePointers.entries();
      beginPan(remainingId, pt.x, pt.y);
      return;
    }
    if (activePointers.size === 0) {
      isPanning.value = false;
      activePanPointerId = null;
    }
    return;
  }
  if (activePanPointerId === null || e.pointerId === activePanPointerId) {
    isPanning.value = false;
    activePanPointerId = null;
  }
};

const handleWheel = (e) => {
  if (!panelRef.value) return;
  if (!cachedRect) refreshRect();
  const r = cachedRect || { left: 0, top: 0 };
  
  const mouseX = e.clientX - r.left;
  const mouseY = e.clientY - r.top;
  const delta = e.deltaY < 0 ? 1 : -1;
  const oldScale = camera.value.scale;
  
  const newScale = Math.max(0.1, Math.min(10.0, oldScale * (1 + delta * 0.1)));
  if (newScale === oldScale) return;
  
  const worldX = (mouseX - camera.value.x) / oldScale;
  const worldY = (mouseY - camera.value.y) / oldScale;
  
  camera.value.scale = newScale;
  camera.value.x = mouseX - (worldX * newScale);
  camera.value.y = mouseY - (worldY * newScale);
};

const centerCamera = () => {
  if (panelRef.value) {
    refreshRect();
    if (cachedRect && cachedRect.width > 0 && cachedRect.height > 0) {
      camera.value.x = cachedRect.width / 2;
      camera.value.y = cachedRect.height / 2;
      camera.value.scale = 1;
      hasCenteredInitially = true;
    }
  }
};

onMounted(() => {
  centerCamera();
  if (panelRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      refreshRect();
      if (!hasCenteredInitially && cachedRect && cachedRect.width > 0 && cachedRect.height > 0) {
        centerCamera();
      }
    });
    resizeObserver.observe(panelRef.value);
  }
  window.addEventListener('pointermove', handleGlobalPointerMove);
  window.addEventListener('pointerup', handleGlobalPointerUp);
  window.addEventListener('pointercancel', handleGlobalPointerUp);
  window.addEventListener('resize', refreshRect);
});

onBeforeUnmount(() => {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  activePointers.clear();
  pinchState = null;
  activePanPointerId = null;
  window.removeEventListener('pointermove', handleGlobalPointerMove);
  window.removeEventListener('pointerup', handleGlobalPointerUp);
  window.removeEventListener('pointercancel', handleGlobalPointerUp);
  window.removeEventListener('resize', refreshRect);
});

const currentFrameData = computed(() => {
  const clip = activeClipData.value;
  if (!clip || !clip.frames || clip.frames.length === 0) return null;
  const index = Math.min(Math.max(0, currentFrameIndex.value), clip.frames.length - 1);
  const sourceId = clip.frames[index];
  return clip.sources ? clip.sources[sourceId] : null;
});

const buildFrameStyle = (frame, opacityVal = 1) => {
  const clip = activeClipData.value;
  if (!clip || !frame || frame.w === 0 || frame.h === 0) return { display: 'none' };

  const isFlipped = clip.flipX || false;
  const px = isFlipped ? (1.0 - (clip.pivot?.x ?? 0.5)) : (clip.pivot?.x ?? 0.5);
  const py = clip.pivot?.y ?? 1.0;

  return {
    width: `${frame.w}px`,
    height: `${frame.h}px`,
    backgroundImage: resolvedAssetUrl.value ? `url("${resolvedAssetUrl.value}")` : 'none',
    backgroundPosition: `-${frame.x}px -${frame.y}px`,
    transform: `translate(-${px * 100}%, -${py * 100}%)${isFlipped ? ' scaleX(-1)' : ''}`,
    imageRendering: 'pixelated',
    opacity: opacityVal
  };
};

const frameStyle = computed(() => buildFrameStyle(currentFrameData.value || { x: 0, y: 0, w: 0, h: 0 }, 1));

const shadowFramesList = computed(() => {
  if (!showShadow.value || !activeClipData.value || !activeClipData.value.frames) return [];
  const clip = activeClipData.value;
  const totalFrames = clip.frames.length;
  if (totalFrames <= 1) return [];

  const currIdx = Math.min(Math.max(0, currentFrameIndex.value), totalFrames - 1);
  const count = Math.max(1, shadowFrameCount.value || 1);
  const baseOpacity = (shadowOpacity.value ?? 80) / 100;

  const results = [];

  for (let step = 1; step <= count; step++) {
    let targetIdx = currIdx - step;
    if (targetIdx < 0) {
      if (clip.isLooping) {
        targetIdx = (targetIdx % totalFrames + totalFrames) % totalFrames;
      } else {
        break;
      }
    }

    const sourceId = clip.frames[targetIdx];
    const frame = clip.sources ? clip.sources[sourceId] : null;
    if (frame && frame.w > 0 && frame.h > 0) {
      const calcOpacity = baseOpacity * Math.pow(0.5, step - 1);
      results.push({
        key: `shadow_${step}_${sourceId}`,
        style: buildFrameStyle(frame, calcOpacity)
      });
    }
  }

  return results;
});

const gridStyle = computed(() => {
  const sz = (gridSize.value || 32) * camera.value.scale;
  return {
    backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)',
    backgroundSize: `${sz}px ${sz}px`,
    backgroundPosition: `${camera.value.x}px ${camera.value.y}px`
  };
});

const fallbackStyle = computed(() => {
  const clip = activeClipData.value;
  return {
    width: `${clip?.baseSize?.w || 64}px`,
    height: `${clip?.baseSize?.h || 64}px`,
    transform: `translate(-${(clip?.pivot?.x ?? 0.5) * 100}%, -${(clip?.pivot?.y ?? 1.0) * 100}%)`
  };
});
</script>