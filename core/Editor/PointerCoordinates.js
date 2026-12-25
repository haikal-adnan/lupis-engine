import { bus } from "../Util/EventBus.js";

export default class PointerCoordinates {
    constructor(game, renderer) {
        this.game = game;        
        this.renderer = renderer; 

        this.mouseX = 0;
        this.mouseY = 0;

        this._onMove = (e) => {
            if (e.touches && e.touches.length > 0) {
                this.mouseX = e.touches[0].clientX;
                this.mouseY = e.touches[0].clientY;
            } else {
                this.mouseX = e.clientX;
                this.mouseY = e.clientY;
            }
        };

        if (typeof window !== "undefined") {
            if ("PointerEvent" in window) {
                window.addEventListener("pointermove", this._onMove, { passive: true });
                window.addEventListener("pointerdown", this._onMove, { passive: true });
            } else {
                window.addEventListener("mousemove", this._onMove, { passive: true });
                window.addEventListener("touchstart", this._onMove, { passive: true });
                window.addEventListener("touchmove", this._onMove, { passive: true });
            }
        }
    }

    destroy() {
        if (typeof window !== "undefined") {
            window.removeEventListener("pointermove", this._onMove);
            window.removeEventListener("pointerdown", this._onMove);
            window.removeEventListener("mousemove", this._onMove);
            window.removeEventListener("touchstart", this._onMove);
            window.removeEventListener("touchmove", this._onMove);
        }
    }

    update() {
        const cam = this.game.camera;
        const canvas = this.renderer.canvas;
        const rect = canvas.getBoundingClientRect();

        const cssX = this.mouseX - rect.left;
        const cssY = this.mouseY - rect.top;

        const cw = canvas.clientWidth;
        const ch = canvas.clientHeight;

        const worldX = cam.x + (cssX - cw * 0.5) / cam.scale;
        const worldY = cam.y + (cssY - ch * 0.5) / cam.scale;

        bus.emit("pointer:coords", {
            x: worldX,
            y: worldY
        });
    }
}
