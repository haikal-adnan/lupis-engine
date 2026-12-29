import PointerRaycast from '../../System/PointerRaycast.js';

// Subsystem handler unifying hardware input modalities and pointer raycasting for script nodes
export class InputContextHandler {
  constructor(contextSystem) {
    this.contextSystem = contextSystem;
    this.game = contextSystem.game;
  }

  createFacade({ runner }) {
    const game = this.game;

    return {
      getPointer: (targetEntity = null) => {
        return game.input ? game.input.getPointer(targetEntity || runner.owner) : null;
      },

      getPointerWorld: (targetEntity = null) => {
        if (!game.input) return null;
        if (typeof game.input.getPointerWorld === 'function') {
          return game.input.getPointerWorld(targetEntity || runner.owner);
        }
        return null;
      },

      get pointer() {
        return this.getPointer();
      },

      getMouse: (targetEntity = null) => {
        return game.input ? (typeof game.input.getMouse === 'function' ? game.input.getMouse(targetEntity || runner.owner) : game.input.mouse) : null;
      },

      get mouse() {
        return this.getMouse();
      },

      getTouches: (targetEntity = null) => {
        return game.input && typeof game.input.getTouches === 'function'
          ? game.input.getTouches(targetEntity || runner.owner)
          : [];
      },

      claimTouch: (id, owner) => {
        return game.input && typeof game.input.claimTouch === 'function'
          ? game.input.claimTouch(id, owner)
          : false;
      },

      releaseTouch: (id, owner = null) => {
        if (game.input && typeof game.input.releaseTouch === 'function') {
          game.input.releaseTouch(id, owner);
        }
      },

      isTouchClaimed: (id, exceptOwner = null) => {
        return game.input && typeof game.input.isTouchClaimed === 'function'
          ? game.input.isTouchClaimed(id, exceptOwner)
          : false;
      },

      keyboard: {
        isDown: (key) => {
          return game.input?.keyboard ? game.input.keyboard.isDown(key, runner.owner) : false;
        },

        isPressed: (key) => {
          return game.input?.keyboard ? game.input.keyboard.isPressed(key, runner.owner) : false;
        },

        isReleased: (key) => {
          return game.input?.keyboard ? game.input.keyboard.isReleased(key, runner.owner) : false;
        },

        getPressTime: (key) => {
          return game.input?.keyboard && typeof game.input.keyboard.getPressTime === 'function'
            ? game.input.keyboard.getPressTime(key)
            : null;
        },

        getReleaseTime: (key) => {
          return game.input?.keyboard && typeof game.input.keyboard.getReleaseTime === 'function'
            ? game.input.keyboard.getReleaseTime(key)
            : null;
        },

        get raw() {
          return game.input?.keyboard || null;
        }
      },

      raycast: {
        getTopEntity: () => (game.pointerRaycast ? game.pointerRaycast.getTopEntityUnderPointer(game) : PointerRaycast.getTopEntityUnderPointer(game)),
        getGlobalTransform: (entity) => PointerRaycast._getGlobalTransform(entity, game.world)
      },

      isPointerOver: (entity, useRaycast = true) => {
        const raycast = game.pointerRaycast || PointerRaycast;
        return raycast && typeof raycast.isPointerOver === 'function'
          ? raycast.isPointerOver(game, entity, useRaycast)
          : false;
      }
    };
  }
}
