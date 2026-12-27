// Cross-platform persistent key-value storage facade backed by localStorage with in-memory fallback
function getSafeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizeStorageType(type) {
  const norm = String(type || 'string').toLowerCase();
  if (norm === 'number' || norm === 'int' || norm === 'float') return 'number';
  if (norm === 'boolean' || norm === 'bool') return 'boolean';
  if (norm === 'json' || norm === 'list' || norm === 'map' || norm === 'array' || norm === 'object') return 'json';
  return 'string';
}

export class StorageContextHandler {
  constructor(contextSystemOrGame) {
    if (contextSystemOrGame && contextSystemOrGame.game) {
      this.contextSystem = contextSystemOrGame;
      this.game = contextSystemOrGame.game;
    } else {
      this.contextSystem = null;
      this.game = contextSystemOrGame || null;
    }
    this._memory = new Map();
  }

  _getFullKey(key) {
    const cleanKey = String(key ?? '').trim();
    if (!cleanKey) return '';
    const projectId = String(this.game?.id || 'default').trim() || 'default';
    return `lupis:${projectId}:${cleanKey}`;
  }

  _readRaw(key) {
    const fullKey = this._getFullKey(key);
    if (!fullKey) return null;

    const ls = getSafeLocalStorage();
    if (ls) {
      try {
        const val = ls.getItem(fullKey);
        if (val !== null) return val;
      } catch {
        // Storage blocked (e.g. sandboxed iframe or private browsing)
      }
    }

    return this._memory.has(fullKey) ? this._memory.get(fullKey) : null;
  }

  _writeRaw(key, rawValue) {
    const fullKey = this._getFullKey(key);
    if (!fullKey) return false;

    this._memory.set(fullKey, rawValue);
    const ls = getSafeLocalStorage();
    if (ls) {
      try {
        ls.setItem(fullKey, rawValue);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  _removeRaw(key) {
    const fullKey = this._getFullKey(key);
    if (!fullKey) return;

    this._memory.delete(fullKey);
    const ls = getSafeLocalStorage();
    if (ls) {
      try {
        ls.removeItem(fullKey);
      } catch {
        // Ignore blocked removal
      }
    }
  }

  has(key) {
    return this._readRaw(key) !== null;
  }

  get(key, type = 'string', defaultValue = null) {
    const raw = this._readRaw(key);
    if (raw === null || raw === undefined) return defaultValue;

    const normType = normalizeStorageType(type);
    if (normType === 'number') {
      if (raw === '') return defaultValue;
      const num = Number(raw);
      return Number.isFinite(num) ? num : defaultValue;
    }
    if (normType === 'boolean') {
      if (raw === 'true' || raw === true) return true;
      if (raw === 'false' || raw === false) return false;
      return defaultValue;
    }
    if (normType === 'json') {
      try {
        return JSON.parse(raw);
      } catch {
        return defaultValue;
      }
    }
    return String(raw);
  }

  set(key, value) {
    const fullKey = this._getFullKey(key);
    if (!fullKey) return false;
    if (value === undefined) {
      this._removeRaw(key);
      return false;
    }

    let raw;
    if (typeof value === 'object' && value !== null) {
      try {
        raw = JSON.stringify(value);
      } catch {
        return false;
      }
    } else {
      raw = String(value);
    }

    return this._writeRaw(key, raw);
  }

  remove(key) {
    this._removeRaw(key);
  }

  createFacade() {
    return {
      get: (key, type = 'string', defaultValue = null) => this.get(key, type, defaultValue),
      set: (key, value) => this.set(key, value),
      remove: (key) => this.remove(key),
      has: (key) => this.has(key)
    };
  }
}
