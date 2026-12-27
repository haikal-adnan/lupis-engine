#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { LupisPackageHelper } from '../../core/Util/LupisPackageHelper.js';
import { validateProjectData } from '../../core/Script/ScriptValidator.js';
import Entity from '../../core/Core/Entity.js';
import VariableManager from '../../core/Script/VariableManager.js';
import ContextSystem from '../../core/Script/ContextSystem.js';
import ScriptSystem from '../../core/Script/ScriptSystem.js';

function decodeJson(bytes) {
  const buf = LupisPackageHelper.decodeLupisDataBuffer(bytes);
  const text = new TextDecoder('utf-8').decode(buf);
  return JSON.parse(text);
}

function decodeNodeCode(script) {
  if (!Array.isArray(script?.nodes)) return script;
  for (const node of script.nodes) {
    if (node?.data?.code && typeof node.data.code === 'string' && !/\s/.test(node.data.code) && node.data.code.length > 16) {
      const maybeDecoded = LupisPackageHelper.decodeObfuscatedCode(node.data.code);
      if (maybeDecoded && /[\x20-\x7E\r\n\t]/.test(maybeDecoded) && !/[^\x09\x0A\x0D\x20-\x7E]/.test(maybeDecoded)) {
        node.data.code = maybeDecoded;
      }
    }
  }
  return script;
}

async function runCli() {
  const args = process.argv.slice(2);
  const runSmoke = args.includes('--smoke');
  const fileArg = args.find((a) => !a.startsWith('--'));

  if (!fileArg) {
    console.error('Usage: node service/scripts/validateProject.mjs <path-to-.lupisproject> [--smoke]');
    process.exit(1);
  }

  const resolvedPath = path.resolve(fileArg);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`File not found: ${resolvedPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(resolvedPath);
  const arrayBuf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  if (!LupisPackageHelper.isLupisProjectBuffer(arrayBuf)) {
    console.error('Invalid .lupisproject archive header.');
    process.exit(1);
  }

  const files = await LupisPackageHelper.loadLupisProjectBuffer(arrayBuf, './project');
  let project = {};
  const scripts = [];
  const scenes = [];

  for (const [entryPath, bytes] of files.entries()) {
    const norm = entryPath.replace(/\\/g, '/').toLowerCase();
    if (!norm.endsWith('.json')) continue;
    try {
      const parsed = decodeJson(bytes);
      if (norm === 'project.json' || norm.endsWith('/project.json')) {
        project = parsed;
      } else if (norm.includes('scripts/')) {
        scripts.push(decodeNodeCode(parsed));
      } else if (norm.includes('scenes/')) {
        scenes.push(parsed);
      }
    } catch (err) {
      console.error(`[ERROR] Failed to decode ${entryPath}: ${err.message}`);
      process.exit(1);
    }
  }

  const report = validateProjectData({ project, scripts, scenes }, { checkOverlap: true });
  console.log(`Project: ${project.name || path.basename(resolvedPath)} (${scripts.length} scripts, ${scenes.length} scenes)`);
  console.log(`Static check: ${report.totalErrors} error(s), ${report.totalWarnings} warning(s), ${report.totalInfos} info`);

  for (const sr of report.scripts) {
    for (const issue of sr.issues) {
      const tag = issue.severity.toUpperCase();
      console.log(`  [${tag}] ${sr.scriptId} / ${issue.nodeId || '-'}: (${issue.code}) ${issue.message}`);
    }
  }

  let runtimeErrors = 0;
  if (runSmoke) {
    const listeners = new Map();
    const events = {
      on(ev, cb) {
        if (!listeners.has(ev)) listeners.set(ev, new Set());
        listeners.get(ev).add(cb);
      },
      once(ev, cb) {
        const w = (...a) => { this.off(ev, w); cb(...a); };
        this.on(ev, w);
      },
      off(ev, cb) { listeners.get(ev)?.delete(cb); },
      emit(ev, payload) {
        if (ev === 'console:error') {
          runtimeErrors++;
          console.error(`  [RUNTIME ERROR] ${payload?.message || payload}`);
        }
        for (const cb of [...(listeners.get(ev) || [])]) cb(payload);
      }
    };

    const rawEntities = scenes.flatMap((s) => (Array.isArray(s.entities) ? s.entities : []));
    const entities = rawEntities.map((raw) => {
      const ent = Object.assign(new Entity(raw.id), raw);
      ent.components = raw.components || {};
      ent.tags = Array.isArray(raw.tags) ? [...raw.tags] : [];
      return ent;
    });
    const layersWorld = scenes.flatMap((s) => (Array.isArray(s.layersWorld) ? s.layersWorld : []));
    const layersUI = scenes.flatMap((s) => (Array.isArray(s.layersUI) ? s.layersUI : []));
    const game = {
      id: project.id || 'cli_smoke',
      isPaused: false,
      deltaTime: 1 / 60,
      events,
      world: { entities, layersWorld, layersUI, audios: {} }
    };
    game.variables = new VariableManager(game);
    game.contextSystem = new ContextSystem(game);
    game.variables.initGlobals(project.globalVariables || []);
    const sys = new ScriptSystem(game);
    const scriptMap = new Map(scripts.map((sc) => [sc.id, sc]));
    const attachedIds = new Set();
    for (const ent of entities) {
      const list = ent.components?.ScriptController?.data;
      if (!Array.isArray(list)) continue;
      for (const entry of list) {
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
    for (let i = 0; i < 10; i++) {
      sys.update(1 / 60);
    }
    sys.clear();
    console.log(`Smoke test: ${runtimeErrors} runtime error(s)`);
  }

  if (!report.valid || runtimeErrors > 0) {
    process.exit(1);
  }
}

runCli().catch((err) => {
  console.error(err);
  process.exit(1);
});
