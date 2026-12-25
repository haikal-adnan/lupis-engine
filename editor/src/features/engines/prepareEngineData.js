import { toRaw } from "vue";
import { useProjectStore } from '@projects/projects.js'
import { useAssetStore } from '@assets/assets.js'
import { useSceneStore } from '@scenes/scenes.js';
import { usePrefabStore } from '@prefabs/prefabs.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';
import { useScriptStore } from '@scripts/scripts.js';
import { useResourcePrefs } from '@composables/useResourcePrefs.js';
import { resolveResourceProfile } from '@core/Schema/resourceSettings.js';

export async function prepareEngineData(options = {}) {
    const projectStore = useProjectStore();
    const assetStore = useAssetStore();
    const sceneStore = useSceneStore();
    const prefabStore = usePrefabStore();
    const workspaceStore = useWorkspaceStore();
    const scriptStore = useScriptStore(); 
    
    const projectId = workspaceStore.activeProjectId;
    if (!projectId) throw new Error("No Active Project ID in WorkspaceStore");

    if (!projectStore.isProjectLoaded || projectStore.project?.id !== projectId) {
        await projectStore.loadProject(projectId);
    }

    if (!projectStore.project) throw new Error("Failed to load project metadata from OPFS");

    if (!sceneStore.scenes || sceneStore.scenes.length === 0) {
        sceneStore.createDefaultScene();
    }

    const initialSceneId = projectStore.project?.settings?.initialSceneId;
    if (initialSceneId && (!sceneStore.activeSceneId || !sceneStore.scenes.some(s => s.id === sceneStore.activeSceneId))) {
        const targetScene = sceneStore.scenes.find(s => s.id === initialSceneId);
        if (targetScene) {
            sceneStore.setActiveScene(targetScene.id);
        }
    }

    const { engine, ...cleanWorkspaceConfig } = toRaw(workspaceStore.$state);
    const { resourcePrefs } = useResourcePrefs();
    const projectRaw = toRaw(projectStore.project);

    const context = options.context || 'runtime';
    const resourceProfile = resolveResourceProfile(context, {
        runtimeResources: projectRaw?.settings?.resources,
        localPrefs: toRaw(resourcePrefs)
    });

    const rawPayload = {
        project: projectRaw,
        assets: toRaw(assetStore.assets),
        scenes: toRaw(sceneStore.scenes), 
        prefabs: toRaw(prefabStore.prefabs),
        scripts: toRaw(scriptStore.scripts), 
        workspaceConfig: cleanWorkspaceConfig,
        resourceProfile
    };

    try {
        return JSON.parse(JSON.stringify(rawPayload));
    } catch (err) {
        console.error("Critical: Failed to serialize engine payload", err);
        throw new Error("Engine Payload Serialization Failed");
    }
}
