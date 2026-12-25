import { Gamepad2 } from 'lucide-vue-next';

export const BlueprintInput = {
  id: 'input_controls',
  label: 'Input & Controls',
  color: '#4CAF50',
  icon: Gamepad2,
  items: [
{ 
      type: 'eventOnKey', 
      label: 'On Key Event', 
      description: 'Triggers execution outputs when mapped keyboard keys are pressed, held, or released.',
      role: 'event',
      dynamicMode: 'keyboard',
      defaultData: { 
        role: 'event',
        settings: { 
          headerTitle: 'On Key Event', 
          headerColor: '#C2185B', 
          category: 'Input & Controls' 
        },
        inputs: [],
        outputs: [
          { id: 'onKey0', label: 'A (press)', dataType: 'execution', color: '#FFFFFF' },
          { id: 'onKey1', label: 'SPACE (press)', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          mappings: [
            { id: 'key_0', key: 'A', trigger: 'press', threshold: 0, repeat: false },
            { id: 'key_1', key: 'SPACE', trigger: 'press', threshold: 0, repeat: false }
          ],
          code: 
`context.onTick((dt) => {
  const keyboard = context.input && context.input.keyboard;
  if (!keyboard) return;
  outputs.onKey0 = false;
  outputs.onKey1 = false;
  if (keyboard.isPressed('a')) { outputs.onKey0 = true; context.triggerFlow('onKey0'); }
  if (keyboard.isPressed('space')) { outputs.onKey1 = true; context.triggerFlow('onKey1'); }
});
return;`
        }
      } 
    },
{ 
      type: 'getKeyState', 
      label: 'Get Key State', 
      description: 'Checks whether a specified keyboard key is currently pressed, held, or released.',
      dynamicMode: 'none',
      defaultData: { 
        settings: { 
          headerTitle: 'Get Key State', 
          headerColor: '#C2185B', 
          category: 'Input & Controls' 
        },
        inputs: [
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: 'space' }
        ], 
        outputs: [
          { id: 'isDown', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          values: {
            key: 'space'
          },
          code: 
`const rawKey = inputs.key;
const keyboard = context.input.keyboard;
const formattedKey = rawKey === ' ' ? 'space' : rawKey.toLowerCase();

outputs.isDown = keyboard.isDown(formattedKey);
return;`
        }
      } 
    },
{ 
      type: 'calculateAxis2d', 
      label: 'Calculate Axis 2D', 
      description: 'Calculates normalized 2D movement axes (-1 to 1) from directional key inputs.',
      dynamicMode: 'none',
      defaultData: { 
        settings: { 
          headerTitle: 'Calc Axis 2D', 
          headerColor: '#C2185B', 
          category: 'Input & Controls' 
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'upKey', dataType: 'string', color: '#F48FB1', defaultValue: 'w' },
          { id: 'downKey', dataType: 'string', color: '#F48FB1', defaultValue: 's' },
          { id: 'rightKey', dataType: 'string', color: '#F48FB1', defaultValue: 'd' },
          { id: 'leftKey', dataType: 'string', color: '#F48FB1', defaultValue: 'a' }
        ], 
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'axisX', dataType: 'number', color: '#64B5F6' },
          { id: 'axisY', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: {
            upKey: 'w',
            downKey: 's',
            rightKey: 'd',
            leftKey: 'a'
          },
          code: 
`const keyboard = context.input.keyboard;
const upKey = inputs.upKey;
const downKey = inputs.downKey;
const rightKey = inputs.rightKey;
const leftKey = inputs.leftKey;

let x = 0;
let y = 0;

if (keyboard.isDown(rightKey.toLowerCase())) x += 1;
if (keyboard.isDown(leftKey.toLowerCase())) x -= 1;
if (keyboard.isDown(upKey.toLowerCase())) y += 1;
if (keyboard.isDown(downKey.toLowerCase())) y -= 1;

outputs.axisX = x;
outputs.axisY = y;
outputs.execOut = true;
return;`
        }
      } 
    },
{ 
      type: 'simulateKey', 
      label: 'Simulate Key', 
      description: 'Simulates keyboard key press or release events programmatically.',
      dynamicMode: 'none',
      defaultData: { 
        settings: { 
          headerTitle: 'Simulate Key', 
          headerColor: '#C2185B', 
          category: 'Input & Controls' 
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: 'd' },
          { id: 'isDown', dataType: 'boolean', color: '#E57373', defaultValue: true }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            key: 'd',
            isDown: true
          },
          code: 
`const rawKey = inputs.key;
const isDownVal = inputs.isDown;

const eventType = isDownVal ? 'keydown' : 'keyup';
const formattedKey = rawKey === ' ' ? 'space' : rawKey;
const keyCode = formattedKey.toUpperCase().charCodeAt(0);

const event = new KeyboardEvent(eventType, {
  key: formattedKey,
  code: \`Key\${formattedKey.toUpperCase()}\`,
  keyCode: keyCode,
  which: keyCode,
  bubbles: true,
  cancelable: true
});

context.ui.dispatchEvent(event);

outputs.execOut = true;
return;`
        }
      } 
    },
{
      type: 'eventPointerTap',
      label: 'On Click / Tap',
      description: 'Fires when the pointer (mouse click or touch tap) is clicked or tapped on screen.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'On Click/Tap',
          headerColor: '#0097A7',
          category: 'Input & Controls'
        },
        inputs: [],
        outputs: [
          { id: 'onClick', dataType: 'execution', color: '#FFFFFF' },
          { id: 'x', dataType: 'number', color: '#64B5F6' },
          { id: 'y', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: {
            button: 'left',
            trigger: 'press'
          },
          code: 
`context.onTick(() => {
  const pointer = context.input.getPointer();
  if (!pointer) {
    context.state.tapWasDown = false;
    return;
  }

  const isDown = Boolean(pointer.down);
  const isNewPress = pointer.pressed !== undefined
    ? Boolean(pointer.pressed)
    : (isDown && !context.state.tapWasDown);
  context.state.tapWasDown = isDown;

  if (isNewPress) {
    outputs.x = pointer.x;
    outputs.y = pointer.y;
    outputs.onClick = true;
    context.triggerFlow('onClick');
  }
});
return;`
        }
      }
    },
{
      type: 'eventPointerDrag',
      label: 'Global Mouse Drag',
      description: 'Fires continuously while the pointer is held down and dragged across the screen.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Global Drag',
          headerColor: '#388E3C',
          category: 'Input & Controls'
        },
        inputs: [],
        outputs: [
          { id: 'onDrag', dataType: 'execution', color: '#FFFFFF' },
          { id: 'x', dataType: 'number', color: '#64B5F6' },
          { id: 'y', dataType: 'number', color: '#64B5F6' },
          { id: 'deltaX', dataType: 'number', color: '#64B5F6' },
          { id: 'deltaY', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          code: 
`context.onTick(() => {
  const pointer = context.input.getPointer();
  if (!pointer) {
    if (context.state.dragState) context.state.dragState.wasDown = false;
    return;
  }
  const isDown = Boolean(pointer.down);

  if (!context.state.dragState) {
    context.state.dragState = { lastX: pointer.x, lastY: pointer.y, wasDown: false };
  }
  const state = context.state.dragState;

  if (!isDown) {
    state.wasDown = false;
    state.lastX = pointer.x;
    state.lastY = pointer.y;
    return;
  }

  if (!state.wasDown || pointer.pressed) {
    state.wasDown = true;
    state.lastX = pointer.x;
    state.lastY = pointer.y;
    return;
  }

  const deltaX = pointer.x - state.lastX;
  const deltaY = pointer.y - state.lastY;
  state.lastX = pointer.x;
  state.lastY = pointer.y;

  if (deltaX !== 0 || deltaY !== 0) {
    outputs.x = pointer.x;
    outputs.y = pointer.y;
    outputs.deltaX = deltaX;
    outputs.deltaY = deltaY;
    outputs.onDrag = true;
    context.triggerFlow('onDrag');
  }
});
return;`
        }
      }
    },
{
      type: 'mouseEntityInteract',
      label: 'Entity Mouse Event',
      description: 'Detects pointer hover, click, down, or up interactions on an entity via bounds or raycast.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Entity Mouse Event',
          headerColor: '#2E7D32',
          category: 'Input & Controls'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' },
          { id: 'useRaycast', dataType: 'boolean', color: '#E57373', defaultValue: true },
          { id: 'useColliderBounds', dataType: 'boolean', color: '#E57373', defaultValue: false }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'onHover', dataType: 'execution', color: '#FFFFFF' },
          { id: 'onDown', dataType: 'execution', color: '#FFFFFF' },
          { id: 'onHold', dataType: 'execution', color: '#FFFFFF' },
          { id: 'onUp', dataType: 'execution', color: '#FFFFFF' },
          { id: 'isHovering', dataType: 'boolean', color: '#E57373' },
          { id: 'isHolding', dataType: 'boolean', color: '#E57373' },
          { id: 'selfEntity', dataType: 'string', color: '#F48FB1' }
        ],
        data: {
          values: {
            targetEntity: 'self',
            useColliderBounds: false,
            useRaycast: true
          },
          code: 
`const entity = context.assert.exists(context.entity.get(inputs.targetEntity), 'Target entity must exist');

if (!context.state.interactStates) {
  context.state.interactStates = new Map();
}

if (!context.state.interactStates.has(entity.scriptId)) {
  context.state.interactStates.set(entity.scriptId, { wasHovering: false, wasDown: false });
}
const state = context.state.interactStates.get(entity.scriptId);

outputs.selfEntity = entity.scriptId;
outputs.execOut = true;

const pointer = context.input.getPointer(entity) || context.input.getPointer();
const isLayerFrozen = Boolean(entity.layerId && context.layer && typeof context.layer.isInputFrozen === 'function' && context.layer.isInputFrozen(entity.layerId, 'pointer'));

if (!pointer || isLayerFrozen) {
  outputs.isHovering = false;
  outputs.isHolding = false;
  state.wasHovering = false;
  state.wasDown = false;
  context.state.interactStates.set(entity.scriptId, state);
  return;
}

const isPointerDown = Boolean(pointer.down);
const useColliderBounds = inputs.useColliderBounds;
const isHovering = Boolean(useColliderBounds && context.collider ? context.collider.checkOverlap(entity, 'pointer') : context.input.isPointerOver(entity, inputs.useRaycast));

outputs.isHovering = isHovering;
outputs.isHolding = isHovering && isPointerDown;

if (isHovering) {
  outputs.onHover = true;
}

const wasDown = Boolean(state.wasDown);

if (isHovering && isPointerDown) {
  if (!wasDown) {
    outputs.onDown = true;
  } else {
    outputs.onHold = true;
  }
}

if (!isPointerDown && wasDown) {
  outputs.onUp = true;
}

state.wasHovering = isHovering;
state.wasDown = isPointerDown && (wasDown || isHovering);
context.state.interactStates.set(entity.scriptId, state);

return;`
        }
      }
    },
    {
      type: 'freezeLayerInput',
      label: 'Freeze Layer Input',
      description: 'Freezes or unfreezes input events (pointer, keyboard, or all) for all entities on a layer.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Freeze Layer Input',
          headerColor: '#4CAF50',
          category: 'Input & Controls'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'layer', dataType: 'string', color: '#F48FB1', defaultValue: 'self' },
          { id: 'inputType', dataType: 'string', color: '#F48FB1', defaultValue: 'all' },
          { id: 'active', dataType: 'boolean', color: '#E57373', defaultValue: true }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            layer: 'self',
            inputType: 'all',
            active: true
          },
          options: {
            inputType: [
              { label: 'Pointer', value: 'pointer' },
              { label: 'Keyboard', value: 'keyboard' },
              { label: 'All', value: 'all' }
            ]
          },
          code: 
`const target = inputs.layer;
const layer = context.assert.exists(context.layer.get(target), 'Target layer must exist');
layer.freezeInput = Boolean(inputs.active);
layer.freezeInputType = inputs.inputType;
outputs.execOut = true;
return;`
        }
      }
    }
  ]
};

