(function() {
const __reg = globalThis.__LUPIS_REGISTRY__ = globalThis.__LUPIS_REGISTRY__ || { m: {}, c: {} };
// === Module: Renderer/RendererManager.js ===
__reg.m["Renderer/RendererManager.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("Renderer/Graphic/GLContext.js"); const GLContext = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Renderer/Graphic/GLStateCache.js"); const GLStateCache = __imp_1.default !== undefined ? __imp_1.default : __imp_1;
const __imp_2 = __require("Core/Config.js"); const Config = __imp_2.default !== undefined ? __imp_2.default : __imp_2;
const __imp_3 = __require("Util/Mat4.js"); const Mat4 = __imp_3.default !== undefined ? __imp_3.default : __imp_3;
const { DPR_MIN, DPR_MAX } = __require("Schema/resourceSettings.js");

const { HexToVec4 } = __require("Util/HexToVec4.js");

const __imp_4 = __require("Renderer/Entity/ImageRenderer.js"); const ImageRenderer = __imp_4.default !== undefined ? __imp_4.default : __imp_4;
const __imp_5 = __require("Renderer/Entity/ShapeRenderer.js"); const ShapeRenderer = __imp_5.default !== undefined ? __imp_5.default : __imp_5;
const __imp_6 = __require("Renderer/Entity/TextRenderer.js"); const TextRenderer = __imp_6.default !== undefined ? __imp_6.default : __imp_6;

const __imp_7 = __require("Renderer/Scene/WorldRenderer.js"); const WorldRenderer = __imp_7.default !== undefined ? __imp_7.default : __imp_7;
const __imp_8 = __require("Renderer/Scene/TilemapRenderer.js"); const TilemapRenderer = __imp_8.default !== undefined ? __imp_8.default : __imp_8; 
const __imp_9 = __require("Renderer/Scene/UIRenderer.js"); const UIRenderer = __imp_9.default !== undefined ? __imp_9.default : __imp_9;
const __imp_10 = __require("Renderer/Scene/RenderUtils.js"); const RenderUtils = __imp_10.default !== undefined ? __imp_10.default : __imp_10;

class RendererManager {
    constructor(canvas, game) {
        this.canvas = canvas;
        this.game = game;
        
        this.isContextLost = false;
        this.ctx = new GLContext(canvas, {
            powerPreference: game?.resourceProfile?.powerPreference,
            onContextLost: () => {
                this.isContextLost = true;
                this.game?.events?.emit("renderer:contextlost");
            },
            onContextRestored: () => {
                this.isContextLost = false;
                if (this.cache && typeof this.cache.reset === "function") {
                    this.cache.reset();
                }
                this.game?.events?.emit("renderer:contextrestored");
            }
        });
        this.gl = this.ctx.gl;
        this.cache = new GLStateCache(this.gl, this.ctx.bindVAO);

        this.image = new ImageRenderer(this.ctx, this.cache);
        this.shape = new ShapeRenderer(this.ctx, this.cache);
        this.text = new TextRenderer(this.ctx, this.cache);

        this.tilemapRenderer = new TilemapRenderer(this.image, this.shape, this.game);
        this.worldRenderer = new WorldRenderer(this.image, this.text, this.shape, this.game, this.tilemapRenderer);
        
        this.editorRenderer = null; 
        
        this.uiRenderer = new UIRenderer(this.image, this.shape, this.text, this.game);

        this.projWorld = Mat4.create();
        this.projUI = Mat4.create();
        this.projEditor = Mat4.create();

        this._cssWidth = 0;
        this._cssHeight = 0;
        this._lastDpr = 0;
        this._resizeDirty = true;
        this._isResizingRender = false;

        this._onWindowResize = () => {
            this._resizeDirty = true;
            this.game?.markEditorDirty?.();
        };

        this._resizeObserver = null;
        if (typeof window !== "undefined") {
            window.addEventListener("resize", this._onWindowResize, { passive: true });
        }
        if (this.canvas && typeof ResizeObserver !== "undefined") {
            this._resizeObserver = new ResizeObserver((entries) => {
                const entry = entries && entries[0];
                if (entry?.contentRect) {
                    this._cssWidth = entry.contentRect.width;
                    this._cssHeight = entry.contentRect.height;
                }
                this._resizeDirty = true;
                this._renderOnResize();
                this.game?.markEditorDirty?.();
            });
            this._resizeObserver.observe(this.canvas);
        }
    }

    setEditorRenderer(editorRenderer) {
        this.editorRenderer = editorRenderer;
    }

    render(world, camera, game, alpha = 1.0) {
        if (this.isContextLost || !this.gl || (typeof this.gl.isContextLost === "function" && this.gl.isContextLost())) {
            return;
        }
        this._handleResize();
        this._beginFrame();

        RenderUtils.beginFrameCache(world);
        try {
            const pWorld = this._updateWorldProjection(camera, alpha);
            
            const { activeTabId, tabs } = world._editors || {};
            const activeTab = tabs?.find(t => String(t.id) === String(activeTabId));
            
            const isEditor = Config.ENGINE_MODE === "editor";
            const isUIMode = isEditor && activeTab?.type === 'ui';
            const isSceneMode = isEditor && (activeTabId === "scene" || !activeTabId);

            if (isEditor) {
                this._handleEditorGizmos(world, game, isUIMode);
            }

            this.worldRenderer.render(world, pWorld, alpha, isUIMode);

            if (isEditor) {
                world._uiViewport = null;
                if (isUIMode) {
                    this.uiRenderer.render(world, pWorld, false);
                } else if (isSceneMode) {
                    this.uiRenderer.render(world, pWorld, true);
                }
            } else {
                const scaleMode = world?.settings?.ui?.scaleMode || "fit";
                world._uiViewport = scaleMode === "expand"
                    ? { width: this.canvas.width, height: this.canvas.height }
                    : null;
                const pUI = this._updateUIProjection(world);
                this.uiRenderer.render(world, pUI, false); 
            }

            if (isEditor) {
                this._renderSelection(world, pWorld);

                if (this.editorRenderer) {
                    const pEditor = this._updateEditorProjection();
                    this.editorRenderer.setProjection(pEditor);

                    const wasDepthEnabled = this.gl.isEnabled(this.gl.DEPTH_TEST);
                    this.gl.disable(this.gl.DEPTH_TEST);

                    this.editorRenderer.render(world.ui); 

                    this._flushAll(); 

                    if (wasDepthEnabled) {
                        this.gl.enable(this.gl.DEPTH_TEST);
                    }
                } else {
                    this._flushAll();
                }
            } else {
                this._flushAll();
            }

            if (game.transitionSystem && game.transitionSystem.active) {
                const pScreen = this._updateEditorProjection(); 

                const wasDepthEnabled = this.gl.isEnabled(this.gl.DEPTH_TEST);
                this.gl.disable(this.gl.DEPTH_TEST);

                const tCol = game.transitionSystem.color;
                const tAlpha = game.transitionSystem.alpha;
                const transitionColor = [tCol[0], tCol[1], tCol[2], tCol[3] * tAlpha];

                this.shape.drawParametricShape(
                    "rectangle", 0, 0, this.canvas.width, this.canvas.height, 
                    transitionColor, [0, 0, 0, 0], 
                    true, 0, 
                    0, 4, 
                    pScreen, 
                    0, 1, 1, 0, 0, false, false
                );
                
                this.shape.flush();

                if (wasDepthEnabled) {
                    this.gl.enable(this.gl.DEPTH_TEST);
                }
            }
        } finally {
            RenderUtils.endFrameCache(world);
        }
    }

    _beginFrame() {
        this.cache.reset();
        
        const sceneSettings = this.game.world.settings;
        const bgColorHex = sceneSettings?.backgroundColor || "#222222";
        const bgColor = HexToVec4(bgColorHex);
        
        this.gl.disable(this.gl.DEPTH_TEST);
        this.gl.clearColor(bgColor[0], bgColor[1], bgColor[2], bgColor[3]);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
    }

    _renderSelection(world, proj) {
        if (world.selectionRenderer && this.game.selection.active) {
            this._flushAll();
            world.selectionRenderer(this.image, this.shape, this.text, proj);
            this._flushAll();
        }
    }

    _flushAll() {
        this.image.flush();
        this.shape.flush();
        this.text.flush();
    }

    _handleEditorGizmos(world, game, isUIMode) {
        const { activeTabId } = world._editors || {};
        const isSceneMode = activeTabId === "scene" || !activeTabId; 
        const isUILayer = (layer) => layer && (layer.scriptId === 'ui' || layer.scriptId?.toLowerCase().includes('ui'));
        
        const isLayerInteractable = (layer) => layer && layer.active !== false && layer.visible !== false;

        if (isUIMode) {
            game.selection.active = true;
            game.transform.active = true;
            game.selection.filter = (entity, layer) => isUILayer(layer) && isLayerInteractable(layer);
        } else if (isSceneMode) {
            game.selection.active = true;
            game.transform.active = true;
            game.selection.filter = (entity, layer) => !isUILayer(layer) && isLayerInteractable(layer);
        } else {
            if (game.selection) {
                game.selection.active = false;
                game.selection.filter = null;
            }
            if (game.transform) {
                game.transform.active = false;
            }
        }
    }

    _getEffectiveDPR() {
        const raw = typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1;
        const profileMax = Number(this.game?.resourceProfile?.maxDpr);
        if (Number.isFinite(profileMax) && profileMax > 0) {
            const clampedProfile = Math.max(DPR_MIN, Math.min(DPR_MAX, profileMax));
            return Math.max(DPR_MIN, Math.min(raw, clampedProfile));
        }
        const isMobileEditor = Config.ENGINE_MODE === "editor" && (
            Boolean(this.game?.isMobileEditor) ||
            (typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)")?.matches))
        );
        const configuredMax = Number(this.game?.world?.settings?.ui?.maxDpr);
        const maxDpr = configuredMax || (isMobileEditor ? 1.25 : 2);
        return Math.max(DPR_MIN, Math.min(raw, maxDpr));
    }

    _renderOnResize() {
        // ResizeObserver runs before paint; redraw synchronously so resizing the WebGL buffer doesn't flash black
        if (Config.ENGINE_MODE !== "editor" || this._isResizingRender) return;
        if (this.isContextLost || !this.gl || (typeof this.gl.isContextLost === "function" && this.gl.isContextLost())) return;
        if (!this.game?.isRunning || !this.game?.world || !this.game?.camera) return;
        if (this.game.loop?.isSuspended || this.game.loop?.externalPaused) return;

        const dpr = this._getEffectiveDPR();
        const cw = this._cssWidth || this.canvas?.clientWidth || 0;
        const ch = this._cssHeight || this.canvas?.clientHeight || 0;
        const dw = Math.floor(cw * dpr);
        const dh = Math.floor(ch * dpr);
        if (dw <= 0 || dh <= 0) return;
        if (this.canvas.width === dw && this.canvas.height === dh) return;

        this._isResizingRender = true;
        try {
            this.render(this.game.world, this.game.camera, this.game, 1);
        } finally {
            this._isResizingRender = false;
        }
    }

    _handleResize() {
        if (Config.ENGINE_MODE === "runtime") return;

        const dpr = this._getEffectiveDPR();
        if (!this._resizeDirty && dpr === this._lastDpr && this.canvas.width > 0 && this.canvas.height > 0) {
            return;
        }

        const cw = this._cssWidth || this.canvas.clientWidth;
        const ch = this._cssHeight || this.canvas.clientHeight;
        const dw = Math.floor(cw * dpr);
        const dh = Math.floor(ch * dpr);

        if (this.canvas.width !== dw || this.canvas.height !== dh) {
            this.canvas.width = dw;
            this.canvas.height = dh;
            this.gl.viewport(0, 0, dw, dh);
        }

        this._lastDpr = dpr;
        this._resizeDirty = false;
    }

    _updateWorldProjection(camera, alpha = 1.0) {
        const viewW = this.canvas.width / camera.scale;
        const viewH = this.canvas.height / camera.scale;
        const hw = viewW * 0.5;
        const hh = viewH * 0.5;

        let camX = camera.x;
        let camY = camera.y;
        if (Config.ENGINE_MODE === "runtime" && alpha < 1 && typeof camera._prevX === "number" && typeof camera._prevY === "number") {
            const t = Math.max(0, Math.min(1, alpha));
            camX = camera._prevX + (camera.x - camera._prevX) * t;
            camY = camera._prevY + (camera.y - camera._prevY) * t;
        }

        Mat4.identity(this.projWorld);

        Mat4.ortho(this.projWorld, camX - hw, camX + hw, camY + hh, camY - hh, -1, 1);
        
        this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        
        return this.projWorld;
    }

    _updateUIProjection(world) {
        const uiSettings = world.settings?.ui || { width: 1920, height: 1080 };
        const useExpanded = uiSettings.scaleMode === "expand" && world._uiViewport;
        const refW = useExpanded ? world._uiViewport.width : uiSettings.width;
        const refH = useExpanded ? world._uiViewport.height : uiSettings.height;

        Mat4.ortho(this.projUI, 0, refW, refH, 0, -1, 1);
        
        return this.projUI;
    }

    _updateEditorProjection() {
        Mat4.ortho(this.projEditor, 0, this.canvas.width, this.canvas.height, 0, -1, 1);
        return this.projEditor;
    }

    destroy() {
        if (typeof window !== "undefined" && this._onWindowResize) {
            window.removeEventListener("resize", this._onWindowResize);
            this._onWindowResize = null;
        }
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        if (this.ctx && typeof this.ctx.destroy === "function") {
            this.ctx.destroy();
        }
        if (!this.gl) return;
        
        const loseCtx = this.gl.getExtension('WEBGL_lose_context');
        if (loseCtx) loseCtx.loseContext();
        
        this.editorRenderer = null;
        this.gl = null;
        this.ctx = null;
        this.canvas = null;
    }
}

__exports.default = RendererManager;
};
// === Module: Renderer/RenderQueue.js ===
__reg.m["Renderer/RenderQueue.js"] = function(__require, __exports, __module) {
class RenderQueue {
    constructor() {
        this.items = [];
    }

    clear() {
        this.items.length = 0;
    }

    push(layerIndex, zIndex, type, entity) {
        this.items.push({
            layerIndex,
            zIndex,
            type,
            entity
        });
    }

    sort() {
        this.items.sort((a, b) => {
            if (a.layerIndex !== b.layerIndex) return a.layerIndex - b.layerIndex;
            if (a.zIndex !== b.zIndex) return a.zIndex - b.zIndex;
            return a.type - b.type;
        });
    }
}

__exports.default = RenderQueue;
};
// === Module: Renderer/Entity/ImageRenderer.js ===
__reg.m["Renderer/Entity/ImageRenderer.js"] = function(__require, __exports, __module) {
const { calculateQuadVertices } = __require("Util/calculateQuadVertices.js");

class ImageRenderer {
    constructor(ctx, cache) {
        this.ctx = ctx;
        this.gl = ctx.gl;
        this.cache = cache;
        this.isWebGL2 = typeof WebGL2RenderingContext !== "undefined" && this.gl instanceof WebGL2RenderingContext;

        this.maxSprites = 2048;
        this.maxSpritesLimit = 16384;
        this.verticesPerQuad = 4;
        this.indicesPerQuad = 6;
        this.floatsPerVertex = 8; 
        this.floatsPerQuad = this.verticesPerQuad * this.floatsPerVertex;

        this.bufferData = new Float32Array(this.maxSprites * this.floatsPerQuad);
        this.bufferIndex = 0;

        this.maxTexSlots = Math.max(
            1,
            Math.min(
                8,
                (typeof this.gl.getParameter === "function" ? this.gl.getParameter(this.gl.MAX_TEXTURE_IMAGE_UNITS) : 8) || 8
            )
        );
        this.boundTextures = [];
        this._texSlotIndices = new Int32Array([0, 1, 2, 3, 4, 5, 6, 7]).subarray(0, this.maxTexSlots);

        this.currentTexture = null;
        this.currentFilterMode = null;
        this.currentUseSDF = null;
        this.lastProjection = null;

        this.FILTER_MODES = {
            pixelated: this.gl.NEAREST,
            smooth: this.gl.LINEAR
        };

        this.whiteTexture = this._createWhiteTexture();
        this._createShader();
        this._createBuffers();
    }

    _createWhiteTexture() {
        const gl = this.gl;
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        return tex;
    }

    _createShader() {
        const gl = this.gl;
        const hasDeriv = this.isWebGL2 || !!gl.getExtension("OES_standard_derivatives");
        
        const vs = this.isWebGL2 ? `#version 300 es
            layout(location=0) in vec2 aPos;
            layout(location=1) in vec2 aUV;
            layout(location=2) in float aAlpha;
            layout(location=3) in vec2 aDimension;
            layout(location=4) in float aTexIndex;
            uniform mat4 uProjection;
            out vec2 vUV; out float vAlpha; out vec2 vDimension; out float vTexIndex;
            void main(){
                vUV = aUV; vAlpha = aAlpha; vDimension = aDimension; vTexIndex = aTexIndex;
                gl_Position = uProjection * vec4(aPos, 0.0, 1.0);
            }
        ` : `
            attribute vec2 aPos; attribute vec2 aUV; attribute float aAlpha; attribute vec2 aDimension; attribute float aTexIndex;
            uniform mat4 uProjection;
            varying vec2 vUV; varying float vAlpha; varying vec2 vDimension; varying float vTexIndex;
            void main(){
                vUV = aUV; vAlpha = aAlpha; vDimension = aDimension; vTexIndex = aTexIndex;
                gl_Position = uProjection * vec4(aPos, 0.0, 1.0);
            }
        `;

        const fs = this.isWebGL2 ? `#version 300 es
            precision mediump float;
            in vec2 vUV; in float vAlpha; in vec2 vDimension; in float vTexIndex;
            out vec4 outColor;
            
            uniform sampler2D uTex[8];
            uniform float uUseSDF;
            
            void main(){
                vec4 c;
                if (vDimension.x > 0.0) {
                    float size = 32.0;
                    vec2 cell = floor((vUV * vDimension) / size);
                    float isLight = mod(cell.x + cell.y, 2.0);
                    c = vec4(mix(vec3(0.2), vec3(0.3), isLight), 1.0);
                } else {
                    int texIdx = int(vTexIndex + 0.5);
                    vec4 texColor;
                    if (texIdx == 0) texColor = texture(uTex[0], vUV);
                    else if (texIdx == 1) texColor = texture(uTex[1], vUV);
                    else if (texIdx == 2) texColor = texture(uTex[2], vUV);
                    else if (texIdx == 3) texColor = texture(uTex[3], vUV);
                    else if (texIdx == 4) texColor = texture(uTex[4], vUV);
                    else if (texIdx == 5) texColor = texture(uTex[5], vUV);
                    else if (texIdx == 6) texColor = texture(uTex[6], vUV);
                    else texColor = texture(uTex[7], vUV);
                    
                    if (uUseSDF > 0.5) {
                        float distance = texColor.a; 
                        float fw = fwidth(distance); 
                        float sdfAlpha = smoothstep(0.5 - fw, 0.5 + fw, distance);
                        c = vec4(texColor.rgb, sdfAlpha);
                    } else {
                        c = texColor;
                    }
                }
                c.a *= vAlpha;
                if (c.a < 0.001) discard;
                outColor = c;
            }
        ` : `
            ${hasDeriv ? "#extension GL_OES_standard_derivatives : enable" : ""}
            precision mediump float;
            varying vec2 vUV; varying float vAlpha; varying vec2 vDimension; varying float vTexIndex;
            
            uniform sampler2D uTex[8];
            uniform float uUseSDF; 
            
            void main(){
                vec4 c;
                if (vDimension.x > 0.0) {
                    float size = 32.0;
                    vec2 cell = floor((vUV * vDimension) / size);
                    float isLight = mod(cell.x + cell.y, 2.0);
                    c = vec4(mix(vec3(0.2), vec3(0.3), isLight), 1.0);
                } else {
                    int texIdx = int(vTexIndex + 0.5);
                    vec4 texColor;
                    if (texIdx == 0) texColor = texture2D(uTex[0], vUV);
                    else if (texIdx == 1) texColor = texture2D(uTex[1], vUV);
                    else if (texIdx == 2) texColor = texture2D(uTex[2], vUV);
                    else if (texIdx == 3) texColor = texture2D(uTex[3], vUV);
                    else if (texIdx == 4) texColor = texture2D(uTex[4], vUV);
                    else if (texIdx == 5) texColor = texture2D(uTex[5], vUV);
                    else if (texIdx == 6) texColor = texture2D(uTex[6], vUV);
                    else texColor = texture2D(uTex[7], vUV);
                    
                    if (uUseSDF > 0.5) {
                        float distance = texColor.a; 
                        float fw = ${hasDeriv ? "fwidth(distance)" : "0.04"};
                        float sdfAlpha = smoothstep(0.5 - fw, 0.5 + fw, distance);
                        c = vec4(texColor.rgb, sdfAlpha);
                    } else {
                        c = texColor;
                    }
                }
                c.a *= vAlpha;
                if (c.a < 0.001) discard;
                gl_FragColor = c;
            }
        `;

        const compile = (t, s) => {
            const sh = gl.createShader(t);
            gl.shaderSource(sh, s);
            gl.compileShader(sh);
            return sh;
        };

        const program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, vs));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs));
        
        if (!this.isWebGL2) {
            gl.bindAttribLocation(program, 0, "aPos");
            gl.bindAttribLocation(program, 1, "aUV");
            gl.bindAttribLocation(program, 2, "aAlpha");
            gl.bindAttribLocation(program, 3, "aDimension");
            gl.bindAttribLocation(program, 4, "aTexIndex");
        }
        
        gl.linkProgram(program);
        this.program = program;
        this.uProjection = gl.getUniformLocation(program, "uProjection");
        this.uTex = gl.getUniformLocation(program, "uTex") || gl.getUniformLocation(program, "uTex[0]");
        this.uUseSDF = gl.getUniformLocation(program, "uUseSDF"); 
    }

    _buildQuadIndices(quadCount) {
        const indices = new Uint16Array(quadCount * this.indicesPerQuad);
        for (let q = 0; q < quadCount; q++) {
            const vi = q * 4;
            const ii = q * 6;
            indices[ii]     = vi;
            indices[ii + 1] = vi + 1;
            indices[ii + 2] = vi + 2;
            indices[ii + 3] = vi + 1;
            indices[ii + 4] = vi + 3;
            indices[ii + 5] = vi + 2;
        }
        return indices;
    }

    _createBuffers() {
        const gl = this.gl;
        this.vbo = gl.createBuffer();
        this.ibo = gl.createBuffer();
        this.vao = this.ctx.createVAO();

        this.cache.bindVAO(this.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, this.bufferData, gl.DYNAMIC_DRAW);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._buildQuadIndices(this.maxSprites), gl.STATIC_DRAW);

        const stride = this.floatsPerVertex * 4;
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0); 
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8); 
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 16); 
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, stride, 20); 
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 28);

        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        this.cache.bindVAO(null);
    }

    _ensureQuadCapacity() {
        if (this.bufferIndex + this.floatsPerQuad <= this.bufferData.length) return;
        if (this.maxSprites < this.maxSpritesLimit) {
            const nextMax = Math.min(this.maxSpritesLimit, this.maxSprites * 2);
            const nextBuffer = new Float32Array(nextMax * this.floatsPerQuad);
            nextBuffer.set(this.bufferData.subarray(0, this.bufferIndex));
            this.bufferData = nextBuffer;
            this.maxSprites = nextMax;

            const gl = this.gl;
            this.cache.bindVAO(this.vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
            gl.bufferData(gl.ARRAY_BUFFER, this.bufferData.byteLength, gl.DYNAMIC_DRAW);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._buildQuadIndices(this.maxSprites), gl.STATIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
            this.cache.bindVAO(null);
            return;
        }
        this.flush();
    }

    _resolveTextureSlot(targetGLTexture, filterMode, useSDF) {
        if (this.currentFilterMode !== filterMode || this.currentUseSDF !== useSDF) {
            this.flush();
            this.currentFilterMode = filterMode;
            this.currentUseSDF = useSDF;
        }

        let slot = this.boundTextures.indexOf(targetGLTexture);
        if (slot === -1) {
            if (this.boundTextures.length >= this.maxTexSlots) {
                this.flush();
                this.currentFilterMode = filterMode;
                this.currentUseSDF = useSDF;
            }
            slot = this.boundTextures.length;
            this.boundTextures.push(targetGLTexture);
        }
        return slot;
    }

    drawQuad(texRes, source, vertices, options, projection) {
        if (!projection || !vertices) return;
        this.lastProjection = projection;

        const { 
            opacity = 1, useCheckerboard = false,
            filterMode = 'pixelated', useSDF = false,
            uvInset
        } = options || {};

        const isValidTexture = texRes && texRes.glTexture;
        const shouldChecker = useCheckerboard || !isValidTexture;
        const targetGLTexture = shouldChecker ? this.whiteTexture : texRes.glTexture;
        const dimW = shouldChecker ? (source?.w || 32) : 0;
        const dimH = shouldChecker ? (source?.h || 32) : 0;

        this._ensureQuadCapacity();
        const texSlot = this._resolveTextureSlot(targetGLTexture, filterMode, useSDF);

        let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
        if (!shouldChecker && isValidTexture) {
            const tw = texRes.width || 1; 
            const th = texRes.height || 1;

            const isSubRect = (source.w < tw || source.h < th || source.x > 0 || source.y > 0);
            let insetX = 0;
            let insetY = 0;
            if (isSubRect && uvInset !== undefined) {
                insetX = uvInset / tw;
                insetY = uvInset / th;
            }

            u0 = (source.x / tw) + insetX;
            v0 = (source.y / th) + insetY;
            u1 = ((source.x + source.w) / tw) - insetX;
            v1 = ((source.y + source.h) / th) - insetY;
        }

        const d = this.bufferData;
        let i = this.bufferIndex;

        d[i++] = vertices.tl.x; d[i++] = vertices.tl.y; d[i++] = u0; d[i++] = v0; d[i++] = opacity; d[i++] = dimW; d[i++] = dimH; d[i++] = texSlot;
        d[i++] = vertices.tr.x; d[i++] = vertices.tr.y; d[i++] = u1; d[i++] = v0; d[i++] = opacity; d[i++] = dimW; d[i++] = dimH; d[i++] = texSlot;
        d[i++] = vertices.bl.x; d[i++] = vertices.bl.y; d[i++] = u0; d[i++] = v1; d[i++] = opacity; d[i++] = dimW; d[i++] = dimH; d[i++] = texSlot;
        d[i++] = vertices.br.x; d[i++] = vertices.br.y; d[i++] = u1; d[i++] = v1; d[i++] = opacity; d[i++] = dimW; d[i++] = dimH; d[i++] = texSlot;

        this.bufferIndex = i;
    }

    draw(texRes, source, transform, options, projection) {
        if (!projection) return;

        if (transform && transform.tl && transform.tr && transform.bl && transform.br) {
            return this.drawQuad(texRes, source, transform, options, projection);
        }

        this.lastProjection = projection;

        const { x, y, width: w, height: h, rotation: rot, scaleX: sx = 1, scaleY: sy = 1, pivotX: px = 0.5, pivotY: py = 0.5 } = transform;
        const { 
            flipX = false, flipY = false, opacity = 1, useCheckerboard = false,
            filterMode = 'pixelated', useSDF = false 
        } = options || {};

        const isValidTexture = texRes && texRes.glTexture;
        const shouldChecker = useCheckerboard || !isValidTexture;
        const targetGLTexture = shouldChecker ? this.whiteTexture : texRes.glTexture;
        const dimW = shouldChecker ? w : 0;
        const dimH = shouldChecker ? h : 0;

        this._ensureQuadCapacity();
        const texSlot = this._resolveTextureSlot(targetGLTexture, filterMode, useSDF);

        const finalSX = flipX ? -sx : sx;
        const finalSY = flipY ? -sy : sy;
        const v = calculateQuadVertices(x, y, w, h, rot, finalSX, finalSY, px, py);

        let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
        if (!shouldChecker && isValidTexture) {
            const tw = texRes.width || 1; 
            const th = texRes.height || 1;
            u0 = source.x / tw; 
            v0 = source.y / th;
            u1 = (source.x + source.w) / tw; 
            v1 = (source.y + source.h) / th;
        }

        const d = this.bufferData;
        let i = this.bufferIndex;

        d[i++] = v.tl.x; d[i++] = v.tl.y; d[i++] = u0; d[i++] = v0; d[i++] = opacity; d[i++] = dimW; d[i++] = dimH; d[i++] = texSlot;
        d[i++] = v.tr.x; d[i++] = v.tr.y; d[i++] = u1; d[i++] = v0; d[i++] = opacity; d[i++] = dimW; d[i++] = dimH; d[i++] = texSlot;
        d[i++] = v.bl.x; d[i++] = v.bl.y; d[i++] = u0; d[i++] = v1; d[i++] = opacity; d[i++] = dimW; d[i++] = dimH; d[i++] = texSlot;
        d[i++] = v.br.x; d[i++] = v.br.y; d[i++] = u1; d[i++] = v1; d[i++] = opacity; d[i++] = dimW; d[i++] = dimH; d[i++] = texSlot;

        this.bufferIndex = i;
    }

    flush() {
        if (this.bufferIndex === 0) return;
        const gl = this.gl;

        this.cache.useProgram(this.program);
        this.cache.bindVAO(this.vao);

        const glFilter = this.FILTER_MODES[this.currentFilterMode] || gl.NEAREST;
        const boundCount = this.boundTextures.length;
        for (let slot = 0; slot < boundCount; slot++) {
            const tex = this.boundTextures[slot];
            if (typeof gl.activeTexture === "function") {
                gl.activeTexture(gl.TEXTURE0 + slot);
            }
            gl.bindTexture(gl.TEXTURE_2D, tex);
            if (tex && tex._lupisFilterMode !== glFilter) {
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, glFilter);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, glFilter);
                tex._lupisFilterMode = glFilter;
            }
        }
        if (typeof gl.activeTexture === "function") {
            gl.activeTexture(gl.TEXTURE0);
        }
        this.cache.currentTexture = this.boundTextures[0] || null;

        gl.uniformMatrix4fv(this.uProjection, false, this.lastProjection);
        if (typeof gl.uniform1iv === "function") {
            gl.uniform1iv(this.uTex, this._texSlotIndices);
        } else {
            gl.uniform1i(this.uTex, 0);
        }
        gl.uniform1f(this.uUseSDF, this.currentUseSDF ? 1.0 : 0.0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.bufferData.subarray(0, this.bufferIndex));
        const quadCount = this.bufferIndex / this.floatsPerQuad;
        if (typeof gl.drawElements === "function" && this.ibo) {
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
            gl.drawElements(gl.TRIANGLES, quadCount * this.indicesPerQuad, gl.UNSIGNED_SHORT, 0);
        } else {
            gl.drawArrays(gl.TRIANGLES, 0, this.bufferIndex / this.floatsPerVertex);
        }

        this.bufferIndex = 0;
        this.boundTextures.length = 0;
    }
}
__exports.default = ImageRenderer;
};
// === Module: Renderer/Entity/ShapeRenderer.js ===
__reg.m["Renderer/Entity/ShapeRenderer.js"] = function(__require, __exports, __module) {
const { HexToVec4 } = __require("Util/HexToVec4.js");

class ShapeRenderer {
    constructor(ctx, cache) {
        this.ctx = ctx;
        this.gl = ctx.gl;
        this.cache = cache;
        this.isWebGL2 = typeof WebGL2RenderingContext !== "undefined" && this.gl instanceof WebGL2RenderingContext;

        this.maxVerts = 8192;
        this.floatsPerVert = 16;
        this.data = new Float32Array(this.maxVerts * this.floatsPerVert);
        this.index = 0;
        this.currentProjection = null;
        this._topologyCache = new WeakMap();

        this._createShader();
        this._createBuffers();
    }

    _createShader() {
        const gl = this.gl;
        const hasDeriv = this.isWebGL2 || (typeof gl.getExtension === "function" && !!gl.getExtension("OES_standard_derivatives"));

        const vs = this.isWebGL2 ? `#version 300 es
            layout(location=0) in vec2 aPos;
            layout(location=1) in vec4 aColor;
            layout(location=2) in vec2 aLocal;
            layout(location=3) in vec4 aStrokeColor;
            layout(location=4) in vec4 aParams;
            uniform mat4 uProjection;
            out vec4 vColor;
            out vec2 vLocal;
            out vec4 vStrokeColor;
            out vec4 vParams;
            void main() {
                vColor = aColor;
                vLocal = aLocal;
                vStrokeColor = aStrokeColor;
                vParams = aParams;
                gl_Position = uProjection * vec4(aPos, 0.0, 1.0);
            }` : `
            attribute vec2 aPos;
            attribute vec4 aColor;
            attribute vec2 aLocal;
            attribute vec4 aStrokeColor;
            attribute vec4 aParams;
            uniform mat4 uProjection;
            varying vec4 vColor;
            varying vec2 vLocal;
            varying vec4 vStrokeColor;
            varying vec4 vParams;
            void main() {
                vColor = aColor;
                vLocal = aLocal;
                vStrokeColor = aStrokeColor;
                vParams = aParams;
                gl_Position = uProjection * vec4(aPos, 0.0, 1.0);
            }`;

        const aaExpr = hasDeriv ? "max(fwidth(d), 1e-4)" : "0.001";
        const sdfBody = `
            if (vParams.w > 0.5) {
                vec2 r = max(vParams.xy, vec2(1e-3));
                float d;
                if (vParams.w >= 1.5) {
                    float cornerR = min(max(vParams.w - 2.0, 0.0), min(r.x, r.y));
                    vec2 q = abs(vLocal) - (r - vec2(cornerR));
                    d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cornerR;
                } else {
                    float maxR = max(r.x, r.y);
                    vec2 rn = r / maxR;
                    vec2 q = (vLocal / maxR) / rn;
                    float k0 = length(q);
                    float k1 = length(q / rn);
                    // Normalized gradient ellipse SDF (reduces to length(vLocal) - r for circles).
                    d = (k0 < 1e-4) ? -min(r.x, r.y) : (maxR * k0 * (k0 - 1.0) / max(k1, 1e-4));
                }
                float aa = ${aaExpr};
                float halfAA = aa * 0.5;
                float halfW = vParams.z;

                float fillCov = 1.0 - smoothstep(-halfAA, halfAA, d);
                vec4 col = vec4(vColor.rgb, vColor.a * fillCov);

                if (halfW > 0.0 && vStrokeColor.a > 0.0) {
                    float strokeCov = 1.0 - smoothstep(halfW - halfAA, halfW + halfAA, abs(d));
                    float sA = vStrokeColor.a * strokeCov;
                    float outA = sA + col.a * (1.0 - sA);
                    vec3 outRGB = outA > 1e-5 ? (vStrokeColor.rgb * sA + col.rgb * col.a * (1.0 - sA)) / outA : vec3(0.0);
                    col = vec4(outRGB, outA);
                }

                if (col.a < 0.001) discard;
                OUT_COLOR = col;
                return;
            }
            OUT_COLOR = vColor;`;

        const fs = this.isWebGL2 ? `#version 300 es
            precision highp float;
            in vec4 vColor;
            in vec2 vLocal;
            in vec4 vStrokeColor;
            in vec4 vParams;
            out vec4 outColor;
            void main() {${sdfBody.replaceAll("OUT_COLOR", "outColor")}
            }` : `${hasDeriv ? "#extension GL_OES_standard_derivatives : enable\n" : ""}#ifdef GL_FRAGMENT_PRECISION_HIGH
            precision highp float;
            #else
            precision mediump float;
            #endif
            varying vec4 vColor;
            varying vec2 vLocal;
            varying vec4 vStrokeColor;
            varying vec4 vParams;
            void main() {${sdfBody.replaceAll("OUT_COLOR", "gl_FragColor")}
            }`;

        const compile = (t, s) => { 
            const sh = gl.createShader(t); 
            gl.shaderSource(sh, s); 
            gl.compileShader(sh); 
            return sh; 
        };

        const vsObj = compile(gl.VERTEX_SHADER, vs);
        const fsObj = compile(gl.FRAGMENT_SHADER, fs);
        this.program = gl.createProgram();
        gl.attachShader(this.program, vsObj);
        gl.attachShader(this.program, fsObj);
        
        if (!this.isWebGL2) { 
            gl.bindAttribLocation(this.program, 0, "aPos"); 
            gl.bindAttribLocation(this.program, 1, "aColor");
            gl.bindAttribLocation(this.program, 2, "aLocal");
            gl.bindAttribLocation(this.program, 3, "aStrokeColor");
            gl.bindAttribLocation(this.program, 4, "aParams");
        }
        
        gl.linkProgram(this.program);
        this.uProjection = gl.getUniformLocation(this.program, "uProjection");
    }

    _createBuffers() {
        const gl = this.gl;
        this.vbo = gl.createBuffer();
        this.vao = this.ctx.createVAO();
        this.cache.bindVAO(this.vao);
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW);
        
        const stride = this.floatsPerVert * 4;
        gl.enableVertexAttribArray(0); 
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(1); 
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 8);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 32);
        gl.enableVertexAttribArray(4);
        gl.vertexAttribPointer(4, 4, gl.FLOAT, false, stride, 48);
        
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        this.cache.bindVAO(null);
    }

    _push(x, y, color) {
        const d = this.data;
        let i = this.index;
        d[i++] = x; d[i++] = y;
        d[i++] = color[0]; d[i++] = color[1]; d[i++] = color[2]; d[i++] = color[3];
        d[i++] = 0; d[i++] = 0;
        d[i++] = 0; d[i++] = 0; d[i++] = 0; d[i++] = 0;
        d[i++] = 0; d[i++] = 0; d[i++] = 0; d[i++] = 0;
        this.index = i;
    }

    _pushSDFVertex(x, y, lx, ly, fillCol, strokeCol, rx, ry, halfStrokeW, mode) {
        const d = this.data;
        let i = this.index;
        d[i++] = x; d[i++] = y;
        d[i++] = fillCol[0]; d[i++] = fillCol[1]; d[i++] = fillCol[2]; d[i++] = fillCol[3];
        d[i++] = lx; d[i++] = ly;
        d[i++] = strokeCol[0]; d[i++] = strokeCol[1]; d[i++] = strokeCol[2]; d[i++] = strokeCol[3];
        d[i++] = rx; d[i++] = ry; d[i++] = halfStrokeW; d[i++] = mode;
        this.index = i;
    }

    _pushSDFQuad(cx, cy, rx, ry, fillCol, strokeCol, strokeW, cos, sin, mode, projection) {
        const hasFill = fillCol && fillCol[3] > 0;
        const hasStroke = strokeW > 0 && strokeCol && strokeCol[3] > 0;
        if (rx <= 0 || ry <= 0 || (!hasFill && !hasStroke)) return;

        this.setProjection(projection);
        this._ensureCapacity(6);

        const fCol = hasFill ? fillCol : [0, 0, 0, 0];
        const sCol = hasStroke ? strokeCol : [0, 0, 0, 0];
        const halfW = hasStroke ? strokeW * 0.5 : 0;
        const camScale = Math.max(this.ctx.camera?.scale || 1, 0.01);
        const pad = halfW + Math.max(2, 2 / camScale);
        const qx = rx + pad;
        const qy = ry + pad;

        const x0 = cx + (-qx * cos - (-qy) * sin);
        const y0 = cy + (-qx * sin + (-qy) * cos);
        const x1 = cx + (qx * cos - (-qy) * sin);
        const y1 = cy + (qx * sin + (-qy) * cos);
        const x2 = cx + (-qx * cos - qy * sin);
        const y2 = cy + (-qx * sin + qy * cos);
        const x3 = cx + (qx * cos - qy * sin);
        const y3 = cy + (qx * sin + qy * cos);

        this._pushSDFVertex(x0, y0, -qx, -qy, fCol, sCol, rx, ry, halfW, mode);
        this._pushSDFVertex(x1, y1, qx, -qy, fCol, sCol, rx, ry, halfW, mode);
        this._pushSDFVertex(x2, y2, -qx, qy, fCol, sCol, rx, ry, halfW, mode);
        this._pushSDFVertex(x1, y1, qx, -qy, fCol, sCol, rx, ry, halfW, mode);
        this._pushSDFVertex(x3, y3, qx, qy, fCol, sCol, rx, ry, halfW, mode);
        this._pushSDFVertex(x2, y2, -qx, qy, fCol, sCol, rx, ry, halfW, mode);
    }

    _ensureCapacity(vertexCount) {
        if (this.index + (vertexCount * this.floatsPerVert) >= this.data.length) {
            this.flush();
        }
    }

    setProjection(projection) {
        if (projection !== this.currentProjection) {
            this.flush();
            this.currentProjection = projection;
        }
    }

    _transformPoint(lx, ly, x, y, scaleX, scaleY, cos, sin) {
        const dx = lx * scaleX;
        const dy = ly * scaleY;
        return {
            x: x + (dx * cos - dy * sin),
            y: y + (dx * sin + dy * cos)
        };
    }

    drawPoint(x, y, radius, color = [1, 1, 1, 1], projection) {
        if (color[3] <= 0) return;
        this.drawCircle(x, y, radius, color, 16, projection);
    }

    drawLine(x1, y1, x2, y2, color = [1, 1, 1, 1], thickness = 2, projection) {
        if (color[3] <= 0 || thickness <= 0) return;

        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 0.001) return;

        const halfT = thickness * 0.5;
        const cx = (x1 + x2) * 0.5;
        const cy = (y1 + y2) * 0.5;
        // Capsule along local X is an exact rounded box with cornerR = halfThick.
        this._pushSDFQuad(cx, cy, len * 0.5 + halfT, halfT, color, null, 0, dx / len, dy / len, 2 + halfT, projection);
    }

    drawCircle(cx, cy, r, color = [1, 1, 1, 1], segments = 32, projection) {
        this._pushSDFQuad(cx, cy, r, r, color, null, 0, 1, 0, 1, projection);
    }

    _fillConvexPolygon(verts, color) {
        if (verts.length < 3 || color[3] <= 0) return;
        const v0 = verts[0];
        for (let i = 1; i < verts.length - 1; i++) {
            this._ensureCapacity(3);
            this._push(v0.x, v0.y, color);
            this._push(verts[i].x, verts[i].y, color);
            this._push(verts[i + 1].x, verts[i + 1].y, color);
        }
    }

    _strokePolyline(verts, color, thickness, proj, isClosed = false) {
        if (verts.length < 2 || color[3] <= 0 || thickness <= 0) return;

        const pts = [];
        for (let i = 0; i < verts.length; i++) {
            const v = verts[i];
            const prev = pts[pts.length - 1];
            if (!prev || Math.hypot(v.x - prev.x, v.y - prev.y) >= 1e-4) {
                pts.push(v);
            }
        }
        if (isClosed && pts.length > 1) {
            const first = pts[0];
            const last = pts[pts.length - 1];
            if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-4) {
                pts.pop();
            }
        }

        const n = pts.length;
        if (n < 2) return;
        const closed = isClosed && n >= 3;
        const segCount = closed ? n : n - 1;

        this.setProjection(proj);
        const halfW = thickness * 0.5;
        const miterLimit = 4.0;

        const tx = new Float64Array(segCount);
        const ty = new Float64Array(segCount);
        for (let i = 0; i < segCount; i++) {
            const a = pts[i];
            const b = pts[(i + 1) % n];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy);
            tx[i] = dx / len;
            ty[i] = dy / len;
        }

        const joins = new Array(n);
        for (let i = 0; i < n; i++) {
            const p = pts[i];
            const hasPrev = closed || i > 0;
            const hasNext = closed || i < n - 1;

            if (!hasPrev) {
                const nx = -ty[0] * halfW;
                const ny = tx[0] * halfW;
                joins[i] = {
                    outLx: p.x + nx, outLy: p.y + ny,
                    outRx: p.x - nx, outRy: p.y - ny
                };
            } else if (!hasNext) {
                const pi = segCount - 1;
                const nx = -ty[pi] * halfW;
                const ny = tx[pi] * halfW;
                joins[i] = {
                    inLx: p.x + nx, inLy: p.y + ny,
                    inRx: p.x - nx, inRy: p.y - ny
                };
            } else {
                const pi = (i - 1 + segCount) % segCount;
                const ni = i % segCount;
                const ptx = tx[pi], pty = ty[pi];
                const ntx = tx[ni], nty = ty[ni];
                const pnx = -pty, pny = ptx;
                const nnx = -nty, nny = ntx;

                const bx = pnx + nnx;
                const by = pny + nny;
                const bLen = Math.hypot(bx, by);
                const mx = bLen > 1e-4 ? bx / bLen : 0;
                const my = bLen > 1e-4 ? by / bLen : 0;
                const denom = mx * pnx + my * pny;

                if (bLen > 1e-4 && denom > 1e-4 && (1 / denom) <= miterLimit) {
                    const mLen = halfW / denom;
                    const ox = mx * mLen;
                    const oy = my * mLen;
                    joins[i] = {
                        inLx: p.x + ox, inLy: p.y + oy,
                        inRx: p.x - ox, inRy: p.y - oy,
                        outLx: p.x + ox, outLy: p.y + oy,
                        outRx: p.x - ox, outRy: p.y - oy
                    };
                } else {
                    const cross = ptx * nty - pty * ntx;
                    const outerSign = cross > 0 ? -1 : 1;
                    joins[i] = {
                        inLx: p.x + pnx * halfW, inLy: p.y + pny * halfW,
                        inRx: p.x - pnx * halfW, inRy: p.y - pny * halfW,
                        outLx: p.x + nnx * halfW, outLy: p.y + nny * halfW,
                        outRx: p.x - nnx * halfW, outRy: p.y - nny * halfW,
                        bevel: {
                            px: p.x, py: p.y,
                            ax: p.x + pnx * halfW * outerSign,
                            ay: p.y + pny * halfW * outerSign,
                            bx: p.x + nnx * halfW * outerSign,
                            by: p.y + nny * halfW * outerSign
                        }
                    };
                }
            }
        }

        for (let i = 0; i < segCount; i++) {
            const s = joins[i];
            const e = joins[(i + 1) % n];
            this._ensureCapacity(6);
            this._push(s.outLx, s.outLy, color);
            this._push(s.outRx, s.outRy, color);
            this._push(e.inLx, e.inLy, color);
            this._push(e.inLx, e.inLy, color);
            this._push(s.outRx, s.outRy, color);
            this._push(e.inRx, e.inRy, color);

            const bv = s.bevel;
            if (bv) {
                this._ensureCapacity(3);
                this._push(bv.px, bv.py, color);
                this._push(bv.ax, bv.ay, color);
                this._push(bv.bx, bv.by, color);
            }
        }
    }

    drawParametricShape(type, x, y, w, h, fillCol, strokeCol, isFilled, strokeW, cornerRadius, sides, proj, rot = 0, sx = 1, sy = 1, px = 0.5, py = 0.5, flipX = false, flipY = false) {
        if (w === 0 || h === 0) return;
        this.setProjection(proj);

        const scaleX = w * (flipX ? -sx : sx);
        const scaleY = h * (flipY ? -sy : sy);
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);

        if (type === "rectangle") {
            const center = this._transformPoint(0.5 - px, 0.5 - py, x, y, scaleX, scaleY, cos, sin);
            const rx = Math.abs(scaleX) * 0.5;
            const ry = Math.abs(scaleY) * 0.5;
            const rawR = Math.max(0, Math.min(cornerRadius || 0, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
            const cornerR = Math.min(rawR * Math.min(Math.abs(sx), Math.abs(sy)), rx, ry);
            this._pushSDFQuad(
                center.x, center.y, rx, ry,
                isFilled ? fillCol : null,
                strokeW > 0 ? strokeCol : null,
                strokeW > 0 ? strokeW : 0,
                cos, sin, 2 + cornerR, proj
            );
            return;
        } else if (type === "ellipse" || type === "circle") {
            const center = this._transformPoint(0.5 - px, 0.5 - py, x, y, scaleX, scaleY, cos, sin);
            const rx = Math.abs(scaleX) * 0.5;
            const ry = Math.abs(scaleY) * 0.5;
            this._pushSDFQuad(
                center.x, center.y, rx, ry,
                isFilled ? fillCol : null,
                strokeW > 0 ? strokeCol : null,
                strokeW > 0 ? strokeW : 0,
                cos, sin, 1, proj
            );
            return;
        }
    }

    drawCustomShape(
        elements, x, y, w = 100, h = 100, proj, rot = 0, sx = 1, sy = 1, 
        px = 0.5, py = 0.5, flipX = false, flipY = false, editors = null, globalOptions = {}
    ) {
        if (!Array.isArray(elements) || elements.length === 0) return;
        this.setProjection(proj);

        const scaleX = (w / 100) * (flipX ? -sx : sx);
        const scaleY = (h / 100) * (flipY ? -sy : sy);
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);

        const offX = (0.5 - px) * 100;
        const offY = (0.5 - py) * 100;
        const toWorld = (lx, ly) => this._transformPoint(lx + offX, ly + offY, x, y, scaleX, scaleY, cos, sin);
        
        const parseColor = (hex, alpha, fallbackHex, fallbackAlpha) => {
            const finalHex = hex || fallbackHex || "#0066FF";
            let finalAlpha = alpha ?? fallbackAlpha ?? 1.0;
            
            finalAlpha *= (globalOptions.globalOpacity ?? 1.0);
            
            const c = HexToVec4(finalHex);
            return [c[0], c[1], c[2], c[3] * finalAlpha];
        };

        const len = elements.length;
        const lastEl = elements[len - 1];
        let topo = this._topologyCache.get(elements);
        if (!topo || topo.len !== len || topo.lastEl !== lastEl) {
            const pointMap = new Map();
            const usedPointIds = new Set();

            for (let i = 0; i < len; i++) {
                const el = elements[i];
                if (!el) continue;
                if (el.type === 'point') pointMap.set(el.id, el);
                else if (el.type === 'segment' || el.type === 'polygon') {
                    const pts = el.points;
                    if (pts) {
                        for (let j = 0; j < pts.length; j++) usedPointIds.add(pts[j]);
                    }
                } else if (el.type === 'line') {
                    if (el.p1) usedPointIds.add(el.p1);
                    if (el.p2) usedPointIds.add(el.p2);
                } else if (el.type === 'circle') {
                    if (el.pCenter) usedPointIds.add(el.pCenter);
                    if (el.pEdge) usedPointIds.add(el.pEdge);
                }
            }
            topo = { len, lastEl, pointMap, usedPointIds };
            this._topologyCache.set(elements, topo);
        }
        const { pointMap, usedPointIds } = topo;

        const cameraScale = this.ctx.camera?.scale || 1;
        const baseWorldRadius = 5.0; 
        const ptRadius = baseWorldRadius / cameraScale;

        for (const elem of elements) {
            if (!elem || elem.enabled === false) continue;

            const strokeW = elem.strokeWidth ?? globalOptions.outlineWidth ?? 2;
            
            const strokeCol = parseColor(
                elem.strokeColor, 
                elem.strokeOpacity, 
                globalOptions.outlineColor, 
                globalOptions.outlineOpacity
            );

            const fillCol = parseColor(
                elem.fillColor, 
                elem.fillOpacity, 
                globalOptions.color, 
                globalOptions.fillOpacity
            );

            const canFill = elem.isFilled ?? globalOptions.isFilled ?? true;

            if (elem.type === "point") {
                if (usedPointIds.has(elem.id) && !editors) continue;

                const pt = toWorld(elem.x, elem.y);
                const ptColor = parseColor(elem.fillColor, elem.fillOpacity, globalOptions.color, 1.0);

                if (editors) {
                    const borderThickness = 1.5 / cameraScale;
                    this.drawPoint(pt.x, pt.y, ptRadius + borderThickness, [0, 0, 0, 1.0], proj);
                }

                this.drawPoint(pt.x, pt.y, ptRadius, ptColor, proj);
            }
            else if (elem.type === "polygon") {
                const pts = (elem.points || []).map(id => pointMap.get(id)).filter(Boolean);
                if (pts.length < 3) continue;

                const worldVerts = pts.map(p => toWorld(p.x, p.y));
                if (worldVerts.length === 4) {
                    const [p0, p1, p2, p3] = worldVerts;
                    const ux = p1.x - p0.x, uy = p1.y - p0.y;
                    const vx = p3.x - p0.x, vy = p3.y - p0.y;
                    const wLen = Math.hypot(ux, uy);
                    const hLen = Math.hypot(vx, vy);
                    if (wLen > 1e-4 && hLen > 1e-4) {
                        const eps = Math.max(wLen, hLen) * 1e-3;
                        const isRect =
                            Math.abs(p2.x - (p1.x + vx)) <= eps &&
                            Math.abs(p2.y - (p1.y + vy)) <= eps &&
                            Math.abs((ux * vx + uy * vy) / (wLen * hLen)) <= 1e-3;
                        if (isRect) {
                            this._pushSDFQuad(
                                (p0.x + p2.x) * 0.5, (p0.y + p2.y) * 0.5,
                                wLen * 0.5, hLen * 0.5,
                                canFill ? fillCol : null,
                                strokeW > 0 ? strokeCol : null,
                                strokeW > 0 ? strokeW : 0,
                                ux / wLen, uy / wLen, 2, proj
                            );
                            continue;
                        }
                    }
                }
                if (canFill) {
                    this._fillConvexPolygon(worldVerts, fillCol);
                }
                if (strokeW > 0) {
                    this._strokePolyline(worldVerts, strokeCol, strokeW, proj, true);
                }
            }
            else if (elem.type === "segment") {
                const pts = (elem.points || []).map(id => pointMap.get(id)).filter(Boolean);
                if (pts.length < 2) continue;

                const worldVerts = pts.map(p => toWorld(p.x, p.y));
                const finalStrokeW = strokeW <= 0 ? 2 : strokeW;
                for (let i = 0; i < worldVerts.length - 1; i++) {
                    this.drawLine(worldVerts[i].x, worldVerts[i].y, worldVerts[i + 1].x, worldVerts[i + 1].y, fillCol, finalStrokeW, proj);
                }
            } 
            else if (elem.type === "line") {
                const p1 = pointMap.get(elem.p1);
                const p2 = pointMap.get(elem.p2);
                if (p1 && p2) {
                    const w1 = toWorld(p1.x, p1.y);
                    const w2 = toWorld(p2.x, p2.y);
                    const len = Math.hypot(w2.x - w1.x, w2.y - w1.y);
                    if (len > 0) {
                        const nx = (w2.x - w1.x) / len * 100000;
                        const ny = (w2.y - w1.y) / len * 100000;
                        
                        const finalStrokeW = strokeW <= 0 ? 2 : strokeW;
                        
                        this.drawLine(w1.x - nx, w1.y - ny, w1.x + nx, w1.y + ny, fillCol, finalStrokeW, proj);
                    }
                }
            }
            else if (elem.type === "circle") {
                const pCenter = pointMap.get(elem.pCenter);
                const pEdge = pointMap.get(elem.pEdge);
                if (pCenter && pEdge) {
                    const wCenter = toWorld(pCenter.x, pCenter.y);
                    const wEdge = toWorld(pEdge.x, pEdge.y);
                    const r = Math.hypot(wEdge.x - wCenter.x, wEdge.y - wCenter.y);
                    this._pushSDFQuad(
                        wCenter.x, wCenter.y, r, r,
                        canFill ? fillCol : null,
                        strokeW > 0 ? strokeCol : null,
                        strokeW > 0 ? strokeW : 0,
                        1, 0, 1, proj
                    );
                }
            }
        }

        if (editors) this._renderEditorGizmos(editors, pointMap, toWorld, proj, ptRadius, cameraScale);
    }
    
    _renderEditorGizmos(editors, pointMap, toWorld, proj, ptRadius, cameraScale = 1) {
        const showPointsTools = ['point', 'line', 'segment', 'polygon', 'circle', 'select', 'move', 'delete', 'eraser'];
        if (showPointsTools.includes(editors.activeTool)) {
            const outlineOffset = 1.5 / cameraScale;
            
            for (const elem of pointMap.values()) {
                if (elem.enabled === false) continue;
                const pt = toWorld(elem.x, elem.y);
                const isSelected = editors.shapeSelectedPoints?.includes(elem.id);
                const isHovered = editors.shapeHoveredPoint === elem.id;

                if (isSelected) {
                    this.drawPoint(pt.x, pt.y, (ptRadius * 1.8) + outlineOffset, [0, 0, 0, 1.0], proj);
                    this.drawPoint(pt.x, pt.y, ptRadius * 1.8, [0.0, 0.5, 1.0, 1.0], proj);
                    this.drawPoint(pt.x, pt.y, ptRadius * 0.8, [1.0, 1.0, 1.0, 1.0], proj);
                } else if (isHovered) {
                    this.drawPoint(pt.x, pt.y, (ptRadius * 1.6) + outlineOffset, [0, 0, 0, 0.5], proj);
                    this.drawPoint(pt.x, pt.y, ptRadius * 1.6, [1, 1, 1, 0.6], proj);
                }
            }
        }

        const ds = editors.shapeDraftState;
        if (ds && ds.points?.length > 0) {
            const m = toWorld(ds.mouseLocal.x, ds.mouseLocal.y);
            const draftPts = ds.points.map(id => pointMap.get(id)).filter(Boolean);
            const ghostStrokeCol = [0, 0.8, 1, 0.6];

            if (ds.tool === 'segment' || ds.tool === 'polygon') {
                const worldVerts = draftPts.map(p => toWorld(p.x, p.y));
                
                if (worldVerts.length >= 2) {
                    this._strokePolyline(worldVerts, ghostStrokeCol, 2, proj, false);
                }

                const lastPt = worldVerts[worldVerts.length - 1];
                this.drawLine(lastPt.x, lastPt.y, m.x, m.y, ghostStrokeCol, 2, proj);

                if (ds.tool === 'polygon' && draftPts.length >= 2) {
                    const firstPt = worldVerts[0];
                    this.drawLine(firstPt.x, firstPt.y, m.x, m.y, ghostStrokeCol, 2, proj);

                    const fillVerts = [...worldVerts, m];
                    this._fillConvexPolygon(fillVerts, [1, 1, 1, 0.3]);
                }
            }
            else if (ds.tool === 'line' && draftPts.length === 1) {
                const pt = toWorld(draftPts[0].x, draftPts[0].y);
                const len = Math.hypot(m.x - pt.x, m.y - pt.y);
                if (len > 0) {
                    const nx = (m.x - pt.x) / len * 100000;
                    const ny = (m.y - pt.y) / len * 100000;
                    this.drawLine(pt.x - nx, pt.y - ny, pt.x + nx, pt.y + ny, ghostStrokeCol, 2, proj);
                }
            } 
            else if (ds.tool === 'circle' && draftPts.length === 1) {
                const pt = toWorld(draftPts[0].x, draftPts[0].y);
                const r = Math.hypot(m.x - pt.x, m.y - pt.y);
                this._pushSDFQuad(pt.x, pt.y, r, r, [0, 1, 0, 0.2], [0, 0.8, 0, 0.8], 2, 1, 0, 1, proj);
            }
        }

        if (editors.shapeMarquee) {
            const mStart = toWorld(editors.shapeMarquee.start.x, editors.shapeMarquee.start.y);
            const mEnd = toWorld(editors.shapeMarquee.end.x, editors.shapeMarquee.end.y);
            const minX = Math.min(mStart.x, mEnd.x), maxX = Math.max(mStart.x, mEnd.x);
            const minY = Math.min(mStart.y, mEnd.y), maxY = Math.max(mStart.y, mEnd.y);

            const box = [{x: minX, y: minY}, {x: maxX, y: minY}, {x: maxX, y: maxY}, {x: minX, y: maxY}];
            this._fillConvexPolygon(box, [0, 0.5, 1, 0.15]);
            this._strokePolyline(box, [0, 0.5, 1, 0.8], 2, proj, true);
        }
    }

    flush() {
        const gl = this.gl;
        if (this.index > 0) {
            this.cache.useProgram(this.program);
            this.cache.bindVAO(this.vao);
            gl.uniformMatrix4fv(this.uProjection, false, this.currentProjection);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.index));
            gl.drawArrays(gl.TRIANGLES, 0, this.index / this.floatsPerVert);
            this.index = 0;
        }
    }
}
__exports.default = ShapeRenderer;
};
// === Module: Renderer/Entity/TextRenderer.js ===
__reg.m["Renderer/Entity/TextRenderer.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("Util/Mat4.js"); const Mat4 = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Util/FontMath.js"); const FontMath = __imp_1.default !== undefined ? __imp_1.default : __imp_1;

const _shared = new WeakMap();

function getShared(gl) {
    let s = _shared.get(gl);
    if (s) return s;

    const isWebGL2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
    const hasDeriv = isWebGL2 || (gl.getExtension && !!gl.getExtension("OES_standard_derivatives"));

    const vs = isWebGL2 ? `#version 300 es
        layout(location=0) in vec2 aPos;
        layout(location=1) in vec2 aUV;
        layout(location=2) in vec4 aColor;
        uniform mat4 uProjection;
        out vec2 vUV; out vec4 vColor;
        void main() { vUV = aUV; vColor = aColor; gl_Position = uProjection * vec4(aPos, 0.0, 1.0); }
    ` : `
        attribute vec2 aPos; attribute vec2 aUV; attribute vec4 aColor;
        uniform mat4 uProjection;
        varying vec2 vUV; varying vec4 vColor;
        void main() { vUV = aUV; vColor = aColor; gl_Position = uProjection * vec4(aPos, 0.0, 1.0); }
    `;

    const fs = isWebGL2 ? `#version 300 es
        precision mediump float;
        in vec2 vUV; in vec4 vColor; out vec4 outColor;
        uniform sampler2D uTex; 
        uniform float uOutlineWidth;
        uniform vec4 uOutlineColor;
        
        uniform float uBias;
        uniform float uSmoothing;

        float median3(vec3 v) { return max(min(v.r, v.g), min(max(v.r, v.g), v.b)); }
        
        void main() {
            vec3 msdf = texture(uTex, vUV).rgb;
            
            float sd = median3(msdf) + uBias; 
            float dist = sd - 0.5;
            
            float fw = fwidth(dist) * (uSmoothing * 2.0); 
            float alpha = smoothstep(-fw, fw, dist);
            
            vec4 finalColor = vec4(vColor.rgb, vColor.a * alpha);

            if (uOutlineWidth > 0.0) {
                float outlineDist = sd - (0.5 - uOutlineWidth * 0.5);
                float outlineAlpha = smoothstep(-fw, fw, outlineDist);
                vec4 outlineRGBA = vec4(uOutlineColor.rgb, uOutlineColor.a * outlineAlpha * vColor.a);
                
                finalColor = mix(outlineRGBA, finalColor, alpha);
            }
            
            if (finalColor.a < 0.001) discard; 
            outColor = finalColor;
        }
    ` : `
        precision mediump float;
        varying vec2 vUV; varying vec4 vColor;
        uniform sampler2D uTex; 
        uniform float uOutlineWidth;
        uniform vec4 uOutlineColor;
        
        uniform float uBias;
        uniform float uSmoothing;

        float median3(vec3 v) { return max(min(v.r, v.g), min(max(v.r, v.g), v.b)); }
        ${hasDeriv ? "#extension GL_OES_standard_derivatives : enable" : ""}
        
        void main() {
            vec3 msdf = texture2D(uTex, vUV).rgb;
            float sd = median3(msdf) + uBias; 
            
            float dist = sd - 0.5;
            float fw = ${hasDeriv ? "fwidth(dist) * (uSmoothing * 2.0)" : "(0.04 * (uSmoothing * 2.0))"}; 
            float alpha = smoothstep(-fw, fw, dist);
            
            vec4 finalColor = vec4(vColor.rgb, vColor.a * alpha);

            if (uOutlineWidth > 0.0) {
                float outlineDist = sd - (0.5 - uOutlineWidth * 0.5);
                float outlineAlpha = smoothstep(-fw, fw, outlineDist);
                vec4 outlineRGBA = vec4(uOutlineColor.rgb, uOutlineColor.a * outlineAlpha * vColor.a);
                
                finalColor = mix(outlineRGBA, finalColor, alpha);
            }

            if (finalColor.a < 0.001) discard;
            gl_FragColor = finalColor;
        }
    `;

    const compile = (t, src) => {
        const sh = gl.createShader(t);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            console.error("[Shader Error]:", gl.getShaderInfoLog(sh));
        }
        return sh;
    };

    const vsObj = compile(gl.VERTEX_SHADER, vs);
    const fsObj = compile(gl.FRAGMENT_SHADER, fs);
    const program = gl.createProgram();
    gl.attachShader(program, vsObj);
    gl.attachShader(program, fsObj);

    if (!isWebGL2) {
        gl.bindAttribLocation(program, 0, "aPos");
        gl.bindAttribLocation(program, 1, "aUV");
        gl.bindAttribLocation(program, 2, "aColor");
    }
    gl.linkProgram(program);

    s = {
        gl, isWebGL2, program,
        uProjection: gl.getUniformLocation(program, "uProjection"),
        uTex: gl.getUniformLocation(program, "uTex"),
        uBias: gl.getUniformLocation(program, "uBias"),
        uSmoothing: gl.getUniformLocation(program, "uSmoothing"),
        uOutlineWidth: gl.getUniformLocation(program, "uOutlineWidth"),
        uOutlineColor: gl.getUniformLocation(program, "uOutlineColor")
    };
    
    _shared.set(gl, s);
    return s;
}

class TextRenderer {
    constructor(ctx, cache) {
        this.ctx = ctx;
        this.gl = ctx.gl;
        this.cache = cache;
        this.s = getShared(this.gl);

        this.maxGlyphs = 2048;
        this.maxGlyphsLimit = 16384;
        this.verticesPerGlyph = 4;
        this.indicesPerGlyph = 6;
        this.floatsPerVertex = 8; 
        this.floatsPerGlyph = this.verticesPerGlyph * this.floatsPerVertex; 

        this.bufferData = new Float32Array(this.maxGlyphs * this.floatsPerGlyph);
        this.bufferIndex = 0;

        this.currentTexture = null;
        this.currentProjection = null;
        
        this._lastBias = 0;
        this._lastSmoothing = 0.5;
        this._lastOutlineWidth = 0.0;
        this._lastOutlineColor = [0,0,0,1];

        this.vbo = this.gl.createBuffer();
        this.ibo = this.gl.createBuffer();
        this.vao = this.ctx.createVAO();

        this._initVAO();
    }

    _buildQuadIndices(quadCount) {
        const indices = new Uint16Array(quadCount * this.indicesPerGlyph);
        for (let q = 0; q < quadCount; q++) {
            const vi = q * 4;
            const ii = q * 6;
            indices[ii]     = vi;
            indices[ii + 1] = vi + 1;
            indices[ii + 2] = vi + 2;
            indices[ii + 3] = vi + 1;
            indices[ii + 4] = vi + 3;
            indices[ii + 5] = vi + 2;
        }
        return indices;
    }

    _initVAO() {
        const gl = this.gl;
        const stride = this.floatsPerVertex * 4;
        this.cache.bindVAO(this.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, this.bufferData, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._buildQuadIndices(this.maxGlyphs), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0); 
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8); 
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16); 
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        this.cache.bindVAO(null);
    }

    _ensureGlyphCapacity(currentIndex) {
        if (currentIndex + this.floatsPerGlyph <= this.bufferData.length) return currentIndex;
        if (this.maxGlyphs < this.maxGlyphsLimit) {
            const nextMax = Math.min(this.maxGlyphsLimit, this.maxGlyphs * 2);
            const nextBuffer = new Float32Array(nextMax * this.floatsPerGlyph);
            nextBuffer.set(this.bufferData.subarray(0, currentIndex));
            this.bufferData = nextBuffer;
            this.maxGlyphs = nextMax;

            const gl = this.gl;
            this.cache.bindVAO(this.vao);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
            gl.bufferData(gl.ARRAY_BUFFER, this.bufferData.byteLength, gl.DYNAMIC_DRAW);
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._buildQuadIndices(this.maxGlyphs), gl.STATIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER, null);
            this.cache.bindVAO(null);
            return currentIndex;
        }
        this.bufferIndex = currentIndex;
        this.flush();
        return 0;
    }

    drawText(font, str, x, y, w, h, size, color, projection, rot = 0, sx = 1, sy = 1, px = 0, py = 0, alpha = 1, flipX = false, flipY = false, options = {}) {
        if (!font || !font.glTexture || !str || str.trim() === "") return;

        const smoothing = options.smoothing ?? 0.5;
        const bias = options.bias ?? 0;
        const outWidth = options.outlineWidth ?? 0;
        const outCol = options.outlineColor ?? [0,0,0,1];
        
        if (this._lastBias !== bias || this._lastSmoothing !== smoothing || this._lastOutlineWidth !== outWidth || 
            this._lastOutlineColor[0] !== outCol[0] || this._lastOutlineColor[1] !== outCol[1] || 
            this._lastOutlineColor[2] !== outCol[2] || this._lastOutlineColor[3] !== outCol[3]) {
            this.flush();
            this._lastBias = bias;
            this._lastSmoothing = smoothing;
            this._lastOutlineWidth = outWidth;
            this._lastOutlineColor = outCol;
        }

        const measurement = options.measurement || FontMath.measureText(font, str, size, options);
        
        const nativeW = measurement.boundsWidth;
        const nativeH = measurement.boundsHeight;
        
        const offsetY = measurement.yMin;
        const targetW = w || nativeW;
        const targetH = h || nativeH;
        
        const safeRot = (typeof rot === 'number' && !isNaN(rot)) ? rot : 0;
        const c = Math.cos(safeRot), s = Math.sin(safeRot);
        const safeSX = (typeof sx === 'number' && !isNaN(sx)) ? sx : 1;
        const safeSY = (typeof sy === 'number' && !isNaN(sy)) ? sy : 1;
        const finalSX = flipX ? -safeSX : safeSX;
        const finalSY = flipY ? -safeSY : safeSY;

        const safePX = (typeof px === 'number' && !isNaN(px)) ? px : 0;
        const safePY = (typeof py === 'number' && !isNaN(py)) ? py : 0;
        const pivotOffsetX = -safePX * targetW * finalSX;
        const pivotOffsetY = -safePY * targetH * finalSY;
        
        if (this.currentTexture !== font.glTexture) {
            this.flush();
            this.currentTexture = font.glTexture;
        }
        if (projection !== this.currentProjection) {
            this.flush();
            this.currentProjection = projection;
        }

        const renderStringVertices = (textColor, textAlpha, shadowOx = 0, shadowOy = 0) => {
            let d = this.bufferData;
            let i = this.bufferIndex;
            const scale = size / font.info.size;
            const lSpacing = (options.letterSpacing || 0) * scale;
            
            const alignLine = options.alignLine || options.alignV || options.verticalAlign || "top";
            let verticalOffset = 0;
            if (alignLine === "mid" || alignLine === "center" || alignLine === "middle") {
                verticalOffset = Math.max(0, (targetH - nativeH) / 2);
            } else if (alignLine === "bottom") {
                verticalOffset = Math.max(0, targetH - nativeH);
            }
            let cy = verticalOffset;

            const r = textColor[0];
            const g = textColor[1];
            const b = textColor[2];
            const a = textAlpha;

            const texW = font.common?.texW || 512;
            const texH = font.common?.texH || 512;
            const invTexW = 1 / texW;
            const invTexH = 1 / texH;

            const lines = measurement.lines;
            const lineWidths = measurement.lineWidths;
            const wordCounts = measurement.wordCounts;
            const numLines = lines.length;

            for (let lineIdx = 0; lineIdx < numLines; lineIdx++) {
                const line = lines[lineIdx];
                let cx = 0;

                let alignOffsetX = 0;
                let justifySpaceAdd = 0;

                if (options.align === "center") {
                    alignOffsetX = (targetW - lineWidths[lineIdx]) / 2;
                } else if (options.align === "right") {
                    alignOffsetX = targetW - lineWidths[lineIdx];
                } else if (options.align === "justify") {
                    if (lineIdx < numLines - 1) {
                        const spaces = wordCounts[lineIdx];
                        if (spaces > 0) {
                            const extraSpace = targetW - lineWidths[lineIdx];
                            justifySpaceAdd = extraSpace / spaces;
                        }
                    }
                }

                const baseOffsetX = (options.align === "center" || options.align === "right" || Number(options.width) > 0 || Number(options.maxWidth) > 0)
                    ? 0
                    : (Number.isFinite(measurement.xMin) ? measurement.xMin : 0);

                const lineLen = line.length;
                for (let charIdx = 0; charIdx < lineLen; charIdx++) {
                    const ch = line[charIdx];
                    
                    if (ch === ' ' && options.align === "justify") {
                        cx += justifySpaceAdd;
                    }

                    const gdat = font.chars[ch.charCodeAt(0)];
                    if (!gdat) continue;

                    // Ensure capacity for 4 vertices (32 floats)
                    if (i + 32 > d.length) {
                        i = this._ensureGlyphCapacity(i);
                        d = this.bufferData;
                    }

                    const x0 = cx + gdat.ox * scale + alignOffsetX - baseOffsetX;
                    const y0 = cy + gdat.oy * scale - offsetY;
                    const x1 = x0 + gdat.w * scale;
                    const y1 = y0 + gdat.h * scale;

                    const fx0 = x0 * finalSX + pivotOffsetX;
                    const fx1 = x1 * finalSX + pivotOffsetX;
                    const fy0 = y0 * finalSY + pivotOffsetY;
                    const fy1 = y1 * finalSY + pivotOffsetY;

                    const tlX = x + (fx0 * c - fy0 * s) + shadowOx;
                    const tlY = y + (fx0 * s + fy0 * c) + shadowOy;

                    const trX = x + (fx1 * c - fy0 * s) + shadowOx;
                    const trY = y + (fx1 * s + fy0 * c) + shadowOy;

                    const blX = x + (fx0 * c - fy1 * s) + shadowOx;
                    const blY = y + (fx0 * s + fy1 * c) + shadowOy;

                    const brX = x + (fx1 * c - fy1 * s) + shadowOx;
                    const brY = y + (fx1 * s + fy1 * c) + shadowOy;

                    const u0 = gdat.x * invTexW, v0 = gdat.y * invTexH;
                    const u1 = (gdat.x + gdat.w) * invTexW, v1 = (gdat.y + gdat.h) * invTexH;

                    // Indexed quad: TL, TR, BL, BR
                    d[i++] = tlX; d[i++] = tlY; d[i++] = u0; d[i++] = v0; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a;
                    d[i++] = trX; d[i++] = trY; d[i++] = u1; d[i++] = v0; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a;
                    d[i++] = blX; d[i++] = blY; d[i++] = u0; d[i++] = v1; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a;
                    d[i++] = brX; d[i++] = brY; d[i++] = u1; d[i++] = v1; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = a;

                    cx += (gdat.adv * scale) + lSpacing;
                }
                cy += measurement.lineH;
            }
            this.bufferIndex = i;
        };

        if (options.shadowEnabled && options.shadowColor) {
            const shCol = options.shadowColor;
            const shAlpha = (options.shadowOpacity ?? 0.5) * alpha;
            const shOffX = options.shadowOffset?.x || 0;
            const shOffY = options.shadowOffset?.y || 0;
            const shBlur = options.shadowBlur ?? 0.5; 
            
            this.flush();
            
            const originalOutlineWidth = this._lastOutlineWidth;
            const originalSmoothing = this._lastSmoothing;

            this._lastOutlineWidth = 0; 
            this._lastSmoothing = shBlur > 0 ? shBlur : originalSmoothing; 
            
            renderStringVertices(shCol, shAlpha, shOffX, shOffY);
            this.flush(); 
            
            this._lastOutlineWidth = originalOutlineWidth;
            this._lastSmoothing = originalSmoothing;
        }

        const col = color || [1, 1, 1, 1];
        const alph = (col[3] ?? 1) * alpha;
        renderStringVertices(col, alph, 0, 0);
    }

    flush() {
        if (this.bufferIndex === 0) return;
        const gl = this.gl; const s = this.s;

        this.cache.useProgram(s.program);
        this.cache.bindVAO(this.vao);
        this.cache.bindTexture(this.currentTexture);

        gl.uniformMatrix4fv(s.uProjection, false, this.currentProjection);
        gl.uniform1f(s.uBias, this._lastBias);
        gl.uniform1f(s.uSmoothing, this._lastSmoothing);
        gl.uniform1f(s.uOutlineWidth, this._lastOutlineWidth);
        gl.uniform4fv(s.uOutlineColor, this._lastOutlineColor);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.bufferData.subarray(0, this.bufferIndex));
        
        const glyphCount = this.bufferIndex / this.floatsPerGlyph;
        if (typeof gl.drawElements === "function" && this.ibo) {
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
            gl.drawElements(gl.TRIANGLES, glyphCount * this.indicesPerGlyph, gl.UNSIGNED_SHORT, 0);
        } else {
            gl.drawArrays(gl.TRIANGLES, 0, this.bufferIndex / this.floatsPerVertex);
        }
        
        this.bufferIndex = 0;
    }
}
__exports.default = TextRenderer;
};
// === Module: Renderer/Graphic/GLAudioResource.js ===
__reg.m["Renderer/Graphic/GLAudioResource.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("Util/opfsHelper.js"); const OPFSHelper = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Util/LupisPackageHelper.js"); const LupisPackageHelper = __imp_1.default !== undefined ? __imp_1.default : __imp_1;

let __audioID = 1;

class GLAudioResource {
  constructor(audioContext) {
    this.audioContext = audioContext;
  }

  async _getOpfsAudioBuffer(projectId, fileName) {
    try {
      const arrayBuffer = await OPFSHelper.readAsArrayBuffer(projectId, fileName);
      return await this.audioContext.decodeAudioData(arrayBuffer);
    } catch (err) {
      console.error(`[GLAudioResource] Error decoding OPFS audio (${fileName}):`, err);
      return null;
    }
  }

  async loadAudioFromAsset(asset, opfsConfig) {
    let audioBuffer = null;
    let resolvedSrc = '';

    const ext = asset.meta?.extension || '';

    if (asset.fileKey && (ext || asset.meta?.lupisDataFile)) {
      const rawFileName = `${asset.fileKey}${ext}`;
      const protectedFileName = asset.meta?.lupisDataFile || `${asset.fileKey}.lupisdata`;

      if (typeof opfsConfig === 'object' && opfsConfig !== null && opfsConfig.projectId) {
        audioBuffer = await this._getOpfsAudioBuffer(opfsConfig.projectId, rawFileName);
        resolvedSrc = `opfs://projects/${opfsConfig.projectId}/${rawFileName}`;
      } 
      else if (typeof opfsConfig === 'string' && opfsConfig.length > 0) {
        const cleanBaseURL = LupisPackageHelper.resolveAssetBaseUrl(opfsConfig);
        const targetFile = (asset.meta?.protected || asset.meta?.lupisDataFile) ? protectedFileName : rawFileName;

        resolvedSrc = (asset.fileUrl && (asset.fileUrl.startsWith('http') || asset.fileUrl.startsWith('/')) && !asset.meta?.protected)
          ? asset.fileUrl
          : `${cleanBaseURL}/assets/${targetFile}`;

        audioBuffer = await this._loadAudio(resolvedSrc, `${cleanBaseURL}/assets/${protectedFileName}`);
      } 
      else {
        resolvedSrc = asset.fileUrl || rawFileName;
        audioBuffer = await this._loadAudio(resolvedSrc);
      }
    } else if (asset.fileUrl) {
      resolvedSrc = asset.fileUrl;
      audioBuffer = await this._loadAudio(resolvedSrc);
    }

    return {
      id: __audioID++,
      assetId: asset.id,
      type: "audio_buffer",
      buffer: audioBuffer,
      src: resolvedSrc,
      duration: audioBuffer ? audioBuffer.duration : (asset.meta?.duration || 0)
    };
  }

  async _loadAudio(url, fallbackProtectedUrl = null) {
    try {
      if (url.startsWith('opfs://')) {
        const parsed = OPFSHelper.parseOpfsUrl(url);
        if (parsed) {
          return await this._getOpfsAudioBuffer(parsed.projectId, parsed.fileName);
        }
      }

      let decodedBuffer;
      try {
        decodedBuffer = await LupisPackageHelper.fetchBuffer(url);
      } catch (fetchErr) {
        if (fallbackProtectedUrl && fallbackProtectedUrl !== url) {
          decodedBuffer = await LupisPackageHelper.fetchBuffer(fallbackProtectedUrl);
        } else {
          throw fetchErr;
        }
      }

      return await this.audioContext.decodeAudioData(decodedBuffer);
    } catch (error) {
      console.error(`[GLAudioResource] Failed to load/decode audio: ${url}`, error);
      return null;
    }
  }

  async load(url, config = {}) {
    const audioBuffer = await this._loadAudio(url);
    return {
      id: __audioID++,
      type: "audio_buffer",
      buffer: audioBuffer,
      src: url,
      duration: audioBuffer ? audioBuffer.duration : 0
    };
  }
}

__exports.default = GLAudioResource;
};
// === Module: Renderer/Graphic/GLContext.js ===
__reg.m["Renderer/Graphic/GLContext.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("Core/Config.js"); const Config = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const { POWER_PREFERENCES } = __require("Schema/resourceSettings.js");

class GLContext {
    constructor(canvas, options = {}) {
        const isRuntime = Config.ENGINE_MODE === "runtime";
        const defaultPowerPref = isRuntime ? "default" : "high-performance";
        const powerPreference = POWER_PREFERENCES.includes(options.powerPreference)
            ? options.powerPreference
            : defaultPowerPref;

        const opts = {
            alpha: false,
            antialias: false,
            depth: false,
            stencil: false,
            preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
            powerPreference
        };

        let gl = canvas.getContext("webgl2", opts);
        this.isWebGL2 = true;

        if (!gl) {
            console.warn("[GLContext] WebGL2 not available → fallback WebGL1");
            gl = canvas.getContext("webgl", opts);
            this.isWebGL2 = false;
        }

        if (!gl) throw new Error("WebGL is not supported.");

        this.canvas = canvas;
        this.gl = gl;
        this.options = opts;
        this.isContextLost = false;

        this.vaoExt = null;
        if (!this.isWebGL2) {
            this.vaoExt = gl.getExtension("OES_vertex_array_object")
                || gl.getExtension("MOZ_OES_vertex_array_object")
                || gl.getExtension("WEBKIT_OES_vertex_array_object");
        }

        this.createVAO = () => {
            return this.isWebGL2
                ? gl.createVertexArray()
                : this.vaoExt?.createVertexArrayOES() ?? null;
        };

        this.bindVAO = (vao) => {
            if (this.isWebGL2) gl.bindVertexArray(vao);
            else if (this.vaoExt) this.vaoExt.bindVertexArrayOES(vao);
        };

        this._onContextLost = (e) => {
            if (e && typeof e.preventDefault === "function") e.preventDefault();
            this.isContextLost = true;
            if (typeof options.onContextLost === "function") {
                options.onContextLost(e);
            }
        };

        this._onContextRestored = (e) => {
            this.isContextLost = false;
            this.initState();
            if (typeof options.onContextRestored === "function") {
                options.onContextRestored(e);
            }
        };

        if (canvas && typeof canvas.addEventListener === "function") {
            canvas.addEventListener("webglcontextlost", this._onContextLost, false);
            canvas.addEventListener("webglcontextrestored", this._onContextRestored, false);
        }

        this.initState();
    }

    initState() {
        const gl = this.gl;
        if (!gl) return;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.DITHER);
    }

    destroy() {
        if (this.canvas && typeof this.canvas.removeEventListener === "function") {
            this.canvas.removeEventListener("webglcontextlost", this._onContextLost, false);
            this.canvas.removeEventListener("webglcontextrestored", this._onContextRestored, false);
        }
        this.canvas = null;
    }
}

__exports.default = GLContext;
};
// === Module: Renderer/Graphic/GLFontResource.js ===
__reg.m["Renderer/Graphic/GLFontResource.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("Util/opfsHelper.js"); const OPFSHelper = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Util/LupisPackageHelper.js"); const LupisPackageHelper = __imp_1.default !== undefined ? __imp_1.default : __imp_1;

class GLFontResource {
  constructor(gl) {
    this.gl = gl;
  }

  async _getOpfsFontFile(projectId, fileName, isText = false) {
    if (isText) {
      return await OPFSHelper.readAsText(projectId, fileName);
    }
    return await OPFSHelper.createBlobUrl(projectId, fileName);
  }

  async loadFontFromAsset(asset, opfsConfig, isSystemDefault = false) {
    let xmlText = '';
    let textureBlobUrl = null;
    let xmlUrl = '';
    let texUrl = '';

    try {
      if (isSystemDefault) {
        xmlUrl = asset.fileUrl;
        texUrl = asset.meta?.textureUrl;

        const [xmlRes, img] = await Promise.all([
          fetch(xmlUrl),
          this._loadImage(texUrl)
        ]);
        if (!xmlRes.ok) throw new Error(`Failed to fetch XML: ${xmlUrl}`);
        xmlText = await xmlRes.text();

        const fontData = this._parseFontXML(xmlText);
        const glTexture = this._uploadFontTexture(img);

        return {
          id: asset.id,
          fileurl: xmlUrl,
          textureurl: texUrl,
          glTexture: glTexture,
          chars: fontData.chars,
          common: fontData.common,
          info: fontData.info,
          ready: true
        };
      }

      if (asset.fileKey) {
        const xmlFileName = `${asset.fileKey}.fnt`;
        const texFileName = `${asset.fileKey}.png`;
        const protectedXmlName = asset.meta?.fntLupisData || `${asset.fileKey}_fnt.lupisdata`;
        const protectedTexName = asset.meta?.texLupisData || `${asset.fileKey}_tex.lupisdata`;

        if (typeof opfsConfig === 'object' && opfsConfig !== null && opfsConfig.projectId) {
          const [fetchedXmlText, blobUrl] = await Promise.all([
            this._getOpfsFontFile(opfsConfig.projectId, xmlFileName, true),
            this._getOpfsFontFile(opfsConfig.projectId, texFileName, false)
          ]);

          xmlText = fetchedXmlText;
          textureBlobUrl = blobUrl;
          xmlUrl = xmlFileName;
          texUrl = texFileName;

          const img = await this._loadImage(textureBlobUrl);
          const fontData = this._parseFontXML(xmlText);
          const glTexture = this._uploadFontTexture(img);

          return {
            id: asset.id,
            fileurl: xmlUrl,
            textureurl: texUrl,
            glTexture: glTexture,
            chars: fontData.chars,
            common: fontData.common,
            info: fontData.info,
            ready: true
          };
        } 
        else if (typeof opfsConfig === 'string' && opfsConfig.length > 0) {
          const cleanBaseURL = LupisPackageHelper.resolveAssetBaseUrl(opfsConfig);
          const isProtected = Boolean(asset.meta?.protected || asset.meta?.fntLupisData || asset.meta?.texLupisData);

          if (!isProtected && asset.fileUrl && (asset.fileUrl.startsWith('http') || asset.fileUrl.startsWith('/'))) {
            xmlUrl = asset.fileUrl;
            texUrl = asset.meta?.textureUrl || `${cleanBaseURL}/assets/${texFileName}`;
          } else {
            xmlUrl = `${cleanBaseURL}/assets/${isProtected ? protectedXmlName : xmlFileName}`;
            texUrl = `${cleanBaseURL}/assets/${isProtected ? protectedTexName : texFileName}`;
          }

          try {
            const [fetchedText, decodedTexBlobUrl] = await Promise.all([
              LupisPackageHelper.fetchText(xmlUrl),
              LupisPackageHelper.createDecodedBlobUrl(texUrl, 'image/png')
            ]);
            xmlText = fetchedText;
            textureBlobUrl = decodedTexBlobUrl;
          } catch {
            const fallbackXmlUrl = `${cleanBaseURL}/assets/${protectedXmlName}`;
            const fallbackTexUrl = `${cleanBaseURL}/assets/${protectedTexName}`;
            const [fetchedText, decodedTexBlobUrl] = await Promise.all([
              LupisPackageHelper.fetchText(fallbackXmlUrl),
              LupisPackageHelper.createDecodedBlobUrl(fallbackTexUrl, 'image/png')
            ]);
            xmlText = fetchedText;
            textureBlobUrl = decodedTexBlobUrl;
          }

          const img = await this._loadImage(textureBlobUrl);
          const fontData = this._parseFontXML(xmlText);
          const glTexture = this._uploadFontTexture(img);

          return {
            id: asset.id,
            fileurl: xmlUrl,
            textureurl: texUrl,
            glTexture: glTexture,
            chars: fontData.chars,
            common: fontData.common,
            info: fontData.info,
            ready: true
          };
        } 
        else {
          xmlUrl = asset.fileUrl || xmlFileName;
          texUrl = asset.meta?.textureUrl || texFileName;
        }
      } else {
        xmlUrl = asset.fileUrl || '';
        texUrl = asset.meta?.textureUrl || '';
      }

      const [fetchedText, decodedTexBlobUrl] = await Promise.all([
        LupisPackageHelper.fetchText(xmlUrl),
        texUrl.startsWith('blob:') || texUrl.startsWith('data:')
          ? Promise.resolve(texUrl)
          : LupisPackageHelper.createDecodedBlobUrl(texUrl, 'image/png')
      ]);

      xmlText = fetchedText;
      if (decodedTexBlobUrl !== texUrl) {
        textureBlobUrl = decodedTexBlobUrl;
      }

      const img = await this._loadImage(decodedTexBlobUrl);
      const fontData = this._parseFontXML(xmlText);
      const glTexture = this._uploadFontTexture(img);

      return {
        id: asset.id,
        fileurl: xmlUrl,
        textureurl: texUrl,
        glTexture: glTexture,
        chars: fontData.chars,
        common: fontData.common,
        info: fontData.info,
        ready: true
      };

    } finally {
      if (textureBlobUrl) {
        URL.revokeObjectURL(textureBlobUrl);
      }
    }
  }

  _loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!url.startsWith('blob:') && !url.startsWith('data:')) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load font image: ${url}`));
      img.src = url;
    });
  }

  _uploadFontTexture(img) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindTexture(gl.TEXTURE_2D, null);
    return tex;
  }

  _parseFontXML(xmlStr) {
    const parser = new DOMParser();
    const xml = parser.parseFromString(xmlStr, "application/xml");

    const chars = {};
    xml.querySelectorAll("char").forEach(c => {
      chars[c.getAttribute("id")] = {
        x: +c.getAttribute("x"), y: +c.getAttribute("y"),
        w: +c.getAttribute("width"), h: +c.getAttribute("height"),
        ox: +c.getAttribute("xoffset"), oy: +c.getAttribute("yoffset"),
        adv: +c.getAttribute("xadvance")
      };
    });

    const commonNode = xml.querySelector("common");
    const infoNode = xml.querySelector("info");
    const distNode = xml.querySelector("distanceField");
    const lineHeight = +commonNode.getAttribute("lineHeight");

    let stdYMin = Infinity;
    let stdYMax = -Infinity;
    const refString = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

    for (let i = 0; i < refString.length; i++) {
      const gdat = chars[refString.charCodeAt(i)];
      if (!gdat) continue;

      const y0 = gdat.oy;
      const y1 = gdat.oy + gdat.h;

      if (y0 < stdYMin) stdYMin = y0;
      if (y1 > stdYMax) stdYMax = y1;
    }

    if (stdYMin === Infinity) {
      stdYMin = 0;
      stdYMax = lineHeight;
    }

    return {
      chars,
      common: {
        texW: +commonNode.getAttribute("scaleW"),
        texH: +commonNode.getAttribute("scaleH"),
        base: +commonNode.getAttribute("base"),
        lineHeight: lineHeight,
        stdYMin: stdYMin,
        stdYMax: stdYMax,
        stdHeight: stdYMax - stdYMin,
        stdCenterY: (stdYMin + stdYMax) / 2
      },
      info: {
        size: Math.abs(+infoNode.getAttribute("size")),
        distanceRange: distNode ? +distNode.getAttribute("distanceRange") : 4
      }
    };
  }
}

__exports.default = GLFontResource;
};
// === Module: Renderer/Graphic/GLImageResource.js ===
__reg.m["Renderer/Graphic/GLImageResource.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("Util/opfsHelper.js"); const OPFSHelper = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Util/LupisPackageHelper.js"); const LupisPackageHelper = __imp_1.default !== undefined ? __imp_1.default : __imp_1;

let __textureID = 1;

class GLImageResource {
  constructor(gl, options = {}) {
    this.gl = gl;
    this.options = {
      textureScale: 1,
      maxTextureSize: 0,
      ...options
    };
  }

  setOptions(options = {}) {
    if (!options || typeof options !== 'object') return;
    if (options.textureScale !== undefined) {
      const scale = Number(options.textureScale);
      if (Number.isFinite(scale) && scale > 0 && scale <= 1) {
        this.options.textureScale = scale;
      }
    }
    if (options.maxTextureSize !== undefined) {
      const maxSize = Number(options.maxTextureSize);
      if (Number.isFinite(maxSize) && maxSize >= 0) {
        this.options.maxTextureSize = Math.floor(maxSize);
      }
    }
  }

  async _getOpfsBlobUrl(projectId, fileName) {
    return await OPFSHelper.createBlobUrl(projectId, fileName);
  }

  async loadTextureFromAsset(asset, opfsConfig) {
    let objectUrl = null;
    let srcForImage = '';

    const ext = asset.meta?.extension || '';
    const isOpfsMode = typeof opfsConfig === 'object' && opfsConfig !== null && opfsConfig.projectId;

    if (asset.fileKey && (ext || asset.meta?.lupisDataFile)) {
      const rawFileName = `${asset.fileKey}${ext}`;
      const protectedFileName = asset.meta?.lupisDataFile || `${asset.fileKey}.lupisdata`;

      if (isOpfsMode) {
        objectUrl = await this._getOpfsBlobUrl(opfsConfig.projectId, rawFileName);
        srcForImage = objectUrl;
      } else if (typeof opfsConfig === 'string' && opfsConfig.length > 0) {
        const cleanBaseURL = LupisPackageHelper.resolveAssetBaseUrl(opfsConfig);
        const targetFile = (asset.meta?.protected || asset.meta?.lupisDataFile) ? protectedFileName : rawFileName;

        if (asset.fileUrl && (asset.fileUrl.startsWith('http') || asset.fileUrl.startsWith('/')) && !asset.meta?.protected) {
          srcForImage = asset.fileUrl;
        } else {
          srcForImage = `${cleanBaseURL}/assets/${targetFile}`;
        }
      } else {
        srcForImage = asset.fileUrl || rawFileName;
      }
    } else {
      srcForImage = asset.fileUrl || '';
    }

    try {
      if (!isOpfsMode && srcForImage && !srcForImage.startsWith('blob:') && !srcForImage.startsWith('data:')) {
        if (srcForImage.endsWith('.lupisdata') || asset.meta?.protected || LupisPackageHelper.hasVirtualArchive()) {
          objectUrl = await LupisPackageHelper.createDecodedBlobUrl(srcForImage);
          srcForImage = objectUrl;
        } else if (asset.fileKey && typeof opfsConfig === 'string' && opfsConfig.length > 0) {
          try {
            objectUrl = await LupisPackageHelper.createDecodedBlobUrl(srcForImage);
            srcForImage = objectUrl;
          } catch {
            const cleanBaseURL = LupisPackageHelper.resolveAssetBaseUrl(opfsConfig);
            const fallbackProtectedUrl = `${cleanBaseURL}/assets/${asset.fileKey}.lupisdata`;
            objectUrl = await LupisPackageHelper.createDecodedBlobUrl(fallbackProtectedUrl);
            srcForImage = objectUrl;
          }
        }
      }

      const img = await this._loadImage(srcForImage);
      const textureData = this._uploadToGPU(img);
      textureData.src = srcForImage;
      textureData.image = null;
      
      if (asset.meta?.dimensions) {
        if (!asset.meta.dimensions.w) asset.meta.dimensions.w = textureData.width;
        if (!asset.meta.dimensions.h) asset.meta.dimensions.h = textureData.height;
      }

      return textureData;
    } finally {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }

  async _loadImage(url) {
    if (typeof createImageBitmap === 'function' && typeof fetch === 'function' && (url.startsWith('blob:') || url.startsWith('data:'))) {
      try {
        const res = await fetch(url);
        const blob = await res.blob();
        return await createImageBitmap(blob);
      } catch {
        // Fallback to HTMLImageElement
      }
    }
    return new Promise((resolve, reject) => {
      const img = new Image();
      if (!url.startsWith('blob:') && !url.startsWith('data:')) {
        img.crossOrigin = "anonymous";
      }
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
      img.src = url;
    });
  }

  async load(url, config = {}) {
    let targetUrl = url;
    let isBlob = false;

    if (url.startsWith('opfs://')) {
      const parsed = OPFSHelper.parseOpfsUrl(url);
      if (parsed) {
        targetUrl = await OPFSHelper.createBlobUrl(parsed.projectId, parsed.fileName);
        isBlob = true;
      }
    } else if (url.endsWith('.lupisdata') || LupisPackageHelper.hasVirtualArchive()) {
      targetUrl = await LupisPackageHelper.createDecodedBlobUrl(url);
      isBlob = true;
    }

    try {
      const img = await this._loadImage(targetUrl);
      return this._uploadToGPU(img);
    } finally {
      if (isBlob) {
        URL.revokeObjectURL(targetUrl);
      }
    }
  }

  _uploadToGPU(image) {
    const gl = this.gl;
    let source = image;
    const logicalWidth = image.width;
    const logicalHeight = image.height;
    let texWidth = logicalWidth;
    let texHeight = logicalHeight;
    let isBitmap = typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap;

    const configuredScale = Number(this.options?.textureScale);
    const scaleFactor = Number.isFinite(configuredScale) && configuredScale > 0 && configuredScale <= 1
      ? configuredScale
      : 1;

    let targetW = Math.max(1, Math.round(logicalWidth * scaleFactor));
    let targetH = Math.max(1, Math.round(logicalHeight * scaleFactor));

    const glMaxTexSize = typeof gl.getParameter === "function" && gl.MAX_TEXTURE_SIZE
      ? gl.getParameter(gl.MAX_TEXTURE_SIZE)
      : 0;
    const configuredMax = Number(this.options?.maxTextureSize) || 0;
    const effectiveMax = configuredMax > 0
      ? (glMaxTexSize > 0 ? Math.min(glMaxTexSize, configuredMax) : configuredMax)
      : glMaxTexSize;

    const clampedByMax = effectiveMax > 0 && (targetW > effectiveMax || targetH > effectiveMax);
    if (clampedByMax) {
      const clampScale = Math.min(effectiveMax / targetW, effectiveMax / targetH);
      targetW = Math.max(1, Math.floor(targetW * clampScale));
      targetH = Math.max(1, Math.floor(targetH * clampScale));
    }

    if ((targetW !== logicalWidth || targetH !== logicalHeight) && typeof document !== "undefined") {
      const off = document.createElement("canvas");
      off.width = targetW;
      off.height = targetH;
      const ctx = off.getContext("2d");
      if (ctx) {
        ctx.drawImage(image, 0, 0, targetW, targetH);
        source = off;
        texWidth = targetW;
        texHeight = targetH;
      }
      if (clampedByMax) {
        console.warn(`[GLImageResource] Texture clamped to maxTextureSize (${effectiveMax}); uploaded as ${texWidth}x${texHeight} (logical ${logicalWidth}x${logicalHeight}).`);
      }
    }

    const tex = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindTexture(gl.TEXTURE_2D, null);

    // Release decoded pixel buffer from JS RAM after uploading to GPU VRAM
    if (isBitmap && typeof image.close === "function") {
      image.close();
    } else if (typeof HTMLImageElement !== "undefined" && image instanceof HTMLImageElement) {
      image.onload = null;
      image.onerror = null;
    }

    return {
      id: __textureID++,
      type: "gl",
      glTexture: tex,
      width: logicalWidth,
      height: logicalHeight,
      gpuWidth: texWidth,
      gpuHeight: texHeight,
      image: null
    };
  }

  disposeTexture(textureData) {
    if (!this.gl || !textureData?.glTexture) return;
    this.gl.deleteTexture(textureData.glTexture);
    textureData.glTexture = null;
  }
}

__exports.default = GLImageResource;
};
// === Module: Renderer/Graphic/GLStateCache.js ===
__reg.m["Renderer/Graphic/GLStateCache.js"] = function(__require, __exports, __module) {
class GLStateCache {
    constructor(gl, bindVAOFunc) {
        this.gl = gl;

        this._bindVAO = bindVAOFunc;

        this.currentProgram = null;
        this.currentTexture = null;
        this.currentVAO = null;
        this.activeTextureUnit = 0;
    }

    useProgram(program) {
        if (this.currentProgram !== program) {
            this.gl.useProgram(program);
            this.currentProgram = program;
        }
    }

    bindTexture(texture) {
        if (this.currentTexture !== texture) {
            this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
            this.currentTexture = texture;
        }
    }

    bindVAO(vao) {
        if (this.currentVAO !== vao) {
            this._bindVAO(vao);
            this.currentVAO = vao;
        }
    }

    reset() {
        this.currentProgram = null;
        this.currentTexture = null;
        this.currentVAO = null;
    }
}

__exports.default = GLStateCache;
};
// === Module: Renderer/Scene/RenderUtils.js ===
__reg.m["Renderer/Scene/RenderUtils.js"] = function(__require, __exports, __module) {
const { HexToVec4 } = __require("Util/HexToVec4.js");
const __imp_0 = __require("Core/Config.js"); const Config = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Util/FontMath.js"); const FontMath = __imp_1.default !== undefined ? __imp_1.default : __imp_1;

class RenderUtils {
    static _compareIds(idA, idB) {
        return idA < idB ? -1 : (idA > idB ? 1 : 0);
    }

    static getHierarchicalOrder(entities, layer = null) {
        if (!Array.isArray(entities) || entities.length === 0) return [];

        if (layer && !layer._orderDirty && layer._sortedEntities && layer._sortedEntitiesLen === entities.length) {
            return layer._sortedEntities;
        }

        const entityMap = new Map();
        const childrenMap = new Map();
        const rootEntities = [];

        for (let i = 0; i < entities.length; i++) {
            const e = entities[i];
            if (!e) continue;
            entityMap.set(String(e.id), e);
        }

        for (let i = 0; i < entities.length; i++) {
            const e = entities[i];
            if (!e) continue;
            const parentId = e.parentId ? String(e.parentId) : null;
            if (parentId && entityMap.has(parentId)) {
                let bucket = childrenMap.get(parentId);
                if (!bucket) {
                    bucket = [];
                    childrenMap.set(parentId, bucket);
                }
                bucket.push(e);
            } else {
                rootEntities.push(e);
            }
        }

        const compareSiblings = (a, b) => {
            const zA = a?.zIndex ?? 0;
            const zB = b?.zIndex ?? 0;
            if (zA !== zB) return zA - zB;

            const oA = a?.orderIndex ?? 0;
            const oB = b?.orderIndex ?? 0;
            if (oA !== oB) return oA - oB;

            const idA = String(a?.id || "");
            const idB = String(b?.id || "");
            return idA < idB ? -1 : (idA > idB ? 1 : 0);
        };

        rootEntities.sort(compareSiblings);

        const result = [];
        const visited = new Set();

        const traverse = (node) => {
            const nodeId = String(node.id);
            if (visited.has(nodeId)) return;
            visited.add(nodeId);

            const children = childrenMap.get(nodeId);
            if (children && children.length > 0) {
                children.sort(compareSiblings);
                const parentZ = node.zIndex ?? 0;
                const behindChildren = [];
                const frontChildren = [];

                for (let i = 0; i < children.length; i++) {
                    const child = children[i];
                    if ((child.zIndex ?? 0) < parentZ) {
                        behindChildren.push(child);
                    } else {
                        frontChildren.push(child);
                    }
                }

                for (let i = 0; i < behindChildren.length; i++) traverse(behindChildren[i]);
                result.push(node);
                for (let i = 0; i < frontChildren.length; i++) traverse(frontChildren[i]);
            } else {
                result.push(node);
            }
        };

        for (let i = 0; i < rootEntities.length; i++) {
            traverse(rootEntities[i]);
        }

        for (let i = 0; i < entities.length; i++) {
            const e = entities[i];
            if (e && !visited.has(String(e.id))) {
                result.push(e);
            }
        }

        if (layer) {
            layer._sortedEntities = result;
            layer._sortedEntitiesLen = entities.length;
            layer._orderDirty = false;
        }

        return result;
    }

    static sortItems(items) {
        if (!Array.isArray(items) || items.length === 0) return items;

        const hasHierarchy = items.some(item => item && item.parentId);
        if (hasHierarchy) {
            const sorted = this.getHierarchicalOrder(items);
            items.splice(0, items.length, ...sorted);
            return items;
        }

        return items.sort((a, b) => {
            const zA = Number(a?.zIndex ?? 0);
            const zB = Number(b?.zIndex ?? 0);
            if (zA !== zB) return zA - zB;

            const oA = Number(a?.orderIndex ?? 0);
            const oB = Number(b?.orderIndex ?? 0);
            if (oA !== oB) return oA - oB;

            const idA = String(a?.id || "");
            const idB = String(b?.id || "");
            return idA < idB ? -1 : (idA > idB ? 1 : 0);
        });
    }

    static beginFrameCache(world) {
        if (!world) return;
        world._frameId = ((world._frameId || 0) + 1) | 0;
        if (world._frameId === 0) world._frameId = 1;

        let layerMap = world._frameLayerMap;
        if (!layerMap) {
            layerMap = new Map();
            world._frameLayerMap = layerMap;
        } else {
            layerMap.clear();
        }

        const hasPermanentEntityMap = world.entityMap instanceof Map && Array.isArray(world.entities) && world.entityMap.size === world.entities.length;
        let entityMap = null;
        if (!hasPermanentEntityMap) {
            entityMap = world._frameEntityMap;
            if (!entityMap) {
                entityMap = new Map();
                world._frameEntityMap = entityMap;
            } else {
                entityMap.clear();
            }

            const worldEntities = world.entities;
            if (Array.isArray(worldEntities)) {
                for (let i = 0; i < worldEntities.length; i++) {
                    const e = worldEntities[i];
                    if (e && e.id !== undefined && e.id !== null) {
                        entityMap.set(String(e.id), e);
                    }
                }
            }
        }

        const worldLayers = world.layersWorld;
        if (Array.isArray(worldLayers)) {
            for (let i = 0; i < worldLayers.length; i++) {
                const layer = worldLayers[i];
                if (!layer) continue;
                if (layer.id !== undefined && layer.id !== null) {
                    layerMap.set(String(layer.id), layer);
                }
                if (entityMap && Array.isArray(layer.entities)) {
                    const ents = layer.entities;
                    for (let j = 0; j < ents.length; j++) {
                        const e = ents[j];
                        if (e && e.id !== undefined && e.id !== null) {
                            entityMap.set(String(e.id), e);
                        }
                    }
                }
            }
        }

        const uiLayers = world.layersUI;
        if (Array.isArray(uiLayers)) {
            for (let i = 0; i < uiLayers.length; i++) {
                const layer = uiLayers[i];
                if (!layer) continue;
                if (layer.id !== undefined && layer.id !== null) {
                    layerMap.set(String(layer.id), layer);
                }
                if (entityMap && Array.isArray(layer.entities)) {
                    const ents = layer.entities;
                    for (let j = 0; j < ents.length; j++) {
                        const e = ents[j];
                        if (e && e.id !== undefined && e.id !== null) {
                            entityMap.set(String(e.id), e);
                        }
                    }
                }
            }
        }

        world._usePermanentEntityMap = hasPermanentEntityMap;
        world._frameCacheActive = true;
    }

    static endFrameCache(world) {
        if (world) {
            world._frameCacheActive = false;
            world._usePermanentEntityMap = false;
        }
    }

    static _findLayerById(world, layerId) {
        if (!world || !layerId) return null;
        const targetId = String(layerId);
        if (world._frameCacheActive && world._frameLayerMap) {
            return world._frameLayerMap.get(targetId) || null;
        }
        const worldLayers = world.layersWorld;
        if (Array.isArray(worldLayers)) {
            for (let i = 0; i < worldLayers.length; i++) {
                if (worldLayers[i] && String(worldLayers[i].id) === targetId) return worldLayers[i];
            }
        }
        const uiLayers = world.layersUI;
        if (Array.isArray(uiLayers)) {
            for (let i = 0; i < uiLayers.length; i++) {
                if (uiLayers[i] && String(uiLayers[i].id) === targetId) return uiLayers[i];
            }
        }
        return null;
    }

    static findEntityById(world, id) {
        if (!id || !world) return null;
        const targetId = String(id);
        if (world._frameCacheActive) {
            if (world._usePermanentEntityMap && world.entityMap) {
                const mapped = world.entityMap.get(targetId);
                if (mapped) return mapped;
            }
            if (world._frameEntityMap) {
                return world._frameEntityMap.get(targetId) || null;
            }
        }
        if (world.entityMap instanceof Map && Array.isArray(world.entities) && world.entityMap.size === world.entities.length && world.entityMap.size > 0) {
            const mapped = world.entityMap.get(targetId);
            if (mapped) return mapped;
        }
        const worldEntities = world.entities;
        if (Array.isArray(worldEntities)) {
            for (let i = 0; i < worldEntities.length; i++) {
                const e = worldEntities[i];
                if (e && String(e.id) === targetId) return e;
            }
        }
        const worldLayers = world.layersWorld;
        if (Array.isArray(worldLayers)) {
            for (let i = 0; i < worldLayers.length; i++) {
                const ents = worldLayers[i]?.entities;
                if (!Array.isArray(ents)) continue;
                for (let j = 0; j < ents.length; j++) {
                    if (ents[j] && String(ents[j].id) === targetId) return ents[j];
                }
            }
        }
        const uiLayers = world.layersUI;
        if (Array.isArray(uiLayers)) {
            for (let i = 0; i < uiLayers.length; i++) {
                const ents = uiLayers[i]?.entities;
                if (!Array.isArray(ents)) continue;
                for (let j = 0; j < ents.length; j++) {
                    if (ents[j] && String(ents[j].id) === targetId) return ents[j];
                }
            }
        }
        return null;
    }

    static calculateAbsoluteTransform(e, world) {
        if (!e) return { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 0.5, pivotY: 0.5, width: 0, height: 0 };

        const frameId = world?._frameCacheActive ? world._frameId : 0;
        if (frameId && e._absTransformFrameId === frameId && e._absTransformCache) {
            return e._absTransformCache;
        }

        const comps = e.components;
        const isUI = Boolean(comps?.UITransform);
        const t = comps && (comps.UITransform || comps.Transform);
        const isTilemap = Boolean(comps?.Tilemap);
        const defaultPivotX = isTilemap ? 0 : 0.5;
        const defaultPivotY = isTilemap ? 0 : 0.5;

        let res;
        if (!t) {
            res = {
                x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1,
                pivotX: defaultPivotX, pivotY: defaultPivotY, width: 0, height: 0
            };
        } else {
            const localX = t.x || 0;
            const localY = t.y || 0;
            const localRot = t.rotation || 0;
            const localScaleX = t.scaleX ?? 1;
            const localScaleY = t.scaleY ?? 1;
            const pivotX = t.pivotX ?? defaultPivotX;
            const pivotY = t.pivotY ?? defaultPivotY;
            const width = t.width || 0;
            const height = t.height || 0;

            const uiSettings = world?.settings?.ui || { width: 1920, height: 1080 };
            const activeUI = (uiSettings.scaleMode === "expand" && world?._uiViewport)
                ? world._uiViewport
                : uiSettings;
            const canvasW = activeUI.width ?? 1920;
            const canvasH = activeUI.height ?? 1080;

            const parentEntity = e.parentId ? this.findEntityById(world, e.parentId) : null;
            if (!parentEntity) {
                if (isUI) {
                    const anchorX = t.anchorX ?? 0.5;
                    const anchorY = t.anchorY ?? 0.5;
                    res = {
                        x: (canvasW * anchorX) + localX,
                        y: (canvasH * anchorY) + localY,
                        rotation: localRot,
                        scaleX: localScaleX,
                        scaleY: localScaleY,
                        pivotX, pivotY,
                        width, height
                    };
                } else {
                    res = {
                        x: localX,
                        y: localY,
                        rotation: localRot,
                        scaleX: localScaleX,
                        scaleY: localScaleY,
                        pivotX, pivotY,
                        width, height
                    };
                }
            } else {
                const parentAbs = this.calculateAbsoluteTransform(parentEntity, world);

                let anchorOffsetX = 0;
                let anchorOffsetY = 0;

                if (isUI) {
                    const anchorX = t.anchorX ?? 0.5;
                    const anchorY = t.anchorY ?? 0.5;
                    const parentW = parentAbs.width || 0;
                    const parentH = parentAbs.height || 0;
                    const parentPivotX = parentAbs.pivotX ?? 0.5;
                    const parentPivotY = parentAbs.pivotY ?? 0.5;

                    anchorOffsetX = parentW * (anchorX - parentPivotX) + width * (pivotX - anchorX);
                    anchorOffsetY = parentH * (anchorY - parentPivotY) + height * (pivotY - anchorY);
                }

                const localPosWithAnchorX = anchorOffsetX + localX;
                const localPosWithAnchorY = anchorOffsetY + localY;

                const parentRad = (parentAbs.rotation || 0) * (Math.PI / 180);
                const cos = Math.cos(parentRad);
                const sin = Math.sin(parentRad);

                const scaledLocalX = localPosWithAnchorX * (parentAbs.scaleX ?? 1);
                const scaledLocalY = localPosWithAnchorY * (parentAbs.scaleY ?? 1);

                res = {
                    x: parentAbs.x + (scaledLocalX * cos - scaledLocalY * sin),
                    y: parentAbs.y + (scaledLocalX * sin + scaledLocalY * cos),
                    rotation: (parentAbs.rotation || 0) + localRot,
                    scaleX: (parentAbs.scaleX ?? 1) * localScaleX,
                    scaleY: (parentAbs.scaleY ?? 1) * localScaleY,
                    pivotX, pivotY,
                    width, height
                };
            }
        }

        if (frameId) {
            e._absTransformFrameId = frameId;
            e._absTransformCache = res;
        }
        return res;
    }

    static calculateAbsolutePosition(e, world) {
        const absT = this.calculateAbsoluteTransform(e, world);
        return { x: absT.x, y: absT.y };
    }

    static getGlobalTransform(e, world) {
        const t = e?.components && (e.components.UITransform || e.components.Transform);
        if (!t) return { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 0.5, pivotY: 0.5, width: 100, height: 100 };

        if (!e.parentId) {
            return {
                x: t.x || 0, y: t.y || 0,
                rotation: t.rotation || 0,
                scaleX: t.scaleX ?? 1, scaleY: t.scaleY ?? 1,
                pivotX: t.pivotX ?? 0.5, pivotY: t.pivotY ?? 0.5,
                width: t.width || 0, height: t.height || 0
            };
        }

        const parentEntity = this.findEntityById(world, e.parentId);
        if (!parentEntity) return { ...t };

        const parentGlobal = this.getGlobalTransform(parentEntity, world);

        const parentRad = parentGlobal.rotation * (Math.PI / 180);
        const cos = Math.cos(parentRad);
        const sin = Math.sin(parentRad);

        const scaledLocalX = (t.x || 0) * parentGlobal.scaleX;
        const scaledLocalY = (t.y || 0) * parentGlobal.scaleY;

        const rotatedX = (scaledLocalX * cos) - (scaledLocalY * sin);
        const rotatedY = (scaledLocalX * sin) + (scaledLocalY * cos);

        return {
            x: parentGlobal.x + rotatedX,
            y: parentGlobal.y + rotatedY,
            rotation: parentGlobal.rotation + (t.rotation || 0),
            scaleX: parentGlobal.scaleX * (t.scaleX ?? 1),
            scaleY: parentGlobal.scaleY * (t.scaleY ?? 1),
            pivotX: t.pivotX ?? 0.5,
            pivotY: t.pivotY ?? 0.5,
            width: t.width || 0, height: t.height || 0
        };
    }

    static drawDashedLine(shapeRenderer, x1, y1, x2, y2, dashLen, gapLen, thickness, color, proj) {
        if (!shapeRenderer) return;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len === 0) return;

        const nx = dx / len;
        const ny = dy / len;
        let dist = 0;

        while (dist < len) {
            const segmentLen = Math.min(dashLen, len - dist);
            shapeRenderer.drawLine(
                x1 + nx * dist, y1 + ny * dist,
                x1 + nx * (dist + segmentLen), y1 + ny * (dist + segmentLen),
                color, thickness, proj
            );
            dist += dashLen + gapLen;
        }
    }

    static drawShape(shapeRenderer, opt, t, proj, world, entityId) {
        if (!opt || !shapeRenderer) return;

        if (opt.type === "custom") {
            const activeTabId = world?._editors?.activeTabId;
            const activeTab = world?._editors?.tabs?.find(tb => tb.id === activeTabId);
            const isEditingThisEntity = activeTab?.type === 'shape_editor' && String(entityId) === String(activeTabId);

            shapeRenderer.drawCustomShape(
                opt.elements, t.x, t.y, t.width, t.height,
                proj, t.rotation, t.scaleX, t.scaleY, t.pivotX, t.pivotY,
                opt.flipX, opt.flipY,
                isEditingThisEntity ? world._editors : null,
                opt 
            );
            return;
        }

        if (opt.type === "rectStroke") {
            shapeRenderer.drawParametricShape(
                "rectangle", t.x, t.y, t.width, t.height,
                [0, 0, 0, 0], opt.color, false, opt.thickness || 2, opt.cornerRadius || 0, 4,
                proj, t.rotation, t.scaleX, t.scaleY, t.pivotX, t.pivotY, opt.flipX, opt.flipY
            );
            return;
        }

        const color = opt.color || "#0066FF";
        const outlineColor = opt.outlineColor || "#0066FF";
        const parsedFill = Array.isArray(color) ? color : HexToVec4(color);
        const parsedOutline = Array.isArray(outlineColor) ? outlineColor : HexToVec4(outlineColor);

        const fillCol = [...parsedFill.slice(0, 3), parsedFill[3] * (opt.fillOpacity ?? 0.3)];
        const strokeCol = [...parsedOutline.slice(0, 3), parsedOutline[3] * (opt.outlineOpacity ?? 1.0)];

        shapeRenderer.drawParametricShape(
            opt.type, t.x, t.y, t.width, t.height,
            fillCol, strokeCol, opt.isFilled ?? true, opt.outlineWidth ?? 2,
            opt.cornerRadius ?? 0, opt.sides ?? 4,
            proj, t.rotation, t.scaleX, t.scaleY, t.pivotX, t.pivotY, opt.flipX, opt.flipY
        );
    }

    static executeRenderQueue(renderQueue, renderers, proj, world) {
        if (!renderQueue || renderQueue.length === 0 || !renderers) return;

        let currentType = null;
        for (const item of renderQueue) {
            const batchType = item.type === "tilemap" ? "image" : item.type;
            if (currentType && currentType !== batchType) {
                renderers[currentType]?.flush();
            }
            currentType = batchType;

            if (item.type === "image") {
                renderers.image?.draw(item.texture, item.frame, item.transformData, item.options, proj);
            } else if (item.type === "tilemap") {
                item.tilemapRenderer?.renderEntity(item.entity, world, proj, item.opacity, { deferFlush: true });
            } else if (item.type === "shape") {
                this.drawShape(renderers.shape, item.shapeOptions, item.transformData, proj, world, item.entityId);
            } else if (item.type === "text") {
                const opt = item.textOptions;
                const t = item.transformData;
                renderers.text?.drawText(
                    opt.font, opt.text, t.x, t.y, t.width, t.height,
                    opt.fontSize, opt.color, proj, t.rotation, t.scaleX, t.scaleY,
                    t.pivotX, t.pivotY, opt.opacity, opt.flipX, opt.flipY, opt
                );
            }
        }

        if (currentType) {
            renderers[currentType]?.flush();
        }
    }

    static processSprite(comps, currentOpacity, flipX, flipY, rawT, world, renderQueue, trans) {
        const s = comps?.SpriteRenderer;
        if (!s) return;
        const a = (s.opacity ?? 1) * currentOpacity;

        if (a <= 0) return;

        let finalAssetId = s.assetId;
        let finalX = s.sourceX ?? 0;
        let finalY = s.sourceY ?? 0;
        let finalW = s.sourceWidth ?? 0;
        let finalH = s.sourceHeight ?? 0;
        let finalFlipX = flipX;

        const animator = comps.SpriteAnimator;
        if (animator && animator.active) {
            const clip = Array.isArray(animator.clips)
                ? animator.clips.find(c => c.id === animator.currentClip && c.type === 'clip')
                : null;

            if (clip && clip.assetId && clip.frames && clip.frames.length > 0) {
                let animData = null;

                if (Config.ENGINE_MODE === 'runtime' && animator.isPlaying && animator._runtimeData) {
                    animData = animator._runtimeData;
                } else {
                    const manualIndex = clip.frameIndex || 0;
                    const safeIndex = Math.max(0, Math.min(manualIndex, clip.frames.length - 1));
                    const frameId = clip.frames[safeIndex];
                    const sourceRect = clip.sources?.[frameId];

                    if (sourceRect) {
                        animData = {
                            assetId: clip.assetId,
                            x: sourceRect.x,
                            y: sourceRect.y,
                            w: sourceRect.w,
                            h: sourceRect.h,
                            flipX: clip.flipX || false
                        };
                    }
                }

                if (animData) {
                    finalAssetId = animData.assetId;
                    finalX = animData.x;
                    finalY = animData.y;
                    finalW = animData.w;
                    finalH = animData.h;
                    finalFlipX = finalFlipX !== animData.flipX;
                }
            }
        }

        let texture = null;
        let useCheckerboard = false;

        if (finalAssetId && finalAssetId !== "") {
            texture = world?.assets?.textures?.[finalAssetId];
        }

        if (!texture) {
            useCheckerboard = true;
            if (finalW === 0) finalW = rawT?.width || 64;
            if (finalH === 0) finalH = rawT?.height || 64;
        }

        renderQueue.push({
            type: "image",
            texture,
            frame: { x: finalX, y: finalY, w: finalW, h: finalH },
            transformData: trans,
            options: {
                flipX: finalFlipX,
                flipY,
                opacity: a,
                useCheckerboard,
                filterMode: s.filterMode || "pixelated",
                useSDF: s.useSDF || false
            }
        });
    }

    static processShape(comps, currentOpacity, flipX, flipY, entityId, renderQueue, trans) {
        const s = comps?.ShapeRenderer;
        if (!s) return;
        const globalA = (s.opacity ?? 1) * currentOpacity;

        if (globalA > 0 && s.lockToTransform) {
            renderQueue.push({
                type: "shape",
                entityId,
                transformData: trans,
                shapeOptions: {
                    type: "rectangle",
                    isFilled: s.isFilled ?? true,
                    color: s.color || "#0066FF",
                    fillOpacity: (s.fillOpacity ?? 0.3) * globalA,
                    outlineWidth: s.outlineWidth ?? 0,
                    outlineColor: s.outlineColor || "#0066FF",
                    outlineOpacity: (s.outlineOpacity ?? 1.0) * globalA,
                    cornerRadius: 0,
                    sides: 4,
                    flipX, flipY
                }
            });
            return;
        }

        if (globalA > 0 && Array.isArray(s.elements) && s.elements.length > 0) {
            renderQueue.push({
                type: "shape",
                entityId,
                transformData: trans,
                shapeOptions: {
                    type: "custom",
                    elements: s.elements,
                    globalOpacity: globalA,
                    isFilled: s.isFilled ?? true,
                    color: s.color || "#0066FF",
                    fillOpacity: s.fillOpacity ?? 0.3,
                    outlineWidth: s.outlineWidth ?? 2,
                    outlineColor: s.outlineColor || "#0066FF",
                    outlineOpacity: s.outlineOpacity ?? 1.0,
                    flipX, flipY
                }
            });
        }
    }

    static processText(comps, currentOpacity, flipX, flipY, rawT, world, renderQueue, trans) {
        const tx = comps?.TextRenderer;
        if (!tx) return;
        const a = (tx.opacity ?? 1) * currentOpacity;
        const targetFontId = tx.assetId || tx.fontId || tx.font;
        let font = null;
        if (targetFontId) {
            font = world?.assets?.fonts?.[targetFontId];
            if (!font && world?.assetMap?.[targetFontId]) {
                const assetObj = world.assetMap[targetFontId];
                font = world?.assets?.fonts?.[assetObj.id] || world?.assets?.fonts?.[assetObj.scriptId];
            }
        }
        if (!font?.ready) font = world?.assets?.fonts?.["system_default"];

        if (a <= 0 || !font) return;

        const textVal = tx.value ?? "";
        const fontSize = Number(tx.fontSize) || 24;
        const align = tx.align || "left";
        const alignLine = tx.alignLine || tx.alignV || tx.verticalAlign || "top";
        const width = rawT?.width || 100;
        const maxLine = Math.max(1, Number(tx.maxLine) || 1);
        const autoLine = tx.autoLine !== false;
        const lineSpacing = Number(tx.lineSpacing) || 1.2;
        const letterSpacing = Number(tx.letterSpacing) || 0;
        const overflow = tx.overflow || "wrap";
        const shadowEnabled = Boolean(tx.shadowEnabled);
        const wrapReferenceText = (
            typeof tx._typewriterFullText === "string" &&
            tx._typewriterFullText.length >= textVal.length &&
            tx._typewriterFullText.startsWith(textVal)
        ) ? tx._typewriterFullText : "";

        const textOptions = {
            text: textVal,
            fontSize,
            color: HexToVec4(tx.color || "#FFFFFF"),
            font, opacity: a, flipX, flipY,
            align,
            alignLine,
            width,
            maxLine,
            autoLine,
            lineSpacing,
            letterSpacing,
            overflow,
            wrapReferenceText,
            outlineWidth: tx.outlineWidth || 0,
            outlineColor: HexToVec4(tx.outlineColor || "#000000"),
            shadowEnabled,
            shadowColor: HexToVec4(tx.shadowColor || "#000000"),
            shadowOpacity: tx.shadowOpacity ?? 0.5,
            shadowOffset: shadowEnabled ? { x: tx.shadowOffsetX ?? 2, y: tx.shadowOffsetY ?? -2 } : null,
            shadowBlur: tx.shadowBlur ?? 0.5
        };

        if (rawT) {
            const mc = tx._measureCache;
            let measurement;
            if (
                mc &&
                mc.font === font &&
                mc.value === textVal &&
                mc.fontSize === fontSize &&
                mc.width === width &&
                mc.align === align &&
                mc.lineSpacing === lineSpacing &&
                mc.letterSpacing === letterSpacing &&
                mc.overflow === overflow &&
                mc.maxLine === maxLine &&
                mc.autoLine === autoLine &&
                mc.wrapReferenceText === wrapReferenceText
            ) {
                measurement = mc.result;
            } else {
                measurement = FontMath.measureText(font, textVal, fontSize, textOptions);
                tx._measureCache = {
                    font,
                    value: textVal,
                    fontSize,
                    width,
                    align,
                    lineSpacing,
                    letterSpacing,
                    overflow,
                    maxLine,
                    autoLine,
                    wrapReferenceText,
                    result: measurement
                };
            }
            const newH = measurement.boundsHeight > 0 ? Math.ceil(measurement.boundsHeight) : Math.ceil(fontSize);
            const hasCustomVAlign = alignLine === 'mid' || alignLine === 'bottom' || alignLine === 'center' || alignLine === 'middle';
            if ((Config.ENGINE_MODE === 'editor' || !(rawT.height > 0)) && !hasCustomVAlign && autoLine && !wrapReferenceText) {
                if (rawT.height !== newH) {
                    rawT.height = newH;
                    trans.height = rawT.height;
                }
            }
            textOptions.measurement = measurement;
        }

        renderQueue.push({
            type: "text",
            transformData: trans,
            textOptions
        });
    }

    static processColliderDebug(comps, globalT, trans, renderQueue, solidColor, triggerColor, hitboxColor, hurtboxColor, collidersConfig) {
        if (Config.ENGINE_MODE !== 'editor' || !comps?.Collider || !Array.isArray(comps.Collider.data)) return;

        const isFlippedX = Boolean(globalT.flipX);
        const tRotRad = (trans.rotation || 0) * (isFlippedX ? -1 : 1);
        const cosT = Math.cos(tRotRad);
        const sinT = Math.sin(tRotRad);

        const defHitboxColor = hitboxColor || [1, 0.15, 0.15, 0.85];
        const defHurtboxColor = hurtboxColor || [0, 0.75, 1, 0.85];

        for (let i = 0; i < comps.Collider.data.length; i++) {
            const c = comps.Collider.data[i];
            if (!c || !c.enabled) continue;

            const cType = c.type || 'solid';
            if (collidersConfig) {
                if (cType === 'solid' && collidersConfig.solid === false) continue;
                if (cType === 'trigger' && collidersConfig.trigger === false) continue;
                if (cType === 'hitbox' && collidersConfig.hitbox === false) continue;
                if (cType === 'hurtbox' && collidersConfig.hurtbox === false) continue;
            }

            const scaleX = Math.abs(globalT.scaleX ?? 1);
            const scaleY = Math.abs(globalT.scaleY ?? 1);

            const cW = (c.autoFit ? globalT.width : c.width) * scaleX;
            const cH = (c.autoFit ? globalT.height : c.height) * scaleY;
            let pX = c.pivotX ?? 0.5;
            let pY = c.pivotY ?? 0.5;

            const localTlX = -globalT.width * scaleX * (globalT.pivotX ?? 0.5) + (c.offsetX || 0) * scaleX;
            const localTlY = -globalT.height * scaleY * (globalT.pivotY ?? 0.5) + (c.offsetY || 0) * scaleY;

            let localPx = localTlX + cW * pX;
            let localPy = localTlY + cH * pY;

            const shouldFlipX = isFlippedX && (c.autoFlipX !== false);
            if (shouldFlipX) {
                localPx = -localPx;
                pX = 1 - pX;
            }

            const isLockRot = Boolean(c.lockWorldRotation);
            const worldPx = isLockRot ? (trans.x + localPx) : (trans.x + localPx * cosT - localPy * sinT);
            const worldPy = isLockRot ? (trans.y + localPy) : (trans.y + localPx * sinT + localPy * cosT);

            let totalRot = isLockRot 
                ? ((c.rotation || 0) * (Math.PI / 180) * (shouldFlipX ? -1 : 1)) 
                : (c.autoFit ? tRotRad : tRotRad + (((c.rotation || 0) * (Math.PI / 180)) * (shouldFlipX ? -1 : 1)));

            const cRadius = Math.max(0, Math.min(
                (Number(c.cornerRadius) || 0) * Math.min(scaleX, scaleY),
                cW * 0.5,
                cH * 0.5
            ));

            const debugTrans = {
                x: worldPx, y: worldPy, width: cW, height: cH,
                rotation: totalRot, scaleX: 1, scaleY: 1,
                pivotX: pX, pivotY: pY
            };

            let strokeColor = solidColor;
            if (c.type === 'trigger') strokeColor = triggerColor;
            else if (c.type === 'hitbox') strokeColor = defHitboxColor;
            else if (c.type === 'hurtbox') strokeColor = defHurtboxColor;

            renderQueue.push({
                type: "shape",
                transformData: debugTrans,
                shapeOptions: {
                    type: "rectStroke",
                    color: strokeColor,
                    thickness: 2, opacity: 1.0, flipX: false, flipY: false,
                    cornerRadius: cRadius
                }
            });
        }
    }

    static isEntityEffectivelyActive(entity, world) {
        if (!entity) return false;
        const frameId = world?._frameCacheActive ? world._frameId : 0;
        if (frameId && entity._effActiveFrameId === frameId) {
            return entity._effActiveCache;
        }

        let result = true;
        if (entity.active === false) {
            result = false;
        } else if (entity.parentId) {
            const parent = this.findEntityById(world, entity.parentId);
            if (parent && !this.isEntityEffectivelyActive(parent, world)) {
                result = false;
            }
        }
        if (result && entity.layerId && world) {
            const layer = this._findLayerById(world, entity.layerId);
            if (layer && layer.active === false) result = false;
        }

        if (frameId) {
            entity._effActiveFrameId = frameId;
            entity._effActiveCache = result;
        }
        return result;
    }

    static isEntityEffectivelyVisible(entity, world) {
        if (!entity) return false;
        const frameId = world?._frameCacheActive ? world._frameId : 0;
        if (frameId && entity._effVisibleFrameId === frameId) {
            return entity._effVisibleCache;
        }

        let result = true;
        if (entity.visible === false) {
            result = false;
        } else if (entity.parentId) {
            const parent = this.findEntityById(world, entity.parentId);
            if (parent && !this.isEntityEffectivelyVisible(parent, world)) {
                result = false;
            }
        }
        if (result && entity.layerId && world) {
            const layer = this._findLayerById(world, entity.layerId);
            if (layer && layer.visible === false) result = false;
        }

        if (frameId) {
            entity._effVisibleFrameId = frameId;
            entity._effVisibleCache = result;
        }
        return result;
    }

    static isEntityEffectivelyLocked(entity, world) {
        if (!entity) return false;
        if (Boolean(entity.locked || (entity._editor && entity._editor.locked))) return true;
        let current = entity;
        while (current.parentId) {
            current = this.findEntityById(world, current.parentId);
            if (!current) break;
            if (Boolean(current.locked || (current._editor && current._editor.locked))) return true;
        }
        if (entity.layerId && world) {
            const layer = this._findLayerById(world, entity.layerId);
            if (layer && Boolean(layer.locked)) return true;
        }
        return false;
    }
}
__exports.default = RenderUtils;
};
// === Module: Renderer/Scene/TilemapRenderer.js ===
__reg.m["Renderer/Scene/TilemapRenderer.js"] = function(__require, __exports, __module) {
const { HexToVec4 } = __require("Util/HexToVec4.js");
const { TilemapMath } = __require("System/TilemapSystem/TilemapMath.js");
const __imp_0 = __require("Renderer/Scene/RenderUtils.js"); const RenderUtils = __imp_0.default !== undefined ? __imp_0.default : __imp_0;

class TilemapRenderer {
    constructor(image, shape, game) {
        this.game = game;
        this.image = image;
        this.shape = shape;
        
        this.colors = {
            grid: HexToVec4("#ffffff14"),
            border: HexToVec4("#00ffff"),
            validGhost: HexToVec4("#00ff00"),
            invalidGhost: HexToVec4("#ff2d2d"),
            invalidGhostFill: HexToVec4("#ff2d2d52"),
            picker: HexToVec4("#ffff00"),
            selectionBlue: HexToVec4("#008cff"),
            selectionBlueFill: HexToVec4("#008cff4d")
        };

        // Reusable structures for zero-allocation quad rendering
        this._reusableVertices = {
            tl: { x: 0, y: 0 },
            tr: { x: 0, y: 0 },
            bl: { x: 0, y: 0 },
            br: { x: 0, y: 0 }
        };
        this._reusableSource = { x: 0, y: 0, w: 0, h: 0 };
        this._reusableOptions = { opacity: 1, filterMode: 'pixelated' };
        this._reusableRange = { minX: 0, maxX: 0, minY: 0, maxY: 0, isCulled: false };
    }

    _getDPR() {
        const dpr = Number(this.game?.renderer?._getEffectiveDPR?.());
        return Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
    }

    _calculateRenderData(entity, tm, world) {
        const tf = RenderUtils.getGlobalTransform(entity, world);
        
        const tileW = Number(tm.width) || 32;
        const tileH = Number(tm.height) || 32;

        const editors = world?._editors || {};
        const isEditingThisMap = (String(editors.activeTabId) === String(entity.id));

        const renderScaleX = (tf.flipX ? -1 : 1) * (tf.scaleX ?? 1);
        const renderScaleY = (tf.flipY ? -1 : 1) * (tf.scaleY ?? 1);
        const renderRotation = (tf.rotation || 0) * (Math.PI / 180);

        return {
            tfX: tf.x || 0, 
            tfY: tf.y || 0,
            scaleX: renderScaleX, 
            scaleY: renderScaleY, 
            rotation: renderRotation,
            tileW, 
            tileH,
            isEditing: isEditingThisMap
        };
    }

    renderEntity(entity, world, proj, opacity = 1.0, options = null) {
        const tm = entity?.components?.Tilemap;
        if (!tm) return;

        const renderData = this._calculateRenderData(entity, tm, world);
        const deferFlush = Boolean(options?.deferFlush);

        this._drawTiles(entity, tm, renderData, world, proj, world?._editors, opacity, deferFlush);

        if (renderData.isEditing && !world?._editors?.isIsolationMode) {
            if (deferFlush) this.image?.flush();
            this._drawEditorGizmos(entity, tm, renderData, world, proj, world?._editors);
        }
    }

    renderOnlyGizmos(entity, world, proj) {
        const tm = entity?.components?.Tilemap;
        if (!tm) return;

        const renderData = this._calculateRenderData(entity, tm, world);
        const editors = world?._editors || {};

        this._drawEditorGizmos(entity, tm, renderData, world, proj, editors);
        
        this.image?.flush();
        this.shape?.flush();
    }

    _getTileQuadVertices(rData, scaledTileW, scaledTileH, cosR, sinR, gx, gy) {
        const lx0 = gx * scaledTileW;
        const lx1 = (gx + 1) * scaledTileW;
        const ly0 = gy * scaledTileH;
        const ly1 = (gy + 1) * scaledTileH;

        return {
            tl: { x: rData.tfX + (lx0 * cosR - ly0 * sinR), y: rData.tfY + (lx0 * sinR + ly0 * cosR) },
            tr: { x: rData.tfX + (lx1 * cosR - ly0 * sinR), y: rData.tfY + (lx1 * sinR + ly0 * cosR) },
            bl: { x: rData.tfX + (lx0 * cosR - ly1 * sinR), y: rData.tfY + (lx0 * sinR + ly1 * cosR) },
            br: { x: rData.tfX + (lx1 * cosR - ly1 * sinR), y: rData.tfY + (lx1 * sinR + ly1 * cosR) }
        };
    }

    _setTileQuadVertices(rData, scaledTileW, scaledTileH, cosR, sinR, gx, gy) {
        const v = this._reusableVertices;
        const lx0 = gx * scaledTileW;
        const ly0 = gy * scaledTileH;

        if (rData.rotation === 0) {
            const x0 = rData.tfX + lx0;
            const x1 = x0 + scaledTileW;
            const y0 = rData.tfY + ly0;
            const y1 = y0 + scaledTileH;

            v.tl.x = x0; v.tl.y = y0;
            v.tr.x = x1; v.tr.y = y0;
            v.bl.x = x0; v.bl.y = y1;
            v.br.x = x1; v.br.y = y1;
            return v;
        }

        const lx1 = lx0 + scaledTileW;
        const ly1 = ly0 + scaledTileH;

        v.tl.x = rData.tfX + (lx0 * cosR - ly0 * sinR);
        v.tl.y = rData.tfY + (lx0 * sinR + ly0 * cosR);
        v.tr.x = rData.tfX + (lx1 * cosR - ly0 * sinR);
        v.tr.y = rData.tfY + (lx1 * sinR + ly0 * cosR);
        v.bl.x = rData.tfX + (lx0 * cosR - ly1 * sinR);
        v.bl.y = rData.tfY + (lx0 * sinR + ly1 * cosR);
        v.br.x = rData.tfX + (lx1 * cosR - ly1 * sinR);
        v.br.y = rData.tfY + (lx1 * sinR + ly1 * cosR);
        return v;
    }

    _getViewportGridRange(rData, bounds) {
        const range = this._reusableRange;
        const cam = this.game?.camera;
        const canvas = this.game?.renderer?.canvas;

        if (!cam || !canvas) {
            range.minX = bounds.minX;
            range.maxX = bounds.maxX;
            range.minY = bounds.minY;
            range.maxY = bounds.maxY;
            range.isCulled = false;
            return range;
        }

        const scaledTileW = rData.tileW * rData.scaleX;
        const scaledTileH = rData.tileH * rData.scaleY;
        if (scaledTileW === 0 || scaledTileH === 0) {
            range.isCulled = true;
            return range;
        }

        const camScale = Math.max(0.001, cam.scale || 1);
        const halfViewW = (canvas.width / camScale) * 0.5;
        const halfViewH = (canvas.height / camScale) * 0.5;

        const left = cam.x - halfViewW;
        const right = cam.x + halfViewW;
        const top = cam.y - halfViewH;
        const bottom = cam.y + halfViewH;

        const invRot = -rData.rotation;
        const cosInv = Math.cos(invRot);
        const sinInv = Math.sin(invRot);

        let minLocalX = Infinity, maxLocalX = -Infinity;
        let minLocalY = Infinity, maxLocalY = -Infinity;

        // Top-left corner
        let dx = left - rData.tfX;
        let dy = top - rData.tfY;
        let lx = (dx * cosInv) - (dy * sinInv);
        let ly = (dx * sinInv) + (dy * cosInv);
        if (lx < minLocalX) minLocalX = lx; if (lx > maxLocalX) maxLocalX = lx;
        if (ly < minLocalY) minLocalY = ly; if (ly > maxLocalY) maxLocalY = ly;

        // Top-right corner
        dx = right - rData.tfX;
        dy = top - rData.tfY;
        lx = (dx * cosInv) - (dy * sinInv);
        ly = (dx * sinInv) + (dy * cosInv);
        if (lx < minLocalX) minLocalX = lx; if (lx > maxLocalX) maxLocalX = lx;
        if (ly < minLocalY) minLocalY = ly; if (ly > maxLocalY) maxLocalY = ly;

        // Bottom-right corner
        dx = right - rData.tfX;
        dy = bottom - rData.tfY;
        lx = (dx * cosInv) - (dy * sinInv);
        ly = (dx * sinInv) + (dy * cosInv);
        if (lx < minLocalX) minLocalX = lx; if (lx > maxLocalX) maxLocalX = lx;
        if (ly < minLocalY) minLocalY = ly; if (ly > maxLocalY) maxLocalY = ly;

        // Bottom-left corner
        dx = left - rData.tfX;
        dy = bottom - rData.tfY;
        lx = (dx * cosInv) - (dy * sinInv);
        ly = (dx * sinInv) + (dy * cosInv);
        if (lx < minLocalX) minLocalX = lx; if (lx > maxLocalX) maxLocalX = lx;
        if (ly < minLocalY) minLocalY = ly; if (ly > maxLocalY) maxLocalY = ly;

        const g0x = minLocalX / scaledTileW;
        const g1x = maxLocalX / scaledTileW;
        const g0y = minLocalY / scaledTileH;
        const g1y = maxLocalY / scaledTileH;

        const minGx = Math.floor(Math.min(g0x, g1x)) - 1;
        const maxGx = Math.ceil(Math.max(g0x, g1x)) + 1;
        const minGy = Math.floor(Math.min(g0y, g1y)) - 1;
        const maxGy = Math.ceil(Math.max(g0y, g1y)) + 1;

        const finalMinX = Math.max(minGx, bounds.minX);
        const finalMaxX = Math.min(maxGx, bounds.maxX);
        const finalMinY = Math.max(minGy, bounds.minY);
        const finalMaxY = Math.min(maxGy, bounds.maxY);

        if (finalMinX > finalMaxX || finalMinY > finalMaxY) {
            range.isCulled = true;
            return range;
        }

        range.minX = finalMinX;
        range.maxX = finalMaxX;
        range.minY = finalMinY;
        range.maxY = finalMaxY;
        range.isCulled = false;
        return range;
    }

    _getOrBuildChunkCache(tm, chunkKey, bucket, tileW, tileH, tilesetCols) {
        if (!tm._chunkRenderCache) tm._chunkRenderCache = new Map();
        const cached = tm._chunkRenderCache.get(chunkKey);
        if (cached && cached.tileW === tileW && cached.tileH === tileH && cached.tilesetCols === tilesetCols && cached.count === bucket.length) {
            return cached.data;
        }
        const len = bucket.length;
        const data = new Float32Array(len * 4);
        for (let i = 0; i < len; i++) {
            const pt = bucket[i];
            const actualIndex = pt.tileId - 1;
            const o = i * 4;
            data[o] = pt.x;
            data[o + 1] = pt.y;
            data[o + 2] = (actualIndex % tilesetCols) * tileW;
            data[o + 3] = Math.floor(actualIndex / tilesetCols) * tileH;
        }
        tm._chunkRenderCache.set(chunkKey, { tileW, tileH, tilesetCols, count: len, data });
        return data;
    }

    _drawTiles(entity, tm, rData, world, proj, editors, externalOpacity = 1.0, deferFlush = false) {
        const asset = world?.assets?.textures?.[tm.assetId];
        if (!asset || !tm.data) return;

        const bounds = TilemapMath.getBounds(tm);
        if (!bounds.hasTiles) return;

        const range = this._getViewportGridRange(rData, bounds);
        if (range.isCulled) return;

        const textureWidth = asset.width;
        const tilesetCols = Math.floor(textureWidth / rData.tileW);
        if (tilesetCols <= 0) return;

        const baseOpacity = (tm.opacity ?? 1) * (entity.opacity ?? 1) * externalOpacity;
        const dragState = rData.isEditing ? editors?.dragState : null;
        const filterMode = tm.filterMode || "pixelated";

        const scaledTileW = rData.tileW * rData.scaleX;
        const scaledTileH = rData.tileH * rData.scaleY;

        const cosR = Math.cos(rData.rotation);
        const sinR = Math.sin(rData.rotation);

        const placedTiles = tm._placedTiles || [];

        const src = this._reusableSource;
        src.w = rData.tileW;
        src.h = rData.tileH;

        const opt = this._reusableOptions;
        opt.filterMode = filterMode;

        // Iterate only visible 16x16 spatial chunks using cached UV/grid Float32Array
        const minX = range.minX;
        const maxX = range.maxX;
        const minY = range.minY;
        const maxY = range.maxY;
        const chunks = tm._chunks;

        if (chunks && chunks.size > 0) {
            const chunkSize = TilemapMath.CHUNK_SIZE || 16;
            const minCx = Math.floor(minX / chunkSize);
            const maxCx = Math.floor(maxX / chunkSize);
            const minCy = Math.floor(minY / chunkSize);
            const maxCy = Math.floor(maxY / chunkSize);

            for (let cy = minCy; cy <= maxCy; cy++) {
                for (let cx = minCx; cx <= maxCx; cx++) {
                    const chunkKey = ((cx + 32768) * 65536) + (cy + 32768);
                    const bucket = chunks.get(chunkKey);
                    if (!bucket || bucket.length === 0) continue;

                    const cachedData = this._getOrBuildChunkCache(tm, chunkKey, bucket, rData.tileW, rData.tileH, tilesetCols);
                    const len = cachedData.length;
                    for (let i = 0; i < len; i += 4) {
                        const tx = cachedData[i];
                        const ty = cachedData[i + 1];
                        if (tx < minX || tx > maxX || ty < minY || ty > maxY) continue;

                        let currentOpacity = baseOpacity;
                        if (dragState) {
                            const isInSource = tx >= dragState.sourceX && tx < dragState.sourceX + dragState.w &&
                                               ty >= dragState.sourceY && ty < dragState.sourceY + dragState.h;
                            if (isInSource) currentOpacity *= 0.4;
                        }

                        src.x = cachedData[i + 2];
                        src.y = cachedData[i + 3];
                        opt.opacity = currentOpacity;

                        const vertices = this._setTileQuadVertices(rData, scaledTileW, scaledTileH, cosR, sinR, tx, ty);
                        this.image.drawQuad(asset, src, vertices, opt, proj);
                    }
                }
            }
        } else {
            const totalPlaced = placedTiles.length;
            for (let i = 0; i < totalPlaced; i++) {
                const pt = placedTiles[i];
                if (pt.x < minX || pt.x > maxX || pt.y < minY || pt.y > maxY) continue;

                this._renderSingleTile(pt.tileId, pt.x, pt.y, rData, scaledTileW, scaledTileH, cosR, sinR, tilesetCols, baseOpacity, dragState, asset, proj, src, opt);
            }
        }

        if (!deferFlush) {
            this.image?.flush();
        }
    }

    _renderSingleTile(tileId, x, y, rData, scaledTileW, scaledTileH, cosR, sinR, tilesetCols, baseOpacity, dragState, asset, proj, src, opt) {
        let currentOpacity = baseOpacity;
        if (dragState) {
            const isInSource = x >= dragState.sourceX && x < dragState.sourceX + dragState.w &&
                               y >= dragState.sourceY && y < dragState.sourceY + dragState.h;
            if (isInSource) currentOpacity *= 0.4;
        }

        const actualIndex = tileId - 1;
        src.x = (actualIndex % tilesetCols) * rData.tileW;
        src.y = Math.floor(actualIndex / tilesetCols) * rData.tileH;
        opt.opacity = currentOpacity;

        const vertices = this._setTileQuadVertices(rData, scaledTileW, scaledTileH, cosR, sinR, x, y);

        this.image.drawQuad(
            asset,
            src,
            vertices,
            opt,
            proj
        );
    }

    _drawEditorGizmos(entity, tm, rData, world, proj, editors) {
        if (!editors) return;

        const scaledTileW = rData.tileW * rData.scaleX;
        const scaledTileH = rData.tileH * rData.scaleY;

        const absTileW = Math.abs(scaledTileW);
        const absTileH = Math.abs(scaledTileH);
        if (absTileW === 0 || absTileH === 0) return;

        const cam = this.game?.camera;
        const canvas = this.game?.renderer?.canvas;
        if (!cam || !canvas) return;

        const cosR = Math.cos(rData.rotation);
        const sinR = Math.sin(rData.rotation);

        // 1. Grid Lines Viewport with LOD and line clamping
        const showGrid = editors?.tilemapContext?.showGrid ?? true;
        if (showGrid) {
            const camScale = Math.max(0.001, cam.scale || 1);
            const screenTileW = absTileW * camScale;
            const screenTileH = absTileH * camScale;

            // Only draw grid if tiles are at least 5 pixels on screen to avoid performance drops and visual noise
            if (screenTileW >= 5 && screenTileH >= 5) {
                let step = 1;
                if (screenTileW < 12) step = 4;
                else if (screenTileW < 20) step = 2;

                const gridThickness = 1 / camScale;
                const halfViewW = (canvas.width / camScale) * 0.5 + absTileW * 2;
                const halfViewH = (canvas.height / camScale) * 0.5 + absTileH * 2;
                const viewRadius = Math.hypot(halfViewW, halfViewH);

                const centerGridX = Math.floor((cam.x - rData.tfX) / scaledTileW);
                const centerGridY = Math.floor((cam.y - rData.tfY) / scaledTileH);

                const maxSpan = 120;
                const spanX = Math.min(Math.ceil(viewRadius / absTileW) + 2, maxSpan);
                const spanY = Math.min(Math.ceil(viewRadius / absTileH) + 2, maxSpan);

                const minX = Math.floor((centerGridX - spanX) / step) * step;
                const maxX = Math.ceil((centerGridX + spanX) / step) * step;
                const minY = Math.floor((centerGridY - spanY) / step) * step;
                const maxY = Math.ceil((centerGridY + spanY) / step) * step;

                const yLocalStart = minY * scaledTileH;
                const yLocalEnd = maxY * scaledTileH;

                for (let i = minX; i <= maxX; i += step) {
                    const xLocal = i * scaledTileW;
                    const x1 = rData.tfX + (xLocal * cosR - yLocalStart * sinR);
                    const y1 = rData.tfY + (xLocal * sinR + yLocalStart * cosR);
                    const x2 = rData.tfX + (xLocal * cosR - yLocalEnd * sinR);
                    const y2 = rData.tfY + (xLocal * sinR + yLocalEnd * cosR);

                    this.shape.drawLine(x1, y1, x2, y2, this.colors.grid, gridThickness, proj);
                }

                const xLocalStart = minX * scaledTileW;
                const xLocalEnd = maxX * scaledTileW;

                for (let j = minY; j <= maxY; j += step) {
                    const yLocal = j * scaledTileH;
                    const x1 = rData.tfX + (xLocalStart * cosR - yLocal * sinR);
                    const y1 = rData.tfY + (xLocalStart * sinR + yLocal * cosR);
                    const x2 = rData.tfX + (xLocalEnd * cosR - yLocal * sinR);
                    const y2 = rData.tfY + (xLocalEnd * sinR + yLocal * cosR);

                    this.shape.drawLine(x1, y1, x2, y2, this.colors.grid, gridThickness, proj);
                }
            }
        }

        const activeTab = editors.tabs?.find(t => String(t.id) === String(editors.activeTabId));
        const isTilemapTab = activeTab ? activeTab.type === 'tilemap' : rData.isEditing;
        if (isTilemapTab) {
            const camScale = Math.max(0.001, cam.scale || 1);
            const bounds = TilemapMath.getBounds(tm);
            const boundsLocalX = bounds.minX * scaledTileW;
            const boundsLocalY = bounds.minY * scaledTileH;

            const boundsRotatedX = (boundsLocalX * cosR) - (boundsLocalY * sinR);
            const boundsRotatedY = (boundsLocalX * sinR) + (boundsLocalY * cosR);

            const boundsDstX = rData.tfX + boundsRotatedX;
            const boundsDstY = rData.tfY + boundsRotatedY;

            const boundsScaledW = bounds.width * rData.scaleX;
            const boundsScaledH = bounds.height * rData.scaleY;

            this.shape.drawParametricShape(
                "rectangle", boundsDstX, boundsDstY, boundsScaledW, boundsScaledH,
                [0, 0, 0, 0], this.colors.border, false, 2 / camScale, 0, 4,
                proj, rData.rotation, 1, 1, 0, 0, false, false
            );
        }

        this.shape?.flush();

        const activeTool = editors.activeTool;
        const selection = editors.tileSelection;
        const asset = world?.assets?.textures?.[tm.assetId];

        const gridPos = TilemapMath.getMouseGridPosition(this.game, entity, tm);
        const gridX = gridPos ? gridPos.x : -1;
        const gridY = gridPos ? gridPos.y : -1;
        const isHoverValid = gridPos !== null;

        if (editors.dragState && isHoverValid) {
            const ds = editors.dragState;
            const drawGridX = gridX - (ds.offX || 0);
            const drawGridY = gridY - (ds.offY || 0);

            if (asset) {
                const tilesetCols = Math.floor(asset.width / rData.tileW);
                const filterMode = tm.filterMode || "pixelated";
                const src = this._reusableSource;
                src.w = rData.tileW;
                src.h = rData.tileH;
                const opt = this._reusableOptions;
                opt.opacity = 0.8;
                opt.filterMode = filterMode;

                for (let dy = 0; dy < ds.h; dy++) {
                    for (let dx = 0; dx < ds.w; dx++) {
                        const tileId = ds.data[dy * ds.w + dx];
                        if (!tileId || tileId <= 0) continue;
                        const tx = drawGridX + dx;
                        const ty = drawGridY + dy;

                        const actualIndex = tileId - 1;
                        src.x = (actualIndex % tilesetCols) * rData.tileW;
                        src.y = Math.floor(actualIndex / tilesetCols) * rData.tileH;

                        const vertices = this._setTileQuadVertices(rData, scaledTileW, scaledTileH, cosR, sinR, tx, ty);

                        this.image.drawQuad(
                            asset,
                            src,
                            vertices,
                            opt,
                            proj
                        );
                    }
                }
                this.image?.flush();
            }
            this._renderMarquee(
                rData,
                { x: drawGridX, y: drawGridY, w: ds.w, h: ds.h },
                this.colors.selectionBlue,
                this.colors.selectionBlueFill,
                proj
            );
        } else if (isHoverValid && !editors.marqueeSelection) {
            const isCtrlDown = Boolean(
                this.game?.input?.keyboard?.isDown?.('Control') ||
                this.game?.input?.keyboard?.isDown?.('Meta') ||
                this.game?.input?.keyboard?.ctrl
            );
            const isMarqueeMode = Boolean(isCtrlDown || editors.tilemapContext?.marqueeMode);
            if (activeTool === 'eraser') {
                this._renderMarquee(
                    rData,
                    { x: gridX, y: gridY, w: 1, h: 1 },
                    this.colors.invalidGhost,
                    this.colors.invalidGhostFill,
                    proj
                );
            } else if (isMarqueeMode) {
                this._renderMarquee(
                    rData,
                    { x: gridX, y: gridY, w: 1, h: 1 },
                    this.colors.selectionBlue,
                    this.colors.selectionBlueFill,
                    proj
                );
            } else if ((activeTool === 'brush' || activeTool === 'bucket') && selection && asset) {
                this._renderGhost(rData, tm, asset, selection, proj, gridX, gridY);
            } else if (activeTool === 'eyedropper') {
                this._renderHighlightRect(rData, gridX, gridY, 1, 1, this.colors.picker, proj);
            } else if (activeTool === 'select') {
                this._renderHighlightRect(rData, gridX, gridY, 1, 1, this.colors.selectionBlue, proj, 2.5);
            }
        }

        if (editors.marqueeSelection) {
            const ms = editors.marqueeSelection;
            const isEraser = editors.activeTool === 'eraser';
            const borderCol = isEraser ? this.colors.invalidGhost : this.colors.selectionBlue;
            const fillCol = isEraser ? this.colors.invalidGhostFill : this.colors.selectionBlueFill;

            this._renderMarquee(rData, ms, borderCol, fillCol, proj);
        }

        this.shape?.flush();
    }

    _renderMarquee(rData, ms, colorBorder, colorFill, proj) {
        const scaledTileW = rData.tileW * rData.scaleX;
        const scaledTileH = rData.tileH * rData.scaleY;

        const cellLocalX = ms.x * scaledTileW;
        const cellLocalY = ms.y * scaledTileH;

        const highlightW = ms.w * scaledTileW;
        const highlightH = ms.h * scaledTileH;

        const cosR = Math.cos(rData.rotation);
        const sinR = Math.sin(rData.rotation);

        const rotatedX = (cellLocalX * cosR) - (cellLocalY * sinR);
        const rotatedY = (cellLocalX * sinR) + (cellLocalY * cosR);

        const dstX = rData.tfX + rotatedX;
        const dstY = rData.tfY + rotatedY;

        const camScale = Math.max(0.001, this.game?.camera?.scale || 1);
        const borderThickness = (3 * this._getDPR()) / camScale;

        this.shape.drawParametricShape(
            "rectangle", dstX, dstY, highlightW, highlightH,
            colorFill, colorBorder, true, borderThickness, 0, 4,
            proj, rData.rotation, 1, 1, 0, 0, false, false
        );
    }

    _renderGhost(rData, tm, asset, selection, proj, gridX, gridY) {
        const scaledTileW = rData.tileW * rData.scaleX;
        const scaledTileH = rData.tileH * rData.scaleY;
        const filterMode = tm.filterMode || "pixelated"; 

        const cosR = Math.cos(rData.rotation);
        const sinR = Math.sin(rData.rotation);

        const src = this._reusableSource;
        src.w = rData.tileW;
        src.h = rData.tileH;
        const opt = this._reusableOptions;
        opt.opacity = 0.6;
        opt.filterMode = filterMode;

        for (let dy = 0; dy < selection.h; dy++) {
            for (let dx = 0; dx < selection.w; dx++) {
                const tx = gridX + dx;
                const ty = gridY + dy;
                
                const vertices = this._setTileQuadVertices(rData, scaledTileW, scaledTileH, cosR, sinR, tx, ty);

                src.x = (selection.x + dx) * rData.tileW;
                src.y = (selection.y + dy) * rData.tileH;
                
                this.image.drawQuad(
                    asset, 
                    src, 
                    vertices, 
                    opt, 
                    proj
                );
            }
        }
        this.image?.flush();
        this._renderHighlightRect(rData, gridX, gridY, selection.w, selection.h, this.colors.validGhost, proj, 2);
    }

    _renderHighlightRect(rData, gridX, gridY, w, h, color, proj, thickness = 2) {
        const camScale = Math.max(0.001, this.game?.camera?.scale || 1);
        const finalThickness = (thickness * this._getDPR()) / camScale;

        const scaledTileW = rData.tileW * rData.scaleX;
        const scaledTileH = rData.tileH * rData.scaleY;

        const cellLocalX = gridX * scaledTileW;
        const cellLocalY = gridY * scaledTileH;

        const highlightW = w * scaledTileW;
        const highlightH = h * scaledTileH;

        const cosR = Math.cos(rData.rotation);
        const sinR = Math.sin(rData.rotation);

        const rotatedX = (cellLocalX * cosR) - (cellLocalY * sinR);
        const rotatedY = (cellLocalX * sinR) + (cellLocalY * cosR);

        const dstX = rData.tfX + rotatedX;
        const dstY = rData.tfY + rotatedY;

        this.shape.drawParametricShape(
            "rectangle", dstX, dstY, highlightW, highlightH,
            [0, 0, 0, 0], color, false, finalThickness, 0, 4,
            proj, rData.rotation, 1, 1, 0, 0, false, false
        );
    }
}

__exports.default = TilemapRenderer;
};
// === Module: Renderer/Scene/UIRenderer.js ===
__reg.m["Renderer/Scene/UIRenderer.js"] = function(__require, __exports, __module) {
const { HexToVec4 } = __require("Util/HexToVec4.js");
const __imp_0 = __require("Core/Config.js"); const Config = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Renderer/Scene/RenderUtils.js"); const RenderUtils = __imp_1.default !== undefined ? __imp_1.default : __imp_1;

class UIRenderer {
    constructor(image, shape, text, game) {
        this.renderer = { image, shape, text };
        this.game = game;
        this.renderQueue = [];
        this.debugQueue = [];
        this._transPool = [];
        this._transPoolIdx = 0;
        this.borderColor = HexToVec4("#00aaff");
        this.dashedColor = [0, 0.66, 1, 0.5];
        
        this.colliderColorSolid = [0, 1, 0, 0.8]; 
        this.colliderColorTrigger = [1, 1, 0, 0.8]; 
        this.colliderColorHitbox = [1, 0.15, 0.15, 0.85];
        this.colliderColorHurtbox = [0, 0.75, 1, 0.85]; 
    }

    render(world, proj, isSceneMode = false) {
        const isEditor = Config.ENGINE_MODE === "editor";
        const uiSettings = world?.settings?.ui || { 
            active: true, width: 1920, height: 1080, showUIBorder: true 
        };

        if (!uiSettings.active || uiSettings.visible === false) return;

        if (isEditor) {
            if (isSceneMode && uiSettings.showUIBorder) {
                this._renderDashedBorder(proj, uiSettings.width, uiSettings.height);
            } else if (!isSceneMode) {
                this._renderWorkspaceGizmos(proj, uiSettings.width, uiSettings.height);
            }
        }

        this.renderQueue.length = 0;
        this.debugQueue.length = 0;
        this._transPoolIdx = 0;
        this._collectUIEntities(world, proj);
        RenderUtils.executeRenderQueue(this.renderQueue, this.renderer, proj, world);
        if (this.debugQueue.length > 0) {
            RenderUtils.executeRenderQueue(this.debugQueue, this.renderer, proj, world);
        }
    }

    _collectUIEntities(world, proj) {
        const layers = [...(world?.layersUI || [])];
        RenderUtils.sortItems(layers);

        for (const layer of layers) {
            if (!layer || layer.active === false || !layer.visible || !layer.entities) continue;
            
            const layerOpacity = layer.opacity ?? 1.0;
            const allEntities = RenderUtils.getHierarchicalOrder(layer.entities, layer);
            
            for (const entity of allEntities) {
                this._processUIEntity(entity, world, proj, layerOpacity); 
            }
        }
    }

    _processUIEntity(e, world, proj, parentOpacity) {
        if (!e || !RenderUtils.isEntityEffectivelyActive(e, world) || !RenderUtils.isEntityEffectivelyVisible(e, world)) return;

        const comps = e.components;
        if (!comps) return;

        const rawT = comps.UITransform || comps.Transform;
        if (!rawT) return;

        const absT = RenderUtils.calculateAbsoluteTransform(e, world);

        let trans = this._transPool[this._transPoolIdx];
        if (!trans) {
            trans = { x: 0, y: 0, width: 0, height: 0, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 0.5, pivotY: 0.5 };
            this._transPool[this._transPoolIdx] = trans;
        }
        this._transPoolIdx++;
        trans.x = absT.x;
        trans.y = absT.y;
        trans.width = absT.width || 0;
        trans.height = absT.height || 0;
        trans.rotation = (absT.rotation || 0) * (Math.PI / 180);
        trans.scaleX = absT.scaleX ?? 1;
        trans.scaleY = absT.scaleY ?? 1;
        trans.pivotX = absT.pivotX ?? 0.5;
        trans.pivotY = absT.pivotY ?? 0.5;

        const currentOpacity = (e.opacity ?? 1) * parentOpacity;
        const flipX = rawT.flipX || false;
        const flipY = rawT.flipY || false;
        const entityId = e.id;

        if (comps.SpriteRenderer) {
            RenderUtils.processSprite(comps, currentOpacity, flipX, flipY, rawT, world, this.renderQueue, trans);
        }
        
        if (comps.ShapeRenderer) {
            RenderUtils.processShape(comps, currentOpacity, flipX, flipY, entityId, this.renderQueue, trans);
        }

        if (comps.TextRenderer) {
            RenderUtils.processText(comps, currentOpacity, flipX, flipY, rawT, world, this.renderQueue, trans);
        }

        RenderUtils.processColliderDebug(comps, absT, trans, this.debugQueue, this.colliderColorSolid, this.colliderColorTrigger, this.colliderColorHitbox, this.colliderColorHurtbox, world?.settings?.colliders);
    }

    _renderWorkspaceGizmos(proj, w, h) {
        RenderUtils.drawShape(
            this.renderer.shape,
            { type: "rectStroke", color: this.borderColor, thickness: 4 },
            { x: 0, y: 0, width: w, height: h, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 0, pivotY: 0 },
            proj, null, null
        );
        this.renderer.shape?.flush();
    }

    _renderDashedBorder(proj, width, height) {
        const scale = this.game?.camera?.scale || 1;
        const dashLen = 20 / scale;
        const gapLen = 10 / scale;
        const shape = this.renderer.shape;

        RenderUtils.drawDashedLine(shape, 0, 0, width, 0, dashLen, gapLen, 2 / scale, this.dashedColor, proj);
        RenderUtils.drawDashedLine(shape, width, 0, width, height, dashLen, gapLen, 2 / scale, this.dashedColor, proj);
        RenderUtils.drawDashedLine(shape, width, height, 0, height, dashLen, gapLen, 2 / scale, this.dashedColor, proj);
        RenderUtils.drawDashedLine(shape, 0, height, 0, 0, dashLen, gapLen, 2 / scale, this.dashedColor, proj);
        shape?.flush();
    }
}
__exports.default = UIRenderer;
};
// === Module: Renderer/Scene/WorldRenderer.js ===
__reg.m["Renderer/Scene/WorldRenderer.js"] = function(__require, __exports, __module) {
const __imp_0 = __require("Core/Config.js"); const Config = __imp_0.default !== undefined ? __imp_0.default : __imp_0;
const __imp_1 = __require("Renderer/Scene/RenderUtils.js"); const RenderUtils = __imp_1.default !== undefined ? __imp_1.default : __imp_1;
const { TilemapMath } = __require("System/TilemapSystem/TilemapMath.js");

class WorldRenderer { 
    constructor(image, text, shape, game, tilemapRenderer) {
        this.game = game;
        this.renderer = { image, text, shape };
        this.tilemapRenderer = tilemapRenderer;
        this.renderQueue = [];
        this.debugQueue = [];
        this._transPool = [];
        this._transPoolIdx = 0;
        
        this.boundsColor = [0.7, 0, 1, 0.6];
        this.colliderColorSolid = [0, 1, 0, 0.8]; 
        this.colliderColorTrigger = [1, 1, 0, 0.8]; 
        this.colliderColorHitbox = [1, 0.15, 0.15, 0.85];
        this.colliderColorHurtbox = [0, 0.75, 1, 0.85];
        this._viewBounds = null;
    }

    render(world, proj, alpha = 1.0, isUIMode = false) {
        const cam = this.game?.camera;
        const canvas = this.game?.renderer?.canvas;
        if (cam && canvas && canvas.width > 0 && canvas.height > 0) {
            const scale = Math.max(0.0001, cam.scale || 1);
            const halfW = (canvas.width / scale) * 0.5;
            const halfH = (canvas.height / scale) * 0.5;
            this._viewBounds = {
                left: cam.x - halfW,
                right: cam.x + halfW,
                top: cam.y - halfH,
                bottom: cam.y + halfH
            };
        } else {
            this._viewBounds = null;
        }

        const { activeTabId, tabs, tilemapContext } = world?._editors || {};
        const activeTab = tabs?.find(t => String(t.id) === String(activeTabId));
        const isIsolationMode = activeTab
            ? activeTab.type === "tilemap"
            : (Boolean(activeTabId) && String(activeTabId) !== "scene" && Boolean(RenderUtils.findEntityById(world, activeTabId)?.components?.Tilemap));

        if (world?._editors) {
            world._editors.isIsolationMode = isIsolationMode;
        }

        if (world?.gridRenderer && !isIsolationMode && !isUIMode) {
            this._flushAll();
            world.gridRenderer(this.renderer.shape, proj);
            this.renderer.shape?.flush();
        }

        const isWorldActive = world?.settings?.world?.active !== false && world?.settings?.world?.visible !== false;

        if (Config.ENGINE_MODE === 'editor' && !isIsolationMode && isWorldActive) {
            this._renderWorldBounds(world, proj);
        }

        this.renderQueue.length = 0;
        this.debugQueue.length = 0;
        this._transPoolIdx = 0;
        this._collectRenderables(world, activeTabId, isIsolationMode, isUIMode, tilemapContext, proj, alpha);
        RenderUtils.executeRenderQueue(this.renderQueue, this.renderer, proj, world);
        if (this.debugQueue.length > 0) {
            RenderUtils.executeRenderQueue(this.debugQueue, this.renderer, proj, world);
        }

        if (isIsolationMode) {
            const activeEntity = RenderUtils.findEntityById(world, activeTabId);
            if (activeEntity?.components?.Tilemap) {
                this._flushAll();
                this.tilemapRenderer?.renderOnlyGizmos(activeEntity, world, proj);
                this._flushAll();
            }
        }
    }

    _collectRenderables(world, activeTabId, isIsolationMode, isUIMode, tilemapContext, proj, alpha = 1.0) {
        const isEditor = Config.ENGINE_MODE === 'editor';
        const isWorldActive = world?.settings?.world?.active !== false && world?.settings?.world?.visible !== false;
        const layers = [...(world?.layersWorld || [])]; 
        RenderUtils.sortItems(layers);

        for (let li = 0; li < layers.length; li++) {
            const layer = layers[li];
            if (!layer || layer.active === false || layer.visible === false || !layer.entities) continue;

            const isUILayer = layer.scriptId === 'ui' || layer.scriptId?.toLowerCase().includes('ui') || (world?.layersUI?.includes(layer));
            if (isUILayer || !isWorldActive) continue;

            const layerOpacity = layer.opacity ?? 1.0; 
            const allEntities = RenderUtils.getHierarchicalOrder(layer.entities, layer);

            for (const e of allEntities) {
                const isEntityUI = e?.type === 'ui' || e?.type === 'ui_entity' || e?.components?.UITransform || isUILayer;
                if (isEntityUI) continue;

                let entityVisualOpacity = layerOpacity; 

                if (isIsolationMode && String(e.id) !== String(activeTabId)) {
                    if (tilemapContext && !tilemapContext.showOthers) continue;
                    if (tilemapContext) entityVisualOpacity *= tilemapContext.opacity; 
                }
                
                if (isEditor && isUIMode) {
                    if (!isEntityUI) {
                        entityVisualOpacity *= 0.3; 
                    }
                }

                this._processEntity(e, world, proj, entityVisualOpacity, alpha);
            }
        }
    }

    _processEntity(e, world, proj, parentOpacity = 1.0, alpha = 1.0) {
        if (!e || !RenderUtils.isEntityEffectivelyActive(e, world) || !RenderUtils.isEntityEffectivelyVisible(e, world)) return;

        const currentOpacity = (e.opacity ?? 1) * parentOpacity;
        const comps = e.components;
        if (!comps) return;

        const rawT = comps.UITransform || comps.Transform;
        
        if (rawT) {
            if (comps.Tilemap && this.tilemapRenderer) {
                const tm = comps.Tilemap;
                const bounds = TilemapMath.getBounds(tm);
                
                if (rawT.width !== bounds.width || rawT.height !== bounds.height) {
                    rawT.width = bounds.width;
                    rawT.height = bounds.height;
                }

                this.renderQueue.push({
                    type: "tilemap",
                    entity: e,
                    opacity: currentOpacity,
                    tilemapRenderer: this.tilemapRenderer
                });
                return;
            }

            const absT = RenderUtils.calculateAbsoluteTransform(e, world);
            let renderX = absT.x;
            let renderY = absT.y;
            let renderRotDeg = absT.rotation || 0;

            if (Config.ENGINE_MODE === 'runtime' && alpha < 1 && e._prevTransform && comps.Physics?.enabled && !e.parentId) {
                const t = Math.max(0, Math.min(1, alpha));
                const prev = e._prevTransform;
                renderX = prev.x + (renderX - prev.x) * t;
                renderY = prev.y + (renderY - prev.y) * t;
                let rotDiff = (renderRotDeg - (prev.rotation || 0)) % 360;
                if (rotDiff < -180) rotDiff += 360;
                if (rotDiff > 180) rotDiff -= 360;
                renderRotDeg = (prev.rotation || 0) + rotDiff * t;
            }

            const hasCustomShape = Boolean(
                comps.ShapeRenderer &&
                !comps.ShapeRenderer.lockToTransform &&
                Array.isArray(comps.ShapeRenderer.elements) &&
                comps.ShapeRenderer.elements.length > 0
            );
            if (this._viewBounds && !hasCustomShape) {
                const bw = Math.abs((absT.width || 0) * (absT.scaleX ?? 1));
                const bh = Math.abs((absT.height || 0) * (absT.scaleY ?? 1));
                if (bw > 0 || bh > 0) {
                    const radius = Math.hypot(bw, bh) + 64;
                    const vb = this._viewBounds;
                    if (
                        renderX + radius < vb.left ||
                        renderX - radius > vb.right ||
                        renderY + radius < vb.top ||
                        renderY - radius > vb.bottom
                    ) {
                        return;
                    }
                }
            }

            let trans = this._transPool[this._transPoolIdx];
            if (!trans) {
                trans = { x: 0, y: 0, width: 0, height: 0, rotation: 0, scaleX: 1, scaleY: 1, pivotX: 0.5, pivotY: 0.5 };
                this._transPool[this._transPoolIdx] = trans;
            }
            this._transPoolIdx++;
            trans.x = renderX;
            trans.y = renderY;
            trans.width = absT.width || 0;
            trans.height = absT.height || 0;
            trans.rotation = renderRotDeg * (Math.PI / 180);
            trans.scaleX = absT.scaleX ?? 1;
            trans.scaleY = absT.scaleY ?? 1;
            trans.pivotX = absT.pivotX ?? 0.5;
            trans.pivotY = absT.pivotY ?? 0.5;

            const flipX = rawT.flipX || false;
            const flipY = rawT.flipY || false;
            absT.flipX = flipX;
            const entityId = e.id;

            if (comps.SpriteRenderer) {
                RenderUtils.processSprite(comps, currentOpacity, flipX, flipY, rawT, world, this.renderQueue, trans);
            }

            if (comps.ShapeRenderer) {
                RenderUtils.processShape(comps, currentOpacity, flipX, flipY, entityId, this.renderQueue, trans);
            }

            RenderUtils.processColliderDebug(comps, absT, trans, this.debugQueue, this.colliderColorSolid, this.colliderColorTrigger, this.colliderColorHitbox, this.colliderColorHurtbox, world?.settings?.colliders);

            if (comps.TextRenderer) {
                RenderUtils.processText(comps, currentOpacity, flipX, flipY, rawT, world, this.renderQueue, trans);
            }
        }
    }

    _renderWorldBounds(world, proj) {
        const bounds = world?.settings?.worldBounds;
        if (!bounds || !bounds.active) return;
        const { x1, y1, x2, y2 } = bounds;
        const scale = this.game?.camera?.scale || 1;
        const dashLen = 40 / scale;
        const gapLen = 20 / scale;
        const thickness = 4 / scale;
        const shape = this.renderer.shape;

        RenderUtils.drawDashedLine(shape, x1, y1, x2, y1, dashLen, gapLen, thickness, this.boundsColor, proj);
        RenderUtils.drawDashedLine(shape, x2, y1, x2, y2, dashLen, gapLen, thickness, this.boundsColor, proj);
        RenderUtils.drawDashedLine(shape, x2, y2, x1, y2, dashLen, gapLen, thickness, this.boundsColor, proj);
        RenderUtils.drawDashedLine(shape, x1, y2, x1, y1, dashLen, gapLen, thickness, this.boundsColor, proj);
        shape?.flush();
    }

    _flushAll() {
        this.renderer.image?.flush();
        this.renderer.shape?.flush();
        this.renderer.text?.flush();
    }
}
__exports.default = WorldRenderer;
};
// === Module: Assets/Fonts/defaultFont.js ===
__reg.m["Assets/Fonts/defaultFont.js"] = function(__require, __exports, __module) {
const DEFAULT_FONT_XML = `
<font>
    <info face="1767337874091-inter" size="42" bold="0" italic="0" charset="" unicode="1" stretchH="100" smooth="1" aa="1" padding="4,4,4,4" spacing="0,0" outline="0"/>
    <common lineHeight="51" base="41" scaleW="512" scaleH="512" pages="1" packed="0" alphaChnl="0" redChnl="0" greenChnl="0" blueChnl="0"/>
    <pages>
        <page id="0" file="1767337874091-inter.png"/>
    </pages>
    <distanceField fieldType="msdf" distanceRange="8"/>
    <chars count="95">
        <char id="124" index="1454" char="|" width="11" height="58" xoffset="1" yoffset="-3" xadvance="13" chnl="15" x="0" y="0" page="0"/>
        <char id="36" index="1307" char="$" width="30" height="48" xoffset="-2" yoffset="2" xadvance="26" chnl="15" x="12" y="0" page="0"/>
        <char id="106" index="719" char="j" width="16" height="48" xoffset="-5" yoffset="6" xadvance="9" chnl="15" x="43" y="0" page="0"/>
        <char id="87" index="459" char="W" width="47" height="39" xoffset="-3" yoffset="6" xadvance="41" chnl="15" x="60" y="0" page="0"/>
        <char id="40" index="1435" char="(" width="17" height="46" xoffset="0" yoffset="5" xadvance="14" chnl="15" x="108" y="0" page="0"/>
        <char id="41" index="1436" char=")" width="17" height="46" xoffset="-2" yoffset="5" xadvance="14" chnl="15" x="0" y="59" page="0"/>
        <char id="64" index="1443" char="@" width="44" height="46" xoffset="-2" yoffset="7" xadvance="41" chnl="15" x="60" y="40" page="0"/>
        <char id="91" index="1437" char="[" width="16" height="46" xoffset="0" yoffset="5" xadvance="14" chnl="15" x="105" y="47" page="0"/>
        <char id="93" index="1439" char="]" width="16" height="46" xoffset="-2" yoffset="5" xadvance="14" chnl="15" x="18" y="49" page="0"/>
        <char id="123" index="1441" char="{" width="20" height="46" xoffset="-1" yoffset="5" xadvance="17" chnl="15" x="35" y="49" page="0"/>
        <char id="125" index="1442" char="}" width="20" height="46" xoffset="-2" yoffset="5" xadvance="17" chnl="15" x="56" y="87" page="0"/>
        <char id="47" index="1453" char="/" width="21" height="45" xoffset="-3" yoffset="5" xadvance="14" chnl="15" x="77" y="87" page="0"/>
        <char id="92" index="1456" char="\" width="21" height="45" xoffset="-3" yoffset="5" xadvance="14" chnl="15" x="18" y="96" page="0"/>
        <char id="81" index="382" char="Q" width="35" height="42" xoffset="-2" yoffset="6" xadvance="32" chnl="15" x="0" y="142" page="0"/>
        <char id="37" index="1742" char="%" width="39" height="40" xoffset="0" yoffset="6" xadvance="38" chnl="15" x="0" y="185" page="0"/>
        <char id="83" index="397" char="S" width="30" height="40" xoffset="-2" yoffset="6" xadvance="26" chnl="15" x="36" y="142" page="0"/>
        <char id="103" index="658" char="g" width="28" height="40" xoffset="-2" yoffset="14" xadvance="25" chnl="15" x="40" y="183" page="0"/>
        <char id="33" index="1425" char="!" width="13" height="39" xoffset="-1" yoffset="6" xadvance="11" chnl="15" x="40" y="96" page="0"/>
        <char id="35" index="1451" char="#" width="33" height="39" xoffset="-4" yoffset="6" xadvance="26" chnl="15" x="67" y="134" page="0"/>
        <char id="38" index="1423" char="&amp;" width="32" height="39" xoffset="-2" yoffset="6" xadvance="26" chnl="15" x="99" y="94" page="0"/>
        <char id="48" index="1339" char="0" width="30" height="39" xoffset="-2" yoffset="6" xadvance="26" chnl="15" x="122" y="47" page="0"/>
        <char id="49" index="1340" char="1" width="19" height="39" xoffset="-3" yoffset="6" xadvance="16" chnl="15" x="126" y="0" page="0"/>
        <char id="50" index="1341" char="2" width="28" height="39" xoffset="-2" yoffset="6" xadvance="24" chnl="15" x="146" y="0" page="0"/>
        <char id="51" index="1343" char="3" width="29" height="39" xoffset="-2" yoffset="6" xadvance="25" chnl="15" x="69" y="174" page="0"/>
        <char id="52" index="1344" char="4" width="31" height="39" xoffset="-2" yoffset="6" xadvance="26" chnl="15" x="69" y="214" page="0"/>
        <char id="53" index="1345" char="5" width="28" height="39" xoffset="-2" yoffset="6" xadvance="25" chnl="15" x="99" y="174" page="0"/>
        <char id="54" index="1347" char="6" width="29" height="39" xoffset="-2" yoffset="6" xadvance="25" chnl="15" x="101" y="134" page="0"/>
        <char id="55" index="1348" char="7" width="28" height="39" xoffset="-3" yoffset="6" xadvance="23" chnl="15" x="101" y="214" page="0"/>
        <char id="56" index="1349" char="8" width="29" height="39" xoffset="-2" yoffset="6" xadvance="25" chnl="15" x="128" y="174" page="0"/>
        <char id="57" index="1350" char="9" width="29" height="39" xoffset="-2" yoffset="6" xadvance="25" chnl="15" x="131" y="134" page="0"/>
        <char id="63" index="1429" char="?" width="26" height="39" xoffset="-3" yoffset="6" xadvance="22" chnl="15" x="130" y="214" page="0"/>
        <char id="65" index="2" char="A" width="35" height="39" xoffset="-3" yoffset="6" xadvance="28" chnl="15" x="157" y="214" page="0"/>
        <char id="66" index="65" char="B" width="30" height="39" xoffset="-1" yoffset="6" xadvance="27" chnl="15" x="158" y="174" page="0"/>
        <char id="67" index="73" char="C" width="34" height="39" xoffset="-2" yoffset="6" xadvance="30" chnl="15" x="132" y="87" page="0"/>
        <char id="68" index="84" char="D" width="32" height="39" xoffset="-1" yoffset="6" xadvance="30" chnl="15" x="153" y="40" page="0"/>
        <char id="69" index="95" char="E" width="27" height="39" xoffset="-1" yoffset="6" xadvance="25" chnl="15" x="175" y="0" page="0"/>
        <char id="70" index="137" char="F" width="27" height="39" xoffset="-1" yoffset="6" xadvance="24" chnl="15" x="161" y="127" page="0"/>
        <char id="71" index="141" char="G" width="35" height="39" xoffset="-2" yoffset="6" xadvance="31" chnl="15" x="167" y="80" page="0"/>
        <char id="72" index="161" char="H" width="32" height="39" xoffset="-1" yoffset="6" xadvance="30" chnl="15" x="186" y="40" page="0"/>
        <char id="73" index="197" char="I" width="12" height="39" xoffset="-1" yoffset="6" xadvance="10" chnl="15" x="203" y="0" page="0"/>
        <char id="74" index="266" char="J" width="26" height="39" xoffset="-2" yoffset="6" xadvance="23" chnl="15" x="216" y="0" page="0"/>
        <char id="75" index="271" char="K" width="31" height="39" xoffset="-1" yoffset="6" xadvance="27" chnl="15" x="219" y="40" page="0"/>
        <char id="76" index="281" char="L" width="26" height="39" xoffset="-1" yoffset="6" xadvance="23" chnl="15" x="203" y="80" page="0"/>
        <char id="77" index="292" char="M" width="38" height="39" xoffset="-1" yoffset="6" xadvance="37" chnl="15" x="193" y="120" page="0"/>
        <char id="78" index="300" char="N" width="32" height="39" xoffset="-1" yoffset="6" xadvance="31" chnl="15" x="189" y="160" page="0"/>
        <char id="79" index="321" char="O" width="35" height="39" xoffset="-2" yoffset="6" xadvance="32" chnl="15" x="193" y="200" page="0"/>
        <char id="80" index="375" char="P" width="29" height="39" xoffset="-1" yoffset="6" xadvance="26" chnl="15" x="222" y="160" page="0"/>
        <char id="82" index="384" char="R" width="30" height="39" xoffset="-1" yoffset="6" xadvance="27" chnl="15" x="243" y="0" page="0"/>
        <char id="84" index="411" char="T" width="31" height="39" xoffset="-3" yoffset="6" xadvance="26" chnl="15" x="230" y="80" page="0"/>
        <char id="85" index="424" char="U" width="32" height="39" xoffset="-1" yoffset="6" xadvance="30" chnl="15" x="232" y="120" page="0"/>
        <char id="86" index="456" char="V" width="35" height="39" xoffset="-3" yoffset="6" xadvance="28" chnl="15" x="251" y="40" page="0"/>
        <char id="88" index="466" char="X" width="34" height="39" xoffset="-3" yoffset="6" xadvance="28" chnl="15" x="274" y="0" page="0"/>
        <char id="89" index="472" char="Y" width="34" height="39" xoffset="-3" yoffset="6" xadvance="28" chnl="15" x="262" y="80" page="0"/>
        <char id="90" index="496" char="Z" width="30" height="39" xoffset="-2" yoffset="6" xadvance="26" chnl="15" x="287" y="40" page="0"/>
        <char id="98" index="578" char="b" width="28" height="39" xoffset="-1" yoffset="6" xadvance="25" chnl="15" x="40" y="224" page="0"/>
        <char id="100" index="597" char="d" width="28" height="39" xoffset="-2" yoffset="6" xadvance="25" chnl="15" x="309" y="0" page="0"/>
        <char id="102" index="647" char="f" width="21" height="39" xoffset="-4" yoffset="6" xadvance="14" chnl="15" x="0" y="226" page="0"/>
        <char id="104" index="670" char="h" width="26" height="39" xoffset="-1" yoffset="6" xadvance="24" chnl="15" x="338" y="0" page="0"/>
        <char id="105" index="689" char="i" width="13" height="39" xoffset="-2" yoffset="6" xadvance="9" chnl="15" x="22" y="226" page="0"/>
        <char id="107" index="727" char="k" width="27" height="39" xoffset="-1" yoffset="6" xadvance="22" chnl="15" x="365" y="0" page="0"/>
        <char id="108" index="736" char="l" width="12" height="39" xoffset="-1" yoffset="6" xadvance="9" chnl="15" x="393" y="0" page="0"/>
        <char id="112" index="843" char="p" width="28" height="39" xoffset="-1" yoffset="14" xadvance="25" chnl="15" x="406" y="0" page="0"/>
        <char id="113" index="849" char="q" width="28" height="39" xoffset="-2" yoffset="14" xadvance="25" chnl="15" x="435" y="0" page="0"/>
        <char id="119" index="982" char="w" width="39" height="30" xoffset="-3" yoffset="15" xadvance="33" chnl="15" x="464" y="0" page="0"/>
        <char id="121" index="996" char="y" width="29" height="39" xoffset="-3" yoffset="15" xadvance="22" chnl="15" x="464" y="31" page="0"/>
        <char id="109" index="766" char="m" width="38" height="31" xoffset="-1" yoffset="14" xadvance="36" chnl="15" x="318" y="40" page="0"/>
        <char id="59" index="1506" char=";" width="14" height="36" xoffset="-2" yoffset="16" xadvance="11" chnl="15" x="494" y="31" page="0"/>
        <char id="116" index="888" char="t" width="20" height="36" xoffset="-4" yoffset="9" xadvance="13" chnl="15" x="357" y="40" page="0"/>
        <char id="97" index="507" char="a" width="26" height="31" xoffset="-2" yoffset="14" xadvance="23" chnl="15" x="318" y="72" page="0"/>
        <char id="99" index="586" char="c" width="27" height="31" xoffset="-2" yoffset="14" xadvance="23" chnl="15" x="378" y="40" page="0"/>
        <char id="101" index="614" char="e" width="28" height="31" xoffset="-2" yoffset="14" xadvance="23" chnl="15" x="406" y="40" page="0"/>
        <char id="110" index="773" char="n" width="26" height="31" xoffset="-1" yoffset="14" xadvance="24" chnl="15" x="435" y="40" page="0"/>
        <char id="111" index="790" char="o" width="28" height="31" xoffset="-2" yoffset="14" xadvance="24" chnl="15" x="462" y="71" page="0"/>
        <char id="114" index="852" char="r" width="19" height="31" xoffset="-1" yoffset="14" xadvance="15" chnl="15" x="297" y="80" page="0"/>
        <char id="115" index="871" char="s" width="25" height="31" xoffset="-2" yoffset="14" xadvance="21" chnl="15" x="378" y="72" page="0"/>
        <char id="117" index="913" char="u" width="26" height="31" xoffset="-1" yoffset="15" xadvance="24" chnl="15" x="345" y="77" page="0"/>
        <char id="58" index="1503" char=":" width="13" height="30" xoffset="-1" yoffset="16" xadvance="11" chnl="15" x="0" y="106" page="0"/>
        <char id="60" index="1514" char="&lt;" width="27" height="30" xoffset="-1" yoffset="14" xadvance="27" chnl="15" x="317" y="104" page="0"/>
        <char id="62" index="1515" char=">" width="27" height="30" xoffset="0" yoffset="14" xadvance="27" chnl="15" x="265" y="120" page="0"/>
        <char id="118" index="978" char="v" width="29" height="30" xoffset="-3" yoffset="15" xadvance="22" chnl="15" x="404" y="72" page="0"/>
        <char id="120" index="991" char="x" width="28" height="30" xoffset="-3" yoffset="15" xadvance="22" chnl="15" x="404" y="103" page="0"/>
        <char id="122" index="1020" char="z" width="25" height="30" xoffset="-2" yoffset="15" xadvance="21" chnl="15" x="434" y="72" page="0"/>
        <char id="126" index="1526" char="~" width="29" height="16" xoffset="-1" yoffset="21" xadvance="27" chnl="15" x="372" y="104" page="0"/>
        <char id="43" index="1520" char="+" width="28" height="28" xoffset="0" yoffset="15" xadvance="27" chnl="15" x="345" y="121" page="0"/>
        <char id="95" index="1541" char="_" width="27" height="11" xoffset="-4" yoffset="37" xadvance="19" chnl="15" x="374" y="121" page="0"/>
        <char id="61" index="1518" char="=" width="26" height="20" xoffset="0" yoffset="19" xadvance="27" chnl="15" x="374" y="133" page="0"/>
        <char id="42" index="1545" char="*" width="24" height="25" xoffset="-2" yoffset="6" xadvance="20" chnl="15" x="293" y="135" page="0"/>
        <char id="94" index="1544" char="^" width="24" height="21" xoffset="-3" yoffset="7" xadvance="19" chnl="15" x="318" y="135" page="0"/>
        <char id="45" index="1457" char="-" width="21" height="11" xoffset="-1" yoffset="23" xadvance="19" chnl="15" x="491" y="71" page="0"/>
        <char id="34" index="1483" char="&quot;" width="18" height="19" xoffset="0" yoffset="6" xadvance="18" chnl="15" x="297" y="112" page="0"/>
        <char id="39" index="1482" char="'" width="12" height="19" xoffset="0" yoffset="6" xadvance="12" chnl="15" x="491" y="83" page="0"/>
        <char id="44" index="1499" char="," width="14" height="19" xoffset="-2" yoffset="33" xadvance="11" chnl="15" x="265" y="151" page="0"/>
        <char id="96" index="1752" char="\`" width="15" height="14" xoffset="-2" yoffset="6" xadvance="12" chnl="15" x="343" y="150" page="0"/>
        <char id="46" index="1500" char="." width="13" height="13" xoffset="-1" yoffset="32" xadvance="11" chnl="15" x="359" y="150" page="0"/>
        <char id="32" index="1775" char=" " width="0" height="0" xoffset="-4" yoffset="37" xadvance="11" chnl="15" x="77" y="133" page="0"/>
    </chars>
    <kernings count="153">
        <kerning first="34" second="38" amount="-1"/>
        <kerning first="34" second="44" amount="-3"/>
        <kerning first="34" second="46" amount="-3"/>
        <kerning first="34" second="52" amount="-3"/>
        <kerning first="38" second="34" amount="-1"/>
        <kerning first="38" second="39" amount="-1"/>
        <kerning first="38" second="92" amount="-3"/>
        <kerning first="39" second="38" amount="-1"/>
        <kerning first="39" second="44" amount="-3"/>
        <kerning first="39" second="46" amount="-3"/>
        <kerning first="39" second="52" amount="-3"/>
        <kerning first="42" second="38" amount="-1"/>
        <kerning first="42" second="44" amount="-6"/>
        <kerning first="42" second="46" amount="-6"/>
        <kerning first="42" second="52" amount="-2"/>
        <kerning first="42" second="64" amount="0"/>
        <kerning first="42" second="95" amount="-3"/>
        <kerning first="43" second="50" amount="-1"/>
        <kerning first="43" second="51" amount="0"/>
        <kerning first="43" second="55" amount="-1"/>
        <kerning first="43" second="92" amount="-2"/>
        <kerning first="44" second="34" amount="-3"/>
        <kerning first="44" second="39" amount="-3"/>
        <kerning first="44" second="48" amount="-1"/>
        <kerning first="44" second="49" amount="-4"/>
        <kerning first="44" second="50" amount="0"/>
        <kerning first="44" second="51" amount="-1"/>
        <kerning first="44" second="53" amount="-1"/>
        <kerning first="44" second="54" amount="-1"/>
        <kerning first="44" second="55" amount="-1"/>
        <kerning first="44" second="56" amount="-1"/>
        <kerning first="44" second="57" amount="0"/>
        <kerning first="44" second="63" amount="-5"/>
        <kerning first="44" second="64" amount="-2"/>
        <kerning first="45" second="50" amount="-1"/>
        <kerning first="45" second="51" amount="0"/>
        <kerning first="45" second="55" amount="-1"/>
        <kerning first="45" second="92" amount="-2"/>
        <kerning first="46" second="34" amount="-3"/>
        <kerning first="46" second="39" amount="-3"/>
        <kerning first="46" second="48" amount="-1"/>
        <kerning first="46" second="49" amount="-4"/>
        <kerning first="46" second="50" amount="0"/>
        <kerning first="46" second="51" amount="-1"/>
        <kerning first="46" second="53" amount="-1"/>
        <kerning first="46" second="54" amount="-1"/>
        <kerning first="46" second="55" amount="-1"/>
        <kerning first="46" second="56" amount="-1"/>
        <kerning first="46" second="57" amount="0"/>
        <kerning first="46" second="63" amount="-5"/>
        <kerning first="46" second="64" amount="-2"/>
        <kerning first="47" second="44" amount="-2"/>
        <kerning first="47" second="46" amount="-2"/>
        <kerning first="48" second="44" amount="-1"/>
        <kerning first="48" second="46" amount="-1"/>
        <kerning first="48" second="55" amount="-1"/>
        <kerning first="48" second="92" amount="-1"/>
        <kerning first="48" second="95" amount="-2"/>
        <kerning first="50" second="52" amount="-1"/>
        <kerning first="51" second="42" amount="-1"/>
        <kerning first="51" second="44" amount="-1"/>
        <kerning first="51" second="46" amount="-1"/>
        <kerning first="51" second="94" amount="-1"/>
        <kerning first="52" second="42" amount="-1"/>
        <kerning first="52" second="44" amount="-1"/>
        <kerning first="52" second="46" amount="-1"/>
        <kerning first="52" second="49" amount="-1"/>
        <kerning first="52" second="55" amount="-1"/>
        <kerning first="52" second="94" amount="-1"/>
        <kerning first="53" second="42" amount="0"/>
        <kerning first="53" second="44" amount="-1"/>
        <kerning first="53" second="46" amount="-1"/>
        <kerning first="53" second="49" amount="0"/>
        <kerning first="53" second="94" amount="0"/>
        <kerning first="54" second="44" amount="-1"/>
        <kerning first="54" second="46" amount="-1"/>
        <kerning first="54" second="95" amount="-2"/>
        <kerning first="55" second="35" amount="-2"/>
        <kerning first="55" second="37" amount="0"/>
        <kerning first="55" second="38" amount="-2"/>
        <kerning first="55" second="42" amount="0"/>
        <kerning first="55" second="44" amount="-5"/>
        <kerning first="55" second="46" amount="-5"/>
        <kerning first="55" second="48" amount="-1"/>
        <kerning first="55" second="51" amount="-1"/>
        <kerning first="55" second="52" amount="-2"/>
        <kerning first="55" second="53" amount="0"/>
        <kerning first="55" second="54" amount="-1"/>
        <kerning first="55" second="55" amount="1"/>
        <kerning first="55" second="56" amount="-1"/>
        <kerning first="55" second="57" amount="0"/>
        <kerning first="55" second="58" amount="-1"/>
        <kerning first="55" second="59" amount="-1"/>
        <kerning first="55" second="60" amount="-4"/>
        <kerning first="55" second="94" amount="0"/>
        <kerning first="55" second="95" amount="-7"/>
        <kerning first="56" second="42" amount="-1"/>
        <kerning first="56" second="44" amount="-1"/>
        <kerning first="56" second="46" amount="-1"/>
        <kerning first="56" second="94" amount="-1"/>
        <kerning first="57" second="44" amount="-1"/>
        <kerning first="57" second="46" amount="-1"/>
        <kerning first="57" second="55" amount="-1"/>
        <kerning first="57" second="92" amount="-1"/>
        <kerning first="57" second="95" amount="-2"/>
        <kerning first="58" second="92" amount="-3"/>
        <kerning first="59" second="92" amount="-3"/>
        <kerning first="61" second="92" amount="-3"/>
        <kerning first="62" second="55" amount="-3"/>
        <kerning first="62" second="92" amount="-3"/>
        <kerning first="64" second="44" amount="-2"/>
        <kerning first="64" second="46" amount="-2"/>
        <kerning first="64" second="47" amount="-2"/>
        <kerning first="64" second="92" amount="-1"/>
        <kerning first="64" second="95" amount="-2"/>
        <kerning first="92" second="34" amount="-3"/>
        <kerning first="92" second="39" amount="-3"/>
        <kerning first="92" second="42" amount="-3"/>
        <kerning first="92" second="43" amount="-1"/>
        <kerning first="92" second="45" amount="-1"/>
        <kerning first="92" second="47" amount="1"/>
        <kerning first="92" second="48" amount="-1"/>
        <kerning first="92" second="49" amount="-2"/>
        <kerning first="92" second="54" amount="-1"/>
        <kerning first="92" second="61" amount="-2"/>
        <kerning first="92" second="63" amount="-3"/>
        <kerning first="92" second="64" amount="-1"/>
        <kerning first="92" second="92" amount="-2"/>
        <kerning first="92" second="94" amount="-3"/>
        <kerning first="92" second="126" amount="-1"/>
        <kerning first="94" second="38" amount="-1"/>
        <kerning first="94" second="44" amount="-6"/>
        <kerning first="94" second="46" amount="-6"/>
        <kerning first="94" second="52" amount="-2"/>
        <kerning first="94" second="64" amount="0"/>
        <kerning first="94" second="95" amount="-3"/>
        <kerning first="95" second="42" amount="-3"/>
        <kerning first="95" second="48" amount="-2"/>
        <kerning first="95" second="49" amount="-5"/>
        <kerning first="95" second="51" amount="-2"/>
        <kerning first="95" second="52" amount="-2"/>
        <kerning first="95" second="53" amount="-2"/>
        <kerning first="95" second="54" amount="-2"/>
        <kerning first="95" second="56" amount="-2"/>
        <kerning first="95" second="57" amount="-2"/>
        <kerning first="95" second="64" amount="-2"/>
        <kerning first="95" second="92" amount="-3"/>
        <kerning first="95" second="94" amount="-3"/>
        <kerning first="95" second="124" amount="1"/>
        <kerning first="126" second="50" amount="-1"/>
        <kerning first="126" second="51" amount="0"/>
        <kerning first="126" second="55" amount="-1"/>
        <kerning first="126" second="92" amount="-2"/>
    </kernings>
</font>
`;

const DEFAULT_FONT_TEXTURE_B64 = "data:image/png;base64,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X9blZX35ZQCw2lnHvtGpOvU9Hftfbqpj38fNsY69n7Ozun370AcffNXhUO/e1c1NvX5dL17UixcBAL911rGvdapO/QDH/ttNdez7Op0uqovqZ72/QwDANzvr2B85Vad+oGO/dVMdAwB+XM469UdOHatjP8ipLjp1Uf0sAODHZAIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHUmAGCdCQBYZwIA1pkAgHX+A/hsoznIyL12AAAAAElFTkSuQmCC";
__exports.DEFAULT_FONT_XML = DEFAULT_FONT_XML;
__exports.DEFAULT_FONT_TEXTURE_B64 = DEFAULT_FONT_TEXTURE_B64;
};
})();
//# sourceMappingURL=lupis.renderer.js.map
