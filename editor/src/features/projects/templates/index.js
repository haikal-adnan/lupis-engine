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
import { buildBulletHeavenTemplate } from './bulletHeaven.js';
import { buildTimerSpawnerTemplate } from './timerSpawner.js';
import { buildHealthCheckpointTemplate } from './healthCheckpoint.js';
import { buildAiChasePatrolTemplate } from './aiChasePatrol.js';
import { buildInventorySaveTemplate } from './inventorySave.js';
import { buildProjectileShootingTemplate } from './projectileShooting.js';
import { buildTweenAnimationTemplate } from './tweenAnimation.js';

export const TEMPLATE_MENUS = Object.freeze([
  { key: 'all', label: 'All Templates', levelLabel: 'All' },
  { key: 'basic', label: 'Basic', levelLabel: 'Level 1' },
  { key: 'mechanic', label: 'Mechanics', levelLabel: 'Level 2' },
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
    description: 'Interactive button, toggle switch, slider, progress bar, signal, and persistent global variable.',
    thumbnail: '/assets/templates/ui_button.webp',
    nodes: [
      'uiButtonScaleEffect',
      'switchButtonShape',
      'atomicSlider',
      'uiBarSetFill',
      'setShape',
      'setText',
      'actionEmitSignal',
      'eventOnSignal',
      'uiNotification'
    ],
    tags: ['ui', 'button', 'switch', 'slider', 'persist', 'signal'],
    scriptCount: 2,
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
      'mathRound',
      'setText'
    ],
    tags: ['analog', 'joystick', 'mobile', 'touch', 'movement', 'camera'],
    scriptCount: 2,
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
      'setText'
    ],
    tags: ['menu', 'scene', 'pause', 'gameover', 'flow', 'ui'],
    scriptCount: 3,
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
    scriptCount: 2,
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
      'setText',
      'logicBranch'
    ],
    tags: ['pointer', 'mouse', 'drag', 'drop', 'snap', 'grid'],
    scriptCount: 2,
    build: buildPointerDragTemplate
  },
  {
    id: 'physics_playground',
    name: 'Physics & Sensor Playground',
    level: 'mechanic',
    levelLabel: 'Mechanics',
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
    scriptCount: 2,
    build: buildPhysicsPlaygroundTemplate
  },
  {
    id: 'puzzle_grid',
    name: 'Lights Out Puzzle',
    level: 'genre',
    levelLabel: 'Game Genres',
    description: '3x3 Lights Out puzzle with grid spawner, neighbor map lookup, loops, shuffle, reset, and win detection.',
    thumbnail: '/assets/templates/puzzle_grid.webp',
    nodes: [
      'uiGridSpawner',
      'listIndexOf',
      'listGet',
      'listSet',
      'listShuffle',
      'mapGet',
      'logicForEach',
      'logicNot',
      'logicCompare',
      'shapeSetTint',
      'uiButtonScaleEffect',
      'uiNotification',
      'setText'
    ],
    tags: ['grid', 'puzzle', 'lights-out', 'list', 'map', 'spawner'],
    scriptCount: 3,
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
      'entityDestroy',
      'restartScene',
      'setText'
    ],
    tags: ['platformer', 'jump', 'gravity', 'oneway', 'coin', 'genre'],
    scriptCount: 3,
    build: buildPlatformerTemplate
  },
  {
    id: 'top_down',
    name: 'Top-Down RPG',
    level: 'genre',
    levelLabel: 'Game Genres',
    description: 'RPG exploration starter with NPC dialog, chest key quest, locked door, and scene transition.',
    thumbnail: '/assets/templates/top_down.webp',
    nodes: [
      'calculateAxis2d',
      'vectorNormalize',
      'moveAndSlide',
      'actionCameraFollow',
      'triggerZone',
      'getKeyState',
      'logicBranch',
      'logicTypewriter',
      'setLayer',
      'setShape',
      'setText',
      'changeScene',
      'actionFadeScreen',
      'uiNotification'
    ],
    tags: ['topdown', 'rpg', 'npc', 'dialog', 'quest', 'door', 'genre'],
    scriptCount: 3,
    build: buildTopDownTemplate
  },
  {
    id: 'visual_novel',
    name: 'Visual Novel',
    level: 'genre',
    levelLabel: 'Game Genres',
    description: 'Data-driven VN with shape characters, Title/Choice/Ending overlays, branching map dialog, rollback, auto mode, and persisted save slot.',
    thumbnail: '/assets/templates/visual_novel.webp',
    nodes: [
      'mapGet',
      'mapSet',
      'getFromPath',
      'listPush',
      'listRemoveAt',
      'listLength',
      'logicTypewriter',
      'logicTimer',
      'mouseEntityInteract',
      'eventOnKey',
      'setLayer',
      'setShape',
      'tweenFadeTo',
      'setText',
      'uiNotification'
    ],
    tags: ['visual-novel', 'dialogue', 'typewriter', 'branching', 'rollback', 'save', 'genre'],
    scriptCount: 3,
    build: buildVisualNovelTemplate
  },
  {
    id: 'timer_spawner',
    name: 'Timer & Spawner',
    level: 'mechanic',
    levelLabel: 'Mechanics',
    description: 'Auto-spawner using logicTimer, random positions, entity cap, manual trigger, and prefab lifetime cleanup.',
    thumbnail: '/assets/templates/timer_spawner.webp',
    nodes: [
      'logicTimer',
      'logicCooldown',
      'randomSmart',
      'entityGetAllByTag',
      'entitySpawn',
      'entityDestroy',
      'entityDestroyByTag',
      'uiButtonScaleEffect',
      'logicCompare',
      'logicBranch',
      'setText'
    ],
    tags: ['timer', 'spawner', 'prefab', 'lifetime', 'cap', 'mechanic'],
    scriptCount: 2,
    build: buildTimerSpawnerTemplate
  },
  {
    id: 'health_checkpoint',
    name: 'Health & Checkpoint',
    level: 'mechanic',
    levelLabel: 'Mechanics',
    description: 'Hazard damage with cooldown, HP bar, screen shake, checkpoint saving, and fade respawn.',
    thumbnail: '/assets/templates/health_checkpoint.webp',
    nodes: [
      'calculateAxis2d',
      'vectorNormalize',
      'moveAndSlide',
      'triggerZone',
      'logicCooldown',
      'mathClamp',
      'uiBarSetFill',
      'actionShakeTransform',
      'actionFadeScreen',
      'getTransform',
      'setTransform',
      'setShape',
      'setText',
      'uiNotification'
    ],
    tags: ['health', 'hp', 'damage', 'checkpoint', 'respawn', 'mechanic'],
    scriptCount: 1,
    build: buildHealthCheckpointTemplate
  },
  {
    id: 'ai_chase_patrol',
    name: 'AI Chase & Patrol',
    level: 'mechanic',
    levelLabel: 'Mechanics',
    description: 'State-guarded enemy AI that patrols between two waypoints and chases the player within alert range.',
    thumbnail: '/assets/templates/ai_chase_patrol.webp',
    nodes: [
      'calculateAxis2d',
      'vectorNormalize',
      'moveAndSlide',
      'getTransform',
      'mathDistance2d',
      'mathDirection2d',
      'stateMachineGuard',
      'logicCompare',
      'logicBranch',
      'setShape',
      'setText'
    ],
    tags: ['ai', 'chase', 'patrol', 'state-machine', 'enemy', 'mechanic'],
    scriptCount: 2,
    build: buildAiChasePatrolTemplate
  },
  {
    id: 'inventory_save',
    name: 'Inventory & Save State',
    level: 'mechanic',
    levelLabel: 'Mechanics',
    description: 'Add, use, and reset items using persisted list and map global variables.',
    thumbnail: '/assets/templates/inventory_save.webp',
    nodes: [
      'listPush',
      'listRemoveAt',
      'listLength',
      'mapSet',
      'mapRemove',
      'uiButtonScaleEffect',
      'logicCompare',
      'logicBranch',
      'uiNotification',
      'setText'
    ],
    tags: ['inventory', 'save', 'persist', 'list', 'map', 'mechanic'],
    scriptCount: 1,
    build: buildInventorySaveTemplate
  },
  {
    id: 'projectile_shooting',
    name: 'Projectile & Aim',
    level: 'mechanic',
    levelLabel: 'Mechanics',
    description: 'Manual pointer aiming with cooldown, prefab bullets, lifetime destroy, and hit targets.',
    thumbnail: '/assets/templates/projectile_shooting.webp',
    nodes: [
      'getPointerPosition',
      'getTransform',
      'setTransform',
      'mathDirection2d',
      'getKeyState',
      'logicBranch',
      'logicCooldown',
      'logicTimer',
      'entitySpawn',
      'applyImpulse',
      'triggerZone',
      'entityDestroy',
      'setText'
    ],
    tags: ['projectile', 'aim', 'shoot', 'bullet', 'prefab', 'mechanic'],
    scriptCount: 2,
    build: buildProjectileShootingTemplate
  },
  {
    id: 'tween_animation',
    name: 'Tween & Feedback',
    level: 'mechanic',
    levelLabel: 'Mechanics',
    description: 'Zero-asset procedural animations: move, scale, rotate, fade, shake, tint, and value tween.',
    thumbnail: '/assets/templates/tween_animation.webp',
    nodes: [
      'tweenMoveTo',
      'tweenScaleTo',
      'tweenRotateTo',
      'tweenFadeTo',
      'actionShakeTransform',
      'shapeSetTint',
      'logicTweenValue',
      'mathRound',
      'uiButtonScaleEffect',
      'setText'
    ],
    tags: ['tween', 'animation', 'juice', 'feedback', 'shake', 'mechanic'],
    scriptCount: 1,
    build: buildTweenAnimationTemplate
  },
  {
    id: 'bullet_heaven',
    name: 'Bullet Heaven',
    level: 'genre',
    levelLabel: 'Game Genres',
    description: 'Survivors-like arena with world bounds, radial 3-prefab wave spawner, auto-aim shooting, magnet XP gems, level-up escalation, and persistent best kills.',
    thumbnail: '/assets/templates/bullet_heaven.webp',
    nodes: [
      'calculateAxis2d',
      'vectorNormalize',
      'moveAndSlide',
      'findClosestByTag',
      'entityGetAllByTag',
      'mathDirection2d',
      'mathDistance2d',
      'mathTrig',
      'logicCooldown',
      'logicTimer',
      'randomSmart',
      'entitySpawn',
      'applyImpulse',
      'triggerZone',
      'entityDestroy',
      'entityDestroyByTag',
      'uiBarSetFill',
      'actionCameraFollow',
      'mathClamp',
      'restartScene',
      'uiNotification',
      'setText'
    ],
    tags: ['bullet-heaven', 'survivors', 'auto-aim', 'wave', 'xp', 'magnet', 'genre'],
    scriptCount: 7,
    build: buildBulletHeavenTemplate
  }
]);

export function getTemplateById(templateId) {
  return PROJECT_TEMPLATES.find((t) => t.id === templateId) || PROJECT_TEMPLATES[0];
}

export function buildProjectFromTemplate(templateId, meta) {
  const template = getTemplateById(templateId);
  return template.build(meta);
}
