import { describe, it, expect, beforeEach, vi } from 'vitest';
import { nextTick } from 'vue';
import { DEFAULT_PROJECT_PAYLOAD } from '@core/Schema/defaultProject.js';
import {
  DEFAULT_RUNTIME_RESOURCES,
  DEFAULT_EDITOR_RESOURCES,
  DEFAULT_PREVIEW_RESOURCES,
  RESOURCE_PRESETS,
  normalizeRuntimeResources,
  detectPreset,
  resolveContextName,
  resolveResourceProfile
} from '@core/Schema/resourceSettings.js';
import { projectSchema } from '@projects/projectSchema.js';
import { SettingsSyncHandler } from '@core/Editor/Sync/SettingsSyncHandler.js';

describe('Fase 1 - Resource Settings & Presets (Unified Profiles)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it('includes default runtime resources in DEFAULT_PROJECT_PAYLOAD and projectSchema', () => {
    expect(DEFAULT_PROJECT_PAYLOAD.project.settings.resources).toEqual(DEFAULT_RUNTIME_RESOURCES);

    const legacyProject = projectSchema({ id: 'legacy_1', name: 'Legacy', settings: {} });
    expect(legacyProject.settings.resources).toEqual(DEFAULT_RUNTIME_RESOURCES);
  });

  it('normalizes and clamps invalid runtime resource values safely', () => {
    const normalized = normalizeRuntimeResources({
      maxDpr: 5,
      textureScale: 0.33,
      maxTextureSize: 999,
      powerPreference: 'turbo',
      suspendWhenHidden: 'invalid'
    });

    expect(normalized).toEqual({
      maxDpr: 2,
      textureScale: 1,
      maxTextureSize: 0,
      powerPreference: 'default',
      suspendWhenHidden: true
    });

    const low = normalizeRuntimeResources({
      maxDpr: 0.2,
      textureScale: 0.5,
      maxTextureSize: 1024,
      powerPreference: 'low-power',
      suspendWhenHidden: false
    });

    expect(low).toEqual({
      maxDpr: 0.75,
      textureScale: 0.5,
      maxTextureSize: 1024,
      powerPreference: 'low-power',
      suspendWhenHidden: false
    });
  });

  it('detects matching presets and switches to custom when any field diverges', () => {
    expect(detectPreset({ ...RESOURCE_PRESETS.editor.low }, RESOURCE_PRESETS.editor)).toBe('low');
    expect(detectPreset({ ...RESOURCE_PRESETS.editor.balanced }, RESOURCE_PRESETS.editor)).toBe('balanced');
    expect(detectPreset({ ...RESOURCE_PRESETS.editor.high }, RESOURCE_PRESETS.editor)).toBe('high');
    expect(detectPreset({ ...RESOURCE_PRESETS.editor.low, maxDpr: 1.25 }, RESOURCE_PRESETS.editor)).toBe('custom');

    expect(detectPreset({ ...RESOURCE_PRESETS.preview.low }, RESOURCE_PRESETS.preview)).toBe('low');
    expect(detectPreset({ ...RESOURCE_PRESETS.preview.low, preloadAudio: true }, RESOURCE_PRESETS.preview)).toBe('custom');

    expect(detectPreset({ ...RESOURCE_PRESETS.runtime.balanced }, RESOURCE_PRESETS.runtime)).toBe('balanced');
    expect(detectPreset({ ...RESOURCE_PRESETS.runtime.balanced, textureScale: 0.5 }, RESOURCE_PRESETS.runtime)).toBe('custom');
  });

  it('resolves context names and active resource profiles per mode', () => {
    expect(resolveContextName('editor', false)).toBe('editor');
    expect(resolveContextName('runtime', true)).toBe('preview');
    expect(resolveContextName('runtime', false)).toBe('runtime');

    expect(resolveResourceProfile('editor')).toEqual(DEFAULT_EDITOR_RESOURCES);
    expect(resolveResourceProfile('preview')).toEqual(DEFAULT_PREVIEW_RESOURCES);
    expect('renderFpsCap' in resolveResourceProfile('preview')).toBe(false);
    expect('renderFpsCap' in resolveResourceProfile('runtime')).toBe(false);

    const rt = resolveResourceProfile('runtime', {
      runtimeResources: {
        maxDpr: 0.75,
        textureScale: 0.5,
        maxTextureSize: 1024,
        powerPreference: 'low-power',
        suspendWhenHidden: false
      }
    });
    expect(rt).toEqual({
      maxDpr: 0.75,
      textureScale: 0.5,
      maxTextureSize: 1024,
      powerPreference: 'low-power',
      suspendWhenHidden: false
    });
  });

  it('persists editor/preview prefs in localStorage and auto-transitions preset to custom', async () => {
    const { useResourcePrefs, RESOURCE_PREFS_STORAGE_KEY } = await import('@composables/useResourcePrefs.js');
    const prefs = useResourcePrefs();

    expect(prefs.editorPreset.value).toBe('high');
    expect(prefs.applyEditorPreset('low')).toBe(true);
    expect(prefs.editorPreset.value).toBe('low');

    prefs.resourcePrefs.editor.renderFpsCap = 60;
    expect(prefs.editorPreset.value).toBe('custom');

    prefs.applyPreviewPreset('low');
    expect(prefs.previewPreset.value).toBe('low');
    expect(prefs.resourcePrefs.preview.preloadAudio).toBe(false);

    await nextTick();
    const stored = JSON.parse(localStorage.getItem(RESOURCE_PREFS_STORAGE_KEY));
    expect(stored.editor.renderFpsCap).toBe(60);
    expect(stored.preview.preloadAudio).toBe(false);
  });

  it('syncs runtime resources and active resourceProfile via SettingsSyncHandler', () => {
    const ctx = {
      game: { resourceProfile: { maxDpr: 2 } },
      world: { settings: { resources: structuredClone(DEFAULT_RUNTIME_RESOURCES) } }
    };
    const handler = new SettingsSyncHandler(ctx);

    handler.onUpdateProjectSettings({
      resources: {
        textureScale: 0.5,
        suspendWhenHidden: false
      },
      resourceProfile: { maxDpr: 1 }
    });

    expect(ctx.world.settings.resources.textureScale).toBe(0.5);
    expect(ctx.world.settings.resources.maxDpr).toBe(2);
    expect(ctx.world.settings.resources.suspendWhenHidden).toBe(false);
    expect(ctx.game.resourceProfile.maxDpr).toBe(1);
  });
});
