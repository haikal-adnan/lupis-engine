// Pixel-space ShapeRenderer custom shape builder that always emits fresh element arrays for _topologyCache
export function createShapeBuilder(entity) {
  const tf = entity?.components?.Transform || entity?.components?.UITransform || null;
  const entityW = Number(tf?.width) > 0 ? Number(tf.width) : 100;
  const entityH = Number(tf?.height) > 0 ? Number(tf.height) : 100;
  const scaleX = 100 / entityW;
  const scaleY = 100 / entityH;

  let elements = [];
  let seq = 0;

  const nextId = (prefix) => `${prefix}_${++seq}`;

  const pushPoint = (px, py) => {
    const id = nextId('pt');
    elements.push({
      id,
      type: 'point',
      x: px * scaleX,
      y: py * scaleY
    });
    return id;
  };

  const pushPolygon = (pointIds, style = {}) => {
    elements.push({
      id: nextId('poly'),
      type: 'polygon',
      points: pointIds,
      isFilled: style.isFilled ?? true,
      fillColor: style.fillColor,
      fillOpacity: style.fillOpacity,
      strokeColor: style.strokeColor,
      strokeOpacity: style.strokeOpacity,
      strokeWidth: style.strokeWidth ?? 0,
      enabled: true
    });
  };

  const builder = {
    clear() {
      elements = [];
      seq = 0;
      return builder;
    },

    rect(x, y, w, h, style = {}) {
      const p0 = pushPoint(x, y);
      const p1 = pushPoint(x + w, y);
      const p2 = pushPoint(x + w, y + h);
      const p3 = pushPoint(x, y + h);
      pushPolygon([p0, p1, p2, p3], style);
      return builder;
    },

    circle(cx, cy, radius, style = {}) {
      const r = Number(radius) || 0;
      if (r <= 0) return builder;
      const pCenter = pushPoint(cx, cy);
      const pEdge = pushPoint(cx + r, cy);
      elements.push({
        id: nextId('cir'),
        type: 'circle',
        pCenter,
        pEdge,
        isFilled: style.isFilled ?? true,
        fillColor: style.fillColor,
        fillOpacity: style.fillOpacity,
        strokeColor: style.strokeColor,
        strokeOpacity: style.strokeOpacity,
        strokeWidth: style.strokeWidth ?? 0,
        enabled: true
      });
      return builder;
    },

    grid(cols, rows, cellW, cellH, cells = [], options = {}) {
      const cCount = Math.max(0, Math.floor(Number(cols) || 0));
      const rCount = Math.max(0, Math.floor(Number(rows) || 0));
      const cw = Number(cellW) || 0;
      const ch = Number(cellH) || 0;
      if (cCount <= 0 || rCount <= 0 || cw <= 0 || ch <= 0) return builder;

      const gap = Math.max(0, Number(options.gap) || 0);
      const startX = Number(options.x) || 0;
      const startY = Number(options.y) || 0;
      const palette = options.palette || null;
      const drawW = Math.max(0, cw - gap);
      const drawH = Math.max(0, ch - gap);

      for (let r = 0; r < rCount; r++) {
        for (let c = 0; c < cCount; c++) {
          const val = Array.isArray(cells[r]) ? cells[r][c] : cells[r * cCount + c];
          if (!val) continue;
          const color = (palette && palette[val] !== undefined)
            ? palette[val]
            : (typeof val === 'string' ? val : (options.defaultColor || '#38BDF8'));
          builder.rect(
            startX + c * cw + gap * 0.5,
            startY + r * ch + gap * 0.5,
            drawW,
            drawH,
            {
              fillColor: color,
              fillOpacity: options.fillOpacity,
              strokeColor: options.strokeColor,
              strokeOpacity: options.strokeOpacity,
              strokeWidth: options.strokeWidth ?? 0
            }
          );
        }
      }
      return builder;
    },

    getElements() {
      return elements.slice();
    },

    commit() {
      const fresh = elements.slice();
      const shapeComp = entity?.components?.ShapeRenderer;
      if (shapeComp) {
        shapeComp.type = 'custom';
        shapeComp.lockToTransform = false;
        shapeComp.elements = fresh;
      }
      return fresh;
    }
  };

  return builder;
}

export class ShapeContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  _resolveEntity(runner, targetEntity) {
    if (!targetEntity || targetEntity === 'self') return runner.owner || null;
    if (typeof targetEntity === 'object') return targetEntity;
    return this.game?.entitySystem?.getEntity(targetEntity, runner.owner) || null;
  }

  createFacade({ runner }) {
    return {
      begin: (targetEntity = 'self') => {
        const entity = this._resolveEntity(runner, targetEntity);
        return createShapeBuilder(entity);
      },

      clear: (targetEntity = 'self') => {
        const entity = this._resolveEntity(runner, targetEntity);
        const shapeComp = entity?.components?.ShapeRenderer;
        if (shapeComp) {
          shapeComp.elements = [];
        }
      }
    };
  }
}
