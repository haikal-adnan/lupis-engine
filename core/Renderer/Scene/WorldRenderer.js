import Config from "../../Core/Config.js";
import RenderUtils from "./RenderUtils.js";
import { TilemapMath } from "../../System/TilemapSystem/TilemapMath.js";

export default class WorldRenderer { 
    constructor(image, text, shape, game, tilemapRenderer) {
        this.game = game;
        this.renderer = { image, text, shape };
        this.tilemapRenderer = tilemapRenderer;
        this.renderQueue = [];
        this.debugQueue = [];
        this._transPool = [];
        this._transPoolIdx = 0;
        
        this.boundsColor = [0.7, 0, 1, 0.6];
        this.colliderColorSolid = [0, 1, 0, 0.8]; 
        this.colliderColorTrigger = [1, 1, 0, 0.8]; 
        this.colliderColorHitbox = [1, 0.15, 0.15, 0.85];
        this.colliderColorHurtbox = [0, 0.75, 1, 0.85];
        this._viewBounds = null;
    }

    render(world, proj, alpha = 1.0, isUIMode = false) {
        const cam = this.game?.camera;
        const canvas = this.game?.renderer?.canvas;
        if (cam && canvas && canvas.width > 0 && canvas.height > 0) {
            const scale = Math.max(0.0001, cam.scale || 1);
            const halfW = (canvas.width / scale) * 0.5;
            const halfH = (canvas.height / scale) * 0.5;
            this._viewBounds = {
                left: cam.x - halfW,
                right: cam.x + halfW,
                top: cam.y - halfH,
                bottom: cam.y + halfH
            };
        } else {
            this._viewBounds = null;
        }

        const { activeTabId, tabs, tilemapContext } = world?._editors || {};
        const activeTab = tabs?.find(t => String(t.id) === String(activeTabId));
        const isIsolationMode = activeTab
            ? activeTab.type === "tilemap"
            : (Boolean(activeTabId) && String(activeTabId) !== "scene" && Boolean(RenderUtils.findEntityById(world, activeTabId)?.components?.Tilemap));

        if (world?._editors) {
            world._editors.isIsolationMode = isIsolationMode;
        }

        if (world?.gridRenderer && !isIsolationMode && !isUIMode) {
            this._flushAll();
            world.gridRenderer(this.renderer.shape, proj);
            this.renderer.shape?.flush();
        }

        const isWorldActive = world?.settings?.world?.active !== false && world?.settings?.world?.visible !== false;

        if (Config.ENGINE_MODE === 'editor' && !isIsolationMode && isWorldActive) {
            this._renderWorldBounds(world, proj);
        }

        this.renderQueue.length = 0;
        this.debugQueue.length = 0;
        this._transPoolIdx = 0;
        this._collectRenderables(world, activeTabId, isIsolationMode, isUIMode, tilemapContext, proj, alpha);
        RenderUtils.executeRenderQueue(this.renderQueue, this.renderer, proj, world);
        if (this.debugQueue.length > 0) {
            RenderUtils.executeRenderQueue(this.debugQueue, this.renderer, proj, world);
        }

        if (isIsolationMode) {
            const activeEntity = RenderUtils.findEntityById(world, activeTabId);
            if (activeEntity?.components?.Tilemap) {
                this._flushAll();
                this.tilemapRenderer?.renderOnlyGizmos(activeEntity, world, proj);
                this._flushAll();
            }
        }
    }

    _collectRenderables(world, activeTabId, isIsolationMode, isUIMode, tilemapContext, proj, alpha = 1.0) {
        const isEditor = Config.ENGINE_MODE === 'editor';
        const isWorldActive = world?.settings?.world?.active !== false && world?.settings?.world?.visible !== false;
        const layers = [...(world?.layersWorld || [])]; 
        RenderUtils.sortItems(layers);

        for (let li = 0; li < layers.length; li++) {
            const layer = layers[li];
            if (!layer || layer.active === false || layer.visible === false || !layer.entities) continue;

            const isUILayer = layer.scriptId === 'ui' || layer.scriptId?.toLowerCase().includes('ui') || (world?.layersUI?.includes(layer));
            if (isUILayer || !isWorldActive) continue;

            const layerOpacity = layer.opacity ?? 1.0; 
            const allEntities = RenderUtils.getHierarchicalOrder(layer.entities, layer);

            for (const e of allEntities) {
                const isEntityUI = e?.type === 'ui' || e?.type === 'ui_entity' || e?.components?.UITransform || isUILayer;
                if (isEntityUI) continue;

                let entityVisualOpacity = layerOpacity; 

                if (isIsolationMode && String(e.id) !== String(activeTabId)) {
                    if (tilemapContext && !tilemapContext.showOthers) continue;
                    if (tilemapContext) entityVisualOpacity *= tilemapContext.opacity; 
                }
                
                if (isEditor && isUIMode) {
                    if (!isEntityUI) {
                        entityVisualOpacity *= 0.3; 
                    }
                }

                this._processEntity(e, world, proj, entityVisualOpacity, alpha);
            }
        }
    }

    _processEntity(e, world, proj, parentOpacity = 1.0, alpha = 1.0) {
        if (!e || !RenderUtils.isEntityEffectivelyActive(e, world) || !RenderUtils.isEntityEffectivelyVisible(e, world)) return;

        const currentOpacity = (e.opacity ?? 1) * parentOpacity;
        const comps = e.components;
        if (!comps) return;

        const rawT = comps.UITransform || comps.Transform;
        
        if (rawT) {
            if (comps.Tilemap && this.tilemapRenderer) {
                const tm = comps.Tilemap;
                const bounds = TilemapMath.getBounds(tm);
                
                if (rawT.width !== bounds.width || rawT.height !== bounds.height) {
                    rawT.width = bounds.width;
                    rawT.height = bounds.height;
                }

                this.renderQueue.push({
                    type: "tilemap",
                    entity: e,
                    opacity: currentOpacity,
                    tilemapRenderer: this.tilemapRenderer
                });
                return;
            }

            const absT = RenderUtils.calculateAbsoluteTransform(e, world);
            let renderX = absT.x;
            let renderY = absT.y;
            let renderRotDeg = absT.rotation || 0;

            if (Config.ENGINE_MODE === 'runtime' && alpha < 1 && e._prevTransform && comps.Physics?.enabled && !e.parentId) {
                const t = Math.max(0, Math.min(1, alpha));
                const prev = e._prevTransform;
                renderX = prev.x + (renderX - prev.x) * t;
                renderY = prev.y + (renderY - prev.y) * t;
                let rotDiff = (renderRotDeg - (prev.rotation || 0)) % 360;
                if (rotDiff < -180) rotDiff += 360;
                if (rotDiff > 180) rotDiff -= 360;
                renderRotDeg = (prev.rotation || 0) + rotDiff * t;
            }

            const hasCustomShape = Boolean(
                comps.ShapeRenderer &&
                !comps.ShapeRenderer.lockToTransform &&
                Array.isArray(comps.ShapeRenderer.elements) &&
                comps.ShapeRenderer.elements.length > 0
            );
            if (this._viewBounds && !hasCustomShape) {
                const bw = Math.abs((absT.width || 0) * (absT.scaleX ?? 1));
                const bh = Math.abs((absT.height || 0) * (absT.scaleY ?? 1));
                if (bw > 0 || bh > 0) {
                    const radius = Math.hypot(bw, bh) + 64;
                    const vb = this._viewBounds;
                    if (
                        renderX + radius < vb.left ||
                        renderX - radius > vb.right ||
                        renderY + radius < vb.top ||
                        renderY - radius > vb.bottom
                    ) {
                        return;
                    }
                }
            }

            let trans = this._transPool[this._transPoolIdx];
            if (!trans) {
                trans = { x: 0, y: 0, width: 0, height: 0, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 0.5, pivotY: 0.5 };
                this._transPool[this._transPoolIdx] = trans;
            }
            this._transPoolIdx++;
            trans.x = renderX;
            trans.y = renderY;
            trans.width = absT.width || 0;
            trans.height = absT.height || 0;
            trans.rotation = renderRotDeg * (Math.PI / 180);
            trans.scaleX = absT.scaleX ?? 1;
            trans.scaleY = absT.scaleY ?? 1;
            trans.pivotX = absT.pivotX ?? 0.5;
            trans.pivotY = absT.pivotY ?? 0.5;

            const flipX = rawT.flipX || false;
            const flipY = rawT.flipY || false;
            absT.flipX = flipX;
            const entityId = e.id;

            if (comps.SpriteRenderer) {
                RenderUtils.processSprite(comps, currentOpacity, flipX, flipY, rawT, world, this.renderQueue, trans);
            }

            if (comps.ShapeRenderer) {
                RenderUtils.processShape(comps, currentOpacity, flipX, flipY, entityId, this.renderQueue, trans);
            }

            RenderUtils.processColliderDebug(comps, absT, trans, this.debugQueue, this.colliderColorSolid, this.colliderColorTrigger, this.colliderColorHitbox, this.colliderColorHurtbox, world?.settings?.colliders);

            if (comps.TextRenderer) {
                RenderUtils.processText(comps, currentOpacity, flipX, flipY, rawT, world, this.renderQueue, trans);
            }
        }
    }

    _renderWorldBounds(world, proj) {
        const bounds = world?.settings?.worldBounds;
        if (!bounds || !bounds.active) return;
        const { x1, y1, x2, y2 } = bounds;
        const scale = this.game?.camera?.scale || 1;
        const dashLen = 40 / scale;
        const gapLen = 20 / scale;
        const thickness = 4 / scale;
        const shape = this.renderer.shape;

        RenderUtils.drawDashedLine(shape, x1, y1, x2, y1, dashLen, gapLen, thickness, this.boundsColor, proj);
        RenderUtils.drawDashedLine(shape, x2, y1, x2, y2, dashLen, gapLen, thickness, this.boundsColor, proj);
        RenderUtils.drawDashedLine(shape, x2, y2, x1, y2, dashLen, gapLen, thickness, this.boundsColor, proj);
        RenderUtils.drawDashedLine(shape, x1, y2, x1, y1, dashLen, gapLen, thickness, this.boundsColor, proj);
        shape?.flush();
    }

    _flushAll() {
        this.renderer.image?.flush();
        this.renderer.shape?.flush();
        this.renderer.text?.flush();
    }
}