import { GREYBOX_COLORS, createProjectPayload } from './templateHelpers.js';

export function buildEmptyTemplate({ projectId, projectName, description = '' }) {
  const defaultSceneId = 'scene_main_' + Date.now();

  const mainScene = {
    id: defaultSceneId,
    scriptId: 'mainScene',
    entities: [],
    layersWorld: [
      { id: 'layer_world_default', scriptId: 'worldLayer', visible: true, locked: false }
    ],
    layersUI: [
      { id: 'layer_ui_default', scriptId: 'uiLayer', visible: true, locked: false }
    ],
    settings: { backgroundColor: GREYBOX_COLORS.background }
  };

  return createProjectPayload({
    projectId,
    projectName,
    description,
    settings: {
      initialSceneId: defaultSceneId
    },
    tags: ['Untagged'],
    scenes: [mainScene],
    prefabs: [],
    scripts: [],
    folders: []
  });
}
