import { buildEmptyTemplate } from './empty.js';
import { buildUIButtonTemplate } from './uiButton.js';
import { buildVirtualAnalogTemplate } from './virtualAnalog.js';
import { buildMenuSceneFlowTemplate } from './menuSceneFlow.js';
import { buildKeyboardCameraTemplate } from './keyboardCamera.js';
import { buildPointerDragTemplate } from './pointerDrag.js';
import { buildPhysicsPlaygroundTemplate } from './physicsPlayground.js';
import { buildPuzzleGridTemplate } from './puzzleGrid.js';
import { buildPlatformerTemplate } from './platformer.js';
import { buildTopDownTemplate } from './topDown.js';
import { buildVisualNovelTemplate } from './visualNovel.js';
import { buildArcadeShooterTemplate } from './arcadeShooter.js';

export const TEMPLATE_MENUS = Object.freeze([
  { key: 'all', label: 'All Templates', levelLabel: 'All' },
  { key: 'basic', label: 'Basic', levelLabel: 'Level 1' },
  { key: 'playground', label: 'Playground', levelLabel: 'Level 2' },
  { key: 'genre', label: 'Game Genres', levelLabel: 'Level 3' }
]);

export const PROJECT_TEMPLATES = Object.freeze([
  {
    id: 'empty',
    name: 'Empty Project',
    level: 'basic',
    levelLabel: 'Basic',
    description: 'Blank project with default World and UI layers.',
    thumbnail: '/assets/templates/empty.webp',
    nodes: [],
    tags: ['blank', 'empty', 'starter'],
    scriptCount: 0,
    build: buildEmptyTemplate
  },
  {
    id: 'ui_button',
    name: 'Project with Button',
    level: 'basic',
    levelLabel: 'Basic',
    description: 'Interactive button, toggle switch, slider, progress bar, signal, and storage.',
    thumbnail: '/assets/templates/ui_button.webp',
    nodes: [
      'uiButtonScaleEffect',
      'switchButtonShape',
      'atomicSlider',
      'uiBarSetFill',
      'setShape',
      'setText',
      'stringFormat',
      'actionEmitSignal',
      'eventOnSignal',
      'storageGet',
      'storageSet',
      'uiNotification'
    ],
    tags: ['ui', 'button', 'switch', 'slider', 'storage', 'signal'],
    scriptCount: 1,
    build: buildUIButtonTemplate
  },
  {
    id: 'virtual_analog',
    name: 'Project with Virtual Analog',
    level: 'basic',
    levelLabel: 'Basic',
    description: 'On-screen analog joystick driving 360-degree top-down movement with camera follow.',
    thumbnail: '/assets/templates/virtual_analog.webp',
    nodes: [
      'virtualAnalog',
      'moveAndSlide',
      'actionCameraFollow',
      'setTransform',
      'mathMultiply',
      'mathRound',
      'stringFormat',
      'setText'
    ],
    tags: ['analog', 'joystick', 'mobile', 'touch', 'movement', 'camera'],
    scriptCount: 1,
    build: buildVirtualAnalogTemplate
  },
  {
    id: 'menu_scene_flow',
    name: 'Menu & Scene Flow',
    level: 'basic',
    levelLabel: 'Basic',
    description: 'Complete Main Menu, Gameplay, Pause overlay, and Game Over scene flow.',
    thumbnail: '/assets/templates/menu_scene_flow.webp',
    nodes: [
      'changeScene',
      'restartScene',
      'getCurrentScene',
      'setLayer',
      'freezeLayerInput',
      'actionSetGameState',
      'actionFadeScreen',
      'stateMachineGuard',
      'mouseEntityInteract',
      'setText',
      'stringFormat'
    ],
    tags: ['menu', 'scene', 'pause', 'gameover', 'flow', 'ui'],
    scriptCount: 2,
    build: buildMenuSceneFlowTemplate
  },
  {
    id: 'keyboard_camera',
    name: 'Keyboard & Camera Starter',
    level: 'basic',
    levelLabel: 'Basic',
    description: 'WASD movement with camera follow, zoom controls, shake, and HUD readout.',
    thumbnail: '/assets/templates/keyboard_camera.webp',
    nodes: [
      'calculateAxis2d',
      'getKeyState',
      'moveAndSlide',
      'actionCameraFollow',
      'actionCameraSetTransform',
      'actionCameraStopFollow',
      'queryCameraInfo',
      'actionShakeTransform',
      'logicBranch',
      'setText'
    ],
    tags: ['keyboard', 'wasd', 'camera', 'zoom', 'shake', 'movement'],
    scriptCount: 1,
    build: buildKeyboardCameraTemplate
  },
  {
    id: 'pointer_drag',
    name: 'Pointer & Drag-Drop Starter',
    level: 'basic',
    levelLabel: 'Basic',
    description: 'Drag shape entities with pointer, snap to grid on release, and detect drop zone.',
    thumbnail: '/assets/templates/pointer_drag.webp',
    nodes: [
      'mouseEntityInteract',
      'getPointerPosition',
      'setTransform',
      'snapValue',
      'tweenMoveTo',
      'triggerZone',
      'setShape',
      'stringFormat',
      'setText',
      'logicBranch'
    ],
    tags: ['pointer', 'mouse', 'drag', 'drop', 'snap', 'grid'],
    scriptCount: 1,
    build: buildPointerDragTemplate
  },
  {
    id: 'physics_playground',
    name: 'Physics & Sensor Playground',
    level: 'playground',
    levelLabel: 'Playground',
    description: 'Sandbox for solid/trigger collision, raycast2D, radius queries, impulses, and collider toggle.',
    thumbnail: '/assets/templates/physics_playground.webp',
    nodes: [
      'applyImpulse',
      'raycast2D',
      'overlapArea',
      'findEntitiesInRadius',
      'manageCollider',
      'solidCollision',
      'triggerZone',
      'moveAndSlide',
      'actionShakeTransform',
      'setShape',
      'setText'
    ],
    tags: ['physics', 'raycast', 'sensor', 'collider', 'impulse', 'sandbox'],
    scriptCount: 1,
    build: buildPhysicsPlaygroundTemplate
  },
  {
    id: 'puzzle_grid',
    name: 'Puzzle Grid',
    level: 'playground',
    levelLabel: 'Playground',
    description: 'Dynamic 4x4 prefab grid spawner with list shuffling, for-each loop, and tile tinting.',
    thumbnail: '/assets/templates/puzzle_grid.webp',
    nodes: [
      'uiGridSpawner',
      'uiPrefabBinder',
      'listFill',
      'listShuffle',
      'listLength',
      'logicForEach',
      'shapeSetTint',
      'tweenScaleTo',
      'uiButtonScaleEffect',
      'uiNotification',
      'setText'
    ],
    tags: ['grid', 'puzzle', 'prefab', 'list', 'loop', 'spawner'],
    scriptCount: 1,
    build: buildPuzzleGridTemplate
  },
  {
    id: 'platformer',
    name: 'Platformer',
    level: 'genre',
    levelLabel: 'Game Genres',
    description: '2D side-scroller with jumping, one-way platform, coins, hazard, goal, and camera follow.',
    thumbnail: '/assets/templates/platformer.webp',
    nodes: [
      'calculateAxis2d',
      'moveAndSlide',
      'getKeyState',
      'getPhysics',
      'setPhysics',
      'logicAnd',
      'logicBranch',
      'triggerZone',
      'stateMachineGuard',
      'actionCameraFollow',
      'actionShakeTransform',
      'entityDestroy',
      'restartScene',
      'setText'
    ],
    tags: ['platformer', 'jump', 'gravity', 'oneway', 'coin', 'genre'],
    scriptCount: 2,
    build: buildPlatformerTemplate
  },
  {
    id: 'top_down',
    name: 'Top-Down Adventure',
    level: 'genre',
    levelLabel: 'Game Genres',
    description: '8-way normalized movement, solid walls, prefab projectile shooting, enemy damage, and HP bar.',
    thumbnail: '/assets/templates/top_down.webp',
    nodes: [
      'calculateAxis2d',
      'vectorNormalize',
      'moveAndSlide',
      'logicCooldown',
      'entitySpawn',
      'applyImpulse',
      'triggerZone',
      'entityDestroy',
      'uiBarSetFill',
      'actionCameraFollow',
      'mathClamp'
    ],
    tags: ['topdown', 'adventure', 'shoot', 'hp', 'prefab', 'genre'],
    scriptCount: 2,
    build: buildTopDownTemplate
  },
  {
    id: 'visual_novel',
    name: 'Visual Novel',
    level: 'genre',
    levelLabel: 'Game Genres',
    description: 'Typewriter dialogue box, click to advance, branching character choices, fade, and save.',
    thumbnail: '/assets/templates/visual_novel.webp',
    nodes: [
      'logicTypewriter',
      'eventPointerTap',
      'mouseEntityInteract',
      'listGet',
      'mathMod',
      'actionFadeScreen',
      'tweenFadeTo',
      'setText',
      'storageGet',
      'storageSet',
      'uiNotification'
    ],
    tags: ['visual-novel', 'dialogue', 'typewriter', 'story', 'save', 'genre'],
    scriptCount: 1,
    build: buildVisualNovelTemplate
  },
  {
    id: 'arcade_shooter',
    name: 'Arcade Shooter',
    level: 'genre',
    levelLabel: 'Game Genres',
    description: 'Horizontal shooter with timed random enemy spawner, bullet prefabs, score, and high score.',
    thumbnail: '/assets/templates/arcade_shooter.webp',
    nodes: [
      'logicTimer',
      'randomSmart',
      'logicCooldown',
      'entitySpawn',
      'applyImpulse',
      'triggerZone',
      'entityDestroy',
      'entityDestroyByTag',
      'calculateAxis2d',
      'moveAndSlide',
      'storageGet',
      'storageSet',
      'restartScene',
      'uiNotification',
      'setText'
    ],
    tags: ['arcade', 'shooter', 'spawner', 'bullet', 'highscore', 'genre'],
    scriptCount: 3,
    build: buildArcadeShooterTemplate
  }
]);

export function getTemplateById(templateId) {
  return PROJECT_TEMPLATES.find((t) => t.id === templateId) || PROJECT_TEMPLATES[0];
}

export function buildProjectFromTemplate(templateId, meta) {
  const template = getTemplateById(templateId);
  return template.build(meta);
}
