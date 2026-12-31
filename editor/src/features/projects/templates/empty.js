import { GREYBOX_COLORS, createSceneTemplate, createProjectPayload } from './templateHelpers.js';

export function buildEmptyTemplate({ projectId, projectName, description = '' }) {
  const defaultSceneId = 'scene_main_' + Date.now();

  const mainScene = createSceneTemplate(
    {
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
    },
    projectId
  );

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
