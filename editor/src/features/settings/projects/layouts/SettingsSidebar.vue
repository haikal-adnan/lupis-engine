<template>
  <div class="w-full md:w-56 lg:w-64 bg-muted/5 border-b md:border-b-0 md:border-r border-border flex flex-col shrink-0">
    <div class="h-12 md:h-14 px-3 md:px-5 border-b border-border flex items-center shrink-0">
      <h2 class="text-xs md:text-sm font-bold flex items-center gap-2 md:gap-2.5 text-foreground tracking-tight truncate">
        <div class="w-6 h-6 md:w-7 md:h-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
          <Settings2 class="w-3.5 h-3.5 md:w-4 md:h-4 text-primary" />
        </div>
        <span class="truncate">Project Settings</span>
      </h2>
    </div>
    
    <nav class="flex flex-row md:flex-col gap-1 p-2 md:p-3 overflow-x-auto md:overflow-y-auto md:overflow-x-hidden custom-scroll overscroll-contain">
      <div class="hidden md:block text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2 px-3 pt-2">
        Configuration
      </div>
      <button 
        v-for="tab in tabs" 
        :key="tab.id"
        :data-testid="`settings-tab-${tab.id}`"
        @click="active = tab.id"
        class="shrink-0 whitespace-nowrap md:w-full flex items-center gap-2 md:gap-3 px-3 py-2 md:py-2.5 min-h-[40px] md:min-h-0 rounded-lg text-xs md:text-sm transition-all outline-none relative overflow-hidden group cursor-pointer"
        :class="active === tab.id ? 'text-primary font-semibold bg-primary/10' : 'text-muted-foreground hover:bg-muted hover:text-foreground'"
      >
        <div 
          class="hidden md:block absolute left-0 top-1/2 -translate-y-1/2 w-1 h-1/2 bg-primary rounded-r-full transition-transform duration-150"
          :class="active === tab.id ? 'scale-y-100' : 'scale-y-0'"
        ></div>
        
        <component :is="tab.icon" class="w-4 h-4 shrink-0" :class="active === tab.id ? 'text-primary' : 'group-hover:text-foreground'" />
        {{ tab.label }}
      </button>
    </nav>
  </div>
</template>

<script setup>
import { Settings2 } from 'lucide-vue-next';

defineProps({
  tabs: Array
});

const active = defineModel('active', { type: String });
</script>

<style scoped>
.custom-scroll { scrollbar-width: thin; scrollbar-color: rgba(156, 163, 175, 0.4) transparent; }
.custom-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
.custom-scroll::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.4); border-radius: 9999px; }
</style>
