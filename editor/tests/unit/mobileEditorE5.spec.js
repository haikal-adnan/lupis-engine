import { describe, it, expect, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import AssetItem from '@/features/assets/layouts/AssetItem.vue';
import PrefabItem from '@/features/prefabs/layouts/PrefabItem.vue';
import ScriptItem from '@/features/scripts/layouts/ScriptItem.vue';
import SceneNode from '@/features/scenes/layouts/SceneNode.vue';

describe('Mobile Editor Phase E5 — Touch Action Menus', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('emits contextmenu when tapping mobile actions button on AssetItem', async () => {
    const data = { id: 'a1', scriptId: 'hero', type: 'audio', isSynced: true };
    const wrapper = mount(AssetItem, { props: { data } });

    await wrapper.find('[data-testid="asset-item-actions-btn"]').trigger('click');
    const emitted = wrapper.emitted('contextmenu');
    expect(emitted).toBeTruthy();
    expect(emitted[0][1]).toEqual(data);
  });

  it('emits contextmenu when tapping mobile actions button on PrefabItem', async () => {
    const data = { id: 'p1', scriptId: 'DialogBox', type: 'ui' };
    const wrapper = mount(PrefabItem, { props: { data } });

    await wrapper.find('[data-testid="prefab-item-actions-btn"]').trigger('click');
    const emitted = wrapper.emitted('contextmenu');
    expect(emitted).toBeTruthy();
    expect(emitted[0][1]).toEqual(data);
  });

  it('emits contextmenu when tapping mobile actions button on ScriptItem', async () => {
    const data = { id: 's1', scriptId: 'MainDialogue', type: 'script' };
    const wrapper = mount(ScriptItem, { props: { data } });

    await wrapper.find('[data-testid="script-item-actions-btn"]').trigger('click');
    const emitted = wrapper.emitted('contextmenu');
    expect(emitted).toBeTruthy();
    expect(emitted[0][1]).toEqual(data);
  });

  it('emits contextmenu with node payload when tapping mobile actions button on SceneNode', async () => {
    const node = { id: 'e1', scriptId: 'bg_image', type: 'entity', visible: true, locked: false };
    const wrapper = mount(SceneNode, { props: { node, selectedIds: ['e1'] } });

    const actionBar = wrapper.find('.sticky.right-1');
    const btns = actionBar.findAll('button');
    expect(btns[0].attributes('data-testid')).toBe('hierarchy-node-actions-btn');
    expect(btns[1].attributes('data-testid')).toBe('hierarchy-node-lock-button');
    expect(btns[2].attributes('data-testid')).toBe('hierarchy-node-visibility-button');

    expect(actionBar.classes()).toContain('opacity-100');
    expect(btns[0].classes()).toContain('opacity-100');
    expect(btns[1].classes()).toContain('opacity-100');
    expect(btns[2].classes()).toContain('opacity-100');

    expect(actionBar.classes()).toContain('bg-blue-100');
    expect(actionBar.classes()).toContain('dark:bg-[#1e293b]');
    expect(actionBar.classes()).not.toContain('bg-[#1e293b]');

    await wrapper.find('[data-testid="hierarchy-node-actions-btn"]').trigger('click');
    const emitted = wrapper.emitted('contextmenu');
    expect(emitted).toBeTruthy();
    expect(emitted[0][0].node).toEqual(node);

    // Unselected unlocked visible node hides all 3 action buttons until hovered/selected
    await wrapper.setProps({ selectedIds: [] });
    expect(wrapper.find('.sticky.right-1').classes()).toContain('opacity-0');
  });
});
