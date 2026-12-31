import Config from "../Core/Config.js";

export default class Camera {
    constructor(x = 0, y = 0) {
        this.x = isNaN(x) ? 0 : x;
        this.y = isNaN(y) ? 0 : y;
        this._prevX = this.x;
        this._prevY = this.y;
        this.scale = 1;
        this.target = null;
        this.offset = { x: 0, y: 0 }; 
        this.lerp = 0.1;
        this.defaultLerp = 0.1;
        this.isFirstFrameTracking = false; 
    }

    snapTo(x, y) {
        this.x = x;
        this.y = y;
        this._prevX = x;
        this._prevY = y;
    }

    _getTargetPosition() {
        let tX = 0, tY = 0;
        if (this.target.components && this.target.components.Transform) {
            const transform = this.target.components.Transform;
            tX = Number(transform.x) || 0;
            tY = Number(transform.y) || 0;
        } else if (typeof this.target.x === 'number' && typeof this.target.y === 'number') {
            tX = this.target.x;
            tY = this.target.y;
        }
        return {
            x: tX + this.offset.x,
            y: tY + this.offset.y
        };
    }

    setTarget(entity, speed, offset = { x: 0, y: 0 }, world = null, canvas = null) {
        this.target = entity;
        if (typeof speed === 'number' && !isNaN(speed)) {
            this.lerp = Math.max(0, Math.min(1, speed));
        } else if (typeof this.defaultLerp === 'number') {
            this.lerp = Math.max(0, Math.min(1, this.defaultLerp));
        }
        this.offset = {
            x: (offset && typeof offset.x === 'number') ? offset.x : 0,
            y: (offset && typeof offset.y === 'number') ? offset.y : 0
        };

        if (this.target && !this.target._isDestroyed) {
            const desired = this._getTargetPosition();
            this.x = desired.x;
            this.y = desired.y;
            this._prevX = this.x;
            this._prevY = this.y;
            this.isFirstFrameTracking = false;

            if (world && canvas && world.settings?.worldBounds?.active) {
                this._applyClamp(world.settings.worldBounds, canvas);
                this._prevX = this.x;
                this._prevY = this.y;
            }
        } else {
            this.isFirstFrameTracking = true;
        }
    }

    clearTarget() {
        this.target = null;
        if (typeof this.defaultLerp === 'number') {
            this.lerp = this.defaultLerp;
        }
        this.isFirstFrameTracking = false;
    }

    update(dt, world, canvas) {
        this._prevX = this.x;
        this._prevY = this.y;
        if (this.target && !this.target._isDestroyed) {
            const { x: desiredX, y: desiredY } = this._getTargetPosition();

            if (this.isFirstFrameTracking) {
                this.x = desiredX;
                this.y = desiredY;
                this._prevX = this.x;
                this._prevY = this.y;
                this.isFirstFrameTracking = false;
            } else {
                const safeDt = dt || 0.016; 
                const clampedLerp = Math.max(0, Math.min(1, (typeof this.lerp === 'number' && !isNaN(this.lerp)) ? this.lerp : 0.1));
                const k = 1 - Math.pow(1 - clampedLerp, safeDt * 60.0); 

                let nx = this.x + (desiredX - this.x) * k;
                let ny = this.y + (desiredY - this.y) * k;

                this.x = isNaN(nx) ? this.x : nx;
                this.y = isNaN(ny) ? this.y : ny;
            }
        }

        if (isNaN(this.x)) this.x = 0;
        if (isNaN(this.y)) this.y = 0;

        if (world && canvas && world.settings?.worldBounds?.active) {
            this._applyClamp(world.settings.worldBounds, canvas);
        }
    }

    _applyClamp(bounds, canvas) {
        const viewW = canvas.width / this.scale;
        const viewH = canvas.height / this.scale;
        const halfW = viewW / 2;
        const halfH = viewH / 2;

        const boundsW = bounds.x2 - bounds.x1;
        const boundsH = bounds.y2 - bounds.y1;

        if (boundsW < viewW) {
            this.x = bounds.x1 + boundsW / 2;
        } else {
            const minX = bounds.x1 + halfW;
            const maxX = bounds.x2 - halfW;
            this.x = Math.max(minX, Math.min(this.x, maxX));
        }

        if (boundsH < viewH) {
            this.y = bounds.y1 + boundsH / 2;
        } else {
            const minY = bounds.y1 + halfH;
            const maxY = bounds.y2 - halfH;
            this.y = Math.max(minY, Math.min(this.y, maxY));
        }
    }
}