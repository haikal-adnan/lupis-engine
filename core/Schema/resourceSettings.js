// Single source of truth for performance/resource defaults, normalizers, presets, and profile resolution.

export const DPR_MIN = 0.75;
export const DPR_MAX = 2;
export const TEXTURE_SCALES = [1, 0.75, 0.5, 0.25];
export const MAX_TEXTURE_SIZES = [0, 1024, 2048, 4096];
export const RENDER_FPS_CAPS = [0, 60, 30];
export const POWER_PREFERENCES = ['default', 'high-performance', 'low-power'];
export const UNDO_HISTORY_MIN = 5;
export const UNDO_HISTORY_MAX = 200;

export const DEFAULT_RUNTIME_RESOURCES = Object.freeze({
  maxDpr: 2,
  textureScale: 1,
  maxTextureSize: 0,
  powerPreference: 'default',
  suspendWhenHidden: true
});

export const DEFAULT_EDITOR_RESOURCES = Object.freeze({
  maxDpr: 2,
  textureScale: 1,
  maxTextureSize: 0,
  renderFpsCap: 0,
  powerPreference: 'high-performance',
  maxUndoHistory: 50,
  reduceMotion: false
});

export const DEFAULT_PREVIEW_RESOURCES = Object.freeze({
  maxDpr: 2,
  textureScale: 1,
  maxTextureSize: 0,
  powerPreference: 'high-performance',
  pauseEditorLoop: true,
  preloadAudio: true
});

export const RESOURCE_PRESETS = Object.freeze({
  editor: Object.freeze({
    high: Object.freeze({
      maxDpr: 2,
      textureScale: 1,
      maxTextureSize: 0,
      renderFpsCap: 0,
      powerPreference: 'high-performance',
      maxUndoHistory: 50,
      reduceMotion: false
    }),
    balanced: Object.freeze({
      maxDpr: 1.25,
      textureScale: 0.75,
      maxTextureSize: 2048,
      renderFpsCap: 60,
      powerPreference: 'default',
      maxUndoHistory: 35,
      reduceMotion: false
    }),
    low: Object.freeze({
      maxDpr: 0.75,
      textureScale: 0.5,
      maxTextureSize: 1024,
      renderFpsCap: 30,
      powerPreference: 'low-power',
      maxUndoHistory: 20,
      reduceMotion: true
    })
  }),
  preview: Object.freeze({
    high: Object.freeze({
      maxDpr: 2,
      textureScale: 1,
      maxTextureSize: 0,
      powerPreference: 'high-performance',
      pauseEditorLoop: false,
      preloadAudio: true
    }),
    balanced: Object.freeze({
      maxDpr: 1.25,
      textureScale: 0.75,
      maxTextureSize: 2048,
      powerPreference: 'default',
      pauseEditorLoop: true,
      preloadAudio: true
    }),
    low: Object.freeze({
      maxDpr: 0.75,
      textureScale: 0.5,
      maxTextureSize: 1024,
      powerPreference: 'low-power',
      pauseEditorLoop: true,
      preloadAudio: false
    })
  }),
  runtime: Object.freeze({
    high: Object.freeze({
      maxDpr: 2,
      textureScale: 1,
      maxTextureSize: 0,
      powerPreference: 'high-performance'
    }),
    balanced: Object.freeze({
      maxDpr: 1.25,
      textureScale: 0.75,
      maxTextureSize: 2048,
      powerPreference: 'default'
    }),
    low: Object.freeze({
      maxDpr: 0.75,
      textureScale: 0.5,
      maxTextureSize: 1024,
      powerPreference: 'low-power'
    })
  })
});

function pickNumber(raw, allowed, fallback) {
  const num = Number(raw);
  return Number.isFinite(num) && allowed.includes(num) ? num : fallback;
}

function clampNumber(raw, min, max, fallback) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function pickString(raw, allowed, fallback) {
  return typeof raw === 'string' && allowed.includes(raw) ? raw : fallback;
}

export function normalizeBaseProfile(raw = {}, fallback = DEFAULT_RUNTIME_RESOURCES) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    maxDpr: clampNumber(src.maxDpr, DPR_MIN, DPR_MAX, fallback.maxDpr),
    textureScale: pickNumber(src.textureScale, TEXTURE_SCALES, fallback.textureScale),
    maxTextureSize: pickNumber(src.maxTextureSize, MAX_TEXTURE_SIZES, fallback.maxTextureSize),
    powerPreference: pickString(src.powerPreference, POWER_PREFERENCES, fallback.powerPreference)
  };
}

export function normalizeEditorProfile(raw = {}, fallback = DEFAULT_EDITOR_RESOURCES) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ...normalizeBaseProfile(src, fallback),
    renderFpsCap: pickNumber(src.renderFpsCap, RENDER_FPS_CAPS, fallback.renderFpsCap),
    maxUndoHistory: Math.round(
      clampNumber(src.maxUndoHistory, UNDO_HISTORY_MIN, UNDO_HISTORY_MAX, fallback.maxUndoHistory)
    ),
    reduceMotion: typeof src.reduceMotion === 'boolean' ? src.reduceMotion : fallback.reduceMotion
  };
}

export function normalizePreviewProfile(raw = {}, fallback = DEFAULT_PREVIEW_RESOURCES) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ...normalizeBaseProfile(src, fallback),
    pauseEditorLoop: typeof src.pauseEditorLoop === 'boolean' ? src.pauseEditorLoop : fallback.pauseEditorLoop,
    preloadAudio: typeof src.preloadAudio === 'boolean' ? src.preloadAudio : fallback.preloadAudio
  };
}

export function normalizeRuntimeResources(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    ...normalizeBaseProfile(src, DEFAULT_RUNTIME_RESOURCES),
    suspendWhenHidden: typeof src.suspendWhenHidden === 'boolean'
      ? src.suspendWhenHidden
      : DEFAULT_RUNTIME_RESOURCES.suspendWhenHidden
  };
}

export function detectPreset(values, presets) {
  if (!values || typeof values !== 'object' || !presets || typeof presets !== 'object') {
    return 'custom';
  }
  for (const [presetId, presetValues] of Object.entries(presets)) {
    const matches = Object.entries(presetValues).every(([key, expected]) => {
      const actual = values[key];
      if (typeof expected === 'number') return Number(actual) === expected;
      return actual === expected;
    });
    if (matches) return presetId;
  }
  return 'custom';
}

export function getPresetValues(section, presetId) {
  const sectionPresets = RESOURCE_PRESETS[section];
  if (!sectionPresets || !sectionPresets[presetId]) return null;
  return { ...sectionPresets[presetId] };
}

export function resolveContextName(mode = 'runtime', isPreview = false) {
  if (mode === 'editor') return 'editor';
  if (isPreview) return 'preview';
  return 'runtime';
}

export function resolveResourceProfile(context, options = {}) {
  const { runtimeResources, localPrefs } = options;

  switch (context) {
    case 'editor':
      return normalizeEditorProfile(localPrefs?.editor, DEFAULT_EDITOR_RESOURCES);
    case 'preview':
      return normalizePreviewProfile(localPrefs?.preview, DEFAULT_PREVIEW_RESOURCES);
    case 'runtime':
    default:
      return normalizeRuntimeResources(runtimeResources);
  }
}
