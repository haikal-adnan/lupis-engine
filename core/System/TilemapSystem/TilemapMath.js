import RenderUtils from "../../Renderer/Scene/RenderUtils.js";
import { CanvasToWorld } from "../../Util/MapToCanvasPixels.js";

export class TilemapMath {
    static CHUNK_SIZE = 16;

    static packCoord(x, y) {
        return ((x + 32768) * 65536) + (y + 32768);
    }

    static packChunkCoord(x, y) {
        const cs = this.CHUNK_SIZE;
        const cx = Math.floor(x / cs);
        const cy = Math.floor(y / cs);
        return ((cx + 32768) * 65536) + (cy + 32768);
    }

    static getMouseGridPosition(game, entity, tm) {
        const globalT = RenderUtils.getGlobalTransform(entity, game.world);
        const canvas = game?.renderer?.canvas;
        if (!canvas || !game.camera || !game.input) return null;

        const ptr = (typeof game.input.getPointer === 'function' ? game.input.getPointer() : null) || game.input.mouse;
        if (!ptr) return null;

        const worldP = CanvasToWorld(ptr.x, ptr.y, game.camera, canvas);

        const dx = worldP.x - globalT.x;
        const dy = worldP.y - globalT.y;

        const rad = -(globalT.rotation || 0) * (Math.PI / 180);
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        const localX = (dx * cos) - (dy * sin);
        const localY = (dx * sin) + (dy * cos);

        const scaleX = (globalT.flipX ? -1 : 1) * (globalT.scaleX ?? 1);
        const scaleY = (globalT.flipY ? -1 : 1) * (globalT.scaleY ?? 1);

        const tileW = (Number(tm.width) || 32) * scaleX;
        const tileH = (Number(tm.height) || 32) * scaleY;

        if (tileW === 0 || tileH === 0) return null;

        const gx = Math.floor(localX / tileW);
        const gy = Math.floor(localY / tileH);

        return { x: gx, y: gy };
    }

    // Invalidates cached bounds to force recalculation on next query
    static invalidateBounds(tm) {
        if (!tm) return;
        tm._boundsDirty = true;
        tm._placedTilesDirty = true;
        if (tm._chunkRenderCache) tm._chunkRenderCache.clear();
    }

    // Computes actual bounding box from placed tiles with caching
    static getBounds(tm) {
        if (!tm) {
            return {
                minX: 0, maxX: 0, minY: 0, maxY: 0,
                offsetX: 0, offsetY: 0,
                width: 32,
                height: 32,
                hasTiles: false
            };
        }

        const tileW = Number(tm.width) || 32;
        const tileH = Number(tm.height) || 32;

        // Return cached bounds if data reference hasn't changed and not marked dirty
        if (
            !tm._boundsDirty &&
            tm._bounds &&
            tm._tileIndex &&
            tm._boundsDataRef === tm.data &&
            tm._boundsTileW === tileW &&
            tm._boundsTileH === tileH
        ) {
            return tm._bounds;
        }

        const data = tm.data;
        if (!data) {
            const defaultBounds = {
                minX: 0, maxX: 0, minY: 0, maxY: 0,
                offsetX: 0, offsetY: 0,
                width: tileW,
                height: tileH,
                hasTiles: false
            };
            tm._bounds = defaultBounds;
            tm._boundsDataRef = data;
            tm._boundsTileW = tileW;
            tm._boundsTileH = tileH;
            tm._boundsDirty = false;
            tm._placedTiles = [];
            tm._placedTilesDirty = false;
            tm._chunks = new Map();
            tm._tileIndex = new Map();
            if (tm._chunkRenderCache) tm._chunkRenderCache.clear();
            else tm._chunkRenderCache = new Map();
            return defaultBounds;
        }

        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;
        let hasTiles = false;
        const placedTiles = [];
        const chunks = new Map();
        const tileIndex = new Map();
        const chunkSize = this.CHUNK_SIZE;

        for (const key in data) {
            const id = data[key];
            if (!id || id <= 0) continue;

            const commaIdx = key.indexOf(',');
            if (commaIdx === -1) continue;

            const x = parseInt(key.substring(0, commaIdx), 10);
            const y = parseInt(key.substring(commaIdx + 1), 10);
            if (isNaN(x) || isNaN(y)) continue;

            hasTiles = true;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;

            const tile = { x, y, tileId: id };
            placedTiles.push(tile);
            tileIndex.set(this.packCoord(x, y), id);

            const cx = Math.floor(x / chunkSize);
            const cy = Math.floor(y / chunkSize);
            const chunkKey = ((cx + 32768) * 65536) + (cy + 32768);
            let bucket = chunks.get(chunkKey);
            if (!bucket) {
                bucket = [];
                chunks.set(chunkKey, bucket);
            }
            bucket.push(tile);
        }

        let bounds;
        if (!hasTiles) {
            bounds = {
                minX: 0, maxX: 0, minY: 0, maxY: 0,
                offsetX: 0, offsetY: 0,
                width: tileW,
                height: tileH,
                hasTiles: false
            };
        } else {
            const cols = maxX - minX + 1;
            const rows = maxY - minY + 1;
            bounds = {
                minX, maxX, minY, maxY,
                offsetX: minX * tileW,
                offsetY: minY * tileH,
                width: cols * tileW,
                height: rows * tileH,
                hasTiles: true
            };
        }

        tm._bounds = bounds;
        tm._boundsDataRef = data;
        tm._boundsTileW = tileW;
        tm._boundsTileH = tileH;
        tm._boundsDirty = false;
        tm._placedTiles = placedTiles;
        tm._placedTilesDirty = false;
        tm._chunks = chunks;
        tm._tileIndex = tileIndex;
        tm._chunkRenderCache = new Map();

        return bounds;
    }

    static getTileFast(tm, x, y) {
        if (!tm || !tm.data) return 0;
        const gx = Math.floor(x);
        const gy = Math.floor(y);

        if (Array.isArray(tm.data)) {
            const cols = Number(tm.cols || tm.columns) || 0;
            if (cols > 0 && gx >= 0 && gx < cols && gy >= 0) {
                return tm.data[gy * cols + gx] || 0;
            }
            return 0;
        }

        if (tm._boundsDirty || !tm._tileIndex || tm._boundsDataRef !== tm.data) {
            this.getBounds(tm);
        }
        return tm._tileIndex.get(this.packCoord(gx, gy)) || 0;
    }

    static updateCell(tm, x, y, tileId) {
        if (!tm) return false;
        if (!tm.data) tm.data = {};

        const gx = Math.floor(x);
        const gy = Math.floor(y);
        const id = Number(tileId) || 0;

        if (!tm._bounds || !tm._tileIndex || !tm._chunks || tm._boundsDirty || tm._boundsDataRef !== tm.data) {
            this.getBounds(tm);
        }

        const pKey = this.packCoord(gx, gy);
        const prevId = tm._tileIndex.get(pKey) || 0;
        if (prevId === id) return false;

        const key = `${gx},${gy}`;
        if (id <= 0) {
            delete tm.data[key];
            tm._tileIndex.delete(pKey);
        } else {
            tm.data[key] = id;
            tm._tileIndex.set(pKey, id);
        }

        const cKey = this.packChunkCoord(gx, gy);
        let bucket = tm._chunks.get(cKey);
        if (id <= 0) {
            if (bucket) {
                for (let i = 0; i < bucket.length; i++) {
                    if (bucket[i].x === gx && bucket[i].y === gy) {
                        bucket[i] = bucket[bucket.length - 1];
                        bucket.pop();
                        break;
                    }
                }
                if (bucket.length === 0) tm._chunks.delete(cKey);
            }
        } else {
            if (!bucket) {
                bucket = [];
                tm._chunks.set(cKey, bucket);
            }
            let updated = false;
            for (let i = 0; i < bucket.length; i++) {
                if (bucket[i].x === gx && bucket[i].y === gy) {
                    bucket[i].tileId = id;
                    updated = true;
                    break;
                }
            }
            if (!updated) {
                bucket.push({ x: gx, y: gy, tileId: id });
            }
        }

        if (tm._chunkRenderCache) tm._chunkRenderCache.delete(cKey);
        tm._placedTilesDirty = true;

        const tileW = Number(tm.width) || 32;
        const tileH = Number(tm.height) || 32;
        const bounds = tm._bounds;
        if (id > 0) {
            if (!bounds.hasTiles) {
                bounds.minX = gx;
                bounds.maxX = gx;
                bounds.minY = gy;
                bounds.maxY = gy;
                bounds.hasTiles = true;
            } else {
                if (gx < bounds.minX) bounds.minX = gx;
                if (gx > bounds.maxX) bounds.maxX = gx;
                if (gy < bounds.minY) bounds.minY = gy;
                if (gy > bounds.maxY) bounds.maxY = gy;
            }
            bounds.offsetX = bounds.minX * tileW;
            bounds.offsetY = bounds.minY * tileH;
            bounds.width = (bounds.maxX - bounds.minX + 1) * tileW;
            bounds.height = (bounds.maxY - bounds.minY + 1) * tileH;
        } else {
            if (tm._tileIndex.size === 0) {
                bounds.minX = 0;
                bounds.maxX = 0;
                bounds.minY = 0;
                bounds.maxY = 0;
                bounds.offsetX = 0;
                bounds.offsetY = 0;
                bounds.width = tileW;
                bounds.height = tileH;
                bounds.hasTiles = false;
            } else if (gx === bounds.minX || gx === bounds.maxX || gy === bounds.minY || gy === bounds.maxY) {
                tm._boundsDirty = true;
            }
        }

        return true;
    }

    static getPlacedTiles(tm) {
        if (!tm) return [];
        this.getBounds(tm);
        if (tm._placedTilesDirty && tm._chunks) {
            const placedTiles = [];
            for (const bucket of tm._chunks.values()) {
                for (let i = 0; i < bucket.length; i++) {
                    placedTiles.push(bucket[i]);
                }
            }
            tm._placedTiles = placedTiles;
            tm._placedTilesDirty = false;
        }
        return tm._placedTiles || [];
    }

    static getTilemapQuadVertices(absPos, tm, rotationRad, scaleX, scaleY) {
        const bounds = this.getBounds(tm);
        const tileW = Number(tm?.width) || 32;
        const tileH = Number(tm?.height) || 32;

        const localMinX = bounds.minX * tileW * scaleX;
        const localMinY = bounds.minY * tileH * scaleY;
        const localW = bounds.width * scaleX;
        const localH = bounds.height * scaleY;

        const localCorners = [
            { x: localMinX,          y: localMinY },          
            { x: localMinX + localW, y: localMinY },          
            { x: localMinX + localW, y: localMinY + localH }, 
            { x: localMinX,          y: localMinY + localH }  
        ];

        const cos = Math.cos(rotationRad);
        const sin = Math.sin(rotationRad);

        const worldCorners = localCorners.map(pt => ({
            x: absPos.x + (pt.x * cos - pt.y * sin),
            y: absPos.y + (pt.x * sin + pt.y * cos)
        }));

        return {
            tl: worldCorners[0],
            tr: worldCorners[1],
            br: worldCorners[2],
            bl: worldCorners[3]
        };
    }

    static findEntity(world, activeId) {
        if (!activeId) return null;
        const allLayers = [...(world?.layersWorld || []), ...(world?.layersUI || [])];
        for (const layer of allLayers) {
            if (!layer?.entities) continue;
            for (const e of layer.entities) {
                if (String(e.id) === String(activeId)) return e;
                if (e.children?.length) {
                    const found = this._findInChildren(e, activeId);
                    if (found) return found;
                }
            }
        }
        return null;
    }

    static _findInChildren(entity, id) {
        for (const child of entity.children) {
            if (String(child.id) === String(id)) return child;
            if (child.children?.length) {
                const found = this._findInChildren(child, id);
                if (found) return found;
            }
        }
        return null;
    }
}

export default TilemapMath;
