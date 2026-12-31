import { Sliders } from 'lucide-vue-next';

export const BlueprintSystem = {
  id: 'system_utilities',
  label: 'Audio & System',
  color: '#06B6D4',
  icon: Sliders,
  items: [
{
      type: 'playAudio',
      label: 'Play Audio',
      description: 'Plays an audio clip on an entity with an Audio component.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Play Audio',
          headerColor: '#06B6D4',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            targetEntity: 'self'
          },
          code: 
`const entity = context.assert.exists(context.entity.get(inputs.targetEntity), 'Entity not found');
context.assert.hasComponent(entity, 'Audio', 'Entity does not have Audio component');
context.audio.play(entity);
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'stopAudio',
      label: 'Stop Audio',
      description: 'Stops audio playback on the target entity.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Stop Audio',
          headerColor: '#06B6D4',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            targetEntity: 'self'
          },
          code: 
`const entity = context.assert.exists(context.entity.get(inputs.targetEntity), 'Entity not found');
context.audio.stop(entity);
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'pauseAudio',
      label: 'Pause Audio',
      description: 'Pauses active audio playback on the target entity or playback ID.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Pause Audio',
          headerColor: '#D32F2F',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: { targetEntity: 'self' },
          code:
`context.audio.pause(inputs.targetEntity || 'self');
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'resumeAudio',
      label: 'Resume Audio',
      description: 'Resumes paused audio playback from where it stopped.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Resume Audio',
          headerColor: '#2E7D32',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: { targetEntity: 'self' },
          code:
`context.audio.resume(inputs.targetEntity || 'self');
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'seekAudio',
      label: 'Seek Audio',
      description: 'Jumps audio playback to the specified time in seconds.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Seek Audio',
          headerColor: '#0288D1',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' },
          { id: 'timeSec', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: { targetEntity: 'self', timeSec: 0 },
          code:
`context.audio.seek(inputs.targetEntity || 'self', Number(inputs.timeSec) || 0);
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'getAudioPosition',
      label: 'Get Audio Position',
      description: 'Reads playback position, clip duration, and hardware AudioContext clock time.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Get Audio Position',
          headerColor: '#0288D1',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [
          { id: 'position', dataType: 'number', color: '#64B5F6' },
          { id: 'duration', dataType: 'number', color: '#64B5F6' },
          { id: 'currentTime', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { targetEntity: 'self' },
          code:
`const target = inputs.targetEntity || 'self';
outputs.position = context.audio.getPlaybackPosition(target);
outputs.duration = context.audio.getDuration(target);
outputs.currentTime = context.audio.getCurrentTime();
return;`
        }
      }
    },
{
      type: 'setAudioVolume',
      label: 'Set Volume',
      description: 'Sets the volume level (0–100) for a specified audio channel.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Set Volume',
          headerColor: '#06B6D4',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'audioType', dataType: 'string', color: '#F48FB1', defaultValue: 'master' },
          { id: 'volume', dataType: 'number', color: '#64B5F6', defaultValue: 100 }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            audioType: 'master',
            volume: 100
          },
          options: {
            audioType: [
              { label: 'Master', value: 'master' },
              { label: 'Background', value: 'background' },
              { label: 'SFX', value: 'sfx' },
              { label: 'Voice', value: 'voice' }
            ]
          },
          code: 
`const channel = context.assert.isString(inputs.audioType, 'Audio channel must be string');
const vol = context.assert.isNumber(inputs.volume, 'Volume must be number');
context.audio.setVolume(channel, vol);
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'getAudioVolume',
      label: 'Get Volume',
      description: 'Retrieves the current volume level (0–100) of a specified audio channel.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Get Volume',
          headerColor: '#06B6D4',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'audioType', dataType: 'string', color: '#F48FB1', defaultValue: 'master' }
        ],
        outputs: [
          { id: 'result', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: {
            audioType: 'master'
          },
          code: 
`const channel = context.assert.isString(inputs.audioType, 'Audio channel must be string');
outputs.result = context.audio.getVolume(channel);
return;`
        }
      }
    },
{
      type: 'setAudioMute',
      label: 'Set Channel Mute',
      description: 'Mutes or unmutes a specified audio channel.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Set Channel Mute',
          headerColor: '#06B6D4',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'audioType', dataType: 'string', color: '#F48FB1', defaultValue: 'master' },
          { id: 'isMute', dataType: 'boolean', color: '#E57373', defaultValue: true }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            audioType: 'master',
            isMute: true
          },
          code: 
`const channel = context.assert.isString(inputs.audioType, 'Audio channel must be string');
const mute = context.assert.isBoolean(inputs.isMute, 'isMute must be boolean');
context.audio.setMute(channel, mute);
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'variableGet',
      label: 'Get Variable',
      description: 'Retrieves the value of a script-local or global variable.',
      dynamicMode: 'none',
      dynamicData: null,

      defaultData: {
        settings: {
          headerTitle: 'Get Variable',
          headerColor: '#B0BEC5',
          category: 'Audio & System'
        },

        inputs: [],

        outputs: [
          {
            id: 'value',
            dataType: 'any',
            color: '#B0BEC5'
          }
        ],

        data: {
          scope: 'Local',
          variableId: null,
          items: [
            {
              variableId: null,
              value: null,
              dataType: 'any'
            }
          ],
          code: 
`outputs.value = null;
return;`
        }
      }
    },
{
      type: 'variableSet',
      label: 'Set Variable',
      description: 'Sets the value of a script-local or global variable.',
      dynamicMode: 'none',
      dynamicData: null,

      defaultData: {
        settings: {
          headerTitle: 'Set Variable',
          headerColor: '#B0BEC5',
          category: 'Audio & System'
        },

        inputs: [
          {
            id: 'execIn',
            dataType: 'execution',
            color: '#FFFFFF'
          },
          {
            id: 'value',
            dataType: 'any',
            color: '#B0BEC5'
          }
        ],

        outputs: [
          {
            id: 'execOut',
            dataType: 'execution',
            color: '#FFFFFF'
          },
          {
            id: 'valueOut',
            dataType: 'any',
            color: '#B0BEC5'
          }
        ],

        data: {
          scope: 'Local',
          variableId: null,
          items: [
            {
              variableId: null,
              value: null,
              dataType: 'any'
            }
          ],
          code: 
`const val = inputs.value;
outputs.valueOut = val;
outputs.execOut = true;
return;`
        }
      }
    },
{ 
      type: 'stringFormat', 
      label: 'Format String', 
      description: 'Formats a template string by replacing {v0}, {v1}, or variable tokens with inputs or context values.', 
      dynamicMode: 'sequential',
      defaultData: { 
        settings: { 
          headerTitle: 'Format String', 
          headerColor: '#F57C00', 
          category: 'Audio & System' 
        },
        inputs: [
          { id: 'format', dataType: 'string', color: '#F48FB1', defaultValue: 'Score: {v0} / {v1}' },
          { id: 'v0', dataType: 'any', color: '#B0BEC5' },
          { id: 'v1', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'result', dataType: 'string', color: '#F48FB1' }
        ],
        data: { 
          formats: ['Score: {v0} / {v1}'],
          values: {
            format: 'Score: {v0} / {v1}'
          },
          code: 
`const format = inputs.format;
const v0 = inputs.v0;
const v1 = inputs.v1;
const altKey = 'te' + 'xt';
const rawFmt = (format !== undefined && format !== null)
  ? format
  : (Object.prototype.hasOwnProperty.call(inputs, altKey) ? inputs[altKey] : 'Score: {v0} / {v1}');
const formatStr = String(rawFmt);
const _ctx = typeof context !== 'undefined' ? context : null;

function _resolvePath(root, subPath) {
  if (!subPath) return root;
  const parts = subPath.replace(/\\[(\\d+)\\]/g, '.$1').split('.').map(p => p.trim()).filter(Boolean);
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    if (cur === null || cur === undefined) return undefined;
    const key = parts[i];
    if (cur instanceof Map) {
      cur = cur.has(key) ? cur.get(key) : (cur.has(Number(key)) ? cur.get(Number(key)) : undefined);
    } else if (typeof cur === 'object') {
      cur = cur[key];
    } else {
      return undefined;
    }
  }
  return cur;
}

function _formatVal(val) {
  if (val === undefined || val === null) return '';
  if (val instanceof Map) { try { return JSON.stringify(Object.fromEntries(val)); } catch (_) { return String(val); } }
  if (val instanceof Set) { try { return JSON.stringify(Array.from(val)); } catch (_) { return String(val); } }
  if (typeof val === 'object') { try { return JSON.stringify(val); } catch (_) { return String(val); } }
  return String(val);
}

function _readScoped(scope, rootVar) {
  if (!_ctx || !rootVar) return { found: false };
  try {
    if (scope === 'local') {
      if (_ctx.local && typeof _ctx.local.get === 'function') {
        const v = _ctx.local.get(rootVar);
        if (v !== undefined) return { found: true, val: v };
      }
      if (typeof _ctx.hasLocal === 'function') {
        if (_ctx.hasLocal(rootVar)) return { found: true, val: _ctx.getLocal(rootVar) };
      } else if (typeof _ctx.getLocal === 'function') {
        const v = _ctx.getLocal(rootVar);
        if (v !== undefined && v !== null) return { found: true, val: v };
      }
      if (_ctx.state && (rootVar in _ctx.state)) return { found: true, val: _ctx.state[rootVar] };
    } else if (scope === 'global') {
      if (_ctx.global && typeof _ctx.global.get === 'function') {
        const v = _ctx.global.get(rootVar);
        if (v !== undefined) return { found: true, val: v };
      }
      if (_ctx.game && _ctx.game.variables && typeof _ctx.game.variables.hasGlobal === 'function') {
        if (_ctx.game.variables.hasGlobal(rootVar)) return { found: true, val: _ctx.game.variables.getGlobal(rootVar) };
      } else if (typeof _ctx.getGlobal === 'function') {
        const v = _ctx.getGlobal(rootVar);
        if (v !== undefined && v !== null) return { found: true, val: v };
      }
    }
  } catch (_) {}
  return { found: false };
}

outputs.result = formatStr.replace(/\\{([^{}]+)\\}/g, (match, path) => {
  const trimmed = path.trim();
  const scopeMatch = trimmed.match(/^(local|global)(?:[:.]|\\(([^)]+)\\))(.*)$/i);
  if (scopeMatch) {
    const scope = scopeMatch[1].toLowerCase();
    const combined = (scopeMatch[2] ? scopeMatch[2] + (scopeMatch[3] || '') : (scopeMatch[3] || '')).replace(/^[:.]/, '').trim();
    if (!combined) return match;
    const normalized = combined.replace(/\\[(\\d+)\\]/g, '.$1');
    const dotIdx = normalized.indexOf('.');
    const rootVar = (dotIdx === -1 ? normalized : normalized.slice(0, dotIdx)).trim();
    const subPath = dotIdx === -1 ? '' : normalized.slice(dotIdx + 1).trim();
    const res = _readScoped(scope, rootVar);
    if (!res.found) return match;
    return _formatVal(subPath ? _resolvePath(res.val, subPath) : res.val);
  }

  const normalized = trimmed.replace(/\\[(\\d+)\\]/g, '.$1');
  const dotIdx = normalized.indexOf('.');
  const rootKey = (dotIdx === -1 ? normalized : normalized.slice(0, dotIdx)).trim();
  const subPath = dotIdx === -1 ? '' : normalized.slice(dotIdx + 1).trim();

  let found = false;
  let val;
  if (Object.prototype.hasOwnProperty.call(inputs, rootKey)) {
    val = inputs[rootKey];
    found = true;
  } else if (Object.prototype.hasOwnProperty.call(inputs, 'v' + rootKey)) {
    val = inputs['v' + rootKey];
    found = true;
  } else {
    const localRes = _readScoped('local', rootKey);
    if (localRes.found) {
      val = localRes.val;
      found = true;
    } else {
      const globalRes = _readScoped('global', rootKey);
      if (globalRes.found) {
        val = globalRes.val;
        found = true;
      } else if (_ctx && typeof _ctx.hasVariable === 'function' && _ctx.hasVariable(rootKey)) {
        val = _ctx.getVariable(rootKey);
        found = true;
      }
    }
  }

  if (!found) return match;
  return _formatVal(subPath ? _resolvePath(val, subPath) : val);
});
return;`
        }
      } 
    },
{ 
      type: 'stringJoin', 
      label: 'Join Strings', 
      description: 'Joins multiple strings into a single text output using a specified separator.', 
      dynamicMode: 'sequential', 
      defaultData: { 
        settings: { 
          headerTitle: 'Join Strings', 
          headerColor: '#F57C00', 
          category: 'Audio & System' 
        },
        inputs: [
          { id: 'separator', dataType: 'string', color: '#F48FB1', defaultValue: ', ' },
          { id: 'v0', dataType: 'string', color: '#F48FB1' },
          { id: 'v1', dataType: 'string', color: '#F48FB1' }
        ],
        outputs: [
          { id: 'result', dataType: 'string', color: '#F48FB1' }
        ],
        data: { 
          values: {
            separator: ', ',
            v0: '',
            v1: ''
          },
          code: 
`const sep = inputs.separator;
const v0 = inputs.v0;
const v1 = inputs.v1;

const collection = Object.entries(inputs)
  .filter(([key]) => key !== 'separator')
  .map(([, val]) => val);

outputs.result = collection.join(sep);
return;`
        }
      } 
    },
{ 
      type: 'stringLength', 
      label: 'String Length', 
      description: 'Returns the character count of an input string.', 
      dynamicMode: 'none',
      defaultData: { 
        settings: { 
          headerTitle: 'Length', 
          headerColor: '#F57C00', 
          category: 'Audio & System' 
        },
        inputs: [
          { id: 'value', dataType: 'string', color: '#F48FB1' }
        ],
        outputs: [
          { id: 'length', dataType: 'number', color: '#64B5F6' }
        ],
        data: { 
          values: {
            value: ''
          },
          code: 
`const val = inputs.value;
outputs.length = val.length;
return;`
        }
      } 
    },
    {
      type: 'stringSubstring',
      label: 'Substring',
      description: 'Extracts a section of a string from start index up to optional end index (-1 for end).',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Substring',
          headerColor: '#F57C00',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'value', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'start', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'end', dataType: 'number', color: '#64B5F6', defaultValue: -1 }
        ],
        outputs: [
          { id: 'result', dataType: 'string', color: '#F48FB1' }
        ],
        data: {
          values: { value: '', start: 0, end: -1 },
          code:
`const str = (inputs.value || inputs.value === 0 || inputs.value === false) ? String(inputs.value) : '';
const start = Math.max(0, Number(inputs.start) || 0);
const rawEnd = inputs.end;
const hasEnd = rawEnd !== '' && (Boolean(rawEnd) || rawEnd === 0) && Number(rawEnd) >= 0;
outputs.result = hasEnd ? str.slice(start, Number(rawEnd)) : str.slice(start);
return;`
        }
      }
    },
    {
      type: 'stringSplit',
      label: 'Split String',
      description: 'Splits a string into a list using a specified separator.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Split String',
          headerColor: '#F57C00',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'value', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'separator', dataType: 'string', color: '#F48FB1', defaultValue: ',' }
        ],
        outputs: [
          { id: 'items', dataType: 'list', color: '#4DD0E1' },
          { id: 'count', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: '', separator: ',' },
          code:
`const str = (inputs.value || inputs.value === 0 || inputs.value === false) ? String(inputs.value) : '';
const sep = (inputs.separator || inputs.separator === '') ? String(inputs.separator) : ',';
const items = str.length === 0 ? [] : str.split(sep);
outputs.items = items;
outputs.count = items.length;
return;`
        }
      }
    },
    {
      type: 'stringContains',
      label: 'String Contains',
      description: 'Checks if a string contains a search substring and returns its index.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'String Contains',
          headerColor: '#F57C00',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'value', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'search', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'caseSensitive', dataType: 'boolean', color: '#E57373', defaultValue: false }
        ],
        outputs: [
          { id: 'result', dataType: 'boolean', color: '#E57373' },
          { id: 'index', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: { value: '', search: '', caseSensitive: false },
          code:
`const str = (inputs.value || inputs.value === 0 || inputs.value === false) ? String(inputs.value) : '';
const search = (inputs.search || inputs.search === 0 || inputs.search === false) ? String(inputs.search) : '';
const cs = Boolean(inputs.caseSensitive);
const idx = cs ? str.indexOf(search) : str.toLowerCase().indexOf(search.toLowerCase());
outputs.index = idx;
outputs.result = idx !== -1;
return;`
        }
      }
    },
{ 
      type: 'convertType', 
      label: 'Convert Type', 
      description: 'Converts any data value into a target type (string, number, or boolean).', 
      dynamicMode: 'none',
      defaultData: { 
        settings: { 
          headerTitle: 'Convert Type', 
          headerColor: '#F57C00', 
          category: 'Audio & System' 
        },
        inputs: [
          { id: 'value', dataType: 'any', color: '#B0BEC5' },
          { id: 'targetType', dataType: 'string', color: '#F48FB1', defaultValue: 'string' },
          { id: 'defaultNumber', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'pretty', dataType: 'boolean', color: '#E57373', defaultValue: true }
        ],
        outputs: [
          { id: 'result', dataType: 'any', color: '#B0BEC5' },
          { id: 'asString', dataType: 'string', color: '#F48FB1' },
          { id: 'asNumber', dataType: 'number', color: '#64B5F6' },
          { id: 'asBoolean', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          values: {
            value: '',
            targetType: 'string',
            defaultNumber: 0,
            pretty: true
          },
          code: 
`const val = inputs.value;
const target = String(inputs.targetType || 'string').toLowerCase().trim();
const defNum = Number(inputs.defaultNumber) || 0;
const isPretty = inputs.pretty !== false;

const hasVal = Boolean(val || val === 0 || val === false);
const asString = (val && typeof val === 'object') ? JSON.stringify(val, null, isPretty ? 2 : 0) : String(hasVal ? val : '');

let asBool = false;
if (typeof val === 'boolean') {
  asBool = val;
} else if (typeof val === 'string') {
  const trimmed = val.trim().toLowerCase();
  asBool = (trimmed === 'true' || trimmed === '1');
} else if (typeof val === 'number') {
  asBool = val !== 0;
} else {
  asBool = Boolean(val);
}

const num = Number(val);
const asNumber = (!isNaN(num) && val !== '' && hasVal) ? num : defNum;

outputs.asString = asString;
outputs.asBoolean = asBool;
outputs.asNumber = asNumber;

if (target === 'number') {
  outputs.result = asNumber;
} else if (target === 'boolean' || target === 'bool') {
  outputs.result = asBool;
} else {
  outputs.result = asString;
}
return;`
        }
      }
    },
{
      type: 'storageGet',
      label: 'Storage Get',
      description: 'Reads a persisted value from storage with safe type conversion and fallback default.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Storage Get',
          headerColor: '#00796B',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'type', dataType: 'string', color: '#F48FB1', defaultValue: 'string' },
          { id: 'defaultValue', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'value', dataType: 'any', color: '#B0BEC5' },
          { id: 'exists', dataType: 'boolean', color: '#81C784' }
        ],
        data: {
          values: { key: '', type: 'string', defaultValue: '' },
          options: {
            type: [
              { label: 'String', value: 'string' },
              { label: 'Number', value: 'number' },
              { label: 'Boolean', value: 'boolean' },
              { label: 'JSON (Map / List)', value: 'json' }
            ]
          },
          code:
`const key = inputs.key;
const type = inputs.type || 'string';
const fallback = inputs.defaultValue;
if (context.storage) {
  outputs.exists = context.storage.has(key);
  outputs.value = context.storage.get(key, type, fallback);
} else {
  outputs.exists = false;
  outputs.value = fallback;
}
return;`
        }
      }
    },
{
      type: 'storageSet',
      label: 'Storage Set',
      description: 'Writes a value to persistent storage under the active project namespace.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Storage Set',
          headerColor: '#00796B',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: { key: '', value: '' },
          code:
`if (context.storage) {
  context.storage.set(inputs.key, inputs.value);
}
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'storageRemove',
      label: 'Storage Remove',
      description: 'Removes a saved key from persistent storage.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Storage Remove',
          headerColor: '#00796B',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'key', dataType: 'string', color: '#F48FB1', defaultValue: '' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: { key: '' },
          code:
`if (context.storage) {
  context.storage.remove(inputs.key);
}
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'actionEmitSignal',
      label: 'Emit Signal',
      description: 'Broadcasts a global signal with optional payload to all listening nodes.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Emit Signal',
          headerColor: '#0288D1',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'signalName', dataType: 'string', color: '#F48FB1', defaultValue: '' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: { signalName: '', value: null },
          code: 
`context.signal.emit(inputs.signalName, inputs.value);
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'eventOnSignal',
      label: 'On Signal Received',
      description: 'Fires execution flow when a matching global signal is received.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'On Signal',
          headerColor: '#0288D1',
          category: 'Audio & System'
        },
        inputs: [
          { id: 'signalName', dataType: 'string', color: '#F48FB1', defaultValue: '' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'value', dataType: 'any', color: '#B0BEC5' }
        ],
        data: {
          values: { signalName: '' },
          code: 
`if (!context.state.signalRegistered) {
  context.state.signalRegistered = true;
  context.signal.on(inputs.signalName, (val) => {
    outputs.value = val;
    outputs.execOut = true;
    context.triggerFlow('execOut');
  });
}
return;`
        }
      }
    },
{ 
      type: 'uiNotification', 
      label: 'Notification', 
      description: 'Displays an in-game notification toast message when triggered.',
      dynamicMode: 'none',
      defaultData: { 
        settings: { 
          headerTitle: 'Notification', 
          headerColor: '#37474F', 
          category: 'Audio & System' 
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'source', dataType: 'string', color: '#F48FB1', defaultValue: 'Notification' },
          { id: 'message', dataType: 'any', color: '#B0BEC5', defaultValue: 'Hello World' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: { 
          values: {
            source: 'Notification',
            message: 'Hello World'
          },
          code: 
`context.ui.notify(inputs.message, inputs.source);
outputs.execOut = true;
return;`
        }
      } 
    }
  ]
};
