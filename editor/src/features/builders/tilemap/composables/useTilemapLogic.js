import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useSceneStore, useEntityActions } from '@scenes/scenes.js';
import { useAssetStore } from '@assets/assets.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { engineBridge } from '@engines/engines.js';
import { useTilemapNavigation } from '@builders/builders.js';
import { useTilemapHistory } from '@historys/historys.js';

const isPaletteHovering = ref(false);
const isPaletteSpacePressed = ref(false);
let isCtrlPressedForMarquee = false;

export function useTilemapLogic({ bindGlobalListeners = false } = {}) {
  const sceneStore = useSceneStore();
  const { updateComponentProp } = useEntityActions();
  const assetStore = useAssetStore();
  const workspaceStore = useWorkspaceStore();
  const tilemapHistory = useTilemapHistory();

  const { activeTool, tilemapContext: context } = storeToRefs(workspaceStore);

  const selectedEntity = computed(() => {
    if (!sceneStore.activeScene) return null;

    const activeTab = workspaceStore.activeTab;
    if (activeTab && activeTab.type === 'tilemap' && activeTab.id) {
      const entByTab = sceneStore.activeScene.entities.find(e => String(e.id) === String(activeTab.id));
      if (entByTab) return entByTab;
    }

    const id = sceneStore.selectedEntityIds[0];
    if (!id) return null;
    return sceneStore.activeScene.entities.find(e => String(e.id) === String(id)) || null;
  });

  // Auto-close tab if entity becomes a prefab or deleted
  watch(
    [() => workspaceStore.activeTab, () => selectedEntity.value?.id, () => selectedEntity.value?.prefabId],
    ([activeTab, entityId, prefabId]) => {
      if (activeTab?.type !== 'tilemap') return;
      if (!entityId || prefabId) {
        workspaceStore.closeTab(activeTab.id);
      }
    },
    { immediate: true }
  );

  const hasTilemap = computed(() => !!selectedEntity.value?.components?.Tilemap);

  function bindComponentProp(compName, propName) {
    return computed({
      get: () => selectedEntity.value?.components?.[compName]?.[propName],
      set: (val) => {
        if (!selectedEntity.value) return;
        const entityId = selectedEntity.value.id;
        const oldVal = selectedEntity.value.components?.[compName]?.[propName];

        if (JSON.stringify(oldVal) === JSON.stringify(val)) return;

        tilemapHistory.recordTilemapPropChange(entityId, propName, oldVal, val);

        updateComponentProp(entityId, compName, propName, val);
      }
    });
  }

  const currentTextureUrl = ref(null);
  const assetId = bindComponentProp('Tilemap', 'assetId');
  const assetScriptId = computed(() => {
    if (!assetId.value) return null;
    const asset = assetStore.getAssetById(assetId.value);
    return asset ? (asset.scriptId || asset.id) : assetId.value;
  });
  const width = bindComponentProp('Tilemap', 'width');   // 1 Tile Width (px)
  const height = bindComponentProp('Tilemap', 'height'); // 1 Tile Height (px)

  watch(
    () => assetId.value,
    async (newAssetId) => {
      if (!newAssetId) {
        currentTextureUrl.value = null;
        return;
      }
      try {
        const url = await assetStore.getAssetUrlById(newAssetId);
        currentTextureUrl.value = url;
      } catch (err) {
        console.error('Failed to load tilemap texture URL:', err);
        currentTextureUrl.value = null;
      }
    },
    { immediate: true }
  );

  function openTilemapEditor() {
    const entity = selectedEntity.value;
    if (!entity || entity.prefabId) return;

    workspaceStore.openTab({
      id: entity.id,
      name: entity.scriptId || 'Tilemap',
      type: 'tilemap',
      fixed: false
    });
  }

  function openAssetSelector() {
    console.log("Open Asset Selector Triggered for Tilemap. Current Asset:", assetId.value);
  }

  const navigation = useTilemapNavigation();

  const activePaletteMode = ref('select');
  const showPaletteGrid = ref(true);
  const isSelecting = ref(false);
  const selectionStart = ref({ x: 0, y: 0 });
  const selectionEnd = ref({ x: 0, y: 0 });
  const hasSelection = ref(false);
  const hasTileSelection = computed(() => Boolean(workspaceStore.tileSelection));

  watch(
    () => workspaceStore.tileSelection,
    (rect) => {
      if (rect && rect.w > 0 && rect.h > 0) {
        selectionStart.value = { x: rect.x, y: rect.y };
        selectionEnd.value = { x: rect.x + rect.w - 1, y: rect.y + rect.h - 1 };
        hasSelection.value = true;
      } else {
        hasSelection.value = false;
      }
    },
    { immediate: true }
  );

  function togglePaletteGrid() {
    showPaletteGrid.value = !showPaletteGrid.value;
  }

  let resizeObserver = null;
  const lastSize = { w: 0, h: 0 };

  const effectiveMode = computed(() => isPaletteSpacePressed.value ? 'pan' : activePaletteMode.value);

  const cursorClass = computed(() => {
    if (navigation.isPanning.value) return 'cursor-grabbing';
    if (effectiveMode.value === 'pan') return 'cursor-grab';
    return 'default';
  });

  const selectionRect = computed(() => {
    const x1 = Math.min(selectionStart.value.x, selectionEnd.value.x);
    const y1 = Math.min(selectionStart.value.y, selectionEnd.value.y);
    const x2 = Math.max(selectionStart.value.x, selectionEnd.value.x);
    const y2 = Math.max(selectionStart.value.y, selectionEnd.value.y);
    return { x: x1, y: y1, w: x2 - x1 + 1, h: y2 - y1 + 1 };
  });

  const selectionStyle = computed(() => {
    if (!hasSelection.value) return {};
    const tw = width.value || 32;
    const th = height.value || 32;
    const rect = selectionRect.value;
    return {
      left: `${rect.x * tw}px`,
      top: `${rect.y * th}px`,
      width: `${rect.w * tw}px`,
      height: `${rect.h * th}px`
    };
  });

  const gridOverlayStyle = computed(() => {
    const w = width.value || 32;
    const h = height.value || 32;
    return {
      backgroundImage: `linear-gradient(to right, rgba(255, 255, 255, 0.3) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.3) 1px, transparent 1px)`,
      backgroundSize: `${w}px ${h}px`
    };
  });

  function handleToolPickupFromEngine(data) {
    if (!data) return;
    const { x, y, w, h } = data;
    selectionStart.value = { x, y };
    selectionEnd.value = { x: x + w - 1, y: y + h - 1 };
    hasSelection.value = true;

    workspaceStore.setTileSelection(selectionRect.value);
    workspaceStore.setTool('brush');
  }

  function handleResize(entries) {
    for (let entry of entries) {
      const { width: w, height: h } = entry.contentRect;
      if (lastSize.w !== 0 && (lastSize.w !== w || lastSize.h !== h)) {
        const dx = (w - lastSize.w) / 2;
        const dy = (h - lastSize.h) / 2;
        if (navigation.panOffset?.value) {
          navigation.panOffset.value.x += dx;
          navigation.panOffset.value.y += dy;
        }
      }
      lastSize.w = w;
      lastSize.h = h;
    }
  }

  const activePointers = new Map();
  let pinchState = null;

  const getPinchMetrics = () => {
    const pts = Array.from(activePointers.values());
    const p1 = pts[0];
    const p2 = pts[1];
    return {
      midX: (p1.x + p2.x) * 0.5,
      midY: (p1.y + p2.y) * 0.5,
      dist: Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1
    };
  };

  function applyTileDataMutation(newTileData, description = 'Update Tilemap') {
    if (!selectedEntity.value) return;
    const entityId = selectedEntity.value.id;
    const oldData = selectedEntity.value.components?.Tilemap?.data || {};

    tilemapHistory.recordTilemapDataChange(entityId, oldData, newTileData, description);
    updateComponentProp(entityId, 'Tilemap', 'data', newTileData);
  }

  function onPointerDown(e) {
    navigation.viewportRef.value?.setPointerCapture?.(e.pointerId);

    if (e.pointerType === 'touch') {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        isSelecting.value = false;
        navigation.endPan();
        const m = getPinchMetrics();
        pinchState = {
          startDist: m.dist,
          startScale: navigation.viewScale.value,
          lastMidX: m.midX,
          lastMidY: m.midY
        };
        return;
      }
    }

    const isMiddleClick = e.button === 1;
    const isLeftClick = e.button === 0;

    if (isMiddleClick || (isLeftClick && effectiveMode.value === 'pan')) {
      navigation.startPan(e.clientX, e.clientY);
      return;
    }

    if (isLeftClick && effectiveMode.value === 'select') {
      isSelecting.value = true;
      hasSelection.value = true;
      const gridPos = navigation.getGridPos(e.clientX, e.clientY, width.value, height.value);

      if (gridPos.x < 0 || gridPos.y < 0) {
        hasSelection.value = false;
        isSelecting.value = false;
        return;
      }
      selectionStart.value = { ...gridPos };
      selectionEnd.value = { ...gridPos };
    }
  }

  function onPointerMove(e) {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (activePointers.size === 2 && pinchState) {
      const m = getPinchMetrics();
      const nextScale = pinchState.startScale * (m.dist / pinchState.startDist);
      navigation.applyPinch(m.midX, m.midY, pinchState.lastMidX, pinchState.lastMidY, nextScale);
      pinchState.lastMidX = m.midX;
      pinchState.lastMidY = m.midY;
      return;
    }

    if (navigation.isPanning.value) {
      navigation.updatePan(e.clientX, e.clientY);
      return;
    }
    if (isSelecting.value) {
      const gridPos = navigation.getGridPos(e.clientX, e.clientY, width.value, height.value);
      if (gridPos.x >= 0 && gridPos.y >= 0) {
        selectionEnd.value = { ...gridPos };
      }
    }
  }

  function onPointerUp(e) {
    navigation.viewportRef.value?.releasePointerCapture?.(e.pointerId);
    if (activePointers.has(e.pointerId)) {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        pinchState = null;
      }
    }
    navigation.endPan();

    if (isSelecting.value) {
      isSelecting.value = false;
      const rect = selectionRect.value;
      if (rect.w > 0 && rect.h > 0) {
        workspaceStore.setTileSelection(rect);
        workspaceStore.setTool('brush');
      }
    }
  }

  function onPointerLeave() {
    activePointers.clear();
    pinchState = null;
    navigation.endPan();
    isSelecting.value = false;
  }

  function setPaletteMode(mode) {
    activePaletteMode.value = mode;
  }

  const shortcutMap = {
    'v': 'select',
    'b': 'brush',
    'e': 'eraser',
    'g': 'bucket',
    'i': 'eyedropper'
  };

  function handleKeydown(event) {
    const tagName = event.target?.tagName;
    if (tagName === 'INPUT' || tagName === 'TEXTAREA' || event.target?.isContentEditable) return;

    if (event.key === 'Control' || event.key === 'Meta') {
      if (workspaceStore.activeTab?.type === 'tilemap' && !event.repeat) {
        isCtrlPressedForMarquee = true;
        if (!workspaceStore.tilemapContext.marqueeMode) {
          workspaceStore.setMarqueeMode(true, { keepTool: true });
        }
      }
      return;
    }

    if (event.code === 'Space') {
      if (isPaletteHovering.value) {
        event.preventDefault();
        isPaletteSpacePressed.value = true;
      }
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (workspaceStore.activeTab?.type !== 'tilemap') return;

    const key = event.key.toLowerCase();
    if (shortcutMap[key]) {
      workspaceStore.setTool(shortcutMap[key]);
    }
  }

  function handleKeyup(event) {
    if (event.code === 'Space') {
      isPaletteSpacePressed.value = false;
      return;
    }

    if (event.key === 'Control' || event.key === 'Meta') {
      const wasTracked = isCtrlPressedForMarquee;
      isCtrlPressedForMarquee = false;
      if ((wasTracked || workspaceStore.activeTab?.type === 'tilemap') && workspaceStore.tilemapContext.marqueeMode) {
        workspaceStore.setMarqueeMode(false);
      }
    }
  }

  function handleWindowBlur() {
    if (isCtrlPressedForMarquee) {
      isCtrlPressedForMarquee = false;
      if (workspaceStore.tilemapContext.marqueeMode) {
        workspaceStore.setMarqueeMode(false);
      }
    }
  }

  onMounted(() => {
    if (bindGlobalListeners) {
      window.addEventListener('keydown', handleKeydown, { passive: false });
      window.addEventListener('keyup', handleKeyup);
      window.addEventListener('blur', handleWindowBlur);
      engineBridge.onToolPickup(handleToolPickupFromEngine);
    }

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      if (navigation.viewportRef.value) resizeObserver.observe(navigation.viewportRef.value);
    }
  });

  onUnmounted(() => {
    if (bindGlobalListeners) {
      window.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('keyup', handleKeyup);
      window.removeEventListener('blur', handleWindowBlur);
      isCtrlPressedForMarquee = false;
      engineBridge.onToolPickup(null);
    }
    resizeObserver?.disconnect();
  });

  return {
    selectedEntity,
    hasTilemap,
    currentTextureUrl,
    assetId,
    assetScriptId,
    width,
    height,
    bindComponentProp,
    openTilemapEditor,
    openAssetSelector,
    undo: tilemapHistory.undo,
    redo: tilemapHistory.redo,
    logHistory: tilemapHistory.logHistory,
    applyTileDataMutation,
    activeTool,
    context,
    setTool: workspaceStore.setTool,
    setContextOpacity: workspaceStore.setContextOpacity,
    toggleContextVisibility: workspaceStore.toggleContextVisibility,
    toggleGridVisibility: workspaceStore.toggleGridVisibility,
    setGridVisibility: workspaceStore.setGridVisibility,
    toggleMarqueeMode: workspaceStore.toggleMarqueeMode,
    setMarqueeMode: workspaceStore.setMarqueeMode,
    ...navigation,
    activePaletteMode,
    effectiveMode,
    cursorClass,
    hasSelection,
    hasTileSelection,
    isSelecting,
    selectionRect,
    selectionStyle,
    gridOverlayStyle,
    showPaletteGrid,
    togglePaletteGrid,
    isHovering: isPaletteHovering,
    setPaletteMode,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerLeave
  };
}