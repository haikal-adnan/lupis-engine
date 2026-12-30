import { Database } from 'lucide-vue-next';

export const BlueprintCollections = {
  id: 'data_collections',
  label: 'Collections & Data',
  color: '#FF8A65',
  icon: Database,
  items: [
{
      type: 'listGet',
      label: 'List Get',
      description: 'Retrieves an item from a list at the specified index.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Get Item',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'index', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ],
        outputs: [
          { id: 'item', dataType: 'any', color: '#B0BEC5' }
        ],
        data: {
          values: { index: 0 },
          code: 
`const list = inputs.list;
const index = inputs.index;

outputs.item = list[index];
return;`
        }
      }
    },
{
      type: 'listSet',
      label: 'List Set',
      description: 'Updates the value of an item in a list at the specified index.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Set Item',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'index', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'listOut', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          values: { index: 0, value: '' },
          code: 
`const list = inputs.list;
const index = inputs.index;
let value = inputs.value;
if (typeof value === 'string' && value.trim() !== '') {
  try {
    value = JSON.parse(value.trim());
  } catch (_) {}
}

list[index] = value;

outputs.listOut = list;
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'listPush',
      label: 'List Push',
      description: 'Appends a new item to the end of a list.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Push',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'listOut', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          values: { value: '' },
          code: 
`const list = inputs.list;
let value = inputs.value;
if (typeof value === 'string' && value.trim() !== '') {
  try {
    value = JSON.parse(value.trim());
  } catch (_) {}
}

list.push(value);

outputs.listOut = list;
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'listInsert',
      label: 'List Insert',
      description: 'Inserts an item into a list at the specified index.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Insert',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'index', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'listOut', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          values: { index: 0, value: '' },
          code: 
`const list = inputs.list;
const index = inputs.index;
let value = inputs.value;
if (typeof value === 'string' && value.trim() !== '') {
  try {
    value = JSON.parse(value.trim());
  } catch (_) {}
}

list.splice(index, 0, value);

outputs.listOut = list;
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'listRemoveAt',
      label: 'List Remove At',
      description: 'Removes an item from a list at the specified index.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Remove At',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'index', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'listOut', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          values: { index: 0 },
          code: 
`const list = inputs.list;
const index = inputs.index;

list.splice(index, 1);

outputs.listOut = list;
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'listLength',
      label: 'List Length',
      description: 'Returns the total number of items in a list.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Length',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'list', dataType: 'list', color: '#4DD0E1' }
        ],
        outputs: [
          { id: 'length', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          code: 
`const list = inputs.list;
outputs.length = list.length;
return;`
        }
      }
    },
{
      type: 'listContains',
      label: 'List Contains',
      description: 'Checks whether a specified value exists in a list.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Contains',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'result', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          values: { value: '' },
          code: 
`const list = inputs.list;
const value = inputs.value;

outputs.result = list.includes(value);
return;`
        }
      }
    },
{
      type: 'listIndexOf',
      label: 'List IndexOf',
      description: 'Finds the index of a value in a list, returning -1 if not found.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'IndexOf',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'index', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: '' },
          code: 
`const list = inputs.list;
const value = inputs.value;

outputs.index = list.indexOf(value);
return;`
        }
      }
    },
{
      type: 'listConcat',
      label: 'List Concat',
      description: 'Concatenates two lists into a single new list.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Concat',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'listA', dataType: 'list', color: '#4DD0E1' },
          { id: 'listB', dataType: 'list', color: '#4DD0E1' }
        ],
        outputs: [
          { id: 'result', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          code: 
`const listA = inputs.listA;
const listB = inputs.listB;

outputs.result = listA.concat(listB);
return;`
        }
      }
    },
{
      type: 'listShuffle',
      label: 'List Shuffle',
      description: 'Randomly shuffles the order of elements within a list.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Shuffle',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'list', dataType: 'list', color: '#4DD0E1' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'listOut', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          code: 
`const list = inputs.list;

for (let i = list.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [list[i], list[j]] = [list[j], list[i]];
}

outputs.listOut = list;
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'mapGet',
      label: 'Map Get',
      description: 'Retrieves a value from a map associated with the specified key.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Get',
          headerColor: '#FF8A65',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'map', dataType: 'map', color: '#FF8A65' },
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: '' }
        ],
        outputs: [
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        data: {
          values: { key: '' },
          code: 
`const mapData = inputs.map;
const key = inputs.key;

outputs.value = mapData[key];
return;`
        }
      }
    },
{
      type: 'mapSet',
      label: 'Map Set',
      description: 'Adds or updates a key-value pair in a map.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Set',
          headerColor: '#FF8A65',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'map', dataType: 'map', color: '#FF8A65' },
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'mapOut', dataType: 'map', color: '#FF8A65' }
        ],
        data: {
          values: { key: '', value: '' },
          code: 
`const mapData = inputs.map;
const key = inputs.key;
let value = inputs.value;
if (typeof value === 'string' && value.trim() !== '') {
  try {
    value = JSON.parse(value.trim());
  } catch (_) {}
}

mapData[key] = value;

outputs.mapOut = mapData;
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'mapRemove',
      label: 'Map Remove',
      description: 'Removes a key and its associated value from a map.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Remove',
          headerColor: '#FF8A65',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'map', dataType: 'map', color: '#FF8A65' },
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: '' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'mapOut', dataType: 'map', color: '#FF8A65' }
        ],
        data: {
          values: { key: '' },
          code: 
`const mapData = inputs.map;
const key = inputs.key;

delete mapData[key];

outputs.mapOut = mapData;
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'mapHas',
      label: 'Map Has',
      description: 'Checks whether a specified key exists in a map.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Has Key',
          headerColor: '#FF8A65',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'map', dataType: 'map', color: '#FF8A65' },
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: '' }
        ],
        outputs: [
          { id: 'result', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          values: { key: '' },
          code: 
`const mapData = inputs.map;
const key = inputs.key;

outputs.result = Object.prototype.hasOwnProperty.call(mapData, key);
return;`
        }
      }
    },
{
      type: 'mapMerge',
      label: 'Map Merge',
      description: 'Merges two maps into a new map, with values from Map B overriding Map A.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Merge',
          headerColor: '#FF8A65',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'mapA', dataType: 'map', color: '#FF8A65' },
          { id: 'mapB', dataType: 'map', color: '#FF8A65' }
        ],
        outputs: [
          { id: 'result', dataType: 'map', color: '#FF8A65' }
        ],
        data: {
          code: 
`const mapA = inputs.mapA;
const mapB = inputs.mapB;

outputs.result = { ...mapA, ...mapB };
return;`
        }
      }
    },
{
      type: 'mapKeys',
      label: 'Map Keys',
      description: 'Returns a list containing all keys from a map.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Keys',
          headerColor: '#FF8A65',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'map', dataType: 'map', color: '#FF8A65' }
        ],
        outputs: [
          { id: 'keysList', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          code: 
`const mapData = inputs.map;
outputs.keysList = Object.keys(mapData);
return;`
        }
      }
    },
{
      type: 'mapValues',
      label: 'Map Values',
      description: 'Returns a list containing all values from a map.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Values',
          headerColor: '#FF8A65',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'map', dataType: 'map', color: '#FF8A65' }
        ],
        outputs: [
          { id: 'valuesList', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          code: 
`const mapData = inputs.map;
outputs.valuesList = Object.values(mapData);
return;`
        }
      }
    },
{
      type: 'mapSize',
      label: 'Map Size',
      description: 'Returns the total number of key-value pairs stored in a map.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Size',
          headerColor: '#FF8A65',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'map', dataType: 'map', color: '#FF8A65' }
        ],
        outputs: [
          { id: 'size', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          code: 
`const mapData = inputs.map;
outputs.size = Object.keys(mapData).length;
return;`
        }
      }
    },
{
      type: 'getFromPath',
      label: 'Get Value by Path',
      description: 'Reads a nested value from a list or map using a dot/bracket path string.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Get from Path',
          headerColor: '#0891B2',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'collection', dataType: 'any', color: '#B0BEC5' },
          { id: 'path', dataType: 'string', color: '#F48FB1', defaultValue: '' }
        ],
        outputs: [
          { id: 'value', dataType: 'any', color: '#B0BEC5' },
          { id: 'found', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          values: {
            path: ''
          },
          code: 
`let col = inputs.collection;
if (typeof col === 'string') {
  const trimmed = col.trim();
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      col = JSON.parse(trimmed);
    } catch (_) {}
  }
}

const pathString = inputs.path ? String(inputs.path) : '';
const parts = pathString.split(/[.\\[\\]]+/).map(p => p.replace(/^['"]|['"]$/g, '')).filter(p => p !== '');
let current = col;
let isFound = true;

if (parts.length === 0) {
  outputs.value = current ? current : null;
  outputs.found = Boolean(current);
  return;
}

for (let i = 0; i < parts.length; i++) {
  const part = parts[i];
  if (!current || typeof current !== 'object') {
    isFound = false;
    current = null;
    break;
  }

  if (current instanceof Map) {
    if (current.has(part)) {
      current = current.get(part);
    } else if (/^\\d+$/.test(part) && current.has(Number(part))) {
      current = current.get(Number(part));
    } else {
      isFound = false;
      current = null;
      break;
    }
  } else if (Array.isArray(current)) {
    const idx = Number(part);
    if (Number.isInteger(idx) && idx >= 0 && idx < current.length) {
      current = current[idx];
    } else if (part in current) {
      current = current[part];
    } else {
      isFound = false;
      current = null;
      break;
    }
  } else if (typeof current === 'object') {
    if (Object.prototype.hasOwnProperty.call(current, part) || part in current) {
      current = current[part];
    } else {
      isFound = false;
      current = null;
      break;
    }
  } else {
    isFound = false;
    current = null;
    break;
  }
}

outputs.value = isFound ? current : null;
outputs.found = isFound;
return;`
        }
      }
    },
{
      type: 'setFromPath',
      label: 'Set Value by Path',
      description: 'Sets or updates a nested value in a list or map using a dot/bracket path string.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Set by Path',
          headerColor: '#0891B2',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'collection', dataType: 'any', color: '#B0BEC5' },
          { id: 'path', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'collectionOut', dataType: 'any', color: '#B0BEC5' },
          { id: 'valueOut', dataType: 'any', color: '#B0BEC5' }
        ],
        data: {
          values: {
            path: ''
          },
          code: 
`let targetCol = inputs.collection;
if (typeof targetCol === 'string') {
  const trimmed = targetCol.trim();
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      targetCol = JSON.parse(trimmed);
    } catch (_) {}
  }
}

targetCol = context.assert.exists(targetCol, 'Target collection must not be null or undefined');
const pathString = inputs.path ? String(inputs.path) : '';
let newVal = inputs.value;
if (typeof newVal === 'string' && newVal.trim() !== '') {
  try {
    newVal = JSON.parse(newVal.trim());
  } catch (_) {}
}
const parts = pathString.split(/[.\\[\\]]+/).map(p => p.replace(/^['"]|['"]$/g, '')).filter(p => p !== '');

function getProp(obj, key) {
  if (obj instanceof Map) {
    if (obj.has(key)) return obj.get(key);
    if (/^\\d+$/.test(key) && obj.has(Number(key))) return obj.get(Number(key));
    return undefined;
  }
  return obj[key];
}

function setProp(obj, key, val) {
  if (obj instanceof Map) {
    if (/^\\d+$/.test(key) && obj.has(Number(key))) {
      obj.set(Number(key), val);
    } else {
      obj.set(key, val);
    }
  } else {
    obj[key] = val;
  }
}

let current = targetCol;

for (let i = 0; i < parts.length - 1; i++) {
  const part = parts[i];
  const nextPart = parts[i + 1];
  const isNextIndex = /^\\d+$/.test(nextPart);

  let nextVal = getProp(current, part);
  if (!nextVal || typeof nextVal !== 'object') {
    nextVal = isNextIndex ? [] : {};
    setProp(current, part, nextVal);
  }
  current = nextVal;
}

if (parts.length > 0) {
  const lastPart = parts[parts.length - 1];
  setProp(current, lastPart, newVal);
}

outputs.collectionOut = targetCol;
outputs.valueOut = newVal;
outputs.execOut = true;
return;`
        }
      }
    },
    {
      type: 'listFindObject',
      label: 'List Find Object',
      description: 'Searches for an object in a list whose property matches a specified value, with optional property extraction.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Find Object',
          headerColor: '#0891B2',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' },
          { id: 'extractKey', dataType: 'string', color: '#F48FB1', defaultValue: '' }
        ],
        outputs: [
          { id: 'item', dataType: 'any', color: '#B0BEC5' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' },
          { id: 'index', dataType: 'number', color: '#64B5F6' },
          { id: 'found', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          values: {
            key: '',
            value: '',
            extractKey: ''
          },
          code: 
`let list = inputs.list;
if (typeof list === 'string') {
  const trimmed = list.trim();
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    try {
      list = JSON.parse(trimmed);
    } catch (_) {}
  }
}

const key = inputs.key ? String(inputs.key).trim() : '';
const targetVal = inputs.value;
const extractKey = inputs.extractKey ? String(inputs.extractKey).trim() : '';

let foundIndex = -1;
let foundItem = null;

if (Array.isArray(list) && key !== '') {
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (entry && typeof entry === 'object') {
      const propVal = entry instanceof Map ? entry.get(key) : entry[key];
      const hasProp = Boolean(propVal || propVal === 0 || propVal === false);
      const hasTarget = Boolean(targetVal || targetVal === 0 || targetVal === false);
      if (propVal === targetVal || (hasProp && hasTarget && String(propVal) === String(targetVal))) {
        foundIndex = i;
        foundItem = entry;
        break;
      }
    }
  }
}

const isFound = foundIndex !== -1;
outputs.item = isFound ? foundItem : null;
outputs.index = foundIndex;
outputs.found = isFound;

if (isFound && extractKey !== '') {
  if (foundItem instanceof Map) {
    outputs.value = foundItem.has(extractKey) ? foundItem.get(extractKey) : null;
  } else {
    outputs.value = Object.prototype.hasOwnProperty.call(foundItem, extractKey) ? foundItem[extractKey] : null;
  }
} else {
  outputs.value = isFound ? foundItem : null;
}
return;`
        }
      }
    },
{
      type: 'listFill',
      label: 'List Fill',
      description: 'Creates a new list of a specified length filled with an initial value.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'List Fill',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'length', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'value', dataType: 'any', color: '#B0BEC5', defaultValue: 0 }
        ],
        outputs: [
          { id: 'result', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          values: { length: 0, value: 0 },
          code:
`const len = Math.max(0, Math.floor(Number(inputs.length) || 0));
let fillVal = inputs.value;
if (typeof fillVal === 'string' && fillVal.trim() !== '') {
  try {
    fillVal = JSON.parse(fillVal.trim());
  } catch (_) {}
}
const out = new Array(len);
for (let i = 0; i < len; i++) {
  out[i] = (fillVal && typeof fillVal === 'object') ? JSON.parse(JSON.stringify(fillVal)) : fillVal;
}
outputs.result = out;
return;`
        }
      }
    },
{
      type: 'listFilterByField',
      label: 'List Filter By Field',
      description: 'Filters a list of objects or maps by comparing a field against a target value.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Filter By Field',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'field', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'op', dataType: 'string', color: '#F48FB1', defaultValue: '==' },
          { id: 'value', dataType: 'any', color: '#B0BEC5', defaultValue: '' }
        ],
        outputs: [
          { id: 'result', dataType: 'list', color: '#4DD0E1' },
          { id: 'count', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { field: '', op: '==', value: '' },
          options: {
            op: [
              { label: '==', value: '==' },
              { label: '!=', value: '!=' },
              { label: '>', value: '>' },
              { label: '>=', value: '>=' },
              { label: '<', value: '<' },
              { label: '<=', value: '<=' },
              { label: 'Contains', value: 'contains' }
            ]
          },
          code:
`const list = Array.isArray(inputs.list) ? inputs.list : [];
const field = String(inputs.field || '').trim();
const op = String(inputs.op || '==').trim().toLowerCase();
let target = inputs.value;
if (typeof target === 'string' && target.trim() !== '') {
  try { target = JSON.parse(target.trim()); } catch (_) {}
}

const out = [];
for (let i = 0; i < list.length; i++) {
  const entry = list[i];
  if (!entry || typeof entry !== 'object') continue;
  const val = field ? (entry instanceof Map ? entry.get(field) : entry[field]) : entry;
  let match = false;
  if (op === '==' || op === 'eq') match = val == target;
  else if (op === '!=' || op === 'neq') match = val != target;
  else if (op === '>') match = Number(val) > Number(target);
  else if (op === '>=') match = Number(val) >= Number(target);
  else if (op === '<') match = Number(val) < Number(target);
  else if (op === '<=') match = Number(val) <= Number(target);
  else if (op === 'contains') match = String((val || val === 0 || val === false) ? val : '').toLowerCase().includes(String((target || target === 0 || target === false) ? target : '').toLowerCase());
  if (match) out.push(entry);
}

outputs.result = out;
outputs.count = out.length;
return;`
        }
      }
    },
{
      type: 'listSortByField',
      label: 'List Sort By Field',
      description: 'Returns a copy of a list of objects or maps sorted by the specified field.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Sort By Field',
          headerColor: '#4DD0E1',
          category: 'Collections & Data'
        },
        inputs: [
          { id: 'list', dataType: 'list', color: '#4DD0E1' },
          { id: 'field', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'order', dataType: 'string', color: '#F48FB1', defaultValue: 'asc' }
        ],
        outputs: [
          { id: 'result', dataType: 'list', color: '#4DD0E1' }
        ],
        data: {
          values: { field: '', order: 'asc' },
          options: {
            order: [
              { label: 'Ascending', value: 'asc' },
              { label: 'Descending', value: 'desc' }
            ]
          },
          code:
`const list = Array.isArray(inputs.list) ? inputs.list.slice() : [];
const field = String(inputs.field || '').trim();
const desc = String(inputs.order || 'asc').trim().toLowerCase() === 'desc';

list.sort((a, b) => {
  const va = field && a && typeof a === 'object' ? (a instanceof Map ? a.get(field) : a[field]) : a;
  const vb = field && b && typeof b === 'object' ? (b instanceof Map ? b.get(field) : b[field]) : b;
  const na = Number(va);
  const nb = Number(vb);
  let cmp = 0;
  const hasVal = (v) => v !== '' && (Boolean(v) || v === 0 || v === false);
  if (hasVal(va) && hasVal(vb) && !Number.isNaN(na) && !Number.isNaN(nb)) {
    cmp = na - nb;
  } else {
    const sa = (va || va === 0 || va === false) ? String(va) : '';
    const sb = (vb || vb === 0 || vb === false) ? String(vb) : '';
    cmp = sa < sb ? -1 : (sa > sb ? 1 : 0);
  }
  return desc ? -cmp : cmp;
});

outputs.result = list;
return;`
        }
      }
    }
  ]
};
