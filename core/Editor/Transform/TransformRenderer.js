export class TransformRenderer {
    constructor(game, selectionTool) {
        this.game = game;
        this.selection = selectionTool;
    }

    _getDPR() {
        const dpr = Number(this.game?.renderer?._getEffectiveDPR?.());
        return Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
    }

    _getBoundsDimensions(b) {
        if (!b) return { objW: 0, objH: 0 };
        if (b.type === 'aabb') {
            return { objW: b.w || 0, objH: b.h || 0 };
        }
        if (b.v) {
            const v = b.v;
            const objW = Math.hypot(v.tr.x - v.tl.x, v.tr.y - v.tl.y);
            const objH = Math.hypot(v.bl.x - v.tl.x, v.bl.y - v.tl.y);
            return { objW, objH };
        }
        return { objW: 0, objH: 0 };
    }

    draw(shape, proj, geometry) {
        const list = this.selection?.selectedList;
        if (!list || !list.length) return;
        if (this.selection?.transform?.mode === 'move') return;
        if (!geometry || !geometry.handles || geometry.handles.length === 0) return;

        const scale = this.game?.camera?.scale || 1;
        const dpr = this._getDPR();
        const cssPx = dpr / scale;
        const cssScale = scale / dpr;

        const lineThick = 1.5 * cssPx;
        const handleStroke = 1.25 * cssPx;

        const lineColor = [0, 0.6, 1, 1];
        const dotFill   = [1, 1, 1, 1];

        const b = geometry.groupBounds;
        if (b) {
            if (b.type === 'obb') {
                const v = b.v;
                shape.drawLine(v.tl.x, v.tl.y, v.tr.x, v.tr.y, lineColor, lineThick, proj);
                shape.drawLine(v.tr.x, v.tr.y, v.br.x, v.br.y, lineColor, lineThick, proj);
                shape.drawLine(v.br.x, v.br.y, v.bl.x, v.bl.y, lineColor, lineThick, proj);
                shape.drawLine(v.bl.x, v.bl.y, v.tl.x, v.tl.y, lineColor, lineThick, proj);
            } else {
                shape.drawLine(b.x, b.y, b.x + b.w, b.y, lineColor, lineThick, proj);
                shape.drawLine(b.x + b.w, b.y, b.x + b.w, b.y + b.h, lineColor, lineThick, proj);
                shape.drawLine(b.x + b.w, b.y + b.h, b.x, b.y + b.h, lineColor, lineThick, proj);
                shape.drawLine(b.x, b.y + b.h, b.x, b.y, lineColor, lineThick, proj);
            }
        }

        const { objW, objH } = this._getBoundsDimensions(b);
        const objCssW = objW * cssScale;
        const objCssH = objH * cssScale;
        const maxCssSide = Math.max(objCssW, objCssH);

        // Hide crowded handles when zoomed far out (keep selection outline visible, matching Figma)
        const showCorners = maxCssSide >= 14;
        const showHorizontalBars = objCssW >= 32;
        const showVerticalBars = objCssH >= 32;
        if (!showCorners) return;

        const touchBoost = this.game?.largeTouchHandles ? 1.25 : 1;
        const cornerSize = 7 * touchBoost * cssPx;
        const barLen = 12 * touchBoost * cssPx;
        const barThick = 3.5 * touchBoost * cssPx;
        const rot = geometry.activeRotation || 0;

        for (const h of geometry.handles) {
            if (h.type.length === 2) {
                shape.drawParametricShape(
                    "rectangle", h.x, h.y, cornerSize, cornerSize,
                    dotFill, lineColor,
                    true, handleStroke,
                    0, 4,
                    proj, rot, 1, 1, 0.5, 0.5, false, false
                );
            } else {
                if (geometry.isSizeLocked) continue;
                const isHorizEdge = h.type === 'n' || h.type === 's';
                if (isHorizEdge && !showHorizontalBars) continue;
                if (!isHorizEdge && !showVerticalBars) continue;

                const w = isHorizEdge ? barLen : barThick;
                const h_dim = isHorizEdge ? barThick : barLen;

                shape.drawParametricShape(
                    "rectangle", h.x, h.y, w, h_dim,
                    dotFill, lineColor,
                    true, handleStroke,
                    0, 4,
                    proj, rot, 1, 1, 0.5, 0.5, false, false
                );
            }
        }
    }
}
