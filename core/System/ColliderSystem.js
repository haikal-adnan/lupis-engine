import RenderUtils from "../Renderer/Scene/RenderUtils.js";
import { TilemapMath } from "./TilemapSystem/TilemapMath.js";
import {
    DEFAULT_ENTITY_SIZE,
    MIN_MOVE_DISTANCE,
    SKIN_EPSILON,
    MAX_SOLVER_ITERS,
    DEFAULT_STEP_UP_HEIGHT,
    ONE_WAY_COLLISION_BASE_TOLERANCE,
    ONE_WAY_COLLISION_STEP_MARGIN,
    IS_MOVING_UP_EPSILON,
    DEFAULT_MIN_FLOOR_NORMAL_Y,
    getMinFloorNormalY,
    getAdaptiveStepSize
} from "./PhysicsConstants.js";

export default class ColliderSystem {
    constructor(game) {
        this.game = game;
        this._cellSize = 128;
        this._spatialGrid = new Map();
        this._activeBucketKeys = [];
        this._bucketPool = [];
        this._solidTilemaps = [];
        this._spatialGridValid = false;
        this._queryStamp = 1;
        this._queryResults = [];
        this._inactiveLayersSet = new Set();
        this._scratchCornersA = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
        this._scratchCornersB = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
        this._scratchAxes = [];
    }

    invalidateBounds(entity) {
        if (entity) entity._boundsCache = null;
    }

    _refreshInactiveLayers() {
        const set = this._inactiveLayersSet;
        set.clear();
        const world = this.game?.world;
        if (!world) return set;

        const worldLayers = world.layersWorld || [];
        for (let i = 0; i < worldLayers.length; i++) {
            const l = worldLayers[i];
            if (l && (l.visible === false || l.active === false)) {
                const id = l.id ?? l._id;
                if (id !== undefined && id !== null) set.add(id);
            }
        }
        const uiLayers = world.layersUI || [];
        for (let i = 0; i < uiLayers.length; i++) {
            const l = uiLayers[i];
            if (l && (l.visible === false || l.active === false)) {
                const id = l.id ?? l._id;
                if (id !== undefined && id !== null) set.add(id);
            }
        }
        return set;
    }

    rebuildSpatialGrid(entities, inactiveLayers = null) {
        const grid = this._spatialGrid;
        const activeKeys = this._activeBucketKeys;
        const pool = this._bucketPool;
        for (let i = 0; i < activeKeys.length; i++) {
            const key = activeKeys[i];
            const bucket = grid.get(key);
            if (bucket) {
                bucket.length = 0;
                pool.push(bucket);
                grid.delete(key);
            }
        }
        activeKeys.length = 0;
        this._solidTilemaps.length = 0;

        if (!Array.isArray(entities)) {
            this._spatialGridValid = false;
            return;
        }

        const inactive = inactiveLayers || this._refreshInactiveLayers();
        const invCell = 1 / this._cellSize;

        for (let i = 0; i < entities.length; i++) {
            const e = entities[i];
            if (!e || e.active === false) continue;
            if (e.layerId && inactive.has(e.layerId)) continue;

            if (e.components?.Tilemap && e.components.Tilemap.isSolid) {
                this._solidTilemaps.push(e);
                continue;
            }

            const bounds = this.getBounds(e);
            if (bounds.length === 0) continue;

            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (let b = 0; b < bounds.length; b++) {
                const bd = bounds[b];
                this._ensureBoundAABB(bd);
                if (bd.minX < minX) minX = bd.minX;
                if (bd.minY < minY) minY = bd.minY;
                if (bd.maxX > maxX) maxX = bd.maxX;
                if (bd.maxY > maxY) maxY = bd.maxY;
            }
            if (!Number.isFinite(minX)) continue;

            const cMinX = Math.floor(minX * invCell);
            const cMaxX = Math.floor(maxX * invCell);
            const cMinY = Math.floor(minY * invCell);
            const cMaxY = Math.floor(maxY * invCell);

            // Guard against huge single shapes polluting thousands of grid cells
            if ((cMaxX - cMinX + 1) * (cMaxY - cMinY + 1) > 64) {
                this._solidTilemaps.push(e);
                continue;
            }

            for (let cy = cMinY; cy <= cMaxY; cy++) {
                for (let cx = cMinX; cx <= cMaxX; cx++) {
                    const key = ((cx + 32768) * 65536) + (cy + 32768);
                    let bucket = grid.get(key);
                    if (!bucket) {
                        bucket = pool.length > 0 ? pool.pop() : [];
                        grid.set(key, bucket);
                        activeKeys.push(key);
                    }
                    bucket.push(e);
                }
            }
        }
        this._spatialGridValid = true;
    }

    querySpatialGrid(minX, minY, maxX, maxY, out = null) {
        const results = out || this._queryResults;
        results.length = 0;
        if (!this._spatialGridValid) return results;

        const stamp = ++this._queryStamp;
        const grid = this._spatialGrid;
        const invCell = 1 / this._cellSize;

        const cMinX = Math.floor(minX * invCell);
        const cMaxX = Math.floor(maxX * invCell);
        const cMinY = Math.floor(minY * invCell);
        const cMaxY = Math.floor(maxY * invCell);

        for (let cy = cMinY; cy <= cMaxY; cy++) {
            for (let cx = cMinX; cx <= cMaxX; cx++) {
                const key = ((cx + 32768) * 65536) + (cy + 32768);
                const bucket = grid.get(key);
                if (!bucket) continue;
                for (let i = 0; i < bucket.length; i++) {
                    const e = bucket[i];
                    if (e._spatialStamp !== stamp) {
                        e._spatialStamp = stamp;
                        results.push(e);
                    }
                }
            }
        }

        const extra = this._solidTilemaps;
        for (let i = 0; i < extra.length; i++) {
            const e = extra[i];
            if (e._spatialStamp !== stamp) {
                e._spatialStamp = stamp;
                results.push(e);
            }
        }

        return results;
    }

    _getBoundsUnionAABB(boundsList) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < boundsList.length; i++) {
            const b = boundsList[i];
            this._ensureBoundAABB(b);
            if (b.minX < minX) minX = b.minX;
            if (b.minY < minY) minY = b.minY;
            if (b.maxX > maxX) maxX = b.maxX;
            if (b.maxY > maxY) maxY = b.maxY;
        }
        return { minX, minY, maxX, maxY };
    }

    _ensureBoundAABB(b) {
        if (b.minX !== undefined) return b;
        if (b.shapeType === 'circle') {
            const r = b.radius || 0;
            b.minX = b.x - r;
            b.maxX = b.x + r;
            b.minY = b.y - r;
            b.maxY = b.y + r;
            return b;
        }
        if (b.vertices && b.vertices.length > 0) {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (let i = 0; i < b.vertices.length; i++) {
                const v = b.vertices[i];
                if (v.x < minX) minX = v.x;
                if (v.x > maxX) maxX = v.x;
                if (v.y < minY) minY = v.y;
                if (v.y > maxY) maxY = v.y;
            }
            b.minX = minX; b.maxX = maxX; b.minY = minY; b.maxY = maxY;
            return b;
        }
        const cos = Math.cos(b.rotation || 0);
        const sin = Math.sin(b.rotation || 0);
        const left = -b.w * (b.pivotX ?? 0.5);
        const right = b.w * (1 - (b.pivotX ?? 0.5));
        const top = -b.h * (b.pivotY ?? 0.5);
        const bottom = b.h * (1 - (b.pivotY ?? 0.5));
        const cx = b.x;
        const cy = b.y;
        const x0 = cx + left * cos - top * sin;
        const y0 = cy + left * sin + top * cos;
        const x1 = cx + right * cos - top * sin;
        const y1 = cy + right * sin + top * cos;
        const x2 = cx + right * cos - bottom * sin;
        const y2 = cy + right * sin + bottom * cos;
        const x3 = cx + left * cos - bottom * sin;
        const y3 = cy + left * sin + bottom * cos;
        b.minX = Math.min(x0, x1, x2, x3);
        b.maxX = Math.max(x0, x1, x2, x3);
        b.minY = Math.min(y0, y1, y2, y3);
        b.maxY = Math.max(y0, y1, y2, y3);
        return b;
    }

    isOneWayPlatform(other, oneWayTag) {
        if (!other) return false;
        if (other.components?.Tilemap?.isOneWay || other.components?.Tilemap?.oneWay) return true;
        if (other.components?.Collider?.isOneWay || other.components?.Collider?.oneWay) return true;
        if (!oneWayTag) return false;

        const targets = String(oneWayTag).split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
        if (targets.length === 0) return false;

        if (typeof other.hasTag === 'function') {
            if (targets.some(target => other.hasTag(target))) return true;
        }

        const rawTags = Array.isArray(other.tags) 
            ? other.tags 
            : String(other.tag || other.components?.Tags?.value || other.components?.Tilemap?.tag || '').split(',');
        const tags = rawTags.map(t => String(t).trim().toLowerCase()).filter(Boolean);
        return targets.some(target => tags.includes(target));
    }

    moveAndSlide(entity, dx, dy) {
        if (entity.active === false) return null;
        if (!entity.components.Transform) return null;
        
        dx = Number(dx) || 0;
        dy = Number(dy) || 0;

        const boundsList = this.getBounds(entity).filter(b => b.type === 'solid');
        if (boundsList.length === 0) {
            entity.components.Transform.x += dx;
            entity.components.Transform.y += dy;
            return null;
        }

        const maxStepSize = getAdaptiveStepSize(boundsList);
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < MIN_MOVE_DISTANCE) return null;

        const steps = Math.ceil(distance / maxStepSize);
        const stepX = dx / steps;
        const stepY = dy / steps;
        
        let finalHits = { x: null, y: null, normals: [] };
        let hasCollision = false;

        for (let i = 0; i < steps; i++) {
            const hit = this._moveSingleStep(entity, stepX, stepY);
            if (hit) {
                if (hit.x) finalHits.x = hit.x;
                if (hit.y) finalHits.y = hit.y;
                if (hit.normals) finalHits.normals.push(...hit.normals);
                hasCollision = true;
            }
        }
        return hasCollision ? finalHits : null;
    }

    _moveSingleStep(entity, dx, dy) {
        const transform = entity.components.Transform;
        const startX = transform.x;
        const startY = transform.y;
        const minFloorNormalY = getMinFloorNormalY(entity.components?.Physics);

        this._currentStepDx = dx;
        this._currentStepDy = dy;

        let hits = { x: null, y: null, normals: [] };
        
        transform.x += dx;
        transform.y += dy;

        let iter = 0;
        let hasCollision = false;

        while (iter < MAX_SOLVER_ITERS) {
            const collision = this._findCollision(entity, 'solid');
            if (!collision) break;

            hasCollision = true;
            const mtv = this._resolveOverlap(entity, collision, minFloorNormalY);

            if (mtv && mtv.axis) {
                hits.normals.push(mtv.axis);
                if (mtv.axis.y < minFloorNormalY) {
                    hits.y = collision;
                } else if (mtv.axis.y > -minFloorNormalY) {
                    hits.y = collision;
                } else {
                    hits.x = collision;
                }
            } else {
                break;
            }
            iter++;
        }

        const phys = entity.components?.Physics;
        const stepUpHeight = (phys && typeof phys.stepHeight === 'number')
            ? Math.max(0, phys.stepHeight)
            : DEFAULT_STEP_UP_HEIGHT;
        if (hits.x && Math.abs(dx) > MIN_MOVE_DISTANCE && phys && phys.isGrounded && stepUpHeight > 0) {
            const blockedX = transform.x;
            const blockedY = transform.y;

            transform.x = startX;
            transform.y = startY - stepUpHeight;

            if (!this._findCollision(entity, 'solid')) {
                transform.x += dx;
                
                let wallBlocked = false;
                const colHigh = this._findCollision(entity, 'solid');
                if (colHigh) {
                    const mtvHigh = this._resolveOverlap(entity, colHigh, minFloorNormalY);
                    if (mtvHigh && mtvHigh.axis && mtvHigh.axis.y >= minFloorNormalY) {
                        wallBlocked = true;
                    }
                }

                if (!wallBlocked) {
                    transform.y += stepUpHeight;
                    let groundHit = null;
                    let it = 0;
                    while (it < MAX_SOLVER_ITERS) {
                        const colDown = this._findCollision(entity, 'solid');
                        if (!colDown) break;
                        groundHit = colDown;
                        this._resolveOverlap(entity, colDown, minFloorNormalY);
                        it++;
                    }

                    hits.x = null;
                    if (groundHit) hits.y = groundHit;
                } else {
                    transform.x = blockedX;
                    transform.y = blockedY;
                }
            } else {
                transform.x = blockedX;
                transform.y = blockedY;
            }
        }

        this._currentStepDx = 0;
        this._currentStepDy = 0;

        return hasCollision ? hits : null;
    }

    checkSolid(entity) {
        return this._findCollision(entity, 'solid');
    }

    checkOverlap(entity, targetTag = null) {
        if (entity.active === false) return null;

        const overlaps = this._findAllCollisions(entity, null, targetTag);
        if (overlaps.length === 0) return null;

        const dynamicEntity = overlaps.find(e => !e.components.Tilemap);
        if (dynamicEntity) return dynamicEntity; 

        return overlaps[0];
    }

    _matchesTag(entity, targetLower) {
        if (!targetLower) return true;
        if (typeof entity.hasTag === 'function') return entity.hasTag(targetLower);
        if (Array.isArray(entity.tags)) {
            return entity.tags.some(t => String(t).trim().toLowerCase() === targetLower);
        }
        return String(entity.tag || entity.components?.Tags?.value || '').trim().toLowerCase() === targetLower;
    }

    findEntitiesInRadius(originX, originY, radius, targetTag = null, options = {}) {
        const ox = Number(originX) || 0;
        const oy = Number(originY) || 0;
        const r = Math.max(0, Number(radius) || 0);
        const entityRadius = Math.max(0, Number(options.entityRadius) || 0);
        const totalR = r + entityRadius;
        const totalRSq = totalR * totalR;
        const targetLower = targetTag ? String(targetTag).trim().toLowerCase() : '';
        const excludeId = options.exclude
            ? (typeof options.exclude === 'string' ? options.exclude : (options.exclude.id || options.exclude._id))
            : null;

        const inactiveLayers = this._getInactiveLayers();
        const candidates = this._spatialGridValid
            ? this.querySpatialGrid(ox - totalR, oy - totalR, ox + totalR, oy + totalR)
            : (this.game?.world?.entities || []);

        const results = [];
        for (let i = 0; i < candidates.length; i++) {
            const other = candidates[i];
            if (!other || other.active === false) continue;
            const otherId = other.id || other._id;
            if (excludeId && otherId === excludeId) continue;
            if (other.layerId && inactiveLayers.has(other.layerId)) continue;
            if (targetLower && !this._matchesTag(other, targetLower)) continue;

            const tf = other.components && (other.components.Transform || other.components.UITransform);
            if (!tf) continue;
            const wt = (other.parentId && this.game?.world)
                ? RenderUtils.getGlobalTransform(other, this.game.world)
                : tf;
            const dx = wt.x - ox;
            const dy = wt.y - oy;
            const distSq = dx * dx + dy * dy;
            if (distSq <= totalRSq) {
                results.push({ entity: other, distSq, dx, dy });
            }
        }
        return results;
    }

    findNearestInRadius(originX, originY, radius, targetTag = null, options = {}) {
        const list = this.findEntitiesInRadius(originX, originY, radius, targetTag, options);
        let best = null;
        for (let i = 0; i < list.length; i++) {
            if (!best || list[i].distSq < best.distSq) {
                best = list[i];
            }
        }
        return best;
    }

    findEntitiesInBox(centerX, centerY, width, height, targetTag = null, options = {}) {
        const cx = Number(centerX) || 0;
        const cy = Number(centerY) || 0;
        const hw = Math.max(0, Number(width) || 0) * 0.5;
        const hh = Math.max(0, Number(height) || 0) * 0.5;
        const qMinX = cx - hw;
        const qMaxX = cx + hw;
        const qMinY = cy - hh;
        const qMaxY = cy + hh;
        const targetLower = targetTag ? String(targetTag).trim().toLowerCase() : '';
        const excludeId = options.exclude
            ? (typeof options.exclude === 'string' ? options.exclude : (options.exclude.id || options.exclude._id))
            : null;

        const inactiveLayers = this._getInactiveLayers();
        const candidates = this._spatialGridValid
            ? this.querySpatialGrid(qMinX, qMinY, qMaxX, qMaxY)
            : (this.game?.world?.entities || []);

        const results = [];
        for (let i = 0; i < candidates.length; i++) {
            const other = candidates[i];
            if (!other || other.active === false) continue;
            const otherId = other.id || other._id;
            if (excludeId && otherId === excludeId) continue;
            if (other.layerId && inactiveLayers.has(other.layerId)) continue;
            if (targetLower && !this._matchesTag(other, targetLower)) continue;

            const bounds = this.getBounds(other);
            if (bounds.length > 0) {
                const ua = this._getBoundsUnionAABB(bounds);
                if (ua.maxX < qMinX || ua.minX > qMaxX || ua.maxY < qMinY || ua.minY > qMaxY) {
                    continue;
                }
            } else {
                const tf = other.components && (other.components.Transform || other.components.UITransform);
                if (!tf) continue;
                const wt = (other.parentId && this.game?.world)
                    ? RenderUtils.getGlobalTransform(other, this.game.world)
                    : tf;
                if (wt.x < qMinX || wt.x > qMaxX || wt.y < qMinY || wt.y > qMaxY) {
                    continue;
                }
            }
            results.push(other);
        }
        return results;
    }

    separateByTag(entity, targetTag, minDist, strength = 0.5) {
        const tf = entity?.components?.Transform;
        if (!tf || entity.active === false) return { x: 0, y: 0, count: 0 };
        const minD = Math.max(0, Number(minDist) || 0);
        if (minD <= 0) return { x: 0, y: 0, count: 0 };

        const nearby = this.findEntitiesInRadius(tf.x, tf.y, minD, targetTag, { exclude: entity });
        const pushFactor = Number(strength) || 0.5;
        let pushX = 0;
        let pushY = 0;
        let count = 0;

        for (let i = 0; i < nearby.length; i++) {
            const { dx, dy, distSq } = nearby[i];
            if (distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const overlap = minD - dist;
                pushX -= (dx / dist) * overlap * pushFactor;
                pushY -= (dy / dist) * overlap * pushFactor;
            } else {
                pushX += minD * 0.5 * pushFactor;
            }
            count++;
        }

        if (count > 0) {
            tf.x += pushX;
            tf.y += pushY;
        }
        return { x: pushX, y: pushY, count };
    }

    getColliderShape(entity, scriptId) {
        if (!entity || !entity.components || !entity.components.Collider) return null;
        const shapes = entity.components.Collider.data;
        if (!Array.isArray(shapes)) return null;
        const idLower = String(scriptId).trim().toLowerCase();
        return shapes.find(s => 
            s.scriptId === scriptId ||
            s.id === scriptId ||
            String(s.scriptId || '').toLowerCase() === idLower ||
            String(s.id || '').toLowerCase() === idLower
        ) || null;
    }

    setColliderEnabled(entity, scriptId, enabled = true) {
        const shape = this.getColliderShape(entity, scriptId);
        if (shape) {
            shape.enabled = Boolean(enabled);
            this.invalidateBounds(entity);
            return true;
        }
        return false;
    }

    checkHitbox(attackerEntity, hitboxIdentifier, targetTag = null, targetTypes = null) {
        if (!attackerEntity || attackerEntity.active === false) return [];
        const attackerBounds = this.getBounds(attackerEntity);
        if (attackerBounds.length === 0) return [];

        let hbBound = null;
        if (typeof hitboxIdentifier === 'string') {
            const idLower = String(hitboxIdentifier).trim().toLowerCase();
            hbBound = attackerBounds.find(b =>
                b.scriptId === hitboxIdentifier ||
                b.id === hitboxIdentifier ||
                String(b.scriptId || '').toLowerCase() === idLower ||
                String(b.id || '').toLowerCase() === idLower
            );
        } else if (hitboxIdentifier && typeof hitboxIdentifier === 'object') {
            hbBound = hitboxIdentifier;
        }

        if (!hbBound) {
            hbBound = attackerBounds.find(b => b.type === 'hitbox') || attackerBounds[0];
        }
        if (!hbBound) return [];

        const validTargetTypes = Array.isArray(targetTypes) 
            ? targetTypes 
            : (targetTypes ? [targetTypes] : ['hurtbox', 'solid', 'trigger']);

        const results = [];
        const attackerId = attackerEntity.id || attackerEntity._id;
        this._ensureBoundAABB(hbBound);
        const inactiveLayers = this._getInactiveLayers();
        const entities = this._spatialGridValid
            ? this.querySpatialGrid(hbBound.minX, hbBound.minY, hbBound.maxX, hbBound.maxY)
            : (this.game.world?.entities || []);

        for (let i = 0; i < entities.length; i++) {
            const other = entities[i];
            const otherId = other.id || other._id;
            if (otherId === attackerId || other.active === false) continue;
            if (other.layerId && inactiveLayers.has(other.layerId)) continue;

            if (targetTag && targetTag.trim() !== '') {
                const targetLower = targetTag.trim().toLowerCase();
                const match = typeof other.hasTag === 'function'
                    ? other.hasTag(targetLower)
                    : (Array.isArray(other.tags)
                        ? other.tags.some(t => String(t).trim().toLowerCase() === targetLower)
                        : String(other.tag || other.components?.Tags?.value || '').trim().toLowerCase() === targetLower);
                if (!match) continue;
            }

            const otherBounds = this.getBounds(other);
            if (otherBounds.length === 0) {
                const oT = other.components && (other.components.Transform || other.components.UITransform);
                if (oT) {
                    const useWorld = Boolean(other.parentId && this.game?.world);
                    const wt = useWorld ? RenderUtils.getGlobalTransform(other, this.game.world) : oT;
                    const fallbackBound = {
                        x: wt.x,
                        y: wt.y,
                        w: (oT.width || DEFAULT_ENTITY_SIZE) * Math.abs(wt.scaleX ?? 1),
                        h: (oT.height || DEFAULT_ENTITY_SIZE) * Math.abs(wt.scaleY ?? 1),
                        rotation: (wt.rotation || 0) * (Math.PI / 180),
                        pivotX: oT.pivotX ?? 0.5,
                        pivotY: oT.pivotY ?? 0.5,
                        cornerRadius: 0,
                        type: 'hurtbox'
                    };
                    if (this._obbIntersect(hbBound, fallbackBound)) {
                        results.push({ entity: other, targetBound: fallbackBound, attackerBound: hbBound });
                    }
                }
                continue;
            }

            for (const bB of otherBounds) {
                if (validTargetTypes.length > 0 && !validTargetTypes.includes(bB.type)) {
                    continue;
                }
                if (this._obbIntersect(hbBound, bB)) {
                    results.push({ entity: other, targetBound: bB, attackerBound: hbBound });
                    break;
                }
            }
        }

        return results;
    }

    _getInactiveLayers() {
        return this._refreshInactiveLayers();
    }

    _getTilemapHitBounds(boundsA, tilemapEntity) {
        const tm = tilemapEntity?.components?.Tilemap;
        if (!tm || !tm.data) return null;

        const tileW = Number(tm.width || tm.tileWidth) || DEFAULT_ENTITY_SIZE;
        const tileH = Number(tm.height || tm.tileHeight) || DEFAULT_ENTITY_SIZE;
        if (tileW <= 0 || tileH <= 0) return null;

        const tf = RenderUtils ? RenderUtils.getGlobalTransform(tilemapEntity, this.game?.world) : (tilemapEntity.components?.Transform || { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 });
        const scaleX = (tf.flipX ? -1 : 1) * (tf.scaleX ?? 1);
        const scaleY = (tf.flipY ? -1 : 1) * (tf.scaleY ?? 1);
        if (scaleX === 0 || scaleY === 0) return null;

        const rotRad = (tf.rotation || 0) * (Math.PI / 180);
        const cosR = Math.cos(rotRad);
        const sinR = Math.sin(rotRad);

        const scaledTileW = tileW * scaleX;
        const scaledTileH = tileH * scaleY;
        const absTileW = Math.abs(scaledTileW);
        const absTileH = Math.abs(scaledTileH);

        const corners = this._getObbCorners(boundsA);
        if (!corners || corners.length === 0) return null;

        let minLocalX = Infinity;
        let maxLocalX = -Infinity;
        let minLocalY = Infinity;
        let maxLocalY = -Infinity;

        for (let i = 0; i < corners.length; i++) {
            const c = corners[i];
            const dx = c.x - tf.x;
            const dy = c.y - tf.y;
            const lx = (dx * cosR) + (dy * sinR);
            const ly = (-dx * sinR) + (dy * cosR);

            if (lx < minLocalX) minLocalX = lx;
            if (lx > maxLocalX) maxLocalX = lx;
            if (ly < minLocalY) minLocalY = ly;
            if (ly > maxLocalY) maxLocalY = ly;
        }

        let minGx, maxGx, minGy, maxGy;
        if (scaledTileW > 0) {
            minGx = Math.floor(minLocalX / scaledTileW);
            maxGx = Math.floor(maxLocalX / scaledTileW);
        } else {
            minGx = Math.floor(maxLocalX / scaledTileW);
            maxGx = Math.floor(minLocalX / scaledTileW);
        }

        if (scaledTileH > 0) {
            minGy = Math.floor(minLocalY / scaledTileH);
            maxGy = Math.floor(maxLocalY / scaledTileH);
        } else {
            minGy = Math.floor(maxLocalY / scaledTileH);
            maxGy = Math.floor(minLocalY / scaledTileH);
        }

        const isArrayData = Array.isArray(tm.data);
        const cols = isArrayData ? (Number(tm.cols || tm.columns) || 0) : 0;
        if (!isArrayData && typeof tm.data === 'object') {
            if (!tm._tileIndex || tm._boundsDirty || tm._boundsDataRef !== tm.data) {
                TilemapMath.getBounds(tm);
            }
        }
        const tileIndex = tm._tileIndex;

        let bestHit = null;
        let maxOverlap = -1;

        for (let gy = minGy; gy <= maxGy; gy++) {
            for (let gx = minGx; gx <= maxGx; gx++) {
                let tileId = 0;
                if (isArrayData) {
                    if (cols > 0 && gx >= 0 && gx < cols && gy >= 0) {
                        tileId = tm.data[gy * cols + gx] || 0;
                    }
                } else if (tileIndex) {
                    tileId = tileIndex.get(((gx + 32768) * 65536) + (gy + 32768)) || 0;
                }

                if (!tileId || tileId <= 0) continue;

                const x1 = gx * scaledTileW;
                const x2 = (gx + 1) * scaledTileW;
                const y1 = gy * scaledTileH;
                const y2 = (gy + 1) * scaledTileH;

                const lxMin = Math.min(x1, x2);
                const lyMin = Math.min(y1, y2);

                const dstX = tf.x + (lxMin * cosR - lyMin * sinR);
                const dstY = tf.y + (lxMin * sinR + lyMin * cosR);

                const tileBounds = {
                    x: dstX,
                    y: dstY,
                    w: absTileW,
                    h: absTileH,
                    rotation: rotRad,
                    pivotX: 0,
                    pivotY: 0,
                    type: 'solid'
                };

                const hit = this._obbIntersect(boundsA, tileBounds);
                if (hit) {
                    if (hit.overlap > maxOverlap) {
                        maxOverlap = hit.overlap;
                        bestHit = tileBounds;
                    }
                }
            }
        }

        return bestHit;
    }

    _findCollision(entity, requiredType = null, targetTag = null) {
        const boundsAList = this.getBounds(entity);
        if (boundsAList.length === 0) return null;

        const currentId = entity.id || entity._id;
        const inactiveLayers = this._getInactiveLayers();
        let entities;
        if (this._spatialGridValid) {
            const ua = this._getBoundsUnionAABB(boundsAList);
            entities = this.querySpatialGrid(ua.minX - 2, ua.minY - 2, ua.maxX + 2, ua.maxY + 2);
        } else {
            entities = this.game.world.entities;
        }

        const oneWayTag = entity._oneWayTag || entity.components?.Physics?._oneWayTag;
        const isDropping = Boolean((entity._dropThroughTimer > 0) || (entity.components?.Physics?._dropThroughTimer > 0));
        const phys = entity.components?.Physics;
        const minFloorNormalY = getMinFloorNormalY(phys);
        const isMovingUp = Boolean((phys && phys.velocityY < IS_MOVING_UP_EPSILON) || (this._currentStepDy !== undefined && this._currentStepDy < -MIN_MOVE_DISTANCE));

        let currFeetY = -Infinity;
        const solidBoundsA = boundsAList.filter(b => b.type === 'solid');
        if (solidBoundsA.length > 0) {
            for (let b of solidBoundsA) {
                const c = this._getObbCorners(b);
                const maxCy = Math.max(...c.map(pt => pt.y));
                if (maxCy > currFeetY) currFeetY = maxCy;
            }
        }
        const stepDy = this._currentStepDy || 0;
        const prevFeetY = currFeetY - stepDy;

        for (let i = 0; i < entities.length; i++) {
            const other = entities[i];
            const otherId = other.id || other._id;
            
            if (otherId === currentId) continue;
            if (other.active === false) continue;
            if (other.layerId && inactiveLayers.has(other.layerId)) continue;
            
            if (targetTag && targetTag.trim() !== "") {
                const targetLower = targetTag.trim().toLowerCase();
                const match = typeof other.hasTag === 'function'
                    ? other.hasTag(targetLower)
                    : (Array.isArray(other.tags)
                        ? other.tags.some(t => String(t).trim().toLowerCase() === targetLower)
                        : String(other.tag || other.components?.Tags?.value || '').trim().toLowerCase() === targetLower);
                if (!match) continue; 
            }

            const isOneWay = Boolean(oneWayTag && this.isOneWayPlatform(other, oneWayTag));

            if (isOneWay) {
                if (isDropping || isMovingUp) {
                    continue;
                }
            }

            if (other.components.Tilemap && other.components.Tilemap.isSolid) {
                if (requiredType !== null && requiredType !== 'solid') continue;
                
                for (let bA of boundsAList) {
                    if (requiredType !== null && bA.type !== requiredType) continue;
                    const hitBounds = this._getTilemapHitBounds(bA, other);
                    if (hitBounds) {
                        if (isOneWay) {
                            const tbCorners = this._getObbCorners(hitBounds);
                            const platformTopY = Math.min(...tbCorners.map(c => c.y));
                            const tolerance = Math.max(ONE_WAY_COLLISION_BASE_TOLERANCE, Math.abs(stepDy) + ONE_WAY_COLLISION_STEP_MARGIN);
                            if (prevFeetY > platformTopY + tolerance) {
                                continue;
                            }
                            const intersect = this._obbIntersect(bA, hitBounds, minFloorNormalY);
                            if (!intersect || (intersect.axis && intersect.axis.y >= minFloorNormalY)) {
                                continue;
                            }
                        }
                        return other;
                    }
                }
            } else {
                const boundsBList = this.getBounds(other);
                if (boundsBList.length === 0) continue;

                for (let bA of boundsAList) {
                    if (requiredType !== null && bA.type !== requiredType) continue;
                    for (let bB of boundsBList) {
                        if (requiredType !== null && bB.type !== requiredType) continue;
                        const intersect = this._obbIntersect(bA, bB, minFloorNormalY);
                        if (intersect) {
                            if (isOneWay) {
                                const bBCorners = this._getObbCorners(bB);
                                const platformTopY = Math.min(...bBCorners.map(c => c.y));
                                const tolerance = Math.max(ONE_WAY_COLLISION_BASE_TOLERANCE, Math.abs(stepDy) + ONE_WAY_COLLISION_STEP_MARGIN);
                                if (prevFeetY > platformTopY + tolerance) {
                                    continue;
                                }
                                if (intersect.axis && intersect.axis.y >= minFloorNormalY) {
                                    continue;
                                }
                            }
                            return other;
                        }
                    }
                }
            }
        }
        return null;
    }

    _findAllCollisions(entity, requiredType = null, targetTag = null) {
        const results = [];
        const boundsAList = this.getBounds(entity);
        if (boundsAList.length === 0) return results;

        const currentId = entity.id || entity._id;
        const inactiveLayers = this._getInactiveLayers();
        let entities;
        if (this._spatialGridValid) {
            const ua = this._getBoundsUnionAABB(boundsAList);
            entities = this.querySpatialGrid(ua.minX - 2, ua.minY - 2, ua.maxX + 2, ua.maxY + 2);
        } else {
            entities = this.game.world.entities;
        }

        for (let i = 0; i < entities.length; i++) {
            const other = entities[i];
            const otherId = other.id || other._id;

            if (otherId === currentId) continue;
            if (other.active === false) continue;
            if (other.layerId && inactiveLayers.has(other.layerId)) continue;

            if (targetTag && targetTag.trim() !== "") {
                const targetLower = targetTag.trim().toLowerCase();
                const match = typeof other.hasTag === 'function'
                    ? other.hasTag(targetLower)
                    : (Array.isArray(other.tags)
                        ? other.tags.some(t => String(t).trim().toLowerCase() === targetLower)
                        : String(other.tag || other.components?.Tags?.value || '').trim().toLowerCase() === targetLower);
                if (!match) continue; 
            }

            let collided = false;

            if (other.components.Tilemap && other.components.Tilemap.isSolid) {
                if (requiredType !== null && requiredType !== 'solid') continue;
                
                for (let bA of boundsAList) {
                    if (requiredType !== null && bA.type !== requiredType) continue;
                    if (this._getTilemapHitBounds(bA, other)) {
                        collided = true;
                        break;
                    }
                }
            } else {
                const boundsBList = this.getBounds(other);
                for (let bA of boundsAList) {
                    if (requiredType !== null && bA.type !== requiredType) continue;
                    for (let bB of boundsBList) {
                        if (requiredType !== null && bB.type !== requiredType) continue;
                        if (this._obbIntersect(bA, bB)) {
                            collided = true;
                            break;
                        }
                    }
                    if (collided) break;
                }
            }

            if (collided) {
                results.push(other);
            }
        }
        return results;
    }

    getBounds(entity) {
        const localT = entity.components.Transform;
        if (!localT) return [];

        const t = (entity.parentId && this.game?.world)
            ? { ...RenderUtils.getGlobalTransform(entity, this.game.world), flipX: localT.flipX, flipY: localT.flipY }
            : localT;

        const boundsList = [];
        const isFlippedX = Boolean(t.flipX);
        const scaleX = (t.scaleX ?? 1) * (t.flipX ? -1 : 1);
        const scaleY = (t.scaleY ?? 1) * (t.flipY ? -1 : 1);
        const tRotRad = (t.rotation || 0) * (Math.PI / 180) * (isFlippedX ? -1 : 1);
        const cosT = Math.cos(tRotRad);
        const sinT = Math.sin(tRotRad);

        const entityW = t.width || DEFAULT_ENTITY_SIZE;
        const entityH = t.height || DEFAULT_ENTITY_SIZE;

        const colliderComp = entity.components.Collider;
        if (colliderComp && Array.isArray(colliderComp.data)) {
            for (let i = 0; i < colliderComp.data.length; i++) {
                const c = colliderComp.data[i];
                if (!c.enabled) continue; 

                const cW = (c.autoFit ? entityW : c.width) * Math.abs(scaleX);
                const cH = (c.autoFit ? entityH : c.height) * Math.abs(scaleY);
                let pX = c.pivotX ?? 0.5;
                let pY = c.pivotY ?? 0.5;

                const localTlX = -entityW * Math.abs(scaleX) * (t.pivotX ?? 0.5) + (c.offsetX || 0) * Math.abs(scaleX);
                const localTlY = -entityH * Math.abs(scaleY) * (t.pivotY ?? 0.5) + (c.offsetY || 0) * Math.abs(scaleY);

                let localPx = localTlX + cW * pX;
                let localPy = localTlY + cH * pY;

                const shouldFlipX = isFlippedX && (c.autoFlipX !== false);
                if (shouldFlipX) {
                    localPx = -localPx;
                    pX = 1 - pX;
                }

                const isLockRot = Boolean(c.lockWorldRotation);
                const worldPx = isLockRot ? (t.x + localPx) : (t.x + localPx * cosT - localPy * sinT);
                const worldPy = isLockRot ? (t.y + localPy) : (t.y + localPx * sinT + localPy * cosT);

                let totalRot = isLockRot 
                    ? ((c.rotation || 0) * (Math.PI / 180) * (shouldFlipX ? -1 : 1)) 
                    : (c.autoFit ? tRotRad : tRotRad + (((c.rotation || 0) * (Math.PI / 180)) * (shouldFlipX ? -1 : 1)));

                const cRadius = Math.max(0, Math.min(
                    (Number(c.cornerRadius) || 0) * Math.min(Math.abs(scaleX), Math.abs(scaleY)),
                    cW * 0.5,
                    cH * 0.5
                ));

                const bound = {
                    x: worldPx, 
                    y: worldPy, 
                    w: cW, 
                    h: cH,
                    rotation: totalRot,
                    pivotX: pX,
                    pivotY: pY,
                    cornerRadius: cRadius,
                    type: c.type || 'solid',
                    id: c.id,
                    scriptId: c.scriptId,
                    shape: c
                };
                this._ensureBoundAABB(bound);
                boundsList.push(bound);
            }
        }

        const shapeComp = entity.components.ShapeRenderer;
        if (shapeComp && shapeComp.lockToTransform) {
            if (shapeComp.enablePolygonCollision) {
                const pX = t.pivotX ?? 0.5;
                const pY = t.pivotY ?? 0.5;
                const sX = entityW * scaleX;
                const sY = entityH * scaleY;
                const offsets = [
                    [-pX, -pY],
                    [1 - pX, -pY],
                    [1 - pX, 1 - pY],
                    [-pX, 1 - pY]
                ];
                boundsList.push({
                    type: 'solid',
                    vertices: offsets.map(([ox, oy]) => {
                        const dx = ox * sX;
                        const dy = oy * sY;
                        return {
                            x: t.x + (dx * cosT - dy * sinT),
                            y: t.y + (dx * sinT + dy * cosT)
                        };
                    })
                });
            }
        } else if (shapeComp && shapeComp.elements) {
            const enablePoly = Boolean(shapeComp.enablePolygonCollision);
            const enableSeg = Boolean(shapeComp.enableSegmentCollision);
            const enableCircle = Boolean(shapeComp.enableCircleCollision);

            if (enablePoly || enableSeg || enableCircle) {
                const pointMap = new Map();
                for (const el of shapeComp.elements) {
                    if (el.type === 'point') pointMap.set(el.id, el);
                }

                const absScaleX = (entityW / 100) * scaleX;
                const absScaleY = (entityH / 100) * scaleY;

                const toWorld = (lx, ly) => {
                    const dx = lx * absScaleX;
                    const dy = ly * absScaleY;
                    return {
                        x: t.x + (dx * cosT - dy * sinT),
                        y: t.y + (dx * sinT + dy * cosT)
                    };
                };

                for (const el of shapeComp.elements) {
                    if (el.enabled === false) continue;

                    if (enablePoly && el.type === 'polygon') {
                        const pts = (el.points || []).map(id => pointMap.get(id)).filter(Boolean);
                        if (pts.length >= 3) {
                            boundsList.push({ 
                                type: 'solid', 
                                vertices: pts.map(p => toWorld(p.x, p.y)) 
                            });
                        }
                    }

                    if (enableSeg) {
                        if (el.type === 'segment') {
                            const pts = (el.points || []).map(id => pointMap.get(id)).filter(Boolean);
                            for (let k = 0; k < pts.length - 1; k++) {
                                boundsList.push({
                                    type: 'solid',
                                    vertices: [toWorld(pts[k].x, pts[k].y), toWorld(pts[k+1].x, pts[k+1].y)]
                                });
                            }
                        } else if (el.type === 'line') {
                            const p1 = pointMap.get(el.p1);
                            const p2 = pointMap.get(el.p2);
                            if (p1 && p2) {
                                boundsList.push({ 
                                    type: 'solid', 
                                    vertices: [toWorld(p1.x, p1.y), toWorld(p2.x, p2.y)] 
                                });
                            }
                        }
                    }

                    if (enableCircle && el.type === 'circle') {
                        const centerPt = pointMap.get(el.pCenter);
                        const edgePt = pointMap.get(el.pEdge);
                        if (centerPt && edgePt) {
                            const worldCenter = toWorld(centerPt.x, centerPt.y);
                            const worldEdge = toWorld(edgePt.x, edgePt.y);
                            const radius = Math.hypot(worldEdge.x - worldCenter.x, worldEdge.y - worldCenter.y);
                            
                            boundsList.push({
                                type: 'solid',
                                shapeType: 'circle',
                                x: worldCenter.x,
                                y: worldCenter.y,
                                radius: radius 
                            });
                        }
                    }
                }
            }
        }

        return boundsList;
    }

    _obbIntersect(a, b, minFloorNormalY = DEFAULT_MIN_FLOOR_NORMAL_Y) {
        this._ensureBoundAABB(a);
        this._ensureBoundAABB(b);
        if (a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY) {
            return false;
        }

        const isCircleA = a.shapeType === 'circle';
        const isCircleB = b.shapeType === 'circle';

        if (isCircleA && isCircleB) {
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const overlap = (a.radius + b.radius) - dist;
            
            if (overlap > 0) {
                const axis = dist > 0 ? { x: dx / dist, y: dy / dist } : { x: 1, y: 0 };
                return { overlap, axis };
            }
            return false;
        }

        const cornersA = isCircleA ? [] : (a.cornerRadius > 0 ? this._getInnerCorners(a, this._scratchCornersA) : this._getObbCorners(a, this._scratchCornersA));
        const cornersB = isCircleB ? [] : (b.cornerRadius > 0 ? this._getInnerCorners(b, this._scratchCornersB) : this._getObbCorners(b, this._scratchCornersB));

        const isSegmentA = cornersA.length === 2;
        const isSegmentB = cornersB.length === 2;
        const segmentCorners = isSegmentB ? cornersB : (isSegmentA ? cornersA : null);
        let segmentFloorNormal = null;

        if (segmentCorners) {
            const p1 = segmentCorners[0];
            const p2 = segmentCorners[1];
            const sx = p2.x - p1.x;
            const sy = p2.y - p1.y;
            const slen = Math.hypot(sx, sy) || 1;
            let nx = -sy / slen;
            let ny = sx / slen;
            if (ny > 0) { nx = -nx; ny = -ny; }
            if (ny < minFloorNormalY) {
                segmentFloorNormal = { x: nx, y: ny };
            }
        }
        
        const axes = this._scratchAxes;
        axes.length = 0;
        this._pushObbAxes(cornersA, axes);
        this._pushObbAxes(cornersB, axes);
        
        if (isCircleA && cornersB.length > 0) {
            const axis = this._getCircleToPolygonAxis(a, cornersB);
            if (axis) axes.push(axis);
        }
        if (isCircleB && cornersA.length > 0) {
            const axis = this._getCircleToPolygonAxis(b, cornersA);
            if (axis) axes.push(axis);
        }

        if (a.cornerRadius > 0 && cornersB.length > 0) {
            for (let i = 0; i < cornersA.length; i++) {
                const axis = this._getCircleToPolygonAxis(cornersA[i], cornersB);
                if (axis) axes.push(axis);
            }
        }
        if (b.cornerRadius > 0 && cornersA.length > 0) {
            for (let i = 0; i < cornersB.length; i++) {
                const axis = this._getCircleToPolygonAxis(cornersB[i], cornersA);
                if (axis) axes.push(axis);
            }
        }

        let minOverlap = Infinity;
        let smallestAxis = null;

        for (let i = 0; i < axes.length; i++) {
            const axis = axes[i];
            const pA = this._projectShape(a, cornersA, axis);
            const pB = this._projectShape(b, cornersB, axis);
            
            if (pA.max <= pB.min || pB.max <= pA.min) return false;
            
            // Ghost collision prevention: Floor segments must never select horizontal wall axes (|axis.y| < 0.2)
            if (segmentFloorNormal && Math.abs(axis.y) < Math.abs(minFloorNormalY)) {
                continue;
            }

            const overlap = Math.min(pA.max - pB.min, pB.max - pA.min);
            if (overlap < minOverlap) {
                minOverlap = overlap;
                smallestAxis = axis;
            }
        }

        // For floor segments, always prioritize pushing along the segment's upward floor normal
        if (segmentFloorNormal) {
            smallestAxis = segmentFloorNormal;
            const pA = this._projectShape(a, cornersA, smallestAxis);
            const pB = this._projectShape(b, cornersB, smallestAxis);
            minOverlap = Math.min(pA.max - pB.min, pB.max - pA.min);
        }

        if (!smallestAxis) return false;

        if (segmentFloorNormal) {
            // A floor segment must always push the colliding entity upwards out of the ground
            if (isSegmentB) {
                if (smallestAxis.y > 0) {
                    smallestAxis = { x: -smallestAxis.x, y: -smallestAxis.y };
                }
            } else {
                if (smallestAxis.y < 0) {
                    smallestAxis = { x: -smallestAxis.x, y: -smallestAxis.y };
                }
            }
        } else {
            const cxA = isCircleA ? a.x : cornersA.reduce((sum, c) => sum + c.x, 0) / (cornersA.length || 1);
            const cyA = isCircleA ? a.y : cornersA.reduce((sum, c) => sum + c.y, 0) / (cornersA.length || 1);
            
            const cxB = isCircleB ? b.x : cornersB.reduce((sum, c) => sum + c.x, 0) / (cornersB.length || 1);
            const cyB = isCircleB ? b.y : cornersB.reduce((sum, c) => sum + c.y, 0) / (cornersB.length || 1);

            const dx = cxA - cxB;
            const dy = cyA - cyB;

            if (smallestAxis && (dx * smallestAxis.x + dy * smallestAxis.y < 0)) {
                smallestAxis.x *= -1;
                smallestAxis.y *= -1;
            }
        }

        return { overlap: minOverlap, axis: smallestAxis };
    }

    _projectShape(shape, corners, axis) {
        if (shape.shapeType === 'circle') {
            const centerProj = shape.x * axis.x + shape.y * axis.y;
            return { 
                min: centerProj - shape.radius, 
                max: centerProj + shape.radius 
            };
        }
        
        let min = Infinity, max = -Infinity;
        for (let i = 0; i < corners.length; i++) {
            const dot = corners[i].x * axis.x + corners[i].y * axis.y;
            if (dot < min) min = dot;
            if (dot > max) max = dot;
        }

        if (shape.cornerRadius > 0) {
            return { 
                min: min - shape.cornerRadius, 
                max: max + shape.cornerRadius 
            };
        }

        return { min, max };
    }

    _getInnerCorners(b, out = null) {
        const r = b.cornerRadius || 0;
        if (r <= 0) return this._getObbCorners(b, out);

        const cx = b.x; 
        const cy = b.y;
        const cos = Math.cos(b.rotation || 0);
        const sin = Math.sin(b.rotation || 0);
        
        const left = -b.w * (b.pivotX ?? 0.5) + r;
        const right = b.w * (1 - (b.pivotX ?? 0.5)) - r;
        const top = -b.h * (b.pivotY ?? 0.5) + r;
        const bottom = b.h * (1 - (b.pivotY ?? 0.5)) - r;
        
        if (out) {
            out[0].x = cx + left*cos - top*sin;    out[0].y = cy + left*sin + top*cos;
            out[1].x = cx + right*cos - top*sin;   out[1].y = cy + right*sin + top*cos;
            out[2].x = cx + right*cos - bottom*sin; out[2].y = cy + right*sin + bottom*cos;
            out[3].x = cx + left*cos - bottom*sin;  out[3].y = cy + left*sin + bottom*cos;
            return out;
        }
        return [
            { x: cx + left*cos - top*sin, y: cy + left*sin + top*cos },      
            { x: cx + right*cos - top*sin, y: cy + right*sin + top*cos },   
            { x: cx + right*cos - bottom*sin, y: cy + right*sin + bottom*cos }, 
            { x: cx + left*cos - bottom*sin, y: cy + left*sin + bottom*cos }
        ];
    }

    _getCircleToPolygonAxis(circle, corners) {
        let closestDistSq = Infinity;
        let closestPt = null;

        for (let i = 0; i < corners.length; i++) {
            const dx = corners[i].x - circle.x;
            const dy = corners[i].y - circle.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < closestDistSq) {
                closestDistSq = distSq;
                closestPt = corners[i];
            }
        }

        if (!closestPt) return null;

        const dx = closestPt.x - circle.x;
        const dy = closestPt.y - circle.y;
        const len = Math.hypot(dx, dy);
        
        if (len > 0) return { x: dx / len, y: dy / len };
        return { x: 1, y: 0 }; 
    }

    _getObbCorners(b, out = null) {
        if (b.vertices) return b.vertices; 
        if (b.shapeType === 'circle') {
            const r = b.radius;
            if (out) {
                out[0].x = b.x - r; out[0].y = b.y - r;
                out[1].x = b.x + r; out[1].y = b.y - r;
                out[2].x = b.x + r; out[2].y = b.y + r;
                out[3].x = b.x - r; out[3].y = b.y + r;
                return out;
            }
            return [
                { x: b.x - r, y: b.y - r }, 
                { x: b.x + r, y: b.y - r },
                { x: b.x + r, y: b.y + r },
                { x: b.x - r, y: b.y + r } 
            ];
        }

        const cx = b.x; 
        const cy = b.y;
        const cos = Math.cos(b.rotation || 0);
        const sin = Math.sin(b.rotation || 0);
        
        const left = -b.w * (b.pivotX ?? 0.5);
        const right = b.w * (1 - (b.pivotX ?? 0.5));
        const top = -b.h * (b.pivotY ?? 0.5);
        const bottom = b.h * (1 - (b.pivotY ?? 0.5));
        
        if (out) {
            out[0].x = cx + left*cos - top*sin;    out[0].y = cy + left*sin + top*cos;
            out[1].x = cx + right*cos - top*sin;   out[1].y = cy + right*sin + top*cos;
            out[2].x = cx + right*cos - bottom*sin; out[2].y = cy + right*sin + bottom*cos;
            out[3].x = cx + left*cos - bottom*sin;  out[3].y = cy + left*sin + bottom*cos;
            return out;
        }
        return [
            { x: cx + left*cos - top*sin, y: cy + left*sin + top*cos },      
            { x: cx + right*cos - top*sin, y: cy + right*sin + top*cos },   
            { x: cx + right*cos - bottom*sin, y: cy + right*sin + bottom*cos }, 
            { x: cx + left*cos - bottom*sin, y: cy + left*sin + bottom*cos }
        ];
    }

    _pushObbAxes(c, out) {
        for (let i = 0; i < c.length; i++) {
            const p1 = c[i];
            const p2 = c[(i + 1) % c.length];
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.hypot(dx, dy);
            if (len > 0) {
                out.push({ x: -dy / len, y: dx / len });
            }
        }
    }

    _getObbAxes(c) {
        const axes = [];
        this._pushObbAxes(c, axes);
        return axes;
    }

    _resolveOverlap(entity, other, minFloorNormalY = getMinFloorNormalY(entity.components?.Physics)) {
        const t = entity.components.Transform;
        const boundsAList = this.getBounds(entity).filter(b => b.type === 'solid');
        
        let mtv = null;

        for (let bA of boundsAList) {
            if (other.components.Tilemap && Boolean(other.components.Tilemap.isSolid)) {
                let hitBounds = this._getTilemapHitBounds(bA, other);
                if (hitBounds) {
                    mtv = this._obbIntersect(bA, hitBounds, minFloorNormalY);
                }
            } else {
                const boundsBList = this.getBounds(other).filter(b => b.type === 'solid');
                for (let bB of boundsBList) {
                    let res = this._obbIntersect(bA, bB, minFloorNormalY);
                    if (res) {
                        mtv = res;
                        break;
                    }
                }
            }
            if (mtv) break;
        }

        if (!mtv || !mtv.axis || !Number.isFinite(mtv.overlap)) return null;

        const oneWayTag = entity._oneWayTag || entity.components?.Physics?._oneWayTag;
        const isOneWay = Boolean(oneWayTag && this.isOneWayPlatform(other, oneWayTag));

        if (isOneWay) {
            const isDropping = Boolean((entity._dropThroughTimer > 0) || (entity.components?.Physics?._dropThroughTimer > 0));
            const isMovingUp = Boolean((entity.components?.Physics?.velocityY < IS_MOVING_UP_EPSILON) || (this._currentStepDy !== undefined && this._currentStepDy < -MIN_MOVE_DISTANCE));
            if (isDropping || isMovingUp) {
                return null;
            }
            if (mtv.axis.y >= minFloorNormalY) {
                return null;
            }
        }

        if (mtv.axis.y < minFloorNormalY) {
            const verticalPush = -(mtv.overlap + SKIN_EPSILON) / Math.abs(mtv.axis.y);
            const clampedPushY = Math.min(0, verticalPush);
            if (Number.isFinite(clampedPushY)) t.y += clampedPushY;
        } else {
            const pushX = (Number(mtv.axis.x) || 0) * (mtv.overlap + SKIN_EPSILON);
            const pushY = (Number(mtv.axis.y) || 0) * (mtv.overlap + SKIN_EPSILON);
            if (Number.isFinite(pushX)) t.x += pushX;
            if (Number.isFinite(pushY)) t.y += pushY;
        }
        
        return mtv;
    }
}