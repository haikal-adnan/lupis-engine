import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import SettingsTabPreferences from '@settings/projects/layouts/section/SettingsTabPreferences.vue';

import { useTheme, useMobileEditor } from '@composables/composables.js';
import { useProjectStore } from '@projects/projects.js';

describe('SettingsTabPreferences Integration', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const { isDark } = useTheme();
    isDark.value = false;
    document.documentElement.classList.remove('dark');
    localStorage.clear();

    const projectStore = useProjectStore();
    projectStore.project = {
      name: 'Test Project',
      settings: {
        codeEditor: { zoom: 100 },
        showRulers: true,
        ui: { active: true, showUIBorder: true, smartGuides: true },
        grid: { visible: true, snap: false, width: 32, height: 32, color: '#ffffff', opacity: 0.1 }
      }
    };
  });

  it('renders theme mode quick toggle', () => {
    const wrapper = mount(SettingsTabPreferences, {
      props: {
        info: { id: 'preferences', label: 'Preferences', desc: 'Editor preferences' }
      }
    });

    expect(wrapper.find('[data-testid="theme-toggle-btn"]').exists()).toBe(true);
  });

  it('does not render performance and motion toggle', () => {
    const wrapper = mount(SettingsTabPreferences);
    expect(wrapper.find('[data-testid="preferences-reduce-motion-toggle"]').exists()).toBe(false);
  });

  it('renders code zoom level percentage with current project value and updates it', async () => {
    const projectStore = useProjectStore();
    const wrapper = mount(SettingsTabPreferences);

    const zoomInput = wrapper.find('[data-testid="preferences-code-zoom-input"] input');
    expect(zoomInput.exists()).toBe(true);
    expect(zoomInput.element.value).toBe('100');

    await zoomInput.setValue('120');
    await zoomInput.trigger('change');

    expect(projectStore.project.settings.codeEditor.zoom).toBe(120);
  });

  it('toggles theme between dark and light via quick toggle button', async () => {
    const wrapper = mount(SettingsTabPreferences);

    const toggleBtn = wrapper.find('[data-testid="theme-toggle-btn"]');
    await toggleBtn.trigger('click');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(toggleBtn.attributes('data-theme')).toBe('dark');

    await toggleBtn.trigger('click');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(toggleBtn.attributes('data-theme')).toBe('light');
  });

  it('disables the three touch checkboxes when authoringMobileMode is disable while keeping In-Page Preview active', async () => {
    const { mobilePrefs } = useMobileEditor();
    mobilePrefs.authoringMobileMode = 'disable';
    mobilePrefs.inPagePreview = false;

    const wrapper = mount(SettingsTabPreferences);

    const inPageInput = wrapper.find('[data-testid="settings-inpage-preview-checkbox"] input[type="checkbox"]');
    expect(inPageInput.exists()).toBe(true);
    expect(inPageInput.attributes('disabled')).toBeUndefined();
    await inPageInput.setValue(true);
    expect(mobilePrefs.inPagePreview).toBe(true);

    const ids = [
      'preferences-mobile-one-finger-pan',
      'preferences-mobile-large-handles',
      'preferences-mobile-tap-connect'
    ];

    for (const id of ids) {
      const input = wrapper.find(`[data-testid="${id}"] input[type="checkbox"]`);
      expect(input.attributes('disabled')).toBeDefined();
    }

    mobilePrefs.authoringMobileMode = 'active';
    await wrapper.vm.$nextTick();

    for (const id of ids) {
      const input = wrapper.find(`[data-testid="${id}"] input[type="checkbox"]`);
      expect(input.attributes('disabled')).toBeUndefined();
    }
  });

  it('renders Grid & Guides controls (grid, rulers, UI bounds, smart guides) and Reset Local Preferences', async () => {
    const projectStore = useProjectStore();
    const wrapper = mount(SettingsTabPreferences);

    expect(wrapper.find('[data-testid="settings-section-grid-guides"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="preferences-grid-visible-toggle"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="preferences-grid-snap-toggle"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="preferences-show-rulers-toggle"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="preferences-show-ui-bounds-toggle"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="settings-smart-guides-checkbox"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="preferences-reset-local-btn"]').exists()).toBe(true);

    const smartGuidesInput = wrapper.find('[data-testid="settings-smart-guides-checkbox"] input[type="checkbox"]');
    await smartGuidesInput.setValue(false);
    expect(projectStore.project.settings.ui.smartGuides).toBe(false);
  });
});
