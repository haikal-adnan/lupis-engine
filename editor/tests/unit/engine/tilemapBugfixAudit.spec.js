import { describe, it, expect, beforeEach, vi } from 'vitest';
import TilemapRenderer from '@core/Renderer/Scene/TilemapRenderer.js';
import TilemapTool from '@core/Editor/TilemapTool.js';
import { TilemapSelection } from '@core/Editor/Tilemap/TilemapSelection.js';
import { TilemapOperations } from '@core/Editor/Tilemap/TilemapOperations.js';
import { TilemapMath } from '@core/System/TilemapSystem/TilemapMath.js';
import { SettingsSyncHandler } from '@core/Editor/Sync/SettingsSyncHandler.js';
import RendererManager from '@core/Renderer/RendererManager.js';
import EditorLoader from '@core/Loader/EditorLoader.js';
import World from '@core/Core/World.js';
import Entity from '@core/Core/Entity.js';
import { EntitySyncHandler } from '@core/Editor/Sync/EntitySyncHandler.js';
import RenderUtils from '@core/Renderer/Scene/RenderUtils.js';
import WorldRenderer from '@core/Renderer/Scene/WorldRenderer.js';
import { setActivePinia, createPinia } from 'pinia';
import { useWorkspaceStore } from '@workspaces/workspaces.js';

describe('Tilemap Bugfix Audit Verification (Phases 1–3)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('TM-01: _renderMarquee passes colorFill, colorBorder, isFilled=true, and border thickness in correct order', () => {
        const shape = { drawParametricShape: vi.fn(), flush: vi.fn() };
        const image = { drawQuad: vi.fn(), flush: vi.fn() };
        const game = { camera: { scale: 2 } };
        const renderer = new TilemapRenderer(image, shape, game);

        const rData = { tfX: 0, tfY: 0, scaleX: 1, scaleY: 1, rotation: 0, tileW: 16, tileH: 16, isEditing: true };
        const borderCol = [0, 0.55, 1, 1];
        const fillCol = [0, 0.55, 1, 0.2];
        const proj = new Float32Array(16);

        renderer._renderMarquee(rData, { x: 1, y: 2, w: 3, h: 2 }, borderCol, fillCol, proj);

        expect(shape.drawParametricShape).toHaveBeenCalledTimes(1);
        const args = shape.drawParametricShape.mock.calls[0];
        expect(args[0]).toBe('rectangle');
        expect(args[1]).toBe(16);
        expect(args[2]).toBe(32);
        expect(args[3]).toBe(48);
        expect(args[4]).toBe(32);
        expect(args[5]).toEqual(fillCol);
        expect(args[6]).toEqual(borderCol);
        expect(args[7]).toBe(true);
        expect(args[8]).toBe(1.5); // (3 * dpr=1) / camScale=2
    });

    it('renders blue marquee on move (dragState / select) and red marquee on delete (eraser)', () => {
        vi.spyOn(TilemapMath, 'getMouseGridPosition').mockReturnValue({ x: 2, y: 3 });

        const shape = { drawParametricShape: vi.fn(), drawLine: vi.fn(), flush: vi.fn() };
        const image = { drawQuad: vi.fn(), flush: vi.fn() };
        const game = {
            camera: { x: 0, y: 0, scale: 1 },
            renderer: { canvas: { width: 800, height: 600 }, _getEffectiveDPR: () => 2 }
        };
        const renderer = new TilemapRenderer(image, shape, game);
        const entity = {
            id: 'tm_1',
            components: {
                Transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
                Tilemap: { assetId: 'atlas_1', width: 16, height: 16, data: { '2,3': 1 } }
            }
        };
        const proj = new Float32Array(16);

        // Move (dragState) -> blue fill + blue border with DPR-scaled thickness (2.5 * 2 / 1 = 5)
        const worldMove = {
            assets: { textures: {} },
            _editors: {
                activeTabId: 'tm_1',
                activeTool: 'select',
                tabs: [{ id: 'tm_1', type: 'tilemap' }],
                tilemapContext: { showGrid: false },
                dragState: { data: [1], w: 2, h: 1, sourceX: 0, sourceY: 0, offX: 0, offY: 0 },
                marqueeSelection: null
            }
        };
        renderer.renderOnlyGizmos(entity, worldMove, proj);
        const moveCall = shape.drawParametricShape.mock.calls.at(-1);
        expect(moveCall[5]).toEqual(renderer.colors.selectionBlueFill);
        expect(moveCall[6]).toEqual(renderer.colors.selectionBlue);
        expect(moveCall[7]).toBe(true);
        expect(moveCall[8]).toBe(6);

        // Delete (eraser + marqueeSelection) -> red fill + red border on top
        shape.drawParametricShape.mockClear();
        const worldDelete = {
            assets: { textures: {} },
            _editors: {
                activeTabId: 'tm_1',
                activeTool: 'eraser',
                tabs: [{ id: 'tm_1', type: 'tilemap' }],
                tilemapContext: { showGrid: false },
                dragState: null,
                marqueeSelection: { x: 1, y: 1, w: 3, h: 2 }
            }
        };
        renderer.renderOnlyGizmos(entity, worldDelete, proj);
        const deleteCall = shape.drawParametricShape.mock.calls.at(-1);
        expect(deleteCall[5]).toEqual(renderer.colors.invalidGhostFill);
        expect(deleteCall[6]).toEqual(renderer.colors.invalidGhost);
        expect(deleteCall[7]).toBe(true);
        expect(deleteCall[8]).toBe(6);
    });

    it('EditorLoader reads payload.workspaceConfig when initializing world._editors', () => {
        const loader = new EditorLoader();
        const game = { world: {} };
        loader._setupEditorState(game, {
            activeTabId: 'tm_99',
            activeTool: 'eraser',
            tabs: [{ id: 'tm_99', type: 'tilemap' }],
            tileSelection: { x: 1, y: 2, w: 1, h: 1 },
            tilemapContext: { showOthers: false, opacity: 0.2, showGrid: false, marqueeMode: true }
        });

        expect(game.world._editors.activeTabId).toBe('tm_99');
        expect(game.world._editors.activeTool).toBe('eraser');
        expect(game.world._editors.tabs).toEqual([{ id: 'tm_99', type: 'tilemap' }]);
        expect(game.world._editors.tileSelection).toEqual({ x: 1, y: 2, w: 1, h: 1 });
        expect(game.world._editors.tilemapContext.marqueeMode).toBe(true);
    });

    it('Select tool creates marquee when dragging from empty space, while single click keeps null', () => {
        const ops = new TilemapOperations();
        const selection = new TilemapSelection(ops);
        const entity = { id: 'tm_1', components: { Tilemap: { width: 16, height: 16, data: { '3,3': 1 } } } };
        const tm = entity.components.Tilemap;
        const editors = { marqueeSelection: { x: 3, y: 3, w: 1, h: 1 }, dragState: null };
        const input = (down) => ({
            mouse: { isDown: (b) => b === 0 && down },
            keyboard: { isDown: () => false, ctrl: false }
        });

        // Click empty cell (0,0) -> deselects existing marquee
        selection.handleSelectionAndMove(input(true), entity, tm, { x: 0, y: 0 }, editors, false, false);
        expect(editors.marqueeSelection).toBeNull();

        // Drag to (3,3) -> draws blue marquee box
        selection.handleSelectionAndMove(input(true), entity, tm, { x: 3, y: 3 }, editors, false, false);
        expect(editors.marqueeSelection).toEqual({ x: 0, y: 0, w: 4, h: 4 });

        // Release -> keeps marquee because (3,3) has content
        selection.handleSelectionAndMove(input(false), entity, tm, { x: 3, y: 3 }, editors, false, false);
        expect(editors.marqueeSelection).toEqual({ x: 0, y: 0, w: 4, h: 4 });
    });

    it('useWorkspaceStore switches brush to select when toggleMarqueeMode turns ON', () => {
        setActivePinia(createPinia());
        const store = useWorkspaceStore();
        store.setTileSelection({ x: 0, y: 0, w: 1, h: 1 });
        expect(store.activeTool).toBe('brush');

        store.toggleMarqueeMode();
        expect(store.tilemapContext.marqueeMode).toBe(true);
        expect(store.activeTool).toBe('select');
    });

    it('EntitySyncHandler keeps world.entities, entityMap, and WorldRenderer gizmos in sync for newly created Tilemap', () => {
        const world = new World();
        world.layersWorld = [{ id: 'layer_w', scriptId: 'world', visible: true, active: true, locked: false, zIndex: 0, orderIndex: 0, entities: [] }];
        world.layersUI = [];

        const existing = new Entity('ent_existing');
        existing.layerId = 'layer_w';
        world.addEntity(existing);
        expect(world.entities.length).toBe(1);
        expect(world.entityMap.size).toBe(1);

        const syncCtx = {
            world,
            game: { world },
            _findEntityById: (id) => world.getEntityById(id),
            _sortContainer: () => {}
        };
        const entitySync = new EntitySyncHandler(syncCtx);
        entitySync.onCreateEntity({
            id: 'tm_new',
            scriptId: 'tilemap_1',
            type: 'entity',
            layerId: 'layer_w',
            active: true,
            visible: true,
            components: {
                Transform: { x: 0, y: 0, width: 16, height: 16, scaleX: 1, scaleY: 1, rotation: 0 },
                Tilemap: { assetId: 'atlas_1', width: 16, height: 16, data: {} }
            }
        });

        expect(world.entities.length).toBe(2);
        expect(world.entityMap.size).toBe(2);

        // Triggering rebuildEntityMap via miss must NOT drop the newly created tilemap
        expect(world.getEntityById('non_existent_id')).toBeNull();
        expect(world.entities.length).toBe(2);
        expect(world.entityMap.size).toBe(2);

        // Frame cache lookup must resolve tm_new
        RenderUtils.beginFrameCache(world);
        expect(RenderUtils.findEntityById(world, 'tm_new')).toBeTruthy();
        RenderUtils.endFrameCache(world);

        // WorldRenderer must invoke tilemapRenderer.renderOnlyGizmos for tm_new
        world._editors = {
            activeTabId: 'tm_new',
            activeTool: 'select',
            tabs: [{ id: 'tm_new', type: 'tilemap' }],
            tilemapContext: { showOthers: true, opacity: 0.3, showGrid: true }
        };
        const tilemapRenderer = { renderEntity: vi.fn(), renderOnlyGizmos: vi.fn() };
        const shape = { flush: vi.fn() };
        const image = { flush: vi.fn() };
        const text = { flush: vi.fn() };
        const wr = new WorldRenderer(image, text, shape, {}, tilemapRenderer);
        wr.render(world, new Float32Array(16), 1.0, false);

        expect(tilemapRenderer.renderOnlyGizmos).toHaveBeenCalledTimes(1);
        expect(tilemapRenderer.renderOnlyGizmos.mock.calls[0][0].id).toBe('tm_new');
    });

    it('TM-11: dragState dimming only applies to the tilemap currently being edited', () => {
        const image = { drawQuad: vi.fn(), flush: vi.fn() };
        const shape = { drawParametricShape: vi.fn(), drawLine: vi.fn(), flush: vi.fn() };
        const game = {
            camera: { x: 0, y: 0, scale: 1 },
            renderer: { canvas: { width: 800, height: 600 } }
        };
        const renderer = new TilemapRenderer(image, shape, game);

        const world = {
            assets: { textures: { atlas_1: { width: 64, height: 64 } } },
            _editors: {
                activeTabId: 'tm_active',
                tabs: [{ id: 'tm_active', type: 'tilemap' }],
                isIsolationMode: true,
                dragState: { sourceX: 0, sourceY: 0, w: 1, h: 1, data: [1], offX: 0, offY: 0 }
            }
        };

        const activeEntity = {
            id: 'tm_active',
            opacity: 1,
            components: {
                Transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
                Tilemap: { assetId: 'atlas_1', width: 16, height: 16, opacity: 1, data: { '0,0': 1 } }
            }
        };
        const otherEntity = {
            id: 'tm_other',
            opacity: 1,
            components: {
                Transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
                Tilemap: { assetId: 'atlas_1', width: 16, height: 16, opacity: 1, data: { '0,0': 1 } }
            }
        };

        const seenOpacities = [];
        image.drawQuad.mockImplementation((_tex, _src, _verts, opt) => {
            seenOpacities.push(opt.opacity);
        });

        renderer.renderEntity(activeEntity, world, new Float32Array(16), 1.0);
        renderer.renderEntity(otherEntity, world, new Float32Array(16), 1.0);

        expect(seenOpacities).toEqual([0.4, 1.0]);
    });

    it('TM-03: TilemapTool ignores non-tilemap tabs and does not double-pan or paint during CameraController pan', () => {
        const tmEntity = {
            id: 'tm_1',
            components: { Tilemap: { assetId: 'a1', width: 16, height: 16, data: {} } }
        };
        const makeGame = (overrides = {}) => ({
            camera: { x: 0, y: 0, scale: 1 },
            renderer: { canvas: { width: 800, height: 600 } },
            cameraController: { panToolActive: false, spaceKeyHeld: false, isDragging: false },
            input: {
                mouse: { x: 100, y: 100, isDown: () => true, isPressed: () => true },
                keyboard: { isDown: () => false, isPressed: () => false, ctrl: false },
                touch: { active: false, touches: [] },
                getPointer: () => ({ x: 100, y: 100 })
            },
            world: {
                layersWorld: [{ entities: [tmEntity] }],
                layersUI: [],
                _editors: {
                    activeTabId: 'scene',
                    activeTool: 'hand',
                    tabs: [{ id: 'scene', type: 'scene' }, { id: 'tm_1', type: 'tilemap' }],
                    tileSelection: { x: 0, y: 0, w: 1, h: 1 }
                }
            },
            ...overrides
        });

        // Case 1: Scene tab with hand tool -> must NOT pan
        const gameScene = makeGame();
        const toolScene = new TilemapTool(gameScene);
        toolScene.update();
        gameScene.input.getPointer = () => ({ x: 150, y: 150 });
        toolScene.update();
        expect(gameScene.camera.x).toBe(0);
        expect(gameScene.camera.y).toBe(0);

        // Case 2: Tilemap tab with CameraController mobile panToolActive -> must NOT pan or paint
        const gamePan = makeGame();
        gamePan.world._editors.activeTabId = 'tm_1';
        gamePan.world._editors.activeTool = 'brush';
        gamePan.cameraController.panToolActive = true;
        const toolPan = new TilemapTool(gamePan);
        const paintSpy = vi.spyOn(toolPan.operations, 'paint');
        toolPan.update();
        expect(paintSpy).not.toHaveBeenCalled();

        // Case 3: Tilemap tab with spaceKeyHeld -> must NOT double-pan in TilemapTool
        const gameSpace = makeGame();
        gameSpace.world._editors.activeTabId = 'tm_1';
        gameSpace.world._editors.activeTool = 'hand';
        gameSpace.cameraController.spaceKeyHeld = true;
        const toolSpace = new TilemapTool(gameSpace);
        toolSpace.update();
        gameSpace.input.getPointer = () => ({ x: 200, y: 200 });
        toolSpace.update();
        expect(gameSpace.camera.x).toBe(0);
        expect(gameSpace.camera.y).toBe(0);
    });

    it('TM-04: bucket and eyedropper only trigger on isPrimaryPressed, and eyedropper waits for pointer release', () => {
        vi.spyOn(TilemapMath, 'getMouseGridPosition').mockReturnValue({ x: 2, y: 2 });

        const tmEntity = {
            id: 'tm_1',
            components: { Tilemap: { assetId: 'a1', width: 16, height: 16, data: { '2,2': 1 } } }
        };
        let isDown = true;
        let isPressed = false;
        const game = {
            camera: { x: 0, y: 0, scale: 1 },
            cameraController: { panToolActive: false, spaceKeyHeld: false, isDragging: false },
            input: {
                mouse: { isDown: (b) => b === 0 && isDown, isPressed: (b) => b === 0 && isPressed },
                keyboard: { isDown: () => false, isPressed: () => false, ctrl: false },
                touch: { active: false, touches: [] }
            },
            world: {
                layersWorld: [{ entities: [tmEntity] }],
                layersUI: [],
                _editors: {
                    activeTabId: 'tm_1',
                    activeTool: 'bucket',
                    tabs: [{ id: 'tm_1', type: 'tilemap' }],
                    tileSelection: { x: 0, y: 0, w: 1, h: 1 }
                }
            }
        };

        const tool = new TilemapTool(game);
        const bucketSpy = vi.spyOn(tool.operations, 'handleBucket').mockImplementation(() => {});
        const paintSpy = vi.spyOn(tool.operations, 'paint').mockImplementation(() => {});
        const eyedropperSpy = vi.spyOn(tool.operations, 'handleEyedropper').mockImplementation(() => {
            game.world._editors.activeTool = 'brush';
        });

        // Bucket held without press -> ignored
        tool.update();
        expect(bucketSpy).not.toHaveBeenCalled();

        // Bucket initial press -> triggers once
        isPressed = true;
        tool.update();
        expect(bucketSpy).toHaveBeenCalledTimes(1);

        // Eyedropper press switches tool to brush -> next held frame must NOT paint
        game.world._editors.activeTool = 'eyedropper';
        isDown = true;
        isPressed = true;
        tool.update();
        expect(eyedropperSpy).toHaveBeenCalledTimes(1);
        expect(game.world._editors.activeTool).toBe('brush');

        isPressed = false;
        tool.update();
        expect(paintSpy).not.toHaveBeenCalled();

        // Releasing pointer clears wait guard; subsequent press paints
        isDown = false;
        tool.update();
        isDown = true;
        isPressed = true;
        tool.update();
        expect(paintSpy).toHaveBeenCalledTimes(1);
    });

    it('TM-06: handleEraser ignores stale Select marquee and closes activeStroke when entering Ctrl marquee', () => {
        const ops = new TilemapOperations();
        const selection = new TilemapSelection(ops);
        const deleteSpy = vi.spyOn(ops, 'deleteArea').mockImplementation(() => {});
        const paintSpy = vi.spyOn(ops, 'paint').mockImplementation(() => {});
        const endStrokeSpy = vi.spyOn(ops, 'endStroke').mockImplementation(() => {});

        const entity = { id: 'tm_1', world: {}, components: { Tilemap: { assetId: 'a1', data: { '1,1': 2 } } } };
        const tm = entity.components.Tilemap;
        const editors = { marqueeSelection: { x: 1, y: 1, w: 2, h: 2 } };

        const makeInput = (down, ctrl = false) => ({
            mouse: { isDown: (b) => b === 0 && down },
            keyboard: { isDown: (k) => k === 'Control' && ctrl, ctrl }
        });

        // Stale marquee from Select tool with normal click -> clears marquee, runs normal erase, no deleteArea
        selection.handleEraser(makeInput(true, false), entity, tm, { x: 5, y: 5 }, editors, false);
        expect(editors.marqueeSelection).toBeNull();
        expect(paintSpy).toHaveBeenCalledTimes(1);

        selection.handleEraser(makeInput(false, false), entity, tm, { x: 5, y: 5 }, editors, false);
        expect(deleteSpy).not.toHaveBeenCalled();

        // Active normal stroke + pressing Ctrl -> closes activeStroke before starting marquee erase
        ops.activeStroke = { entityId: 'tm_1', toolName: 'Erase', changes: new Map() };
        selection.handleEraser(makeInput(true, true), entity, tm, { x: 1, y: 1 }, editors, true);
        expect(endStrokeSpy).toHaveBeenCalled();
        expect(selection.isErasingMarquee).toBe(true);
    });

    it('TM-02: marqueeMode toggle allows dragging inside existing selection and creates new marquee outside', () => {
        const ops = new TilemapOperations();
        const selection = new TilemapSelection(ops);
        const entity = { id: 'tm_1', components: { Tilemap: { width: 16, height: 16, data: { '2,2': 5, '3,2': 6 } } } };
        const tm = entity.components.Tilemap;
        const input = {
            mouse: { isDown: (b) => b === 0 },
            keyboard: { isDown: () => false, ctrl: false }
        };

        // Inside existing selection with marqueeMode toggle ON -> starts drag/move
        const editorsInside = { marqueeSelection: { x: 2, y: 2, w: 2, h: 1 }, dragState: null };
        selection.handleSelectionAndMove(input, entity, tm, { x: 2, y: 2 }, editorsInside, false, true);
        expect(selection.isDragging).toBe(true);
        expect(editorsInside.dragState).toBeTruthy();

        // Outside existing selection with marqueeMode toggle ON -> starts new marquee
        selection.reset(editorsInside);
        const editorsOutside = { marqueeSelection: { x: 2, y: 2, w: 2, h: 1 }, dragState: null };
        selection.handleSelectionAndMove(input, entity, tm, { x: 6, y: 6 }, editorsOutside, false, true);
        expect(selection.isSelecting).toBe(true);
        expect(editorsOutside.marqueeSelection).toEqual({ x: 6, y: 6, w: 1, h: 1 });
    });

    it('TM-08: SettingsSyncHandler notifies tilemapTool on activeTool and activeTabId changes', () => {
        const onToolChanged = vi.fn();
        const onTabChanged = vi.fn();
        const ctx = {
            world: { _editors: { activeTabId: 'tm_1', activeTool: 'brush', tilemapContext: {} } },
            game: { tilemapTool: { onToolChanged, onTabChanged } }
        };
        const handler = new SettingsSyncHandler(ctx);

        handler.onUpdateEditorStore({ activeTool: 'select' });
        expect(onToolChanged).toHaveBeenCalledTimes(1);
        expect(onTabChanged).not.toHaveBeenCalled();

        handler.onUpdateEditorStore({ activeTabId: 'tm_2' });
        expect(onTabChanged).toHaveBeenCalledTimes(1);
        expect(onTabChanged.mock.calls[0][1]).toBe('tm_1');
    });

    it('TM-10: RendererManager._handleEditorGizmos disables selection and transform on tilemap tab', () => {
        const game = {
            selection: { active: true, filter: () => true },
            transform: { active: true }
        };
        const world = {
            _editors: {
                activeTabId: 'tm_1',
                tabs: [{ id: 'tm_1', type: 'tilemap' }]
            }
        };

        RendererManager.prototype._handleEditorGizmos.call({}, world, game, false);
        expect(game.selection.active).toBe(false);
        expect(game.selection.filter).toBeNull();
        expect(game.transform.active).toBe(false);
    });
});
