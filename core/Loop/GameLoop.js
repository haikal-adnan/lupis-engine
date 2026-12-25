import Config from "../Core/Config.js";

export default class GameLoop {
    constructor(game) {
        this.game = game;
        
        this.fps = Math.max(1, this.game.world.settings.tickRate || 60);
        this.interval = 1000 / this.fps;
        
        this.lastTime = performance.now();
        this._lastEditorRenderAt = 0;
        this.accumulator = 0;
        this.rafId = null;
        this.isSuspended = false;
        
        this.isFirstFrame = true;
        this.externalPaused = false;

        this._visibilityHandler = null;
        this._pageHideHandler = null;
        this._pageShowHandler = null;
    }

    _attachLifecycleListeners() {
        if (typeof document === "undefined" || this._visibilityHandler) return;

        this._visibilityHandler = () => {
            if (document.hidden) this._suspend();
            else this._resumeFromBackground();
        };
        this._pageHideHandler = () => this._suspend();
        this._pageShowHandler = () => this._resumeFromBackground();

        document.addEventListener("visibilitychange", this._visibilityHandler);
        if (typeof window !== "undefined") {
            window.addEventListener("pagehide", this._pageHideHandler);
            window.addEventListener("pageshow", this._pageShowHandler);
        }
    }

    _detachLifecycleListeners() {
        if (typeof document !== "undefined" && this._visibilityHandler) {
            document.removeEventListener("visibilitychange", this._visibilityHandler);
            this._visibilityHandler = null;
        }
        if (typeof window !== "undefined") {
            if (this._pageHideHandler) {
                window.removeEventListener("pagehide", this._pageHideHandler);
                this._pageHideHandler = null;
            }
            if (this._pageShowHandler) {
                window.removeEventListener("pageshow", this._pageShowHandler);
                this._pageShowHandler = null;
            }
        }
    }

    _suspend() {
        if (this.isSuspended || !this.game.isRunning) return;
        const suspendWhenHidden = this.game?.resourceProfile?.suspendWhenHidden
            ?? this.game?.world?.settings?.resources?.suspendWhenHidden
            ?? true;
        if (!suspendWhenHidden) return;
        this.isSuspended = true;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        const audioCtx = this.game.audioSystem?.context;
        if (audioCtx && audioCtx.state === "running" && typeof audioCtx.suspend === "function") {
            audioCtx.suspend().catch(() => {});
        }
        this.game.events?.emit("game:suspend");
    }

    _resumeFromBackground() {
        if (!this.isSuspended || !this.game.isRunning) return;
        this.isSuspended = false;
        this.lastTime = performance.now();
        this._lastEditorRenderAt = 0;
        this.accumulator = 0;
        if (!this.externalPaused) {
            this.game.markEditorDirty?.(500);
            if (!this.rafId) {
                this.rafId = requestAnimationFrame(t => this.loop(t));
            }
        }
        if (this.game.audioSystem && typeof this.game.audioSystem.unlockAudio === "function") {
            this.game.audioSystem.unlockAudio().catch(() => {});
        }
        this.game.events?.emit("game:resume-visibility");
    }

    wake() {
        if (!this.game.isRunning || this.isSuspended || this.externalPaused || this.rafId) return;
        this.lastTime = performance.now();
        this._lastEditorRenderAt = 0;
        this.rafId = requestAnimationFrame(t => this.loop(t));
    }

    setExternalPause(paused) {
        const shouldPause = Boolean(paused);
        if (this.externalPaused === shouldPause) return;
        this.externalPaused = shouldPause;
        if (shouldPause) {
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
        } else if (this.game.isRunning && !this.isSuspended) {
            this.lastTime = performance.now();
            this.accumulator = 0;
            this.game.markEditorDirty?.(500);
            this.wake();
        }
    }

    loop(now) {
        if (this.isSuspended || this.externalPaused || !this.game.isRunning) {
            this.rafId = null;
            return;
        }
        this.rafId = null;

        const currentTickRate = Math.max(1, this.game.world.settings.tickRate || 60);
        if (this.fps !== currentTickRate) {
            this.fps = currentTickRate;
            this.interval = 1000 / this.fps;
        }

        let delta = now - this.lastTime;
        this.lastTime = now;

        if (delta > 100) delta = this.interval;

        if (Config.ENGINE_MODE === "editor") {
            const mouse = this.game.input?.mouse;
            const touch = this.game.input?.touch;
            const isInteracting = Boolean(
                mouse?.buttons?.size ||
                touch?.active ||
                this.game.transform?.draggingMove ||
                this.game.transform?.draggingResize ||
                this.game.transform?.draggingRotate ||
                this.game.cameraController?.isDragging
            );
            const lastInputAt = Math.max(mouse?.lastActiveAt || 0, touch?.lastActiveAt || 0);
            const isRecentlyActive = (now - lastInputAt) < 500 || now < (this.game._editorActiveUntil || 0);

            if (isInteracting || isRecentlyActive) {
                const fpsCap = Number(this.game?.resourceProfile?.renderFpsCap) || 0;
                const minFrameMs = fpsCap > 0 ? (1000 / fpsCap) : 0;
                const shouldRender = minFrameMs <= 0 || this._lastEditorRenderAt === 0 || (now - this._lastEditorRenderAt) >= minFrameMs;

                if (shouldRender) {
                    const editorDelta = this._lastEditorRenderAt > 0
                        ? Math.min(100, now - this._lastEditorRenderAt)
                        : delta;
                    this._lastEditorRenderAt = now;
                    this.game.update(editorDelta / 1000);
                    this.game.render(1);
                }

                if (this.game.isRunning && !this.isSuspended && !this.externalPaused) {
                    this.rafId = requestAnimationFrame(t => this.loop(t));
                }
            }
            return;
        }

        // Continuous update step
        this.accumulator += delta;
        while (this.accumulator >= this.interval) {
            this.game.update(this.interval / 1000);
            this.accumulator -= this.interval;
        }

        const alpha = this.interval > 0 ? this.accumulator / this.interval : 1;
        this.game.render(alpha);

        if (this.game.isRunning && !this.isSuspended && !this.externalPaused) {
            this.rafId = requestAnimationFrame(t => this.loop(t));
        }
    }

    start() {
        if (this.game.isRunning) return;
        this.game.isRunning = true;
        this.isSuspended = false;
        this.externalPaused = false;
        
        this.isFirstFrame = true;
        
        this.lastTime = performance.now();
        this._lastEditorRenderAt = 0;
        this.accumulator = 0;
        this.game.markEditorDirty?.(500);
        this._attachLifecycleListeners();
        if (!this.rafId) {
            this.rafId = requestAnimationFrame(t => this.loop(t));
        }
    }

    stop() {
        this.game.isRunning = false;
        this.isSuspended = false;
        this.externalPaused = false;
        this._detachLifecycleListeners();
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }
}