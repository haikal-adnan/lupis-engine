import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { setActivePinia, createPinia } from 'pinia';
import BottomBar from '@/layouts/parts/BottomBar.vue';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useFolderStore } from '@folders/folders.js';
import { createMockEntity, setupMockSceneEnvironment } from '@tests/tests.js';

describe('BottomBar Layout Component', () => {
  let workspaceStore;
  let folderStore;

  beforeEach(() => {
    setActivePinia(createPinia());
    workspaceStore = useWorkspaceStore();
    folderStore = useFolderStore();
  });

  it('renders visible tabs correctly and switches section on click', async () => {
    folderStore.switchSection = vi.fn();

    const wrapper = mount(BottomBar);

    // Initial tab is assets
    expect(wrapper.find('[data-testid="bottom-tab-assets"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-tab-scripts"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-tab-prefabs"]').exists()).toBe(true);

    // Click Scripts tab
    await wrapper.find('[data-testid="bottom-tab-scripts"]').trigger('click');

    expect(workspaceStore.activeBottomTabId).toBe('scripts');
    expect(folderStore.switchSection).toHaveBeenCalledWith('scripts', 'assets');

    // Click Prefabs tab
    await wrapper.find('[data-testid="bottom-tab-prefabs"]').trigger('click');

    expect(workspaceStore.activeBottomTabId).toBe('prefabs');
    expect(folderStore.switchSection).toHaveBeenCalledWith('prefabs', 'scripts');
  });

  it('toggles bottom bar when clicking currently active tab while open', async () => {
    workspaceStore.activeBottomTabId = 'assets';
    workspaceStore.isBottomBarOpen = true;

    const wrapper = mount(BottomBar);

    await wrapper.find('[data-testid="bottom-tab-assets"]').trigger('click');

    expect(workspaceStore.isBottomBarOpen).toBe(false);
  });

  it('shows only Nodes and Console tabs in diagram mode and resets when leaving', async () => {
    workspaceStore.openTab({ id: 'script_1', name: 'MainScript', type: 'diagram' });

    const wrapper = mount(BottomBar);

    expect(wrapper.find('[data-testid="bottom-tab-nodes"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-tab-console"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="bottom-tab-assets"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="bottom-tab-scripts"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="bottom-tab-prefabs"]').exists()).toBe(false);
    expect(workspaceStore.activeBottomTabId).toBe('nodes');

    await wrapper.find('[data-testid="bottom-tab-nodes"]').trigger('click');
    expect(workspaceStore.isBottomBarOpen).toBe(true);

    workspaceStore.setActiveTab('scene');
    expect(workspaceStore.isBottomBarOpen).toBe(false);
    expect(workspaceStore.activeBottomTabId).toBe('assets');
  });

  it('auto-closes bottom bar when active bottom tab is not allowed in the target tab', () => {
    const animatorEntity = createMockEntity({
      name: 'Hero',
      entityType: 'sprite',
      attachComponents: { SpriteAnimator: { active: true, clips: [] } }
    });
    setupMockSceneEnvironment({ entities: [animatorEntity], selectedEntityIds: [animatorEntity.id] });

    // Scene console open -> Animator (only timeline & assets) should auto-close
    workspaceStore.setActiveBottomTab('console');
    expect(workspaceStore.isBottomBarOpen).toBe(true);
    workspaceStore.openTab({ id: animatorEntity.id, name: 'Hero', type: 'animator', fixed: false });
    expect(workspaceStore.isBottomBarOpen).toBe(false);
    expect(workspaceStore.activeBottomTabId).toBe('timeline');

    // Animator timeline open -> Scene should auto-close
    workspaceStore.setActiveBottomTab('timeline');
    expect(workspaceStore.isBottomBarOpen).toBe(true);
    workspaceStore.setActiveTab('scene');
    expect(workspaceStore.isBottomBarOpen).toBe(false);
    expect(workspaceStore.activeBottomTabId).toBe('assets');

    // Scene assets open -> Animator keeps assets open
    workspaceStore.setActiveBottomTab('assets');
    workspaceStore.setActiveTab(animatorEntity.id);
    expect(workspaceStore.isBottomBarOpen).toBe(true);
    expect(workspaceStore.activeBottomTabId).toBe('assets');

    // Animator assets open -> Diagram (only nodes & console) should auto-close
    workspaceStore.openTab({ id: 'script_2', name: 'Logic', type: 'diagram' });
    expect(workspaceStore.isBottomBarOpen).toBe(false);
    expect(workspaceStore.activeBottomTabId).toBe('nodes');

    // Diagram console open -> Scene keeps console open
    workspaceStore.setActiveBottomTab('console');
    workspaceStore.setActiveTab('scene');
    expect(workspaceStore.isBottomBarOpen).toBe(true);
    expect(workspaceStore.activeBottomTabId).toBe('console');

    // Scene console open -> Settings (no bottom bar) -> Animator auto-closes
    workspaceStore.openProjectSettingsTab();
    workspaceStore.setActiveTab(animatorEntity.id);
    expect(workspaceStore.isBottomBarOpen).toBe(false);
    expect(workspaceStore.activeBottomTabId).toBe('timeline');
  });
});
