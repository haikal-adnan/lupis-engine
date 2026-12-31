<script setup>
import { onMounted, onUnmounted, ref, nextTick, watch } from "vue";
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useProjectStore } from '@projects/projects.js';
import { useSceneStore } from '@scenes/scenes.js';
import { startEngine } from "@core/RuntimeEditor.js"; 
import { useTheme, useMobileEditor, useClipboard, useResourcePrefs } from '@composables/composables.js';
import { useSceneHistory } from '@historys/historys.js';

import { engineBridge, useEngineSync, prepareEngineData, flushPendingEngineUpdates, setEngineInteractionActive } from "@engines/engines.js";
import { BaseContextMenu } from "@components/components.js";
import { useCanvasLogic, useCanvasMenu } from '@viewports/viewports.js';

const workspaceStore = useWorkspaceStore();
const projectStore = useProjectStore();
const sceneStore = useSceneStore();

const { recordTransformChange } = useSceneHistory();
const { initSync } = useEngineSync();
initSync();

const { isDark } = useTheme();
const { mobilePrefs, activeMobileTool, isPhoneDevice, showFloatingToolbar, autoContextMenu, setMobileTool } = useMobileEditor();
const { remove: removeSelectedEntities } = useClipboard();
const { resourcePrefs } = useResourcePrefs();
const gameCanvas = ref(null);
const canvasKey = ref(0);
const initError = ref(null);
const isRestarting = ref(false);
let isInitializing = false; 

const canvasLogic = useCanvasLogic();
const { contextMenu, openMenu, closeMenu } = useCanvasMenu(canvasLogic);

const initialEntitySnapshots = new Map();
let isPointerDown = false;
let isDraggingEntity = false;
let canvasClickStart = { x: 0, y: 0, inside: false };
let autoContextTimer = null;

const TRANSFORM_FIELDS = [
    'x', 'y', 'width', 'height', 'rotation',
    'scaleX', 'scaleY', 'pivotX', 'pivotY',
    'anchorX', 'anchorY', 'flipX', 'flipY',
    'isRatioLocked', 'overridden'
];

const deepClone = (data) => data ? JSON.parse(JSON.stringify(data)) : null;

const captureTransformSnapshot = (entity, includeShapeElements = false) => {
    const components = {};
    const comps = entity?.components;
    if (comps) {
        const compName = comps.UITransform ? 'UITransform' : (comps.Transform ? 'Transform' : null);
        if (compName) {
            const src = comps[compName];
            const copy = {};
            for (let i = 0; i < TRANSFORM_FIELDS.length; i++) {
                const k = TRANSFORM_FIELDS[i];
                if (src[k] !== undefined) copy[k] = src[k];
            }
            components[compName] = copy;
        }
        if (includeShapeElements && comps.ShapeRenderer?.elements !== undefined) {
            components.ShapeRenderer = { elements: deepClone(comps.ShapeRenderer.elements) };
        }
        if (comps.TextRenderer?.fontSize !== undefined) {
            components.TextRenderer = { fontSize: comps.TextRenderer.fontSize };
        }
    }
    return {
        partialComponents: true,
        components,
        visible: entity.visible,
        active: entity.active,
        _editor: entity._editor ? { locked: Boolean(entity._editor.locked) } : undefined
    };
};

const hasTransformSnapshotChanged = (oldSnap, newSnap) => {
    if (oldSnap.visible !== newSnap.visible || oldSnap.active !== newSnap.active) return true;
    if (Boolean(oldSnap._editor?.locked) !== Boolean(newSnap._editor?.locked)) return true;

    const oldComps = oldSnap.components;
    const newComps = newSnap.components;

    const tName = oldComps.UITransform ? 'UITransform' : (oldComps.Transform ? 'Transform' : null);
    if (tName) {
        const a = oldComps[tName];
        const b = newComps[tName];
        if (!b) return true;
        for (let i = 0; i < TRANSFORM_FIELDS.length; i++) {
            const k = TRANSFORM_FIELDS[i];
            if (a[k] !== b[k]) return true;
        }
    }

    if (oldComps.TextRenderer?.fontSize !== newComps.TextRenderer?.fontSize) return true;

    if (oldComps.ShapeRenderer?.elements !== undefined || newComps.ShapeRenderer?.elements !== undefined) {
        if (JSON.stringify(oldComps.ShapeRenderer?.elements) !== JSON.stringify(newComps.ShapeRenderer?.elements)) {
            return true;
        }
    }

    return false;
};

const handlePointerDown = (e) => {
    isPointerDown = true;
    canvasClickStart = {
        x: e?.clientX ?? 0,
        y: e?.clientY ?? 0,
        inside: Boolean(gameCanvas.value && e?.target === gameCanvas.value)
    };
    if (canvasClickStart.inside) {
        setEngineInteractionActive(true, { deferUntilEnd: Boolean(isPhoneDevice.value || showFloatingToolbar.value) });
    }
    initialEntitySnapshots.clear();
};

const handleEntityModified = (entities) => {
    if (workspaceStore.engine?.syncComponent?.isInternalUpdate) return;
    if (!isPointerDown) return;

    isDraggingEntity = true;
    const includeShapeElements = workspaceStore.activeTab?.type === 'shape_editor';
    const list = Array.isArray(entities) ? entities : [entities];

    list.forEach(engEnt => {
        const id = String(engEnt.id);
        if (initialEntitySnapshots.has(id)) return;
        const currentEntity = sceneStore.getEntityById(id);
        if (!currentEntity || !currentEntity.components) return;

        initialEntitySnapshots.set(id, captureTransformSnapshot(currentEntity, includeShapeElements));
    });
};

const handlePointerUp = (e) => {
    const wasDragging = isDraggingEntity;
    const clickStart = canvasClickStart;
    canvasClickStart = { x: 0, y: 0, inside: false };

    setEngineInteractionActive(false);
    flushPendingEngineUpdates(sceneStore);

    if (initialEntitySnapshots.size > 0) {
        const includeShapeElements = workspaceStore.activeTab?.type === 'shape_editor';
        const records = [];

        initialEntitySnapshots.forEach((oldSnapshot, id) => {
            const currentEntity = sceneStore.getEntityById(id);
            if (!currentEntity || !currentEntity.components) return;

            const newSnapshot = captureTransformSnapshot(currentEntity, includeShapeElements);

            if (hasTransformSnapshotChanged(oldSnapshot, newSnapshot)) {
                records.push({ id, oldSnapshot, newSnapshot });
            }
        });

        if (records.length > 0) {
            recordTransformChange(records);
        }
    }

    isPointerDown = false;
    isDraggingEntity = false;
    initialEntitySnapshots.clear();

    if (
        showFloatingToolbar.value &&
        mobilePrefs.authoringMobileMode !== 'active' &&
        autoContextMenu.value &&
        activeMobileTool.value !== 'pan' &&
        clickStart.inside &&
        !wasDragging &&
        e &&
        !(workspaceStore.activeTab && ['tilemap', 'shape_editor'].includes(workspaceStore.activeTab.type))
    ) {
        const dist = Math.hypot((e.clientX ?? clickStart.x) - clickStart.x, (e.clientY ?? clickStart.y) - clickStart.y);
        if (dist < 8 && gameCanvas.value && workspaceStore.engine) {
            const clientX = e.clientX;
            const clientY = e.clientY;
            if (autoContextTimer) clearTimeout(autoContextTimer);
            autoContextTimer = setTimeout(() => {
                autoContextTimer = null;
                if (!sceneStore.selectedEntityIds?.length || !gameCanvas.value) return;
                const rect = gameCanvas.value.getBoundingClientRect();
                const { x: worldX, y: worldY } = getWorldPosition(clientX - rect.left, clientY - rect.top);
                openMenu(clientX, clientY, worldX, worldY, true);
            }, 0);
        }
    }
};

const handleWindowBlur = () => {
    if (isPointerDown || isDraggingEntity) {
        handlePointerUp();
    }
};

// Canvas / Engine initialization function
const initializeCanvas = async () => {
    if (isInitializing || workspaceStore.isEngineReady) return;

    initError.value = null;
    isInitializing = true;
    await nextTick();

    if (!gameCanvas.value) {
        console.warn("[CanvasView] Canvas DOM ref not ready, postponing initialization.");
        isInitializing = false;
        return;
    }

    // Ensure Project ID is retrieved from store / localStorage
    let currentProjectId = workspaceStore.activeProjectId;

    if (!currentProjectId) {
        initError.value = "Project ID is not initialized in Store.";
        isInitializing = false;
        return;
    }

    // Apabila instans engine lama masih menggantung, bersihkan dulu
    if (workspaceStore.engine) {
        try {
            workspaceStore.engine.destroy?.();
        } catch (e) {
            console.warn("Destroy engine error:", e);
        }
        workspaceStore.setEngine(null);
    }

    try {
        const enginePayload = await prepareEngineData({ context: 'editor' });
        if (!gameCanvas.value) throw new Error("Canvas DOM Missing");

        const opfsContext = { projectId: currentProjectId };
        const instance = await startEngine(gameCanvas.value, opfsContext, "editor", enginePayload);

        if (instance) {
            workspaceStore.setEngine(instance);
            engineBridge.setupListeners();
            
            workspaceStore.engine.bus.on("entity:modified", handleEntityModified);
            engineBridge.updateTheme(isDark.value);
            syncMobileEditorToEngine();

            if (projectStore.project?.pendingInitialSnapshot && !projectStore.project?.thumbnailUrl) {
                const captureOnce = () => {
                    projectStore.captureInitialTemplateSnapshot(gameCanvas.value);
                };
                if (typeof requestAnimationFrame === 'function') {
                    requestAnimationFrame(() => requestAnimationFrame(captureOnce));
                } else {
                    captureOnce();
                }
            }
        }

    } catch (err) {
        console.error("Engine Init Failed:", err);
        initError.value = err.message || "Failed to start Engine.";
    } finally {
        isInitializing = false;
    }
};

// Handler untuk Restart Engine secara manual via Tombol
const restartEngine = async () => {
    isRestarting.value = true;
    initError.value = null;

    try {
        // Jika project store tersedia, muat ulang scene dari OPFS untuk merefresh data
        if (projectStore.project?.id) {
            await projectStore.syncFromServer();
        } else {
            if (workspaceStore.engine) {
                try {
                    workspaceStore.engine.destroy?.();
                } catch (e) {}
                workspaceStore.setEngine(null);
            }
            await initializeCanvas();
        }
    } catch (err) {
        console.error("Failed to restart engine:", err);
        initError.value = "Restart failed: " + (err.message || "Unknown error");
    } finally {
        isRestarting.value = false;
    }
};

const handleReinitCanvas = async () => {
    if (isInitializing || isRestarting.value) return;
    isRestarting.value = true;
    initError.value = null;

    try {
        const engine = workspaceStore.engine;
        if (engine) {
            try {
                engine.bus?.off?.("entity:modified", handleEntityModified);
                engine.game?.loop?.stop?.();
                engine.game?.destroy?.();
                engine.destroy?.();
            } catch (e) {
                console.warn("Reinit engine cleanup error:", e);
            }
            workspaceStore.setEngine(null);
        }
        engineBridge.disconnect();
        canvasKey.value++;
        await nextTick();
        await initializeCanvas();
    } catch (err) {
        console.error("Failed to reinitialize canvas:", err);
        initError.value = "Restart failed: " + (err.message || "Unknown error");
    } finally {
        isRestarting.value = false;
    }
};

watch(isDark, (newVal) => {
    if (workspaceStore.isEngineReady) {
        engineBridge.updateTheme(newVal);
    }
});

watch(
    () => [resourcePrefs.editor.maxDpr, resourcePrefs.editor.renderFpsCap],
    ([maxDpr, renderFpsCap]) => {
        if (workspaceStore.isEngineReady) {
            engineBridge.updateProjectSettings({
                resourceProfile: { maxDpr, renderFpsCap }
            });
        }
    }
);

watch(
    () => workspaceStore.activeProjectId,
    async (newId) => {
        if (newId && !workspaceStore.isEngineReady) {
            await nextTick();
            await initializeCanvas();
        }
    }
);

const getWorldPosition = (pointerX, pointerY) => {
    const engine = workspaceStore.engine;
    if (!gameCanvas.value || !engine) return { x: 0, y: 0 };

    const camPos = engineBridge.getCameraPosition ? engineBridge.getCameraPosition() : { x: 0, y: 0 };
    const scale = engine.camera ? (engine.camera.scale || 1) : 1;

    const rect = gameCanvas.value.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const offsetScreenX = pointerX - centerX;
    const offsetScreenY = pointerY - centerY;

    const worldX = camPos.x + (offsetScreenX / scale);
    const worldY = camPos.y + (offsetScreenY / scale);

    return { x: Math.round(worldX), y: Math.round(worldY) };
};

const handleContextMenu = (e) => {
    if (mobilePrefs.authoringMobileMode === 'active') return;
    const engine = workspaceStore.engine;
    if (!engine) return;

    if (workspaceStore.activeTab && ['tilemap', 'shape_editor'].includes(workspaceStore.activeTab.type)) {
        return;
    }

    const gamePointer = engine.game.input.getPointer();
    const pointerX = gamePointer.x;
    const pointerY = gamePointer.y;

    const { x: worldX, y: worldY } = getWorldPosition(pointerX, pointerY);

    const screenX = e.clientX;
    const screenY = e.clientY;

    const selectedIds = sceneStore.selectedEntityIds;
    const isEntitySelected = selectedIds && selectedIds.length > 0;

    openMenu(screenX, screenY, worldX, worldY, isEntitySelected);
};

const syncMobileEditorToEngine = () => {
    const g = workspaceStore.engine?.game;
    if (!g) return;
    if (g.cameraController) {
        g.cameraController.panToolActive = showFloatingToolbar.value && activeMobileTool.value === 'pan';
    }
    if (g.transform) {
        const nextMode = !showFloatingToolbar.value
            ? 'all'
            : (activeMobileTool.value === 'move'
                ? 'move'
                : (activeMobileTool.value === 'resize' ? 'resize' : 'all'));
        if (g.transform.mode !== nextMode) {
            g.transform.mode = nextMode;
            g.transform.resetDrag?.();
        }
        if (nextMode === 'move' && g.transform.geometry) {
            g.transform.geometry.handles = [];
            g.transform.geometry.groupBounds = null;
        } else {
            g.transform.computeHandles?.();
        }
    }
    g.largeTouchHandles = Boolean(mobilePrefs.largeTouchHandles && (isPhoneDevice.value || showFloatingToolbar.value));
    g.isMobileEditor = Boolean(isPhoneDevice.value || showFloatingToolbar.value);
    if (g.renderer) {
        g.renderer._resizeDirty = true;
    }
    g.markEditorDirty?.();
};

watch(
    [activeMobileTool, () => mobilePrefs.largeTouchHandles, isPhoneDevice, showFloatingToolbar, () => workspaceStore.engine],
    syncMobileEditorToEngine,
    { immediate: true }
);

const handleViewportFit = () => {
    const g = workspaceStore.engine?.game;
    if (g?.cameraController && typeof g.cameraController.fitView === 'function') {
        g.cameraController.fitView(g.world);
    }
};

const handleMobileAddEntity = () => {
    if (!gameCanvas.value || !workspaceStore.engine) return;
    if (workspaceStore.activeTab && ['tilemap', 'shape_editor'].includes(workspaceStore.activeTab.type)) return;
    const rect = gameCanvas.value.getBoundingClientRect();
    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const { x: worldX, y: worldY } = getWorldPosition(rect.width * 0.5, rect.height * 0.5);
    openMenu(centerX, centerY, worldX, worldY, false);
};

const handleMobileDeleteEntity = () => {
    if (workspaceStore.activeTab && ['tilemap', 'shape_editor'].includes(workspaceStore.activeTab.type)) return;
    if (sceneStore.selectedEntityIds?.length > 0 && typeof removeSelectedEntities === 'function') {
        removeSelectedEntities();
    }
};

// Long-press touch gesture to open context menu without right-click
let longPressTimer = null;
let longPressStartX = 0;
let longPressStartY = 0;

const clearLongPress = () => {
    if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
    }
};

const handleCanvasTouchStart = (e) => {
    clearLongPress();
    if (mobilePrefs.authoringMobileMode === 'active') return;
    if (!e.touches || e.touches.length !== 1) return;
    if (activeMobileTool.value === 'pan') return;
    const t = e.touches[0];
    longPressStartX = t.clientX;
    longPressStartY = t.clientY;
    longPressTimer = setTimeout(() => {
        longPressTimer = null;
        if (workspaceStore.activeTab && ['tilemap', 'shape_editor'].includes(workspaceStore.activeTab.type)) return;
        if (!workspaceStore.engine || !gameCanvas.value) return;
        const rect = gameCanvas.value.getBoundingClientRect();
        const { x: worldX, y: worldY } = getWorldPosition(t.clientX - rect.left, t.clientY - rect.top);
        const isEntitySelected = Boolean(sceneStore.selectedEntityIds?.length > 0);
        openMenu(t.clientX, t.clientY, worldX, worldY, isEntitySelected);
    }, 500);
};

const handleCanvasTouchMove = (e) => {
    if (!longPressTimer || !e.touches || e.touches.length !== 1) {
        clearLongPress();
        return;
    }
    const t = e.touches[0];
    if (Math.hypot(t.clientX - longPressStartX, t.clientY - longPressStartY) > 10) {
        clearLongPress();
    }
};

onMounted(async () => {
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('lupis:viewport-fit', handleViewportFit);
    window.addEventListener('lupis:mobile-add-entity', handleMobileAddEntity);
    window.addEventListener('lupis:mobile-delete-entity', handleMobileDeleteEntity);
    window.addEventListener('lupis:editor-reinit-canvas', handleReinitCanvas);

    if (mobilePrefs.oneFingerPan && isPhoneDevice.value) {
        setMobileTool('pan');
    }

    if (!workspaceStore.isLoading) {
        await initializeCanvas();
    }
});

watch(
    () => workspaceStore.isLoading,
    async (loading) => {
        if (!loading && !workspaceStore.isEngineReady) {
            await nextTick();
            await initializeCanvas();
        }
    }
);

onUnmounted(() => {
    setEngineInteractionActive(false);
    clearLongPress();
    if (autoContextTimer) {
        clearTimeout(autoContextTimer);
        autoContextTimer = null;
    }
    window.removeEventListener('pointerdown', handlePointerDown);
    window.removeEventListener('pointerup', handlePointerUp);
    window.removeEventListener('blur', handleWindowBlur);
    window.removeEventListener('lupis:viewport-fit', handleViewportFit);
    window.removeEventListener('lupis:mobile-add-entity', handleMobileAddEntity);
    window.removeEventListener('lupis:mobile-delete-entity', handleMobileDeleteEntity);
    window.removeEventListener('lupis:editor-reinit-canvas', handleReinitCanvas);

    const engine = workspaceStore.engine;

    if (engine) {
        engine.bus.off("entity:modified", handleEntityModified);
        try {
            engine.game.destroy(); 
        } catch (e) {}
        workspaceStore.setEngine(null);
    }

    engineBridge.disconnect();
});
</script>

<template>
  <div 
    class="w-full h-full relative overflow-hidden flex flex-col bg-editor-canvas select-none"
    @contextmenu.prevent="handleContextMenu"
    @touchstart.passive="handleCanvasTouchStart"
    @touchmove.passive="handleCanvasTouchMove"
    @touchend.passive="clearLongPress"
    @touchcancel.passive="clearLongPress"
    @click="closeMenu"
  >
    <!-- Overlay Error & Tombol Restart Engine -->
    <div 
      v-if="initError" 
      class="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/80 text-red-400 p-4 gap-4 pointer-events-auto"
    >
      <div class="flex flex-col items-center max-w-md bg-slate-900/90 border border-red-900/80 p-6 rounded-lg shadow-xl text-center">
        <svg class="w-12 h-12 text-red-500 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
        </svg>

        <h3 class="text-lg font-bold text-white mb-1">Engine Disconnected / Failed</h3>
        <p class="text-xs text-red-300 bg-red-950/50 p-2.5 rounded border border-red-900/50 w-full break-words mb-4 font-mono">
          {{ initError }}
        </p>

        <button 
          @click="restartEngine"
          :disabled="isRestarting"
          class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-sm font-semibold rounded-md shadow transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed pointer-events-auto"
        >
          <svg v-if="isRestarting" class="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
          </svg>
          {{ isRestarting ? 'Restarting Engine...' : 'Restart Engine' }}
        </button>
      </div>
    </div>

    <canvas 
        ref="gameCanvas" 
        :key="canvasKey"
        class="absolute inset-0 w-full h-full block outline-none"
        tabindex="0"
    ></canvas>

    <BaseContextMenu 
      v-if="contextMenu.visible"
      :position="{ x: contextMenu.x, y: contextMenu.y }"
      :items="contextMenu.items"
      @close="closeMenu"
    />
  </div>
</template>