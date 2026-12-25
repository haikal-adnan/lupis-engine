import { MapToCanvasPixels } from "../Util/MapToCanvasPixels.js";

export default class Touch {
    constructor(canvas, eventManager = null, onActivity = null) {
        this.canvas = canvas;
        this.eventManager = eventManager;
        this.onActivity = onActivity;

        this.touches = [];
        this.active = false;
        this.lockScroll = false;

        this.primaryId = null;
        this.x = 0;
        this.y = 0;
        this.isDown = false;
        this.isPressed = false;
        this.isReleased = false;
        this.hasInteracted = false;
        this.lastActiveAt = 0;
        this._cachedRect = null;
        this._resizeObserver = null;

        const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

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

        const mapTouchPoint = (t) => {
            if (!this.canvas || typeof this.canvas.getBoundingClientRect !== "function") {
                return { px: this.x, py: this.y };
            }
            if (!this._cachedRect) {
                this._refreshRect();
            }
            return MapToCanvasPixels(
                { clientX: t.clientX, clientY: t.clientY },
                this.canvas,
                this._cachedRect
            );
        };

        this._globalBlocker = e => {
            if (this.lockScroll) {
                e.preventDefault();
            }
        };
        document.addEventListener("touchmove", this._globalBlocker, { passive: false });

        this._start = e => {
            this.lockScroll = true;
            this.active = true;
            e.preventDefault();
            this._refreshRect();
            this._updateTouches(e);

            if (this.primaryId === null && e.changedTouches && e.changedTouches.length > 0) {
                const t = e.changedTouches[0];
                const p = mapTouchPoint(t);
                this.primaryId = t.identifier;
                this.x = p.px;
                this.y = p.py;
                this.isDown = true;
                this.isPressed = true;
                this.hasInteracted = true;
                this.lastActiveAt = now();
                this.onActivity?.();

                if (this.eventManager) {
                    this.eventManager.emit("input:pointerdown", {
                        button: "left",
                        x: this.x,
                        y: this.y,
                        isTouch: true,
                        id: t.identifier
                    });
                }
            }
        };

        this._move = e => {
            if (this.lockScroll) {
                e.preventDefault();
            }
            this._updateTouches(e);

            if (this.primaryId !== null && e.changedTouches) {
                for (let t of e.changedTouches) {
                    if (t.identifier === this.primaryId) {
                        const p = mapTouchPoint(t);
                        this.x = p.px;
                        this.y = p.py;
                        this.lastActiveAt = now();
                        this.onActivity?.();

                        if (this.eventManager) {
                            this.eventManager.emit("input:pointermove", {
                                x: this.x,
                                y: this.y,
                                isTouch: true,
                                id: t.identifier
                            });
                        }
                        break;
                    }
                }
            }
        };

        this._end = e => {
            if (this.lockScroll) e.preventDefault();
            this._updateTouches(e);

            if (this.primaryId !== null && e.changedTouches) {
                for (let t of e.changedTouches) {
                    if (t.identifier === this.primaryId) {
                        const p = mapTouchPoint(t);
                        this.x = p.px;
                        this.y = p.py;
                        this.isDown = false;
                        this.isReleased = true;
                        this.primaryId = null;
                        this.lastActiveAt = now();
                        this.onActivity?.();

                        if (this.eventManager) {
                            this.eventManager.emit("input:pointerup", {
                                button: 0,
                                x: this.x,
                                y: this.y,
                                isTouch: true,
                                id: t.identifier
                            });
                        }
                        break;
                    }
                }
            }

            if (!e.touches || e.touches.length === 0) {
                this.active = false;
                this.lockScroll = false;
                if (this.isDown) {
                    this.isDown = false;
                    this.isReleased = true;
                    this.primaryId = null;
                    this.lastActiveAt = now();
                }
            }
        };

        this._blockPTR = e => {
            if (this.lockScroll && window.scrollY === 0) {
                e.preventDefault();
            }
        };
        window.addEventListener("touchmove", this._blockPTR, { passive: false });

        if (this.canvas && typeof this.canvas.addEventListener === "function") {
            this.canvas.addEventListener("touchstart",  this._start,  { passive: false });
            this.canvas.addEventListener("touchmove",   this._move,   { passive: false });
            this.canvas.addEventListener("touchend",    this._end,    { passive: false });
            this.canvas.addEventListener("touchcancel", this._end,    { passive: false });

            if (this.canvas.style) {
                this.canvas.style.touchAction = "none";
            }
        }
    }

    _updateTouches(e) {
        this.touches = [];
        if (!this.canvas || typeof this.canvas.getBoundingClientRect !== "function") return;
        if (!this._cachedRect) {
            this._refreshRect();
        }

        for (let t of e.touches) {
            const p = MapToCanvasPixels(
                { clientX: t.clientX, clientY: t.clientY },
                this.canvas,
                this._cachedRect
            );
            this.touches.push({ id: t.identifier, x: p.px, y: p.py });
        }
    }

    endFrame() {
        this.isPressed = false;
        this.isReleased = false;
    }

    destroy() {
        document.removeEventListener("touchmove", this._globalBlocker, { passive: false });
        window.removeEventListener("touchmove", this._blockPTR, { passive: false });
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
        if (this.canvas && typeof this.canvas.removeEventListener === "function") {
            this.canvas.removeEventListener("touchstart",  this._start);
            this.canvas.removeEventListener("touchmove",   this._move);
            this.canvas.removeEventListener("touchend",    this._end);
            this.canvas.removeEventListener("touchcancel", this._end);
        }
    }
}