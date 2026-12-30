import { MapToCanvasPixels } from "../Util/MapToCanvasPixels.js";

export default class Mouse {
    constructor(canvas, eventManager, onActivity = null) {
        this.canvas = canvas;
        this.eventManager = eventManager;
        this.onActivity = onActivity;
        this.x = 0;
        this.y = 0;
        this.buttons = new Set();
        this.pressedButtons = new Set();
        this.releasedButtons = new Set();
        this.wheel = 0;
        this.lastActiveAt = 0;
        this._cachedRect = null;
        this._resizeObserver = null;

        this._refreshRect = () => {
            if (!this.canvas || typeof this.canvas.getBoundingClientRect !== "function") {
                this._cachedRect = null;
                return null;
            }
            this._cachedRect = this.canvas.getBoundingClientRect();
            return this._cachedRect;
        };

        this._invalidateRect = () => {
            this._cachedRect = null;
        };

        if (typeof window !== "undefined") {
            window.addEventListener("resize", this._invalidateRect, { passive: true });
            window.addEventListener("orientationchange", this._invalidateRect, { passive: true });
            window.addEventListener("scroll", this._invalidateRect, { passive: true, capture: true });
        }

        if (this.canvas && typeof ResizeObserver !== "undefined") {
            this._resizeObserver = new ResizeObserver(this._invalidateRect);
            this._resizeObserver.observe(this.canvas);
        }

        this._move = e => {
            if (!this.canvas || typeof this.canvas.getBoundingClientRect !== "function") return;

            if (!this._cachedRect) {
                this._refreshRect();
            }
            const p = MapToCanvasPixels(e, this.canvas, this._cachedRect);
            this.x = p.px;
            this.y = p.py;
            this.lastActiveAt = typeof performance !== "undefined" ? performance.now() : Date.now();
            this.onActivity?.();
            
            if (this.eventManager) {
                this.eventManager.emit("input:pointermove", { x: this.x, y: this.y });
            }
        };

        this._down = e => {
            if (!this.buttons.has(e.button)) {
                this.pressedButtons.add(e.button);
            }
            this.buttons.add(e.button);
            this.lastActiveAt = typeof performance !== "undefined" ? performance.now() : Date.now();
            this.onActivity?.();

            let px = this.x;
            let py = this.y;
            if (this.canvas && typeof this.canvas.getBoundingClientRect === "function") {
                this._refreshRect();
                const p = MapToCanvasPixels(e, this.canvas, this._cachedRect);
                px = p.px;
                py = p.py;
                this.x = px;
                this.y = py;
            }
            
            if (this.eventManager) {
                const btnLabel = e.button === 0 ? 'left' : (e.button === 2 ? 'right' : 'middle');
                this.eventManager.emit("input:pointerdown", { 
                    button: btnLabel, 
                    x: px, 
                    y: py 
                });
            }
        };

        this._up = e => {
            if (this.buttons.has(e.button)) {
                this.buttons.delete(e.button);
                this.releasedButtons.add(e.button);
                this.lastActiveAt = typeof performance !== "undefined" ? performance.now() : Date.now();
                this.onActivity?.();

                let px = this.x;
                let py = this.y;
                if (this.canvas && typeof this.canvas.getBoundingClientRect === "function") {
                    if (!this._cachedRect) {
                        this._refreshRect();
                    }
                    const p = MapToCanvasPixels(e, this.canvas, this._cachedRect);
                    px = p.px;
                    py = p.py;
                }
                
                if (this.eventManager) {
                    this.eventManager.emit("input:pointerup", { 
                        button: e.button, 
                        x: px, 
                        y: py 
                    });
                }
            }
        };

        this._wheel = e => {
            e.preventDefault();
            this.wheel += e.deltaY;
            this.lastActiveAt = typeof performance !== "undefined" ? performance.now() : Date.now();
            this.onActivity?.();
        };

        this._contextMenu = e => e.preventDefault();

        this._blur = () => {
            this.buttons.clear();
            this.pressedButtons.clear();
            this.releasedButtons.clear();
        };
        window.addEventListener("blur", this._blur);

        if (this.canvas && typeof this.canvas.addEventListener === "function") {
            this.canvas.addEventListener("contextmenu", this._contextMenu);
            this.canvas.addEventListener("mousemove", this._move);
            this.canvas.addEventListener("mousedown", this._down);
            this.canvas.addEventListener("wheel", this._wheel, { passive: false });
            window.addEventListener("mouseup", this._up);
        }
    }

    isDown(btn) {
        const code = typeof btn === 'string' ? (btn === 'left' ? 0 : btn === 'right' ? 2 : 1) : btn;
        return this.buttons.has(code);
    }

    isPressed(btn) {
        const code = typeof btn === 'string' ? (btn === 'left' ? 0 : btn === 'right' ? 2 : 1) : btn;
        return this.pressedButtons.has(code);
    }

    isReleased(btn) {
        const code = typeof btn === 'string' ? (btn === 'left' ? 0 : btn === 'right' ? 2 : 1) : btn;
        return this.releasedButtons.has(code);
    }

    endFrame() {
        this.pressedButtons.clear();
        this.releasedButtons.clear();
    }

    consumeWheel() {
        const v = this.wheel;
        this.wheel = 0;
        return v;
    }

    destroy() {
        if (this.canvas && typeof this.canvas.removeEventListener === "function") {
            this.canvas.removeEventListener("mousemove", this._move);
            this.canvas.removeEventListener("mousedown", this._down);
            this.canvas.removeEventListener("wheel", this._wheel);
            this.canvas.removeEventListener("contextmenu", this._contextMenu);
        }
        window.removeEventListener("mouseup", this._up);
        window.removeEventListener("blur", this._blur);
        if (typeof window !== "undefined") {
            window.removeEventListener("resize", this._invalidateRect);
            window.removeEventListener("orientationchange", this._invalidateRect);
            window.removeEventListener("scroll", this._invalidateRect, { capture: true });
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        this._cachedRect = null;
    }
}