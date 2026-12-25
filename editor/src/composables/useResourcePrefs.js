import { reactive, computed, watch } from 'vue';
import {
  DEFAULT_EDITOR_RESOURCES,
  DEFAULT_PREVIEW_RESOURCES,
  RESOURCE_PRESETS,
  normalizeEditorProfile,
  normalizePreviewProfile,
  detectPreset,
  getPresetValues,
  resolveResourceProfile
} from '@core/Schema/resourceSettings.js';

export const RESOURCE_PREFS_STORAGE_KEY = 'lupis_resource_prefs';

function loadPrefs() {
  try {
    if (typeof localStorage === 'undefined') {
      return {
        editor: normalizeEditorProfile({}, DEFAULT_EDITOR_RESOURCES),
        preview: normalizePreviewProfile({}, DEFAULT_PREVIEW_RESOURCES)
      };
    }
    const raw = localStorage.getItem(RESOURCE_PREFS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      editor: normalizeEditorProfile(parsed?.editor, DEFAULT_EDITOR_RESOURCES),
      preview: normalizePreviewProfile(parsed?.preview, DEFAULT_PREVIEW_RESOURCES)
    };
  } catch {
    return {
      editor: normalizeEditorProfile({}, DEFAULT_EDITOR_RESOURCES),
      preview: normalizePreviewProfile({}, DEFAULT_PREVIEW_RESOURCES)
    };
  }
}

const resourcePrefs = reactive(loadPrefs());

let watcherInitialized = false;
function initPersistence() {
  if (watcherInitialized) return;
  watcherInitialized = true;

  watch(
    resourcePrefs,
    (val) => {
      try {
        if (typeof localStorage === 'undefined') return;
        const normalized = {
          editor: normalizeEditorProfile(val.editor, DEFAULT_EDITOR_RESOURCES),
          preview: normalizePreviewProfile(val.preview, DEFAULT_PREVIEW_RESOURCES)
        };
        localStorage.setItem(RESOURCE_PREFS_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // Ignore storage write failures (private mode / quota)
      }
    },
    { deep: true }
  );
}

export function useResourcePrefs() {
  initPersistence();

  const editorPreset = computed(() => detectPreset(resourcePrefs.editor, RESOURCE_PRESETS.editor));
  const previewPreset = computed(() => detectPreset(resourcePrefs.preview, RESOURCE_PRESETS.preview));

  function applyEditorPreset(presetId) {
    const presetValues = getPresetValues('editor', presetId);
    if (!presetValues) return false;
    Object.assign(resourcePrefs.editor, presetValues);
    return true;
  }

  function applyPreviewPreset(presetId) {
    const presetValues = getPresetValues('preview', presetId);
    if (!presetValues) return false;
    Object.assign(resourcePrefs.preview, presetValues);
    return true;
  }

  function getEditorProfile() {
    return resolveResourceProfile('editor', { localPrefs: resourcePrefs });
  }

  function getPreviewProfile() {
    return resolveResourceProfile('preview', { localPrefs: resourcePrefs });
  }

  return {
    resourcePrefs,
    editorPreset,
    previewPreset,
    applyEditorPreset,
    applyPreviewPreset,
    getEditorProfile,
    getPreviewProfile
  };
}
