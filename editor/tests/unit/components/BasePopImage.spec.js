import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import BasePopImage from '@components/overlay/BasePopImage.vue'
import { usePopImage } from '@composables/usePopImage.js'

describe('BasePopImage Component', () => {
  beforeEach(() => {
    const { state } = usePopImage()
    state.value = { isOpen: false, imageUrl: '', title: '' }
  })

  it('supports single-finger touch pan and reset', async () => {
    const { showImage } = usePopImage()
    const wrapper = mount(BasePopImage, {
      global: { stubs: { teleport: true } }
    })

    showImage('blob:http://localhost/sample.png', 'Sample')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[data-testid="pop-image-dialog"]').exists()).toBe(true)

    wrapper.vm.startDrag({ pointerId: 1, pointerType: 'touch', button: 0, clientX: 100, clientY: 120 })
    wrapper.vm.onDrag({ pointerId: 1, pointerType: 'touch', clientX: 150, clientY: 160 })
    expect(wrapper.vm.position).toEqual({ x: 50, y: 40 })

    wrapper.vm.stopDrag({ pointerId: 1 })
    expect(wrapper.vm.isDragging).toBe(false)

    await wrapper.find('[data-testid="pop-image-zoom-reset-btn"]').trigger('click')
    expect(wrapper.vm.position).toEqual({ x: 0, y: 0 })
    expect(wrapper.vm.scale).toBe(1)
  })

  it('supports two-finger pinch-to-zoom and continues panning with remaining finger', async () => {
    const { showImage } = usePopImage()
    const wrapper = mount(BasePopImage, {
      global: { stubs: { teleport: true } }
    })

    showImage('blob:http://localhost/sample.png', 'Sample')
    await wrapper.vm.$nextTick()

    wrapper.vm.startDrag({ pointerId: 1, pointerType: 'touch', button: 0, clientX: 100, clientY: 100 })
    wrapper.vm.startDrag({ pointerId: 2, pointerType: 'touch', button: 0, clientX: 200, clientY: 100 })
    expect(wrapper.vm.isPinching).toBe(true)

    // Spread from 100px to 250px -> scale 2.5
    wrapper.vm.onDrag({ pointerId: 2, pointerType: 'touch', clientX: 350, clientY: 100 })
    expect(wrapper.vm.scale).toBe(2.5)

    // Lift finger 2 -> finger 1 transitions seamlessly to pan
    wrapper.vm.stopDrag({ pointerId: 2 })
    expect(wrapper.vm.isPinching).toBe(false)
    expect(wrapper.vm.isDragging).toBe(true)

    const prevX = wrapper.vm.position.x
    wrapper.vm.onDrag({ pointerId: 1, pointerType: 'touch', clientX: 130, clientY: 100 })
    expect(wrapper.vm.position.x).toBe(prevX + 30)

    wrapper.vm.stopDrag({ pointerId: 1 })
    expect(wrapper.vm.isDragging).toBe(false)
  })

  it('zooms via toolbar buttons and clamps bounds', async () => {
    const { showImage } = usePopImage()
    const wrapper = mount(BasePopImage, {
      global: { stubs: { teleport: true } }
    })

    showImage('blob:http://localhost/sample.png', 'Sample')
    await wrapper.vm.$nextTick()

    await wrapper.find('[data-testid="pop-image-zoom-in-btn"]').trigger('click')
    expect(wrapper.vm.scale).toBe(1.5)

    await wrapper.find('[data-testid="pop-image-zoom-out-btn"]').trigger('click')
    expect(wrapper.vm.scale).toBe(1)
  })
})
