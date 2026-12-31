export default class World {
    constructor() {
        this.entities = []; 
        this.entityMap = new Map();
        
        this.layersWorld = []; 
        this.layersUI = [];
        this.uiLayerIds = new Set();
        this._frameId = 0;
        
        this.assets = { 
            textures: {}, 
            fonts: {} 
        };
        this.prefabs = {};

        this.settings = {
            tickRate: 60,
            backgroundColor: "#222222",
            worldBounds: { x: -1000, y: -1000, width: 2000, height: 2000, active: false },
            grid: {
                width: 32, height: 32, color: "#ffffff", opacity: 0.1, visible: false, snap: true
            },
            ui: {
                width: 1920, height: 1080, showUIBorder: true, active: true, smartGuides: true, visible: true
            },
            world: {
                active: true,
                visible: true
            },
            colliders: {
                solid: true,
                trigger: true,
                hitbox: true,
                hurtbox: true
            },
            showRulers: true
        };
        
        this._editors = {
            activeTool: 'select',
            activeTabId: null,
            tilemapContext: { showOthers: true, opacity: 0.3, showGrid: true },
            tabs: []
        };
    }

    get allLayers() {
        return [...this.layersWorld, ...this.layersUI];
    }

    getEntityById(id) {
        if (id === undefined || id === null) return null;
        const key = String(id);
        const found = this.entityMap.get(key);
        if (found) return found;
        if (this.entityMap.size !== this.entities.length) {
            this.rebuildEntityMap();
            return this.entityMap.get(key) || null;
        }
        return null;
    }

    rebuildEntityMap() {
        this.entityMap.clear();
        for (let i = 0; i < this.entities.length; i++) {
            const e = this.entities[i];
            if (e && e.id !== undefined && e.id !== null) {
                this.entityMap.set(String(e.id), e);
            }
        }
        const allLayers = [...(this.layersWorld || []), ...(this.layersUI || [])];
        for (let i = 0; i < allLayers.length; i++) {
            const ents = allLayers[i]?.entities;
            if (!Array.isArray(ents)) continue;
            for (let j = 0; j < ents.length; j++) {
                const e = ents[j];
                if (e && e.id !== undefined && e.id !== null) {
                    const key = String(e.id);
                    if (!this.entityMap.has(key)) {
                        this.entityMap.set(key, e);
                        this.entities.push(e);
                    }
                }
            }
        }
    }

    syncUILayerIds() {
        this.uiLayerIds.clear();
        for (let i = 0; i < this.layersUI.length; i++) {
            const l = this.layersUI[i];
            if (l && l.id !== undefined && l.id !== null) {
                this.uiLayerIds.add(l.id);
            }
        }
    }

    invalidateLayerOrder(layerId) {
        if (!layerId) return;
        for (let i = 0; i < this.layersWorld.length; i++) {
            if (this.layersWorld[i]?.id === layerId) {
                this.layersWorld[i]._orderDirty = true;
                return;
            }
        }
        for (let i = 0; i < this.layersUI.length; i++) {
            if (this.layersUI[i]?.id === layerId) {
                this.layersUI[i]._orderDirty = true;
                return;
            }
        }
    }

    addEntity(entity) {
        if (!entity) return;
        const key = entity.id !== undefined && entity.id !== null ? String(entity.id) : null;
        if (key === null || !this.entityMap.has(key)) {
            this.entities.push(entity);
            if (key !== null) this.entityMap.set(key, entity);
        }
        
        let targetLayer = this.layersWorld.find(l => l.id === entity.layerId);
        
        if (!targetLayer) {
            targetLayer = this.layersUI.find(l => l.id === entity.layerId);
        }

        if (targetLayer) {
            if (!targetLayer.entities) targetLayer.entities = [];
            if (!targetLayer.entities.some(e => e === entity || e.id === entity.id)) {
                targetLayer.entities.push(entity);
                targetLayer._orderDirty = true;
            }
        } else {
            if (this.layersWorld.length > 0) {
                 if (!this.layersWorld[0].entities) this.layersWorld[0].entities = [];
                 if (!this.layersWorld[0].entities.some(e => e === entity || e.id === entity.id)) {
                     this.layersWorld[0].entities.push(entity);
                     this.layersWorld[0]._orderDirty = true;
                 }
            }
        }
    }

    removeEntity(entityId) {
        const entity = this.getEntityById(entityId);
        if (!entity) return;
        
        if (entity.children) {
            [...entity.children].forEach(child => this.removeEntity(child.id));
        }

        const entityIndex = this.entities.indexOf(entity);
        if (entityIndex !== -1) {
            this.entities.splice(entityIndex, 1);
        }
        if (entityId !== undefined && entityId !== null) {
            this.entityMap.delete(String(entityId));
        }

        const all = this.allLayers;
        for (const layer of all) {
            if (layer.entities) {
                const idx = layer.entities.findIndex(e => e.id === entityId);
                if (idx !== -1) {
                    layer.entities.splice(idx, 1);
                    layer._orderDirty = true;
                    break;
                }
            }
        }
    }

    removeLayer(layerId) {
        this.layersWorld = this.layersWorld.filter(l => l.id !== layerId);
        this.layersUI = this.layersUI.filter(l => l.id !== layerId);
        this.syncUILayerIds();
    }

    setupLayers(worldData, uiData) { 
        this.layersWorld = worldData || [];
        this.layersUI = uiData || [];
        this.syncUILayerIds();
    }
    
    addTexture(id, data) { this.assets.textures[id] = data; }
    addFont(id, data) { this.assets.fonts[id] = data; }

    isAncestor(ancestorId, descendantId) {
        let current = this.getEntityById(descendantId);
        while (current && current.parentId) {
            if (current.parentId === ancestorId) return true;
            current = this.getEntityById(current.parentId);
        }
        return false;
    }

    setEntityParent(entityId, newParentId) {
        if (entityId === newParentId) return false;
        if (newParentId && this.isAncestor(entityId, newParentId)) {
            return false;
        }
        const entity = this.getEntityById(entityId);
        if (!entity) return false;
        entity.parentId = newParentId || null;
        if (entity.layerId) this.invalidateLayerOrder(entity.layerId);
        return true;
    }

    getAsset(idOrScriptId) {
        if (!idOrScriptId) return null;
        const search = String(idOrScriptId).trim();
        const searchLower = search.toLowerCase();
        const searchSlug = searchLower.replace(/\s+/g, '_');
        if (this.assetMap?.[search]) return this.assetMap[search];
        const list = this.assetList || [];
        return list.find(a => 
            a.id === search || 
            (a.scriptId && (a.scriptId.toLowerCase() === searchLower || a.scriptId.toLowerCase() === searchSlug))
        ) || null;
    }

    resolveAssetId(idOrScriptId) {
        if (!idOrScriptId) return null;
        const found = this.assetMap?.[idOrScriptId];
        if (found && found.id) return found.id;
        const matched = this.getAsset(idOrScriptId);
        return matched ? matched.id : idOrScriptId;
    }
}