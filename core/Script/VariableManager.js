import { normalizeStorageType } from './Context/StorageContextHandler.js';

// Manages project-wide global variables across scenes and caches script variable schemas
export default class VariableManager {
    constructor(game = null) {
        this.game = game;
        this.globals = new Map();
        this.nameToIdMap = new Map();
        this.scriptSchemas = new Map();
        this._initialGlobalsBackup = [];
        this._varDefsById = new Map();
    }

    _getStorage() {
        return this.game?.contextSystem?.storageHandler || null;
    }

    _getPersistKey(varId) {
        return `var:${varId}`;
    }

    _cloneDefault(def) {
        let val = def?.defaultValue;
        if (val !== null && typeof val === 'object') {
            val = JSON.parse(JSON.stringify(val));
        }
        return val;
    }

    initGlobals(globalVarsArray = []) {
        this._initialGlobalsBackup = Array.isArray(globalVarsArray)
            ? JSON.parse(JSON.stringify(globalVarsArray))
            : [];
        this.resetGlobals();
    }

    resetGlobals() {
        this.globals.clear();
        this.nameToIdMap.clear();
        this._varDefsById.clear();

        const storage = this._getStorage();

        if (Array.isArray(this._initialGlobalsBackup)) {
            this._initialGlobalsBackup.forEach(v => {
                if (!v.name || !v.id) return;

                let val = this._cloneDefault(v);

                if (v.persist && storage) {
                    val = storage.get(this._getPersistKey(v.id), normalizeStorageType(v.type), val);
                }

                this._varDefsById.set(v.id, v);
                this.nameToIdMap.set(v.name, v.id);
                this.globals.set(v.id, val);
            });
        }
    }

    getGlobalsSnapshot() {
        const snapshot = {};
        for (const [id, val] of this.globals.entries()) {
            snapshot[id] = val;
        }
        return snapshot;
    }

    getGlobal(varNameOrId) {
        if (!varNameOrId) {
            throw new Error('[VariableManager] Global variable identifier cannot be empty.');
        }
        const id = this.globals.has(varNameOrId) ? varNameOrId : this.nameToIdMap.get(varNameOrId);
        if (!id || !this.globals.has(id)) {
            throw new Error(`[VariableManager] Global variable '${varNameOrId}' is not registered in Global Schema.`);
        }

        return this.globals.get(id);
    }

    setGlobal(varNameOrId, value) {
        if (!varNameOrId) {
            throw new Error('[VariableManager] Global variable identifier cannot be empty.');
        }
        const id = this.globals.has(varNameOrId) ? varNameOrId : this.nameToIdMap.get(varNameOrId);
        if (!id || !this.globals.has(id)) {
            throw new Error(`[VariableManager] Global variable '${varNameOrId}' is not registered in Global Schema.`);
        }

        this.globals.set(id, value);

        const def = this._varDefsById.get(id);
        const storage = this._getStorage();
        if (def?.persist && storage) {
            storage.set(this._getPersistKey(id), value);
        }

        this.game?.events?.emit('variable:globalChanged', {
            id,
            name: def?.name || id,
            value,
            persist: Boolean(def?.persist)
        });
    }

    resetPersistedGlobal(varNameOrId = null) {
        const storage = this._getStorage();

        if (varNameOrId) {
            const id = this.globals.has(varNameOrId) ? varNameOrId : this.nameToIdMap.get(varNameOrId);
            if (!id || !this.globals.has(id)) {
                return false;
            }
            const def = this._varDefsById.get(id);
            if (storage) {
                storage.remove(this._getPersistKey(id));
            }
            const val = this._cloneDefault(def);
            this.globals.set(id, val);
            this.game?.events?.emit('variable:globalChanged', {
                id,
                name: def?.name || id,
                value: val,
                persist: Boolean(def?.persist)
            });
            return true;
        }

        for (const [id, def] of this._varDefsById.entries()) {
            if (!def?.persist) continue;
            if (storage) {
                storage.remove(this._getPersistKey(id));
            }
            const val = this._cloneDefault(def);
            this.globals.set(id, val);
            this.game?.events?.emit('variable:globalChanged', {
                id,
                name: def?.name || id,
                value: val,
                persist: true
            });
        }
        return true;
    }

    hasGlobal(varNameOrId) {
        if (!varNameOrId) return false;
        return this.globals.has(varNameOrId) || this.nameToIdMap.has(varNameOrId);
    }

    registerScriptSchema(scriptId, variablesArray = []) {
        const schema = new Map();
        (variablesArray || []).forEach(v => {
            if (v.name && v.id) {
                schema.set(v.name, {
                    id: v.id,
                    type: v.type,
                    defaultValue: v.defaultValue
                });
            }
        });
        
        this.scriptSchemas.set(scriptId, schema);
    }

    getScriptSchema(scriptId) {
        return this.scriptSchemas.get(scriptId);
    }
}
