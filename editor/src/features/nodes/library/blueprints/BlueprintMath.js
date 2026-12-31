import { Calculator } from 'lucide-vue-next';

export const BlueprintMath = {
  id: 'math_operations',
  label: 'Math & Random',
  color: '#009688',
  icon: Calculator,
  items: [
{ 
      type: 'mathAdd', 
      label: 'Add (+)', 
      description: 'Adds multiple numeric inputs together sequentially.', 
      dynamicMode: 'sequential', 
      defaultData: { 
        settings: { 
          headerTitle: 'Add', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'v0', dataType: 'number', color: '#64B5F6' }, 
          { id: 'v1', dataType: 'number', color: '#64B5F6' }  
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { v0: 0, v1: 0 },
          code: 
`const v0 = inputs.v0;
const v1 = inputs.v1;
const numbers = Object.values(inputs);
const sum = numbers.reduce((acc, curr) => acc + curr, 0);
outputs.result = sum;
return;`
        }
      } 
    },
{ 
      type: 'mathSubtract', 
      label: 'Subtract (-)', 
      description: 'Subtracts subsequent numeric inputs from the first input value.', 
      dynamicMode: 'sequential', 
      defaultData: { 
        settings: { 
          headerTitle: 'Subtract', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'v0', dataType: 'number', color: '#64B5F6' }, 
          { id: 'v1', dataType: 'number', color: '#64B5F6' }  
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { v0: 0, v1: 0 },
          code: 
`const v0 = inputs.v0;
const v1 = inputs.v1;
const numbers = Object.values(inputs);
const diff = numbers.reduce((acc, curr, idx) => idx === 0 ? curr : acc - curr, 0);
outputs.result = diff;
return;`
        }
      } 
    },
{ 
      type: 'mathMultiply', 
      label: 'Multiply (*)', 
      description: 'Multiplies multiple numeric inputs together sequentially.', 
      dynamicMode: 'sequential', 
      defaultData: { 
        settings: { 
          headerTitle: 'Multiply', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'v0', dataType: 'number', color: '#64B5F6' }, 
          { id: 'v1', dataType: 'number', color: '#64B5F6' }  
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { v0: 1, v1: 1 },
          code: 
`const v0 = inputs.v0;
const v1 = inputs.v1;
const numbers = Object.values(inputs);
const product = numbers.reduce((acc, curr) => acc * curr, 1);
outputs.result = product;
return;`
        }
      } 
    },
{ 
      type: 'mathDivide', 
      label: 'Divide (/)', 
      description: 'Divides the first numeric input by subsequent input values.', 
      dynamicMode: 'sequential', 
      defaultData: { 
        settings: { 
          headerTitle: 'Divide', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'v0', dataType: 'number', color: '#64B5F6' }, 
          { id: 'v1', dataType: 'number', color: '#64B5F6' }  
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { v0: 0, v1: 1 },
          code: 
`const v0 = inputs.v0;
const v1 = inputs.v1;
const numbers = Object.values(inputs);
const quotient = numbers.reduce((acc, curr, idx) => {
  if (idx === 0) return curr;
  return curr !== 0 ? acc / curr : 0;
}, 0);
outputs.result = quotient;
return;`
        }
      } 
    },
{ 
      type: 'mathRound', 
      label: 'Rounding (Floor/Ceil)', 
      description: 'Rounds a number to the nearest integer using round, floor, or ceil mode.', 
      dynamicMode: 'none', 
      defaultData: { 
        settings: { 
          headerTitle: 'Rounding', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'value', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: 0 },
          method: 'floor',
          code: 
`const val = inputs.value;
const method = node.data.method;
const result = typeof Math[method] === 'function' ? Math[method](val) : Math.floor(val);

outputs.result = result;
return;`
        }
      } 
    },
    { 
      type: 'mathInRange', 
      label: 'In Range', 
      description: 'Checks whether a number falls within an inclusive minimum and maximum range.', 
      dynamicMode: 'none', 
      defaultData: { 
        settings: { 
          headerTitle: 'In Range', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'value', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'min', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'max', dataType: 'number', color: '#64B5F6', defaultValue: 100 }
        ],
        outputs: [
          { id: 'result', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          values: { value: 0, min: 0, max: 100 },
          code: 
`const val = inputs.value;
const min = inputs.min;
const max = inputs.max;

outputs.result = val >= min && val <= max;
return;`
        }
      } 
    },
    { 
      type: 'mathClamp', 
      label: 'Clamp', 
      description: 'Clamps a number between specified minimum and maximum bounds.', 
      dynamicMode: 'none', 
      defaultData: { 
        settings: { 
          headerTitle: 'Clamp', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'value', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'min', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'max', dataType: 'number', color: '#64B5F6', defaultValue: 100 }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: 0, min: 0, max: 100 },
          code: 
`const val = inputs.value;
const min = inputs.min;
const max = inputs.max;

outputs.result = Math.min(Math.max(val, min), max);
return;`
        }
      } 
    },
    { 
      type: 'mathDistance2d', 
      label: 'Distance 2D', 
      description: 'Calculates the Euclidean distance between two 2D points.', 
      dynamicMode: 'none', 
      defaultData: { 
        settings: { 
          headerTitle: 'Distance 2D', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'x1', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'y1', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'x2', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'y2', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ], 
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { x1: 0, y1: 0, x2: 0, y2: 0 },
          code: 
`const x1 = inputs.x1;
const y1 = inputs.y1;
const x2 = inputs.x2;
const y2 = inputs.y2;

outputs.result = Math.hypot(x2 - x1, y2 - y1);
return;`
        }
      } 
    },
{ 
      type: 'mathDirection2d', 
      label: 'Direction 2D', 
      description: 'Calculates the normalized direction vector and angle in degrees from point A to B.', 
      dynamicMode: 'none', 
      defaultData: { 
        settings: { 
          headerTitle: 'Direction 2D', 
          headerColor: '#00796B', 
          category: 'Math & Random' 
        },
        inputs: [
          { id: 'fromX', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'fromY', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'toX', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'toY', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ], 
        outputs: [
          { id: 'directionX', dataType: 'number', color: '#64B5F6' },
          { id: 'directionY', dataType: 'number', color: '#64B5F6' },
          { id: 'angle', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { fromX: 0, fromY: 0, toX: 0, toY: 0 },
          code: 
`const fromX = inputs.fromX;
const fromY = inputs.fromY;
const toX = inputs.toX;
const toY = inputs.toY;

const dx = toX - fromX;
const dy = toY - fromY;
const dist = Math.hypot(dx, dy);

const deg = Math.atan2(dy, dx) * (180 / Math.PI);
const dirX = dist > 0 ? dx / dist : 0;
const dirY = dist > 0 ? dy / dist : 0;

outputs.angle = deg;
outputs.directionX = dirX;
outputs.directionY = dirY;
return;`
        }
      } 
    },
{
      type: 'randomSmart',
      label: 'Random Number',
      description: 'Generates a random number within a range, matching integer or float input precision.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Random Number',
          headerColor: '#FF5722',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'min', dataType: 'number', color: '#64B5F6', defaultValue: 1 },
          { id: 'max', dataType: 'number', color: '#64B5F6', defaultValue: 10 }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { min: 1, max: 10 },
          code: 
`const min = inputs.min;
const max = inputs.max;

let res = 0;
if (Number.isInteger(min) && Number.isInteger(max)) {
  res = Math.floor(Math.random() * (max - min + 1)) + min;
} else {
  res = Math.random() * (max - min) + min;
}

outputs.result = res;
return;`
        }
      }
    },
{
      type: 'randomChance',
      label: 'Random Chance',
      description: 'Evaluates a random probability check based on a percentage chance (0–100%).',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Random Chance',
          headerColor: '#FF5722',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'chance', dataType: 'number', color: '#64B5F6', defaultValue: 25 }
        ],
        outputs: [
          { id: 'result', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          values: { chance: 25 },
          code: 
`outputs.result = (Math.random() * 100) < inputs.chance;
return;`
        }
      }
    },
{
      type: 'randomFromList',
      label: 'List Get Random',
      description: 'Picks a random item and its index from a provided list.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Random From List',
          headerColor: '#FF5722',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'list', dataType: 'list', color: '#4DD0E1' }
        ],
        outputs: [
          { id: 'item', dataType: 'any', color: '#B0BEC5' }
        ],
        data: {
          code: 
`const list = inputs.list;
outputs.item = list[Math.floor(Math.random() * list.length)];
return;`
        }
      }
    },
{
      type: 'randomColor',
      label: 'Random Color',
      description: 'Generates a random hex color string (e.g. #A3F10C).',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Random Color',
          headerColor: '#FF5722',
          category: 'Math & Random'
        },
        inputs: [],
        outputs: [
          { id: 'color', dataType: 'string', color: '#F48FB1' }
        ],
        data: {
          code: 
`outputs.color = '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
return;`
        }
      }
    },
    {
      type: 'snapValue',
      label: 'Snap Value',
      description: 'Snaps a number to the nearest step increment with optional min/max clamping.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Snap Value',
          headerColor: '#00796B',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'value', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'step', dataType: 'number', color: '#64B5F6', defaultValue: 10 },
          { id: 'min', dataType: 'number', color: '#64B5F6' },
          { id: 'max', dataType: 'number', color: '#64B5F6' }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: 0, step: 10 },
          code:
`const val = Number(inputs.value) || 0;
const step = Math.abs(Number(inputs.step)) || 1;
let res = Math.round(val / step) * step;
const rawMin = inputs.min;
const rawMax = inputs.max;
if (typeof rawMin === 'number' || (typeof rawMin === 'string' && rawMin.trim() !== '')) {
  const min = Number(rawMin);
  if (!isNaN(min)) res = Math.max(min, res);
}
if (typeof rawMax === 'number' || (typeof rawMax === 'string' && rawMax.trim() !== '')) {
  const max = Number(rawMax);
  if (!isNaN(max)) res = Math.min(max, res);
}
outputs.result = Number(res.toFixed(6));
return;`
        }
      }
    },
    {
      type: 'mathChain',
      label: 'Math Chain',
      description: 'Executes a configurable multi-step arithmetic calculation pipeline.',
      dynamicMode: 'sequential',
      defaultData: {
        settings: {
          headerTitle: 'Math Chain',
          headerColor: '#009688',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'v0', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'v1', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          ops: ['add'],
          values: { v0: 0, v1: 0 },
          code:
`let res = Number(inputs.v0) || 0;
res = res + (Number(inputs.v1) || 0);
outputs.result = Number(res.toFixed(6));
return;`
        }
      }
    },
    {
      type: 'mathUnary',
      label: 'Unary Math',
      description: 'Applies a single-input math operation (abs, sign, floor, ceil, sqrt, negate).',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Unary Math',
          headerColor: '#00796B',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'value', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'operation', dataType: 'string', color: '#F48FB1', defaultValue: 'abs' }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: 0, operation: 'abs' },
          options: {
            operation: [
              { label: 'Abs', value: 'abs' },
              { label: 'Sign', value: 'sign' },
              { label: 'Floor', value: 'floor' },
              { label: 'Ceil', value: 'ceil' },
              { label: 'Sqrt', value: 'sqrt' },
              { label: 'Negate', value: 'negate' }
            ]
          },
          code:
`const v = Number(inputs.value) || 0;
const op = String(inputs.operation || 'abs');
let res = v;
if (op === 'abs') res = Math.abs(v);
else if (op === 'sign') res = Math.sign(v);
else if (op === 'floor') res = Math.floor(v);
else if (op === 'ceil') res = Math.ceil(v);
else if (op === 'sqrt') res = v >= 0 ? Math.sqrt(v) : 0;
else if (op === 'negate') res = -v;
outputs.result = res;
return;`
        }
      }
    },
    {
      type: 'mathMinMax',
      label: 'Min / Max',
      description: 'Returns either the smaller or larger of two numbers.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Min / Max',
          headerColor: '#00796B',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'a', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'b', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'mode', dataType: 'string', color: '#F48FB1', defaultValue: 'min' }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { a: 0, b: 0, mode: 'min' },
          options: {
            mode: [
              { label: 'Min', value: 'min' },
              { label: 'Max', value: 'max' }
            ]
          },
          code:
`const a = Number(inputs.a) || 0;
const b = Number(inputs.b) || 0;
const mode = String(inputs.mode || 'min');
outputs.result = mode === 'max' ? Math.max(a, b) : Math.min(a, b);
return;`
        }
      }
    },
    {
      type: 'mathMod',
      label: 'Modulo (%)',
      description: 'Computes the remainder of dividing A by B (returns 0 if B is 0).',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Modulo',
          headerColor: '#00796B',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'a', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'b', dataType: 'number', color: '#64B5F6', defaultValue: 1 }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { a: 0, b: 1 },
          code:
`const a = Number(inputs.a) || 0;
const b = Number(inputs.b) || 0;
outputs.result = b !== 0 ? (a % b) : 0;
return;`
        }
      }
    },
    {
      type: 'mathLerp',
      label: 'Lerp / Move Towards',
      description: 'Interpolates between current and target using lerp or clamped step movement.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Lerp / Move Towards',
          headerColor: '#00796B',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'current', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'target', dataType: 'number', color: '#64B5F6', defaultValue: 1 },
          { id: 'amount', dataType: 'number', color: '#64B5F6', defaultValue: 0.1 },
          { id: 'mode', dataType: 'string', color: '#F48FB1', defaultValue: 'lerp' }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { current: 0, target: 1, amount: 0.1, mode: 'lerp' },
          options: {
            mode: [
              { label: 'Lerp', value: 'lerp' },
              { label: 'Move Towards', value: 'move_towards' }
            ]
          },
          code:
`const current = Number(inputs.current) || 0;
const target = Number(inputs.target) || 0;
const amount = Number(inputs.amount) || 0;
const mode = String(inputs.mode || 'lerp');
if (mode === 'move_towards') {
  const diff = target - current;
  const maxStep = Math.abs(amount);
  outputs.result = Math.abs(diff) <= maxStep ? target : current + Math.sign(diff) * maxStep;
} else {
  outputs.result = current + (target - current) * amount;
}
return;`
        }
      }
    },
    {
      type: 'mathTrig',
      label: 'Trigonometry',
      description: 'Performs trigonometric operations (sin, cos, atan2, degToRad, radToDeg).',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Trigonometry',
          headerColor: '#00796B',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'value', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'y', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'operation', dataType: 'string', color: '#F48FB1', defaultValue: 'sin' }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: 0, y: 0, operation: 'sin' },
          options: {
            operation: [
              { label: 'Sin (rad)', value: 'sin' },
              { label: 'Cos (rad)', value: 'cos' },
              { label: 'Atan2 (y, x)', value: 'atan2' },
              { label: 'Deg to Rad', value: 'degToRad' },
              { label: 'Rad to Deg', value: 'radToDeg' }
            ]
          },
          code:
`const v = Number(inputs.value) || 0;
const y = Number(inputs.y) || 0;
const op = String(inputs.operation || 'sin');
let res = 0;
if (op === 'sin') res = Math.sin(v);
else if (op === 'cos') res = Math.cos(v);
else if (op === 'atan2') res = Math.atan2(y, v);
else if (op === 'degToRad') res = v * (Math.PI / 180);
else if (op === 'radToDeg') res = v * (180 / Math.PI);
outputs.result = res;
return;`
        }
      }
    },
    {
      type: 'vectorNormalize',
      label: 'Normalize Vector 2D',
      description: 'Normalizes a 2D vector (x, y) to unit length and outputs its original length.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Normalize 2D',
          headerColor: '#00796B',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'x', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'y', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ],
        outputs: [
          { id: 'x', dataType: 'number', color: '#64B5F6' },
          { id: 'y', dataType: 'number', color: '#64B5F6' },
          { id: 'length', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { x: 0, y: 0 },
          code:
`const vx = Number(inputs.x) || 0;
const vy = Number(inputs.y) || 0;
const len = Math.hypot(vx, vy);
outputs.x = len > 0 ? vx / len : 0;
outputs.y = len > 0 ? vy / len : 0;
outputs.length = len;
return;`
        }
      }
    },
    {
      type: 'mathPingPong',
      label: 'Ping Pong',
      description: 'Oscillates a value back and forth between min and max bounds.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Ping Pong',
          headerColor: '#00796B',
          category: 'Math & Random'
        },
        inputs: [
          { id: 'value', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'min', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'max', dataType: 'number', color: '#64B5F6', defaultValue: 1 }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: 0, min: 0, max: 1 },
          code:
`const val = Number(inputs.value) || 0;
const min = Number(inputs.min) || 0;
const max = Number(inputs.max) || 0;
if (max <= min) {
  outputs.result = min;
  return;
}
const range = max - min;
const period = range * 2;
const t = ((val - min) % period + period) % period;
outputs.result = t <= range ? min + t : max - (t - range);
return;`
        }
      }
    }
  ]
};
