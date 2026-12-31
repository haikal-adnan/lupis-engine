<template>
  <div 
    data-testid="node-library-item"
    :data-node-type="item.type"
    :data-node-label="item.label"
    :draggable="draggable"
    @dragstart="$emit('dragstart', $event)"
    @click="isTouchDevice && $emit('add')"
    @dblclick="!isTouchDevice && $emit('add')"
    class="group flex items-center gap-3 p-2.5 rounded-lg border border-transparent hover:border-border hover:bg-muted transition-colors select-none"
    :class="draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'"
    title="Double-click or tap + to add to graph"
  >
    <div 
      class="w-3 h-3 rounded-full shadow-sm ring-1 ring-black/10 shrink-0" 
      :style="{ backgroundColor: item.defaultData?.settings?.headerColor || '#ccc' }"
    ></div>
    
    <div class="flex-1 min-w-0">
      <div class="font-medium text-sm text-foreground truncate">{{ item.label }}</div>
      <div class="text-[10px] text-muted-foreground truncate">{{ item.description || 'Node action' }}</div>
    </div>

    <button
      type="button"
      aria-label="Add node"
      data-testid="node-library-item-add-btn"
      class="w-7 h-7 rounded flex items-center justify-center shrink-0 text-muted-foreground hover:text-foreground hover:bg-background border border-transparent hover:border-border cursor-pointer"
      @click.stop="$emit('add')"
    >
      <Plus class="w-4 h-4" />
    </button>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import { useMobileEditor } from '@composables/composables.js';

defineProps({
  item: Object,
  draggable: { type: Boolean, default: false }
});
defineEmits(['add', 'dragstart']);

const { isPhoneDevice, showFloatingToolbar } = useMobileEditor();
const isTouchDevice = computed(() => Boolean(isPhoneDevice.value || showFloatingToolbar.value));
</script>