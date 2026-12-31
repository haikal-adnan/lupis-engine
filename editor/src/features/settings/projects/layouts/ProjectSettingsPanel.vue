<template>
  <div
    class="h-full w-full bg-background overflow-hidden flex flex-col md:flex-row"
    data-testid="project-settings-panel"
  >
    <SettingsSidebar
      :tabs="TABS"
      v-model:active="activeTab"
    />

    <SettingsContent
      :active-tab-info="currentTabInfo"
      :active-tab-id="activeTab"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onActivated, onDeactivated, onBeforeUnmount } from 'vue';
import { Activity, Wind, Grid3X3, FolderSync, Database, BugPlay, Box, SlidersHorizontal, Info } from 'lucide-vue-next';

import { SettingsSidebar, SettingsContent } from '@settings/settings.js';
import { useResourcePrefs, useConfirm } from '@composables/composables.js';

const TABS = [
  { id: 'project', label: 'Project Info', icon: FolderSync, desc: 'Project metadata, identity, and auto-save configuration.' },
  { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal, desc: 'Editor appearance, theme, and workspace preferences.' },
  { id: 'engine', label: 'Engine & Canvas', icon: Activity, desc: 'Core game loop configuration and canvas resolution parameters.' },
  { id: 'physics', label: 'Physics & Bounds', icon: Wind, desc: 'Global gravity force, drag coefficients, and active world boundary limits.' },
  { id: 'grid', label: 'Grid & Camera', icon: Grid3X3, desc: 'Visual guidelines for the editor and default viewport camera perspectives.' },
  { id: 'resources', label: 'Resources', icon: Database, desc: 'Performance and memory settings for editor, preview, and exported runtime.' },
  { id: 'debug', label: 'Debugging', icon: BugPlay, desc: 'Visual utility tools for tracking and measuring game runtime performance.' },
  { id: 'publish', label: 'Publish & Export', icon: Box, desc: 'Compile and bundle your project into independent standalone applications.' },
  { id: 'about', label: 'About', icon: Info, desc: 'Engine version details, official repository, and community channels.' }
];

const activeTab = ref('project');
const currentTabInfo = computed(() => TABS.find(t => t.id === activeTab.value) || TABS[0]);

const { resourcePrefs } = useResourcePrefs();
const { confirm } = useConfirm();
let restartSnapshot = null;

const getRestartSnapshot = () => ({
  textureScale: resourcePrefs.editor.textureScale,
  maxTextureSize: resourcePrefs.editor.maxTextureSize,
  powerPreference: resourcePrefs.editor.powerPreference
});

const captureSnapshot = () => {
  restartSnapshot = getRestartSnapshot();
};

const hasRestartChanges = () => {
  if (!restartSnapshot) return false;
  return (
    restartSnapshot.textureScale !== resourcePrefs.editor.textureScale ||
    restartSnapshot.maxTextureSize !== resourcePrefs.editor.maxTextureSize ||
    restartSnapshot.powerPreference !== resourcePrefs.editor.powerPreference
  );
};

const checkRestartPrompt = async () => {
  const needsRestart = hasRestartChanges();
  restartSnapshot = null;
  if (!needsRestart) return;

  const confirmed = await confirm({
    title: 'Restart Editor Canvas',
    message: 'Texture or GPU settings changed. Restart the editor canvas to apply them?',
    confirmText: 'Restart',
    cancelText: 'Later',
    type: 'info'
  });
  if (confirmed) {
    window.dispatchEvent(new CustomEvent('lupis:editor-reinit-canvas'));
  }
};

onMounted(captureSnapshot);
onActivated(captureSnapshot);
onDeactivated(checkRestartPrompt);
onBeforeUnmount(checkRestartPrompt);
</script>
