// Scene management, layers, entity hierarchies, components, and viewport selections.

import { defineStore } from 'pinia';
import { markRaw } from 'vue';
import { useProjectStore } from '@projects/projects.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';

const sceneEntityIndexCache = new WeakMap();

const rebuildEntityIndex = (scene) => {
  const map = new Map();
  const entities = scene.entities || [];
  for (let i = 0; i < entities.length; i++) {
    const ent = entities[i];
    if (ent && ent.id !== undefined && ent.id !== null) {
      map.set(String(ent.id), ent);
    }
  }
  const entry = { map, count: entities.length, entitiesRef: entities };
  sceneEntityIndexCache.set(scene, entry);
  return entry;
};

const findEntityFast = (scene, entityId) => {
  if (!scene?.entities) return null;
  const sid = String(entityId);
  let entry = sceneEntityIndexCache.get(scene);
  if (!entry || entry.count !== scene.entities.length || entry.entitiesRef !== scene.entities) {
    entry = rebuildEntityIndex(scene);
  }
  let entity = entry.map.get(sid);
  if (!entity) {
    entry = rebuildEntityIndex(scene);
    entity = entry.map.get(sid) || null;
  }
  return entity;
};

const markHeavySceneDataRaw = (scenes) => {
  if (!Array.isArray(scenes)) return scenes;
  for (let i = 0; i < scenes.length; i++) {
    const entities = scenes[i]?.entities;
    if (!Array.isArray(entities)) continue;
    for (let j = 0; j < entities.length; j++) {
      const tilemap = entities[j]?.components?.Tilemap;
      if (!tilemap) continue;
      if (tilemap.data && typeof tilemap.data === 'object') {
        tilemap.data = markRaw(tilemap.data);
      }
      if (tilemap._placedTiles && typeof tilemap._placedTiles === 'object') {
        tilemap._placedTiles = markRaw(tilemap._placedTiles);
      }
      if (tilemap._chunks && typeof tilemap._chunks === 'object') {
        tilemap._chunks = markRaw(tilemap._chunks);
      }
    }
  }
  return scenes;
};

export const useSceneStore = defineStore('scene', {
  state: () => ({
    scenes: [],
    activeSceneId: null,
    selectedEntityIds: []
  }),

  getters: {
    activeScene: (state) => state.scenes.find(s => s.id === state.activeSceneId),
    getSceneById: (state) => (id) => state.scenes.find(s => s.id === id),
    
    sceneOptions: (state) => state.scenes.map(scene => ({
      label: scene.scriptId,
      value: scene.id
    })),

    activeEntities: (state) => {
      const scene = state.scenes.find(s => s.id === state.activeSceneId);
      return scene ? scene.entities : [];
    },
    
    // Combines world and UI layers of the active scene into a single tagged list
    activeLayers: (state) => {
      const scene = state.scenes.find(s => s.id === state.activeSceneId);
      if (!scene) return [];
      
      const world = scene.layersWorld || [];
      const ui = scene.layersUI || [];
      
      const taggedWorld = world.map(l => ({ ...l, _section: 'world' }));
      const taggedUI = ui.map(l => ({ ...l, _section: 'ui' }));

      return [...taggedWorld, ...taggedUI];
    }
  },

  actions: {
    // Initializes scenes and activates initial scene from project settings
    initScenes(sceneList, initialSceneId = null) {
      this.scenes = Array.isArray(sceneList) ? markHeavySceneDataRaw(sceneList) : [];
      if (this.scenes.length > 0) {
        const projectStore = useProjectStore();
        let targetId = initialSceneId;
        if (!targetId && this.activeSceneId && this.scenes.some(s => s.id === this.activeSceneId)) {
          targetId = this.activeSceneId;
        }
        if (!targetId) {
          targetId = projectStore.project?.settings?.initialSceneId;
        }

        const targetScene = targetId ? this.scenes.find(s => s.id === targetId) : null;

        if (targetScene) {
          this.activeSceneId = targetScene.id;
        } else {
          this.activeSceneId = this.scenes[0].id;
        }
      } else {
        this.activeSceneId = null;
      }
      this.selectedEntityIds = [];
    },

    createDefaultScene() {
      const defaultSceneId = 'scene_main_' + Date.now();
      const defaultScene = {
        id: defaultSceneId,
        scriptId: 'Main_Scene',
        entities: [],
        layersWorld: [
          { id: 'layer_world_default', scriptId: 'World_Layer', visible: true, locked: false }
        ],
        layersUI: [
          { id: 'layer_ui_default', scriptId: 'UI_Layer', visible: true, locked: false }
        ],
        settings: {
          backgroundColor: '#1a1a1a'
        }
      };

      this.scenes.push(defaultScene);
      this.activeSceneId = defaultSceneId;
      return defaultScene;
    },

    clearSelection() {
      this.selectedEntityIds = [];
    },

    getEntityById(entityId) {
      return findEntityFast(this.activeScene, entityId);
    },

    setActiveScene(sceneId) {
      const scene = this.scenes.find(s => s.id === sceneId);
      if (scene) {
        this.activeSceneId = scene.id;
        this.selectedEntityIds = []; 
      }
    },

    patchComponent(entityId, componentName, updates) {
      const scene = this.activeScene;
      if (!scene) return false;
      
      const entity = findEntityFast(scene, entityId);
      if (entity?.components?.[componentName]) {
        Object.assign(entity.components[componentName], updates);
        const workspaceStore = useWorkspaceStore();
        const projectStore = useProjectStore();
        if (!workspaceStore.isLoading && !workspaceStore.isSaving && projectStore.isProjectLoaded) {
          projectStore.markAsDirty();
        }
        return true;
      }
      return false;
    },

    // Synchronizes component updates emitted by the runtime engine
    syncComponentFromEngine(entityId, componentName, data) {
      const scene = this.activeScene;
      if (!scene) return false;
      
      const entity = findEntityFast(scene, entityId);
      if (!entity) return false;

      if (!entity.components[componentName]) {
        entity.components[componentName] = {};
      }

      entity.components[componentName] = {
        ...entity.components[componentName],
        ...data
      };

      const workspaceStore = useWorkspaceStore();
      const projectStore = useProjectStore();
      if (!workspaceStore.isLoading && !workspaceStore.isSaving && projectStore.isProjectLoaded) {
        projectStore.markAsDirty();
      }
      return true;
    },

    // Fast transform synchronization for gizmo drags and physics ticks
    syncTransformFromEngine(entityId, transformData) {
      const scene = this.activeScene;
      if (!scene || !transformData) return false;
      
      const entity = findEntityFast(scene, entityId);
      if (!entity) return false;

      const target = entity.components?.Transform || entity.components?.UITransform;
      if (!target) return false;

      let changed = false;
      for (const key of Object.keys(transformData)) {
        if (target[key] !== transformData[key]) {
          target[key] = transformData[key];
          changed = true;
        }
      }

      if (!changed) return false;

      const workspaceStore = useWorkspaceStore();
      const projectStore = useProjectStore();
      if (!workspaceStore.isLoading && !workspaceStore.isSaving && projectStore.isProjectLoaded) {
        projectStore.markAsDirty();
      }
      return true;
    }
  }
});
