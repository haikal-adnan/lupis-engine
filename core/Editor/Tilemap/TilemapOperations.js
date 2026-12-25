import { bus } from '../../Util/EventBus.js';
import { TilemapMath } from '../../System/TilemapSystem/TilemapMath.js';

export class TilemapOperations {
    constructor() {
        this.blockBucket = false;
        this.activeStroke = null;
    }

    _recordStrokeChange(stroke, gx, gy, prevId, nextId) {
        if (prevId === nextId) return;
        const key = `${gx},${gy}`;
        const existing = stroke.changes.get(key);
        if (existing) {
            existing.nextId = nextId;
            if (existing.prevId === existing.nextId) {
                stroke.changes.delete(key);
            }
        } else {
            stroke.changes.set(key, { x: gx, y: gy, prevId, nextId });
        }
    }

    emitDeltaUpdate(entity, tm, deltas, description = 'Update Tilemap') {
        if (!entity || !tm) return;
        entity.isDirty = true;
        bus.emit("editor:tilemap:update-data", {
            entityId: entity.id,
            newData: tm.data,
            deltas,
            description
        });
    }

    // Paint or erase tiles in-place at specified grid coordinates
    paint(world, entity, tm, gridX, gridY, assetId, selection, isEraser = false) {
        if (!tm) return;
        if (!tm.data) tm.data = {};

        const stroke = (this.activeStroke && this.activeStroke.entityId === entity?.id) ? this.activeStroke : null;
        const immediateDeltas = stroke ? null : [];
        let isChanged = false;

        if (isEraser) {
            const eraserW = selection?.w || 1;
            const eraserH = selection?.h || 1;

            for (let dy = 0; dy < eraserH; dy++) {
                for (let dx = 0; dx < eraserW; dx++) {
                    const tx = Math.floor(gridX + dx);
                    const ty = Math.floor(gridY + dy);
                    const prevId = TilemapMath.getTileFast(tm, tx, ty);
                    if (prevId > 0 && TilemapMath.updateCell(tm, tx, ty, 0)) {
                        isChanged = true;
                        if (stroke) {
                            this._recordStrokeChange(stroke, tx, ty, prevId, 0);
                        } else {
                            immediateDeltas.push([`${tx},${ty}`, prevId, 0]);
                        }
                    }
                }
            }

            if (isChanged) {
                entity.isDirty = true;
                if (!stroke && immediateDeltas.length > 0) {
                    this.emitDeltaUpdate(entity, tm, immediateDeltas, 'Erase Tiles');
                }
            }
            return;
        }

        if (!selection) return;
        const asset = world?.assets?.textures?.[assetId];
        if (!asset) return;

        const tileW = Number(tm.width) || 32;
        const tilesetCols = Math.floor(asset.width / tileW);
        if (tilesetCols <= 0) return;

        for (let dy = 0; dy < selection.h; dy++) {
            for (let dx = 0; dx < selection.w; dx++) {
                const tx = Math.floor(gridX + dx);
                const ty = Math.floor(gridY + dy);
                const tileId = (selection.y + dy) * tilesetCols + (selection.x + dx) + 1;
                const prevId = TilemapMath.getTileFast(tm, tx, ty);

                if (prevId !== tileId && TilemapMath.updateCell(tm, tx, ty, tileId)) {
                    isChanged = true;
                    if (stroke) {
                        this._recordStrokeChange(stroke, tx, ty, prevId, tileId);
                    } else {
                        immediateDeltas.push([`${tx},${ty}`, prevId, tileId]);
                    }
                }
            }
        }

        if (isChanged) {
            entity.isDirty = true;
            if (!stroke && immediateDeltas.length > 0) {
                this.emitDeltaUpdate(entity, tm, immediateDeltas, 'Paint Tiles');
            }
        }
    }

    // Clear all tiles within rectangular marquee area in-place
    deleteArea(entity, tm, startX, startY, width = 1, height = 1) {
        if (!tm || !tm.data) return;

        const deltas = [];
        const minX = Math.floor(startX);
        const minY = Math.floor(startY);
        const maxX = minX + Math.floor(width);
        const maxY = minY + Math.floor(height);

        for (let y = minY; y < maxY; y++) {
            for (let x = minX; x < maxX; x++) {
                const prevId = TilemapMath.getTileFast(tm, x, y);
                if (prevId > 0 && TilemapMath.updateCell(tm, x, y, 0)) {
                    deltas.push([`${x},${y}`, prevId, 0]);
                }
            }
        }

        if (deltas.length > 0) {
            const desc = (width > 1 || height > 1) ? 'Delete Marquee Tiles' : 'Delete Tile';
            this.emitDeltaUpdate(entity, tm, deltas, desc);
        }
    }

    // Bounded flood fill using packed integer coordinates (zero string/object churn)
    handleBucket(world, entity, tm, gridX, gridY, selection) {
        if (!selection || !tm?.data) return;
        if (this.blockBucket) return;

        const bounds = TilemapMath.getBounds(tm);
        if (!bounds || !bounds.hasTiles) return;

        if (gridX < bounds.minX || gridX > bounds.maxX || gridY < bounds.minY || gridY > bounds.maxY) {
            return;
        }

        this.blockBucket = true;
        setTimeout(() => { this.blockBucket = false; }, 200);

        const targetX = Math.floor(gridX);
        const targetY = Math.floor(gridY);
        const targetId = TilemapMath.getTileFast(tm, targetX, targetY);

        const asset = world?.assets?.textures?.[tm.assetId];
        if (!asset) return;

        const tileW = Number(tm.width) || 32;
        const tilesetCols = Math.floor(asset.width / tileW);
        if (tilesetCols <= 0) return;
        const replaceId = (selection.y * tilesetCols) + selection.x + 1;
        if (targetId === replaceId) return;

        const stack = [targetX, targetY];
        const visited = new Set();
        const deltas = [];
        const MAX_FILL = 20000;
        let count = 0;

        while (stack.length > 0 && count < MAX_FILL) {
            const py = stack.pop();
            const px = stack.pop();

            if (px < bounds.minX || px > bounds.maxX || py < bounds.minY || py > bounds.maxY) {
                continue;
            }

            const pKey = TilemapMath.packCoord(px, py);
            if (visited.has(pKey)) continue;
            visited.add(pKey);

            const currVal = TilemapMath.getTileFast(tm, px, py);
            if (currVal === targetId) {
                if (TilemapMath.updateCell(tm, px, py, replaceId)) {
                    deltas.push([`${px},${py}`, targetId, replaceId]);
                }
                count++;

                stack.push(px - 1, py);
                stack.push(px + 1, py);
                stack.push(px, py - 1);
                stack.push(px, py + 1);
            }
        }

        if (deltas.length > 0) {
            this.emitDeltaUpdate(entity, tm, deltas, 'Bucket Fill');
        }
    }

    startStroke(entity, tm, toolName = 'Paint') {
        if (!this.activeStroke && entity && tm) {
            if (!tm.data) tm.data = {};
            this.activeStroke = {
                entityId: entity.id,
                toolName,
                changes: new Map()
            };
        }
    }

    endStroke(entity, tm) {
        if (!this.activeStroke) return;
        const stroke = this.activeStroke;
        this.activeStroke = null;

        if (!entity || !tm?.data) return;
        if (stroke.entityId !== entity.id) return;
        if (stroke.changes.size === 0) return;

        const deltas = [];
        for (const [key, entry] of stroke.changes.entries()) {
            if (entry.prevId !== entry.nextId) {
                deltas.push([key, entry.prevId, entry.nextId]);
            }
        }

        if (deltas.length > 0) {
            this.emitDeltaUpdate(entity, tm, deltas, `${stroke.toolName} Tiles`);
        }
    }

    cancelStroke(entity, tm) {
        if (!this.activeStroke) return;
        const stroke = this.activeStroke;
        this.activeStroke = null;

        if (!entity || !tm?.data) return;
        if (stroke.entityId !== entity.id) return;

        for (const entry of stroke.changes.values()) {
            TilemapMath.updateCell(tm, entry.x, entry.y, entry.prevId);
        }
        entity.isDirty = true;
    }

    handleEyedropper(world, tm, gridX, gridY) {
        if (!tm?.data) return;
        const tileId = TilemapMath.getTileFast(tm, gridX, gridY);
        if (tileId === 0) return;

        const asset = world?.assets?.textures?.[tm.assetId];
        if (!asset) return;

        const tileW = Number(tm.width) || 32;
        const tilesetCols = Math.floor(asset.width / tileW);
        if (tilesetCols <= 0) return;
        const id = tileId - 1;
        bus.emit("editor:tool:pickup", { x: id % tilesetCols, y: Math.floor(id / tilesetCols), w: 1, h: 1 });
    }

    applyDataChange(entity, tm, newData, oldData = null, description = 'Update Tilemap') {
        tm.data = newData;
        entity.isDirty = true;
        TilemapMath.invalidateBounds(tm);
        const payload = { entityId: entity.id, newData: newData };
        if (oldData) {
            payload.oldData = oldData;
            payload.description = description;
        }
        bus.emit("editor:tilemap:update-data", payload);
    }
}
