import GLContext from "./Graphic/GLContext.js";
import GLStateCache from "./Graphic/GLStateCache.js";
import Config from "../Core/Config.js";
import Mat4 from "../Util/Mat4.js";
import { DPR_MIN, DPR_MAX } from "../Schema/resourceSettings.js";

import { HexToVec4 } from "../Util/HexToVec4.js";

import ImageRenderer from "./Entity/ImageRenderer.js";
import ShapeRenderer from "./Entity/ShapeRenderer.js";
import TextRenderer from "./Entity/TextRenderer.js";

import WorldRenderer from "./Scene/WorldRenderer.js";
import TilemapRenderer from "./Scene/TilemapRenderer.js"; 
import UIRenderer from "./Scene/UIRenderer.js";
import RenderUtils from "./Scene/RenderUtils.js";

export default class RendererManager {
    constructor(canvas, game) {
        this.canvas = canvas;
        this.game = game;
        
        this.isContextLost = false;
        this.ctx = new GLContext(canvas, {
            powerPreference: game?.resourceProfile?.powerPreference,
            onContextLost: () => {
                this.isContextLost = true;
                this.game?.events?.emit("renderer:contextlost");
            },
            onContextRestored: () => {
                this.isContextLost = false;
                if (this.cache && typeof this.cache.reset === "function") {
                    this.cache.reset();
                }
                this.game?.events?.emit("renderer:contextrestored");
            }
        });
        this.gl = this.ctx.gl;
        this.cache = new GLStateCache(this.gl, this.ctx.bindVAO);

        this.image = new ImageRenderer(this.ctx, this.cache);
        this.shape = new ShapeRenderer(this.ctx, this.cache);
        this.text = new TextRenderer(this.ctx, this.cache);

        this.tilemapRenderer = new TilemapRenderer(this.image, this.shape, this.game);
        this.worldRenderer = new WorldRenderer(this.image, this.text, this.shape, this.game, this.tilemapRenderer);
        
        this.editorRenderer = null; 
        
        this.uiRenderer = new UIRenderer(this.image, this.shape, this.text, this.game);

        this.projWorld = Mat4.create();
        this.projUI = Mat4.create();
        this.projEditor = Mat4.create();

        this._cssWidth = 0;
        this._cssHeight = 0;
        this._lastDpr = 0;
        this._resizeDirty = true;
        this._isResizingRender = false;

        this._onWindowResize = () => {
            this._resizeDirty = true;
            this.game?.markEditorDirty?.();
        };

        this._resizeObserver = null;
        if (typeof window !== "undefined") {
            window.addEventListener("resize", this._onWindowResize, { passive: true });
        }
        if (this.canvas && typeof ResizeObserver !== "undefined") {
            this._resizeObserver = new ResizeObserver((entries) => {
                const entry = entries && entries[0];
                if (entry?.contentRect) {
                    this._cssWidth = entry.contentRect.width;
                    this._cssHeight = entry.contentRect.height;
                }
                this._resizeDirty = true;
                this._renderOnResize();
                this.game?.markEditorDirty?.();
            });
            this._resizeObserver.observe(this.canvas);
        }
    }

    setEditorRenderer(editorRenderer) {
        this.editorRenderer = editorRenderer;
    }

    render(world, camera, game, alpha = 1.0) {
        if (this.isContextLost || !this.gl || (typeof this.gl.isContextLost === "function" && this.gl.isContextLost())) {
            return;
        }
        this._handleResize();
        this._beginFrame();

        RenderUtils.beginFrameCache(world);
        try {
            const pWorld = this._updateWorldProjection(camera, alpha);
            
            const { activeTabId, tabs } = world._editors || {};
            const activeTab = tabs?.find(t => String(t.id) === String(activeTabId));
            
            const isEditor = Config.ENGINE_MODE === "editor";
            const isUIMode = isEditor && activeTab?.type === 'ui';
            const isSceneMode = isEditor && (activeTabId === "scene" || !activeTabId);

            if (isEditor) {
                this._handleEditorGizmos(world, game, isUIMode);
            }

            this.worldRenderer.render(world, pWorld, alpha, isUIMode);

            if (isEditor) {
                world._uiViewport = null;
                if (isUIMode) {
                    this.uiRenderer.render(world, pWorld, false);
                } else if (isSceneMode) {
                    this.uiRenderer.render(world, pWorld, true);
                }
            } else {
                const scaleMode = world?.settings?.ui?.scaleMode || "fit";
                world._uiViewport = scaleMode === "expand"
                    ? { width: this.canvas.width, height: this.canvas.height }
                    : null;
                const pUI = this._updateUIProjection(world);
                this.uiRenderer.render(world, pUI, false); 
            }

            if (isEditor) {
                this._renderSelection(world, pWorld);

                if (this.editorRenderer) {
                    const pEditor = this._updateEditorProjection();
                    this.editorRenderer.setProjection(pEditor);

                    const wasDepthEnabled = this.gl.isEnabled(this.gl.DEPTH_TEST);
                    this.gl.disable(this.gl.DEPTH_TEST);

                    this.editorRenderer.render(world.ui); 

                    this._flushAll(); 

                    if (wasDepthEnabled) {
                        this.gl.enable(this.gl.DEPTH_TEST);
                    }
                } else {
                    this._flushAll();
                }
            } else {
                this._flushAll();
            }

            if (game.transitionSystem && game.transitionSystem.active) {
                const pScreen = this._updateEditorProjection(); 

                const wasDepthEnabled = this.gl.isEnabled(this.gl.DEPTH_TEST);
                this.gl.disable(this.gl.DEPTH_TEST);

                const tCol = game.transitionSystem.color;
                const tAlpha = game.transitionSystem.alpha;
                const transitionColor = [tCol[0], tCol[1], tCol[2], tCol[3] * tAlpha];

                this.shape.drawParametricShape(
                    "rectangle", 0, 0, this.canvas.width, this.canvas.height, 
                    transitionColor, [0, 0, 0, 0], 
                    true, 0, 
                    0, 4, 
                    pScreen, 
                    0, 1, 1, 0, 0, false, false
                );
                
                this.shape.flush();

                if (wasDepthEnabled) {
                    this.gl.enable(this.gl.DEPTH_TEST);
                }
            }
        } finally {
            RenderUtils.endFrameCache(world);
        }
    }

    _beginFrame() {
        this.cache.reset();
        
        const sceneSettings = this.game.world.settings;
        const bgColorHex = sceneSettings?.backgroundColor || "#222222";
        const bgColor = HexToVec4(bgColorHex);
        
        this.gl.disable(this.gl.DEPTH_TEST);
        this.gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
    }

    _renderSelection(world, proj) {
        if (world.selectionRenderer && this.game.selection.active) {
            this._flushAll();
            world.selectionRenderer(this.image, this.shape, this.text, proj);
            this._flushAll();
        }
    }

    _flushAll() {
        this.image.flush();
        this.shape.flush();
        this.text.flush();
    }

    _handleEditorGizmos(world, game, isUIMode) {
        const { activeTabId } = world._editors || {};
        const isSceneMode = activeTabId === "scene" || !activeTabId; 
        const isUILayer = (layer) => layer && (layer.scriptId === 'ui' || layer.scriptId?.toLowerCase().includes('ui'));
        
        const isLayerInteractable = (layer) => layer && layer.active !== false && layer.visible !== false;

        if (isUIMode) {
            game.selection.active = true;
            game.transform.active = true;
            game.selection.filter = (entity, layer) => isUILayer(layer) && isLayerInteractable(layer);
        } else if (isSceneMode) {
            game.selection.active = true;
            game.transform.active = true;
            game.selection.filter = (entity, layer) => !isUILayer(layer) && isLayerInteractable(layer);
        } else {
            if (game.selection) {
                game.selection.active = false;
                game.selection.filter = null;
            }
            if (game.transform) {
                game.transform.active = false;
            }
        }
    }

    _getEffectiveDPR() {
        const raw = typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1;
        const profileMax = Number(this.game?.resourceProfile?.maxDpr);
        if (Number.isFinite(profileMax) && profileMax > 0) {
            const clampedProfile = Math.max(DPR_MIN, Math.min(DPR_MAX, profileMax));
            return Math.max(DPR_MIN, Math.min(raw, clampedProfile));
        }
        const isMobileEditor = Config.ENGINE_MODE === "editor" && (
            Boolean(this.game?.isMobileEditor) ||
            (typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)")?.matches))
        );
        const configuredMax = Number(this.game?.world?.settings?.ui?.maxDpr);
        const maxDpr = configuredMax || (isMobileEditor ? 1.25 : 2);
        return Math.max(DPR_MIN, Math.min(raw, maxDpr));
    }

    _renderOnResize() {
        // ResizeObserver runs before paint; redraw synchronously so resizing the WebGL buffer doesn't flash black
        if (Config.ENGINE_MODE !== "editor" || this._isResizingRender) return;
        if (this.isContextLost || !this.gl || (typeof this.gl.isContextLost === "function" && this.gl.isContextLost())) return;
        if (!this.game?.isRunning || !this.game?.world || !this.game?.camera) return;
        if (this.game.loop?.isSuspended || this.game.loop?.externalPaused) return;

        const dpr = this._getEffectiveDPR();
        const cw = this._cssWidth || this.canvas?.clientWidth || 0;
        const ch = this._cssHeight || this.canvas?.clientHeight || 0;
        const dw = Math.floor(cw * dpr);
        const dh = Math.floor(ch * dpr);
        if (dw <= 0 || dh <= 0) return;
        if (this.canvas.width === dw && this.canvas.height === dh) return;

        this._isResizingRender = true;
        try {
            this.render(this.game.world, this.game.camera, this.game, 1);
        } finally {
            this._isResizingRender = false;
        }
    }

    _handleResize() {
        if (Config.ENGINE_MODE === "runtime") return;

        const dpr = this._getEffectiveDPR();
        if (!this._resizeDirty && dpr === this._lastDpr && this.canvas.width > 0 && this.canvas.height > 0) {
            return;
        }

        const cw = this._cssWidth || this.canvas.clientWidth;
        const ch = this._cssHeight || this.canvas.clientHeight;
        const dw = Math.floor(cw * dpr);
        const dh = Math.floor(ch * dpr);

        if (this.canvas.width !== dw || this.canvas.height !== dh) {
            this.canvas.width = dw;
            this.canvas.height = dh;
            this.gl.viewport(0, 0, dw, dh);
        }

        this._lastDpr = dpr;
        this._resizeDirty = false;
    }

    _updateWorldProjection(camera, alpha = 1.0) {
        const viewW = this.canvas.width / camera.scale;
        const viewH = this.canvas.height / camera.scale;
        const hw = viewW * 0.5;
        const hh = viewH * 0.5;

        let camX = camera.x;
        let camY = camera.y;
        if (Config.ENGINE_MODE === "runtime" && alpha < 1 && typeof camera._prevX === "number" && typeof camera._prevY === "number") {
            const t = Math.max(0, Math.min(1, alpha));
            camX = camera._prevX + (camera.x - camera._prevX) * t;
            camY = camera._prevY + (camera.y - camera._prevY) * t;
        }

        Mat4.identity(this.projWorld);

        Mat4.ortho(this.projWorld, camX - hw, camX + hw, camY + hh, camY - hh, -1, 1);
        
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        
        return this.projWorld;
    }

    _updateUIProjection(world) {
        const uiSettings = world.settings?.ui || { width: 1920, height: 1080 };
        const useExpanded = uiSettings.scaleMode === "expand" && world._uiViewport;
        const refW = useExpanded ? world._uiViewport.width : uiSettings.width;
        const refH = useExpanded ? world._uiViewport.height : uiSettings.height;

        Mat4.ortho(this.projUI, 0, refW, refH, 0, -1, 1);
        
        return this.projUI;
    }

    _updateEditorProjection() {
        Mat4.ortho(this.projEditor, 0, this.canvas.width, this.canvas.height, 0, -1, 1);
        return this.projEditor;
    }

    destroy() {
        if (typeof window !== "undefined" && this._onWindowResize) {
            window.removeEventListener("resize", this._onWindowResize);
            this._onWindowResize = null;
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        if (this.ctx && typeof this.ctx.destroy === "function") {
            this.ctx.destroy();
        }
        if (!this.gl) return;
        
        const loseCtx = this.gl.getExtension('WEBGL_lose_context');
        if (loseCtx) loseCtx.loseContext();
        
        this.editorRenderer = null;
        this.gl = null;
        this.ctx = null;
        this.canvas = null;
    }
}
