import { TilemapMath } from "./TilemapMath.js";

export default class TilemapSystem {
    constructor(game) {
        this.game = game;
    }

    getBounds(tm) {
        return TilemapMath.getBounds(tm);
    }

    invalidateBounds(tm) {
        TilemapMath.invalidateBounds(tm);
    }

    getPlacedTiles(tm) {
        return TilemapMath.getPlacedTiles(tm);
    }

    getQuadVertices(absPos, tm, rotationRad, scaleX = 1, scaleY = 1) {
        return TilemapMath.getTilemapQuadVertices(absPos, tm, rotationRad, scaleX, scaleY);
    }

    getMouseGridPosition(entity, tm) {
        return TilemapMath.getMouseGridPosition(this.game, entity, tm);
    }

    getTile(tm, x, y) {
        return TilemapMath.getTileFast(tm, x, y);
    }

    setTile(tm, x, y, tileId) {
        TilemapMath.updateCell(tm, x, y, tileId);
    }

    hasTile(tm, x, y) {
        return this.getTile(tm, x, y) > 0;
    }

    clear(tm) {
        if (!tm) return;
        tm.data = {};
        TilemapMath.invalidateBounds(tm);
    }
}

export { TilemapSystem, TilemapMath };
