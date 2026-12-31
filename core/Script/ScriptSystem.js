import ScriptRunner from "./ScriptRunner.js";
import RenderUtils from "../Renderer/Scene/RenderUtils.js";

// Coordinates lifecycle, frame updates, and teardown of active script runner instances
export default class ScriptSystem {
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
