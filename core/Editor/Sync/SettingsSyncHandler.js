import { normalizeRuntimeResources } from "../../Schema/resourceSettings.js";

export class SettingsSyncHandler {
    constructor(syncContext) {
        this.ctx = syncContext;
    }

    onUpdateTheme(payload) {
        const { isDark } = payload;
        if (this.ctx.game.rulers) {
            this.ctx.game.rulers.updateColors(isDark);
        }
        if (this.ctx.world.settings?.ui) {
            this.ctx.world.settings.ui.isDarkMode = isDark;
        }
    }

    onUpdateProjectSettings(payload) {
        if (!this.ctx.world.settings) return;

        if (payload.grid) Object.assign(this.ctx.world.settings.grid, payload.grid);
        if (payload.ui) {
            if (!this.ctx.world.settings.ui) this.ctx.world.settings.ui = {};
            Object.assign(this.ctx.world.settings.ui, payload.ui);
        }
        if (payload.camera) {
            if (!this.ctx.world.settings.camera) this.ctx.world.settings.camera = {};
            Object.assign(this.ctx.world.settings.camera, payload.camera);
        }
        if (payload.world) {
            if (!this.ctx.world.settings.world) this.ctx.world.settings.world = {};
            Object.assign(this.ctx.world.settings.world, payload.world);
        }
        if (payload.colliders) {
            if (!this.ctx.world.settings.colliders) this.ctx.world.settings.colliders = {};
            Object.assign(this.ctx.world.settings.colliders, payload.colliders);
        }
        if (payload.tickRate !== undefined) {
            this.ctx.world.settings.tickRate = payload.tickRate;
        }
        if (payload.audio && typeof payload.audio === 'object') {
            this.ctx.world.settings.audio = payload.audio;
            this.ctx.game?.audioSystem?.applyDefaults?.(payload.audio);
        }
        if (payload.resources) {
            const current = normalizeRuntimeResources(this.ctx.world.settings.resources);
            this.ctx.world.settings.resources = normalizeRuntimeResources({
                ...current,
                ...payload.resources
            });
        }
        if (payload.resourceProfile && typeof payload.resourceProfile === 'object') {
            this.ctx.game.resourceProfile = {
                ...(this.ctx.game.resourceProfile || {}),
                ...payload.resourceProfile
            };
            if (this.ctx.game?.renderer && 'maxDpr' in payload.resourceProfile) {
                this.ctx.game.renderer._resizeDirty = true;
            }
            if (this.ctx.assetLoader?.imageResource?.setOptions) {
                this.ctx.assetLoader.imageResource.setOptions({
                    textureScale: this.ctx.game.resourceProfile.textureScale,
                    maxTextureSize: this.ctx.game.resourceProfile.maxTextureSize
                });
            }
        }
    }

    onUpdateSceneSettings(payload) {
        if (!this.ctx.world.settings) return;

        if (payload.physics) Object.assign(this.ctx.world.settings.physics, payload.physics);
        if (payload.worldBounds) Object.assign(this.ctx.world.settings.worldBounds, payload.worldBounds);
        if (payload.camera) {
            if (!this.ctx.world.settings.camera) this.ctx.world.settings.camera = {};
            Object.assign(this.ctx.world.settings.camera, payload.camera);
        }
        if (payload.world) {
            if (!this.ctx.world.settings.world) this.ctx.world.settings.world = {};
            Object.assign(this.ctx.world.settings.world, payload.world);
        }
        if (payload.colliders) {
            if (!this.ctx.world.settings.colliders) this.ctx.world.settings.colliders = {};
            Object.assign(this.ctx.world.settings.colliders, payload.colliders);
        }
        if (payload.backgroundColor !== undefined) this.ctx.world.settings.backgroundColor = payload.backgroundColor;
        if (payload.showRulers !== undefined) this.ctx.world.settings.showRulers = payload.showRulers;
    }

    onUpdateEditorStore(payload) {
        if (!payload) return;

        if (!this.ctx.world._editors) {
            this.ctx.world._editors = { activeTool: null, activeTabId: null, tilemapContext: {} };
        }

        const prevTabId = this.ctx.world._editors.activeTabId;
        const prevTool = this.ctx.world._editors.activeTool;

        const { tilemapContext, tileSelection, gridContext, showUIBorder, ...others } = payload;
        Object.assign(this.ctx.world._editors, others);

        if (tilemapContext) {
            if (!this.ctx.world._editors.tilemapContext) this.ctx.world._editors.tilemapContext = {};
            Object.assign(this.ctx.world._editors.tilemapContext, tilemapContext);
        }

        if (tileSelection !== undefined) {
            this.ctx.world._editors.tileSelection = tileSelection;
        }

        const tabChanged = 'activeTabId' in others && String(others.activeTabId) !== String(prevTabId);
        const toolChanged = 'activeTool' in others && others.activeTool !== prevTool;
        if (tabChanged) {
            this.ctx.game?.tilemapTool?.onTabChanged?.(this.ctx.world._editors, prevTabId);
        } else if (toolChanged) {
            this.ctx.game?.tilemapTool?.onToolChanged?.(this.ctx.world._editors);
        }
    }

    onClearSelection() {
        if (this.ctx.game.selection) this.ctx.game.selection.clear();
    }
}