<template>
  <main
    ref="scrollContainer"
    class="flex-1 min-w-0 h-full overflow-y-auto custom-scroll bg-background"
  >
    <div class="max-w-3xl mx-auto w-full px-6 py-8 lg:px-10 pb-24">
      <div class="border-b border-border pb-5 mb-8">
        <h1 class="text-2xl font-bold tracking-tight text-foreground">{{ activeTabInfo?.label }}</h1>
        <p v-if="activeTabInfo?.desc" class="text-sm text-muted-foreground mt-1.5">{{ activeTabInfo.desc }}</p>
      </div>

      <SettingsTabProject v-if="activeTabId === 'project'" :info="activeTabInfo" />
      <SettingsTabPreferences v-else-if="activeTabId === 'preferences'" :info="activeTabInfo" />
      <SettingsTabEngine v-else-if="activeTabId === 'engine'" :info="activeTabInfo" />
      <SettingsTabPhysics v-else-if="activeTabId === 'physics'" :info="activeTabInfo" />
      <SettingsTabGrid v-else-if="activeTabId === 'grid'" :info="activeTabInfo" />
      <SettingsTabResources v-else-if="activeTabId === 'resources'" :info="activeTabInfo" />
      <SettingsTabDebug v-else-if="activeTabId === 'debug'" :info="activeTabInfo" />
      <SettingsTabPublish v-else-if="activeTabId === 'publish'" :info="activeTabInfo" />
      <SettingsTabAbout v-else-if="activeTabId === 'about'" :info="activeTabInfo" />
    </div>
  </main>
</template>

<script setup>
import { ref, watch } from 'vue';
import {
  SettingsTabEngine,
  SettingsTabPhysics,
  SettingsTabGrid,
  SettingsTabResources,
  SettingsTabDebug,
  SettingsTabPublish,
  SettingsTabProject,
  SettingsTabPreferences,
  SettingsTabAbout
} from '@settings/settings.js';

const props = defineProps({
  activeTabInfo: Object,
  activeTabId: String
});

const scrollContainer = ref(null);

watch(
  () => props.activeTabId,
  () => {
    if (scrollContainer.value) {
      scrollContainer.value.scrollTop = 0;
    }
  }
);
</script>

<style scoped>
.custom-scroll { scrollbar-width: thin; scrollbar-color: rgba(156, 163, 175, 0.35) transparent; }
.custom-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
.custom-scroll::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.35); border-radius: 9999px; }
</style>
