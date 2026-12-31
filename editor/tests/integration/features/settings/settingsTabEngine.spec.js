import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import SettingsTabEngine from '@settings/projects/layouts/section/SettingsTabEngine.vue';
import { useProjectStore } from '@projects/projects.js';
import { useSceneStore } from '@scenes/scenes.js';

describe('SettingsTabEngine Integration - Engine & Display Settings', () => {
  let projectStore;
  let sceneStore;

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();

    projectStore = useProjectStore();
    sceneStore = useSceneStore();

    projectStore.project = {
      id: 'proj_engine_test',
      name: 'Engine Settings Test',
      settings: {
        tickRate: 60,
        ui: {
          width: 1920,
          height: 1080,
          showUIBorder: true,
          active: true,
          smartGuides: true
        }
      }
    };
  });

  it('removes Global Background, Override Nodes, Smart Guides, and In-Page Preview from Engine & Display', () => {
    const wrapper = mount(SettingsTabEngine, {
      props: {
        info: { id: 'engine', label: 'Engine & Display', desc: 'Engine settings.' }
      }
    });

    expect(wrapper.text()).not.toContain('Global Background');
    expect(wrapper.find('[data-testid="settings-engine-override-nodes-btn"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="settings-smart-guides-checkbox"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="settings-inpage-preview-checkbox"]').exists()).toBe(false);
  });

  it('renders Default Texture Filter and Audio Defaults and updates projectStore', async () => {
    const wrapper = mount(SettingsTabEngine, {
      props: {
        info: { id: 'engine', label: 'Engine & Display', desc: 'Engine settings.' }
      }
    });

    expect(wrapper.find('[data-testid="settings-default-filter-mode-select"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="settings-audio-master-volume"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="settings-audio-background-mute"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="settings-audio-sfx-volume"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="settings-audio-voice-mute"]').exists()).toBe(true);

    const masterVol = wrapper.find('[data-testid="settings-audio-master-volume"] input');
    await masterVol.setValue('50');
    await masterVol.trigger('blur');
    expect(projectStore.project.settings.audio.master.volume).toBe(50);

    const sfxMute = wrapper.find('[data-testid="settings-audio-sfx-mute"] input[type="checkbox"]');
    await sfxMute.setValue(true);
    expect(projectStore.project.settings.audio.sfx.isMute).toBe(true);
  });
});
