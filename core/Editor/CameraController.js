import Config from "../Core/Config.js";
import { bus } from "../Util/EventBus.js";

export default class CameraController {
    constructor(camera, canvas, input) {
        this.camera = camera;
        this.canvas = canvas;
        this.input  = input;

        this.active = Config.ENGINE_MODE === "editor";

        this.spaceKeyHeld = false;
        this.panToolActive = false;
        this.isDragging   = false;

        this.lastPx = 0;
       	this.lastPy = 0;

        this.touchMode = null;
        this.startPinchDist = 0;
        this.startPinchScale = 1;
        this.lastMidX = 0;
        this.lastMidY = 0;

        this.minZoom = 0.125;
        this.maxZoom = 8;
        this.zoomSpeed = 0.1;
        this.fastZoomMultiplier = 2;
    }

    update() {
        if (!this.active) return;

        this._updateKeyboard();
        this._updateMouse();
        this._updateTouch();
    }

    _updateKeyboard() {
        const kb = this.input.keyboard;

        this.spaceKeyHeld = kb.isDown(" ");

        if (!this.spaceKeyHeld && !this.isDragging) {
            this.canvas.style.cursor = "default";
        }

        if (this.spaceKeyHeld && !this.isDragging) {
            this.canvas.style.cursor = "grab";
        }
    }

    fitView(world = null) {
        const ui = world?.settings?.ui || { width: 1920, height: 1080 };
        const refW = Number(ui.width) || 1920;
        const refH = Number(ui.height) || 1080;
        const cw = this.canvas?.width || refW;
        const ch = this.canvas?.height || refH;

        const scaleX = (cw * 0.9) / refW;
        const scaleY = (ch * 0.9) / refH;
        const nextScale = Math.max(this.minZoom, Math.min(this.maxZoom, Math.min(scaleX, scaleY) || 1));

        this.camera.scale = nextScale;
        this.camera.x = refW * 0.5;
        this.camera.y = refH * 0.5;

        bus.emit("camera:zoom", { scale: this.camera.scale });
        bus.emit("camera:pan", { x: this.camera.x, y: this.camera.y });
    }

    _updateMouse() {
        const mouse = this.input.mouse;
        const cam   = this.camera;

        if (!this.isDragging) {
            const canPan = mouse.isDown(1) || (mouse.isDown(0) && (this.spaceKeyHeld || this.panToolActive));
            if (canPan) {
                this.isDragging = true;
                this.lastPx = mouse.x;
                this.lastPy = mouse.y;
                this.canvas.style.cursor = "grabbing";
            }
        }

        if (this.isDragging) {
            if (!mouse.isDown(1) && !(mouse.isDown(0) && (this.spaceKeyHeld || this.panToolActive))) {
                this.isDragging = false;
                this.canvas.style.cursor = (this.spaceKeyHeld || this.panToolActive) ? "grab" : "default";
                return;
            }

            const dx = mouse.x - this.lastPx;
            const dy = mouse.y - this.lastPy;

            this.lastPx = mouse.x;
            this.lastPy = mouse.y;

            cam.x -= dx / cam.scale;
            cam.y -= dy / cam.scale;

            bus.emit("camera:pan", { x: cam.x, y: cam.y });
        }

        const wheel = mouse.consumeWheel();
        if (wheel !== 0) {
            this._applyWheelZoom(wheel);
        }
    }

    _applyWheelZoom(deltaY) {
        const cam = this.camera;

        const cssX = this.input.mouse.x;
        const cssY = this.input.mouse.y;

        const cw = this.canvas.width;
        const ch = this.canvas.height;

        if (this.input.keyboard.shift) {
            cam.y += (deltaY * 0.5) / cam.scale;
            return;
        }

        if (this.input.keyboard.alt) {
            cam.x += (deltaY * 0.5) / cam.scale;
            return;
        }

        const speed = this.input.keyboard.ctrl
            ? this.zoomSpeed * this.fastZoomMultiplier
            : this.zoomSpeed;

        const old = cam.scale;
        let next = old * (deltaY < 0 ? 1 + speed : 1 - speed);
        next = Math.max(this.minZoom, Math.min(this.maxZoom, next));

        if (next === old) return;

        const wx = cam.x + (cssX - cw * 0.5) / old;
        const wy = cam.y + (cssY - ch * 0.5) / old;

        cam.scale = next;
        cam.x = wx - (cssX - cw * 0.5) / next;
        cam.y = wy - (cssY - ch * 0.5) / next;

        bus.emit("camera:zoom", { scale: cam.scale });
    }

    _updateTouch() {
        const touch = this.input.touch;
        const cam   = this.camera;

        if (!touch.active) {
            this.touchMode = null;
            return;
        }

        const T = touch.touches;
        if (T.length === 1 && this.panToolActive) {
            const t = T[0];
            if (this.touchMode !== "pan") {
                this.touchMode = "pan";
                this.lastPx = t.x;
                this.lastPy = t.y;
                return;
            }
            const dx = t.x - this.lastPx;
            const dy = t.y - this.lastPy;
            this.lastPx = t.x;
            this.lastPy = t.y;
            if (dx !== 0 || dy !== 0) {
                cam.x -= dx / cam.scale;
                cam.y -= dy / cam.scale;
                bus.emit("camera:pan", { x: cam.x, y: cam.y });
            }
            return;
        }

        if (T.length !== 2) {
            this.touchMode = null;
            return;
        }

        const t1 = T[0];
        const t2 = T[1];

        const rawMidX = (t1.x + t2.x) * 0.5;
        const rawMidY = (t1.y + t2.y) * 0.5;

        const rawDist = Math.hypot(t2.x - t1.x, t2.y - t1.y) || 1;

        if (this.touchMode !== "pinch") {
            this.touchMode = "pinch";

            this.smoothMidX = rawMidX;
            this.smoothMidY = rawMidY;
            this.lastMidX = rawMidX;
            this.lastMidY = rawMidY;

            this.startDist = rawDist;
            this.startScale = cam.scale;

            const cw = this.canvas.width || 1;
            const ch = this.canvas.height || 1;

            this.anchorWX = cam.x + (rawMidX - cw * 0.5) / cam.scale;
            this.anchorWY = cam.y + (rawMidY - ch * 0.5) / cam.scale;

            this.targetScale = cam.scale;
            this.targetX = cam.x;
            this.targetY = cam.y;

            return;
        }

        // Two-finger pan delta in canvas pixels
        const midDx = rawMidX - this.lastMidX;
        const midDy = rawMidY - this.lastMidY;
        this.lastMidX = rawMidX;
        this.lastMidY = rawMidY;
        if (midDx !== 0 || midDy !== 0) {
            cam.x -= midDx / cam.scale;
            cam.y -= midDy / cam.scale;
            bus.emit("camera:pan", { x: cam.x, y: cam.y });
        }

        this.smoothMidX = this.smoothMidX + (rawMidX - this.smoothMidX) * 0.3;
        this.smoothMidY = this.smoothMidY + (rawMidY - this.smoothMidY) * 0.3;

        const scaleRatio = rawDist / this.startDist;
        this.targetScale = this.startScale * scaleRatio;
        this.targetScale = Math.max(this.minZoom, Math.min(this.maxZoom, this.targetScale));

        const cw = this.canvas.width || 1;
        const ch = this.canvas.height || 1;

        const wx = cam.x + (this.smoothMidX - cw * 0.5) / cam.scale;
        const wy = cam.y + (this.smoothMidY - ch * 0.5) / cam.scale;

        const wx2 = cam.x + (this.smoothMidX - cw * 0.5) / this.targetScale;
        const wy2 = cam.y + (this.smoothMidY - ch * 0.5) / this.targetScale;

        this.targetX = cam.x + (wx - wx2);
        this.targetY = cam.y + (wy - wy2);

        cam.scale = cam.scale + (this.targetScale - cam.scale) * 0.2;
        cam.x     = cam.x     + (this.targetX    - cam.x)     * 0.2;
        cam.y     = cam.y     + (this.targetY    - cam.y)     * 0.2;

        bus.emit("camera:zoom", { scale: cam.scale });
    }

}
