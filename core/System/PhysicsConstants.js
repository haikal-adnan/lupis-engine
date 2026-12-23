// Single source of truth for native physics and collision constants and shared helpers.

export const REFERENCE_TICK_RATE = 60;
export const DEFAULT_DT = 1 / REFERENCE_TICK_RATE;

// World & integration defaults
export const DEFAULT_GRAVITY = 1200;
export const DEFAULT_GLOBAL_DRAG = 5;
export const DEFAULT_MAX_VELOCITY = 2500;
export const DEFAULT_MAX_FALL_SPEED = 1200;
export const DEFAULT_MAX_SLOPE_ANGLE = 60;
export const MAX_SLOPE_ANGLE_CAP = 89;
export const DEFAULT_SLOPE_ADAPT_SPEED = 12;
export const DEFAULT_FLOOR_SNAP_LENGTH = 6;
export const DEFAULT_COYOTE_TIME = 0.1;

// Collision solver & geometry defaults
export const DEFAULT_ENTITY_SIZE = 32;
export const MIN_MOVE_DISTANCE = 0.001;
export const SKIN_EPSILON = 0.005;
export const MAX_SOLVER_ITERS = 4;
export const DEFAULT_MAX_STEP_SIZE = 8;
export const MIN_STEP_SIZE = 2;
export const MAX_STEP_SIZE_CAP = 16;
export const COLLISION_STEP_RATIO = 0.25;
export const DEFAULT_STEP_UP_HEIGHT = 8;
export const MIN_ROTATION_EPSILON_RAD = 0.0001;

// Ground sensor & slope alignment
export const GROUND_SENSOR_INSET_DEFAULT = 2;
export const GROUND_SENSOR_MAX_INSET_RATIO = 0.4;
export const GROUND_CANDIDATE_DIST_EPSILON = 0.5;
export const GROUND_CANDIDATE_OVERLAP_EPSILON = 1;
export const SLOPE_TARGET_DEADZONE_DEG = 0.5;
export const SLOPE_DIFF_DEADZONE_DEG = 0.2;

// One-way platforms & drop-through
export const ONE_WAY_GROUNDED_TOLERANCE = 4;
export const ONE_WAY_COLLISION_BASE_TOLERANCE = 6;
export const ONE_WAY_COLLISION_STEP_MARGIN = 2;
export const DROP_THROUGH_EXIT_MARGIN = 2;
export const DROP_THROUGH_DURATION = 0.25;
export const DEFAULT_DROP_PUSH_VELOCITY = 120;
export const IS_MOVING_UP_VELOCITY = -10;
export const IS_MOVING_UP_EPSILON = -0.01;

// Movement state & combat knockback
export const INTENTIONAL_MOVE_SPEED = 10;
export const FLOOR_REST_SPEED = 5;
export const MOVEMENT_RUN_SPEED = 50;
export const MOVEMENT_WALK_MAX_SPEED = 100;
export const DOWNHILL_SNAP_SPEED = 10;
export const GROUNDED_GRACE_DURATION = 0.12;
export const DEFAULT_KNOCKBACK_DURATION = 0.25;
export const DEFAULT_KNOCKBACK_NUDGE_X = 12;
export const DEFAULT_KNOCKBACK_NUDGE_Y = -6;

export const DEFAULT_MIN_FLOOR_NORMAL_Y = -Math.cos((DEFAULT_MAX_SLOPE_ANGLE * Math.PI) / 180);

export function getMinFloorNormalY(phys) {
    const maxAngle = (phys && typeof phys.maxSlopeAngle === 'number' && phys.maxSlopeAngle > 0)
        ? Math.min(MAX_SLOPE_ANGLE_CAP, phys.maxSlopeAngle)
        : DEFAULT_MAX_SLOPE_ANGLE;
    return -Math.cos((maxAngle * Math.PI) / 180);
}

export function getAdaptiveStepSize(boundsList) {
    let minDim = Infinity;
    for (let i = 0; i < boundsList.length; i++) {
        const b = boundsList[i];
        if (b.shapeType === 'circle' && b.radius > 0) {
            minDim = Math.min(minDim, b.radius * 2);
        } else if (b.w > 0 && b.h > 0) {
            minDim = Math.min(minDim, b.w, b.h);
        }
    }
    if (!Number.isFinite(minDim) || minDim <= 0) return DEFAULT_MAX_STEP_SIZE;
    return Math.max(MIN_STEP_SIZE, Math.min(MAX_STEP_SIZE_CAP, minDim * COLLISION_STEP_RATIO));
}

export function tickKnockback(entity, dt) {
    const kb = entity && entity._knockback;
    if (!kb || !(kb.duration > 0)) return false;
    kb.duration = Math.max(0, kb.duration - dt);
    return true;
}
