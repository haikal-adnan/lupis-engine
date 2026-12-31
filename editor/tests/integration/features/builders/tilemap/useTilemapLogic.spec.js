import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { nextTick, defineComponent } from 'vue'
import { mount } from '@vue/test-utils'
import { useTilemapLogic } from '@builders/builders.js'
import { useSceneStore } from '@scenes/scenes.js'
import { useWorkspaceStore } from '@workspaces/workspaces.js'
import { useAssetStore } from '@assets/assets.js'
import { engineBridge } from '@engines/engines.js'
import { setupMockSceneEnvironment, createMockEntity } from '@tests/tests.js'
import { GenerateUUID } from '@utils/utils.js'

/**
 * Helper untuk membuat mock entity yang dilengkapi dengan komponen Tilemap
 * dan data Asset dummy untuk pengujian Tilemap Logic & Tools.
 */
function createMockTilemapEntity({
  entityId = `entity_tilemap_${GenerateUUID().split('-')[0]}`,
  assetId = `asset_tileset_${GenerateUUID().split('-')[0]}`,
  assetName = 'world_tileset.png',
  tileWidth = 16,
  tileHeight = 16,
  data = {},
  ...overrides
} = {}) {
  const mockAsset = {
    id: assetId,
    scriptId: assetName,
    name: assetName,
    type: 'texture',
    fileKey: `fk_${assetId}`,
    meta: {
      extension: '.png',
      dimensions: { w: 160, h: 160 }
    }
  }

  const initialData = overrides.data || data

  const entity = createMockEntity({
    id: entityId,
    name: overrides.name || 'Tilemap Entity',
    entityType: 'tilemap',
    ...overrides,
    attachComponents: {
      Tilemap: {
        assetId,
        width: tileWidth,
        height: tileHeight,
        opacity: 1,
        isSolid: false,
        filterMode: 'pixelated',
        data: initialData,
        ...(overrides.tilemapComponent || {})
      },
      ...(overrides.attachComponents || {})
    }
  })

  return {
    entity,
    mockAsset,
    defaultTilemapConfig: {
      width: tileWidth,
      height: tileHeight,
      data: initialData
    }
  }
}

vi.mock('@engines/engines.js', () => ({
  engineBridge: {
    updateComponentProp: vi.fn(),
    onToolPickup: vi.fn()
  }
}))

describe('useTilemapLogic Integration', () => {
  let sceneStore
  let workspaceStore
  let assetStore
  let mockTilemapData

  beforeEach(() => {
    setActivePinia(createPinia())

    sceneStore = useSceneStore()
    workspaceStore = useWorkspaceStore()
    assetStore = useAssetStore()

    mockTilemapData = createMockTilemapEntity({ name: 'Level 1 Tilemap' })
    const { entity, mockAsset } = mockTilemapData

    setupMockSceneEnvironment({ entities: [entity] })
    assetStore.initAssets([mockAsset])

    sceneStore.selectedEntityIds = [entity.id]

    workspaceStore.openTab({
      id: entity.id,
      name: entity.name,
      type: 'tilemap'
    })
    workspaceStore.setActiveTab(entity.id)
  })

  afterEach(() => {
    vi.clearAllMocks()
    vi.restoreAllMocks()
  })

  describe('Entity Selection and Tilemap Identification', () => {
    it('resolves selected entity and tilemap component status correctly', () => {
      // Arrange & Act
      const logic = useTilemapLogic()

      // Assert
      expect(logic.selectedEntity.value?.id).toBe(mockTilemapData.entity.id)
      expect(logic.hasTilemap.value).toBe(true)
      expect(logic.width.value).toBe(16)
      expect(logic.height.value).toBe(16)
      expect(logic.assetScriptId.value).toBe(mockTilemapData.mockAsset.scriptId)
    })

    it('opens tilemap editor tab in workspace store', () => {
      // Arrange
      const logic = useTilemapLogic()

      // Act
      logic.openTilemapEditor()

      // Assert
      expect(workspaceStore.activeTab.id).toBe(mockTilemapData.entity.id)
      expect(workspaceStore.activeTab.type).toBe('tilemap')
    })
  })

  describe('Component Properties Data Binding and Synchronization', () => {
    it('updates component property across scene store and engine bridge while recording history', () => {
      // Arrange
      const logic = useTilemapLogic()
      const entityId = mockTilemapData.entity.id

      // Act
      logic.width.value = 32

      // Assert
      const entityInStore = sceneStore.activeScene.entities.find(e => e.id === entityId)
      expect(entityInStore.components.Tilemap.width).toBe(32)

      expect(engineBridge.updateComponentProp).toHaveBeenCalledWith({
        entityId,
        componentName: 'Tilemap',
        path: 'width',
        value: 32
      })

      // Act: Undo
      logic.undo()

      // Assert
      expect(entityInStore.components.Tilemap.width).toBe(16)
    })

    it('fetches texture URL when assetId changes', async () => {
      // Arrange
      const logic = useTilemapLogic()
      const newAssetId = 'asset_new_tileset_123'
      
      const spyGetUrl = vi.spyOn(assetStore, 'getAssetUrlById').mockResolvedValue('blob:http://localhost/tileset.png')

      // Act
      logic.assetId.value = newAssetId
      await nextTick()

      // Assert
      expect(spyGetUrl).toHaveBeenCalledWith(newAssetId)
      expect(logic.currentTextureUrl.value).toBe('blob:http://localhost/tileset.png')
    })
  })

  describe('Palette Selection and Tool Pickup', () => {
    it('applies tile data mutation to scene store and engine bridge', () => {
      // Arrange
      const logic = useTilemapLogic()
      const entityId = mockTilemapData.entity.id
      const newMapData = { '0,0': 1, '1,0': 2 }

      // Act
      logic.applyTileDataMutation(newMapData)

      // Assert
      const entityInStore = sceneStore.activeScene.entities.find(e => e.id === entityId)
      expect(entityInStore.components.Tilemap.data).toEqual(newMapData)
      expect(engineBridge.updateComponentProp).toHaveBeenCalledWith({
        entityId,
        componentName: 'Tilemap',
        path: 'data',
        value: newMapData
      })
    })

    it('handles region selection on palette in select mode and sets workspace brush tool', () => {
      // Arrange
      const logic = useTilemapLogic()
      logic.setPaletteMode('select')

      logic.viewportRef.value = {
        setPointerCapture: vi.fn(),
        releasePointerCapture: vi.fn(),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600, x: 0, y: 0 })
      }

      logic.viewX.value = 0
      logic.viewY.value = 0

      const fakePointerDown = { pointerId: 1, button: 0, clientX: 32, clientY: 32 }
      const fakePointerUp = { pointerId: 1, button: 0, clientX: 32, clientY: 32 }

      // Act
      logic.onPointerDown(fakePointerDown)
      expect(logic.isSelecting.value).toBe(true)

      logic.onPointerUp(fakePointerUp)

      // Assert
      expect(logic.isSelecting.value).toBe(false)
      expect(logic.hasSelection.value).toBe(true)
      expect(workspaceStore.activeTool).toBe('brush')
    })
  })

  describe('Workspace Tool and Context Interaction', () => {
    it('synchronizes workspace tool and context opacity controls', () => {
      // Arrange
      const logic = useTilemapLogic()

      // Act
      logic.setTool('eraser')
      logic.setContextOpacity(0.8)

      // Assert
      expect(workspaceStore.activeTool).toBe('eraser')
      expect(workspaceStore.tilemapContext.opacity).toBe(0.8)
    })

    it('toggles tilemap context visibility correctly', () => {
      // Arrange
      const logic = useTilemapLogic()
      const initialVisibility = workspaceStore.tilemapContext.showOthers

      // Act
      logic.toggleContextVisibility()

      // Assert
      expect(workspaceStore.tilemapContext.showOthers).toBe(!initialVisibility)
    })

    it('toggles tilemap grid visibility correctly', () => {
      // Arrange
      const logic = useTilemapLogic()
      expect(workspaceStore.tilemapContext.showGrid).toBe(true)

      // Act
      logic.toggleGridVisibility()

      // Assert
      expect(workspaceStore.tilemapContext.showGrid).toBe(false)

      // Act again
      logic.toggleGridVisibility()
      expect(workspaceStore.tilemapContext.showGrid).toBe(true)

      // Act with setGridVisibility
      logic.setGridVisibility(false)
      expect(workspaceStore.tilemapContext.showGrid).toBe(false)
    })

    it('toggles palette grid visibility correctly', () => {
      // Arrange
      const logic = useTilemapLogic()
      expect(logic.showPaletteGrid.value).toBe(true)

      // Act
      logic.togglePaletteGrid()

      // Assert
      expect(logic.showPaletteGrid.value).toBe(false)

      // Act again
      logic.togglePaletteGrid()
      expect(logic.showPaletteGrid.value).toBe(true)
    })
  })

  describe('[Bad Path] Edge Cases and Error Handling', () => {
    it('[Bad Path] handles asset URL fetch rejection gracefully', async () => {
      // Arrange
      const logic = useTilemapLogic()
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      vi.spyOn(assetStore, 'getAssetUrlById').mockRejectedValueOnce(new Error('Asset non-existent'))

      // Act
      logic.assetId.value = 'invalid_asset_id'
      await nextTick()

      // Assert
      expect(logic.currentTextureUrl.value).toBeNull()
      expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to load tilemap texture URL:', expect.any(Error))

      consoleErrorSpy.mockRestore()
    })

    it('[Bad Path] ignores property mutation when no entity is selected', () => {
      // Arrange
      const logic = useTilemapLogic()
      sceneStore.activeScene.entities = []
      sceneStore.selectedEntityIds = []

      // Act
      logic.width.value = 64
      logic.applyTileDataMutation({ '0,0': 1 })

      // Assert
      expect(logic.selectedEntity.value).toBeNull()
      expect(engineBridge.updateComponentProp).not.toHaveBeenCalled()
    })
  })

  describe('Phase 4 & 5 Bugfix Verification (TM-05, TM-07, TM-09, TM-12)', () => {
    it('TM-07: registers engineBridge.onToolPickup only once on host component and ignores child unmounts', () => {
      const Child = defineComponent({
        setup() {
          useTilemapLogic()
          return () => null
        }
      })
      const Host = defineComponent({
        components: { Child },
        setup() {
          useTilemapLogic({ bindGlobalListeners: true })
          return {}
        },
        template: '<div><Child v-if="showChild" /><Child /></div>',
        data: () => ({ showChild: true })
      })

      const wrapper = mount(Host)
      expect(engineBridge.onToolPickup).toHaveBeenCalledTimes(1)
      expect(typeof engineBridge.onToolPickup.mock.calls[0][0]).toBe('function')

      // Unmounting one child must NOT clear pickup listener
      wrapper.setData({ showChild: false })
      return nextTick().then(() => {
        expect(engineBridge.onToolPickup).toHaveBeenCalledTimes(1)

        // Unmounting host clears pickup listener once
        wrapper.unmount()
        expect(engineBridge.onToolPickup).toHaveBeenCalledTimes(2)
        expect(engineBridge.onToolPickup).toHaveBeenLastCalledWith(null)
      })
    })

    it('TM-05: Space does not permanently switch activeTool to hand and only pans palette while hovering', () => {
      let hostLogic = null
      const Host = defineComponent({
        setup() {
          hostLogic = useTilemapLogic({ bindGlobalListeners: true })
          return () => null
        }
      })

      const wrapper = mount(Host)
      workspaceStore.setTool('select')

      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }))
      expect(workspaceStore.activeTool).toBe('select')

      hostLogic.isHovering.value = true
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }))
      expect(hostLogic.effectiveMode.value).toBe('pan')
      expect(workspaceStore.activeTool).toBe('select')

      window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' }))
      expect(hostLogic.effectiveMode.value).toBe('select')
      hostLogic.isHovering.value = false

      wrapper.unmount()
    })

    it('TM-12: Clear Tilemap via applyTileDataMutation is recorded in history and undoable', () => {
      const logic = useTilemapLogic()
      const entityId = mockTilemapData.entity.id
      const entityInStore = sceneStore.activeScene.entities.find(e => e.id === entityId)
      entityInStore.components.Tilemap.data = { '1,1': 4 }

      logic.applyTileDataMutation({}, 'Clear Tilemap')
      expect(entityInStore.components.Tilemap.data).toEqual({})

      logic.undo()
      expect(entityInStore.components.Tilemap.data).toEqual({ '1,1': 4 })
    })

    it('TM-09: resets invalid activeTool to select when switching from shape_editor to tilemap tab', () => {
      workspaceStore.openTab({ id: 'shape_1', name: 'Shape', type: 'shape_editor' })
      workspaceStore.setTool('polygon')
      expect(workspaceStore.activeTool).toBe('polygon')

      workspaceStore.setActiveTab(mockTilemapData.entity.id)
      expect(workspaceStore.activeTool).toBe('select')
    })

    it('syncs marqueeMode button with Ctrl hold/release (Ctrl has priority and preserves activeTool on temporary hold)', () => {
      const Host = defineComponent({
        setup() {
          useTilemapLogic({ bindGlobalListeners: true })
          return () => null
        }
      })

      const wrapper = mount(Host)

      // 1. Marquee OFF + hold Ctrl while on brush -> turns ON (keeps brush tool), release -> turns OFF
      workspaceStore.setTileSelection({ x: 0, y: 0, w: 1, h: 1 })
      expect(workspaceStore.activeTool).toBe('brush')
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(false)

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control' }))
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(true)
      expect(workspaceStore.activeTool).toBe('brush')

      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control' }))
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(false)
      expect(workspaceStore.activeTool).toBe('brush')

      // 2. Marquee ON via button + hold Ctrl -> stays ON (no-op), release Ctrl -> turns OFF
      workspaceStore.setMarqueeMode(true)
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(true)
      expect(workspaceStore.activeTool).toBe('select')

      const spy = vi.spyOn(workspaceStore, 'setMarqueeMode')
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control' }))
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(true)
      expect(spy).not.toHaveBeenCalled()

      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Control' }))
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(false)
      expect(spy).toHaveBeenCalledWith(false)
      spy.mockRestore()

      // 3. Blur resets stuck Ctrl marquee, but does NOT reset button-only marquee
      workspaceStore.setMarqueeMode(true)
      window.dispatchEvent(new Event('blur'))
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(true)

      workspaceStore.setMarqueeMode(false)
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control' }))
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(true)
      window.dispatchEvent(new Event('blur'))
      expect(workspaceStore.tilemapContext.marqueeMode).toBe(false)

      wrapper.unmount()
    })
  })
})