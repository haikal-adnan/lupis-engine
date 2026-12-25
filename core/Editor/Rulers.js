import { HexToVec4 } from "../Util/HexToVec4.js";

export default class Rulers {
    constructor(game) {
        this.game = game;
        this.thickness = 20;
        this.fontSize = 9;
        this.tickSize = 15;
        
        this.updateColors(true); 
    }

    updateColors(isDark) {
        if (isDark) {
            this.bgColor = HexToVec4("#131720");
            this.lineColor = HexToVec4("#88888869");
            this.textColor = HexToVec4("#888888");
        } else {
            this.bgColor = HexToVec4("#FFFFFF");
            this.lineColor = HexToVec4("#D1D1D1");
            this.textColor = HexToVec4("#333333");
        }
    }

    _getDPR() {
        const dpr = Number(this.game?.renderer?._getEffectiveDPR?.());
        return Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
    }

    render(ui) {
        const cam = this.game.camera;
        const width = this.game.renderer.canvas.width;
        const height = this.game.renderer.canvas.height;
        const dpr = this._getDPR();

        const thickness = this.thickness * dpr;
        const fontSize = this.fontSize * dpr;
        const tickSize = this.tickSize * dpr;
        const lineWidth = Math.max(1, dpr);
        const textPadX = 3 * dpr;
        const textPadTop = 4 * dpr;
        const minLabelOffset = 5 * dpr;
        const charHeightEst = 6 * dpr;

        ui.fillRect(0, 0, width, thickness, this.bgColor);
        ui.fillRect(0, 0, thickness, height, this.bgColor);

        const rectW = width / cam.scale;
        const rectH = height / cam.scale;

        const viewWorldLeft = cam.x - rectW * 0.5;
        const viewWorldTop = cam.y - rectH * 0.5;

        const step = this._calculateStep(cam.scale, dpr);

        const startX = Math.floor(viewWorldLeft / step) * step;
        const endX = viewWorldLeft + rectW;

        for (let wx = startX; wx <= endX; wx += step) {
            const screenX = (wx - viewWorldLeft) * cam.scale;
            
            if (screenX < thickness) continue;

            ui.fillRect(
                screenX,
                thickness - tickSize,
                lineWidth,
                tickSize,
                this.lineColor
            );

            if (screenX > thickness + minLabelOffset) {
                ui.drawText(
                    Math.round(wx).toString(),
                    screenX + textPadX,
                    textPadTop,
                    fontSize,
                    this.textColor
                );
            }
        }

        const startY = Math.floor(viewWorldTop / step) * step;
        const endY = viewWorldTop + rectH;
        const rotation = -Math.PI / 2;

        for (let wy = startY; wy <= endY; wy += step) {
            const screenY = (wy - viewWorldTop) * cam.scale;
            
            if (screenY < thickness) continue;

            ui.fillRect(
                thickness - tickSize,
                screenY,
                tickSize,
                lineWidth,
                this.lineColor
            );

            const textStr = Math.round(wy).toString();
            const textHeightEst = textStr.length * charHeightEst;

            if (screenY - textHeightEst > thickness + minLabelOffset) {
                ui.drawText(
                    textStr,
                    thickness / 2 - (2 * dpr),
                    screenY - minLabelOffset,
                    fontSize,
                    this.textColor,
                    null,
                    rotation
                );
            }
        }

        ui.fillRect(0, 0, thickness, thickness, this.bgColor);

        ui.fillRect(0, thickness, width, lineWidth, this.lineColor);
        ui.fillRect(thickness, 0, lineWidth, height, this.lineColor);
    }

    _calculateStep(scale, dpr = 1) {
        const screenStep = 100 * dpr;
        const worldStep = screenStep / scale;
        const magnitude = Math.pow(10, Math.floor(Math.log10(worldStep)));
        const residual = worldStep / magnitude;

        if (residual > 5) return 10 * magnitude;
        if (residual > 2) return 5 * magnitude;
        if (residual > 1) return 2 * magnitude;
        return magnitude;
    }
}
