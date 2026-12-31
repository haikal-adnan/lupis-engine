<template>
  <div class="w-full h-full flex flex-col bg-background overflow-hidden select-none">
    
    <div class="h-9 shrink-0 flex items-center justify-between gap-2 px-2 border-b border-border bg-muted/10">
      <div class="flex items-center gap-1">
        <IconButton 
          :active="effectiveMode === 'select'" 
          tooltip="Select Tile (V)"
          @click="setPaletteMode('select')"
        >
          <MousePointer2 class="w-4 h-4" />
        </IconButton>

        <IconButton 
          :active="effectiveMode === 'pan'" 
          tooltip="Pan View (Space)"
          @click="setPaletteMode('pan')"
        >
          <Hand class="w-4 h-4" />
        </IconButton>

        <div class="h-4 w-[1px] bg-border my-auto mx-0.5"></div>

        <IconButton 
          :active="showPaletteGrid" 
          :tooltip="showPaletteGrid ? 'Hide Grid' : 'Show Grid'"
          @click="togglePaletteGrid"
        >
          <Grid3x3 class="w-4 h-4" />
        </IconButton>
      </div>

      <BaseButton variant="outline" class="h-6 text-[10px] px-2" @click="handleReset">Reset View</BaseButton>
    </div>

    <div 
      ref="viewportRef"
      class="relative flex-1 min-h-0 w-full bg-muted/20 overflow-hidden outline-none touch-none"
      :class="cursorClass"
      @wheel.prevent="onUserWheel"
      @pointerdown="onUserPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @pointerleave="onPointerLeave" 
      @mouseenter="isHovering = true"
      @mouseleave="isHovering = false"
    >
      <div class="absolute inset-0 opacity-20 pointer-events-none" style="background-image: radial-gradient(#444 1px, transparent 1px); background-size: 10px 10px;"></div>

      <div class="absolute origin-top-left pixel-art-layer" :style="containerStyle">
        <img 
          v-if="currentTextureUrl" 
          :src="currentTextureUrl" 
          class="block max-w-none select-none pointer-events-none" 
          @load="onImageLoad" 
        />
        <div v-else class="flex items-center justify-center w-full h-full text-xs text-muted-foreground">
          No Texture Selected
        </div>

        <div 
          v-if="hasSelection"
          class="absolute border-2 border-blue-500 bg-blue-500/20 z-10 pointer-events-none"
          :style="selectionStyle"
        >
           <div class="absolute -top-4 left-0 bg-blue-600 text-white text-[9px] px-1 rounded shadow select-none whitespace-nowrap z-20">
             {{ selectionRect.w }}x{{ selectionRect.h }}
           </div>
        </div>

        <div v-if="currentTextureUrl && showPaletteGrid" class="absolute inset-0 pointer-events-none" :style="gridOverlayStyle"></div>
      </div>
      
      <div class="absolute bottom-2 right-2 px-2 py-1 bg-background/80 rounded text-[10px] font-mono border border-border pointer-events-none z-20">
        {{ Math.round(viewScale * 100) }}%
      </div>
    </div>

  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount } from 'vue';
import { Hand, MousePointer2, Grid3x3 } from 'lucide-vue-next';
import { useTilemapLogic } from '@builders/builders.js';
import { BaseButton, IconButton } from '@components/components.js';

const { 
  currentTextureUrl, viewportRef, viewScale, containerStyle,
  cursorClass, effectiveMode, hasSelection, selectionRect, selectionStyle, gridOverlayStyle,
  showPaletteGrid, togglePaletteGrid,
  isHovering, resetView, handleWheel, setPaletteMode,
  onPointerDown, onPointerMove, onPointerUp, onPointerLeave 
} = useTilemapLogic();

let ro = null;
let autoCenter = true;

const centerIfAuto = () => {
  if (!autoCenter) return;
  resetView();
};

const handleReset = () => {
  autoCenter = true;
  resetView();
};

const onImageLoad = (e) => {
  autoCenter = true;
  resetView(e);
};

const onUserPointerDown = (e) => {
  autoCenter = false;
  onPointerDown(e);
};

const onUserWheel = (e) => {
  autoCenter = false;
  handleWheel(e);
};

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined' && viewportRef.value) {
    ro = new ResizeObserver(centerIfAuto);
    ro.observe(viewportRef.value);
  }
});

onBeforeUnmount(() => {
  ro?.disconnect();
  ro = null;
});
</script>

<style scoped>
.pixel-art-layer { image-rendering: pixelated; }
.touch-none { touch-action: none; }
</style>