import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import CreateNewProjectPop from '@dashboards/layouts/CreateNewProjectPop.vue';

const mountModal = (props = {}) =>
  mount(CreateNewProjectPop, {
    props: { isOpen: true, ...props },
    global: {
      stubs: {
        Teleport: true
      }
    }
  });

describe('CreateNewProjectPop', () => {
  it('renders level menus, template browser, and emits templateId on create', async () => {
    const wrapper = mountModal();

    expect(wrapper.find('[data-testid="template-menu-all"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-menu-basic"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-menu-mechanic"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-menu-genre"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-card-empty"]').exists()).toBe(true);

    const nameInput = wrapper.find('[data-testid="project-name-input"] input');
    const submitBtn = wrapper.find('[data-testid="submit-create-project-btn"]');
    expect(submitBtn.attributes('disabled')).toBeUndefined();

    await nameInput.setValue('My Game');
    expect(submitBtn.attributes('disabled')).toBeUndefined();

    const descInput = wrapper.find('[data-testid="project-desc-input"] input');
    await descInput.setValue('Starter test');
    await submitBtn.trigger('click');

    expect(wrapper.emitted('create')).toEqual([
      [
        {
          name: 'My Game',
          description: 'Starter test',
          templateId: 'empty'
        }
      ]
    ]);
  });

  it('filters templates via level menu and search input', async () => {
    const wrapper = mountModal();

    await wrapper.find('[data-testid="template-menu-mechanic"]').trigger('click');
    expect(wrapper.find('[data-testid="template-card-empty"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="template-card-physics_playground"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-card-puzzle_grid"]').exists()).toBe(false);

    await wrapper.find('[data-testid="template-menu-genre"]').trigger('click');
    expect(wrapper.find('[data-testid="template-card-platformer"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-card-top_down"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-card-visual_novel"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-card-bullet_heaven"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-card-puzzle_grid"]').exists()).toBe(true);

    await wrapper.find('[data-testid="template-search-input"]').setValue('zzzz_no_match');
    expect(wrapper.text()).toContain('No templates match your search.');
    await wrapper.find('[data-testid="template-search-input"]').setValue('');

    await wrapper.find('[data-testid="template-menu-all"]').trigger('click');
    await wrapper.find('[data-testid="template-search-input"]').setValue('blank');
    expect(wrapper.find('[data-testid="template-card-empty"]').exists()).toBe(true);

    await wrapper.find('[data-testid="template-search-input"]').setValue('nonexistentnode');
    expect(wrapper.find('[data-testid="template-card-empty"]').exists()).toBe(false);
  });

  it('selects ui_button template and emits its templateId after searching by node name', async () => {
    const wrapper = mountModal();

    await wrapper.find('[data-testid="template-search-input"]').setValue('virtualAnalog');
    expect(wrapper.find('[data-testid="template-card-virtual_analog"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="template-card-ui_button"]').exists()).toBe(false);

    await wrapper.find('[data-testid="template-search-input"]').setValue('');
    await wrapper.find('[data-testid="template-card-ui_button"]').trigger('click');

    const nameInput = wrapper.find('[data-testid="project-name-input"] input');
    await nameInput.setValue('UI Demo');
    await nameInput.trigger('blur');

    await wrapper.find('[data-testid="submit-create-project-btn"]').trigger('click');

    expect(wrapper.emitted('create')).toEqual([
      [
        {
          name: 'UI Demo',
          description: '',
          templateId: 'ui_button'
        }
      ]
    ]);
  });
});
