import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AnimatorPanel from '@/features/animators/layouts/AnimatorPanel.vue'
import AnimatorTimeline from '@/features/animators/layouts/AnimatorTimeline.vue'
import AnimatorClip from '@/features/animators/layouts/AnimatorClip.vue'
import { useWorkspaceStore } from '@workspaces/workspaces.js'
import { useMobileEditor } from '@composables/useMobileEditor.js'
import { createMockEntity, setupMockSceneEnvironment } from '@tests/tests.js'

vi.mock('@composables/composables.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    usePopAlert: vi.fn(() => ({ showPop: vi.fn() })),
    usePrompt: vi.fn(() => ({ prompt: vi.fn().mockResolvedValue(null) })),
    useConfirm: vi.fn(() => ({ confirm: vi.fn().mockResolvedValue(true) }))
  }
})

function seedAnimatorEntity() {
  const workspaceStore = useWorkspaceStore()
  const entity = createMockEntity({
    name: 'Hero',
    entityType: 'sprite',
    attachComponents: {
      SpriteAnimator: {
        active: true,
        isPlaying: false,
        currentClip: 'clip_1',
        clips: [
          {
            id: 'cat_1',
            type: 'category',
            scriptId: 'Movement',
            isOpen: true,
            parentId: null
          },
          {
            id: 'clip_1',
            type: 'clip',
            scriptId: 'Walk',
            parentId: 'cat_1',
            assetId: null,
            fps: 12,
            isLooping: true,
            frames: ['s_0', 's_1'],
            sources: {
              s_0: { x: 0, y: 0, w: 32, h: 32 },
              s_1: { x: 32, y: 0, w: 32, h: 32 }
            },
            baseSize: { w: 32, h: 32 },
            pivot: { x: 0.5, y: 1 },
            frameIndex: 0
          }
        ]
      }
    }
  })

  setupMockSceneEnvironment({ entities: [entity], selectedEntityIds: [entity.id] })
  workspaceStore.openTab({ id: entity.id, name: 'Hero', type: 'animator', fixed: false })
  workspaceStore.setActiveTab(entity.id)
}

function dispatchPointer(target, type, init = {}) {
  const ev = new Event(type, { bubbles: true, cancelable: true })
  Object.assign(ev, {
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: 0,
    clientY: 0,
    ...init
  })
  target.dispatchEvent(ev)
}

describe('Animator mobile support and direct pan', () => {
  let mobile

  beforeEach(() => {
    setActivePinia(createPinia())
    mobile = useMobileEditor()
    mobile.resetPrefs()
    seedAnimatorEntity()
  })

  it('pans directly with left-click drag without Space and resets on zoom click', async () => {
    const wrapper = mount(AnimatorPanel, { attachTo: document.body })
    const viewport = wrapper.find('[data-testid="animator-panel-viewport"]')
    vi.spyOn(viewport.element, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300
    })

    // Trigger initial recenter with mocked rect
    const zoomBtn = wrapper.find('[data-testid="animator-panel-zoom-text"]')
    await zoomBtn.trigger('click')

    expect(viewport.classes()).toContain('cursor-grab')

    dispatchPointer(viewport.element, 'pointerdown', { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 100, clientY: 100 })
    await wrapper.vm.$nextTick()
    expect(viewport.classes()).toContain('cursor-grabbing')

    dispatchPointer(window, 'pointermove', { pointerId: 1, pointerType: 'mouse', clientX: 160, clientY: 140 })
    await wrapper.vm.$nextTick()

    const transformEl = viewport.element.querySelector('.origin-top-left')
    expect(transformEl.style.transform).toContain('translate3d(260px, 190px, 0)')

    // Right-click must not start panning
    dispatchPointer(window, 'pointerup', { pointerId: 1, pointerType: 'mouse' })
    dispatchPointer(viewport.element, 'pointerdown', { pointerId: 2, pointerType: 'mouse', button: 2, clientX: 50, clientY: 50 })
    dispatchPointer(window, 'pointermove', { pointerId: 2, pointerType: 'mouse', clientX: 120, clientY: 120 })
    await wrapper.vm.$nextTick()
    expect(transformEl.style.transform).toContain('translate3d(260px, 190px, 0)')

    // Window resize preserves pan offset
    window.dispatchEvent(new Event('resize'))
    await wrapper.vm.$nextTick()
    expect(transformEl.style.transform).toContain('translate3d(260px, 190px, 0)')

    // Clicking zoom readout resets camera
    await zoomBtn.trigger('click')
    expect(transformEl.style.transform).toContain('translate3d(200px, 150px, 0) scale(1)')

    wrapper.unmount()
  })

  it('supports touch pinch zoom and seamlessly resumes 1-finger pan after lifting one finger', async () => {
    const wrapper = mount(AnimatorPanel, { attachTo: document.body })
    const viewport = wrapper.find('[data-testid="animator-panel-viewport"]')
    vi.spyOn(viewport.element, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300
    })

    await wrapper.find('[data-testid="animator-panel-zoom-text"]').trigger('click')

    dispatchPointer(viewport.element, 'pointerdown', { pointerId: 10, pointerType: 'touch', clientX: 150, clientY: 150 })
    dispatchPointer(viewport.element, 'pointerdown', { pointerId: 11, pointerType: 'touch', clientX: 250, clientY: 150 })
    dispatchPointer(window, 'pointermove', { pointerId: 11, pointerType: 'touch', clientX: 350, clientY: 150 })
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[data-testid="animator-panel-zoom-text"]').text()).toContain('200%')

    // Lift finger 11, continue panning with finger 10
    dispatchPointer(window, 'pointerup', { pointerId: 11, pointerType: 'touch' })
    const transformEl = viewport.element.querySelector('.origin-top-left')
    const beforeSinglePan = transformEl.style.transform

    dispatchPointer(window, 'pointermove', { pointerId: 10, pointerType: 'touch', clientX: 180, clientY: 170 })
    await wrapper.vm.$nextTick()
    expect(transformEl.style.transform).not.toBe(beforeSinglePan)

    dispatchPointer(window, 'pointerup', { pointerId: 10, pointerType: 'touch' })
    wrapper.unmount()
  })

  it('renders mobile compact toolbar with strip/source toggle without duplicate test ids', async () => {
    mobile.mobilePrefs.authoringMobileMode = 'active'
    const wrapper = mount(AnimatorTimeline, { attachTo: document.body })

    expect(wrapper.find('[data-testid="animator-timeline-mobile-toolbar"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid="animator-timeline-play-toggle"]')).toHaveLength(1)
    expect(wrapper.findAll('[data-testid="animator-timeline-add-frame-btn"]')).toHaveLength(1)
    expect(wrapper.findAll('[data-testid="animator-timeline-frame-counter"]')).toHaveLength(1)

    const toggle = wrapper.find('[data-testid="animator-timeline-mobile-view-toggle"]')
    const inspector = wrapper.find('[data-testid="animator-timeline-source-inspector"]')
    expect(toggle.text()).toBe('Source')
    expect(inspector.element.style.display).toBe('none')

    await toggle.trigger('click')
    expect(toggle.text()).toBe('Frames')
    expect(inspector.element.style.display).not.toBe('none')

    wrapper.unmount()
  })

  it('keeps desktop 3-column timeline layout when mobile mode is inactive', () => {
    mobile.mobilePrefs.authoringMobileMode = 'disable'
    const wrapper = mount(AnimatorTimeline, { attachTo: document.body })

    expect(wrapper.find('[data-testid="animator-timeline-mobile-toolbar"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="animator-timeline-section"]').classes()).toContain('flex-row')
    expect(wrapper.find('[data-testid="animator-timeline-source-inspector"]').element.style.display).not.toBe('none')

    wrapper.unmount()
  })

  it('opens node action menu from button on category and clip nodes in AnimatorClip', async () => {
    const wrapper = mount(AnimatorClip, { attachTo: document.body })
    const actionButtons = wrapper.findAll('[data-testid="animator-tree-node-actions-btn"]')
    expect(actionButtons.length).toBe(2)

    // Open category menu
    await actionButtons[0].trigger('click')
    let menu = document.body.querySelector('[data-testid="context-menu"]')
    expect(menu).toBeTruthy()
    expect(menu.textContent).toContain('Add Clip')
    expect(menu.textContent).toContain('Rename')
    expect(menu.textContent).toContain('Delete')

    // Open clip menu
    await actionButtons[1].trigger('click')
    menu = document.body.querySelector('[data-testid="context-menu"]')
    expect(menu.textContent).toContain('Copy')
    expect(menu.textContent).toContain('Cut')
    expect(menu.textContent).toContain('Delete Clip')

    wrapper.unmount()
  })
})
