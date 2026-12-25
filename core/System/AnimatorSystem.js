import Config from "../Core/Config.js";
import RenderUtils from "../Renderer/Scene/RenderUtils.js";

export default class AnimatorSystem {
    constructor(game) {
        this.game = game;
        this._processedEntities = new Set();
    }

    update(dt) {
        if (Config.ENGINE_MODE !== "runtime") return;

        const world = this.game.world;
        const isPaused = this.game.isPaused;
        const processed = this._processedEntities;
        processed.clear();

        if (!isPaused) {
            const worldLayers = world.layersWorld || [];
            for (let li = 0; li < worldLayers.length; li++) {
                const layer = worldLayers[li];
                if (!layer || layer.active === false || layer.visible === false || !layer.entities) continue;
                const ents = layer.entities;
                for (let ei = 0; ei < ents.length; ei++) {
                    const entity = ents[ei];
                    if (!entity || processed.has(entity)) continue;
                    processed.add(entity);
                    this._processAnimator(entity, dt, world);
                }
            }
        }

        const uiLayers = world.layersUI || [];
        for (let li = 0; li < uiLayers.length; li++) {
            const layer = uiLayers[li];
            if (!layer || layer.active === false || layer.visible === false || !layer.entities) continue;
            const ents = layer.entities;
            for (let ei = 0; ei < ents.length; ei++) {
                const entity = ents[ei];
                if (!entity || processed.has(entity)) continue;
                processed.add(entity);
                this._processAnimator(entity, dt, world);
            }
        }
    }

    _processAnimator(entity, dt, world = this.game?.world) {
        if (entity.active === false || entity.visible === false) return;
        const animator = entity.components?.SpriteAnimator;
        if (!animator || !animator.active || !animator.isPlaying || !animator.currentClip || !Array.isArray(animator.clips)) {
            if (animator) animator._runtimeData = null; 
            return;
        }
        if (world && !RenderUtils.isEntityEffectivelyActive(entity, world)) return;

        let clip = animator._cachedClip;
        if (!clip || clip.id !== animator.currentClip || animator._cachedClipsLen !== animator.clips.length) {
            clip = animator.clips.find(c => c.id === animator.currentClip && c.type === 'clip') || null;
            animator._cachedClip = clip;
            animator._cachedClipsLen = animator.clips.length;
        }
        
        if (!clip || !clip.frames || clip.frames.length === 0 || !clip.assetId) {
            animator._runtimeData = null; 
            return;
        }

        if (animator._activeClipId !== clip.id) {
            animator._activeClipId = clip.id;
            animator._elapsedTime = 0;
        }

        const fps = clip.fps || 12;
        const frameDuration = 1 / fps;
        
        animator._elapsedTime += dt;

        if (typeof clip.frameIndex !== 'number' || isNaN(clip.frameIndex)) {
            clip.frameIndex = 0;
        }

        while (animator._elapsedTime >= frameDuration) {
            animator._elapsedTime -= frameDuration;
            clip.frameIndex++; 

            if (clip.frameIndex >= clip.frames.length) {
                if (clip.isLooping) {
                    clip.frameIndex = 0;
                } else {
                    clip.frameIndex = clip.frames.length - 1; 
                    animator.isPlaying = false; 
                    
                    if (animator._onCompleteCallback) animator._onCompleteCallback();
                    animator._onCompleteCallback = null;

                    break; 
                }
            }
        }

        if (animator.isPlaying) {
            const safeIndex = Math.max(0, Math.min(clip.frameIndex, clip.frames.length - 1));
            const sourceId = clip.frames[safeIndex];
            const sourceRect = clip.sources?.[sourceId];

            if (sourceRect) {
                animator._runtimeData = {
                    assetId: clip.assetId,
                    x: sourceRect.x,
                    y: sourceRect.y,
                    w: sourceRect.w,
                    h: sourceRect.h,
                    flipX: !!clip.flipX 
                };
            } else {
                animator._runtimeData = null;
            }
        } else {
            animator._runtimeData = null;
        }
    }
}