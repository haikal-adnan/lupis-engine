<template>
  <div
    class="h-full w-full bg-background overflow-hidden flex flex-col md:flex-row"
    data-testid="project-settings-panel"
  >
    <SettingsSidebar
      :tabs="TABS"
      :about-tab="ABOUT_TAB"
      v-model:active="activeTab"
    />

    <SettingsContent
      :active-tab-info="currentTabInfo"
      :active-tab-id="activeTab"
    />
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onActivated, onDeactivated, onBeforeUnmount } from 'vue';
import { Activity, FolderSync, Database, Box, SlidersHorizontal, Info } from 'lucide-vue-next';

import { SettingsSidebar, SettingsContent } from '@settings/settings.js';
import { useResourcePrefs, useConfirm } from '@composables/composables.js';

const TABS = [
  { id: 'project', group: 'project', label: 'General', icon: FolderSync, desc: 'Project identity, tags, backup archive, and maintenance.' },
  { id: 'engine', group: 'project', label: 'Engine & Display', icon: Activity, desc: 'Core game loop, viewport resolution, default texture filter, and audio defaults.' },
  { id: 'preferences', group: 'editor', label: 'Preferences', icon: SlidersHorizontal, desc: 'Editor appearance, grid & guides, code editor, mobile controls, and local reset.' },
  { id: 'resources', group: 'editor', label: 'Performance & Debug', icon: Database, desc: 'Editor and preview performance limits plus mini console diagnostics.' },
  { id: 'publish', group: 'build', label: 'Publish & Export', icon: Box, desc: 'Release metadata, runtime profile, and standalone build targets.' }
];

const ABOUT_TAB = {
  id: 'about',
  label: 'About',
  icon: Info,
  desc: 'Engine version details, official repository, and community channels.'
};

const activeTab = ref('project');
const currentTabInfo = computed(() => {
  if (activeTab.value === ABOUT_TAB.id) return ABOUT_TAB;
  return TABS.find(t => t.id === activeTab.value) || TABS[0];
});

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

const handleSettingsFocus = async (event) => {
  const { tab, section } = event?.detail || {};
  if (tab && (tab === ABOUT_TAB.id || TABS.some(t => t.id === tab))) {
    activeTab.value = tab;
  }
  if (section) {
    await nextTick();
    const target = document.querySelector(`[data-testid="settings-section-${section}"]`);
    target?.scrollIntoView?.({ block: 'start' });
  }
};

onMounted(() => {
  captureSnapshot();
  window.addEventListener('lupis:settings-focus', handleSettingsFocus);
});
onActivated(captureSnapshot);
onDeactivated(checkRestartPrompt);
onBeforeUnmount(() => {
  window.removeEventListener('lupis:settings-focus', handleSettingsFocus);
  checkRestartPrompt();
});
</script>
