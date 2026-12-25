import { EntitySyncHandler } from "./Sync/EntitySyncHandler.js";
import { LayerSyncHandler } from "./Sync/LayerSyncHandler.js";
import { AssetSyncHandler } from "./Sync/AssetSyncHandler.js";
import { PrefabSyncHandler } from "./Sync/PrefabSyncHandler.js";
import { SettingsSyncHandler } from "./Sync/SettingsSyncHandler.js";
import RenderUtils from "../Renderer/Scene/RenderUtils.js";

export default class SyncComponent {
    constructor(world, bus, game) {
        this.world = world;
        this.bus = bus;
        this.game = game;
        this.assetLoader = game.assetLoader;
        this.isInternalUpdate = false;

        // Inisialisasi Handler Modules
        this.entitySync = new EntitySyncHandler(this);
        this.layerSync = new LayerSyncHandler(this);
        this.assetSync = new AssetSyncHandler(this);
        this.prefabSync = new PrefabSyncHandler(this);
        this.settingsSync = new SettingsSyncHandler(this);

        this.bindEvents();
    }

    bindEvents() {
        const on = (evt, fn) => this.bus.on(evt, (p) => {
            this.game?.markEditorDirty?.();
            fn(p);
        });

        // Theme & Settings Events
        on("editor:theme:update", p => this.settingsSync.onUpdateTheme(p));
        on("editor:store:update", p => this.settingsSync.onUpdateEditorStore(p));
        on("editor:project:settings-update", p => this.settingsSync.onUpdateProjectSettings(p));
        on("editor:scene:settings-update", p => this.settingsSync.onUpdateSceneSettings(p));
        on("editor:selection:clear", () => this.settingsSync.onClearSelection());
        on("editor:selection:set", ids => this.game.selection?.onEditorSelect(ids));

        // Entity Events
        on("editor:entity:create", d => this.entitySync.onCreateEntity(d));
        on("editor:entity:delete", id => this.entitySync.onDeleteEntity(id));
        on("editor:entity:update-script-id", p => this.entitySync.onUpdateEntityScriptId(p));
        on("editor:entity:move", p => this.entitySync.onMoveEntity(p));
        on("editor:entity:update-component", p => this.entitySync.onUpdateComponent(p));
        on("editor:entity:update-prop", p => this.entitySync.onUpdateEntityProp(p));
        on("editor:entity:patch-component", p => this.entitySync.onPatchComponent(p));
        on("editor:entity:add-component", p => this.entitySync.onAddComponent(p));
        on("editor:entity:remove-component", p => this.entitySync.onRemoveComponent(p));
        on("editor:entity:replace", p => this.entitySync.onEntityReplace(p));

        // Layer Events
        on("editor:layer:create", d => this.layerSync.onCreateLayer(d));
        on("editor:layer:delete", id => this.layerSync.onDeleteLayer(id));
        on("editor:layer:update-script-id", p => this.layerSync.onUpdateLayerScriptId(p));
        on("editor:layer:update-prop", p => this.layerSync.onUpdateLayerProp(p));
        on("editor:layer:reorder", p => this.layerSync.onReorderLayer(p));

        // Asset & Script Events
        on("editor:asset:create", a => this.assetSync.onAssetCreate(a));
        on("editor:asset:delete", id => this.assetSync.onAssetDelete(id));
        on("editor:script:create", s => this.assetSync.onScriptCreate(s));
        on("editor:script:update", p => this.assetSync.onScriptUpdate(p));
        on("editor:script:delete", id => this.assetSync.onScriptDelete(id));
        on("editor:scene:reload", payload => this.assetSync.onSceneReload(payload));

        // Prefab Events
        on("editor:prefab:create", d => this.prefabSync.onCreatePrefab(d));
        on("editor:prefab:update", p => this.prefabSync.onUpdatePrefab(p));
        on("editor:prefab:delete", id => this.prefabSync.onDeletePrefab(id));

        // Shape Editor Draft Actions
        on("editor:shape:commit-draft", () => this.game.shapeTool?.commitDraft?.());
        on("editor:shape:cancel-draft", () => this.game.shapeTool?.cancelDraft?.());
    }

    // Common Helper Utilities
    _findEntityById(id) {
        if (typeof this.world?.getEntityById === "function") {
            const indexed = this.world.getEntityById(id);
            if (indexed) return indexed;
        }
        const allLayers = [...this.world.layersWorld, ...this.world.layersUI];
        for (const layer of allLayers) {
            if (!layer.entities) continue;
            for (const entity of layer.entities) {
                if (entity.id === id) return entity;
            }
        }
        return null;
    }

    _sortContainer(container) {
        if (!container) return;
        RenderUtils.sortItems(container);
    }
}