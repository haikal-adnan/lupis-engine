import Mouse from "./Mouse.js";
import Touch from "./Touch.js";
import Keyboard from "./Keyboard.js";
import PointerRaycast from "../System/PointerRaycast.js";

export default class InputManager {
    constructor(canvas, eventManager, game = null) {
        this.game = game;
        this.eventManager = eventManager;
        const onActivity = () => this.game?.markEditorDirty?.();
        this.keyboard = new Keyboard(this.eventManager, this.game);
        this.mouse    = new Mouse(canvas, this.eventManager, onActivity);
        this.touch    = new Touch(canvas, this.eventManager, onActivity);
        this.claimedTouches = new Map();
    }

    destroy() {
        this.claimedTouches.clear();
        this.mouse.destroy();
        this.touch.destroy();
        this.keyboard.destroy();
    }

    getTouches(contextEntity = null) {
        if (contextEntity) {
            if (contextEntity.active === false || contextEntity.visible === false) {
                return [];
            }
            if (this.game?.layerSystem?.isEntityInputFrozen(contextEntity, 'pointer')) {
                return [];
            }
        }

        const active = this.touch?.touches || [];
        if (this.claimedTouches.size > 0) {
            const activeIds = new Set(active.map(t => t.id));
            for (const id of this.claimedTouches.keys()) {
                if (!activeIds.has(id)) {
                    this.claimedTouches.delete(id);
                }
            }
        }
        return active.slice();
    }

    claimTouch(id, owner) {
        if (id === null || id === undefined || !owner) return false;
        const currentOwner = this.claimedTouches.get(id);
        if (currentOwner !== undefined && currentOwner !== owner) return false;
        this.claimedTouches.set(id, owner);
        return true;
    }

    releaseTouch(id, owner = null) {
        if (id === null || id === undefined) return;
        if (owner === null || owner === undefined || this.claimedTouches.get(id) === owner) {
            this.claimedTouches.delete(id);
        }
    }

    isTouchClaimed(id, exceptOwner = null) {
        const owner = this.claimedTouches.get(id);
        return owner !== undefined && owner !== exceptOwner;
    }

    isPointerOver(entity, useRaycast = true) {
        if (!entity) return false;
        if (this.game?.layerSystem?.isEntityInputFrozen(entity, 'pointer')) return false;
        const raycast = this.game?.pointerRaycast || PointerRaycast;
        return raycast && typeof raycast.isPointerOver === 'function'
            ? raycast.isPointerOver(this.game, entity, useRaycast)
            : false;
    }

    getPointer(contextEntity = null) {
        if (contextEntity) {
            if (contextEntity.active === false || contextEntity.visible === false) {
                return null;
            }
            if (this.game?.layerSystem?.isEntityInputFrozen(contextEntity, 'pointer')) {
                return null;
            }
        }

        if (this.touch.active && this.touch.touches.length >= 2) {
            return {
                x: this.touch.x,
                y: this.touch.y,
                down: false,
                pressed: false,
                released: false,
                rightDown: false,
                isTouch: true
            };
        }

        if (this.touch.isDown || this.touch.isPressed || this.touch.isReleased) {
            return {
                x: this.touch.x,
                y: this.touch.y,
                down: this.touch.isDown,
                pressed: this.touch.isPressed,
                released: this.touch.isReleased,
                rightDown: false,
                isTouch: true
            };
        }

        if (this.touch.hasInteracted && this.touch.lastActiveAt >= this.mouse.lastActiveAt) {
            return {
                x: this.touch.x,
                y: this.touch.y,
                down: false,
                pressed: false,
                released: false,
                rightDown: false,
                isTouch: true
            };
        }

        return {
            x: this.mouse.x,
            y: this.mouse.y,
            down: this.mouse.isDown(0),
            pressed: this.mouse.isPressed(0),
            released: this.mouse.isReleased(0),
            rightDown: this.mouse.isDown(2),
            isTouch: false
        };
    }

    getPointerWorld(contextEntity = null) {
        const pointer = this.getPointer(contextEntity);
        if (!pointer) return null;

        const game = this.game;
        const canvas = game?.renderer?.canvas || game?.renderer?.gl?.canvas || this.mouse?.canvas;
        const canvasW = canvas?.width || 0;
        const canvasH = canvas?.height || 0;
        const camera = game?.camera;

        let worldX = pointer.x;
        let worldY = pointer.y;
        if (camera && canvasW > 0 && canvasH > 0) {
            const camScale = camera.scale || 1;
            worldX = (camera.x || 0) + (pointer.x - canvasW / 2) / camScale;
            worldY = (camera.y || 0) + (pointer.y - canvasH / 2) / camScale;
        }

        return {
            ...pointer,
            x: worldX,
            y: worldY,
            screenX: pointer.x,
            screenY: pointer.y
        };
    }

    getMouse(contextEntity = null) {
        if (contextEntity) {
            if (contextEntity.active === false || contextEntity.visible === false) {
                return null;
            }
            if (this.game?.layerSystem?.isEntityInputFrozen(contextEntity, 'pointer')) {
                return null;
            }
        }
        return this.mouse;
    }

    isPinching() {
        return this.touch.active && this.touch.touches.length >= 2;
    }
}
