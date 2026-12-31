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

    <nav class="flex-1 flex flex-row md:flex-col gap-1 md:gap-4 p-2 md:p-3 overflow-x-auto md:overflow-y-auto md:overflow-x-hidden custom-scroll overscroll-contain">
      <div
        v-for="group in groupedTabs"
        :key="group.id"
        class="flex flex-row md:flex-col gap-1 shrink-0"
      >
        <div class="hidden md:block text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-3 pt-1 pb-0.5">
          {{ group.label }}
        </div>
        <button
          v-for="tab in group.items"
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
      </div>

      <button
        v-if="aboutTab"
        :data-testid="`settings-tab-${aboutTab.id}-mobile`"
        @click="active = aboutTab.id"
        class="md:hidden shrink-0 whitespace-nowrap flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-lg text-xs transition-all outline-none cursor-pointer"
        :class="active === aboutTab.id ? 'text-primary font-semibold bg-primary/10' : 'text-muted-foreground hover:bg-muted hover:text-foreground'"
      >
        <component :is="aboutTab.icon" class="w-4 h-4 shrink-0" />
        {{ aboutTab.label }}
      </button>
    </nav>

    <div
      v-if="aboutTab"
      class="hidden md:flex items-center justify-between gap-2 px-4 py-3 border-t border-border shrink-0"
    >
      <span class="text-[11px] font-mono text-muted-foreground" data-testid="settings-sidebar-version">
        v{{ ENGINE_VERSION }}
      </span>
      <button
        type="button"
        :data-testid="`settings-tab-${aboutTab.id}`"
        @click="active = aboutTab.id"
        class="text-xs font-medium px-2 py-1 rounded-md transition-colors cursor-pointer"
        :class="active === aboutTab.id ? 'text-primary bg-primary/10' : 'text-muted-foreground hover:text-foreground hover:bg-muted'"
      >
        {{ aboutTab.label }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { Settings2 } from 'lucide-vue-next';
import { ENGINE_VERSION } from '@utils/constanta.js';

const GROUP_LABELS = {
  project: 'Project',
  editor: 'Editor',
  build: 'Build'
};

const GROUP_ORDER = ['project', 'editor', 'build'];

const props = defineProps({
  tabs: { type: Array, default: () => [] },
  aboutTab: { type: Object, default: null }
});

const active = defineModel('active', { type: String });

const groupedTabs = computed(() => {
  const buckets = new Map();
  for (const tab of props.tabs) {
    const key = tab.group || 'project';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(tab);
  }

  const ordered = [];
  for (const key of GROUP_ORDER) {
    if (buckets.has(key)) {
      ordered.push({ id: key, label: GROUP_LABELS[key] || key, items: buckets.get(key) });
      buckets.delete(key);
    }
  }
  for (const [key, items] of buckets.entries()) {
    ordered.push({ id: key, label: GROUP_LABELS[key] || key, items });
  }
  return ordered;
});
</script>

<style scoped>
.custom-scroll { scrollbar-width: thin; scrollbar-color: rgba(156, 163, 175, 0.4) transparent; }
.custom-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
.custom-scroll::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.4); border-radius: 9999px; }
</style>
