import { GenerateUUID } from '../Util/GenerateUUID.js';
import { ShapeMath } from './Shape/ShapeMath.js';
import { ShapeOperations } from './Shape/ShapeOperations.js';
import { ShapeDraft } from './Shape/ShapeDraft.js';

export default class ShapeTool {
    constructor(game) {
        this.game = game;
        this.world = game.world;
        this.input = game.input;
        this.camera = game.camera;

        this.draft = new ShapeDraft();

        this._isPanning = false;
        this._lastPanPos = { x: 0, y: 0 };
        
        this._prevMouseDown = false;
        this._prevEnterDown = false;
        this._prevEscDown = false;
        
        this._isDragging = false;
        this._dragStartLocal = { x: 0, y: 0 };
        this._dragStartPoints = [];
        this._activeEntity = null;
        this._activeShapeComp = null;
        this._activeTool = 'select';
        
        this._isMarquee = false;
        this._marqueeStart = { x: 0, y: 0 };
        this._marqueeEnd = { x: 0, y: 0 };
    }

    _getPointer() {
        if (typeof this.input?.getPointer === 'function') {
            return this.input.getPointer();
        }
        const m = this.input?.mouse;
        return {
            x: m?.x || 0,
            y: m?.y || 0,
            down: Boolean(m?.isDown?.(0)),
            rightDown: Boolean(m?.isDown?.(2)),
            isTouch: false
        };
    }

    commitDraft() {
        const editors = this.world?._editors;
        if (!editors || !this._activeEntity || !this._activeShapeComp) return;
        this.draft.commitDraftChain(this._activeEntity, this._activeShapeComp, this._activeTool);
        this.draft.reset(editors, null, null);
        this.game?.markEditorDirty?.();
    }

    cancelDraft() {
        const editors = this.world?._editors;
        if (!editors) return;
        this.draft.reset(editors, this._activeShapeComp, this._activeEntity);
        this.game?.markEditorDirty?.();
    }

    _cancelActiveInteraction(editors) {
        if (this._isDragging) {
            for (let i = 0; i < this._dragStartPoints.length; i++) {
                const ogPt = this._dragStartPoints[i];
                if (ogPt.ref) {
                    ogPt.ref.x = ogPt.x;
                    ogPt.ref.y = ogPt.y;
                }
            }
            this._isDragging = false;
            this._dragStartPoints.length = 0;
        }
        if (this._isMarquee) {
            this._isMarquee = false;
            editors.shapeMarquee = null;
        }
    }

    update() {
        const editors = this.world._editors;
        if (!editors) return;

        const activeTool = editors.activeTool || 'select';
        const activeId = editors.activeTabId;
        const activeTab = editors.tabs?.find(t => t.id === activeId);

        const entity = this._findEntity(activeId);
        const shapeComp = entity?.components?.ShapeRenderer;
        this._activeEntity = entity;
        this._activeShapeComp = shapeComp || null;
        this._activeTool = activeTool;

        if (activeTab?.type !== 'shape_editor' || !shapeComp) {
            this.draft.reset(editors, shapeComp, entity);
            this._updateInputStates();
            return;
        }

        const ptr = this._getPointer();

        if (this.input?.isPinching?.()) {
            this._cancelActiveInteraction(editors);
            if (this.draft.isDrafting()) {
                this.draft.reset(editors, shapeComp, entity);
            }
            this._prevMouseDown = false;
            return;
        }

        if (ptr.rightDown || this.input.mouse?.isDown?.(2)) {
            this.draft.reset(editors, shapeComp, entity);
            this._updateInputStates(ptr);
            return;
        }

        if (activeTool === 'hand' || this.input.keyboard?.isDown?.('Space') || this.game?.cameraController?.panToolActive) {
            if (this.draft.isDrafting()) {
                this.draft.reset(editors, shapeComp, entity);
            }
            this._handlePan(ptr);
            this._updateInputStates(ptr);
            return;
        }

        shapeComp.type = 'custom';
        shapeComp.elements = shapeComp.elements || [];

        const localPos = ShapeMath.getMouseLocalPosition(this.game, entity);
        const hoveredPtId = ShapeMath.getHoveredPointId(this.game, localPos, shapeComp.elements, entity);

        editors.shapeHoveredPoint = hoveredPtId;
        editors.shapeSelectedPoints = editors.shapeSelectedPoints || [];

        const isEnterPressed = this.input.keyboard?.isDown?.('Enter') && !this._prevEnterDown;
        const isEscPressed = this.input.keyboard?.isDown?.('Escape') && !this._prevEscDown;
        const isMouseDown = Boolean(ptr.down);
        const isMousePressed = isMouseDown && !this._prevMouseDown;
        const isMouseReleased = !isMouseDown && this._prevMouseDown;

        if (isEscPressed) {
            this.draft.reset(editors, shapeComp, entity);
            this._updateInputStates(ptr);
            return;
        }

        if (isEnterPressed) {
            this.draft.commitDraftChain(entity, shapeComp, activeTool);
            this.draft.reset(editors, null, null);
            this._updateInputStates(ptr);
            return;
        }

        if (this._isDragging && isMouseDown) {
            const dx = localPos.x - this._dragStartLocal.x;
            const dy = localPos.y - this._dragStartLocal.y;
            for (let i = 0; i < this._dragStartPoints.length; i++) {
                const ogPt = this._dragStartPoints[i];
                if (ogPt.ref) {
                    ogPt.ref.x = ogPt.x + dx;
                    ogPt.ref.y = ogPt.y + dy;
                }
            }
            entity.isDirty = true;
            this.game?.markEditorDirty?.();
            this._updateInputStates(ptr);
            return;
        }

        if (this._isMarquee && isMouseDown) {
            this._marqueeEnd = { x: localPos.x, y: localPos.y };
            editors.shapeMarquee = { start: this._marqueeStart, end: this._marqueeEnd };
            this._updateInputStates(ptr);
            return;
        }

        if (isMouseReleased) {
            if (this._isDragging) {
                ShapeMath.recalculateEntityBounds(entity, shapeComp, this.draft.isDrafting());
                ShapeOperations.notifyUpdate(entity);
                this._dragStartPoints.length = 0;
            }
            this._isDragging = false;
            
            if (this._isMarquee) {
                const ptsInside = ShapeMath.getPointsInMarquee(shapeComp.elements, this._marqueeStart, this._marqueeEnd);
                if (activeTool === 'select' || activeTool === 'move') {
                    editors.shapeSelectedPoints = ptsInside;
                } else if (activeTool === 'delete' || activeTool === 'eraser') {
                    ShapeOperations.deletePointsAndCascade(shapeComp, ptsInside);
                    ShapeMath.recalculateEntityBounds(entity, shapeComp, this.draft.isDrafting());
                    ShapeOperations.notifyUpdate(entity);
                }
                this._isMarquee = false;
                editors.shapeMarquee = null;
            }
        }

        if (isMousePressed && localPos) {
            this._handleToolClick(entity, shapeComp, activeTool, localPos, hoveredPtId, editors);
        }

        this.draft.updateGhostPreview(activeTool, localPos, editors);
        this._updateInputStates(ptr);
    }

    _handleToolClick(entity, shapeComp, activeTool, localPos, hitId, editors) {
        if (['select', 'move', 'delete', 'eraser'].includes(activeTool)) {
            if (hitId) {
                if (activeTool === 'delete' || activeTool === 'eraser') {
                    ShapeOperations.deletePointsAndCascade(shapeComp, [hitId]);
                    ShapeMath.recalculateEntityBounds(entity, shapeComp, this.draft.isDrafting());
                    ShapeOperations.notifyUpdate(entity);
                } else {
                    if (!editors.shapeSelectedPoints.includes(hitId)) {
                        editors.shapeSelectedPoints = [hitId];
                    }
                    this._isDragging = true;
                    this._dragStartLocal = { ...localPos };
                    
                    this._dragStartPoints = [];
                    const selectedSet = new Set(editors.shapeSelectedPoints);
                    for (let i = 0; i < shapeComp.elements.length; i++) {
                        const el = shapeComp.elements[i];
                        if (selectedSet.has(el.id)) {
                            this._dragStartPoints.push({ ref: el, id: el.id, x: Number(el.x), y: Number(el.y) });
                        }
                    }
                }
            } else {
                this._isMarquee = true;
                this._marqueeStart = { ...localPos };
                this._marqueeEnd = { ...localPos };
                if (!['delete', 'eraser'].includes(activeTool)) editors.shapeSelectedPoints = [];
            }
            return;
        }

        if (activeTool === 'point') {
            ShapeOperations.findOrCreatePoint(shapeComp, localPos, hitId);
            ShapeMath.recalculateEntityBounds(entity, shapeComp, this.draft.isDrafting());
            ShapeOperations.notifyUpdate(entity);
            return;
        }

        if (activeTool === 'line' || activeTool === 'circle') {
            const ptId = ShapeOperations.findOrCreatePoint(shapeComp, localPos, hitId);
            if (!this.draft.startPointId) {
                this.draft.startPointId = ptId;
            } else if (this.draft.startPointId !== ptId) {
                if (activeTool === 'line') {
                    shapeComp.elements.push({
                        id: 'line_' + GenerateUUID(),
                        type: 'line',
                        p1: this.draft.startPointId,
                        p2: ptId
                    });
                } else {
                    shapeComp.elements.push({
                        id: 'circ_' + GenerateUUID(),
                        type: 'circle',
                        pCenter: this.draft.startPointId,
                        pEdge: ptId
                    });
                }
                this.draft.startPointId = null;
                ShapeMath.recalculateEntityBounds(entity, shapeComp, this.draft.isDrafting());
                ShapeOperations.notifyUpdate(entity);
            }
            return;
        }

        if (activeTool === 'segment' || activeTool === 'polygon') {
            if (activeTool === 'polygon' && this.draft.draftPointIds.length >= 3 && hitId && hitId === this.draft.draftPointIds[0]) {
                this.draft.commitDraftChain(entity, shapeComp, activeTool);
                this.draft.reset(editors, null, null);
                return;
            }

            if (activeTool === 'segment' && this.draft.draftPointIds.length > 0 && hitId === this.draft.draftPointIds[this.draft.draftPointIds.length - 1]) {
                this.draft.commitDraftChain(entity, shapeComp, activeTool);
                this.draft.reset(editors, null, null);
                return;
            }

            const ptId = ShapeOperations.findOrCreatePoint(shapeComp, localPos, hitId);
            this.draft.draftPointIds.push(ptId);

            ShapeOperations.notifyUpdate(entity);
            return;
        }
    }

    _handlePan(ptr = null) {
        const p = ptr || this._getPointer();
        if (p.down) {
            if (!this._isPanning) {
                this._isPanning = true;
                this._lastPanPos = { x: p.x, y: p.y };
            } else {
                const dx = p.x - this._lastPanPos.x;
                const dy = p.y - this._lastPanPos.y;
                this.camera.x -= dx / this.camera.scale;
                this.camera.y -= dy / this.camera.scale;
                this._lastPanPos = { x: p.x, y: p.y };
            }
        } else {
            this._isPanning = false;
        }
    }

    _updateInputStates(ptr = null) {
        const p = ptr || this._getPointer();
        this._prevMouseDown = Boolean(p.down);
        this._prevEnterDown = Boolean(this.input.keyboard?.isDown?.('Enter'));
        this._prevEscDown = Boolean(this.input.keyboard?.isDown?.('Escape'));
    }

    _findEntity(activeId) {
        if (!activeId) return null;
        if (typeof this.world?.getEntityById === 'function') {
            const indexed = this.world.getEntityById(activeId);
            if (indexed) return indexed;
        }
        const allLayers = [...(this.world.layersWorld || []), ...(this.world.layersUI || [])];
        for (const layer of allLayers) {
            if (!layer.entities) continue;
            for (const e of layer.entities) {
                if (e.id === activeId) return e;
            }
        }
        return null;
    }
}