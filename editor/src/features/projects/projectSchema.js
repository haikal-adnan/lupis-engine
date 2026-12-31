import { GenerateUUID } from '@utils/utils.js';
import { normalizeRuntimeResources } from '@core/Schema/resourceSettings.js';

// Normalizes root project settings, global variables, tags, and scene registries
export const projectSchema = (data = {}) => {
  const defaultScenes = data.scenes || [];
  const firstSceneId = defaultScenes.length > 0 
    ? (typeof defaultScenes[0] === 'object' ? defaultScenes[0].id : defaultScenes[0]) 
    : null;

  return {
    id: data.id, 
    name: data.name || "Untitled Project",
    gameTitle: data.gameTitle || "",
    description: data.description || "",
    version: data.version || "1.0.0",
    createdAt: data.createdAt || new Date().toISOString(),
    thumbnailUrl: data.thumbnailUrl || null,
    appIcon: data.appIcon || null,
    snapshotUrl: data.snapshotUrl || null,
    pendingInitialSnapshot: Boolean(data.pendingInitialSnapshot),
    
    settings: {
      initialSceneId: data.settings?.initialSceneId || firstSceneId,
      tickRate: Number(data.settings?.tickRate || 60),
      
      autoSave: {
        enabled: data.settings?.autoSave?.enabled ?? false,
        interval: Number(data.settings?.autoSave?.interval ?? 10)
      },
      
      debug: {
        active: data.settings?.debug?.active ?? true,
        position: data.settings?.debug?.position || 'top-right', 
        width: Number(data.settings?.debug?.width ?? 360),
        height: Number(data.settings?.debug?.height ?? 220),
        maxLogs: Number(data.settings?.debug?.maxLogs ?? 50)
      },

      ui: {
        width: Number(data.settings?.ui?.width ?? 1920),
        height: Number(data.settings?.ui?.height ?? 1080),
        showUIBorder: data.settings?.ui?.showUIBorder ?? true,
        active: data.settings?.ui?.active ?? true,
        visible: data.settings?.ui?.visible ?? true,
        smartGuides: data.settings?.ui?.smartGuides ?? true
      },

      camera: {
        x: Number(data.settings?.camera?.x ?? 960),
        y: Number(data.settings?.camera?.y ?? 540),
        zoom: Number(data.settings?.camera?.zoom ?? 1) > 0 ? Number(data.settings?.camera?.zoom ?? 1) : 1,
        lerp: Math.max(0, Math.min(1, Number(data.settings?.camera?.lerp ?? 0.1)))
      },

      world: {
        active: data.settings?.world?.active ?? true,
        visible: data.settings?.world?.visible ?? true
      },

      colliders: {
        solid: data.settings?.colliders?.solid ?? true,
        trigger: data.settings?.colliders?.trigger ?? true,
        hitbox: data.settings?.colliders?.hitbox ?? true,
        hurtbox: data.settings?.colliders?.hurtbox ?? true
      },

      grid: {
        width: Number(data.settings?.grid?.width ?? 32),
        height: Number(data.settings?.grid?.height ?? 32),
        color: data.settings?.grid?.color || '#ffffff',
        opacity: Number(data.settings?.grid?.opacity ?? 0.1),
        visible: data.settings?.grid?.visible ?? false,
        snap: data.settings?.grid?.snap ?? true       
      },

      codeEditor: {
        zoom: Number(data.settings?.codeEditor?.zoom ?? 100)
      },

      defaultFilterMode: data.settings?.defaultFilterMode === 'smooth' ? 'smooth' : 'pixelated',

      audio: {
        master: {
          volume: Math.max(0, Math.min(100, Number(data.settings?.audio?.master?.volume ?? 100))),
          isMute: Boolean(data.settings?.audio?.master?.isMute ?? false)
        },
        background: {
          volume: Math.max(0, Math.min(100, Number(data.settings?.audio?.background?.volume ?? 100))),
          isMute: Boolean(data.settings?.audio?.background?.isMute ?? false)
        },
        sfx: {
          volume: Math.max(0, Math.min(100, Number(data.settings?.audio?.sfx?.volume ?? 100))),
          isMute: Boolean(data.settings?.audio?.sfx?.isMute ?? false)
        },
        voice: {
          volume: Math.max(0, Math.min(100, Number(data.settings?.audio?.voice?.volume ?? 100))),
          isMute: Boolean(data.settings?.audio?.voice?.isMute ?? false)
        }
      },

      resources: normalizeRuntimeResources(data.settings?.resources),
    },

    globalVariables: Array.isArray(data.globalVariables) 
      ? data.globalVariables.map(v => ({
          id: v.id || GenerateUUID(),
          name: v.name || "NewGlobalVar",
          type: v.type || "String",
          defaultValue: v.defaultValue ?? null,
          isExposed: Boolean(v.isExposed ?? false),
          persist: Boolean(v.persist ?? false)
        }))
      : [],

    tags: Array.isArray(data.tags) && data.tags.length > 0 
      ? data.tags 
      : ['Untagged', 'Player', 'Enemy'],

    customBlueprints: Array.isArray(data.customBlueprints)
      ? data.customBlueprints
      : [],

    scenes: defaultScenes 
  };
};
