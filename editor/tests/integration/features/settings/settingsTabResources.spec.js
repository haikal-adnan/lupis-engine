import { beforeEach, describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import SettingsTabResources from '@settings/projects/layouts/section/SettingsTabResources.vue';
import { useProjectStore } from '@projects/projects.js';
import { useResourcePrefs, RESOURCE_PREFS_STORAGE_KEY } from '@composables/useResourcePrefs.js';
import { DEFAULT_RUNTIME_RESOURCES } from '@core/Schema/resourceSettings.js';

describe('SettingsTabResources Integration - Performance & Presets', () => {
  let projectStore;

  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    document.documentElement.classList.remove('reduce-motion');

    projectStore = useProjectStore();
    projectStore.project = {
      id: 'proj_res_test',
      name: 'Resources Test',
      settings: {
        resources: structuredClone(DEFAULT_RUNTIME_RESOURCES)
      }
    };
    projectStore.syncStatus = 'synced';

    const { applyEditorPreset, applyPreviewPreset } = useResourcePrefs();
    applyEditorPreset('balanced');
    applyPreviewPreset('high');
  });

  it('renders unified Editor, Preview, and Runtime sections without Desktop/Mobile split', () => {
    const wrapper = mount(SettingsTabResources, {
      props: { info: { id: 'resources', label: 'Resources', desc: 'Performance settings.' } }
    });

    expect(wrapper.find('[data-testid="resources-section-editor"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="resources-section-preview"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="resources-section-runtime"]').exists()).toBe(true);
    expect(wrapper.text()).not.toContain('temporarily disabled');
    expect(wrapper.text()).not.toContain('Desktop');
    expect(wrapper.text()).not.toContain('Mobile');
    expect(wrapper.find('[data-testid="resource-editor-fps-cap"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="resource-preview-fps-cap"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="resource-runtime-fps-cap"]').exists()).toBe(false);
  });

  it('applies editor preset and auto-switches to Custom when a field changes', async () => {
    const wrapper = mount(SettingsTabResources, {
      props: { info: { id: 'resources', label: 'Resources' } }
    });

    const presetSelect = wrapper.findComponent('[data-testid="resource-editor-preset"]');
    expect(presetSelect.text()).toContain('Balanced');

    presetSelect.vm.$emit('update:modelValue', 'low');
    await nextTick();
    expect(presetSelect.text()).toContain('Low Quality');
    expect(projectStore.isDirty).toBe(false);

    const fpsSelect = wrapper.findComponent('[data-testid="resource-editor-fps-cap"]');
    fpsSelect.vm.$emit('update:modelValue', 60);
    await nextTick();
    expect(presetSelect.text()).toContain('Custom');

    const stored = JSON.parse(localStorage.getItem(RESOURCE_PREFS_STORAGE_KEY));
    expect(stored.editor.renderFpsCap).toBe(60);
    expect(stored.editor.textureScale).toBe(0.5);
  });

  it('updates preview toggles and preset locally without marking project dirty', async () => {
    const wrapper = mount(SettingsTabResources, {
      props: { info: { id: 'resources', label: 'Resources' } }
    });

    const previewPreset = wrapper.findComponent('[data-testid="resource-preview-preset"]');
    previewPreset.vm.$emit('update:modelValue', 'low');
    await nextTick();
    expect(previewPreset.text()).toContain('Low Quality');

    const preloadAudio = wrapper.find('[data-testid="resource-preview-preload-audio"] input[type="checkbox"]');
    expect(preloadAudio.element.checked).toBe(false);

    await preloadAudio.setValue(true);
    await nextTick();
    expect(previewPreset.text()).toContain('Custom');
    expect(projectStore.isDirty).toBe(false);
  });

  it('updates runtime settings in projectStore, marks project dirty, and tracks preset state', async () => {
    const wrapper = mount(SettingsTabResources, {
      props: { info: { id: 'resources', label: 'Resources' } }
    });

    const rtPreset = wrapper.findComponent('[data-testid="resource-runtime-preset"]');
    rtPreset.vm.$emit('update:modelValue', 'low');
    await nextTick();
    expect(projectStore.project.settings.resources.textureScale).toBe(0.5);
    expect(projectStore.project.settings.resources.maxDpr).toBe(0.75);
    expect(projectStore.isDirty).toBe(true);
    expect(rtPreset.text()).toContain('Low Quality');

    const rtScale = wrapper.findComponent('[data-testid="resource-runtime-texture-scale"]');
    rtScale.vm.$emit('update:modelValue', 0.25);
    await nextTick();
    expect(rtPreset.text()).toContain('Custom');

    const suspendCb = wrapper.find('[data-testid="resource-runtime-suspend-hidden"] input[type="checkbox"]');
    await suspendCb.setValue(false);
    expect(projectStore.project.settings.resources.suspendWhenHidden).toBe(false);
  });
});
