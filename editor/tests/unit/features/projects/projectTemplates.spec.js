import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { validateProjectData, validateScriptGraph } from '@core/Script/ScriptValidator.js';
import { findBlueprintByType } from '@nodes/library/blueprints/index.js';
import {
  GROUP_NODE_WIDTH,
  estimateNodeHeight,
  computeGroupBounds,
  computeCollapsedCardBounds
} from '@nodes/graph/composables/useGroupFrames.js';
import RenderUtils from '@core/Renderer/Scene/RenderUtils.js';
import Entity from '@core/Core/Entity.js';
import VariableManager from '@core/Script/VariableManager.js';
import ContextSystem from '@core/Script/ContextSystem.js';
import ScriptSystem from '@core/Script/ScriptSystem.js';
import {
  TEMPLATE_MENUS,
  PROJECT_TEMPLATES,
  getTemplateById,
  buildProjectFromTemplate
} from '@projects/templates/index.js';
import {
  GREYBOX_COLORS,
  snapGrid,
  createShapeEntity,
  createTextEntity,
  createNodeFromBlueprint,
  createVisualGroup
} from '@projects/templates/templateHelpers.js';

function runHeadlessSmoke(payload) {
  let runtimeErrors = 0;
  const listeners = new Map();
  const events = {
    on(ev, cb) {
      if (!listeners.has(ev)) listeners.set(ev, new Set());
      listeners.get(ev).add(cb);
    },
    once(ev, cb) {
      const wrap = (...args) => {
        this.off(ev, wrap);
        cb(...args);
      };
      this.on(ev, wrap);
    },
    off(ev, cb) {
      listeners.get(ev)?.delete(cb);
    },
    emit(ev, data) {
      if (ev === 'console:error') {
        runtimeErrors++;
      }
      for (const cb of [...(listeners.get(ev) || [])]) {
        cb(data);
      }
    }
  };

  const { project, scenes, prefabs = [], scripts } = payload;
  const rawEntities = scenes.flatMap((s) => (Array.isArray(s.entities) ? s.entities : []));
  const entities = rawEntities.map((raw) => {
    const ent = Object.assign(new Entity(raw.id), raw);
    ent.components = raw.components || {};
    ent.tags = Array.isArray(raw.tags) ? [...raw.tags] : [];
    return ent;
  });

  const prefabInstances = prefabs
    .filter((p) => p?.data)
    .map((p) => {
      const ent = Object.assign(new Entity(`smoke_prefab_${p.id}`), p.data);
      ent.components = p.data.components || {};
      ent.tags = Array.isArray(p.data.tags) ? [...p.data.tags] : [];
      return ent;
    });

  const game = {
    id: project.id || 'test_smoke',
    isPaused: false,
    deltaTime: 1 / 60,
    events,
    world: {
      entities: [...entities, ...prefabInstances],
      layersWorld: scenes.flatMap((s) => (Array.isArray(s.layersWorld) ? s.layersWorld : [])),
      layersUI: scenes.flatMap((s) => (Array.isArray(s.layersUI) ? s.layersUI : [])),
      audios: {}
    }
  };

  game.variables = new VariableManager(game);
  game.contextSystem = new ContextSystem(game);
  game.variables.initGlobals(project.globalVariables || []);

  const sys = new ScriptSystem(game);
  const scriptMap = new Map(scripts.map((sc) => [sc.id, sc]));
  const attachedIds = new Set();

  for (const ent of [...entities, ...prefabInstances]) {
    const entries = ent.components?.ScriptController?.data;
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (entry?.active === false) continue;
      const sc = scriptMap.get(entry?.assetId);
      if (!sc) continue;
      attachedIds.add(sc.id);
      sys.add(sc, ent);
    }
  }

  for (const sc of scripts) {
    if (!attachedIds.has(sc.id)) {
      sys.add(sc, null);
    }
  }

  sys.startAll();
  for (let i = 0; i < 3; i++) {
    sys.update(1 / 60);
  }
  sys.clear();

  return runtimeErrors;
}

const DEPRECATED_NODE_TYPES = new Set([
  'platformerController',
  'platformerAnimator',
  'platformerCombat',
  'topDownController',
  'topDownAnimator',
  'vnDialogueRunner',
  'vnChoicePresenter',
  'enemyChaser',
  'enemyCombat',
  'collectableItem',
  'proximitySensor',
  'pingPongStepper',
  'applyKnockback',
  'setFaceDirection',
  'eventPointerDrag'
]);

const EXPECTED_CATEGORIES = [
  'Flow & Logic',
  'Input & Controls',
  'Entity & Transform',
  'Physics & Collision',
  'Rendering & Camera',
  'Animation & Tweens',
  'Collections & Data',
  'Math & Random',
  'Scene & Lifecycle',
  'Audio & System',
  'UI Widgets'
];

const CAMEL_CASE_RE = /^[a-z][a-zA-Z0-9]*$/;

function getHexLuminance(hex) {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r + g + b) / 3;
}

describe('Project Templates Registry & Helpers', () => {
  it('defines template menus in expected level progression', () => {
    expect(TEMPLATE_MENUS.map((m) => m.key)).toEqual(['all', 'basic', 'playground', 'genre']);
  });

  it('falls back to empty template when templateId is unknown', () => {
    expect(getTemplateById('non_existent').id).toBe('empty');
    const payload = buildProjectFromTemplate('non_existent', {
      projectId: 'proj_test',
      projectName: 'Fallback Project'
    });
    expect(payload.project.name).toBe('Fallback Project');
    expect(payload.scenes).toHaveLength(1);
    expect(payload.assets).toEqual([]);
  });

  describe('templateHelpers', () => {
    it('snaps coordinates to positive 24px grid', () => {
      expect(snapGrid(0)).toBe(48);
      expect(snapGrid(59)).toBe(48);
      expect(snapGrid(61)).toBe(72);
    });

    it('hydrates built-in blueprint nodes with code, dynamic ports, and snapped positions', () => {
      const node = createNodeFromBlueprint('setShape', {
        position: { x: 10, y: 100 },
        values: { targetEntity: 'player', color: GREYBOX_COLORS.player },
        addInputs: ['color', 'opacity'],
        rootData: { execInMode: 'onSceneStart' }
      });

      expect(node.type).toBe('setShape');
      expect(node.data.code).toBeTruthy();
      expect(node.data.values.targetEntity).toBe('player');
      expect(node.data.values.color).toBe(GREYBOX_COLORS.player);
      expect(node.data.execInMode).toBe('onSceneStart');
      expect(node.inputs.some((p) => p.id === 'color')).toBe(true);
      expect(node.inputs.some((p) => p.id === 'opacity')).toBe(true);
      expect(node.position.x).toBe(48);
      expect(node.position.y).toBe(96);
    });

    it('rejects customScript and unknown node types', () => {
      expect(() => createNodeFromBlueprint('customScript')).toThrow(/forbidden/i);
      expect(() => createNodeFromBlueprint('doesNotExistNode')).toThrow(/Unknown blueprint/i);
    });

    it('creates normalized shape and text entities and defaults visual group collapsed to true', () => {
      const shape = createShapeEntity({
        scriptId: 'player_box',
        x: 100,
        y: 200,
        width: 48,
        height: 48,
        color: GREYBOX_COLORS.player
      });
      expect(shape.components.Transform.x).toBe(100);
      expect(shape.components.ShapeRenderer.color).toBe(GREYBOX_COLORS.player);

      const text = createTextEntity({
        scriptId: 'score_label',
        value: 'Score: 0',
        fontSize: 20
      });
      expect(text.components.UITransform).toBeDefined();
      expect(text.components.TextRenderer.value).toBe('Score: 0');
      expect(text.components.TextRenderer.assetId).toBeNull();

      const group = createVisualGroup({ title: 'Movement', nodeIds: ['n1'] });
      expect(group.color).toBe('#52525b');
      expect(group.collapsed).toBe(true);
    });
  });

  describe.each(PROJECT_TEMPLATES)('Template: $id', (template) => {
    it('passes zero-asset, zero-customScript, grid layout, static validation, and smoke test', () => {
      const payload = template.build({
        projectId: `proj_${template.id}`,
        projectName: `Test ${template.name}`,
        description: template.description
      });

      expect(payload.assets).toEqual([]);
      expect(payload.scenes.length).toBeGreaterThanOrEqual(1);
      expect(payload.scripts.length).toBe(template.scriptCount);
      expect(template.thumbnail).toBe(`/assets/templates/${template.id}.webp`);
      const thumbPath = path.resolve(process.cwd(), 'public', template.thumbnail.replace(/^\/+/, ''));
      expect(fs.existsSync(thumbPath), `Missing thumbnail: ${thumbPath}`).toBe(true);

      expect(payload.project.settings.ui.width).toBe(1920);
      expect(payload.project.settings.ui.height).toBe(1080);
      expect(payload.project.settings.camera.x).toBe(960);
      expect(payload.project.settings.camera.y).toBe(540);

      for (const scene of payload.scenes) {
        expect(CAMEL_CASE_RE.test(scene.scriptId), `scene '${scene.scriptId}' is not camelCase`).toBe(true);
        expect(getHexLuminance(scene.settings?.backgroundColor), `scene '${scene.scriptId}' bg is dark`).toBeGreaterThanOrEqual(200);

        for (const layer of [...(scene.layersWorld || []), ...(scene.layersUI || [])]) {
          expect(CAMEL_CASE_RE.test(layer.scriptId), `layer '${layer.scriptId}' is not camelCase`).toBe(true);
        }

        const sceneEntityIds = new Set((scene.entities || []).map((e) => e.id));
        for (const ent of scene.entities || []) {
          expect(CAMEL_CASE_RE.test(ent.scriptId), `entity '${ent.scriptId}' is not camelCase`).toBe(true);
          if (ent.parentId) {
            expect(sceneEntityIds.has(ent.parentId), `entity '${ent.scriptId}' has missing parentId '${ent.parentId}'`).toBe(true);
          }
        }
      }

      for (const prefab of payload.prefabs || []) {
        expect(CAMEL_CASE_RE.test(prefab.scriptId), `prefab '${prefab.scriptId}' is not camelCase`).toBe(true);
        if (prefab.data) {
          expect(CAMEL_CASE_RE.test(prefab.data.scriptId), `prefab entity '${prefab.data.scriptId}' is not camelCase`).toBe(true);
          const prefabIds = new Set([prefab.data.id, ...(prefab.children || []).map((c) => c.id)]);
          for (const child of prefab.children || []) {
            expect(CAMEL_CASE_RE.test(child.scriptId), `prefab child '${child.scriptId}' is not camelCase`).toBe(true);
            if (child.parentId) {
              expect(prefabIds.has(child.parentId), `prefab child '${child.scriptId}' has missing parentId`).toBe(true);
            }
          }
        }
      }

      for (const script of payload.scripts || []) {
        expect(CAMEL_CASE_RE.test(script.scriptId), `script '${script.scriptId}' is not camelCase`).toBe(true);
      }

      if (template.id !== 'empty') {
        for (const scene of payload.scenes) {
          const mockWorld = {
            settings: payload.project.settings,
            layersWorld: [{ ...(scene.layersWorld?.[0] || {}), entities: scene.entities || [] }],
            layersUI: [{ ...(scene.layersUI?.[0] || {}), entities: scene.entities || [] }]
          };

          const hasFullBg = (scene.entities || []).some((ent) => {
            if (!ent.components?.ShapeRenderer) return false;
            const abs = RenderUtils.calculateAbsoluteTransform(ent, mockWorld);
            return (
              abs.x === 960 &&
              abs.y === 540 &&
              abs.width === 1920 &&
              abs.height === 1080 &&
              getHexLuminance(ent.components.ShapeRenderer.color) >= 200
            );
          });
          expect(hasFullBg, `Scene '${scene.scriptId}' missing centered light 1920x1080 background`).toBe(true);

          for (const ent of scene.entities || []) {
            if (!ent.components?.UITransform) continue;
            const abs = RenderUtils.calculateAbsoluteTransform(ent, mockWorld);
            const left = abs.x - abs.width * abs.pivotX;
            const right = left + abs.width;
            const top = abs.y - abs.height * abs.pivotY;
            const bottom = top + abs.height;
            expect(left, `${scene.scriptId}.${ent.scriptId} left=${left}`).toBeGreaterThanOrEqual(0);
            expect(right, `${scene.scriptId}.${ent.scriptId} right=${right}`).toBeLessThanOrEqual(1920);
            expect(top, `${scene.scriptId}.${ent.scriptId} top=${top}`).toBeGreaterThanOrEqual(0);
            expect(bottom, `${scene.scriptId}.${ent.scriptId} bottom=${bottom}`).toBeLessThanOrEqual(1080);
          }
        }
      }

      const usedNodeTypes = new Set();
      for (const gv of payload.project.globalVariables || []) {
        expect(gv.isExposed, `globalVariable '${gv.name}' should be exposed`).toBe(true);
      }

      for (const script of payload.scripts) {
        const nodes = script.nodes || [];
        const groups = script.groups || [];
        for (const lv of script.localVariables || []) {
          expect(lv.isExposed, `localVariable '${lv.name}' in ${script.scriptId} should be exposed`).toBe(true);
        }

        for (const group of groups) {
          expect(group.collapsed).toBe(true);
          expect((group.nodeIds || []).length, `Group '${group.title}' in ${script.scriptId} must have >1 node`).toBeGreaterThan(1);
        }

        const rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        const groupedIds = new Set();
        for (const group of groups) {
          for (const nid of group.nodeIds || []) groupedIds.add(nid);
        }

        // Compact near-(0, 0) anchor check
        if (nodes.length > 0) {
          expect(Math.min(...nodes.map((n) => n.position.x)), `${script.scriptId} minX`).toBe(48);
          expect(Math.min(...nodes.map((n) => n.position.y)), `${script.scriptId} minY`).toBe(48);
        }

        // Zero overlap between collapsed group cards and standalone ungrouped nodes
        const visibleBoxes = groups.map((g) => computeCollapsedCardBounds(g, nodes)).filter(Boolean);
        for (const node of nodes) {
          if (!groupedIds.has(node.id)) {
            visibleBoxes.push({ x: node.position.x, y: node.position.y, w: GROUP_NODE_WIDTH, h: estimateNodeHeight(node) });
          }
        }
        for (let i = 0; i < visibleBoxes.length; i++) {
          for (let j = i + 1; j < visibleBoxes.length; j++) {
            expect(rectsOverlap(visibleBoxes[i], visibleBoxes[j]), `Collapsed cards/standalone nodes overlap in ${script.scriptId}`).toBe(false);
          }
        }

        // Zero intra-group node overlap when expanding any group
        for (const group of groups) {
          const members = nodes.filter((n) => (group.nodeIds || []).includes(n.id));
          for (let i = 0; i < members.length; i++) {
            const a = { x: members[i].position.x, y: members[i].position.y, w: GROUP_NODE_WIDTH, h: estimateNodeHeight(members[i]) };
            for (let j = i + 1; j < members.length; j++) {
              const b = { x: members[j].position.x, y: members[j].position.y, w: GROUP_NODE_WIDTH, h: estimateNodeHeight(members[j]) };
              expect(rectsOverlap(a, b), `Nodes '${members[i].type}' and '${members[j].type}' overlap inside group '${group.title}' (${script.scriptId})`).toBe(false);
            }
          }
        }

        for (const node of nodes) {
          expect(node.type).not.toBe('customScript');
          expect(node.type).not.toBe('stringFormat');
          expect(node.type).not.toBe('variableGet');
          expect(['mathAdd', 'mathSubtract', 'mathMultiply']).not.toContain(node.type);
          expect(DEPRECATED_NODE_TYPES.has(node.type)).toBe(false);
          expect(node.position.x).toBeGreaterThanOrEqual(48);
          expect(node.position.y).toBeGreaterThanOrEqual(48);
          expect(node.position.x % 24).toBe(0);
          expect(node.position.y % 24).toBe(0);
          usedNodeTypes.add(node.type);
        }

        // Per-scene validation matching GraphPanel.vue
        const attachedScenes = payload.scenes.filter((s) =>
          (s.entities || []).some((e) =>
            (e.components?.ScriptController?.data || []).some((entry) => entry.assetId === script.id)
          )
        );
        for (const scene of attachedScenes) {
          const sceneReport = validateScriptGraph(script, {
            variables: payload.project.globalVariables || [],
            sceneEntities: scene.entities
          });
          expect(sceneReport.errors, `${script.scriptId} errors in ${scene.scriptId}`).toEqual([]);
          expect(sceneReport.warnings, `${script.scriptId} warnings in ${scene.scriptId}`).toEqual([]);
        }
      }

      for (const declaredNode of template.nodes || []) {
        expect(usedNodeTypes.has(declaredNode)).toBe(true);
      }

      const report = validateProjectData(
        {
          project: payload.project,
          scripts: payload.scripts,
          scenes: payload.scenes
        },
        { checkOverlap: false }
      );

      expect(report.totalErrors).toBe(0);
      expect(report.totalWarnings).toBe(0);
      expect(report.totalInfos).toBe(0);

      expect(runHeadlessSmoke(payload)).toBe(0);
    });
  });

  it('covers all 11 built-in blueprint categories across all templates', () => {
    const uniqueTypes = new Set();
    const byCategory = new Map();

    for (const template of PROJECT_TEMPLATES) {
      const payload = template.build({
        projectId: `audit_${template.id}`,
        projectName: `Audit ${template.name}`,
        description: template.description
      });
      for (const script of payload.scripts) {
        for (const node of script.nodes || []) {
          uniqueTypes.add(node.type);
          const bp = findBlueprintByType(node.type);
          const cat = bp?.defaultData?.settings?.category || node.settings?.category || 'Unknown';
          if (!byCategory.has(cat)) byCategory.set(cat, new Set());
          byCategory.get(cat).add(node.type);
        }
      }
    }

    const summary = [...byCategory.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([cat, set]) => `${cat}: ${set.size}`)
      .join(', ');
    console.log(`[Node Coverage Audit] ${uniqueTypes.size} unique node types -> ${summary}`);

    for (const expected of EXPECTED_CATEGORIES) {
      expect(byCategory.has(expected), `Missing category: ${expected}`).toBe(true);
      expect(byCategory.get(expected).size).toBeGreaterThan(0);
    }
  });
});
