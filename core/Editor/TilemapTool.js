import { TilemapMath } from '../System/TilemapSystem/TilemapMath.js';
import { TilemapOperations } from './Tilemap/TilemapOperations.js';
import { TilemapSelection } from './Tilemap/TilemapSelection.js';

export default class TilemapTool {
    constructor(game) {
        this.game = game;
        this.world = game?.world;
        this.input = game?.input;
        this.camera = game?.camera;

        this.operations = new TilemapOperations();
        this.selection = new TilemapSelection(this.operations);

        this._isPanning = false;
        this._lastPanPos = { x: 0, y: 0 };
        this._waitForPointerRelease = false;
    }

    update() {
        const editors = this.world?._editors;
        if (!editors) return;

        const activeTool = editors.activeTool || 'select';
        const activeId = editors.activeTabId;
        const activeTab = Array.isArray(editors.tabs)
            ? editors.tabs.find(t => String(t.id) === String(activeId))
            : null;
        const entity = TilemapMath.findEntity(this.world, activeId);
        const isTilemapTab = activeTab
            ? activeTab.type === 'tilemap'
            : (Boolean(activeId) && String(activeId) !== 'scene' && Boolean(entity?.components?.Tilemap));

        if (!isTilemapTab || !entity?.components?.Tilemap) {
            this._isPanning = false;
            return;
        }

        const touch = this.input?.touch;

        // Abort active stroke if user switches to 2-finger pinch/pan gesture
        const isMultiTouch = Boolean(touch?.active && touch.touches && touch.touches.length >= 2);
        const isCameraPinching = this.game?.cameraController?.touchMode === 'pinch';
        if (isMultiTouch || isCameraPinching) {
            if (this.operations?.activeStroke && entity?.components?.Tilemap) {
                this.operations.cancelStroke(entity, entity.components.Tilemap);
            }
            return;
        }

        // Right click or Escape to cancel selection / move
        if (this.input?.mouse?.isDown(2) || this.input?.keyboard?.isPressed('Escape')) {
            if (this.operations?.activeStroke && entity?.components?.Tilemap) {
                this.operations.cancelStroke(entity, entity.components.Tilemap);
            }
            this._resetState(editors);
            return;
        }

        const camCtrl = this.game?.cameraController;
        const isCameraControllerPanning = Boolean(
            camCtrl?.panToolActive ||
            camCtrl?.spaceKeyHeld ||
            camCtrl?.isDragging ||
            this.input?.keyboard?.isDown?.('Space')
        );

        if (isCameraControllerPanning) {
            this._isPanning = false;
            if (this.operations?.activeStroke) {
                this.operations.endStroke(entity, entity.components.Tilemap);
            }
            return;
        }

        if (activeTool === 'hand') {
            this._handlePan();
            return;
        }

        const tm = entity.components.Tilemap;
        const gridPos = TilemapMath.getMouseGridPosition(this.game, entity, tm);

        // Delete / Backspace to clear marquee area or dragged tiles
        if (this.input?.keyboard?.isPressed('Delete') || this.input?.keyboard?.isPressed('Backspace')) {
            if (editors.dragState) {
                const ds = editors.dragState;
                this.operations.deleteArea(entity, tm, ds.sourceX, ds.sourceY, ds.w, ds.h);
                this._resetState(editors);
                return;
            }
            if (editors.marqueeSelection) {
                const ms = editors.marqueeSelection;
                this.operations.deleteArea(entity, tm, ms.x, ms.y, ms.w, ms.h);
                editors.marqueeSelection = null;
                return;
            }
        }

        const isCtrlDown = Boolean(
            this.input?.keyboard?.isDown?.('Control') || 
            this.input?.keyboard?.isDown?.('Meta') || 
            this.input?.keyboard?.ctrl
        );
        const isMarqueeToggle = Boolean(editors.tilemapContext?.marqueeMode);
        const isMarqueeMode = isCtrlDown || isMarqueeToggle;

        // --- IF CARRYING DRAG STATE OR SELECT TOOL / MARQUEE MODE ---
        if (editors.dragState || activeTool === 'select' || (isMarqueeMode && activeTool !== 'eraser')) {
            this.selection.handleSelectionAndMove(this.input, entity, tm, gridPos, editors, isCtrlDown, isMarqueeToggle);
            return;
        }

        // --- ERASER TOOL ---
        if (activeTool === 'eraser') {
            this.selection.handleEraser(this.input, entity, tm, gridPos, editors, isMarqueeMode);
            return;
        }

        if (editors.dragState) this._resetState(editors);

        const isPrimaryDown = Boolean(
            this.input?.mouse?.isDown?.(0) ||
            (touch?.isDown && touch.touches?.length === 1)
        );
        const isPrimaryPressed = Boolean(
            this.input?.mouse?.isPressed?.(0) ||
            (touch?.isPressed && touch.touches?.length === 1)
        );

        if (this._waitForPointerRelease) {
            if (!isPrimaryDown) {
                this._waitForPointerRelease = false;
            }
            return;
        }

        // Clear marquee when painting normally without Ctrl / marqueeMode
        if (isPrimaryPressed && !isMarqueeMode) {
            editors.marqueeSelection = null;
        }

        // --- BRUSH / BUCKET / EYEDROPPER ---
        if (isPrimaryDown) {
            if (gridPos) {
                switch (activeTool) {
                    case 'brush':
                        if (editors.tileSelection) {
                            this.operations.startStroke(entity, tm, 'Paint');
                            this.operations.paint(this.world, entity, tm, gridPos.x, gridPos.y, tm.assetId, editors.tileSelection, false);
                        }
                        break;
                    case 'bucket':
                        if (isPrimaryPressed && editors.tileSelection) {
                            this.operations.handleBucket(this.world, entity, tm, gridPos.x, gridPos.y, editors.tileSelection);
                        }
                        break;
                    case 'eyedropper':
                        if (isPrimaryPressed) {
                            this.operations.handleEyedropper(this.world, tm, gridPos.x, gridPos.y);
                            this._waitForPointerRelease = true;
                        }
                        break;
                }
            }
        } else {
            this.operations.endStroke(entity, tm);
        }
    }

    onToolChanged(editors) {
        const entity = TilemapMath.findEntity(this.world, editors?.activeTabId);
        if (this.operations?.activeStroke && entity?.components?.Tilemap) {
            this.operations.endStroke(entity, entity.components.Tilemap);
        }
        this._isPanning = false;
        this._waitForPointerRelease = false;
        if (this.selection) {
            this.selection.mouseDownPos = null;
            this.selection.isSelecting = false;
            this.selection.isDragging = false;
            this.selection.dragHasMoved = false;
            this.selection.isErasingMarquee = false;
        }
        if (editors) {
            editors.dragState = null;
            if (editors.activeTool !== 'select') {
                editors.marqueeSelection = null;
            }
        }
    }

    onTabChanged(editors, prevTabId) {
        if (this.operations?.activeStroke) {
            const prevEntity = TilemapMath.findEntity(this.world, prevTabId);
            if (prevEntity?.components?.Tilemap) {
                this.operations.endStroke(prevEntity, prevEntity.components.Tilemap);
            }
        }
        this._resetState(editors);
    }

    _resetState(editors) {
        this._isPanning = false;
        this._waitForPointerRelease = false;
        if (this.operations) {
            this.operations.activeStroke = null;
        }
        this.selection.reset(editors);
    }

    _handlePan() {
        const touch = this.input?.touch;
        const isPrimaryDown = Boolean(
            this.input?.mouse?.isDown?.(0) ||
            (touch?.isDown && touch.touches?.length === 1)
        );
        const ptr = (typeof this.input?.getPointer === 'function' ? this.input.getPointer() : null) || this.input?.mouse;
        if (isPrimaryDown && ptr) {
            if (!this._isPanning) {
                this._isPanning = true;
                this._lastPanPos = { x: ptr.x, y: ptr.y };
            } else {
                const dx = ptr.x - this._lastPanPos.x;
                const dy = ptr.y - this._lastPanPos.y;
                const camScale = Math.max(0.001, this.camera?.scale || 1);
                this.camera.x -= dx / camScale;
                this.camera.y -= dy / camScale;
                this._lastPanPos = { x: ptr.x, y: ptr.y };
            }
        } else {
            this._isPanning = false;
        }
    }
}