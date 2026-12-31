import { describe, expect, it, vi, beforeEach } from 'vitest';
import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import ProjectSettingsPanel from '@settings/projects/layouts/ProjectSettingsPanel.vue';
import { useProjectStore } from '@projects/projects.js';
import { useResourcePrefs, useConfirm } from '@composables/composables.js';

describe('ProjectSettingsPanel Integration', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    const { applyEditorPreset } = useResourcePrefs();
    applyEditorPreset('high');
  });

  it('renders sidebar tabs, content header, and switches to About section', async () => {
    const projectStore = useProjectStore();
    projectStore.project = {
      id: 'test_proj_tab',
      name: 'Tab Test Project',
      version: '1.0.0',
      settings: { autoSave: { enabled: false, interval: 10 } }
    };

    const wrapper = mount(ProjectSettingsPanel);
    await nextTick();

    expect(wrapper.find('[data-testid="project-settings-panel"]').exists()).toBe(true);
    expect(wrapper.find('h1').text()).toBe('Project Info');
    expect(wrapper.text()).not.toContain('On this page');
    expect(wrapper.text()).toContain('Project Identity');

    const aboutTabBtn = wrapper.find('[data-testid="settings-tab-about"]');
    expect(aboutTabBtn.exists()).toBe(true);
    expect(aboutTabBtn.text()).toContain('About');

    await aboutTabBtn.trigger('click');
    await nextTick();

    expect(wrapper.find('h1').text()).toBe('About');
    const aboutContent = wrapper.find('[data-testid="settings-tab-about-content"]');
    expect(aboutContent.exists()).toBe(true);
    expect(aboutContent.text()).toContain('Lupis Engine');
    expect(aboutContent.text()).toContain('0.2.0');
  });

  it('unmounts silently when only live editor settings change', async () => {
    const { resourcePrefs } = useResourcePrefs();
    const { state: confirmState } = useConfirm();
    confirmState.value.isOpen = false;

    const wrapper = mount(ProjectSettingsPanel);

    resourcePrefs.editor.maxDpr = 1;
    resourcePrefs.editor.renderFpsCap = 30;
    wrapper.unmount();

    expect(confirmState.value.isOpen).toBe(false);
  });

  it('prompts to restart editor canvas on unmount when texture/GPU settings change', async () => {
    const { resourcePrefs } = useResourcePrefs();
    const { state: confirmState, handleConfirm } = useConfirm();
    confirmState.value.isOpen = false;

    const reinitSpy = vi.fn();
    window.addEventListener('lupis:editor-reinit-canvas', reinitSpy);

    const wrapper = mount(ProjectSettingsPanel);

    resourcePrefs.editor.textureScale = 0.5;
    wrapper.unmount();

    expect(confirmState.value.isOpen).toBe(true);
    expect(confirmState.value.confirmText).toBe('Restart');

    handleConfirm();
    await vi.waitFor(() => {
      expect(reinitSpy).toHaveBeenCalledTimes(1);
    });

    window.removeEventListener('lupis:editor-reinit-canvas', reinitSpy);
  });
});
