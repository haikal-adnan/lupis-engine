import { HexToVec4 } from "../../Util/HexToVec4.js";

export default class ShapeRenderer {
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