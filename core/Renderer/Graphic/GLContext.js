import Config from "../../Core/Config.js";
import { POWER_PREFERENCES } from "../../Schema/resourceSettings.js";

export default class GLContext {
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
