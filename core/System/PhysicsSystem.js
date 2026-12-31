import {
    DEFAULT_GRAVITY,
    DEFAULT_GLOBAL_DRAG,
    DEFAULT_MAX_VELOCITY,
    DEFAULT_MAX_FALL_SPEED,
    DEFAULT_MAX_SLOPE_ANGLE,
    DEFAULT_SLOPE_ADAPT_SPEED,
    DEFAULT_FLOOR_SNAP_LENGTH,
    DEFAULT_COYOTE_TIME,
    MIN_MOVE_DISTANCE,
    MIN_ROTATION_EPSILON_RAD,
    GROUND_SENSOR_INSET_DEFAULT,
    GROUND_SENSOR_MAX_INSET_RATIO,
    GROUND_CANDIDATE_DIST_EPSILON,
    GROUND_CANDIDATE_OVERLAP_EPSILON,
    SLOPE_TARGET_DEADZONE_DEG,
    SLOPE_DIFF_DEADZONE_DEG,
    ONE_WAY_GROUNDED_TOLERANCE,
    DROP_THROUGH_EXIT_MARGIN,
    IS_MOVING_UP_VELOCITY,
    INTENTIONAL_MOVE_SPEED,
    FLOOR_REST_SPEED,
    MOVEMENT_RUN_SPEED,
    DOWNHILL_SNAP_SPEED,
    GROUNDED_GRACE_DURATION,
    getMinFloorNormalY
} from "./PhysicsConstants.js";

export default class PhysicsSystem {
    constructor(game) {
        this.game = game;
        this.MAX_VELOCITY = DEFAULT_MAX_VELOCITY;
        this.MIN_MOVE_DISTANCE = MIN_MOVE_DISTANCE;
    }

    update(dt) {
        if (this.game.isPaused) return;

        const sceneSettings = this.game.world?.settings?.physics || {};
        const GLOBAL_GRAVITY = typeof sceneSettings.gravity === 'number' ? sceneSettings.gravity : DEFAULT_GRAVITY;
        const GLOBAL_DRAG = typeof sceneSettings.drag === 'number' ? sceneSettings.drag : DEFAULT_GLOBAL_DRAG;

        const entities = this.game.world.entities;
        const colliderSys = this.game.colliderSystem;
        const inactiveLayers = colliderSys._refreshInactiveLayers();
        colliderSys.rebuildSpatialGrid(entities, inactiveLayers);

        for (let i = 0; i < entities.length; i++) {
            const entity = entities[i];

            if (entity.active === false) continue;
            if (entity.layerId && inactiveLayers.has(entity.layerId)) continue;
            if (!entity.components.Physics || !entity.components.Physics.enabled) continue;
            if (!entity.components.Transform) continue;

            const phys = entity.components.Physics;

            if (phys.isFrozen || phys.type === 'static') continue;

            const tf = entity.components.Transform;
            if (!entity._prevTransform) {
                entity._prevTransform = { x: tf.x, y: tf.y, rotation: tf.rotation || 0 };
            } else {
                entity._prevTransform.x = tf.x;
                entity._prevTransform.y = tf.y;
                entity._prevTransform.rotation = tf.rotation || 0;
            }

            if (typeof phys._dropThroughTimer === 'number' && phys._dropThroughTimer > 0) {
                phys._dropThroughTimer = Math.max(0, phys._dropThroughTimer - dt);
                entity._dropThroughTimer = phys._dropThroughTimer;
            } else if (typeof entity._dropThroughTimer === 'number' && entity._dropThroughTimer > 0) {
                entity._dropThroughTimer = Math.max(0, entity._dropThroughTimer - dt);
            }

            if (entity._dropThroughEntity && (entity._dropThroughTimer > 0 || phys._dropThroughTimer > 0)) {
                const dropEnt = entity._dropThroughEntity;
                const colSys = this.game.colliderSystem;
                const playerBounds = colSys.getBounds(entity).filter(b => b.type === 'solid');
                let dropBottomY = -Infinity;
                if (dropEnt.components?.Tilemap) {
                    for (let pb of playerBounds) {
                        const tb = colSys._getTilemapHitBounds(pb, dropEnt);
                        if (tb) {
                            const c = colSys._getObbCorners(tb);
                            const bY = Math.max(...c.map(pt => pt.y));
                            if (bY > dropBottomY) dropBottomY = bY;
                        }
                    }
                } else if (dropEnt.components?.Collider || dropEnt.components?.ShapeRenderer) {
                    const bList = colSys.getBounds(dropEnt).filter(b => b.type === 'solid');
                    for (let b of bList) {
                        const c = colSys._getObbCorners(b);
                        const bY = Math.max(...c.map(pt => pt.y));
                        if (bY > dropBottomY) dropBottomY = bY;
                    }
                }
                let playerTopY = Infinity;
                for (let pb of playerBounds) {
                    const c = colSys._getObbCorners(pb);
                    const minY = Math.min(...c.map(pt => pt.y));
                    if (minY < playerTopY) playerTopY = minY;
                }
                if (dropBottomY > -Infinity && playerTopY > dropBottomY + DROP_THROUGH_EXIT_MARGIN) {
                    entity._dropThroughTimer = 0;
                    phys._dropThroughTimer = 0;
                    entity._dropThroughEntity = null;
                    phys._dropThroughEntity = null;
                }
            }

            phys.collisionInfo = { hitSolid: null, hitSolidX: null, hitSolidY: null, hitTrigger: null };

            const isTopDown = phys.motionMode === 'topdown' || (phys.gravityScale === 0 && phys.motionMode !== 'platformer');
            const isKinematic = phys.type === 'kinematic';
            const applyGravity = !isTopDown && !isKinematic && phys.gravityScale !== 0;
            const preDragVelocityX = phys.velocityX;

            const halfGravityDv = applyGravity
                ? 0.5 * GLOBAL_GRAVITY * phys.gravityScale * dt
                : 0;
            let appliedHalfGravity = false;
            if (halfGravityDv !== 0) {
                phys.velocityY += halfGravityDv;
                appliedHalfGravity = true;
            }

            if (phys.drag > 0) {
                const effectiveDrag = GLOBAL_DRAG * phys.drag;
                const damping = Math.exp(-effectiveDrag * dt);
                phys.velocityX *= damping;
                if (isTopDown || phys.gravityScale === 0) {
                    phys.velocityY *= damping;
                }
            }

            if (phys._isIntentionalMove === undefined) {
                phys._isIntentionalMove = Math.abs(preDragVelocityX) > INTENTIONAL_MOVE_SPEED;
            }

            const maxFallSpeed = (typeof phys.maxFallSpeed === 'number' && phys.maxFallSpeed > 0)
                ? phys.maxFallSpeed
                : DEFAULT_MAX_FALL_SPEED;
            phys.velocityX = Math.max(-this.MAX_VELOCITY, Math.min(this.MAX_VELOCITY, phys.velocityX));
            phys.velocityY = Math.max(-this.MAX_VELOCITY, Math.min(applyGravity ? maxFallSpeed : this.MAX_VELOCITY, phys.velocityY));

            const wasGrounded = Boolean(phys.isGrounded);
            phys._wasGrounded = wasGrounded;

            if (applyGravity && wasGrounded && phys.isGrounded && phys.velocityY >= 0 && Math.abs(phys.velocityX) < FLOOR_REST_SPEED) {
                phys.velocityY = 0;
                appliedHalfGravity = false;
            }

            const baseDx = phys.velocityX * dt;
            let dx = baseDx;
            let dy = phys.velocityY * dt;

            const maxAngle = typeof phys.maxSlopeAngle === 'number' && phys.maxSlopeAngle > 0 ? phys.maxSlopeAngle : DEFAULT_MAX_SLOPE_ANGLE;
            const minFloorNormalY = getMinFloorNormalY(phys);
            if (wasGrounded && phys.groundEntity && phys.groundAngle && phys.velocityY >= 0 && Math.abs(phys.groundAngle) <= maxAngle && Math.abs(phys.velocityX) > FLOOR_REST_SPEED) {
                const angleRad = (phys.groundAngle * Math.PI) / 180;
                const cos = Math.cos(angleRad);
                const sin = Math.sin(angleRad);
                
                dx = baseDx * cos;
                dy = baseDx * sin;
            }

            if (Math.abs(dx) > this.MIN_MOVE_DISTANCE || Math.abs(dy) > this.MIN_MOVE_DISTANCE) {
                const hitResult = this.game.colliderSystem.moveAndSlide(entity, dx, dy);
                if (hitResult) {
                    phys.collisionInfo.hitSolidX = hitResult.x;
                    phys.collisionInfo.hitSolidY = hitResult.y;
                    phys.collisionInfo.hitSolid = hitResult.x || hitResult.y;
                    
                    if (hitResult.normals && hitResult.normals.length > 0) {
                        for (let j = 0; j < hitResult.normals.length; j++) {
                            const n = hitResult.normals[j];
                            const isWalkableFloor = n.y < minFloorNormalY;

                            if (isWalkableFloor) {
                                // For floors and walkable slopes, only cancel downward velocity
                                if (phys.velocityY > 0) {
                                    phys.velocityY = 0;
                                }
                                phys._lastSlideNormal = { x: n.x, y: n.y };
                            } else {
                                // For walls and ceilings, cancel velocity into the obstacle
                                const dot = phys.velocityX * n.x + phys.velocityY * n.y;
                                if (dot < 0) {
                                    phys.velocityX -= dot * n.x;
                                    phys.velocityY -= dot * n.y;
                                }
                            }
                        }
                    }
                }
            }

            if (applyGravity) {
                this._checkGrounded(entity, phys, inactiveLayers);
                if (appliedHalfGravity && !(phys.isGrounded && phys.velocityY >= 0)) {
                    phys.velocityY += halfGravityDv;
                    phys.velocityY = Math.max(-this.MAX_VELOCITY, Math.min(maxFallSpeed, phys.velocityY));
                }
            } else {
                phys.isGrounded = true;
            }

            this._checkTriggers(entity, phys);

            if (applyGravity) {
                if (phys.isGrounded && phys.velocityY > 0) {
                    phys.velocityY = 0;
                }
            }

            if (applyGravity && phys.alignToSlope) {
                this._updateSlopeAlignment(entity, phys, dt);
            }

            this._updateMovementState(phys, dt);
        }
    }

    _updateMovementState(phys, dt) {
        const isTopDown = phys.motionMode === 'topdown' || (phys.gravityScale === 0 && phys.motionMode !== 'platformer');

        if (isTopDown) {
            if (phys._isIntentionalMove || Math.abs(phys.velocityX) > MOVEMENT_RUN_SPEED || Math.abs(phys.velocityY) > MOVEMENT_RUN_SPEED) {
                phys.movementState = "running";
            } else {
                phys.movementState = "idle";
            }
            phys.isGrounded = true;
            phys._coyoteTimer = 0;
        } else {
            const coyoteDuration = (typeof phys.coyoteTime === 'number' && phys.coyoteTime >= 0)
                ? phys.coyoteTime
                : DEFAULT_COYOTE_TIME;
            if (phys.isGrounded) {
                phys._coyoteTimer = coyoteDuration;
                phys._groundedGraceTimer = GROUNDED_GRACE_DURATION;
                if (phys._isIntentionalMove || Math.abs(phys.velocityX) > MOVEMENT_RUN_SPEED) {
                    phys.movementState = "running";
                } else {
                    phys.movementState = "idle";
                }
            } else {
                if (phys._coyoteTimer > 0) {
                    phys._coyoteTimer = Math.max(0, phys._coyoteTimer - dt);
                }
                if (phys._groundedGraceTimer > 0 && phys.velocityY >= 0) {
                    phys._groundedGraceTimer -= dt;
                    if (phys._isIntentionalMove || Math.abs(phys.velocityX) > MOVEMENT_RUN_SPEED) {
                        phys.movementState = "running";
                    } else {
                        phys.movementState = "idle";
                    }
                } else {
                    if (phys.velocityY < 0) {
                        phys.movementState = "jumping";
                    } else {
                        phys.movementState = "falling";
                    }
                }
            }
        }
    }

    _checkGrounded(entity, physComponent, inactiveLayers) {
        const colliderSys = this.game.colliderSystem;
        const boundsList = colliderSys.getBounds(entity).filter(b => b.type === 'solid');

        if (boundsList.length === 0) {
            physComponent.isGrounded = false;
            physComponent.groundAngle = 0;
            physComponent.groundNormal = { x: 0, y: -1 };
            physComponent.isGroundedOnOneWay = false;
            physComponent.groundEntity = null;
            physComponent.groundType = null;
            return;
        }

        let isGrounded = false;
        let groundAngle = 0;
        let groundNormal = { x: 0, y: -1 };
        let dominant = null;
        const entities = this.game.world.entities;

        if (!inactiveLayers) {
            inactiveLayers = colliderSys._getInactiveLayers();
        }

        const oneWayTag = physComponent._oneWayTag || entity._oneWayTag;
        const isDropping = Boolean((entity._dropThroughTimer > 0) || (physComponent._dropThroughTimer > 0));
        const isMovingUp = physComponent.velocityY < IS_MOVING_UP_VELOCITY;
        const minFloorNormalY = getMinFloorNormalY(physComponent);

        for (let bA of boundsList) {
            const corners = colliderSys._getObbCorners(bA);
            const bottomY = Math.max(...corners.map(c => c.y));
            const minX = Math.min(...corners.map(c => c.x));
            const maxX = Math.max(...corners.map(c => c.x));
            const w = maxX - minX;

            const reach = (typeof physComponent.floorSnapLength === 'number' && physComponent.floorSnapLength >= 0)
                ? physComponent.floorSnapLength
                : DEFAULT_FLOOR_SNAP_LENGTH;
            let inset = GROUND_SENSOR_INSET_DEFAULT;
            if (bA.cornerRadius > 0) {
                const d = Math.min(bA.cornerRadius, Math.max(0, reach));
                const chordHalfWidth = Math.sqrt(d * (2 * bA.cornerRadius - d));
                inset = Math.max(
                    GROUND_SENSOR_INSET_DEFAULT,
                    Math.min(bA.cornerRadius - chordHalfWidth, w * GROUND_SENSOR_MAX_INSET_RATIO)
                );
            }
            const sensor = {
                x: minX + inset,
                y: bottomY,
                w: Math.max(1, w - (inset * 2)),
                h: reach,
                rotation: 0,
                pivotX: 0,
                pivotY: 0
            };

            const footCenterX = (minX + maxX) / 2;
            const sensorLeft = minX + inset;
            const sensorRight = maxX - inset;
            const candidates = [];
            const nearbyEntities = colliderSys._spatialGridValid
                ? colliderSys.querySpatialGrid(sensor.x, sensor.y, sensor.x + sensor.w, sensor.y + sensor.h)
                : entities;

            for (let i = 0; i < nearbyEntities.length; i++) {
                const other = nearbyEntities[i];
                if (other === entity || other.active === false) continue;
                if (other.layerId && inactiveLayers.has(other.layerId)) continue;

                const isOneWay = Boolean(oneWayTag && colliderSys.isOneWayPlatform(other, oneWayTag));
                if (isOneWay && (isDropping || isMovingUp)) continue;

                const col = other.components.Collider;
                const shape = other.components.ShapeRenderer;
                const hasCollider = col && col.data && col.data.some(c => c.enabled);
                const hasShape = shape && (shape.enablePolygonCollision || (!shape.lockToTransform && (shape.enableSegmentCollision || shape.enableCircleCollision)));

                if (other.components.Tilemap && other.components.Tilemap.isSolid) {
                    const hitBounds = colliderSys._getTilemapHitBounds(sensor, other);
                    if (hitBounds) {
                        const tbCorners = colliderSys._getObbCorners(hitBounds);
                        const platformTopY = Math.min(...tbCorners.map(c => c.y));
                        if (isOneWay && bottomY > platformTopY + ONE_WAY_GROUNDED_TOLERANCE) {
                            continue;
                        }
                        const rotRad = hitBounds.rotation || 0;
                        const candAngle = rotRad * (180 / Math.PI);
                        const candNormal = { x: Math.sin(rotRad), y: -Math.cos(rotRad) };

                        const tmLeft = Math.min(...tbCorners.map(c => c.x));
                        const tmRight = Math.max(...tbCorners.map(c => c.x));

                        const distToCenter = (footCenterX >= tmLeft && footCenterX <= tmRight)
                            ? 0
                            : Math.min(Math.abs(footCenterX - tmLeft), Math.abs(footCenterX - tmRight));
                        const overlapWidth = Math.max(0, Math.min(sensorRight, tmRight) - Math.max(sensorLeft, tmLeft));

                        candidates.push({
                            angle: candAngle,
                            normal: candNormal,
                            distToCenter,
                            overlapWidth,
                            surfaceGap: Math.max(0, platformTopY - bottomY),
                            isOneWay,
                            entity: other,
                            groundType: 'tilemap'
                        });
                    }
                } else if (hasCollider || hasShape) {
                    const otherBounds = colliderSys.getBounds(other).filter(b => b.type === 'solid');
                    for (let bB of otherBounds) {
                        const bBCorners = colliderSys._getObbCorners(bB);
                        const bTopY = Math.min(...bBCorners.map(c => c.y));
                        if (isOneWay && bottomY > bTopY + ONE_WAY_GROUNDED_TOLERANCE) {
                            continue;
                        }
                        const intersectRes = colliderSys._obbIntersect(sensor, bB, minFloorNormalY);
                        if (intersectRes) {
                            let candAngle = 0;
                            let candNormal = { x: 0, y: -1 };
                            let bMinX = -Infinity;
                            let bMaxX = Infinity;

                            if (bB.vertices && bB.vertices.length === 2) {
                                let p1 = bB.vertices[0];
                                let p2 = bB.vertices[1];
                                if (p1.x > p2.x) {
                                    const tmp = p1; p1 = p2; p2 = tmp;
                                }
                                const dx = p2.x - p1.x;
                                const dy = p2.y - p1.y;
                                candAngle = Math.atan2(dy, dx) * (180 / Math.PI);
                                const len = Math.hypot(dx, dy) || 1;
                                let nx = -dy / len;
                                let ny = dx / len;
                                if (ny > 0) { nx = -nx; ny = -ny; }
                                candNormal = { x: nx, y: ny };
                                bMinX = p1.x;
                                bMaxX = p2.x;
                            } else if (typeof bB.rotation === 'number' && Math.abs(bB.rotation) > MIN_ROTATION_EPSILON_RAD) {
                                candAngle = bB.rotation * (180 / Math.PI);
                                candNormal = { x: Math.sin(bB.rotation), y: -Math.cos(bB.rotation) };
                                const bCorners = colliderSys._getObbCorners(bB);
                                bMinX = Math.min(...bCorners.map(c => c.x));
                                bMaxX = Math.max(...bCorners.map(c => c.x));
                            } else if (intersectRes.axis) {
                                let ax = intersectRes.axis.x;
                                let ay = intersectRes.axis.y;
                                if (ay > 0) { ax = -ax; ay = -ay; }
                                candNormal = { x: ax, y: ay };
                                candAngle = Math.atan2(ax, -ay) * (180 / Math.PI);
                                const bCorners = colliderSys._getObbCorners(bB);
                                bMinX = Math.min(...bCorners.map(c => c.x));
                                bMaxX = Math.max(...bCorners.map(c => c.x));
                            }

                            if (candNormal.y < minFloorNormalY) {
                                const distToCenter = (footCenterX >= bMinX && footCenterX <= bMaxX)
                                    ? 0
                                    : Math.min(Math.abs(footCenterX - bMinX), Math.abs(footCenterX - bMaxX));
                                const overlapWidth = Math.max(0, Math.min(sensorRight, bMaxX) - Math.max(sensorLeft, bMinX));

                                candidates.push({
                                    angle: candAngle,
                                    normal: candNormal,
                                    distToCenter,
                                    overlapWidth,
                                    surfaceGap: Math.max(0, bTopY - bottomY),
                                    isOneWay,
                                    entity: other,
                                    groundType: 'entity'
                                });
                            }
                        }
                    }
                }
            }

            if (candidates.length > 0) {
                isGrounded = true;

                // Sort candidates to find dominant ground support:
                // 1. Spanning foot center (distToCenter === 0)
                // 2. Closest distance to foot center
                // 3. Largest overlap width
                // 4. Hysteresis: tie-breaker prefers current ground angle to avoid rapid alternating
                candidates.sort((a, b) => {
                    const spanA = a.distToCenter === 0 ? 1 : 0;
                    const spanB = b.distToCenter === 0 ? 1 : 0;
                    if (spanA !== spanB) return spanB - spanA;

                    if (Math.abs(a.distToCenter - b.distToCenter) > GROUND_CANDIDATE_DIST_EPSILON) {
                        return a.distToCenter - b.distToCenter;
                    }

                    if (Math.abs(a.overlapWidth - b.overlapWidth) > GROUND_CANDIDATE_OVERLAP_EPSILON) {
                        return b.overlapWidth - a.overlapWidth;
                    }

                    const prevAngle = physComponent.groundAngle || 0;
                    const diffA = Math.abs(a.angle - prevAngle);
                    const diffB = Math.abs(b.angle - prevAngle);
                    return diffA - diffB;
                });

                dominant = candidates[0];
                groundAngle = dominant.angle;
                groundNormal = dominant.normal;

                const isMovingDownhill = (groundAngle * physComponent.velocityX) > 0;
                const snapGap = dominant.surfaceGap || 0;
                if (reach > 0 && physComponent.velocityY >= 0 && !colliderSys.checkSolid(entity)) {
                    if (physComponent._wasGrounded && isMovingDownhill && Math.abs(physComponent.velocityX) > DOWNHILL_SNAP_SPEED) {
                        colliderSys.moveAndSlide(entity, 0, reach);
                    } else if (Math.abs(groundAngle) < SLOPE_TARGET_DEADZONE_DEG && snapGap > 0.01) {
                        colliderSys.moveAndSlide(entity, 0, Math.min(reach, snapGap));
                    }
                }
                break;
            }
        }

        if (!isGrounded) {
            physComponent._lastSlideNormal = null;
            physComponent.groundAngle = 0;
            physComponent.groundNormal = { x: 0, y: -1 };
            physComponent.isGroundedOnOneWay = false;
            physComponent.groundEntity = null;
            physComponent.groundType = null;
        } else {
            physComponent.groundAngle = groundAngle;
            physComponent.groundNormal = groundNormal;
            physComponent.isGroundedOnOneWay = Boolean(dominant && dominant.isOneWay);
            physComponent.groundEntity = dominant ? dominant.entity : null;
            physComponent.groundType = dominant ? dominant.groundType : null;
        }

        physComponent.isGrounded = isGrounded;
    }

    _updateSlopeAlignment(entity, phys, dt) {
        const transform = entity.components.Transform;
        if (!transform) return;

        let targetAngle = 0;
        const maxAngle = typeof phys.maxSlopeAngle === 'number' && phys.maxSlopeAngle > 0 ? phys.maxSlopeAngle : DEFAULT_MAX_SLOPE_ANGLE;

        if (phys.isGrounded) {
            const angle = Number(phys.groundAngle) || 0;
            if (Math.abs(angle) <= maxAngle) {
                targetAngle = angle;
            }
        }

        if (Math.abs(targetAngle) < SLOPE_TARGET_DEADZONE_DEG) {
            targetAngle = 0;
        }

        const speed = typeof phys.slopeAdaptSpeed === 'number' && phys.slopeAdaptSpeed > 0 
            ? phys.slopeAdaptSpeed 
            : DEFAULT_SLOPE_ADAPT_SPEED;

        const currentRot = transform.rotation || 0;
        
        let diff = (targetAngle - currentRot) % 360;
        if (diff < -180) diff += 360;
        if (diff > 180) diff -= 360;

        if (Math.abs(diff) < SLOPE_DIFF_DEADZONE_DEG) {
            transform.rotation = targetAngle;
        } else {
            const factor = 1 - Math.exp(-speed * dt);
            transform.rotation = this._lerpAngle(currentRot, targetAngle, factor);
        }

        if (phys.keepColliderUpright && entity.components.Collider?.data) {
            for (let i = 0; i < entity.components.Collider.data.length; i++) {
                const col = entity.components.Collider.data[i];
                col.lockWorldRotation = true;
            }
        }
    }

    _lerpAngle(current, target, factor) {
        factor = Math.max(0, Math.min(1, factor));
        let diff = (target - current) % 360;
        if (diff < -180) diff += 360;
        if (diff > 180) diff -= 360;
        return current + diff * factor;
    }

    _checkTriggers(entity, physComponent) {
        const overlaps = this.game.colliderSystem._findAllCollisions(entity);
        if (overlaps && overlaps.length > 0) {
            const triggerHit = overlaps.find(e => {
                const c = e.components.Collider;
                return c && c.data && c.data.some(col => col.enabled && col.type === 'trigger');
            });
            if (triggerHit) physComponent.collisionInfo.hitTrigger = triggerHit;
        }
    }
}