import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { nextTick } from 'vue';
import Config from '@core/Core/Config.js';
import AssetLoader from '@core/Loader/AssetLoader.js';
import AudioSystem from '@core/System/AudioSystem.js';
import { useResourcePrefs } from '@composables/useResourcePrefs.js';
import { usePerformance } from '@composables/usePerformance.js';
import { useHistory, historyStore } from '@historys/composables/useHistory.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useSceneStore } from '@scenes/scenes.js';

describe('Fase 4 - Memory Controls (History, Preview Pause, Lazy Audio, Reduce Motion)', () => {
  const prevMode = Config.ENGINE_MODE;

  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    document.documentElement.classList.remove('reduce-motion');
    for (const k of Object.keys(historyStore)) delete historyStore[k];
  });

  afterEach(() => {
    Config.ENGINE_MODE = prevMode;
    vi.restoreAllMocks();
  });

  it('uses maxUndoHistory from editor resource profile in useHistory', () => {
    const workspaceStore = useWorkspaceStore();
    const sceneStore = useSceneStore();
    workspaceStore.activeTabId = 'scene';
    workspaceStore.tabs = [{ id: 'scene', type: 'scene', name: 'Scene' }];
    sceneStore.activeSceneId = 's1';

    const { resourcePrefs } = useResourcePrefs();
    resourcePrefs.editor.maxUndoHistory = 8;

    const { record } = useHistory();
    for (let i = 0; i < 12; i++) {
      record({ undo: () => {}, redo: () => {} });
    }

    expect(historyStore['scene_s1'].undoStack).toHaveLength(8);
    resourcePrefs.editor.maxUndoHistory = 50;
  });

  it('defers audio decoding when preloadAudio is false and decodes on-demand when played', async () => {
    Config.ENGINE_MODE = 'runtime';
    const fakeBuffer = { duration: 1.5 };
    const loadAudioFromAsset = vi.fn(async () => ({ buffer: fakeBuffer }));
    const loader = new AssetLoader(
      { loadTextureFromAsset: vi.fn() },
      { loadFontFromAsset: vi.fn(async () => ({})) },
      { loadAudioFromAsset }
    );
    loader._isSystemDefaultLoaded = true;

    const world = { audios: {}, assetMap: {}, assetList: [] };
    const audioAsset = { id: 'bgm_1', scriptId: 'bgm_main', type: 'audio' };

    await loader.loadAsset(world, [audioAsset], null, null, { preloadAudio: false });
    expect(loadAudioFromAsset).not.toHaveBeenCalled();
    expect(loader.hasPendingAudio('bgm_1')).toBe(true);
    expect(loader.hasPendingAudio('bgm_main')).toBe(true);

    const game = { world, assetLoader: loader };
    const audioSys = new AudioSystem(game);
    audioSys.isUnlocked = true;
    const playSpy = vi.spyOn(audioSys, 'playSound');

    expect(audioSys.playSound('bgm_1')).toBeNull();
    await vi.waitFor(() => {
      expect(loadAudioFromAsset).toHaveBeenCalledTimes(1);
      expect(playSpy).toHaveBeenCalledTimes(2);
    });
    expect(world.audios.bgm_1).toBe(fakeBuffer);
    expect(loader.hasPendingAudio('bgm_1')).toBe(false);

    audioSys.destroy();
  });

  it('syncs usePerformance reduceMotion with editor resourcePrefs', async () => {
    const { resourcePrefs } = useResourcePrefs();
    const { isReduceMotion, setReduceMotion } = usePerformance();

    setReduceMotion(true);
    expect(isReduceMotion.value).toBe(true);
    expect(resourcePrefs.editor.reduceMotion).toBe(true);
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);

    resourcePrefs.editor.reduceMotion = false;
    await nextTick();
    expect(isReduceMotion.value).toBe(false);
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(false);
  });
});
