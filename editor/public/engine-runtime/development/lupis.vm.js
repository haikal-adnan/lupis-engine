(function() {
const __reg = globalThis.__LUPIS_REGISTRY__ = globalThis.__LUPIS_REGISTRY__ || { m: {}, c: {} };
// === Module: Script/ContextSystem.js ===
__reg.m["Script/ContextSystem.js"] = function(__require, __exports, __module) {
const { ScriptAssertionError, getScriptContextMetadata, formatNotificationMessage } = __require("Util/ScriptContextUtils.js");
const { ConsoleContextHandler } = __require("Script/Context/ConsoleContextHandler.js");
const { AssertContextHandler } = __require("Script/Context/AssertContextHandler.js");
const { EntityContextHandler } = __require("Script/Context/EntityContextHandler.js");
const { LayerContextHandler } = __require("Script/Context/LayerContextHandler.js");
const { InputContextHandler } = __require("Script/Context/InputContextHandler.js");
const { AudioContextHandler } = __require("Script/Context/AudioContextHandler.js");
const { StorageContextHandler } = __require("Script/Context/StorageContextHandler.js");
const { ShapeContextHandler } = __require("Script/Context/ShapeContextHandler.js");
const { CameraContextHandler } = __require("Script/Context/CameraContextHandler.js");
const { SceneContextHandler } = __require("Script/Context/SceneContextHandler.js");
const { AssetContextHandler } = __require("Script/Context/AssetContextHandler.js");
const { UIContextHandler } = __require("Script/Context/UIContextHandler.js");
const { LifecycleContextHandler } = __require("Script/Context/LifecycleContextHandler.js");



// Primary runtime gateway and subsystem facade for visual script nodes
class ContextSystem {
  constructor(game) {
    this.game = game;

    // Subsystem facade handlers
    this.consoleHandler = new ConsoleContextHandler(this);
    this.assertHandler = new AssertContextHandler(this);
    this.entityHandler = new EntityContextHandler(this);
    this.layerHandler = new LayerContextHandler(this);
    this.inputHandler = new InputContextHandler(this);
    this.audioHandler = new AudioContextHandler(this);
    this.storageHandler = new StorageContextHandler(this);
    this.shapeHandler = new ShapeContextHandler(this);
    this.cameraHandler = new CameraContextHandler(this);
    this.sceneHandler = new SceneContextHandler(this);
    this.assetHandler = new AssetContextHandler(this);
    this.uiHandler = new UIContextHandler(this);
    this.lifecycleHandler = new LifecycleContextHandler(this);
  }

  // Constructs sandboxed execution context for a specific node during a tick
  createExecutionContext(runner, node) {
    const game = this.game;
    const nodeState = typeof runner.getNodeState === 'function' 
      ? runner.getNodeState(node.id) 
      : (node._state = node._state || {});

    const nodeMeta = getScriptContextMetadata(this.game, runner, node);
    const nodeName = nodeMeta.node;

    const failAssert = (msg) => {
      const formatted = `${nodeMeta.prefix} [Assert Error] ${msg} (node: '${nodeName}')`;
      this.game.events?.emit('console:error', {
        type: 'error',
        time: Date.now(),
        message: formatted,
        source: 'Assert',
        context: {
          scene: nodeMeta.scene,
          entityScriptId: nodeMeta.entityScriptId,
          script: nodeMeta.script,
          node: nodeName
        }
      });
      throw new ScriptAssertionError(formatted, node?.id, node?.type, nodeName);
    };

    const contextParams = { runner, node, nodeMeta, nodeName, failAssert };

    const execContext = {
      game: this.game,
      owner: runner.owner,
      node: node,
      get dt() { return game.deltaTime; },
      get deltaTime() { return game.deltaTime; },
      state: nodeState,

      console: this.consoleHandler.createFacade(contextParams),
      assert: this.assertHandler.createFacade(contextParams),
      entity: this.entityHandler.createFacade(contextParams),

      prefab: {
        spawn: (...args) => this.game.prefabSystem?.spawnPrefab(...args)
      },

      layer: this.layerHandler.createFacade(contextParams),

      collider: {
        checkSolid: (entity) => this.game.colliderSystem?.checkSolid(entity),
        checkOverlap: (entity, filterTag) => this.game.colliderSystem?.checkOverlap(entity, filterTag),
        moveAndSlide: (entity, moveX, moveY) => this.game.colliderSystem?.moveAndSlide(entity, moveX, moveY),
        getShape: (entity, scriptId) => this.game.colliderSystem?.getColliderShape(entity, scriptId),
        setShapeEnabled: (entity, scriptId, enabled) => this.game.colliderSystem?.setColliderEnabled(entity, scriptId, enabled),
        checkHitbox: (attacker, hitboxIdentifier, filterTag, targetTypes) => this.game.colliderSystem?.checkHitbox(attacker, hitboxIdentifier, filterTag, targetTypes),
        getBounds: (entity) => this.game.colliderSystem?.getBounds(entity),
        findInRadius: (originX, originY, radius, filterTag, options) => this.game.colliderSystem?.findEntitiesInRadius(originX, originY, radius, filterTag, options) || [],
        findInBox: (centerX, centerY, width, height, filterTag, options) => this.game.colliderSystem?.findEntitiesInBox(centerX, centerY, width, height, filterTag, options) || [],
        findNearestInRadius: (originX, originY, radius, filterTag, options) => this.game.colliderSystem?.findNearestInRadius(originX, originY, radius, filterTag, options) || null,
        separateByTag: (entity, filterTag, minDist, strength) => this.game.colliderSystem?.separateByTag(entity, filterTag, minDist, strength) || { x: 0, y: 0, count: 0 }
      },

      input: this.inputHandler.createFacade(contextParams),
      ui: this.uiHandler.createFacade(contextParams),
      notify: (message, source = 'Notification', type = 'log') => this.consoleHandler.notify(contextParams, message, source, type),
      signal: this.lifecycleHandler.createSignalFacade(contextParams),
      lifecycle: this.lifecycleHandler.createLifecycleFacade(contextParams),
      audio: this.audioHandler.createFacade(contextParams),
      storage: this.storageHandler.createFacade(contextParams),
      shape: this.shapeHandler.createFacade(contextParams),

      transition: {
        fade: (mode, duration, color, onComplete) => {
          const ts = this.game.transitionSystem;
          if (!ts) return;
          const dur = (duration !== undefined && !isNaN(Number(duration))) ? Math.max(0.0001, Number(duration)) : 1.0;
          if (mode === 'fade_out') {
            ts.fadeOut(dur, color, onComplete);
          } else if (mode === 'fade_in') {
            ts.fadeIn(dur, color, onComplete);
          } else if (mode === 'fade') {
            const half = dur / 2;
            ts.fadeOut(half, color, () => {
              ts.fadeIn(half, color, onComplete);
            });
          }
        }
      },

      camera: this.cameraHandler.createFacade(contextParams),
      asset: this.assetHandler.createFacade(contextParams),
      scene: this.sceneHandler.createFacade(contextParams),

      // Execution flow & lifecycle helpers
      onTick: (callback) => this.lifecycleHandler.onTick(contextParams, callback),
      triggerFlow: (portName) => this.lifecycleHandler.triggerFlow(contextParams, portName),
      onGameStart: (callback) => this.lifecycleHandler.onGameStart(contextParams, callback),
      onSceneStart: (callback) => this.lifecycleHandler.onSceneStart(contextParams, callback),
      onGamePause: (callback) => this.lifecycleHandler.onGamePause(contextParams, callback),
      onGameResume: (callback) => this.lifecycleHandler.onGameResume(contextParams, callback),
      onGameRestart: (callback) => this.lifecycleHandler.onGameRestart(contextParams, callback),
      onGameQuit: (callback) => this.lifecycleHandler.onGameQuit(contextParams, callback),
      onQuit: (callback) => this.lifecycleHandler.onQuit(contextParams, callback),
      isPaused: () => Boolean(this.game?.isPaused),

      // Scoped variable access
      getLocal: (key) => runner.getLocalVariable(key),
      setLocal: (key, val) => runner.setLocalVariable(key, val),
      getGlobal: (key) => {
        const val = this.game.variables?.getGlobal(key);
        if (val === undefined) {
          throw new Error(`[ContextSystem] Global variable '${key}' not found in registry (node: '${nodeName}')`);
        }
        return val;
      },
      setGlobal: (key, val) => {
        this.game.variables?.setGlobal(key, val);
      },
      getVariable: (key) => runner.getVariable(key),
      hasVariable: (key) => runner.hasVariable(key)
    };

    contextParams.context = execContext;
    return execContext;
  }
}

__exports.ScriptAssertionError = ScriptAssertionError;
__exports.getScriptContextMetadata = getScriptContextMetadata;
__exports.formatNotificationMessage = formatNotificationMessage;
__exports.default = ContextSystem;
};
// === Module: Script/EventManager.js ===
__reg.m["Script/EventManager.js"] = function(__require, __exports, __module) {
// Central publish-subscribe signal bus for engine systems and gameplay events
class EventManager {
    constructor() {
        this.listeners = new Map();
        this.globalDefinitions = null;
    }

    on(eventName, callback) {
        if (!this.listeners.has(eventName)) {
            this.listeners.set(eventName, []);
        }
        this.listeners.get(eventName).push(callback);
    }

    once(eventName, callback) {
        const wrapper = (...args) => {
            this.off(eventName, wrapper);
            callback(...args);
        };
        this.on(eventName, wrapper);
    }

    off(eventName, callback) {
        if (!this.listeners.has(eventName)) return;
        
        const callbacks = this.listeners.get(eventName);
        const index = callbacks.indexOf(callback);
        if (index > -1) {
            callbacks.splice(index, 1);
        }
    }

    // Dispatches an event to subscribed listeners with error boundaries
    emit(eventName, ...args) {
        if (!this.listeners.has(eventName)) return;

        const callbacks = [...this.listeners.get(eventName)];
        callbacks.forEach(callback => {
            try {
                callback(...args);
            } catch (err) {
                console.error(`[EventManager] Error executing '${eventName}':`, err);
            }
        });
    }

    registerGlobalDefinitions(eventsArray) {
        this.globalDefinitions = eventsArray; 
    }
    
    clearAll() {
        this.listeners.clear();
    }
}

__exports.default = EventManager;
};
// === Module: Script/ScriptRunner.js ===
__reg.m["Script/ScriptRunner.js"] = function(__require, __exports, __module) {
const { applyModifiers, interpolateScopedVariables } = __require("Script/ValueModifier.js");
const { ScriptAssertionError } = __require("Script/ContextSystem.js");
const __imp_0 = __require("Util/LupisPackageHelper.js"); const LupisPackageHelper = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const { formatScriptPrefix } = __require("Util/ScriptContextUtils.js");

// Visual script graph executor managing flow propagation, data resolution, and node lifecycles
class ScriptRunner {
    constructor(game, scriptData, ownerEntity = null) {
        this.game = game;
        this.data = scriptData || {};
        this.owner = ownerEntity;
        this.scriptId = this.data.id || 'anonymous_script';

        this.nodeMap = new Map();
        if (Array.isArray(this.data.nodes)) {
            this.data.nodes.forEach(node => this.nodeMap.set(node.id, node));
        }

        this.edges = Array.isArray(this.data.edges) ? this.data.edges : [];
        this.localVariables = new Map();
        this.nameToIdMap = new Map();

        // Flow and data adjacency indices for O(1) traversal
        this.flowIndex = new Map();
        this.dataIndex = new Map();

        this._compiledFunctions = new Map();
        this._registeredEvents = [];
        this._customTickListeners = new Map();
        this._execInTickListeners = new Map();
        this._edgeDelays = [];
        this._edgeCooldowns = new Map();
        this._nodeStates = new Map();
        this.nodeOutputs = new Map();
        this._onNeedsUpdateChange = null;
        this._inTickList = false;

        this._buildAdjacencyIndices();
        this._initVariables();
        this._compileAllNodes();
    }

    _isExecutionEdge(edge) {
        const targetNode = this.nodeMap.get(edge.target);
        const targetPort = targetNode?.inputs?.find(p => p.id === edge.targetHandle);
        if (targetPort) {
            return String(targetPort.dataType || '').toLowerCase() === 'execution';
        }
        const sourceNode = this.nodeMap.get(edge.source);
        const sourcePort = sourceNode?.outputs?.find(p => p.id === edge.sourceHandle);
        if (sourcePort) {
            return String(sourcePort.dataType || '').toLowerCase() === 'execution';
        }
        return edge.targetHandle === 'execIn';
    }

    _buildAdjacencyIndices() {
        this.flowIndex.clear();
        this.dataIndex.clear();

        // Data input ports remain single-wire (last incoming edge wins); execution inputs allow fan-in
        const lastDataInputEdge = new Map();
        this.edges.forEach((edge, idx) => {
            if (!this._isExecutionEdge(edge)) {
                lastDataInputEdge.set(`${edge.target}:${edge.targetHandle}`, idx);
            }
        });

        this.edges.forEach((edge, idx) => {
            const dataKey = `${edge.target}:${edge.targetHandle}`;
            const isExec = this._isExecutionEdge(edge);
            if (!isExec && lastDataInputEdge.get(dataKey) !== idx) {
                return;
            }

            const flowKey = `${edge.source}:${edge.sourceHandle}`;
            if (!this.flowIndex.has(flowKey)) {
                this.flowIndex.set(flowKey, []);
            }
            this.flowIndex.get(flowKey).push({
                edgeId: edge.id,
                targetNodeId: edge.target,
                targetPortId: edge.targetHandle,
                modifier: edge.modifier || null
            });

            this.dataIndex.set(dataKey, {
                sourceNodeId: edge.source,
                sourcePortId: edge.sourceHandle,
                modifier: edge.modifier || null
            });
        });
    }

    getNodeState(nodeId) {
        if (!this._nodeStates.has(nodeId)) {
            this._nodeStates.set(nodeId, {});
        }
        return this._nodeStates.get(nodeId);
    }

    _isScriptActive() {
        if (this.owner && this.owner._isDestroyed) return false;
        if (!this.owner) return true;

        if (this.owner.components && this.owner.components.ScriptController) {
            const scriptData = this.owner.components.ScriptController.data;
            const scriptInstance = scriptData ? scriptData.find(s => s.assetId === this.data.id) : undefined;
            if (scriptInstance && scriptInstance.active === false) {
                return false;
            }
        }
        return true;
    }

    _initVariables() {
        this.localVariables.clear();
        this.nameToIdMap.clear();

        const source = this.data.variables || this.data.localVariables || [];
        source.forEach(v => {
            if (!v.name || !v.id) return;

            let val = v.defaultValue;
            if (Array.isArray(val)) {
                val = [...val];
            } else if (val !== null && typeof val === 'object') {
                val = { ...val };
            }

            this.nameToIdMap.set(v.name, v.id);
            this.localVariables.set(v.id, val);
        });
    }

    _compileAllNodes() {
        this._compiledFunctions.clear();

        this.nodeMap.forEach((node, nodeId) => {
            let rawCode = node.code !== undefined ? node.code : (node.data ? node.data.code : undefined);
            if (rawCode === undefined) {
                const encodedCode = node._c !== undefined ? node._c : (node.data ? node.data._c : undefined);
                if (typeof encodedCode === 'string' && encodedCode.length > 0) {
                    rawCode = LupisPackageHelper.decodeObfuscatedCode(encodedCode);
                }
            }
            if (!rawCode || typeof rawCode !== 'string') return;

            try {
                const fn = new Function('inputs', 'outputs', 'context', 'node', rawCode + '\nreturn outputs;');
                this._compiledFunctions.set(nodeId, fn);
            } catch (err) {
                const meta = this.getContextMetadata(node);
                const errMsg = err?.message || String(err);
                const formattedMessage = `${meta.prefix} Syntax error: ${errMsg}`;

                if (this.game && this.game.events) {
                    this.game.events.emit('console:error', {
                        type: 'error',
                        time: Date.now(),
                        message: formattedMessage,
                        source: 'ScriptRunner',
                        context: {
                            scene: meta.scene,
                            entityScriptId: meta.entityScriptId,
                            script: meta.script,
                            node: meta.node
                        }
                    });
                }
                console.error(`[ScriptRunner] Syntax error in node '${meta.node}' (script: '${this.scriptId}'):`, err);
            }
        });
    }

    // Resolves diagnostic breadcrumb metadata for logging
    getContextMetadata(node) {
        const sceneName = this.game?.sceneSystem?.getCurrentSceneScriptId?.() || 
                          this.game?.sceneSystem?.getCurrentSceneName?.() || 
                          this.game?.world?.currentSceneScriptId || 
                          this.game?.world?.currentScene?.scriptId || 
                          this.game?.sceneSystem?.getCurrentSceneId?.() || 
                          'Scene';
        const entityScriptId = this.owner 
            ? (this.owner.scriptId || this.owner.id || 'Entity') 
            : 'Global';
        const scriptName = this.data?.scriptId || 
                           this.game?.world?.scripts?.[this.scriptId]?.scriptId || 
                           this.data?.title || 
                           this.scriptId || 
                           'Script';
        const nodeName = node ? (
            node.settings?.headerTitle || 
            node.data?.settings?.headerTitle || 
            node.title || 
            node.name ||
            node.label || 
            node.type || 
            node.id || 
            'Node'
        ) : 'Node';

        return {
            scene: sceneName,
            entityScriptId: String(entityScriptId),
            script: scriptName,
            node: nodeName,
            prefix: formatScriptPrefix(entityScriptId, scriptName)
        };
    }

    getLocalVariable(key) {
        if (!key) {
            throw new Error(`[ScriptRunner] Local variable key cannot be empty (script: '${this.scriptId}').`);
        }
        const id = this.localVariables.has(key) ? key : this.nameToIdMap.get(key);
        if (!id || !this.localVariables.has(id)) {
            throw new Error(`[ScriptRunner] Local variable '${key}' is not registered in script schema (script: '${this.scriptId}').`);
        }
        return this.localVariables.get(id);
    }

    setLocalVariable(key, value) {
        if (!key) {
            throw new Error(`[ScriptRunner] Local variable key cannot be empty (script: '${this.scriptId}').`);
        }
        const id = this.localVariables.has(key) ? key : this.nameToIdMap.get(key);
        if (!id || !this.localVariables.has(id)) {
            throw new Error(`[ScriptRunner] Local variable '${key}' is not registered in script schema (script: '${this.scriptId}').`);
        }
        this.localVariables.set(id, value);
    }

    hasLocalVariable(key) {
        if (!key) return false;
        return this.localVariables.has(key) || this.nameToIdMap.has(key);
    }

    hasVariable(key) {
        if (!key) return false;
        if (this.hasLocalVariable(key)) return true;
        if (this.game && this.game.variables && typeof this.game.variables.hasGlobal === 'function') {
            return this.game.variables.hasGlobal(key);
        }
        return false;
    }

    getVariable(key) {
        if (!key) return null;
        if (this.hasLocalVariable(key)) {
            return this.getLocalVariable(key);
        }
        if (this.game && this.game.variables && typeof this.game.variables.hasGlobal === 'function') {
            if (this.game.variables.hasGlobal(key)) {
                return this.game.variables.getGlobal(key);
            }
        }
        return null;
    }

    // Evaluates all root event entry-point nodes and configured execIn triggers
    start() {
        if (!this._isScriptActive()) return;

        this._flowDepth = 0;
        this._flowStepsInFrame = 0;

        if (this._execInTickListeners) {
            this._execInTickListeners.clear();
        }
        this._edgeDelays = [];
        if (this._edgeCooldowns) {
            this._edgeCooldowns.clear();
        }

        this._deferredSceneStarts = [];
        this._isStarting = true;
        try {
            this.nodeMap.forEach(node => {
                const role = node.role || (node.inputs?.some(i => i.dataType === 'execution') ? 'action' : (node.outputs?.some(o => o.dataType === 'execution') ? 'event' : 'pure'));
                if (role === 'event') {
                    this._executeNodeLogic(node, null);
                    return;
                }
                this._registerExecInTrigger(node);
            });
        } finally {
            this._isStarting = false;
        }

        const pendingStarts = this._deferredSceneStarts;
        this._deferredSceneStarts = [];
        for (let i = 0; i < pendingStarts.length; i++) {
            pendingStarts[i]();
        }
    }

    _resolveEdgeDuration(modifier) {
        if (modifier?.durationMode === 'variable') {
            if (!modifier.durationVariableId) return 0;
            const raw = Number(this.getVariable(modifier.durationVariableId));
            return Number.isFinite(raw) && raw > 0 ? raw : 0;
        }
        const raw = Number(modifier?.duration);
        return Number.isFinite(raw) && raw > 0 ? raw : 0;
    }

    _resolveModifierVariable = (varId) => this.getVariable(varId);

    _resolveScopedVariable = (scope, varName) => {
        if (!varName) return { found: false };
        if (scope === 'local') {
            return this.hasLocalVariable(varName)
                ? { found: true, value: this.getLocalVariable(varName) }
                : { found: false };
        }
        if (scope === 'global') {
            return this.game?.variables?.hasGlobal?.(varName)
                ? { found: true, value: this.game.variables.getGlobal(varName) }
                : { found: false };
        }
        return { found: false };
    };

    _shouldInterpolatePort(port) {
        const type = String(port?.dataType || '').toLowerCase();
        return type === 'string' || type === 'text' || type === 'any' || type === '';
    }

    _resolveExecInSignal(node) {
        const mode = node.data?.valueModes?.execInSignal || 'input';
        let signal;
        if (mode === 'variable') {
            const boundVar = node.data?.variableBindings?.execInSignal;
            if (!boundVar) return '';
            const rawVar = this.getVariable(boundVar);
            const modifier = node.data?.variableModifiers?.execInSignal;
            signal = applyModifiers(rawVar, modifier, this._resolveModifierVariable, this._resolveScopedVariable);
        } else {
            signal = node.data?.execInSignal ?? '';
        }
        if (typeof signal === 'string' && signal.includes('{')) {
            return interpolateScopedVariables(signal, this._resolveScopedVariable);
        }
        return signal;
    }

    needsUpdate() {
        return Boolean(
            (this._customTickListeners && this._customTickListeners.size > 0) ||
            (this._execInTickListeners && this._execInTickListeners.size > 0) ||
            (this._edgeDelays && this._edgeDelays.length > 0) ||
            (this._edgeCooldowns && this._edgeCooldowns.size > 0)
        );
    }

    _markNeedsUpdate() {
        if (!this._inTickList && typeof this._onNeedsUpdateChange === 'function') {
            this._onNeedsUpdateChange(this);
        }
    }

    _registerExecInTrigger(node) {
        const hasExecIn = node.inputs?.some(
            p => p.id === 'execIn' && String(p.dataType || '').toLowerCase() === 'execution'
        );
        if (!hasExecIn) return;
        const mode = node.data?.execInMode || 'wire';
        if (this.dataIndex.has(`${node.id}:execIn`)) {
            if (mode !== 'wire') {
                const meta = this.getContextMetadata(node);
                const warnMsg = `${meta.prefix} Node '${meta.node}' has both an incoming 'execIn' wire and execInMode '${mode}'. Auto-trigger '${mode}' is ignored.`;
                if (this.game?.events) {
                    this.game.events.emit('console:warn', {
                        type: 'warn',
                        time: Date.now(),
                        message: warnMsg,
                        source: 'ScriptRunner',
                        context: {
                            scene: meta.scene,
                            entityScriptId: meta.entityScriptId,
                            script: meta.script,
                            node: meta.node
                        }
                    });
                }
                console.warn(`[ScriptRunner Warning] ${warnMsg}`);
            }
            return;
        }

        if (mode === 'wire') return;

        if (mode === 'onTick') {
            this._execInTickListeners.set(node.id, () => {
                this._executeNodeLogic(node, 'execIn');
            });
            this._markNeedsUpdate();
            return;
        }

        if (mode === 'onSceneStart') {
            const handler = () => {
                if (this._isScriptActive()) {
                    this._executeNodeLogic(node, 'execIn');
                }
            };
            if (this.game?.sceneSystem?.hasSceneStarted) {
                if (this._isStarting && Array.isArray(this._deferredSceneStarts)) {
                    this._deferredSceneStarts.push(handler);
                } else {
                    handler();
                }
            } else {
                this.game?.events?.once('scene:start', handler);
                this._registeredEvents.push({ eventName: 'scene:start', callback: handler });
            }
            return;
        }

        if (mode === 'onSignal') {
            const signalName = String(this._resolveExecInSignal(node) ?? '').trim();
            if (!signalName) return;
            const handler = () => {
                if (this._isScriptActive()) {
                    this._executeNodeLogic(node, 'execIn');
                }
            };
            this.game?.events?.on(signalName, handler);
            this._registeredEvents.push({ eventName: signalName, callback: handler });
        }
    }

    _evaluateEdgeCondition(modifier) {
        if (!modifier?.variableId) return false;
        const left = this.getVariable(modifier.variableId);
        let right = modifier.value;
        if (modifier.valueMode === 'variable') {
            if (!modifier.valueVariableId) return false;
            right = this.getVariable(modifier.valueVariableId);
        }
        const op = modifier.operator || '==';

        if (typeof left === 'boolean' || typeof right === 'boolean') {
            const toBool = (v) => (v === true || v === 'true' ? true : (v === false || v === 'false' ? false : null));
            const lb = toBool(left);
            const rb = toBool(right);
            if (lb === null || rb === null) return op === '!=';
            if (op === '==') return lb === rb;
            if (op === '!=') return lb !== rb;
            return false;
        }

        switch (op) {
            case '==': return left == right;
            case '!=': return left != right;
            case '>':  return Number(left) > Number(right);
            case '<':  return Number(left) < Number(right);
            case '>=': return Number(left) >= Number(right);
            case '<=': return Number(left) <= Number(right);
            default:   return false;
        }
    }

    _reportNodeError(nodeId, err) {
        if (err instanceof ScriptAssertionError || err?.name === 'ScriptAssertionError') {
            return;
        }
        const node = this.nodeMap.get(nodeId);
        const meta = this.getContextMetadata(node || { id: nodeId });
        const errMsg = err?.message || String(err);
        const formattedMessage = `${meta.prefix} ${errMsg}`;

        if (this.game && this.game.events) {
            this.game.events.emit('console:error', {
                type: 'error',
                time: Date.now(),
                message: formattedMessage,
                source: 'ScriptRunner',
                context: {
                    scene: meta.scene,
                    entityScriptId: meta.entityScriptId,
                    script: meta.script,
                    node: meta.node
                }
            });
        }
        console.error(`[ScriptRunner Update Error] Node '${meta.node}' (script: '${this.scriptId}'):`, err);
    }

    _runTickListeners(listeners, dt) {
        if (!listeners) return;
        listeners.forEach((callback, nodeId) => {
            try {
                callback(dt);
            } catch (err) {
                this._reportNodeError(nodeId, err);
            }
        });
    }

    _updateEdgeTimers(dt) {
        const delta = Number(dt) || 0;

        if (this._edgeCooldowns && this._edgeCooldowns.size > 0) {
            this._edgeCooldowns.forEach((remaining, edgeId) => {
                const next = remaining - delta;
                if (next <= 0) {
                    this._edgeCooldowns.delete(edgeId);
                } else {
                    this._edgeCooldowns.set(edgeId, next);
                }
            });
        }

        if (this._edgeDelays && this._edgeDelays.length > 0) {
            const ready = [];
            const pending = [];
            for (let i = 0; i < this._edgeDelays.length; i++) {
                const entry = this._edgeDelays[i];
                entry.remaining -= delta;
                if (entry.remaining <= 0) {
                    ready.push(entry);
                } else {
                    pending.push(entry);
                }
            }
            this._edgeDelays = pending;

            for (let i = 0; i < ready.length; i++) {
                const { targetNodeId, targetPortId } = ready[i];
                const targetNode = this.nodeMap.get(targetNodeId);
                if (!targetNode) continue;
                try {
                    this._executeNodeLogic(targetNode, targetPortId);
                } catch (err) {
                    this._reportNodeError(targetNodeId, err);
                }
            }
        }
    }

    // Executes frame-dependent tick listeners registered via context.onTick and execIn triggers
    update(dt) {
        if (!this._isScriptActive()) return;

        this._flowDepth = 0;
        this._flowStepsInFrame = 0;

        this._runTickListeners(this._customTickListeners, dt);
        this._runTickListeners(this._execInTickListeners, dt);
        this._updateEdgeTimers(dt);
    }

    // Resolves current input port values from wires, bound variables, or defaults
    getAllInputValues(node) {
        const rawInputs = {};
        const inputsList = node.inputs || [];

        for (let i = 0; i < inputsList.length; i++) {
            const port = inputsList[i];
            if (port.dataType === 'execution') continue;

            const portId = port.id;
            let val = undefined;

            if (port.source) {
                if (port.source.kind === 'edge') {
                    const edgeInfo = this.dataIndex.get(`${node.id}:${portId}`);
                    if (edgeInfo) {
                        const sourceNode = this.nodeMap.get(edgeInfo.sourceNodeId);
                        val = this._getNodeOutputValue(sourceNode, edgeInfo.sourcePortId);
                        const modifier = port.source.modifier || port.source.modifiers || edgeInfo.modifier;
                        if (modifier) {
                            val = applyModifiers(val, modifier, this._resolveModifierVariable, this._resolveScopedVariable);
                        }
                    }
                } else if (port.source.kind === 'literal') {
                    val = port.source.value;
                } else if (port.source.kind === 'variable') {
                    const rawVar = port.source.scope === 'global'
                        ? this.game.variables.getGlobal(port.source.variableId)
                        : this.getLocalVariable(port.source.variableId);
                    val = applyModifiers(rawVar, port.source.modifiers, this._resolveModifierVariable, this._resolveScopedVariable);
                }
            } else {
                const edgeInfo = this.dataIndex.get(`${node.id}:${portId}`);
                if (edgeInfo) {
                    const sourceNode = this.nodeMap.get(edgeInfo.sourceNodeId);
                    val = this._getNodeOutputValue(sourceNode, edgeInfo.sourcePortId);
                    if (edgeInfo.modifier) {
                        val = applyModifiers(val, edgeInfo.modifier, this._resolveModifierVariable, this._resolveScopedVariable);
                    }
                }

                if (val === undefined) {
                    const valueModes = node.data?.valueModes;
                    const mode = valueModes?.[portId] || 'input';

                    if (mode === 'variable') {
                        const boundVar = node.data?.variableBindings?.[portId];
                        if (boundVar) {
                            const rawVar = this.getVariable(boundVar);
                            const modifier = node.data?.variableModifiers?.[portId];
                            val = applyModifiers(rawVar, modifier, this._resolveModifierVariable, this._resolveScopedVariable);
                        }
                    }
                }

                if (val === undefined) {
                    const values = node.data?.values;
                    if (values && values[portId] !== undefined) {
                        val = values[portId];
                    } else if (port.defaultValue !== undefined) {
                        val = port.defaultValue;
                    }
                }
            }

            if (typeof val === 'string' && val.includes('{') && this._shouldInterpolatePort(port)) {
                val = interpolateScopedVariables(val, this._resolveScopedVariable);
            }

            rawInputs[portId] = val;
        }

        return rawInputs;
    }

    // Propagates execution flow to downstream nodes with cycle and step limits
    executeFlow(sourceNodeId, sourcePortName) {
        if (!this._isScriptActive()) return;

        if (typeof this._flowDepth !== 'number') this._flowDepth = 0;
        if (typeof this._flowStepsInFrame !== 'number') this._flowStepsInFrame = 0;

        const MAX_FLOW_DEPTH = 100;
        const MAX_FLOW_STEPS_PER_FRAME = 1000;

        if (this._flowDepth >= MAX_FLOW_DEPTH || this._flowStepsInFrame >= MAX_FLOW_STEPS_PER_FRAME) {
            const sourceNode = this.nodeMap.get(sourceNodeId);
            const meta = this.getContextMetadata(sourceNode || { id: sourceNodeId });
            const errorMsg = `Infinite loop or excessive execution detected at node '${meta.node}' (source port: '${sourcePortName}'). Recursion depth: ${this._flowDepth}, Steps: ${this._flowStepsInFrame}. Flow halted to prevent game freeze.`;

            if (this.game && this.game.events) {
                this.game.events.emit('console:error', {
                    type: 'error',
                    time: Date.now(),
                    message: `${meta.prefix} [Loop Protection] ${errorMsg}`,
                    source: 'ScriptRunner',
                    context: {
                        scene: meta.scene,
                        entityScriptId: meta.entityScriptId,
                        script: meta.script,
                        node: meta.node
                    }
                });
            }
            console.error(`[ScriptRunner Loop Protection] ${errorMsg}`);
            return;
        }

        const targets = this.flowIndex.get(`${sourceNodeId}:${sourcePortName}`);
        if (!targets || targets.length === 0) return;

        this._flowDepth++;
        this._flowStepsInFrame++;
        try {
            // Snapshot condition states before any target node mutates variables
            const conditionResults = new Array(targets.length);
            for (let i = 0; i < targets.length; i++) {
                const mod = targets[i].modifier;
                if (mod?.type === 'condition') {
                    conditionResults[i] = this._evaluateEdgeCondition(mod);
                }
            }

            for (let i = 0; i < targets.length; i++) {
                const { edgeId, targetNodeId, targetPortId, modifier } = targets[i];
                const modType = modifier?.type || 'none';

                if (modType === 'condition' && !conditionResults[i]) continue;

                if (modType === 'delay') {
                    const duration = this._resolveEdgeDuration(modifier);
                    if (duration > 0) {
                        this._edgeDelays.push({ edgeId, targetNodeId, targetPortId, remaining: duration });
                        this._markNeedsUpdate();
                        continue;
                    }
                }

                if (modType === 'cooldown') {
                    const duration = this._resolveEdgeDuration(modifier);
                    if ((this._edgeCooldowns.get(edgeId) || 0) > 0) continue;
                    if (duration > 0) {
                        this._edgeCooldowns.set(edgeId, duration);
                        this._markNeedsUpdate();
                    }
                }

                const targetNode = this.nodeMap.get(targetNodeId);
                if (targetNode) {
                    this._executeNodeLogic(targetNode, targetPortId);
                }
            }
        } finally {
            this._flowDepth--;
        }
    }

    _executeNodeLogic(node, inputPortId) {
        try {
            const compiledFn = this._compiledFunctions.get(node.id);
            if (typeof compiledFn !== 'function') {
                return;
            }

            const inputs = this.getAllInputValues(node);
            let outputs = this.nodeOutputs.get(node.id);
            if (!outputs) {
                outputs = {};
                this.nodeOutputs.set(node.id, outputs);
            }

            // Reset execution outputs before run
            const outputsList = node.outputs || [];
            for (let i = 0; i < outputsList.length; i++) {
                const port = outputsList[i];
                if (port.dataType === 'execution') {
                    outputs[port.id] = false;
                }
            }

            const context = this.game.contextSystem.createExecutionContext(this, node);

            compiledFn(inputs, outputs, context, node);

            for (let i = 0; i < outputsList.length; i++) {
                const port = outputsList[i];
                if (port.dataType === 'execution' && outputs[port.id] === true) {
                    outputs[port.id] = false;
                    this.executeFlow(node.id, port.id);
                }
            }
        } catch (err) {
            if (err instanceof ScriptAssertionError || err?.name === 'ScriptAssertionError') {
                return;
            }
            const meta = this.getContextMetadata(node);
            const errMsg = err?.message || String(err);
            const formattedMessage = `${meta.prefix} ${errMsg}`;

            if (this.game && this.game.events) {
                this.game.events.emit('console:error', {
                    type: 'error',
                    time: Date.now(),
                    message: formattedMessage,
                    source: 'ScriptRunner',
                    context: {
                        scene: meta.scene,
                        entityScriptId: meta.entityScriptId,
                        script: meta.script,
                        node: meta.node
                    }
                });
            }

            console.error(`[ScriptRunner Runtime Error] Node '${meta.node}' (script: '${this.scriptId}'):`, err);
            throw err;
        }
    }

    // Resolves output values; pure nodes evaluate lazily with cycle detection
    _getNodeOutputValue(sourceNode, outputPortId) {
        if (!sourceNode) return null;

        const role = sourceNode.role || (sourceNode.inputs?.some(i => i.dataType === 'execution') ? 'action' : (sourceNode.outputs?.some(o => o.dataType === 'execution') ? 'event' : 'pure'));

        if (role === 'pure') {
            if (!this._evaluatingPureNodes) this._evaluatingPureNodes = new Set();
            if (this._evaluatingPureNodes.has(sourceNode.id)) {
                throw new Error(`Cycle detected in pure blueprint node evaluation: node '${sourceNode.id}'`);
            }
            this._evaluatingPureNodes.add(sourceNode.id);
            try {
                const compiledFn = this._compiledFunctions.get(sourceNode.id);
                if (typeof compiledFn !== 'function') {
                    return null;
                }
                const inputs = this.getAllInputValues(sourceNode);
                const outputs = {};
                const context = this.game?.contextSystem ? this.game.contextSystem.createExecutionContext(this, sourceNode) : {};
                try {
                    compiledFn(inputs, outputs, context, sourceNode);
                    this.nodeOutputs.set(sourceNode.id, { ...outputs });
                    if (outputs[outputPortId] !== undefined) {
                        return outputs[outputPortId];
                    }
                } catch (err) {
                    if (err instanceof ScriptAssertionError || err?.name === 'ScriptAssertionError') {
                        return null;
                    }
                    const meta = this.getContextMetadata(sourceNode);
                    const errMsg = err?.message || String(err);
                    const formattedMessage = `${meta.prefix} ${errMsg}`;

                    if (this.game && this.game.events) {
                        this.game.events.emit('console:error', {
                            type: 'error',
                            time: Date.now(),
                            message: formattedMessage,
                            source: 'ScriptRunner',
                            context: {
                                scene: meta.scene,
                                entityScriptId: meta.entityScriptId,
                                script: meta.script,
                                node: meta.node
                            }
                        });
                    }
                    throw err;
                }
            } finally {
                this._evaluatingPureNodes.delete(sourceNode.id);
            }
        }

        const cached = this.nodeOutputs.get(sourceNode.id);
        if (cached && cached[outputPortId] !== undefined) {
            return cached[outputPortId];
        }

        const values = sourceNode.data?.values;
        return (values && values[outputPortId] !== undefined) ? values[outputPortId] : null;
    }

    destroy() {
        this._registeredEvents.forEach(({ eventName, callback }) => {
            if (this.game && this.game.events) {
                this.game.events.off(eventName, callback);
            }
        });
        this._registeredEvents = [];
        if (this._customTickListeners) {
            this._customTickListeners.clear();
        }
        if (this._execInTickListeners) {
            this._execInTickListeners.clear();
        }
        this._edgeDelays = [];
        if (this._edgeCooldowns) {
            this._edgeCooldowns.clear();
        }
        this._compiledFunctions.clear();
        this.localVariables.clear();
        this.nameToIdMap.clear();
        this.nodeMap.clear();
        this.flowIndex.clear();
        this.dataIndex.clear();
        this._nodeStates.clear();
        this.nodeOutputs.clear();
    }
}

__exports.default = ScriptRunner;
};
// === Module: Script/ScriptSystem.js ===
__reg.m["Script/ScriptSystem.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("Script/ScriptRunner.js"); const ScriptRunner = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Renderer/Scene/RenderUtils.js"); const RenderUtils = __imp_1.default !== undefined ? __imp_1.default : __imp_1;

// Coordinates lifecycle, frame updates, and teardown of active script runner instances
class ScriptSystem {
    constructor(game) {
        this.game = game;
        this.runners = [];
        this.tickRunners = [];
        this._registerTickRunner = (runner) => {
            if (runner && !runner._inTickList) {
                runner._inTickList = true;
                this.tickRunners.push(runner);
            }
        };
    }

    add(scriptData, ownerEntity = null) {
        const runner = new ScriptRunner(this.game, scriptData, ownerEntity);
        runner._onNeedsUpdateChange = this._registerTickRunner;
        this.runners.push(runner);
        return runner;
    }

    startAll() {
        console.log(`[ScriptSystem] Starting ${this.runners.length} scripts...`);
        this.tickRunners.length = 0;
        for (let i = 0; i < this.runners.length; i++) {
            const runner = this.runners[i];
            runner._inTickList = false;
            runner._onNeedsUpdateChange = this._registerTickRunner;
            runner.start();
            if (runner.needsUpdate()) {
                this._registerTickRunner(runner);
            }
        }
    }

    // Updates active runners needing tick/timer evaluation; UI and runInPause scripts execute during pause
    update(dt) {
        for (let i = 0; i < this.runners.length; i++) {
            const runner = this.runners[i];
            if (runner) {
                runner._flowDepth = 0;
                runner._flowStepsInFrame = 0;
            }
        }

        const tickCount = this.tickRunners.length;
        if (tickCount === 0) return;

        const world = this.game.world;
        const isPaused = this.game.isPaused;
        let uiLayerIds = world?.uiLayerIds;
        if (!(uiLayerIds instanceof Set)) {
            uiLayerIds = new Set((world?.layersUI || []).map(l => l.id));
        }

        for (let i = this.tickRunners.length - 1; i >= 0; i--) {
            if (i >= this.tickRunners.length) continue;
            const runner = this.tickRunners[i];
            if (!runner || !runner.needsUpdate()) {
                if (runner) runner._inTickList = false;
                const last = this.tickRunners.length - 1;
                if (last >= 0) {
                    if (i !== last) this.tickRunners[i] = this.tickRunners[last];
                    this.tickRunners.length = last;
                }
                continue;
            }

            if (runner.owner && !RenderUtils.isEntityEffectivelyActive(runner.owner, world)) {
                continue;
            }

            const isUIEntity = runner.owner && (
                uiLayerIds.has(runner.owner.layerId) ||
                (typeof runner.owner.hasTag === 'function' ? runner.owner.hasTag('ui') : runner.owner.tag === 'ui')
            );

            if (!isPaused || isUIEntity || runner.runInPause) {
                runner.update(dt);
            }
        }
    }

    removeEntityScripts(entity) {
        if (!entity) return;

        this.runners = this.runners.filter(runner => {
            if (runner.owner === entity || (entity.id && runner.owner?.id === entity.id)) {
                runner._inTickList = false;
                if (typeof runner.destroy === 'function') {
                    runner.destroy();
                }
                return false;
            }
            return true;
        });

        for (let i = this.tickRunners.length - 1; i >= 0; i--) {
            if (i >= this.tickRunners.length) continue;
            const runner = this.tickRunners[i];
            if (!runner || runner.owner === entity || (entity.id && runner.owner?.id === entity.id)) {
                const last = this.tickRunners.length - 1;
                if (last >= 0) {
                    if (i !== last) this.tickRunners[i] = this.tickRunners[last];
                    this.tickRunners.length = last;
                }
            }
        }
    }
    
    clear() {
        for (let i = 0; i < this.runners.length; i++) {
            const runner = this.runners[i];
            runner._inTickList = false;
            if (typeof runner.destroy === 'function') {
                runner.destroy();
            }
        }
        this.runners = [];
        this.tickRunners = [];
        console.log("[ScriptSystem] Cleared all script runners.");
    }
}

__exports.default = ScriptSystem;
};
// === Module: Script/ValueModifier.js ===
__reg.m["Script/ValueModifier.js"] = function(__require, __exports, __module) {
const INLINE_VAR_TOKEN_RE = /\{([^{}]+)\}/g;
const SCOPED_VAR_EXPR_RE = /^(local|global)(?:[:.]|\(([^)]+)\))(.*)$/i;
const HAS_INLINE_VAR_RE = /\{\s*(local|global)(?:[:.]|\([^)]+\))/i;

function hasInlineVariableToken(value) {
  return typeof value === 'string' && HAS_INLINE_VAR_RE.test(value);
}

function resolveScopedPath(root, subPath) {
  if (!subPath) return root;
  const parts = subPath.replace(/\[(\d+)\]/g, '.$1').split('.').map(p => p.trim()).filter(Boolean);
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    if (cur === null || cur === undefined) return undefined;
    const key = parts[i];
    if (cur instanceof Map) {
      if (cur.has(key)) {
        cur = cur.get(key);
      } else {
        const numKey = Number(key);
        cur = cur.has(numKey) ? cur.get(numKey) : undefined;
      }
    } else if (typeof cur === 'object') {
      cur = cur[key];
    } else {
      return undefined;
    }
  }
  return cur;
}

function formatInlineValue(val) {
  if (val === undefined || val === null) return '';
  if (val instanceof Map) {
    try { return JSON.stringify(Object.fromEntries(val)); } catch (_) { return String(val); }
  }
  if (val instanceof Set) {
    try { return JSON.stringify(Array.from(val)); } catch (_) { return String(val); }
  }
  if (typeof val === 'object') {
    try { return JSON.stringify(val); } catch (_) { return String(val); }
  }
  return String(val);
}

// Replaces {local(...)}, {local:...}, {local....}, {global(...)}, {global:...}, {global....} inline
function interpolateScopedVariables(str, resolveScoped) {
  if (typeof str !== 'string' || !str.includes('{') || typeof resolveScoped !== 'function') {
    return str;
  }

  return str.replace(INLINE_VAR_TOKEN_RE, (match, rawExpr) => {
    const trimmed = rawExpr.trim();
    const scopeMatch = trimmed.match(SCOPED_VAR_EXPR_RE);
    if (!scopeMatch) return match;

    const scope = scopeMatch[1].toLowerCase();
    const combined = (scopeMatch[2] ? scopeMatch[2] + (scopeMatch[3] || '') : (scopeMatch[3] || ''))
      .replace(/^[:.]/, '')
      .trim();
    if (!combined) return match;

    const normalized = combined.replace(/\[(\d+)\]/g, '.$1');
    const dotIdx = normalized.indexOf('.');
    const rootVar = (dotIdx === -1 ? normalized : normalized.slice(0, dotIdx)).trim();
    const subPath = dotIdx === -1 ? '' : normalized.slice(dotIdx + 1).trim();
    if (!rootVar) return match;

    const resolved = resolveScoped(scope, rootVar);
    if (!resolved || !resolved.found) return match;

    const finalVal = subPath ? resolveScopedPath(resolved.value, subPath) : resolved.value;
    return formatInlineValue(finalVal);
  });
}

// Transforms an input value via arithmetic, string, logic, array, or template formatters
function applyModifier(rawVal, modifier, resolveVariable = null, resolveScoped = null) {
  if (!modifier) return rawVal;

  let val = rawVal;
  const modType = modifier.type;
  const modValue = (modifier.valueMode === 'variable' && modifier.valueVariableId && typeof resolveVariable === 'function')
    ? resolveVariable(modifier.valueVariableId)
    : modifier.value;

  if (modType && modType !== 'none') {
    switch (modType) {
      case 'add': {
        const numVal = Number(val);
        const numMod = Number(modValue);
        if (!isNaN(numVal) && !isNaN(numMod)) {
          val = numVal + numMod;
        } else {
          val = String(val ?? '') + String(modValue ?? '');
        }
        break;
      }
      case 'subtract':
        val = Number(val) - Number(modValue);
        break;
      case 'multiply':
        val = Number(val) * Number(modValue);
        break;
      case 'divide':
        val = Number(modValue) !== 0 ? Number(val) / Number(modValue) : 0;
        break;
      case 'invert':
        val = -Number(val);
        break;
      case 'abs':
        val = Math.abs(Number(val));
        break;
      case 'not':
        val = !val;
        break;
      case 'append':
        val = String(val ?? '') + String(modValue ?? '');
        break;
      case 'prepend':
        val = String(modValue ?? '') + String(val ?? '');
        break;
      case 'uppercase':
        val = String(val ?? '').toUpperCase();
        break;
      case 'lowercase':
        val = String(val ?? '').toLowerCase();
        break;
      case 'trim':
        val = String(val ?? '').trim();
        break;
      case 'at_index':
        val = val != null ? val[modValue] : undefined;
        break;
      case 'first':
        val = val != null ? val[0] : undefined;
        break;
      case 'last':
        val = val != null ? val[val.length - 1] : undefined;
        break;
      case 'random':
        val = (val != null && val.length > 0) ? val[Math.floor(Math.random() * val.length)] : undefined;
        break;
      case 'count':
        val = val != null ? val.length : 0;
        break;
      default:
        break;
    }
  }

  const format = modifier.format || modifier.customText;
  if (format && typeof format === 'string') {
    const strVal = String(val);
    val = format
      .replace(/\{value\.upper\}/g, strVal.toUpperCase())
      .replace(/\{value\.lower\}/g, strVal.toLowerCase())
      .replace(/\{value\}/g, strVal);
    if (typeof resolveScoped === 'function' && val.includes('{')) {
      val = interpolateScopedVariables(val, resolveScoped);
    }
  }

  return val;
}

// Sequentially applies an array or single modifier to an input value
function applyModifiers(rawVal, modifiers, resolveVariable = null, resolveScoped = null) {
  if (!modifiers) return rawVal;
  if (Array.isArray(modifiers)) {
    return modifiers.reduce((acc, mod) => applyModifier(acc, mod, resolveVariable, resolveScoped), rawVal);
  }
  return applyModifier(rawVal, modifiers, resolveVariable, resolveScoped);
}

__exports.default = {
  applyModifier,
  applyModifiers,
  hasInlineVariableToken,
  interpolateScopedVariables
};

__exports.hasInlineVariableToken = hasInlineVariableToken;
__exports.interpolateScopedVariables = interpolateScopedVariables;
__exports.applyModifier = applyModifier;
__exports.applyModifiers = applyModifiers;
};
// === Module: Script/VariableManager.js ===
__reg.m["Script/VariableManager.js"] = function(__require, __exports, __module) {
const { normalizeStorageType } = __require("Script/Context/StorageContextHandler.js");

// Manages project-wide global variables across scenes and caches script variable schemas
class VariableManager {
    constructor(game = null) {
        this.game = game;
        this.globals = new Map();
        this.nameToIdMap = new Map();
        this.scriptSchemas = new Map();
        this._initialGlobalsBackup = [];
        this._varDefsById = new Map();
    }

    _getStorage() {
        return this.game?.contextSystem?.storageHandler || null;
    }

    _getPersistKey(varId) {
        return `var:${varId}`;
    }

    _cloneDefault(def) {
        let val = def?.defaultValue;
        if (val !== null && typeof val === 'object') {
            val = JSON.parse(JSON.stringify(val));
        }
        return val;
    }

    initGlobals(globalVarsArray = []) {
        this._initialGlobalsBackup = Array.isArray(globalVarsArray)
            ? JSON.parse(JSON.stringify(globalVarsArray))
            : [];
        this.resetGlobals();
    }

    resetGlobals() {
        this.globals.clear();
        this.nameToIdMap.clear();
        this._varDefsById.clear();

        const storage = this._getStorage();

        if (Array.isArray(this._initialGlobalsBackup)) {
            this._initialGlobalsBackup.forEach(v => {
                if (!v.name || !v.id) return;

                let val = this._cloneDefault(v);

                if (v.persist && storage) {
                    val = storage.get(this._getPersistKey(v.id), normalizeStorageType(v.type), val);
                }

                this._varDefsById.set(v.id, v);
                this.nameToIdMap.set(v.name, v.id);
                this.globals.set(v.id, val);
            });
        }
    }

    getGlobalsSnapshot() {
        const snapshot = {};
        for (const [id, val] of this.globals.entries()) {
            snapshot[id] = val;
        }
        return snapshot;
    }

    getGlobal(varNameOrId) {
        if (!varNameOrId) {
            throw new Error('[VariableManager] Global variable identifier cannot be empty.');
        }
        const id = this.globals.has(varNameOrId) ? varNameOrId : this.nameToIdMap.get(varNameOrId);
        if (!id || !this.globals.has(id)) {
            throw new Error(`[VariableManager] Global variable '${varNameOrId}' is not registered in Global Schema.`);
        }

        return this.globals.get(id);
    }

    setGlobal(varNameOrId, value) {
        if (!varNameOrId) {
            throw new Error('[VariableManager] Global variable identifier cannot be empty.');
        }
        const id = this.globals.has(varNameOrId) ? varNameOrId : this.nameToIdMap.get(varNameOrId);
        if (!id || !this.globals.has(id)) {
            throw new Error(`[VariableManager] Global variable '${varNameOrId}' is not registered in Global Schema.`);
        }

        this.globals.set(id, value);

        const def = this._varDefsById.get(id);
        const storage = this._getStorage();
        if (def?.persist && storage) {
            storage.set(this._getPersistKey(id), value);
        }

        this.game?.events?.emit('variable:globalChanged', {
            id,
            name: def?.name || id,
            value,
            persist: Boolean(def?.persist)
        });
    }

    resetPersistedGlobal(varNameOrId = null) {
        const storage = this._getStorage();

        if (varNameOrId) {
            const id = this.globals.has(varNameOrId) ? varNameOrId : this.nameToIdMap.get(varNameOrId);
            if (!id || !this.globals.has(id)) {
                return false;
            }
            const def = this._varDefsById.get(id);
            if (storage) {
                storage.remove(this._getPersistKey(id));
            }
            const val = this._cloneDefault(def);
            this.globals.set(id, val);
            this.game?.events?.emit('variable:globalChanged', {
                id,
                name: def?.name || id,
                value: val,
                persist: Boolean(def?.persist)
            });
            return true;
        }

        for (const [id, def] of this._varDefsById.entries()) {
            if (!def?.persist) continue;
            if (storage) {
                storage.remove(this._getPersistKey(id));
            }
            const val = this._cloneDefault(def);
            this.globals.set(id, val);
            this.game?.events?.emit('variable:globalChanged', {
                id,
                name: def?.name || id,
                value: val,
                persist: true
            });
        }
        return true;
    }

    hasGlobal(varNameOrId) {
        if (!varNameOrId) return false;
        return this.globals.has(varNameOrId) || this.nameToIdMap.has(varNameOrId);
    }

    registerScriptSchema(scriptId, variablesArray = []) {
        const schema = new Map();
        (variablesArray || []).forEach(v => {
            if (v.name && v.id) {
                schema.set(v.name, {
                    id: v.id,
                    type: v.type,
                    defaultValue: v.defaultValue
                });
            }
        });
        
        this.scriptSchemas.set(scriptId, schema);
    }

    getScriptSchema(scriptId) {
        return this.scriptSchemas.get(scriptId);
    }
}

__exports.default = VariableManager;
};
// === Module: Script/Context/AssertContextHandler.js ===
__reg.m["Script/Context/AssertContextHandler.js"] = function(__require, __exports, __module) {
// Subsystem handler providing contract assertions and fail-fast invariant checks for script nodes
class AssertContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createFacade({ failAssert }) {
    return {
      isTrue: (condition, message = 'Assertion failed: expected value to be true') => {
        if (!condition) failAssert(message);
        return true;
      },

      isFalse: (condition, message = 'Assertion failed: expected value to be false') => {
        if (condition) failAssert(message);
        return true;
      },

      exists: (value, message = 'Assertion failed: value does not exist (null or undefined)') => {
        if (value === null || value === undefined) failAssert(message);
        return value;
      },

      hasComponent: (entity, componentName, message) => {
        if (!entity || !entity.components || !entity.components[componentName]) {
          const fallbackMsg = `Assertion failed: entity does not have component '${componentName}'`;
          failAssert(message || fallbackMsg);
        }
        return entity.components[componentName];
      },

      isNumber: (value, message = 'Assertion failed: expected value to be a valid number') => {
        const num = Number(value);
        if (value === '' || value === null || value === undefined || Number.isNaN(num)) {
          failAssert(message);
        }
        return num;
      },

      isString: (value, message = 'Assertion failed: expected value to be a string') => {
        if (typeof value !== 'string') failAssert(message);
        return value;
      },

      isBoolean: (value, message = 'Assertion failed: expected value to be a boolean') => {
        if (typeof value !== 'boolean') failAssert(message);
        return value;
      },

      isObject: (value, message = 'Assertion failed: expected value to be an object') => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) failAssert(message);
        return value;
      },

      isArray: (value, message = 'Assertion failed: expected value to be an array') => {
        if (!Array.isArray(value)) failAssert(message);
        return value;
      },

      inRange: (value, min, max, message) => {
        const num = Number(value);
        if (Number.isNaN(num) || num < min || num > max) {
          const fallbackMsg = `Assertion failed: expected ${value} to be between ${min} and ${max}`;
          failAssert(message || fallbackMsg);
        }
        return num;
      },

      fail: (message = 'Assertion failed') => {
        failAssert(message);
      }
    };
  }
}

__exports.AssertContextHandler = AssertContextHandler;
};
// === Module: Script/Context/AssetContextHandler.js ===
__reg.m["Script/Context/AssetContextHandler.js"] = function(__require, __exports, __module) {
// Subsystem handler providing asset resolution and identifier lookup for script nodes
class AssetContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  // Searches asset registry by UUID, scriptId, or slugified name
  getAsset(idOrScriptId) {
    if (!idOrScriptId) return null;
    const world = this.game?.world;
    if (world && typeof world.getAsset === 'function') {
      return world.getAsset(idOrScriptId);
    }
    const search = String(idOrScriptId).trim();
    const searchLower = search.toLowerCase();
    const searchSlug = searchLower.replace(/\s+/g, '_');
    if (world?.assetMap?.[search]) return world.assetMap[search];
    const list = world?.assetList || [];
    return list.find(a => 
      a.id === search || 
      (a.scriptId && (a.scriptId.toLowerCase() === searchLower || a.scriptId.toLowerCase() === searchSlug))
    ) || null;
  }

  // Resolves a human-readable scriptId or reference into its canonical asset UUID
  resolveId(idOrScriptId) {
    if (!idOrScriptId) return null;
    const world = this.game?.world;
    if (world && typeof world.resolveAssetId === 'function') {
      return world.resolveAssetId(idOrScriptId);
    }
    const found = world?.assetMap?.[idOrScriptId];
    if (found && found.id) return found.id;
    const matched = this.getAsset(idOrScriptId);
    return matched ? matched.id : idOrScriptId;
  }

  createFacade() {
    return {
      get: (idOrScriptId) => this.getAsset(idOrScriptId),
      resolveId: (idOrScriptId) => this.resolveId(idOrScriptId)
    };
  }
}

__exports.AssetContextHandler = AssetContextHandler;
};
// === Module: Script/Context/AudioContextHandler.js ===
__reg.m["Script/Context/AudioContextHandler.js"] = function(__require, __exports, __module) {
// Subsystem handler providing audio playback, spatial audio dispatch, and mixer channel control
class AudioContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createFacade({ runner }) {
    const audioSystem = this.game?.audioSystem;
    const entitySystem = this.game?.entitySystem;

    const resolveTarget = (targetEntityOrId) => {
      if (!targetEntityOrId || targetEntityOrId === 'self') {
        return runner.owner?.id;
      }
      if (typeof targetEntityOrId === 'object' && targetEntityOrId !== null) {
        return targetEntityOrId.id;
      }
      if (typeof targetEntityOrId === 'string') {
        const ent = entitySystem?.getEntity(targetEntityOrId, runner.owner);
        if (ent) return ent.id;
      }
      return targetEntityOrId;
    };

    return {
      // Plays audio attached to an entity or as a global one-shot sound
      play: (targetEntityOrAssetId, options = null) => {
        if (!audioSystem) return null;
        if (!targetEntityOrAssetId || targetEntityOrAssetId === 'self') {
          const ent = runner.owner;
          if (ent && ent.components?.Audio) {
            return audioSystem.play(ent, options);
          }
        }
        if (typeof targetEntityOrAssetId === 'object' && targetEntityOrAssetId !== null) {
          if (targetEntityOrAssetId.components?.Audio) {
            return audioSystem.play(targetEntityOrAssetId, options);
          }
        }
        if (typeof targetEntityOrAssetId === 'string') {
          const ent = entitySystem?.getEntity(targetEntityOrAssetId, runner.owner);
          if (ent && ent.components?.Audio) {
            return audioSystem.play(ent, options);
          }
        }
        return audioSystem.playSound(targetEntityOrAssetId, options || {});
      },

      playAt: (targetEntityOrAssetId, when, options = {}) => {
        if (!audioSystem) return null;
        const opts = { ...options, when };
        if (!targetEntityOrAssetId || targetEntityOrAssetId === 'self') {
          const ent = runner.owner;
          if (ent && ent.components?.Audio) {
            return audioSystem.play(ent, opts);
          }
        }
        if (typeof targetEntityOrAssetId === 'object' && targetEntityOrAssetId !== null) {
          if (targetEntityOrAssetId.components?.Audio) {
            return audioSystem.play(targetEntityOrAssetId, opts);
          }
        }
        if (typeof targetEntityOrAssetId === 'string') {
          const ent = entitySystem?.getEntity(targetEntityOrAssetId, runner.owner);
          if (ent && ent.components?.Audio) {
            return audioSystem.play(ent, opts);
          }
        }
        return audioSystem.playSound(targetEntityOrAssetId, opts);
      },

      stop: (targetEntityOrId) => {
        if (!audioSystem) return;
        return audioSystem.stop(resolveTarget(targetEntityOrId));
      },

      pause: (targetEntityOrId) => audioSystem?.pause(resolveTarget(targetEntityOrId)) ?? false,
      resume: (targetEntityOrId) => audioSystem?.resume(resolveTarget(targetEntityOrId)) ?? null,
      seek: (targetEntityOrId, timeSec) => audioSystem?.seek(resolveTarget(targetEntityOrId), timeSec) ?? false,

      getCurrentTime: () => audioSystem?.getCurrentTime() ?? 0,
      getPlaybackPosition: (targetEntityOrId) => audioSystem?.getPlaybackPosition(resolveTarget(targetEntityOrId)) ?? 0,
      getDuration: (targetEntityOrId) => audioSystem?.getDuration(resolveTarget(targetEntityOrId)) ?? 0,

      stopAll: () => audioSystem?.stopAll(),

      setVolume: (type, volume) => audioSystem?.setVolume(type, volume),
      getVolume: (type) => audioSystem?.getVolume(type),

      setMasterVolume: (volume) => audioSystem?.setMasterVolume(volume),
      getMasterVolume: () => audioSystem?.getMasterVolume(),

      setBackgroundVolume: (volume) => audioSystem?.setBackgroundVolume(volume),
      getBackgroundVolume: () => audioSystem?.getBackgroundVolume(),

      setSfxVolume: (volume) => audioSystem?.setSfxVolume(volume),
      getSfxVolume: () => audioSystem?.getSfxVolume(),

      setVoiceVolume: (volume) => audioSystem?.setVoiceVolume(volume),
      getVoiceVolume: () => audioSystem?.getVoiceVolume(),

      setMute: (type, isMute) => audioSystem?.setMute(type, isMute),
      isMuted: (type) => audioSystem?.isMuted(type)
    };
  }
}

__exports.AudioContextHandler = AudioContextHandler;
};
// === Module: Script/Context/CameraContextHandler.js ===
__reg.m["Script/Context/CameraContextHandler.js"] = function(__require, __exports, __module) {
// Subsystem handler providing viewport camera manipulation, tracking, zoom, and coordinate snapping
class CameraContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createFacade() {
    const game = this.game;
    const camera = game?.camera;

    return {
      // Smoothly follows a target entity with lerp and offset
      follow: (targetEntity, speed, offset = { x: 0, y: 0 }) => {
        const effectiveSpeed = (typeof speed === 'number' && !isNaN(speed)) ? speed : (camera?.defaultLerp ?? camera?.lerp ?? 0.1);
        camera?.setTarget(targetEntity, effectiveSpeed, offset, game?.world, game?.renderer?.gl?.canvas);
      },

      stopFollow: () => {
        camera?.clearTarget();
      },

      setTarget: (targetEntity, speed, offset = { x: 0, y: 0 }) => {
        const effectiveSpeed = (typeof speed === 'number' && !isNaN(speed)) ? speed : (camera?.defaultLerp ?? camera?.lerp ?? 0.1);
        camera?.setTarget(targetEntity, effectiveSpeed, offset, game?.world, game?.renderer?.gl?.canvas);
      },

      clearTarget: () => {
        camera?.clearTarget();
      },

      snapTo(x, y) {
        camera?.snapTo(x, y);
      },

      setTransform: (x, y, scale, speed) => {
        camera?.snapTo(x, y);
        if (scale !== undefined && typeof scale === 'number' && !isNaN(scale) && scale > 0 && camera) camera.scale = scale;
        if (speed !== undefined && typeof speed === 'number' && !isNaN(speed) && camera) {
          const clamped = Math.max(0, Math.min(1, speed));
          camera.lerp = clamped;
          camera.defaultLerp = clamped;
        }
      },

      getInfo: () => ({
        x: camera?.x || 0,
        y: camera?.y || 0,
        scale: camera?.scale ?? 1,
        smoothSpeed: camera?.lerp ?? 0.1,
        targetEntity: camera?.target?.scriptId || '',
        hasTarget: Boolean(camera?.target)
      }),

      get x() { return camera?.x; },
      set x(val) { if (camera && typeof val === 'number' && !isNaN(val)) camera.x = val; },

      get y() { return camera?.y; },
      set y(val) { if (camera && typeof val === 'number' && !isNaN(val)) camera.y = val; },

      get scale() { return camera?.scale; },
      set scale(val) { if (camera && typeof val === 'number' && !isNaN(val) && val > 0) camera.scale = val; },

      get lerp() { return camera?.lerp; },
      set lerp(val) {
        if (camera && typeof val === 'number' && !isNaN(val)) {
          const clamped = Math.max(0, Math.min(1, val));
          camera.lerp = clamped;
          camera.defaultLerp = clamped;
        }
      },

      get target() { return camera?.target; }
    };
  }
}

__exports.CameraContextHandler = CameraContextHandler;
};
// === Module: Script/Context/ConsoleContextHandler.js ===
__reg.m["Script/Context/ConsoleContextHandler.js"] = function(__require, __exports, __module) {
const { formatNotificationMessage } = __require("Util/ScriptContextUtils.js");

// Subsystem handler providing diagnostic logging and notifications for script nodes
class ConsoleContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  _emitLog(meta, level, args) {
    const rawMessage = args.map(a => (typeof a === 'object' && a !== null ? JSON.stringify(a) : String(a))).join(' ');
    const message = `${meta.prefix} ${rawMessage}`;
    const eventName = `console:${level}`;
    this.game?.events?.emit(eventName, {
      type: level,
      time: Date.now(),
      message,
      source: 'Script',
      context: {
        scene: meta.scene,
        entityScriptId: meta.entityScriptId,
        script: meta.script,
        node: meta.node
      }
    });
  }

  notify({ nodeMeta }, message, source = 'Notification', type = 'log') {
    const rawMessage = formatNotificationMessage(message);
    const formattedMessage = `${nodeMeta.prefix} ${rawMessage}`;
    const eventType = type === 'error' ? 'console:error' : (type === 'warn' ? 'console:warn' : 'console:log');

    this.game?.events?.emit(eventType, {
      type: type || 'log',
      time: Date.now(),
      message: formattedMessage,
      source: source || 'Notification',
      context: {
        scene: nodeMeta.scene,
        entityScriptId: nodeMeta.entityScriptId,
        script: nodeMeta.script,
        node: nodeMeta.node
      }
    });
  }

  createFacade({ nodeMeta }) {
    return {
      log: (...args) => this._emitLog(nodeMeta, 'log', args),
      warn: (...args) => this._emitLog(nodeMeta, 'warn', args),
      error: (...args) => this._emitLog(nodeMeta, 'error', args)
    };
  }
}

__exports.ConsoleContextHandler = ConsoleContextHandler;
};
// === Module: Script/Context/EntityContextHandler.js ===
__reg.m["Script/Context/EntityContextHandler.js"] = function(__require, __exports, __module) {
// Subsystem handler providing entity queries, hierarchy traversal, tag filtering, and lifecycle operations
class EntityContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createFacade({ runner, node, nodeName }) {
    const entitySystem = this.game?.entitySystem;
    const world = this.game?.world;

    return {
      // Resolves an entity by reference, UUID, scriptId, or 'self'
      get: (targetId) => {
        if (!targetId || targetId === 'self') {
          if (!runner.owner) {
            throw new Error(`[ContextSystem] Owner entity does not exist for 'self' target (node: '${nodeName}', type: '${node?.type || 'unknown'}')`);
          }
          return runner.owner;
        }
        if (typeof targetId === 'object' && targetId !== null) {
          return targetId;
        }
        if (entitySystem && typeof entitySystem.getEntity === 'function') {
          return entitySystem.getEntity(targetId, runner.owner);
        }
        const searchKey = String(targetId).trim();
        const searchLower = searchKey.toLowerCase();
        const searchSlug = searchLower.replace(/\s+/g, '_');
        const entities = world?.entities || [];
        return entities.find(e => 
          e.id === searchKey || 
          (e.scriptId && (e.scriptId.toLowerCase() === searchLower || e.scriptId.toLowerCase() === searchSlug))
        ) || null;
      },

      destroy: (entity) => {
        if (!entity) return;
        let targetEntity = entity;
        if (typeof entity === 'string') {
          if (entity === 'self') {
            targetEntity = runner.owner;
          } else if (entitySystem && typeof entitySystem.getEntity === 'function') {
            targetEntity = entitySystem.getEntity(entity, runner.owner);
          } else {
            const searchKey = String(entity).trim();
            const searchLower = searchKey.toLowerCase();
            const searchSlug = searchLower.replace(/\s+/g, '_');
            const entities = world?.entities || [];
            targetEntity = entities.find(e => 
              e.id === searchKey || 
              (e.scriptId && (e.scriptId.toLowerCase() === searchLower || e.scriptId.toLowerCase() === searchSlug))
            ) || null;
          }
        }
        if (!targetEntity) return;
        if (entitySystem && typeof entitySystem.destroyEntity === 'function') {
          entitySystem.destroyEntity(targetEntity);
        }
      },

      destroyByTag: (tag) => {
        if (!tag) return 0;
        if (entitySystem && typeof entitySystem.destroyEntitiesByTag === 'function') {
          return entitySystem.destroyEntitiesByTag(tag);
        }
        if (entitySystem && typeof entitySystem.destroyByTag === 'function') {
          return entitySystem.destroyByTag(tag);
        }
        const targetTag = String(tag).trim().toLowerCase();
        const entities = world?.entities || [];
        const matches = entities.filter(e => {
          if (typeof e.hasTag === 'function') return e.hasTag(targetTag);
          if (Array.isArray(e.tags)) return e.tags.some(t => String(t).trim().toLowerCase() === targetTag);
          return String(e.tag || '').trim().toLowerCase() === targetTag;
        });
        let count = 0;
        for (const ent of matches) {
          if (!ent._isDestroyed && entitySystem && typeof entitySystem.destroyEntity === 'function') {
            entitySystem.destroyEntity(ent);
            count++;
          }
        }
        return count;
      },

      clone: (entity) => {
        return entitySystem && typeof entitySystem.cloneEntity === 'function' ? entitySystem.cloneEntity(entity) : null;
      },

      getParent: (entity) => {
        if (entitySystem && typeof entitySystem.getParent === 'function') {
          return entitySystem.getParent(entity);
        }
        if (!entity || !entity.parentId) return null;
        const entities = world?.entities || [];
        return entities.find(e => e.id === entity.parentId) || null;
      },

      getChildren: (entity) => {
        if (entitySystem && typeof entitySystem.getChildren === 'function') {
          return entitySystem.getChildren(entity);
        }
        if (!entity) return [];
        const entities = world?.entities || [];
        return entities.filter(e => e.parentId === entity.id);
      },

      getChildByName: (entity, childName) => {
        if (!entity || !childName) return null;
        const entities = world?.entities || [];
        let parentEnt = entity;
        if (typeof entity === 'string') {
          parentEnt = (entitySystem && typeof entitySystem.getEntity === 'function')
            ? entitySystem.getEntity(entity, runner.owner)
            : entities.find(e => e.id === entity || e.scriptId === entity);
        }
        if (!parentEnt) return null;
        const children = (entitySystem && typeof entitySystem.getChildren === 'function')
          ? entitySystem.getChildren(parentEnt)
          : entities.filter(e => e.parentId === parentEnt.id);
        const search = String(childName).trim().toLowerCase();
        return children.find(c => {
          const sId = String(c.scriptId || '').toLowerCase();
          return sId === search || sId.startsWith(search + '_');
        }) || null;
      },

      getRoot: (entity) => {
        if (entitySystem && typeof entitySystem.getRoot === 'function') {
          return entitySystem.getRoot(entity);
        }
        if (!entity) return null;
        let current = entity;
        const entities = world?.entities || [];
        while (current && current.parentId) {
          const parent = entities.find(e => e.id === current.parentId);
          if (!parent) break;
          current = parent;
        }
        return current;
      },

      // Finds the nearest entity matching a tag using squared distance
      findClosestByTag: (tag, fromXOrEntity, optFromY) => {
        if (entitySystem && typeof entitySystem.findClosestByTag === 'function') {
          return entitySystem.findClosestByTag(tag, fromXOrEntity, optFromY);
        }
        const entities = world?.entities || [];
        let originX = 0;
        let originY = 0;
        let excludeId = null;

        if (typeof fromXOrEntity === 'object' && fromXOrEntity !== null) {
          excludeId = fromXOrEntity.id;
          const t = fromXOrEntity.components?.Transform || fromXOrEntity.components?.UITransform;
          originX = t ? (t.x || 0) : 0;
          originY = t ? (t.y || 0) : 0;
        } else {
          originX = Number(fromXOrEntity) || 0;
          originY = Number(optFromY) || 0;
        }

        let closest = null;
        let minDistanceSq = Infinity;

        const targetTag = String(tag || '').trim().toLowerCase();
        if (!targetTag) return null;

        for (const other of entities) {
          if (other.active === false || other._isDestroyed) continue;
          if (excludeId && other.id === excludeId) continue;
          const match = typeof other.hasTag === 'function'
            ? other.hasTag(targetTag)
            : (Array.isArray(other.tags)
                ? other.tags.some(t => String(t).trim().toLowerCase() === targetTag)
                : String(other.tag || other.components?.Tags?.value || '').trim().toLowerCase() === targetTag);
          if (match) {
            const t = other.components?.Transform || other.components?.UITransform;
            const ox = t ? (t.x || 0) : 0;
            const oy = t ? (t.y || 0) : 0;
            const dx = ox - originX;
            const dy = oy - originY;
            const distSq = dx * dx + dy * dy;
            if (distSq < minDistanceSq) {
              minDistanceSq = distSq;
              closest = other;
            }
          }
        }
        return closest;
      },

      getAll: () => {
        const entities = world?.entities || [];
        return entities.filter(e => !e._isDestroyed && e.active !== false);
      },

      getAllByTag: (tag) => {
        if (entitySystem && typeof entitySystem.getAllByTag === 'function') {
          return entitySystem.getAllByTag(tag);
        }
        const targetTag = String(tag || '').trim().toLowerCase();
        if (!targetTag) return [];
        const entities = world?.entities || [];
        return entities.filter(e => {
          if (e.active === false || e._isDestroyed) return false;
          if (typeof e.hasTag === 'function') return e.hasTag(targetTag);
          if (Array.isArray(e.tags)) return e.tags.some(t => String(t).trim().toLowerCase() === targetTag);
          const otherTag = e.tag || e.components?.Tags?.value;
          return String(otherTag || '').trim().toLowerCase() === targetTag;
        });
      },

      countByTag: (tag) => {
        if (!tag) return 0;
        if (entitySystem && typeof entitySystem.getAllByTag === 'function') {
          return entitySystem.getAllByTag(tag).length;
        }
        const targetTag = String(tag).trim().toLowerCase();
        const entities = world?.entities || [];
        return entities.filter(e => {
          if (e.active === false || e._isDestroyed) return false;
          if (typeof e.hasTag === 'function') return e.hasTag(targetTag);
          if (Array.isArray(e.tags)) return e.tags.some(t => String(t).trim().toLowerCase() === targetTag);
          const otherTag = e.tag || e.components?.Tags?.value;
          return String(otherTag || '').trim().toLowerCase() === targetTag;
        }).length;
      },

      findByName: (name) => {
        if (entitySystem && typeof entitySystem.findByName === 'function') {
          return entitySystem.findByName(name);
        }
        const searchLower = String(name).trim().toLowerCase();
        const searchSlug = searchLower.replace(/\s+/g, '_');
        const entities = world?.entities || [];
        return entities.find(e => 
          (e.scriptId && (e.scriptId.toLowerCase() === searchLower || e.scriptId.toLowerCase() === searchSlug)) || 
          e.id === name
        ) || null;
      },

      findByScriptId: (scriptId) => {
        if (entitySystem && typeof entitySystem.findByScriptId === 'function') {
          return entitySystem.findByScriptId(scriptId);
        }
        const searchLower = String(scriptId).trim().toLowerCase();
        const searchSlug = searchLower.replace(/\s+/g, '_');
        const entities = world?.entities || [];
        return entities.find(e => 
          (e.scriptId && (e.scriptId.toLowerCase() === searchLower || e.scriptId.toLowerCase() === searchSlug))
        ) || null;
      }
    };
  }
}

__exports.EntityContextHandler = EntityContextHandler;
};
// === Module: Script/Context/InputContextHandler.js ===
__reg.m["Script/Context/InputContextHandler.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("System/PointerRaycast.js"); const PointerRaycast = __imp_0.default !== undefined ? __imp_0.default : __imp_0;

// Subsystem handler unifying hardware input modalities and pointer raycasting for script nodes
class InputContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createFacade({ runner }) {
    const game = this.game;

    return {
      getPointer: (targetEntity = null) => {
        return game.input ? game.input.getPointer(targetEntity || runner.owner) : null;
      },

      getPointerWorld: (targetEntity = null) => {
        if (!game.input) return null;
        if (typeof game.input.getPointerWorld === 'function') {
          return game.input.getPointerWorld(targetEntity || runner.owner);
        }
        return null;
      },

      get pointer() {
        return this.getPointer();
      },

      getMouse: (targetEntity = null) => {
        return game.input ? (typeof game.input.getMouse === 'function' ? game.input.getMouse(targetEntity || runner.owner) : game.input.mouse) : null;
      },

      get mouse() {
        return this.getMouse();
      },

      getTouches: (targetEntity = null) => {
        return game.input && typeof game.input.getTouches === 'function'
          ? game.input.getTouches(targetEntity || runner.owner)
          : [];
      },

      claimTouch: (id, owner) => {
        return game.input && typeof game.input.claimTouch === 'function'
          ? game.input.claimTouch(id, owner)
          : false;
      },

      releaseTouch: (id, owner = null) => {
        if (game.input && typeof game.input.releaseTouch === 'function') {
          game.input.releaseTouch(id, owner);
        }
      },

      isTouchClaimed: (id, exceptOwner = null) => {
        return game.input && typeof game.input.isTouchClaimed === 'function'
          ? game.input.isTouchClaimed(id, exceptOwner)
          : false;
      },

      keyboard: {
        isDown: (key) => {
          return game.input?.keyboard ? game.input.keyboard.isDown(key, runner.owner) : false;
        },

        isPressed: (key) => {
          return game.input?.keyboard ? game.input.keyboard.isPressed(key, runner.owner) : false;
        },

        isReleased: (key) => {
          return game.input?.keyboard ? game.input.keyboard.isReleased(key, runner.owner) : false;
        },

        getPressTime: (key) => {
          return game.input?.keyboard && typeof game.input.keyboard.getPressTime === 'function'
            ? game.input.keyboard.getPressTime(key)
            : null;
        },

        getReleaseTime: (key) => {
          return game.input?.keyboard && typeof game.input.keyboard.getReleaseTime === 'function'
            ? game.input.keyboard.getReleaseTime(key)
            : null;
        },

        get raw() {
          return game.input?.keyboard || null;
        }
      },

      raycast: {
        getTopEntity: () => (game.pointerRaycast ? game.pointerRaycast.getTopEntityUnderPointer(game) : PointerRaycast.getTopEntityUnderPointer(game)),
        getGlobalTransform: (entity) => PointerRaycast._getGlobalTransform(entity, game.world)
      },

      isPointerOver: (entity, useRaycast = true) => {
        const raycast = game.pointerRaycast || PointerRaycast;
        return raycast && typeof raycast.isPointerOver === 'function'
          ? raycast.isPointerOver(game, entity, useRaycast)
          : false;
      }
    };
  }
}

__exports.InputContextHandler = InputContextHandler;
};
// === Module: Script/Context/LayerContextHandler.js ===
__reg.m["Script/Context/LayerContextHandler.js"] = function(__require, __exports, __module) {
// Subsystem handler providing display layer management, input freezing, and runtime layer reset
class LayerContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createFacade({ runner }) {
    const layerSystem = this.game?.layerSystem;

    return {
      get: (layerId) => {
        return layerSystem ? layerSystem.getLayer(layerId, runner.owner) : null;
      },

      // Freezes or unfreezes user input on a specific layer
      freezeInput: (layerId, active = true, type = 'all') => {
        return layerSystem ? layerSystem.freezeInput(layerId, active, type, runner.owner) : false;
      },

      isInputFrozen: (layerId, type = 'all') => {
        return layerSystem ? layerSystem.isInputFrozen(layerId, type, runner.owner) : false;
      },

      destroy: (layerId, destroyEntities = true) => {
        return layerSystem ? layerSystem.destroyLayer(layerId, destroyEntities, runner.owner) : false;
      },

      // Resets a layer back to its original scene template definition
      reset: (sceneName = 'self', layerName = null) => {
        return this.game?.sceneSystem ? Boolean(this.game.sceneSystem.resetLayer(sceneName, layerName || runner?.owner?.layerId)) : false;
      }
    };
  }
}

__exports.LayerContextHandler = LayerContextHandler;
};
// === Module: Script/Context/LifecycleContextHandler.js ===
__reg.m["Script/Context/LifecycleContextHandler.js"] = function(__require, __exports, __module) {
// Subsystem handler providing game lifecycle hooks, global signal event bus, and flow control
class LifecycleContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createLifecycleFacade() {
    const game = this.game;

    return {
      pause: () => game?.pauseGame(),
      resume: () => game?.resumeGame(),
      restart: () => game?.restartGame(),
      quit: () => game?.quitGame(),
      isPaused: () => Boolean(game?.isPaused),
      changeScreen: (mode) => game?.changeScreen(mode),
      setScreenMode: (mode) => game?.changeScreen(mode)
    };
  }

  // Cross-entity signal bus facade with auto-unsubscription on script destroy
  createSignalFacade({ runner }) {
    const game = this.game;

    return {
      emit: (signalName, data) => {
        game?.events?.emit(signalName, data);
      },

      on: (signalName, callback) => {
        game?.events?.on(signalName, callback);
        runner._registeredEvents.push({ eventName: signalName, callback });
      }
    };
  }

  onTick({ runner, node }, callback) {
    if (!runner._customTickListeners) {
      runner._customTickListeners = new Map();
    }
    runner._customTickListeners.set(node.id, callback);
    runner._markNeedsUpdate?.();
  }

  // Manually activates an execution output pin on this node
  triggerFlow({ runner, node }, portName) {
    const nodeOutputs = runner.nodeOutputs.get(node.id);
    if (nodeOutputs && nodeOutputs[portName] === true) {
      nodeOutputs[portName] = false;
    }
    runner.executeFlow(node.id, portName);
  }

  onGameStart({ runner }, callback) {
    const handler = () => {
      if (runner._isScriptActive()) callback();
    };

    if (this.game?.hasStarted) {
      handler();
    } else {
      this.game?.events?.once('game:start', handler);
      runner._registeredEvents.push({ eventName: 'game:start', callback: handler });
    }
  }

  onSceneStart({ runner }, callback) {
    const handler = (sceneName) => {
      if (runner._isScriptActive()) {
        callback(sceneName);
      }
    };

    if (this.game?.sceneSystem?.hasSceneStarted) {
      const currentScene = this.game.sceneSystem.getCurrentSceneScriptId?.() || '';
      if (runner._isStarting && Array.isArray(runner._deferredSceneStarts)) {
        runner._deferredSceneStarts.push(() => handler(currentScene));
      } else {
        handler(currentScene);
      }
    } else {
      this.game?.events?.once('scene:start', handler);
      runner._registeredEvents.push({ eventName: 'scene:start', callback: handler });
    }
  }

  onGamePause({ runner }, callback) {
    const handler = () => {
      if (runner._isScriptActive()) callback();
    };
    this.game?.events?.on('game:pause', handler);
    runner._registeredEvents.push({ eventName: 'game:pause', callback: handler });
  }

  onGameResume({ runner }, callback) {
    const handler = () => {
      if (runner._isScriptActive()) callback();
    };
    this.game?.events?.on('game:resume', handler);
    runner._registeredEvents.push({ eventName: 'game:resume', callback: handler });
  }

  onGameRestart({ runner }, callback) {
    const handler = () => {
      if (runner._isScriptActive()) callback();
    };
    this.game?.events?.on('game:restart', handler);
    runner._registeredEvents.push({ eventName: 'game:restart', callback: handler });
  }

  onGameQuit({ runner }, callback) {
    const handler = () => {
      if (runner._isScriptActive()) callback();
    };
    this.game?.events?.on('game:quit', handler);
    runner._registeredEvents.push({ eventName: 'game:quit', callback: handler });
  }

  onQuit({ runner }, callback) {
    this.onGameQuit({ runner }, callback);
  }
}

__exports.LifecycleContextHandler = LifecycleContextHandler;
};
// === Module: Script/Context/SceneContextHandler.js ===
__reg.m["Script/Context/SceneContextHandler.js"] = function(__require, __exports, __module) {
// Subsystem handler providing scene transitions, queries, layer injection, and reload operations
class SceneContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createFacade() {
    const sceneSystem = this.game?.sceneSystem;

    return {
      load: (sceneName) => sceneSystem?.queueLoadScene(sceneName),
      restart: () => sceneSystem?.restartScene(),
      getCurrentName: () => sceneSystem?.getCurrentSceneName(),
      getCurrentId: () => sceneSystem?.getCurrentSceneId(),
      getCurrentData: () => sceneSystem?.getCurrentScene(),
      getAllScenes: () => sceneSystem?.getAvailableScenes(),

      // Injects a layer and entities from a source scene into the active scene
      injectLayer: (sceneName, layerName = null, inheritState = true, targetLayer = 'self', targetScene = 'self') => {
        const inherit = inheritState !== false && inheritState !== 'false';
        return sceneSystem ? sceneSystem.injectLayer(sceneName, layerName, inherit, targetLayer, targetScene) : { success: false, isFirstLoad: false };
      },

      resetLayer: (sceneName = 'self', layerName = null) => {
        return sceneSystem ? Boolean(sceneSystem.resetLayer(sceneName, layerName)) : false;
      }
    };
  }
}

__exports.SceneContextHandler = SceneContextHandler;
};
// === Module: Script/Context/UIContextHandler.js ===
__reg.m["Script/Context/UIContextHandler.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("System/PointerRaycast.js"); const PointerRaycast = __imp_0.default !== undefined ? __imp_0.default : __imp_0;

// Subsystem handler providing UI transforms, hit testing, widgets, and layout management
class UIContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  // Evaluates whether a UI entity is active, visible, and unblocked by input freeze
  isEntityInteractable(entity, context = null) {
    if (!entity || entity._isDestroyed) return false;
    const game = this.game || context?.game;
    const world = game?.world || context?.runner?.world;

    if (world && typeof PointerRaycast._isEntityAndParentsActive === 'function') {
      if (!PointerRaycast._isEntityAndParentsActive(entity, world)) return false;
    } else {
      if (entity.active === false || entity.visible === false) return false;
    }

    if (game?.layerSystem && typeof game.layerSystem.isEntityInputFrozen === 'function') {
      if (game.layerSystem.isEntityInputFrozen(entity, 'pointer')) return false;
    }

    if (world && typeof PointerRaycast._findEntityLayer === 'function') {
      const layer = PointerRaycast._findEntityLayer(world, entity);
      if (layer) {
        if (layer.active === false || layer.visible === false) return false;
        if (game?.layerSystem && typeof game.layerSystem.isInputFrozen === 'function') {
          if (game.layerSystem.isInputFrozen(layer.id, 'pointer', entity)) return false;
        } else if (layer.freezeInput && (layer.freezeInputType === 'all' || layer.freezeInputType === 'pointer')) {
          return false;
        }
      }
    }

    return true;
  }

  // Computes cumulative global pixel coordinates for a UI entity matching RenderUtils anchor/pivot math
  getGlobalTransform(entity, context) {
    if (!entity) return { x: 0, y: 0 };
    const game = this.game;
    const uiSettings = (game.world && game.world.settings && game.world.settings.ui) || { width: 1920, height: 1080 };
    const activeUI = (uiSettings.scaleMode === 'expand' && game.world && game.world._uiViewport)
      ? game.world._uiViewport
      : uiSettings;
    const uiWidth = activeUI.width || 1920;
    const uiHeight = activeUI.height || 1080;

    const chain = [];
    let cur = entity;
    while (cur && chain.length < 32) {
      chain.push(cur);
      if (!cur.parentId) break;
      if (context && context.entity && typeof context.entity.get === 'function') {
        cur = context.entity.get(cur.parentId);
      } else if (game.world && game.world.entities) {
        cur = game.world.entities.find(e => e.id === cur.parentId || e.scriptId === cur.parentId) || null;
      } else {
        cur = null;
      }
    }

    let gx = 0;
    let gy = 0;
    let prevW = uiWidth;
    let prevH = uiHeight;
    let prevPivotX = 0;
    let prevPivotY = 0;

    for (let i = chain.length - 1; i >= 0; i--) {
      const node = chain[i];
      const t = node.components && (node.components.UITransform || node.components.Transform);
      if (!t) continue;

      const isUI = Boolean(node.components && node.components.UITransform);
      const lx = typeof t.x === 'number' ? t.x : 0;
      const ly = typeof t.y === 'number' ? t.y : 0;
      const w = typeof t.width === 'number' ? t.width : 0;
      const h = typeof t.height === 'number' ? t.height : 0;
      const pX = typeof t.pivotX === 'number' ? t.pivotX : 0.5;
      const pY = typeof t.pivotY === 'number' ? t.pivotY : 0.5;
      const aX = typeof t.anchorX === 'number' ? t.anchorX : 0.5;
      const aY = typeof t.anchorY === 'number' ? t.anchorY : 0.5;

      if (i === chain.length - 1) {
        gx = isUI ? (uiWidth * aX) + lx : lx;
        gy = isUI ? (uiHeight * aY) + ly : ly;
      } else if (isUI) {
        gx += prevW * (aX - prevPivotX) + w * (pX - aX) + lx;
        gy += prevH * (aY - prevPivotY) + h * (pY - aY) + ly;
      } else {
        gx += lx;
        gy += ly;
      }

      prevW = w;
      prevH = h;
      prevPivotX = pX;
      prevPivotY = pY;
    }

    return { x: gx, y: gy };
  }

  // Tests whether the pointer cursor is hovering inside an entity's UI bounding box
  isPointerOver(entity, padX = 0, padY = 0, context = null) {
    if (!entity) return false;
    if (!this.isEntityInteractable(entity, context)) return false;
    const game = this.game || context?.game;
    const input = (context && context.input) || (game && game.input);

    if (input && typeof input.isPointerOver === 'function') {
      try {
        if (input.isPointerOver(entity, true) || input.isPointerOver(entity, false)) return true;
        return false;
      } catch (err) {}
    }

    const pointer = input && typeof input.getPointer === 'function' ? (input.getPointer(entity) || input.getPointer()) : null;
    if (!pointer || typeof pointer.x !== 'number' || typeof pointer.y !== 'number') return false;

    const t = entity.components && (entity.components.UITransform || entity.components.Transform);
    if (!t) return false;

    const px = pointer.x;
    const py = pointer.y;
    const w = t.width || 40;
    const h = t.height || 40;
    const pX = typeof t.pivotX === 'number' ? t.pivotX : 0.5;
    const pY = typeof t.pivotY === 'number' ? t.pivotY : 0.5;
    const gt = this.getGlobalTransform(entity, context);
    const left = gt.x - (pX * w);
    const right = left + w;
    const top = gt.y - (pY * h);
    const bottom = top + h;

    return (px >= left - padX && px <= right + padX && py >= top - padY && py <= bottom + padY);
  }

  // Normalizes an audio bus name into canonical mixer channel keys
  resolveAudioBus(key) {
    const k = String(key || '').toLowerCase().trim();
    if (k === 'vocal' || k === 'voice') return 'voice';
    if (k === 'background' || k === 'bgm') return 'background';
    if (k === 'master') return 'master';
    if (k === 'sfx') return 'sfx';
    return k;
  }

  // Updates visual components of a UI slider widget based on volume value
  updateSliderVisual(s, volume, context) {
    if (!s || !s.tBar) return;

    const rawVol = Number(volume);
    const clampedVol = Math.max(0, Math.min(100, isNaN(rawVol) ? 0 : rawVol));
    s.currentVolume = clampedVol;
    const f = clampedVol / 100;

    const w = Math.max(0, s.baseW * f);
    s.tBar.width = w;
    s.tBar.x = s.baseX - (s.pivotX * s.baseW * (1 - f));

    if (s.shape) {
      s.shape.width = w;
    }
    if (s.sprite) {
      s.sprite.sourceX = s.baseSX;
      s.sprite.sourceWidth = Math.max(0, s.baseSW * f);
    }

    if (s.tHandler) {
      if (s.isChild) {
        s.tHandler.x = (s.baseX - (s.pivotX * s.baseW) + (f * s.baseW)) - s.tBar.x;
      } else {
        const localLeft = s.baseX - (s.pivotX * s.baseW);
        s.tHandler.x = localLeft + (f * s.baseW);
      }
    }

    let indicatorComp = s.indicatorTextComp;
    if (!indicatorComp && context && context.entity && typeof context.entity.get === 'function') {
      if (!s.indicatorEntity && s.indicatorName) {
        s.indicatorEntity = context.entity.get(s.indicatorName);
      }
      if (s.indicatorEntity) {
        if (s.indicatorEntity.components && s.indicatorEntity.components.TextRenderer) {
          indicatorComp = s.indicatorEntity.components.TextRenderer;
          s.indicatorTextComp = indicatorComp;
        } else if (s.indicatorEntity.children && Array.isArray(s.indicatorEntity.children)) {
          for (const childId of s.indicatorEntity.children) {
            const childEnt = context.entity.get(childId);
            if (childEnt && childEnt.components && childEnt.components.TextRenderer) {
              indicatorComp = childEnt.components.TextRenderer;
              s.indicatorTextComp = indicatorComp;
              break;
            }
          }
        }
      }
    }

    if (indicatorComp) {
      const rounded = Math.round(clampedVol);
      const template = (typeof s.format === 'string' && s.format) ? s.format : '{value}%';
      indicatorComp.value = template.replace('{value}', rounded);
    }
  }

  // Tests whether the pointer cursor is over the active bounding area of a slider track or knob
  isPointerOverSlider(s, px, py, context) {
    if (!s || !s.barEntity || !s.tBar) return false;

    if (!this.isEntityInteractable(s.barEntity, context) || (s.handlerEntity && !this.isEntityInteractable(s.handlerEntity, context))) {
      return false;
    }

    const input = (context && context.input) || (this.game && this.game.input);
    if (input && typeof input.isPointerOver === 'function') {
      try {
        if (handlerInteractable && s.handlerEntity && (input.isPointerOver(s.handlerEntity, true) || input.isPointerOver(s.handlerEntity, false))) {
          return true;
        }
        if (barInteractable && s.barEntity && (input.isPointerOver(s.barEntity, true) || input.isPointerOver(s.barEntity, false))) {
          return true;
        }
        return false;
      } catch (err) {}
    }

    const pointer = input && typeof input.getPointer === 'function' ? (input.getPointer(s.barEntity) || input.getPointer(s.handlerEntity) || input.getPointer()) : null;
    if (!pointer) return false;

    const left = s.screenLeft;
    const right = s.screenRight;
    const top = s.screenTop;
    const bottom = s.screenBottom;

    const padX = 20;
    const padY = Math.max(25, s.baseH);

    return (px >= left - padX && px <= right + padX && py >= top - padY && py <= bottom + padY);
  }

  // Processes multi-bus audio volume slider control set (master, voice, sfx, background)
  processVolumeSliders(stateOrParams, configOrCtx, inputsMaybe, outputsMaybe, contextMaybe) {
    const isDirect = (arguments.length <= 2 && typeof stateOrParams === 'object' && !inputsMaybe);
    const inputs = isDirect ? stateOrParams : (inputsMaybe || {});
    const context = isDirect ? configOrCtx : contextMaybe;
    const state = isDirect ? (context && context.state ? context.state : {}) : (stateOrParams || {});
    const configInput = isDirect ? (inputs && inputs.config ? inputs.config : false) : configOrCtx;
    const outputs = (!isDirect && outputsMaybe) ? outputsMaybe : {};

    const updateSliderVisual = (s, v) => this.updateSliderVisual(s, v, context);
    const isPointerOverSlider = (s, px, py) => this.isPointerOverSlider(s, px, py, context);

    let config = inputs.config;
    if (!config && configInput) {
      config = configInput;
    }
    if (typeof config === 'string') {
      try {
        config = JSON.parse(config);
      } catch (e) {
        config = false;
      }
    }

    const defaultConfig = {
      master: { bar: 'VolumeMasterBar', handler: 'VolumeMasterHandler', indicator: 'VolumeMasterIndicator' },
      vocal: { bar: 'VolumeVocalBar', handler: 'VolumeVocalHandler', indicator: 'VolumeVocalIndicator' },
      sfx: { bar: 'VolumeSFXBar', handler: 'VolumeSFXHandler', indicator: 'VolumeSFXIndicator' },
      background: { bar: 'VolumeBGMBar', handler: 'VolumeBGMHandler', indicator: 'VolumeBGMIndicator' }
    };

    let sliderMap = defaultConfig;
    if (config && typeof config === 'object') {
      sliderMap = config;
    }

    if (!state.sliders) {
      state.sliders = {};
    }

    if (!state.isInitialized || state.activeConfig !== config) {
      state.isInitialized = true;
      state.activeConfig = config;

      for (const existingKey of Object.keys(state.sliders)) {
        if (!sliderMap[existingKey]) {
          delete state.sliders[existingKey];
        }
      }

      for (const [key, item] of Object.entries(sliderMap)) {
        if (!item || typeof item !== 'object') continue;
        if (!item.bar || typeof item.bar !== 'string') continue;

        const barName = item.bar.trim();
        if (!barName) continue;

        let barEntity = false;
        if (context && context.entity && typeof context.entity.get === 'function') {
          barEntity = context.entity.get(barName);
        }
        if (!barEntity) {
          if (context && context.console && typeof context.console.warn === 'function') {
            context.console.warn('[VolumeSlider] Bar entity not found: ' + barName);
          }
          continue;
        }

        const tBar = barEntity.components && (barEntity.components.UITransform || barEntity.components.Transform);
        if (!tBar) continue;

        let handlerEntity = false;
        if (item.handler && typeof item.handler === 'string') {
          const handlerName = item.handler.trim();
          if (handlerName && context && context.entity && typeof context.entity.get === 'function') {
            handlerEntity = context.entity.get(handlerName);
          }
        }

        let indicatorEntity = false;
        let indicatorTextComp = false;
        let indicatorName = '';
        if (item.indicator && typeof item.indicator === 'string') {
          indicatorName = item.indicator.trim();
          if (indicatorName && context && context.entity && typeof context.entity.get === 'function') {
            indicatorEntity = context.entity.get(indicatorName);
          }
          if (indicatorEntity) {
            if (indicatorEntity.components && indicatorEntity.components.TextRenderer) {
              indicatorTextComp = indicatorEntity.components.TextRenderer;
            } else if (indicatorEntity.children && Array.isArray(indicatorEntity.children) && context && context.entity && typeof context.entity.get === 'function') {
              for (const childId of indicatorEntity.children) {
                const childEnt = context.entity.get(childId);
                if (childEnt && childEnt.components && childEnt.components.TextRenderer) {
                  indicatorTextComp = childEnt.components.TextRenderer;
                  break;
                }
              }
            }
          }
        }

        const tHandler = handlerEntity && handlerEntity.components ? (handlerEntity.components.UITransform || handlerEntity.components.Transform) : false;
        const sprite = barEntity.components ? barEntity.components.SpriteRenderer : false;
        const shape = barEntity.components ? barEntity.components.ShapeRenderer : false;
        const audioBus = this.resolveAudioBus(key);

        const isChild = Boolean(
          handlerEntity && barEntity && handlerEntity.parentId &&
          (handlerEntity.parentId === barEntity.id || handlerEntity.parentId === barEntity.scriptId)
        );
        const baseW = typeof tBar._baseWidth === 'number' ? tBar._baseWidth : (tBar.width || 100);
        const baseH = typeof tBar._baseHeight === 'number' ? tBar._baseHeight : (tBar.height || 100);
        const baseX = typeof tBar._baseX === 'number' ? tBar._baseX : (typeof tBar.x === 'number' ? tBar.x : 0);
        const baseY = typeof tBar._baseY === 'number' ? tBar._baseY : (typeof tBar.y === 'number' ? tBar.y : 0);
        tBar._baseWidth = baseW;
        tBar._baseHeight = baseH;
        tBar._baseX = baseX;
        tBar._baseY = baseY;

        const pivotX = typeof tBar.pivotX === 'number' ? tBar.pivotX : 0.5;
        const pivotY = typeof tBar.pivotY === 'number' ? tBar.pivotY : 0.5;
        const anchorX = typeof tBar.anchorX === 'number' ? tBar.anchorX : 0.5;
        const anchorY = typeof tBar.anchorY === 'number' ? tBar.anchorY : 0.5;

        let baseSX = 0;
        let baseSY = 0;
        let baseSW = baseW;
        let baseSH = baseH;

        if (sprite) {
          baseSX = typeof sprite._baseSourceX === 'number' ? sprite._baseSourceX : (typeof sprite.sourceX === 'number' ? sprite.sourceX : 0);
          baseSY = typeof sprite._baseSourceY === 'number' ? sprite._baseSourceY : (typeof sprite.sourceY === 'number' ? sprite.sourceY : 0);
          baseSW = typeof sprite._baseSourceWidth === 'number' ? sprite._baseSourceWidth : (sprite.sourceWidth || baseW);
          baseSH = typeof sprite._baseSourceHeight === 'number' ? sprite._baseSourceHeight : (sprite.sourceHeight || baseH);
          sprite._baseSourceX = baseSX;
          sprite._baseSourceY = baseSY;
          sprite._baseSourceWidth = baseSW;
          sprite._baseSourceHeight = baseSH;
        }

        if (shape) {
          const baseShapeW = typeof shape._baseWidth === 'number' ? shape._baseWidth : (shape.width || baseW);
          const baseShapeH = typeof shape._baseHeight === 'number' ? shape._baseHeight : (shape.height || baseH);
          shape._baseWidth = baseShapeW;
          shape._baseHeight = baseShapeH;
        }

        const prevBarX = tBar.x;
        tBar.x = baseX;
        const barGT = this.getGlobalTransform(barEntity, context);
        tBar.x = prevBarX;

        const screenLeft = barGT.x - (pivotX * baseW);
        const screenRight = screenLeft + baseW;
        const screenTop = barGT.y - (pivotY * baseH);
        const screenBottom = screenTop + baseH;

        state.sliders[key] = {
          key,
          barEntity,
          handlerEntity,
          indicatorEntity,
          indicatorTextComp,
          indicatorName,
          format: (typeof item.format === 'string') ? item.format : '{value}%',
          tBar,
          tHandler,
          sprite,
          shape,
          audioBus,
          isChild,
          baseW,
          baseH,
          baseX,
          baseY,
          pivotX,
          pivotY,
          anchorX,
          anchorY,
          baseSX,
          baseSY,
          baseSW,
          baseSH,
          screenLeft,
          screenRight,
          screenTop,
          screenBottom,
          currentVolume: 100
        };

        const s = state.sliders[key];
        let vol = false;
        let hasAudioVol = false;

        if (context && context.audio && typeof context.audio.getVolume === 'function') {
          const existingVol = context.audio.getVolume(audioBus);
          if (typeof existingVol === 'number' && !isNaN(existingVol)) {
            vol = existingVol;
            hasAudioVol = true;
          }
        }

        if (vol === false) {
          if (typeof item.volume === 'number' && !isNaN(item.volume)) {
            vol = item.volume;
          } else if (typeof item.volume === 'string' && item.volume.trim() && !isNaN(Number(item.volume))) {
            vol = Number(item.volume);
          } else {
            vol = 100;
          }
          if (context && context.audio && typeof context.audio.setVolume === 'function' && !hasAudioVol) {
            context.audio.setVolume(audioBus, vol);
          }
        }

        updateSliderVisual(s, vol);
        if (!hasAudioVol && context && context.audio && typeof context.audio.setVolume === 'function') {
          context.audio.setVolume(audioBus, vol);
        }

        outputs[key + 'Volume'] = vol;
        outputs.currentVolume = vol;
      }
    }

    const syncExternal = () => {
      if (!context || !context.audio || typeof context.audio.getVolume !== 'function') return;
      if (!state.sliders) return;

      for (const [key, s] of Object.entries(state.sliders)) {
        if (!s || !s.tBar) continue;
        if (state.activeDraggingKey === key) continue;

        const rawBusVol = context.audio.getVolume(s.audioBus);
        if (typeof rawBusVol !== 'number' || isNaN(rawBusVol)) continue;
        const busVol = Math.max(0, Math.min(100, Math.round(rawBusVol)));

        if (busVol !== s.currentVolume) {
          updateSliderVisual(s, busVol);
          outputs[key + 'Volume'] = busVol;
          outputs.currentVolume = busVol;
          outputs.changedChannel = key;
        }
      }
    };

    const processPointer = () => {
      const input = (context && context.input) || (this.game && this.game.input);

      if (state.activeDraggingKey) {
        const activeS = state.sliders ? state.sliders[state.activeDraggingKey] : null;
        if (!activeS || (!this.isEntityInteractable(activeS.barEntity, context) && (!activeS.handlerEntity || !this.isEntityInteractable(activeS.handlerEntity, context)))) {
          state.activeDraggingKey = false;
        }
      }

      const activeS = state.activeDraggingKey && state.sliders ? state.sliders[state.activeDraggingKey] : null;
      const targetEntity = activeS ? (activeS.barEntity || activeS.handlerEntity) : null;
      const pointer = input && typeof input.getPointer === 'function' ? (input.getPointer(targetEntity) || input.getPointer()) : false;
      const mouse = input ? (typeof input.getMouse === 'function' ? (input.getMouse(targetEntity) || input.mouse) : input.mouse) : false;
      const mouseIsDown = Boolean(mouse && (
        (typeof mouse.isDown === 'function' && (mouse.isDown(0) || mouse.isDown('left'))) ||
        (typeof mouse.isPressed === 'function' && mouse.isPressed('left'))
      ));
      const isDown = Boolean((pointer && pointer.down) || mouseIsDown);

      if (!isDown) {
        state.activeDraggingKey = false;
        return;
      }

      if (!pointer) return;
      const px = pointer.x;
      const py = pointer.y;
      if (typeof px !== 'number' || typeof py !== 'number') return;

      if (!state.activeDraggingKey) {
        for (const [key, s] of Object.entries(state.sliders)) {
          if (s && isPointerOverSlider(s, px, py)) {
            state.activeDraggingKey = key;
            break;
          }
        }
      }

      if (state.activeDraggingKey) {
        const s = state.sliders ? state.sliders[state.activeDraggingKey] : false;
        if (!s || !s.barEntity || !s.tBar || (!this.isEntityInteractable(s.barEntity, context) && (!s.handlerEntity || !this.isEntityInteractable(s.handlerEntity, context)))) {
          state.activeDraggingKey = false;
          return;
        }

        const left = s.screenLeft;
        const right = s.screenRight;

        const clampedX = Math.min(Math.max(px, left), right);
        const fill = s.baseW > 0 ? ((clampedX - left) / s.baseW) : 0;
        const newVolume = Math.round(fill * 100);

        if (newVolume !== s.currentVolume) {
          updateSliderVisual(s, newVolume);

          if (context.audio && typeof context.audio.setVolume === 'function') {
            context.audio.setVolume(s.audioBus, newVolume);
          }

          outputs.changedChannel = s.key;
          outputs.currentVolume = newVolume;
          outputs[s.key + 'Volume'] = newVolume;
          outputs.onChanged = true;
          if (typeof context.triggerFlow === 'function') {
            context.triggerFlow('onChanged');
          }
        }
      }
    };

    syncExternal();
    processPointer();

    if (!state.hasTickListener && typeof context.onTick === 'function') {
      state.hasTickListener = true;
      state.activeDraggingKey = false;

      context.onTick(() => {
        syncExternal();
        processPointer();
      });
    }

    outputs.execOut = true;
    const result = {
      execOut: true,
      onChanged: Boolean(outputs.onChanged),
      changedChannel: outputs.changedChannel || '',
      currentVolume: typeof outputs.currentVolume === 'number' ? outputs.currentVolume : 0,
      masterVolume: typeof outputs.masterVolume === 'number' ? outputs.masterVolume : 100,
      vocalVolume: typeof outputs.vocalVolume === 'number' ? outputs.vocalVolume : 100,
      sfxVolume: typeof outputs.sfxVolume === 'number' ? outputs.sfxVolume : 100,
      backgroundVolume: typeof outputs.backgroundVolume === 'number' ? outputs.backgroundVolume : 100
    };
    Object.assign(outputs, result);
    return result;
  }

  // Processes a single generic UI slider widget
  processAtomicSlider(stateOrParams, inputsOrContext, outputsMaybe, contextMaybe) {
    const isDirect = (arguments.length <= 2 && typeof stateOrParams === 'object' && !outputsMaybe && !contextMaybe);
    const inputs = isDirect ? stateOrParams : (inputsOrContext || {});
    const context = isDirect ? inputsOrContext : contextMaybe;
    const state = isDirect ? (context && context.state ? context.state : {}) : (stateOrParams || {});
    const outputs = (!isDirect && outputsMaybe) ? outputsMaybe : {};
    const barName = typeof inputs.barEntity === 'string' ? inputs.barEntity.trim() : '';
    const handlerName = typeof inputs.handlerEntity === 'string' ? inputs.handlerEntity.trim() : '';

    let barEnt = false;
    if (barName && context && context.entity && typeof context.entity.get === 'function') {
      barEnt = context.entity.get(barName);
    }

    let handlerEnt = false;
    if (handlerName && context && context.entity && typeof context.entity.get === 'function') {
      handlerEnt = context.entity.get(handlerName);
    }

    if (!barEnt) {
      if (barName && context && context.console && typeof context.console.warn === 'function') {
        context.console.warn('[AtomicSlider] Bar entity not found: ' + barName);
      }
      outputs.execOut = true;
      return;
    }

    const tBar = barEnt.components && (barEnt.components.UITransform || barEnt.components.Transform);
    if (!tBar) {
      outputs.execOut = true;
      return;
    }

    const minVal = typeof inputs.min === 'number' ? inputs.min : 0;
    const rawMax = typeof inputs.max === 'number' ? inputs.max : 100;
    const maxVal = rawMax > minVal ? rawMax : (minVal + 1);
    const stepVal = typeof inputs.step === 'number' && inputs.step > 0 ? inputs.step : 0;
    const isInteractive = inputs.isInteractive !== false;
    const isReverse = inputs.reverse === true || inputs.reverse === 'true';

    function snapValue(val) {
      const clamped = Math.max(minVal, Math.min(maxVal, val));
      if (stepVal > 0) {
        const steps = Math.round((clamped - minVal) / stepVal);
        const snapped = minVal + (steps * stepVal);
        return Math.max(minVal, Math.min(maxVal, Number(snapped.toFixed(6))));
      }
      return clamped;
    }

    const self = this;

    if (!state.isInitialized) {
      state.isInitialized = true;
      state.isDragging = false;
      state.lastReverse = isReverse;

      const sprite = barEnt.components ? barEnt.components.SpriteRenderer : false;
      const shape = barEnt.components ? barEnt.components.ShapeRenderer : false;

      const isChild = Boolean(
        handlerEnt && barEnt && handlerEnt.parentId &&
        (handlerEnt.parentId === barEnt.id || handlerEnt.parentId === barEnt.scriptId)
      );

      const baseW = typeof tBar._baseWidth === 'number' ? tBar._baseWidth : (tBar.width || 100);
      const baseH = typeof tBar._baseHeight === 'number' ? tBar._baseHeight : (tBar.height || 100);
      const baseX = typeof tBar._baseX === 'number' ? tBar._baseX : (typeof tBar.x === 'number' ? tBar.x : 0);
      const baseY = typeof tBar._baseY === 'number' ? tBar._baseY : (typeof tBar.y === 'number' ? tBar.y : 0);
      tBar._baseWidth = baseW;
      tBar._baseHeight = baseH;
      tBar._baseX = baseX;
      tBar._baseY = baseY;

      const pivotX = typeof tBar.pivotX === 'number' ? tBar.pivotX : 0.5;
      const pivotY = typeof tBar.pivotY === 'number' ? tBar.pivotY : 0.5;

      let baseSX = 0;
      let baseSY = 0;
      let baseSW = baseW;
      let baseSH = baseH;

      if (sprite) {
        baseSX = typeof sprite._baseSourceX === 'number' ? sprite._baseSourceX : (typeof sprite.sourceX === 'number' ? sprite.sourceX : 0);
        baseSY = typeof sprite._baseSourceY === 'number' ? sprite._baseSourceY : (typeof sprite.sourceY === 'number' ? sprite.sourceY : 0);
        baseSW = typeof sprite._baseSourceWidth === 'number' ? sprite._baseSourceWidth : (sprite.sourceWidth || baseW);
        baseSH = typeof sprite._baseSourceHeight === 'number' ? sprite._baseSourceHeight : (sprite.sourceHeight || baseH);
        sprite._baseSourceX = baseSX;
        sprite._baseSourceY = baseSY;
        sprite._baseSourceWidth = baseSW;
        sprite._baseSourceHeight = baseSH;
      }

      if (shape) {
        const baseShapeW = typeof shape._baseWidth === 'number' ? shape._baseWidth : (shape.width || baseW);
        const baseShapeH = typeof shape._baseHeight === 'number' ? shape._baseHeight : (shape.height || baseH);
        shape._baseWidth = baseShapeW;
        shape._baseHeight = baseShapeH;
      }

      const prevBarX = tBar.x;
      tBar.x = baseX;
      const barGT = self.getGlobalTransform(barEnt, context);
      tBar.x = prevBarX;

      const screenLeft = barGT.x - (pivotX * baseW);
      const screenRight = screenLeft + baseW;
      const screenTop = barGT.y - (pivotY * baseH);
      const screenBottom = screenTop + baseH;

      state.baseW = baseW;
      state.baseH = baseH;
      state.baseX = baseX;
      state.baseY = baseY;
      state.pivotX = pivotX;
      state.pivotY = pivotY;
      state.baseSX = baseSX;
      state.baseSY = baseSY;
      state.baseSW = baseSW;
      state.baseSH = baseSH;
      state.screenLeft = screenLeft;
      state.screenRight = screenRight;
      state.screenTop = screenTop;
      state.screenBottom = screenBottom;
      state.isChild = isChild;

      const initialVal = typeof barEnt._atomicValue === 'number' ? barEnt._atomicValue : (typeof inputs.value === 'number' ? inputs.value : maxVal);
      state.value = snapValue(initialVal);
      barEnt._atomicValue = state.value;
      state.lastInputValue = inputs.value;
    }

    if (typeof inputs.value === 'number' && inputs.value !== state.lastInputValue && !state.isDragging) {
      state.lastInputValue = inputs.value;
      state.value = snapValue(inputs.value);
      barEnt._atomicValue = state.value;
    }

    function updateVisual(val) {
      const f = Math.max(0, Math.min(1, (val - minVal) / (maxVal - minVal)));
      const fVisual = isReverse ? (1 - f) : f;
      const baseW = state.baseW;
      const pivotX = state.pivotX;
      const baseX = state.baseX;
      const w = Math.max(0, baseW * fVisual);

      tBar.width = w;
      tBar.x = baseX - (pivotX * baseW * (1 - fVisual));

      if (barEnt.components && barEnt.components.ShapeRenderer) {
        barEnt.components.ShapeRenderer.width = w;
      }
      if (barEnt.components && barEnt.components.SpriteRenderer) {
        barEnt.components.SpriteRenderer.sourceX = state.baseSX;
        barEnt.components.SpriteRenderer.sourceWidth = Math.max(0, state.baseSW * fVisual);
      }

      const tHandler = handlerEnt && handlerEnt.components ? (handlerEnt.components.UITransform || handlerEnt.components.Transform) : false;
      if (tHandler) {
        if (state.isChild) {
          tHandler.x = (baseX - (pivotX * baseW) + (fVisual * baseW)) - tBar.x;
        } else {
          const localLeft = baseX - (pivotX * baseW);
          tHandler.x = localLeft + (fVisual * baseW);
        }
      }
    }

    if (state.lastReverse !== isReverse) {
      state.lastReverse = isReverse;
      updateVisual(state.value);
    }

    function isPointerOverSlider(px, py) {
      if (!self.isEntityInteractable(barEnt, context) || (handlerEnt && !self.isEntityInteractable(handlerEnt, context))) {
        return false;
      }

      const input = (context && context.input) || (self.game && self.game.input);
      if (input && typeof input.isPointerOver === 'function') {
        try {
          if (handlerInteractable && handlerEnt && (input.isPointerOver(handlerEnt, true) || input.isPointerOver(handlerEnt, false))) {
            return true;
          }
          if (barInteractable && barEnt && (input.isPointerOver(barEnt, true) || input.isPointerOver(barEnt, false))) {
            return true;
          }
          return false;
        } catch (err) {}
      }

      const pointer = input && typeof input.getPointer === 'function' ? (input.getPointer(barEnt) || input.getPointer(handlerEnt) || input.getPointer()) : false;
      if (!pointer) return false;

      const left = state.screenLeft;
      const right = state.screenRight;
      const top = state.screenTop;
      const bottom = state.screenBottom;

      const padX = 20;
      const padY = Math.max(25, state.baseH);

      return (px >= left - padX && px <= right + padX && py >= top - padY && py <= bottom + padY);
    }

    function processPointer() {
      if (!isInteractive) return;

      if (!self.isEntityInteractable(barEnt, context) || (handlerEnt && !self.isEntityInteractable(handlerEnt, context))) {
        state.isDragging = false;
        return;
      }

      const input = (context && context.input) || (self.game && self.game.input);
      const pointer = input && typeof input.getPointer === 'function' ? (input.getPointer(barEnt) || input.getPointer(handlerEnt) || input.getPointer()) : false;
      const mouse = input ? (typeof input.getMouse === 'function' ? (input.getMouse(barEnt) || input.mouse) : input.mouse) : false;
      const mouseIsDown = Boolean(mouse && (
        (typeof mouse.isDown === 'function' && (mouse.isDown(0) || mouse.isDown('left'))) ||
        (typeof mouse.isPressed === 'function' && mouse.isPressed('left'))
      ));
      const isDown = Boolean((pointer && pointer.down) || mouseIsDown);

      if (!isDown) {
        state.isDragging = false;
        return;
      }

      if (!pointer) {
        state.isDragging = false;
        return;
      }
      const px = pointer.x;
      const py = pointer.y;
      if (typeof px !== 'number' || typeof py !== 'number') return;

      if (!state.isDragging) {
        if (isPointerOverSlider(px, py)) {
          state.isDragging = true;
        }
      }

      if (state.isDragging) {
        if (!self.isEntityInteractable(barEnt, context) && (!handlerEnt || !self.isEntityInteractable(handlerEnt, context))) {
          state.isDragging = false;
          return;
        }
        const left = state.screenLeft;
        const right = state.screenRight;
        const baseW = state.baseW;

        const clampedX = Math.min(Math.max(px, left), right);
        const fill = baseW > 0 ? ((clampedX - left) / baseW) : 0;
        const computedVal = isReverse
          ? (maxVal - (fill * (maxVal - minVal)))
          : (minVal + (fill * (maxVal - minVal)));
        const snappedVal = snapValue(computedVal);

        if (snappedVal !== state.value) {
          state.value = snappedVal;
          barEnt._atomicValue = snappedVal;
          updateVisual(snappedVal);

          const normalized = Math.max(0, Math.min(1, (snappedVal - minVal) / (maxVal - minVal)));
          outputs.value = snappedVal;
          outputs.normalized = Number(normalized.toFixed(4));
          outputs.onChanged = true;
          if (typeof context.triggerFlow === 'function') {
            context.triggerFlow('onChanged');
          }
        }
      }
    }

    updateVisual(state.value);
    processPointer();

    if (!state.hasTickListener && typeof context.onTick === 'function') {
      state.hasTickListener = true;
      context.onTick(() => {
        processPointer();
      });
    }

    const norm = Math.max(0, Math.min(1, (state.value - minVal) / (maxVal - minVal)));
    outputs.value = state.value;
    outputs.normalized = Number(norm.toFixed(4));
    outputs.execOut = true;
    const result = {
      execOut: true,
      value: outputs.value,
      normalized: outputs.normalized,
      onChanged: Boolean(outputs.onChanged)
    };
    Object.assign(outputs, result);
    return result;
  }

  // Processes a toggle switch button widget supporting text labels or image sprite swaps
  processSwitchButton(stateOrParams, inputsOrContext, outputsMaybe, isImageMaybe, contextMaybe) {
    const isDirect = (arguments.length <= 3 && typeof stateOrParams === 'object' && !contextMaybe);
    const inputs = isDirect ? stateOrParams : (inputsOrContext || {});
    const isImage = isDirect ? Boolean(outputsMaybe) : Boolean(isImageMaybe);
    const context = isDirect ? inputsOrContext : contextMaybe;
    const state = isDirect ? (context && context.state ? context.state : {}) : (stateOrParams || {});
    const outputs = (!isDirect && outputsMaybe) ? outputsMaybe : {};
    const resolveEntity = (rawTarget, allowSelf = false) => {
      if (!rawTarget) {
        if (allowSelf) {
          if (context && context.entity && typeof context.entity.get === 'function') {
            try {
              const selfEnt = context.entity.get('self');
              if (selfEnt) return selfEnt;
            } catch (_) {}
          }
          if (context?.runner?.owner) return context.runner.owner;
          if (context?.owner) return context.owner;
        }
        return null;
      }

      if (typeof rawTarget === 'object') {
        return rawTarget;
      }

      if (typeof rawTarget !== 'string') return null;

      const targetStr = rawTarget.trim();
      if (!targetStr) {
        if (allowSelf) {
          if (context && context.entity && typeof context.entity.get === 'function') {
            try {
              const selfEnt = context.entity.get('self');
              if (selfEnt) return selfEnt;
            } catch (_) {}
          }
          if (context?.runner?.owner) return context.runner.owner;
          if (context?.owner) return context.owner;
        }
        return null;
      }

      if (targetStr.toLowerCase() === 'self') {
        if (context && context.entity && typeof context.entity.get === 'function') {
          try {
            const selfEnt = context.entity.get('self');
            if (selfEnt) return selfEnt;
          } catch (_) {}
        }
        if (context?.runner?.owner) return context.runner.owner;
        if (context?.owner) return context.owner;
      }

      if (context && context.entity && typeof context.entity.get === 'function') {
        try {
          const found = context.entity.get(targetStr);
          if (found) return found;
        } catch (_) {}
      }

      const entitySystem = (this.game && this.game.entitySystem) || (context?.game?.entitySystem);
      if (entitySystem && typeof entitySystem.getEntity === 'function') {
        try {
          const found = entitySystem.getEntity(targetStr, context?.runner?.owner || context?.owner);
          if (found) return found;
        } catch (_) {}
      }

      const world = (this.game && this.game.world) || (context?.game?.world);
      if (world) {
        if (world.scriptIdMap && typeof world.scriptIdMap.get === 'function') {
          const mapped = world.scriptIdMap.get(targetStr);
          if (mapped) return mapped;
        }

        const searchKey = targetStr;
        const searchLower = searchKey.toLowerCase();
        const searchSlug = searchLower.replace(/\s+/g, '_');

        const pool = [];
        if (Array.isArray(world.entities)) pool.push(...world.entities);
        const layers = world.allLayers || [];
        for (const l of layers) {
          if (Array.isArray(l.entities)) pool.push(...l.entities);
        }

        const owner = context?.runner?.owner || context?.owner;
        if (owner && Array.isArray(owner.children)) {
          for (const ch of owner.children) {
            if (ch && typeof ch === 'object') pool.push(ch);
          }
        }

        const found = pool.find(e => {
          if (!e) return false;
          if (e.id === searchKey || (e.id && String(e.id).toLowerCase() === searchLower)) return true;
          if (e.scriptId && (String(e.scriptId).toLowerCase() === searchLower || String(e.scriptId).toLowerCase() === searchSlug)) return true;
          if (e.name && (String(e.name).toLowerCase() === searchLower || String(e.name).toLowerCase() === searchSlug)) return true;
          return false;
        });

        if (found) return found;
      }

      return null;
    };

    const rawKnob = (inputs.knobEntity !== undefined && inputs.knobEntity !== '') ? inputs.knobEntity : inputs.targetEntity;
    const knobEnt = resolveEntity(rawKnob, true);
    const trackEnt = resolveEntity(inputs.trackEntity, false);
    const onTextEnt = resolveEntity(inputs.onTextEntity || inputs.textEntity, false);
    const offTextEnt = resolveEntity(inputs.offTextEntity, false);

    if (!knobEnt) {
      if (context && context.console && typeof context.console.warn === 'function') {
        const identifier = typeof rawKnob === 'string' ? rawKnob : (rawKnob?.scriptId || rawKnob?.id || '');
        if (identifier) {
          context.console.warn((isImage ? '[SwitchImage]' : '[SwitchShape]') + ' Knob entity not found: ' + identifier);
        }
      }
      const emptyRes = {
        execOut: true,
        isOn: Boolean(inputs.isOn),
        onOn: false,
        onOff: false
      };
      Object.assign(outputs, emptyRes);
      return emptyRes;
    }

    const self = this;

    function isPointerOverEntity(ent) {
      if (!ent) return false;
      if (!self.isEntityInteractable(ent, context)) return false;

      const input = (context && context.input) || (self.game && self.game.input);
      if (input && typeof input.isPointerOver === 'function') {
        try {
          if (input.isPointerOver(ent, true) || input.isPointerOver(ent, false)) {
            return true;
          }
          return false;
        } catch (err) {}
      }

      const pointer = input && typeof input.getPointer === 'function' ? (input.getPointer(ent) || input.getPointer()) : false;
      if (!pointer || typeof pointer.x !== 'number' || typeof pointer.y !== 'number') return false;
      const t = ent.components && (ent.components.UITransform || ent.components.Transform);
      if (!t) return false;
      const px = pointer.x;
      const py = pointer.y;
      const w = t.width || 40;
      const h = t.height || 40;
      const pX = typeof t.pivotX === 'number' ? t.pivotX : 0.5;
      const pY = typeof t.pivotY === 'number' ? t.pivotY : 0.5;
      const gt = self.getGlobalTransform(ent, context);
      const left = gt.x - (pX * w);
      const right = left + w;
      const top = gt.y - (pY * h);
      const bottom = top + h;
      const pad = 10;
      return (px >= left - pad && px <= right + pad && py >= top - pad && py <= bottom + pad);
    }

    function applyShapeColor(ent, colorHex) {
      if (!ent || !ent.components || !ent.components.ShapeRenderer || !colorHex) return;
      const sh = ent.components.ShapeRenderer;
      sh.color = colorHex;
      if (Array.isArray(sh.elements)) {
        for (const el of sh.elements) {
          if (el) {
            el.color = colorHex;
            el.fill = colorHex;
          }
        }
      }
    }

    if (!state.isInitialized) {
      state.isInitialized = true;
      const initialIsOn = typeof knobEnt._switchIsOn === 'boolean'
        ? knobEnt._switchIsOn
        : (trackEnt && typeof trackEnt._switchIsOn === 'boolean' ? trackEnt._switchIsOn : Boolean(inputs.isOn));
      state.isOn = initialIsOn;
      state.lastInputIsOn = inputs.isOn;
      state.progress = state.isOn ? 1 : 0;
      state.wasDown = false;

      const tKnob = knobEnt.components && (knobEnt.components.UITransform || knobEnt.components.Transform);
      if (tKnob) {
        if (typeof tKnob._switchOffX === 'number' && typeof tKnob._switchOnX === 'number') {
          state.offX = tKnob._switchOffX;
          state.onX = tKnob._switchOnX;
        } else {
          const baseX = typeof tKnob._baseX === 'number' ? tKnob._baseX : (typeof tKnob.x === 'number' ? tKnob.x : 0);
          tKnob._baseX = baseX;
          const defaultSlideDist = typeof inputs.slideDist === 'number' ? inputs.slideDist : 40;
          let travelDist = defaultSlideDist;

          if (trackEnt) {
            const tTrack = trackEnt.components && (trackEnt.components.UITransform || trackEnt.components.Transform);
            if (tTrack && typeof tTrack.width === 'number' && typeof tKnob.width === 'number') {
              const isChild = Boolean(
                knobEnt.parentId &&
                (knobEnt.parentId === trackEnt.id || knobEnt.parentId === trackEnt.scriptId)
              );
              if (isChild) {
                const trackW = tTrack.width;
                const knobW = tKnob.width;
                const pad = Math.max(2, Math.round(((tTrack.height || 30) - (tKnob.height || 26)) / 2));
                const pTrackX = typeof tTrack.pivotX === 'number' ? tTrack.pivotX : 0.5;
                const pKnobX = typeof tKnob.pivotX === 'number' ? tKnob.pivotX : 0.5;
                const childOffX = (-pTrackX * trackW) + (pKnobX * knobW) + pad;
                const childOnX = (-pTrackX * trackW) + trackW - ((1 - pKnobX) * knobW) - pad;
                state.offX = childOffX;
                state.onX = childOnX;
                travelDist = false;
              } else {
                const diff = tTrack.width - tKnob.width - 4;
                if (diff > 0) {
                  travelDist = diff;
                }
              }
            }
          }

          if (travelDist !== false) {
            if (Boolean(inputs.isOn)) {
              state.onX = baseX;
              state.offX = baseX - travelDist;
            } else {
              state.offX = baseX;
              state.onX = baseX + travelDist;
            }
          }

          tKnob._switchOffX = state.offX;
          tKnob._switchOnX = state.onX;
        }

        knobEnt._switchIsOn = state.isOn;
        if (trackEnt) {
          trackEnt._switchIsOn = state.isOn;
        }

        const prevKnobX = tKnob.x;
        tKnob.x = state.offX;
        const knobGT = self.getGlobalTransform(knobEnt, context);
        tKnob.x = prevKnobX;

        const knobW = tKnob.width || 40;
        const knobH = tKnob.height || 40;
        const pKnobX = typeof tKnob.pivotX === 'number' ? tKnob.pivotX : 0.5;
        const pKnobY = typeof tKnob.pivotY === 'number' ? tKnob.pivotY : 0.5;

        const top = knobGT.y - (pKnobY * knobH);
        const bottom = top + knobH;

        const minX = Math.min(state.offX, state.onX);
        const maxX = Math.max(state.offX, state.onX);
        const originShift = knobGT.x - state.offX;
        const left = originShift + minX - (pKnobX * knobW);
        const right = originShift + maxX - (pKnobX * knobW) + knobW;

        state.screenLeft = left;
        state.screenRight = right;
        state.screenTop = top;
        state.screenBottom = bottom;
      }
    }

    if (typeof inputs.isOn === 'boolean' && inputs.isOn !== state.lastInputIsOn) {
      state.lastInputIsOn = inputs.isOn;
      state.isOn = inputs.isOn;
      knobEnt._switchIsOn = inputs.isOn;
      if (trackEnt) {
        trackEnt._switchIsOn = inputs.isOn;
      }
    }

    function applyVisuals(progress) {
      const tKnob = knobEnt && knobEnt.components && (knobEnt.components.UITransform || knobEnt.components.Transform);
      if (tKnob && typeof state.offX === 'number' && typeof state.onX === 'number') {
        const smoothProgress = progress * progress * (3 - (2 * progress));
        tKnob.x = state.offX + ((state.onX - state.offX) * smoothProgress);
      }

      const isVisuallyOn = progress >= 0.5;

      if (!isImage) {
        const knobColor = isVisuallyOn ? (inputs.knobOnColor || '#FFFFFF') : (inputs.knobOffColor || '#E0E0E0');
        const trackColor = isVisuallyOn ? (inputs.trackOnColor || '#4CAF50') : (inputs.trackOffColor || '#757575');
        applyShapeColor(knobEnt, knobColor);
        if (trackEnt) {
          applyShapeColor(trackEnt, trackColor);
        }
      } else {
        const resolveAsset = (assetId) => {
          if (!assetId) return assetId;
          if (context && context.asset && typeof context.asset.resolveId === 'function') {
            const resolved = context.asset.resolveId(assetId);
            if (resolved) return resolved;
          }
          return assetId;
        };
        const knobImg = isVisuallyOn ? (inputs.knobOnImage || inputs.knobOffImage) : (inputs.knobOffImage || inputs.knobOnImage);
        const trackImg = isVisuallyOn ? (inputs.trackOnImage || inputs.trackOffImage) : (inputs.trackOffImage || inputs.trackOnImage);
        const finalKnobImg = resolveAsset(knobImg);
        const finalTrackImg = resolveAsset(trackImg);

        if (knobEnt && knobEnt.components && finalKnobImg) {
          const comp = knobEnt.components.SpriteRenderer || knobEnt.components.ImageRenderer;
          if (comp) comp.assetId = finalKnobImg;
        }
        if (trackEnt && trackEnt.components && finalTrackImg) {
          const comp = trackEnt.components.SpriteRenderer || trackEnt.components.ImageRenderer;
          if (comp) comp.assetId = finalTrackImg;
        }
      }

      if (onTextEnt && offTextEnt && onTextEnt !== offTextEnt) {
        if (onTextEnt.components && onTextEnt.components.TextRenderer) {
          const tx = onTextEnt.components.TextRenderer;
          if (inputs.onText) tx.value = inputs.onText;
          tx.color = isVisuallyOn ? (inputs.onTextColor || '#FFFFFF') : (inputs.offTextColor || '#757575');
          tx.opacity = isVisuallyOn ? 1 : 0.4;
        }
        if (offTextEnt && offTextEnt.components && offTextEnt.components.TextRenderer) {
          const tx = offTextEnt.components.TextRenderer;
          if (inputs.offText) tx.value = inputs.offText;
          tx.color = isVisuallyOn ? (inputs.offTextColor || '#757575') : (inputs.onTextColor || '#FFFFFF');
          tx.opacity = isVisuallyOn ? 0.4 : 1;
        }
      } else if (onTextEnt && onTextEnt.components && onTextEnt.components.TextRenderer) {
        const tx = onTextEnt.components.TextRenderer;
        const txt = isVisuallyOn ? (inputs.onText || 'ON') : (inputs.offText || 'OFF');
        const col = isVisuallyOn ? (inputs.onTextColor || '#FFFFFF') : (inputs.offTextColor || '#BDBDBD');
        if (txt) tx.value = txt;
        if (col) tx.color = col;
      }
    }

    applyVisuals(state.progress);

    function isPointerOverSwitch() {
      if (!self.isEntityInteractable(knobEnt, context) || (trackEnt && !self.isEntityInteractable(trackEnt, context))) {
        return false;
      }

      if (isPointerOverEntity(knobEnt)) return true;
      if (trackEnt && isPointerOverEntity(trackEnt)) return true;
      if (onTextEnt && isPointerOverEntity(onTextEnt)) return true;
      if (offTextEnt && isPointerOverEntity(offTextEnt)) return true;

      const input = (context && context.input) || (self.game && self.game.input);
      const pointer = input && typeof input.getPointer === 'function' ? (input.getPointer(knobEnt) || input.getPointer()) : false;
      if (!pointer || typeof pointer.x !== 'number' || typeof pointer.y !== 'number') return false;

      const px = pointer.x;
      const py = pointer.y;
      const padX = 10;
      const padY = 10;
      const sLeft = state.screenLeft;
      const sRight = state.screenRight;
      const sTop = state.screenTop;
      const sBottom = state.screenBottom;

      if (typeof sLeft === 'number' && typeof sRight === 'number' && typeof sTop === 'number' && typeof sBottom === 'number') {
        if (px >= sLeft - padX && px <= sRight + padX && py >= sTop - padY && py <= sBottom + padY) {
          return true;
        }
      }
      return false;
    }

    function updateStep() {
      if (!self.isEntityInteractable(knobEnt, context) || (trackEnt && !self.isEntityInteractable(trackEnt, context))) {
        state.wasDown = false;
        return;
      }

      const input = (context && context.input) || (self.game && self.game.input);
      const pointer = input && typeof input.getPointer === 'function' ? (input.getPointer(knobEnt) || input.getPointer()) : false;
      const mouse = input ? (typeof input.getMouse === 'function' ? (input.getMouse(knobEnt) || input.mouse) : input.mouse) : false;
      const mouseIsDown = Boolean(mouse && (
        (typeof mouse.isDown === 'function' && (mouse.isDown(0) || mouse.isDown('left'))) ||
        (typeof mouse.isPressed === 'function' && mouse.isPressed('left'))
      ));
      const isDown = Boolean((pointer && pointer.down) || mouseIsDown);
      const isJustPressed = Boolean(isDown && !state.wasDown);
      state.wasDown = isDown;

      if (isJustPressed) {
        let triggered = false;
        let nextState = !state.isOn;

        if (offTextEnt && onTextEnt && offTextEnt !== onTextEnt) {
          if (isPointerOverEntity(offTextEnt)) {
            if (state.isOn) {
              nextState = false;
              triggered = true;
            }
          } else if (isPointerOverEntity(onTextEnt)) {
            if (!state.isOn) {
              nextState = true;
              triggered = true;
            }
          }
        }

        if (!triggered) {
          if (isPointerOverSwitch()) {
            nextState = !state.isOn;
            triggered = true;
          }
        }

        if (triggered) {
          state.isOn = nextState;
          knobEnt._switchIsOn = nextState;
          if (trackEnt) {
            trackEnt._switchIsOn = nextState;
          }
          outputs.isOn = state.isOn;
          if (state.isOn) {
            outputs.onOn = true;
            outputs.onOff = false;
            if (typeof context.triggerFlow === 'function') {
              context.triggerFlow('onOn');
            }
          } else {
            outputs.onOff = true;
            outputs.onOn = false;
            if (typeof context.triggerFlow === 'function') {
              context.triggerFlow('onOff');
            }
          }
        }
      }

      const dt = (context && context.game && typeof context.game.deltaTime === 'number')
        ? context.game.deltaTime
        : ((context && typeof context.dt === 'number') ? context.dt : 0.016);
      const duration = typeof inputs.duration === 'number' ? Math.max(0, inputs.duration) : 0.15;
      const targetProgress = state.isOn ? 1 : 0;

      if (duration <= 0) {
        if (state.progress !== targetProgress) {
          state.progress = targetProgress;
          applyVisuals(targetProgress);
        }
      } else if (state.progress !== targetProgress) {
        const step = dt / duration;
        if (state.progress < targetProgress) {
          state.progress = Math.min(targetProgress, state.progress + step);
        } else {
          state.progress = Math.max(targetProgress, state.progress - step);
        }
        applyVisuals(state.progress);
      }
    }

    updateStep();

    if (!state.hasTickListener && typeof context.onTick === 'function') {
      state.hasTickListener = true;
      context.onTick(() => {
        updateStep();
      });
    }

    outputs.isOn = state.isOn;
    outputs.execOut = true;
    const result = {
      execOut: true,
      isOn: outputs.isOn,
      onOn: Boolean(outputs.onOn),
      onOff: Boolean(outputs.onOff)
    };
    Object.assign(outputs, result);
    return result;
  }

  // Spawns and arranges UI prefab instances into a 2D grid matrix layout
  processGridSpawner(stateOrParams, inputsOrContext, outputsMaybe, contextMaybe) {
    const isDirect = (arguments.length <= 2 && typeof stateOrParams === 'object' && !outputsMaybe && !contextMaybe);
    const inputs = isDirect ? stateOrParams : (inputsOrContext || {});
    const context = isDirect ? inputsOrContext : contextMaybe;
    const outputs = (!isDirect && outputsMaybe) ? outputsMaybe : {};

    const prefabName = typeof inputs.prefabName === 'string' ? inputs.prefabName.trim() : '';
    const rawTotal = typeof inputs.totalCount === 'number' ? inputs.totalCount : Number(inputs.totalCount);
    const totalCount = (!isNaN(rawTotal) && rawTotal >= 0) ? Math.floor(rawTotal) : 0;
    const rawCols = typeof inputs.columns === 'number' ? inputs.columns : Number(inputs.columns);
    const columns = (!isNaN(rawCols) && rawCols > 0) ? Math.floor(rawCols) : 5;
    const spacingX = typeof inputs.spacingX === 'number' ? inputs.spacingX : (Number(inputs.spacingX) || 0);
    const spacingY = typeof inputs.spacingY === 'number' ? inputs.spacingY : (Number(inputs.spacingY) || 0);
    const startX = typeof inputs.startX === 'number' ? inputs.startX : (Number(inputs.startX) || 0);
    const startY = typeof inputs.startY === 'number' ? inputs.startY : (Number(inputs.startY) || 0);
    const parentEntityName = typeof inputs.parentEntity === 'string' ? inputs.parentEntity.trim() : '';
    const layerId = typeof inputs.layerId === 'string' ? inputs.layerId.trim() : '';
    const dataList = Array.isArray(inputs.dataList) ? inputs.dataList : [];

    let parentEnt = null;
    if (parentEntityName && context && context.entity && typeof context.entity.get === 'function') {
      parentEnt = context.entity.get(parentEntityName);
    }

    const spawnedEntities = [];
    let lastSpawnedId = '';
    let lastIndex = 0;
    let lastRow = 0;
    let lastCol = 0;
    let lastData = null;

    if (!prefabName) {
      if (context && context.console && typeof context.console.warn === 'function') {
        context.console.warn('[UIGridSpawner] Prefab name is empty.');
      }
      const emptyResult = {
        execOut: true,
        onSpawnItem: false,
        spawnedEntity: '',
        itemIndex: 0,
        rowIndex: 0,
        colIndex: 0,
        itemData: null,
        spawnedEntities: []
      };
      Object.assign(outputs, emptyResult);
      return emptyResult;
    }

    for (let i = 0; i < totalCount; i++) {
      const col = i % columns;
      const row = Math.floor(i / columns);

      const posX = startX + (col * spacingX);
      const posY = startY + (row * spacingY);

      const itemData = i < dataList.length ? dataList[i] : null;

      let spawned = null;
      if (context && context.prefab && typeof context.prefab.spawn === 'function') {
        spawned = context.prefab.spawn(prefabName, posX, posY, layerId);
      }

      if (spawned) {
        if (parentEnt) {
          if (typeof parentEnt.addChild === 'function') {
            parentEnt.addChild(spawned);
          } else {
            spawned.parentId = parentEnt.id;
            if (Array.isArray(parentEnt.children) && !parentEnt.children.some(c => c.id === spawned.id)) {
              parentEnt.children.push(spawned);
            }
          }
        }

        const spawnedId = spawned.scriptId || spawned.id || '';
        spawnedEntities.push(spawnedId);

        lastSpawnedId = spawnedId;
        lastIndex = i;
        lastRow = row;
        lastCol = col;
        lastData = itemData;

        outputs.spawnedEntity = spawnedId;
        outputs.itemIndex = i;
        outputs.rowIndex = row;
        outputs.colIndex = col;
        outputs.itemData = itemData;
        outputs.onSpawnItem = true;

        if (context && typeof context.triggerFlow === 'function') {
          context.triggerFlow('onSpawnItem');
        }
      }
    }

    outputs.execOut = true;
    outputs.onSpawnItem = false;
    outputs.spawnedEntity = lastSpawnedId;
    outputs.itemIndex = lastIndex;
    outputs.rowIndex = lastRow;
    outputs.colIndex = lastCol;
    outputs.itemData = lastData;
    outputs.spawnedEntities = spawnedEntities;

    const result = {
      execOut: true,
      onSpawnItem: false,
      spawnedEntity: lastSpawnedId,
      itemIndex: lastIndex,
      rowIndex: lastRow,
      colIndex: lastCol,
      itemData: lastData,
      spawnedEntities
    };
    return result;
  }

  // Binds runtime dynamic data properties to target components across an entity and its children
  processPrefabBinder(stateOrParams, inputsOrContext, outputsMaybe, contextMaybe) {
    const isDirect = (arguments.length <= 2 && typeof stateOrParams === 'object' && !outputsMaybe && !contextMaybe);
    const inputs = isDirect ? stateOrParams : (inputsOrContext || {});
    const context = isDirect ? inputsOrContext : contextMaybe;
    const outputs = (!isDirect && outputsMaybe) ? outputsMaybe : {};

    const rawTarget = inputs.targetEntity !== undefined ? inputs.targetEntity : 'self';
    const targetEntityName = (typeof rawTarget === 'string') 
      ? rawTarget.trim() 
      : (rawTarget?.scriptId || rawTarget?.id || 'self');

    let root = null;
    if (context && context.entity && typeof context.entity.get === 'function') {
      root = context.entity.get(targetEntityName);
    } else if (this.game && this.game.world && Array.isArray(this.game.world.entities)) {
      root = this.game.world.entities.find(e => e.id === targetEntityName || e.scriptId === targetEntityName) || null;
    }

    if (!root) {
      const emptyRes = { execOut: true, targetEntity: '', boundCount: 0 };
      Object.assign(outputs, emptyRes);
      return emptyRes;
    }

    const data = inputs.data !== undefined ? inputs.data : null;
    const itemIndex = typeof inputs.itemIndex === 'number' ? inputs.itemIndex : (Number(inputs.itemIndex) || 0);

    let bindings = inputs.bindings;
    if (typeof bindings === 'string') {
      try { bindings = JSON.parse(bindings); } catch (_) { bindings = []; }
    }
    const rules = Array.isArray(bindings) 
      ? bindings 
      : (bindings && typeof bindings === 'object' ? Object.values(bindings) : []);

    const resolvePath = (obj, path) => {
      if (!path || path === '.' || path === 'this' || path === 'self') return obj;
      if (obj === null || obj === undefined) return undefined;
      if (typeof obj !== 'object') return obj;
      const parts = String(path).split(/[.\[\]]+/).filter(Boolean);
      let cur = obj;
      for (const p of parts) {
        if (cur === null || cur === undefined) return undefined;
        if (cur instanceof Map) {
          if (cur.has(p)) {
            cur = cur.get(p);
          } else if (/^\d+$/.test(p) && cur.has(Number(p))) {
            cur = cur.get(Number(p));
          } else {
            cur = undefined;
          }
        } else if (Array.isArray(cur)) {
          const idx = Number(p);
          cur = (Number.isInteger(idx) && idx >= 0 && idx < cur.length) ? cur[idx] : cur[p];
        } else {
          cur = cur[p];
        }
      }
      return cur;
    };

    const resolveScopedVariable = (expression) => {
      if (!expression || typeof expression !== 'string') return { found: false };
      const trimmed = expression.trim();
      const scopeMatch = trimmed.match(/^(local|global)(?:[:.]|\(([^)]+)\))(.*)$/i);
      if (!scopeMatch) return { found: false };

      const scope = scopeMatch[1].toLowerCase();
      const varName = (scopeMatch[2] || scopeMatch[3] || '').replace(/^[:.]/, '').trim();
      const subPath = scopeMatch[2] ? (scopeMatch[3] || '').replace(/^[:.]/, '').trim() : '';

      if (!varName) return { found: false };

      try {
        let rootVal = undefined;
        if (scope === 'local' && context && typeof context.getLocal === 'function') {
          rootVal = context.getLocal(varName);
        } else if (scope === 'global' && context && typeof context.getGlobal === 'function') {
          rootVal = context.getGlobal(varName);
        }
        if (rootVal === undefined && context && typeof context.getVariable === 'function') {
          rootVal = context.getVariable(varName);
        }

        if (rootVal !== undefined) {
          const finalVal = subPath ? resolvePath(rootVal, subPath) : rootVal;
          return { found: true, val: finalVal };
        }
      } catch (_) {
        return { found: false };
      }
      return { found: false };
    };

    const interpolatePath = (pathStr) => {
      if (typeof pathStr !== 'string') return pathStr;
      if (!pathStr.includes('{')) return pathStr;
      return pathStr.replace(/\{([^}]+)\}/g, (_, expr) => {
        const trimmed = expr.trim();
        if (trimmed === 'index') return String(itemIndex);
        if (trimmed === 'index + 1' || trimmed === 'index+1') return String(itemIndex + 1);

        const scoped = resolveScopedVariable(trimmed);
        if (scoped.found && scoped.val !== undefined && scoped.val !== null) {
          return String(scoped.val);
        }

        const val = resolvePath(data, trimmed);
        return val !== undefined && val !== null ? String(val) : '';
      });
    };

    const evaluateTemplate = (template, dataObj, idx) => {
      if (typeof template !== 'string') return String(template ?? '');
      return template.replace(/\{([^}]+)\}/g, (_, expr) => {
        const trimmed = expr.trim();
        if (trimmed === 'index') return String(idx);
        if (trimmed === 'index + 1' || trimmed === 'index+1') return String(idx + 1);

        const scoped = resolveScopedVariable(trimmed);
        if (scoped.found) {
          return scoped.val !== undefined && scoped.val !== null ? String(scoped.val) : '';
        }

        const val = resolvePath(dataObj, trimmed);
        return val !== undefined && val !== null ? String(val) : '';
      });
    };

    const findEntity = (rootEnt, name) => {
      if (!name || name === 'self' || name === rootEnt.scriptId || name === rootEnt.id) {
        return rootEnt;
      }
      if (context && context.entity && typeof context.entity.getChildByName === 'function') {
        const ch = context.entity.getChildByName(rootEnt, name);
        if (ch) return ch;
      }
      if (context && context.entity && typeof context.entity.getChildren === 'function') {
        const children = context.entity.getChildren(rootEnt) || [];
        const search = String(name).trim().toLowerCase();
        const ch = children.find(c => {
          const sId = String(c.scriptId || '').toLowerCase();
          return sId === search || sId.startsWith(search + '_');
        });
        if (ch) return ch;
      }
      if (this.game && this.game.world && Array.isArray(this.game.world.entities)) {
        const search = String(name).trim().toLowerCase();
        const ch = this.game.world.entities.find(e => {
          if (e.parentId !== rootEnt.id && e.parentId !== rootEnt.scriptId) return false;
          const sId = String(e.scriptId || '').toLowerCase();
          return sId === search || sId.startsWith(search + '_');
        });
        if (ch) return ch;
      }
      return null;
    };

    const resolveAsset = (assetId) => {
      if (!assetId) return assetId;
      if (context && context.asset && typeof context.asset.resolveId === 'function') {
        const resolved = context.asset.resolveId(assetId);
        if (resolved) return resolved;
      }
      return assetId;
    };

    const inferComponent = (ent, prop) => {
      if (!ent || !prop) return null;
      const p = String(prop).toLowerCase();
      if (['active', 'visible', 'tag', 'tags', 'zindex', 'orderindex'].includes(p)) {
        return 'Entity';
      }
      if (!ent.components) return null;
      if (ent.components.TextRenderer && ['value', 'text', 'content', 'fontsize', 'align', 'alignline', 'autoline', 'maxline', 'linespacing', 'letterspacing', 'overflow', 'outlinewidth', 'outlinecolor', 'shadowenabled', 'shadowcolor'].includes(p)) {
        return 'TextRenderer';
      }
      if (ent.components.SpriteRenderer && ['assetid', 'filtermode', 'usesdf', 'sourcex', 'sourcey', 'sourcewidth', 'sourceheight'].includes(p)) {
        return 'SpriteRenderer';
      }
      if (ent.components.UITransform && ['anchorx', 'anchory', 'isratiolocked', 'isscalelocked'].includes(p)) {
        return 'UITransform';
      }
      if ((ent.components.UITransform || ent.components.Transform) && ['scale', 'scalex', 'scaley', 'size', 'width', 'height', 'x', 'y', 'pivotx', 'pivoty', 'flipx', 'flipy', 'rotation'].includes(p)) {
        return ent.components.UITransform ? 'UITransform' : 'Transform';
      }
      if (ent.components.Audio && ['audiotype', 'volume', 'ismute', 'pitch', 'loop', 'autoplay', 'spatial', 'fadein', 'fadeout', 'refdistance', 'maxdistance'].includes(p)) {
        return 'Audio';
      }
      if (ent.components.Physics && ['motionmode', 'gravityscale', 'isfrozen', 'drag', 'velocityx', 'velocityy', 'isgrounded', 'movementstate', 'aligntoslope', 'mass'].includes(p)) {
        return 'Physics';
      }
      if (ent.components.SpriteAnimator && ['currentclip', 'clip', 'isplaying'].includes(p)) {
        return 'SpriteAnimator';
      }
      if (ent.components.ShapeRenderer && ['isfilled', 'fillopacity', 'outlineopacity', 'elements'].includes(p)) {
        return 'ShapeRenderer';
      }
      if (ent.components.Tilemap && ['issolid'].includes(p)) {
        return 'Tilemap';
      }
      for (const [cName, cObj] of Object.entries(ent.components)) {
        if (cObj && typeof cObj === 'object' && prop in cObj) {
          return cName;
        }
      }
      return null;
    };

    let boundCount = 0;

    for (const rule of rules) {
      if (!rule || typeof rule !== 'object') continue;
      const targetName = rule.target || rule.child || 'self';
      const targetEnt = findEntity(root, targetName);
      if (!targetEnt) continue;

      const rawProp = rule.property || rule.prop || rule.field;
      const compName = rule.component || rule.comp || inferComponent(targetEnt, rawProp) || 'Entity';
      const prop = rawProp || (compName === 'TextRenderer' ? 'value' : (compName === 'SpriteRenderer' ? 'assetId' : ''));

      // Resolve raw value from data or global/local variable
      let val = undefined;
      const rawPath = rule.path !== undefined && rule.path !== null ? rule.path : rule.source;

      if (rule.template !== undefined && rule.template !== null && rule.template !== '') {
        val = evaluateTemplate(rule.template, data, itemIndex);
      } else if (rawPath !== undefined && rawPath !== null) {
        if (typeof rawPath === 'string') {
          const evaluatedPath = interpolatePath(rawPath);
          const scoped = resolveScopedVariable(evaluatedPath);
          if (scoped.found) {
            val = scoped.val;
          } else {
            val = resolvePath(data, evaluatedPath);
          }
        } else {
          val = resolvePath(data, rawPath);
        }
      } else if (rule.value !== undefined) {
        val = rule.value;
      } else {
        val = data;
      }

      // Mapping table / switch
      const mapping = rule.switch || rule.mapping || rule.map || rule.match;
      if (mapping && typeof mapping === 'object') {
        const strKey = String(val);
        if (strKey in mapping) {
          val = mapping[strKey];
        } else if (val in mapping) {
          val = mapping[val];
        } else if ('default' in mapping) {
          val = mapping['default'];
        }
      }

      if (val === undefined && rule.defaultValue !== undefined) {
        val = rule.defaultValue;
      }

      // Global Variable support
      const isGlobal = rule.global !== undefined || rule.scope === 'global' || compName === 'GlobalVariable';
      if (isGlobal) {
        const globalVarName = rule.global || rule.variable || rule.var || prop;
        if (globalVarName) {
          try {
            if (context && typeof context.setGlobal === 'function') {
              context.setGlobal(globalVarName, val);
            } else if (this.game?.variables?.setGlobal) {
              this.game.variables.setGlobal(globalVarName, val);
            } else if (context && typeof context.setVariable === 'function') {
              context.setVariable(globalVarName, val);
            }
            boundCount++;
          } catch (e) {
            if (context?.console?.warn) context.console.warn(`[UI Prefab Binder] Failed to set global variable '${globalVarName}':`, e);
          }
        }
        continue;
      }

      // Local Script Variable support (by scriptId, assetId, or first script)
      const isLocal = rule.local !== undefined || rule.variable !== undefined || rule.var !== undefined || rule.scope === 'local' || compName === 'LocalVariable' || compName === 'ScriptVariable' || compName === 'ScriptController' || compName === 'Variable';
      if (isLocal) {
        const localVarName = rule.local || rule.variable || rule.var || prop;
        const targetScriptFilter = rule.script || rule.scriptId || rule.assetId;

        if (targetEnt.components && targetEnt.components.ScriptController) {
          const sc = targetEnt.components.ScriptController;
          if (Array.isArray(sc.data) && sc.data.length > 0) {
            let matchedInstance = null;
            if (targetScriptFilter) {
              const filterStr = String(targetScriptFilter).trim().toLowerCase();
              matchedInstance = sc.data.find(inst => {
                if (String(inst.assetId || '').toLowerCase() === filterStr || String(inst.id || '').toLowerCase() === filterStr) return true;
                const scriptAsset = this.game?.world?.scripts?.[inst.assetId];
                if (scriptAsset) {
                  const sId = String(scriptAsset.scriptId || scriptAsset.name || '').toLowerCase();
                  if (sId === filterStr) return true;
                }
                return false;
              });
            }
            if (!matchedInstance) {
              matchedInstance = sc.data[0];
            }

            if (matchedInstance) {
              if (!matchedInstance.variables) matchedInstance.variables = {};
              if (localVarName === 'variables' && typeof val === 'object' && val !== null) {
                Object.assign(matchedInstance.variables, val);
              } else if (localVarName) {
                matchedInstance.variables[localVarName] = val;
              }
              if (localVarName === 'active') matchedInstance.active = Boolean(val);

              // Also sync with live runner if already running on entity
              if (this.game?.scriptSystem?.runners && localVarName && localVarName !== 'variables') {
                const liveRunner = this.game.scriptSystem.runners.find(r => 
                  (r.owner === targetEnt || r.owner?.id === targetEnt.id) &&
                  (!targetScriptFilter || String(r.data?.scriptId || r.data?.id || '').toLowerCase() === String(targetScriptFilter).toLowerCase() || r.data?.id === matchedInstance.assetId)
                );
                if (liveRunner && typeof liveRunner.setLocalVariable === 'function') {
                  liveRunner.setLocalVariable(localVarName, val);
                }
              }
              boundCount++;
            }
          }
        }
        continue;
      }

      // Apply to Entity top-level fields
      if (compName === 'Entity') {
        if (prop === 'active') targetEnt.active = Boolean(val);
        else if (prop === 'visible') targetEnt.visible = Boolean(val);
        else if (prop === 'tag') targetEnt.tag = String(val);
        else if (prop === 'tags') targetEnt.tags = Array.isArray(val) ? val : [String(val)];
        else if (prop === 'zIndex') targetEnt.zIndex = Number(val);
        else if (prop === 'orderIndex') targetEnt.orderIndex = Number(val);
        else if (prop === 'opacity') targetEnt.opacity = Number(val);
        else targetEnt[prop] = val;
        boundCount++;
        continue;
      }

      // Ensure component container
      if (!targetEnt.components) targetEnt.components = {};
      if (!targetEnt.components[compName]) targetEnt.components[compName] = {};
      const comp = targetEnt.components[compName];

      // Component schema property assignment
      switch (compName) {
        case 'SpriteRenderer':
          if (prop === 'assetId') comp.assetId = resolveAsset(String(val));
          else if (prop === 'color') comp.color = String(val);
          else if (prop === 'opacity') comp.opacity = Number(val);
          else if (prop === 'sourceX') comp.sourceX = Number(val);
          else if (prop === 'sourceY') comp.sourceY = Number(val);
          else if (prop === 'sourceWidth') comp.sourceWidth = Number(val);
          else if (prop === 'sourceHeight') comp.sourceHeight = Number(val);
          else if (prop === 'filterMode') comp.filterMode = String(val);
          else if (prop === 'useSDF') comp.useSDF = Boolean(val);
          else comp[prop] = val;
          break;

        case 'TextRenderer':
          if (prop === 'value' || prop === 'text' || prop === 'content') comp.value = val !== undefined && val !== null ? String(val) : '';
          else if (prop === 'assetId' || prop === 'fontAsset') comp.assetId = resolveAsset(String(val));
          else if (prop === 'fontSize') comp.fontSize = Number(val);
          else if (prop === 'color') comp.color = String(val);
          else if (prop === 'opacity') comp.opacity = Number(val);
          else if (prop === 'align') comp.align = String(val);
          else if (prop === 'alignLine' || prop === 'alignV' || prop === 'verticalAlign') comp.alignLine = String(val);
          else if (prop === 'maxLine') comp.maxLine = Math.max(1, Number(val));
          else if (prop === 'autoLine') comp.autoLine = Boolean(val);
          else if (prop === 'lineSpacing') comp.lineSpacing = Number(val);
          else if (prop === 'letterSpacing') comp.letterSpacing = Number(val);
          else if (prop === 'overflow') comp.overflow = String(val);
          else if (prop === 'outlineWidth') comp.outlineWidth = Number(val);
          else if (prop === 'outlineColor') comp.outlineColor = String(val);
          else if (prop === 'shadowEnabled') comp.shadowEnabled = Boolean(val);
          else if (prop === 'shadowColor') comp.shadowColor = String(val);
          else if (prop === 'shadowOpacity') comp.shadowOpacity = Number(val);
          else if (prop === 'shadowOffsetX') comp.shadowOffsetX = Number(val);
          else if (prop === 'shadowOffsetY') comp.shadowOffsetY = Number(val);
          else if (prop === 'shadowBlur') comp.shadowBlur = Number(val);
          else comp[prop] = val;
          break;

        case 'Transform':
        case 'UITransform': {
          const comps = [targetEnt.components.UITransform, targetEnt.components.Transform].filter(Boolean);
          for (const c of comps) {
            if (prop === 'x') c.x = Number(val);
            else if (prop === 'y') c.y = Number(val);
            else if (prop === 'rotation') c.rotation = Number(val);
            else if (prop === 'scaleX') c.scaleX = Number(val);
            else if (prop === 'scaleY') c.scaleY = Number(val);
            else if (prop === 'scale') { c.scaleX = Number(val); c.scaleY = Number(val); }
            else if (prop === 'pivotX') c.pivotX = Number(val);
            else if (prop === 'pivotY') c.pivotY = Number(val);
            else if (prop === 'flipX') c.flipX = Boolean(val);
            else if (prop === 'flipY') c.flipY = Boolean(val);
            else if (prop === 'width') c.width = Number(val);
            else if (prop === 'height') c.height = Number(val);
            else if (prop === 'size') { c.width = Number(val); c.height = Number(val); }
            else if (prop === 'isRatioLocked') c.isRatioLocked = Boolean(val);
            else if (prop === 'isScaleLocked') c.isScaleLocked = Boolean(val);
            else if (prop === 'anchorX') c.anchorX = Number(val);
            else if (prop === 'anchorY') c.anchorY = Number(val);
            else c[prop] = val;
          }
          break;
        }

        case 'Audio':
          if (prop === 'assetId') comp.assetId = resolveAsset(String(val));
          else if (prop === 'audioType') comp.audioType = String(val);
          else if (prop === 'volume') comp.volume = Number(val);
          else if (prop === 'pitch') comp.pitch = Number(val);
          else if (prop === 'isMute') comp.isMute = Boolean(val);
          else if (prop === 'loop') comp.loop = Boolean(val);
          else if (prop === 'autoplay') comp.autoplay = Boolean(val);
          else if (prop === 'spatial') comp.spatial = Boolean(val);
          else if (prop === 'persist') comp.persist = Boolean(val);
          else if (prop === 'fadeIn') comp.fadeIn = Number(val);
          else if (prop === 'fadeOut') comp.fadeOut = Number(val);
          else if (prop === 'refDistance') comp.refDistance = Number(val);
          else if (prop === 'maxDistance') comp.maxDistance = Number(val);
          else comp[prop] = val;
          break;

        case 'Collider':
          if (prop === 'data' && Array.isArray(val)) comp.data = val;
          else if (prop === 'enabled') {
            comp.enabled = Boolean(val);
            if (Array.isArray(comp.data)) comp.data.forEach(s => s.enabled = Boolean(val));
          } else {
            if (Array.isArray(comp.data) && comp.data.length > 0) {
              const shapeIdx = typeof rule.shapeIndex === 'number' ? rule.shapeIndex : 0;
              if (comp.data[shapeIdx]) comp.data[shapeIdx][prop] = val;
            }
            comp[prop] = val;
          }
          break;

        case 'Physics':
          if (prop === 'enabled') comp.enabled = Boolean(val);
          else if (prop === 'motionMode') comp.motionMode = String(val);
          else if (prop === 'gravityScale') comp.gravityScale = Number(val);
          else if (prop === 'drag') comp.drag = Number(val);
          else if (prop === 'isFrozen') comp.isFrozen = Boolean(val);
          else if (prop === 'velocityX') comp.velocityX = Number(val);
          else if (prop === 'velocityY') comp.velocityY = Number(val);
          else if (prop === 'isGrounded') comp.isGrounded = Boolean(val);
          else if (prop === 'movementState') comp.movementState = String(val);
          else if (prop === 'alignToSlope') comp.alignToSlope = Boolean(val);
          else if (prop === 'slopeAdaptSpeed') comp.slopeAdaptSpeed = Number(val);
          else if (prop === 'maxSlopeAngle') comp.maxSlopeAngle = Number(val);
          else if (prop === 'keepColliderUpright') comp.keepColliderUpright = Boolean(val);
          else if (prop === 'type') comp.type = String(val);
          else if (prop === 'mass') comp.mass = Number(val);
          else comp[prop] = val;
          break;

        case 'SpriteAnimator':
          if (prop === 'currentClip' || prop === 'clip') comp.currentClip = String(val);
          else if (prop === 'active') comp.active = Boolean(val);
          else if (prop === 'isPlaying') comp.isPlaying = Boolean(val);
          else if (prop === 'clips' && Array.isArray(val)) comp.clips = val;
          else comp[prop] = val;
          break;

        case 'ShapeRenderer':
          if (prop === 'color') comp.color = String(val);
          else if (prop === 'opacity') comp.opacity = Number(val);
          else if (prop === 'isFilled') comp.isFilled = Boolean(val);
          else if (prop === 'fillOpacity') comp.fillOpacity = Number(val);
          else if (prop === 'outlineWidth') comp.outlineWidth = Number(val);
          else if (prop === 'outlineColor') comp.outlineColor = String(val);
          else if (prop === 'outlineOpacity') comp.outlineOpacity = Number(val);
          else if (prop === 'type') comp.type = String(val);
          else if (prop === 'elements' && Array.isArray(val)) comp.elements = val;
          else if (prop === 'enablePolygonCollision') comp.enablePolygonCollision = Boolean(val);
          else if (prop === 'enableSegmentCollision') comp.enableSegmentCollision = Boolean(val);
          else if (prop === 'enableCircleCollision') comp.enableCircleCollision = Boolean(val);
          else comp[prop] = val;
          break;

        case 'Tilemap':
          if (prop === 'width') comp.width = Number(val);
          else if (prop === 'height') comp.height = Number(val);
          else if (prop === 'assetId') comp.assetId = resolveAsset(String(val));
          else if (prop === 'opacity') comp.opacity = Number(val);
          else if (prop === 'isSolid') comp.isSolid = Boolean(val);
          else if (prop === 'filterMode') comp.filterMode = String(val);
          else if (prop === 'data') comp.data = typeof val === 'object' && val !== null ? val : {};
          else comp[prop] = val;
          break;

        default:
          comp[prop] = val;
          break;
      }

      boundCount++;
    }

    const finalTargetId = root.scriptId || root.id || '';
    outputs.targetEntity = finalTargetId;
    outputs.boundCount = boundCount;
    outputs.execOut = true;

    return {
      execOut: true,
      targetEntity: finalTargetId,
      boundCount
    };
  }

  // Processes a multi-touch virtual analog joystick controlling base/knob UITransform
  processVirtualAnalog(stateOrParams, inputsOrContext, outputsMaybe, contextMaybe) {
    const isDirect = (arguments.length <= 2 && typeof stateOrParams === 'object' && !outputsMaybe && !contextMaybe);
    const inputs = isDirect ? stateOrParams : (inputsOrContext || {});
    const context = isDirect ? inputsOrContext : contextMaybe;
    const state = isDirect ? (context && context.state ? context.state : {}) : (stateOrParams || {});
    const outputs = (!isDirect && outputsMaybe) ? outputsMaybe : {};

    const baseName = typeof inputs.baseEntity === 'string' ? inputs.baseEntity.trim() : '';
    const knobName = typeof inputs.knobEntity === 'string' ? inputs.knobEntity.trim() : '';

    const resolveEntity = (name) => {
      if (!name || !context?.entity || typeof context.entity.get !== 'function') return null;
      return context.entity.get(name) || null;
    };

    const baseEnt = resolveEntity(baseName);
    const knobEnt = resolveEntity(knobName);

    if (!baseEnt || !knobEnt) {
      if (context?.console?.warn) {
        if (!baseEnt && baseName) context.console.warn('[VirtualAnalog] Base entity not found: ' + baseName);
        if (!knobEnt && knobName) context.console.warn('[VirtualAnalog] Knob entity not found: ' + knobName);
      }
      outputs.execOut = true;
      return {
        execOut: true,
        onStart: false,
        onChange: false,
        onEnd: false,
        axisX: 0,
        axisY: 0,
        magnitude: 0,
        angle: 0,
        isActive: false
      };
    }

    const tBase = baseEnt.components && (baseEnt.components.UITransform || baseEnt.components.Transform);
    const tKnob = knobEnt.components && (knobEnt.components.UITransform || knobEnt.components.Transform);
    if (!tBase || !tKnob) {
      outputs.execOut = true;
      return {
        execOut: true,
        onStart: false,
        onChange: false,
        onEnd: false,
        axisX: 0,
        axisY: 0,
        magnitude: 0,
        angle: 0,
        isActive: false
      };
    }

    const defaultRadius = Math.min(tBase.width || 0, tBase.height || 0) * 0.5 || 80;
    const rawRadius = Number(inputs.maxRadius);
    const maxRadius = (Number.isFinite(rawRadius) && rawRadius > 0) ? rawRadius : defaultRadius;
    const rawDeadZone = Number(inputs.deadZone);
    const deadZone = Number.isFinite(rawDeadZone) ? Math.max(0, Math.min(0.99, rawDeadZone)) : 0.15;
    const mode = inputs.mode === 'floating' ? 'floating' : 'fixed';
    const isInteractive = inputs.isInteractive !== false;

    state.config = { maxRadius, deadZone, mode, isInteractive };

    const getEntityCenter = (entity, t) => {
      const gt = this.getGlobalTransform(entity, context);
      const w = t.width || 0;
      const h = t.height || 0;
      const px = typeof t.pivotX === 'number' ? t.pivotX : 0.5;
      const py = typeof t.pivotY === 'number' ? t.pivotY : 0.5;
      return {
        x: gt.x + (0.5 - px) * w,
        y: gt.y + (0.5 - py) * h
      };
    };

    const toUICoords = (px, py) => {
      const game = this.game || context?.game;
      const input = (context && context.input) || (game && game.input);
      const canvas = game?.renderer?.canvas || game?.renderer?.gl?.canvas || input?.mouse?.canvas;
      const canvasW = canvas?.width || 1920;
      const canvasH = canvas?.height || 1080;
      const uiSettings = game?.world?.settings?.ui || { width: 1920, height: 1080 };
      const activeUI = (uiSettings.scaleMode === 'expand' && game?.world?._uiViewport)
        ? game.world._uiViewport
        : uiSettings;
      const uiW = activeUI.width || 1920;
      const uiH = activeUI.height || 1080;
      return {
        x: canvasW === uiW ? px : (px / canvasW) * uiW,
        y: canvasH === uiH ? py : (py / canvasH) * uiH
      };
    };

    if (!state.isInitialized || state.baseId !== baseEnt.id || state.knobId !== knobEnt.id) {
      if (state.pointerId !== null && state.pointerId !== 'mouse') {
        const prevInput = (context && context.input) || (this.game && this.game.input);
        if (prevInput && typeof prevInput.releaseTouch === 'function') {
          prevInput.releaseTouch(state.pointerId, state.ownerKey);
        }
      }
      state.isInitialized = true;
      state.baseId = baseEnt.id;
      state.knobId = knobEnt.id;
      state.ownerKey = `virtualAnalog:${context?.node?.id || baseEnt.id}:${knobEnt.id}:${Math.random().toString(36).slice(2, 8)}`;
      state.pointerId = null;
      state.isActive = false;
      state.floatingActive = false;
      state.axisX = 0;
      state.axisY = 0;
      state.magnitude = 0;
      state.angle = 0;
      state.mouseWasDown = false;
      state.isChild = Boolean(
        knobEnt.parentId &&
        (knobEnt.parentId === baseEnt.id || knobEnt.parentId === baseEnt.scriptId)
      );
      state.baseHomeX = typeof tBase.x === 'number' ? tBase.x : 0;
      state.baseHomeY = typeof tBase.y === 'number' ? tBase.y : 0;
      state.knobHomeX = typeof tKnob.x === 'number' ? tKnob.x : 0;
      state.knobHomeY = typeof tKnob.y === 'number' ? tKnob.y : 0;
      const initCenter = getEntityCenter(baseEnt, tBase);
      state.homeCenterX = initCenter.x;
      state.homeCenterY = initCenter.y;
      state.activeCenterX = initCenter.x;
      state.activeCenterY = initCenter.y;
    }

    const self = this;

    const resetVisual = () => {
      if (state.floatingActive) {
        tBase.x = state.baseHomeX;
        tBase.y = state.baseHomeY;
        state.floatingActive = false;
      }
      tKnob.x = state.knobHomeX;
      tKnob.y = state.knobHomeY;
      state.activeCenterX = state.homeCenterX;
      state.activeCenterY = state.homeCenterY;
    };

    const setOutputValues = (axisX, axisY, magnitude, angle, isActive, onStart, onChange, onEnd) => {
      outputs.axisX = axisX;
      outputs.axisY = axisY;
      outputs.magnitude = magnitude;
      outputs.angle = angle;
      outputs.isActive = isActive;
      outputs.onStart = onStart;
      outputs.onChange = onChange;
      outputs.onEnd = onEnd;
    };

    const releasePointer = (input) => {
      const prevId = state.pointerId;
      if (prevId !== null && prevId !== 'mouse' && input && typeof input.releaseTouch === 'function') {
        input.releaseTouch(prevId, state.ownerKey);
      }
      const wasActive = state.isActive;
      state.pointerId = null;
      state.isActive = false;
      state.axisX = 0;
      state.axisY = 0;
      state.magnitude = 0;
      state.angle = 0;
      resetVisual();
      setOutputValues(0, 0, 0, 0, false, false, false, wasActive);
      if (wasActive && typeof context?.triggerFlow === 'function') {
        context.triggerFlow('onEnd');
      }
    };

    const processInput = () => {
      const cfg = state.config;
      const input = (context && context.input) || (self.game && self.game.input);
      let onStart = false;
      let onChange = false;
      let onEnd = false;

      if (!cfg.isInteractive || !self.isEntityInteractable(baseEnt, context)) {
        if (state.pointerId !== null || state.isActive) {
          releasePointer(input);
        } else {
          setOutputValues(0, 0, 0, 0, false, false, false, false);
        }
        return;
      }

      if (!input) {
        setOutputValues(state.axisX, state.axisY, state.magnitude, state.angle, state.isActive, false, false, false);
        return;
      }

      const touches = typeof input.getTouches === 'function' ? input.getTouches(baseEnt) : [];
      const mouse = typeof input.getMouse === 'function' ? input.getMouse(baseEnt) : input.mouse;
      const mouseIsDown = Boolean(mouse && typeof mouse.isDown === 'function' && (mouse.isDown(0) || mouse.isDown('left')));
      const mouseIsPressed = Boolean(mouse && typeof mouse.isPressed === 'function' && (mouse.isPressed(0) || mouse.isPressed('left')));
      const mouseJustPressed = mouseIsPressed || (mouseIsDown && !state.mouseWasDown);
      state.mouseWasDown = mouseIsDown;

      let activePoint = null;

      if (state.pointerId !== null) {
        if (state.pointerId === 'mouse') {
          if (mouseIsDown && mouse) {
            activePoint = toUICoords(mouse.x, mouse.y);
          } else {
            releasePointer(input);
            return;
          }
        } else {
          const found = touches.find(t => t.id === state.pointerId);
          if (found) {
            activePoint = toUICoords(found.x, found.y);
          } else {
            releasePointer(input);
            return;
          }
        }
      } else {
        const hitBase = (uiPt) => {
          const center = getEntityCenter(baseEnt, tBase);
          if (cfg.mode === 'floating') {
            const halfW = (tBase.width || cfg.maxRadius * 2) * 0.5;
            const halfH = (tBase.height || cfg.maxRadius * 2) * 0.5;
            return Math.abs(uiPt.x - center.x) <= halfW && Math.abs(uiPt.y - center.y) <= halfH;
          }
          return Math.hypot(uiPt.x - center.x, uiPt.y - center.y) <= cfg.maxRadius;
        };

        for (let i = 0; i < touches.length; i++) {
          const t = touches[i];
          const claimed = typeof input.isTouchClaimed === 'function'
            ? input.isTouchClaimed(t.id, state.ownerKey)
            : false;
          if (claimed) continue;

          const uiPt = toUICoords(t.x, t.y);
          if (hitBase(uiPt)) {
            const ok = typeof input.claimTouch === 'function'
              ? input.claimTouch(t.id, state.ownerKey)
              : true;
            if (ok) {
              state.pointerId = t.id;
              activePoint = uiPt;
              break;
            }
          }
        }

        if (state.pointerId === null && touches.length === 0 && mouse && mouseJustPressed) {
          const uiPt = toUICoords(mouse.x, mouse.y);
          if (hitBase(uiPt)) {
            state.pointerId = 'mouse';
            activePoint = uiPt;
          }
        }

        if (state.pointerId !== null && activePoint) {
          state.isActive = true;
          onStart = true;
          const prevCenter = getEntityCenter(baseEnt, tBase);
          state.homeCenterX = prevCenter.x - ((typeof tBase.x === 'number' ? tBase.x : 0) - state.baseHomeX);
          state.homeCenterY = prevCenter.y - ((typeof tBase.y === 'number' ? tBase.y : 0) - state.baseHomeY);

          if (cfg.mode === 'floating') {
            tBase.x = state.baseHomeX + (activePoint.x - state.homeCenterX);
            tBase.y = state.baseHomeY + (activePoint.y - state.homeCenterY);
            state.activeCenterX = activePoint.x;
            state.activeCenterY = activePoint.y;
            state.floatingActive = true;
          } else {
            state.activeCenterX = prevCenter.x;
            state.activeCenterY = prevCenter.y;
          }
        }
      }

      if (!state.isActive || !activePoint) {
        setOutputValues(0, 0, 0, 0, false, false, false, false);
        return;
      }

      const dx = activePoint.x - state.activeCenterX;
      const dy = activePoint.y - state.activeCenterY;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, cfg.maxRadius);
      const nx = dist > 0 ? dx / dist : 0;
      const ny = dist > 0 ? dy / dist : 0;

      const offsetX = nx * clampedDist;
      const offsetY = ny * clampedDist;
      if (state.isChild) {
        tKnob.x = state.knobHomeX + offsetX;
        tKnob.y = state.knobHomeY + offsetY;
      } else {
        tKnob.x = state.knobHomeX + (state.activeCenterX - state.homeCenterX) + offsetX;
        tKnob.y = state.knobHomeY + (state.activeCenterY - state.homeCenterY) + offsetY;
      }

      const rawMag = cfg.maxRadius > 0 ? (clampedDist / cfg.maxRadius) : 0;
      let nextX = 0;
      let nextY = 0;
      let nextMag = 0;
      let nextAngle = 0;

      if (rawMag > cfg.deadZone) {
        const scaledMag = (rawMag - cfg.deadZone) / (1 - cfg.deadZone);
        nextX = Number((nx * scaledMag).toFixed(4));
        nextY = Number((ny * scaledMag).toFixed(4));
        nextMag = Number(Math.min(1, scaledMag).toFixed(4));
        nextAngle = Number(Math.atan2(ny, nx).toFixed(4));
      }

      if (nextX !== state.axisX || nextY !== state.axisY || nextMag !== state.magnitude) {
        onChange = true;
      }

      state.axisX = nextX;
      state.axisY = nextY;
      state.magnitude = nextMag;
      state.angle = nextAngle;

      setOutputValues(nextX, nextY, nextMag, nextAngle, true, onStart, onChange, onEnd);

      if (typeof context?.triggerFlow === 'function') {
        if (onStart) context.triggerFlow('onStart');
        if (onChange) context.triggerFlow('onChange');
      }
    };

    processInput();

    if (!state.hasTickListener && typeof context?.onTick === 'function') {
      state.hasTickListener = true;
      context.onTick(() => {
        processInput();
      });
    }

    outputs.execOut = true;
    const result = {
      execOut: true,
      onStart: Boolean(outputs.onStart),
      onChange: Boolean(outputs.onChange),
      onEnd: Boolean(outputs.onEnd),
      axisX: state.axisX,
      axisY: state.axisY,
      magnitude: state.magnitude,
      angle: state.angle,
      isActive: state.isActive
    };
    Object.assign(outputs, result);
    return result;
  }

  createFacade(contextParams) {
    const game = this.game;
    const getCtx = (ctx) => ctx || contextParams.context;

    return {
      isUiLayer: (layerId) => {
        const uiLayerIds = new Set((game.world?.layersUI || []).map(l => l.id));
        return uiLayerIds.has(layerId);
      },

      dispatchEvent: (event) => {
        const canvas = game.renderer?.gl?.canvas || game.renderer?.canvas || game.canvas;
        if (canvas && typeof canvas.dispatchEvent === 'function') {
          canvas.dispatchEvent(event);
        }
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          window.dispatchEvent(event);
        }
      },

      notify: (message, source = 'Notification', type = 'log') => {
        this.contextSystem.consoleHandler.notify(contextParams, message, source, type);
      },

      getGlobalTransform: (entity, ctx) => this.getGlobalTransform(entity, getCtx(ctx)),
      isEntityInteractable: (entity, ctx) => this.isEntityInteractable(entity, getCtx(ctx)),
      isPointerOver: (entity, padX, padY, ctx) => this.isPointerOver(entity, padX, padY, getCtx(ctx)),
      resolveAudioBus: (key) => this.resolveAudioBus(key),
      updateSliderVisual: (s, volume, ctx) => this.updateSliderVisual(s, volume, getCtx(ctx)),
      processVolumeSliders: (state, config, inputs, outputs, ctx) => this.processVolumeSliders(state, config, inputs, outputs, getCtx(ctx)),
      processAtomicSlider: (state, inputs, outputs, ctx) => this.processAtomicSlider(state, inputs, outputs, getCtx(ctx)),
      processSwitchButton: (state, inputs, outputs, isImage, ctx) => this.processSwitchButton(state, inputs, outputs, isImage, getCtx(ctx)),
      processGridSpawner: (state, inputs, outputs, ctx) => this.processGridSpawner(state, inputs, outputs, getCtx(ctx)),
      processPrefabBinder: (state, inputs, outputs, ctx) => this.processPrefabBinder(state, inputs, outputs, getCtx(ctx)),
      processVirtualAnalog: (state, inputs, outputs, ctx) => this.processVirtualAnalog(state, inputs, outputs, getCtx(ctx))
    };
  }
}

__exports.UIContextHandler = UIContextHandler;
};
// === Module: Script/contract/codePanelContract.js ===
__reg.m["Script/contract/codePanelContract.js"] = function(__require, __exports, __module) {
const { CONTEXT_NAMESPACES, CONTEXT_ASSERT_METHODS, CONTEXT_CONSOLE_METHODS, CONTEXT_ROOT_METHODS, CONTEXT_ROOT_PROPERTIES } = __require("Script/contract/contextContract.js");

const CODE_PANEL_PARAM_NAMES = Object.freeze([
  'inputs',
  'outputs',
  'context',
  'node'
]);

const VALID_CONTEXT_PROPERTIES = Object.freeze(new Set([
  ...CONTEXT_NAMESPACES,
  ...CONTEXT_ROOT_METHODS,
  ...CONTEXT_ROOT_PROPERTIES
]));

// Strips single-line and multi-line comments while preserving string literals
function stripComments(code) {
  if (typeof code !== 'string') return '';
  return code.replace(
    /("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/.*/g,
    (match, quoted) => (quoted ? quoted : '')
  );
}

const stripStringsAndComments = stripComments;

// Extracts input port identifier names read in code
function extractUsedInputs(code) {
  if (!code || typeof code !== 'string') return [];
  const clean = stripComments(code);
  const matches = [
    ...[...clean.matchAll(/\binputs\[\s*['"]([^'"]+)['"]\s*\]/g)].map(m => m[1]),
    ...[...clean.matchAll(/\binputs\.([A-Za-z0-9_$]+)/g)].map(m => m[1])
  ];
  return [...new Set(matches)];
}

// Extracts output port identifier names assigned or referenced in code
function extractUsedOutputs(code) {
  if (!code || typeof code !== 'string') return [];
  const clean = stripComments(code);
  const matches = [
    ...[...clean.matchAll(/\boutputs\[\s*['"]([^'"]+)['"]\s*\]/g)].map(m => m[1]),
    ...[...clean.matchAll(/\boutputs\.([A-Za-z0-9_$]+)\s*[+\-*/%&|^]?=/g)].map(m => m[1]),
    ...[...clean.matchAll(/\bcontext\.triggerFlow\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1])
  ];
  return [...new Set(matches)];
}

// Extracts local variable keys referenced in code
function extractUsedLocalVariables(code) {
  if (!code || typeof code !== 'string') return [];
  const clean = stripComments(code);
  const localGetMatches = [...clean.matchAll(/\bcontext\.getLocal\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  const localSetMatches = [...clean.matchAll(/\bcontext\.setLocal\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  return [...new Set([...localGetMatches, ...localSetMatches])];
}

// Extracts global variable keys referenced in code
function extractUsedGlobalVariables(code) {
  if (!code || typeof code !== 'string') return [];
  const clean = stripComments(code);
  const globalGetMatches = [...clean.matchAll(/\bcontext\.getGlobal\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  const globalSetMatches = [...clean.matchAll(/\bcontext\.setGlobal\(\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  return [...new Set([...globalGetMatches, ...globalSetMatches])];
}

// Extracts all property accesses on context
function extractContextAccesses(code) {
  if (!code || typeof code !== 'string') return [];
  const clean = stripComments(code);
  const matches = [
    ...[...clean.matchAll(/\bcontext\.([A-Za-z0-9_$]+)/g)].map(m => m[1]),
    ...[...clean.matchAll(/\bcontext\[\s*['"]([^'"]+)['"]\s*\]/g)].map(m => m[1])
  ];
  return [...new Set(matches)];
}

// Validates a node's code against input/output ports, variables, and context API
function validateCodePanelContract(code, options = {}) {
  const targetNode = options.node || null;
  const localVariables = Array.isArray(options.localVariables) ? options.localVariables : [];
  const globalVariables = Array.isArray(options.globalVariables) ? options.globalVariables : [];

  if (!targetNode) {
    return {
      isValid: true,
      hasSyntaxError: false,
      syntaxError: null,
      issues: [],
      usedInputsCount: 0,
      usedOutputsCount: 0,
      usedVarsCount: 0,
      metadata: {
        usedInputKeys: [],
        usedOutputKeys: [],
        usedLocalVars: [],
        usedGlobalVars: [],
        unrecognizedContextProps: []
      }
    };
  }

  const codeStr = String(code || '');
  const issues = [];
  let hasSyntaxError = false;
  let syntaxError = null;

  // Basic syntax verification
  if (codeStr.trim().length > 0) {
    try {
      new Function('inputs', 'outputs', 'context', 'node', codeStr);
    } catch (err) {
      hasSyntaxError = true;
      syntaxError = err.message;
      issues.push(`Syntax error: ${err.message}`);
    }
  }

  // Ports validation
  const usedInputKeys = extractUsedInputs(codeStr);
  const usedOutputKeys = extractUsedOutputs(codeStr);

  const dynamicMode = targetNode.dynamicMode || targetNode.data?.dynamicMode || 'none';
  const propertyOptions = targetNode.data?.propertyOptions || targetNode.propertyOptions || [];
  const propertyOptionKeys = propertyOptions.map(p => p.value).filter(Boolean);

  const dynamicInputKeys = (dynamicMode === 'inputProperty' || (propertyOptions.length > 0 && dynamicMode !== 'outputProperty')) ? propertyOptionKeys : [];
  const dynamicOutputKeys = (dynamicMode === 'outputProperty' || (propertyOptions.length > 0 && dynamicMode !== 'inputProperty')) ? propertyOptionKeys : [];

  const allValidInputIdentifiers = [
    ...(targetNode.inputs?.flatMap(p => [p.label, p.id]).filter(Boolean) || []),
    ...dynamicInputKeys
  ];
  const allValidOutputIdentifiers = [
    ...(targetNode.outputs?.flatMap(p => [p.label, p.id]).filter(Boolean) || []),
    ...dynamicOutputKeys
  ];

  usedInputKeys.forEach(inputKey => {
    const isDynamicAllowed = 
      (dynamicMode === 'switch' && /^case\d+$/.test(inputKey)) ||
      (dynamicMode === 'keyboard' && /^key\d+$/.test(inputKey)) ||
      (dynamicMode === 'sequential' && /^v\d+$/.test(inputKey));

    if (!allValidInputIdentifiers.includes(inputKey) && !isDynamicAllowed) {
      issues.push(`Input '${inputKey}' is used in code, but is not defined in Node Input Ports.`);
    }
  });

  usedOutputKeys.forEach(outputKey => {
    const isDynamicAllowed = 
      (dynamicMode === 'switch' && /^onCase\d+$/.test(outputKey)) ||
      (dynamicMode === 'keyboard' && /^onKey\d+$/.test(outputKey)) ||
      (dynamicMode === 'sequential' && /^v\d+$/.test(outputKey));

    if (!allValidOutputIdentifiers.includes(outputKey) && !isDynamicAllowed) {
      issues.push(`Output '${outputKey}' is set in code, but is not defined in Node Output Ports.`);
    }
  });

  const dataInputPorts = (targetNode.inputs || []).filter(p => {
    const dType = String(p.dataType || '').toLowerCase();
    return dType !== 'execution';
  });

  const definedOutputPorts = targetNode.outputs || [];

  let matchedInputsCount = 0;
  dataInputPorts.forEach(port => {
    const isUsed = (port.label && usedInputKeys.includes(port.label)) || (port.id && usedInputKeys.includes(port.id));
    if (isUsed) {
      matchedInputsCount++;
    } else {
      issues.push(`Input Port '${port.label || port.id}' is defined on node, but never read in code.`);
    }
  });

  let matchedOutputsCount = 0;
  definedOutputPorts.forEach(port => {
    const isUsed = (port.label && usedOutputKeys.includes(port.label)) || (port.id && usedOutputKeys.includes(port.id));
    if (isUsed) {
      matchedOutputsCount++;
    } else {
      issues.push(`Output Port '${port.label || port.id}' is defined on node, but never set in code.`);
    }
  });

  // Variables validation
  const usedLocalVars = extractUsedLocalVariables(codeStr);
  const usedGlobalVars = extractUsedGlobalVariables(codeStr);

  const definedLocalVars = localVariables.flatMap(v => [v.name, v.id]).filter(Boolean);
  const definedGlobalVars = globalVariables.flatMap(v => [v.name, v.id]).filter(Boolean);

  usedLocalVars.forEach(varKey => {
    if (!definedLocalVars.includes(varKey)) {
      issues.push(`Local Variable '${varKey}' is referenced in code, but not defined in Script Variables.`);
    }
  });

  usedGlobalVars.forEach(varKey => {
    if (!definedGlobalVars.includes(varKey)) {
      issues.push(`Global Variable '${varKey}' is referenced in code, but not defined in Project Global Variables.`);
    }
  });

  // Context API conformance check
  const contextAccesses = extractContextAccesses(codeStr);
  const unrecognizedContextProps = [];
  contextAccesses.forEach(prop => {
    if (!VALID_CONTEXT_PROPERTIES.has(prop)) {
      unrecognizedContextProps.push(prop);
      issues.push(`Context property 'context.${prop}' is not defined in ContextSystem contract.`);
    }
  });

  return {
    isValid: issues.length === 0,
    hasSyntaxError,
    syntaxError,
    issues,
    usedInputsCount: matchedInputsCount,
    usedOutputsCount: matchedOutputsCount,
    usedVarsCount: usedLocalVars.length + usedGlobalVars.length,
    metadata: {
      usedInputKeys,
      usedOutputKeys,
      usedLocalVars,
      usedGlobalVars,
      unrecognizedContextProps
    }
  };
}

// Generates initial boilerplate code for a node based on its defined ports
function generateDefaultNodeCode(node) {
  if (!node) return '// Write your node logic here...\n';

  const inputs = (node.inputs || []).filter(p => p.dataType !== 'execution');
  const outputs = (node.outputs || []).filter(p => p.dataType !== 'execution');
  const hasExecOut = (node.outputs || []).some(p => p.dataType === 'execution');

  const lines = [];

  if (inputs.length > 0) {
    lines.push('// 1. Read input values');
    inputs.forEach(port => {
      const portKey = port.label || port.id;
      const varName = port.id || 'val';
      lines.push(`const ${varName} = inputs['${portKey}'];`);
    });
    lines.push('');
  }

  lines.push('// 2. Execute node computation');

  if (outputs.length > 0) {
    lines.push('// 3. Set output values');
    outputs.forEach(port => {
      const portKey = port.label || port.id;
      lines.push(`outputs['${portKey}'] = null;`);
    });
  }

  if (hasExecOut) {
    lines.push('');
    lines.push('// 4. Trigger execution flow');
    lines.push('outputs.execOut = true;');
  }

  return lines.join('\n') + '\n';
}

__exports.stripComments = stripComments;
__exports.extractUsedInputs = extractUsedInputs;
__exports.extractUsedOutputs = extractUsedOutputs;
__exports.extractUsedLocalVariables = extractUsedLocalVariables;
__exports.extractUsedGlobalVariables = extractUsedGlobalVariables;
__exports.extractContextAccesses = extractContextAccesses;
__exports.validateCodePanelContract = validateCodePanelContract;
__exports.generateDefaultNodeCode = generateDefaultNodeCode;
__exports.CODE_PANEL_PARAM_NAMES = CODE_PANEL_PARAM_NAMES;
__exports.VALID_CONTEXT_PROPERTIES = VALID_CONTEXT_PROPERTIES;
__exports.stripStringsAndComments = stripStringsAndComments;
};
// === Module: Script/contract/contextContract.js ===
__reg.m["Script/contract/contextContract.js"] = function(__require, __exports, __module) {
// Top-level domain namespaces accessible on context
const CONTEXT_NAMESPACES = Object.freeze([
  'entity',
  'layer',
  'prefab',
  'collider',
  'input',
  'ui',
  'signal',
  'lifecycle',
  'transition',
  'camera',
  'scene',
  'state',
  'console',
  'assert',
  'audio',
  'storage',
  'shape',
  'asset',
  'global',
  'local'
]);

// Validation methods exposed by context.assert
const CONTEXT_ASSERT_METHODS = Object.freeze([
  'isTrue',
  'isFalse',
  'exists',
  'hasComponent',
  'isNumber',
  'isString',
  'isBoolean',
  'isObject',
  'isArray',
  'inRange',
  'fail'
]);

// Diagnostic logging methods exposed by context.console
const CONTEXT_CONSOLE_METHODS = Object.freeze([
  'log',
  'warn',
  'error'
]);

// Execution flow control and variable access methods on root context
const CONTEXT_ROOT_METHODS = Object.freeze([
  'onTick',
  'triggerFlow',
  'onGameStart',
  'onSceneStart',
  'onGamePause',
  'onGameResume',
  'onGameRestart',
  'onGameQuit',
  'onQuit',
  'isPaused',
  'notify',
  'getLocal',
  'setLocal',
  'getGlobal',
  'setGlobal',
  'getVariable',
  'hasVariable'
]);

// Built-in properties provided directly on the root context object
const CONTEXT_ROOT_PROPERTIES = Object.freeze([
  'owner',
  'node',
  'dt',
  'deltaTime',
  'state'
]);

__exports.CONTEXT_NAMESPACES = CONTEXT_NAMESPACES;
__exports.CONTEXT_ASSERT_METHODS = CONTEXT_ASSERT_METHODS;
__exports.CONTEXT_CONSOLE_METHODS = CONTEXT_CONSOLE_METHODS;
__exports.CONTEXT_ROOT_METHODS = CONTEXT_ROOT_METHODS;
__exports.CONTEXT_ROOT_PROPERTIES = CONTEXT_ROOT_PROPERTIES;
};
// === Module: Script/contract/index.js ===
__reg.m["Script/contract/index.js"] = function(__require, __exports, __module) {
Object.assign(__exports, __require("Script/contract/contextContract.js"));
Object.assign(__exports, __require("Script/contract/payloadShape.js"));
Object.assign(__exports, __require("Script/contract/codePanelContract.js"));

};
// === Module: Script/contract/payloadShape.js ===
__reg.m["Script/contract/payloadShape.js"] = function(__require, __exports, __module) {
// Validates baseline structural integrity of a serialized visual script payload
function checkPayloadBasic(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('[PayloadContract] Payload must be an object.');
  }
  if (!payload.id) {
    throw new Error('[PayloadContract] Payload must specify an id.');
  }
  if (!Array.isArray(payload.nodes)) {
    throw new Error('[PayloadContract] Payload.nodes must be an array.');
  }
}

__exports.checkPayloadBasic = checkPayloadBasic;
};
})();
//# sourceMappingURL=lupis.vm.js.map
