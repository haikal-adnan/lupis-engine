import { describe, expect, it, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import EditorSettingsModal from '@settings/projects/layouts/EditorSettingsModal.vue';
import { useProjectStore } from '@projects/projects.js';
import { useResourcePrefs, useConfirm } from '@composables/composables.js';

describe('EditorSettingsModal Integration', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    const { applyEditorPreset } = useResourcePrefs();
    applyEditorPreset('high');
  });

  it('renders settings sidebar with About tab and displays SettingsTabAbout when clicked', async () => {
    const projectStore = useProjectStore();
    projectStore.project = {
      id: 'test_proj_modal',
      name: 'Modal Test Project',
      version: '1.0.0',
      settings: { autoSave: { enabled: false, interval: 10 } }
    };

    const wrapper = mount(EditorSettingsModal, {
      props: {
        isOpen: true
      },
      global: {
        stubs: {
          teleport: true
        }
      }
    });

    // Check about tab button exists in sidebar
    const aboutTabBtn = wrapper.find('[data-testid="settings-tab-about"]');
    expect(aboutTabBtn.exists()).toBe(true);
    expect(aboutTabBtn.text()).toContain('About');

    // Click About tab
    await aboutTabBtn.trigger('click');

    // SettingsTabAbout content should now be rendered
    const aboutContent = wrapper.find('[data-testid="settings-tab-about-content"]');
    expect(aboutContent.exists()).toBe(true);
    expect(aboutContent.text()).toContain('Lupis Engine');
    expect(aboutContent.text()).toContain('0.1.0');
  });

  it('closes silently when only live editor settings change', async () => {
    const { resourcePrefs } = useResourcePrefs();
    const { state: confirmState } = useConfirm();
    confirmState.value.isOpen = false;

    const wrapper = mount(EditorSettingsModal, {
      props: { isOpen: true },
      global: { stubs: { teleport: true } }
    });

    resourcePrefs.editor.maxDpr = 1;
    resourcePrefs.editor.renderFpsCap = 30;
    await wrapper.find('[data-testid="close-settings-modal-btn"]').trigger('click');

    expect(wrapper.emitted('close')).toBeTruthy();
    expect(confirmState.value.isOpen).toBe(false);
  });

  it('prompts to restart editor canvas on close when texture/GPU settings change', async () => {
    const { resourcePrefs } = useResourcePrefs();
    const { state: confirmState, handleConfirm } = useConfirm();
    confirmState.value.isOpen = false;

    const reinitSpy = vi.fn();
    window.addEventListener('lupis:editor-reinit-canvas', reinitSpy);

    const wrapper = mount(EditorSettingsModal, {
      props: { isOpen: true },
      global: { stubs: { teleport: true } }
    });

    resourcePrefs.editor.textureScale = 0.5;
    await wrapper.find('[data-testid="close-settings-modal-btn"]').trigger('click');

    expect(wrapper.emitted('close')).toBeTruthy();
    expect(confirmState.value.isOpen).toBe(true);
    expect(confirmState.value.confirmText).toBe('Restart');

    handleConfirm();
    await vi.waitFor(() => {
      expect(reinitSpy).toHaveBeenCalledTimes(1);
    });

    window.removeEventListener('lupis:editor-reinit-canvas', reinitSpy);
  });
});
