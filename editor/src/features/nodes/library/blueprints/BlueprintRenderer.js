import { Palette } from 'lucide-vue-next';

export const BlueprintRenderer = {
  id: 'game_renderer',
  label: 'Rendering & Camera',
  color: '#00ACC1',
  icon: Palette,
  items: [
{
      type: 'getSprite',
      label: 'Get Sprite',
      description: 'Retrieves sprite renderer properties including asset, color, dimensions, opacity, and flip.',
      dynamicMode: 'outputProperty',
      defaultData: {
        settings: {
          headerTitle: 'Get Sprite',
          headerColor: '#00ACC1',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [],
        data: {
          values: {
            targetEntity: 'self'
          },
          propertyOptions: [
            { value: 'assetId', label: 'Asset ID', type: 'string', color: '#F48FB1' },
            { value: 'color', label: 'Tint Color', type: 'string', color: '#F48FB1' },
            { value: 'opacity', label: 'Opacity', type: 'number', color: '#64B5F6' },
            { value: 'sourceX', label: 'Source X', type: 'number', color: '#64B5F6' },
            { value: 'sourceY', label: 'Source Y', type: 'number', color: '#64B5F6' },
            { value: 'sourceWidth', label: 'Source Width', type: 'number', color: '#64B5F6' },
            { value: 'sourceHeight', label: 'Source Height', type: 'number', color: '#64B5F6' }
          ],
          code: 
`const targetId = inputs.targetEntity;
const entity = context.assert.exists(context.entity.get(targetId));
const comp = context.assert.hasComponent(entity, 'SpriteRenderer');

outputs.assetId = comp.assetId;
outputs.color = comp.color;
outputs.opacity = comp.opacity;
outputs.sourceX = comp.sourceX;
outputs.sourceY = comp.sourceY;
outputs.sourceWidth = comp.sourceWidth;
outputs.sourceHeight = comp.sourceHeight;
return;`
        }
      }
    },
{
      type: 'setSprite',
      label: 'Set Sprite',
      description: 'Sets sprite renderer properties including asset, color, dimensions, opacity, and flip.',
      dynamicMode: 'inputProperty',
      defaultData: {
        settings: {
          headerTitle: 'Set Sprite',
          headerColor: '#00ACC1',
          category: 'Rendering & Camera'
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
          propertyOptions: [
            { value: 'assetId', label: 'Asset ID', type: 'string', color: '#F48FB1' },
            { value: 'color', label: 'Tint Color', type: 'string', color: '#F48FB1' },
            { value: 'opacity', label: 'Opacity', type: 'number', color: '#64B5F6' },
            { value: 'sourceX', label: 'Source X', type: 'number', color: '#64B5F6' },
            { value: 'sourceY', label: 'Source Y', type: 'number', color: '#64B5F6' },
            { value: 'sourceWidth', label: 'Source Width', type: 'number', color: '#64B5F6' },
            { value: 'sourceHeight', label: 'Source Height', type: 'number', color: '#64B5F6' }
          ],
          code: 
`const targetId = inputs.targetEntity;
const entity = context.assert.exists(context.entity.get(targetId));
const comp = context.assert.hasComponent(entity, 'SpriteRenderer');

if ('assetId' in inputs) {
  let finalAssetId = inputs.assetId;
  if (context.asset && typeof context.asset.resolveId === 'function') {
    const resolved = context.asset.resolveId(inputs.assetId);
    if (resolved) {
      finalAssetId = resolved;
    }
  }
  comp.assetId = finalAssetId;
}
if ('color' in inputs) comp.color = inputs.color;
if ('opacity' in inputs) comp.opacity = inputs.opacity;
if ('sourceX' in inputs) comp.sourceX = inputs.sourceX;
if ('sourceY' in inputs) comp.sourceY = inputs.sourceY;
if ('sourceWidth' in inputs) comp.sourceWidth = inputs.sourceWidth;
if ('sourceHeight' in inputs) comp.sourceHeight = inputs.sourceHeight;

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'getText',
      label: 'Get Text',
      description: 'Retrieves text renderer properties including content, font, size, color, and opacity.',
      dynamicMode: 'outputProperty',
      defaultData: {
        settings: {
          headerTitle: 'Get Text',
          headerColor: '#FFB300',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [],
        data: {
          values: {
            targetEntity: 'self'
          },
          propertyOptions: [
            { value: 'value', label: 'Content', type: 'string', color: '#F48FB1' },
            { value: 'mode', label: 'Mode', type: 'string', color: '#F48FB1' },
            { value: 'assetId', label: 'Font Asset', type: 'string', color: '#F48FB1' },
            { value: 'fontSize', label: 'Font Size', type: 'number', color: '#64B5F6' },
            { value: 'color', label: 'Text Color', type: 'string', color: '#F48FB1' },
            { value: 'opacity', label: 'Opacity (%)', type: 'number', color: '#64B5F6' },
            { value: 'align', label: 'Align', type: 'string', color: '#F48FB1' },
            { value: 'alignLine', label: 'Align Line', type: 'string', color: '#F48FB1' },
            { value: 'autoLine', label: 'Auto Line', type: 'boolean', color: '#E57373' },
            { value: 'maxLine', label: 'Max Line', type: 'number', color: '#64B5F6' },
            { value: 'lineSpacing', label: 'Line Spacing', type: 'number', color: '#64B5F6' },
            { value: 'letterSpacing', label: 'Char Spacing', type: 'number', color: '#64B5F6' },
            { value: 'overflow', label: 'Overflow', type: 'string', color: '#F48FB1' },
            { value: 'outlineWidth', label: 'Outline Width', type: 'number', color: '#64B5F6' },
            { value: 'outlineColor', label: 'Outline Color', type: 'string', color: '#F48FB1' },
            { value: 'shadowEnabled', label: 'Shadow Enabled', type: 'boolean', color: '#E57373' },
            { value: 'shadowColor', label: 'Shadow Color', type: 'string', color: '#F48FB1' },
            { value: 'shadowOpacity', label: 'Shadow Opacity (%)', type: 'number', color: '#64B5F6' },
            { value: 'shadowOffsetX', label: 'Shadow Offset X', type: 'number', color: '#64B5F6' },
            { value: 'shadowOffsetY', label: 'Shadow Offset Y', type: 'number', color: '#64B5F6' },
            { value: 'shadowBlur', label: 'Shadow Blur', type: 'number', color: '#64B5F6' }
          ],
          code: 
`const targetId = inputs.targetEntity;
const entity = context.assert.exists(context.entity.get(targetId));
const comp = context.assert.hasComponent(entity, 'TextRenderer');

outputs.value = comp.value;
outputs.mode = comp.mode;
outputs.assetId = comp.assetId;
outputs.fontSize = comp.fontSize;
outputs.color = comp.color;
outputs.opacity = Math.round(comp.opacity * 100);
outputs.align = comp.align;
outputs.alignLine = comp.alignLine || 'top';
outputs.autoLine = comp.autoLine;
outputs.maxLine = comp.maxLine;
outputs.lineSpacing = comp.lineSpacing;
outputs.letterSpacing = comp.letterSpacing;
outputs.overflow = comp.overflow;
outputs.outlineWidth = comp.outlineWidth;
outputs.outlineColor = comp.outlineColor;
outputs.shadowEnabled = comp.shadowEnabled;
outputs.shadowColor = comp.shadowColor;
outputs.shadowOpacity = Math.round(comp.shadowOpacity * 100);
outputs.shadowOffsetX = comp.shadowOffsetX;
outputs.shadowOffsetY = comp.shadowOffsetY;
outputs.shadowBlur = comp.shadowBlur;
return;`
        }
      }
    },
{
      type: 'setText',
      label: 'Set Text',
      description: 'Sets text renderer properties including content, font, size, color, and opacity.',
      dynamicMode: 'inputProperty',
      defaultData: {
        settings: {
          headerTitle: 'Set Text',
          headerColor: '#FFB300',
          category: 'Rendering & Camera'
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
          propertyOptions: [
            { value: 'value', label: 'Content', type: 'string', color: '#F48FB1' },
            { value: 'fontSize', label: 'Font Size', type: 'number', color: '#64B5F6' },
            { value: 'color', label: 'Color', type: 'string', color: '#F48FB1' },
            { value: 'align', label: 'Align', type: 'string', color: '#F48FB1' },
            { value: 'alignLine', label: 'Align Line', type: 'string', color: '#F48FB1' },
            { value: 'autoLine', label: 'Auto Line', type: 'boolean', color: '#E57373' },
            { value: 'maxLine', label: 'Max Line', type: 'number', color: '#64B5F6' },
            { value: 'lineSpacing', label: 'Line Spacing', type: 'number', color: '#64B5F6' },
            { value: 'letterSpacing', label: 'Char Spacing', type: 'number', color: '#64B5F6' },
            { value: 'overflow', label: 'Overflow', type: 'string', color: '#F48FB1' },
            { value: 'assetId', label: 'Font Asset', type: 'string', color: '#F48FB1' },
            { value: 'opacity', label: 'Opacity (%)', type: 'number', color: '#64B5F6' }
          ],
          code: 
`const targetId = inputs.targetEntity;
const entity = context.assert.exists(context.entity.get(targetId));
const comp = context.assert.hasComponent(entity, 'TextRenderer');

if ('value' in inputs) comp.value = inputs.value;
if ('fontSize' in inputs) comp.fontSize = inputs.fontSize;
if ('color' in inputs) comp.color = inputs.color;
if ('align' in inputs) comp.align = inputs.align;
if ('alignLine' in inputs) comp.alignLine = inputs.alignLine;
if ('autoLine' in inputs) comp.autoLine = inputs.autoLine;
if ('maxLine' in inputs) comp.maxLine = inputs.maxLine;
if ('lineSpacing' in inputs) comp.lineSpacing = inputs.lineSpacing;
if ('letterSpacing' in inputs) comp.letterSpacing = inputs.letterSpacing;
if ('overflow' in inputs) comp.overflow = inputs.overflow;
if ('assetId' in inputs) comp.assetId = inputs.assetId;
if ('opacity' in inputs) comp.opacity = inputs.opacity / 100;

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'getShape',
      label: 'Get Shape',
      description: 'Retrieves shape renderer properties including shape type, color, thickness, and dimensions.',
      dynamicMode: 'outputProperty',
      defaultData: {
        settings: {
          headerTitle: 'Get Shape',
          headerColor: '#E91E63',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [],
        data: {
          values: {
            targetEntity: 'self'
          },
          propertyOptions: [
            { value: 'type', label: 'Type', type: 'string', color: '#F48FB1' },
            { value: 'color', label: 'Color', type: 'string', color: '#F48FB1' },
            { value: 'width', label: 'Width', type: 'number', color: '#64B5F6' },
            { value: 'height', label: 'Height', type: 'number', color: '#64B5F6' },
            { value: 'thickness', label: 'Line Thickness', type: 'number', color: '#64B5F6' },
            { value: 'opacity', label: 'Opacity', type: 'number', color: '#64B5F6' }
          ],
          code: 
`const targetId = inputs.targetEntity;
const entity = context.assert.exists(context.entity.get(targetId));
const comp = context.assert.hasComponent(entity, 'ShapeRenderer');

outputs.type = comp.type;
outputs.color = comp.color;
outputs.width = comp.width;
outputs.height = comp.height;
outputs.thickness = comp.thickness;
outputs.opacity = comp.opacity;
return;`
        }
      }
    },
{
      type: 'setShape',
      label: 'Set Shape',
      description: 'Sets shape renderer properties including shape type, color, thickness, and dimensions.',
      dynamicMode: 'inputProperty',
      defaultData: {
        settings: {
          headerTitle: 'Set Shape',
          headerColor: '#E91E63',
          category: 'Rendering & Camera'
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
          propertyOptions: [
            { value: 'type', label: 'Type', type: 'string', color: '#F48FB1' },
            { value: 'color', label: 'Color', type: 'string', color: '#F48FB1' },
            { value: 'width', label: 'Width', type: 'number', color: '#64B5F6' },
            { value: 'height', label: 'Height', type: 'number', color: '#64B5F6' },
            { value: 'thickness', label: 'Line Thickness', type: 'number', color: '#64B5F6' },
            { value: 'opacity', label: 'Opacity', type: 'number', color: '#64B5F6' }
          ],
          code: 
`const targetId = inputs.targetEntity;
const entity = context.assert.exists(context.entity.get(targetId));
const comp = context.assert.hasComponent(entity, 'ShapeRenderer');

if ('type' in inputs) comp.type = inputs.type;
if ('color' in inputs) comp.color = inputs.color;
if ('width' in inputs) comp.width = inputs.width;
if ('height' in inputs) comp.height = inputs.height;
if ('thickness' in inputs) comp.thickness = inputs.thickness;
if ('opacity' in inputs) comp.opacity = inputs.opacity;

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'getTilemap',
      label: 'Get Tilemap',
      description: 'Retrieves tilemap properties including tileset asset, grid dimensions, solid state, and opacity.',
      dynamicMode: 'outputProperty',
      defaultData: {
        settings: {
          headerTitle: 'Get Tilemap',
          headerColor: '#689F38',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' }
        ],
        outputs: [],
        data: {
          values: {
            targetEntity: 'self'
          },
          propertyOptions: [
            { value: 'assetId', label: 'Tileset Asset', type: 'string', color: '#F48FB1' },
            { value: 'width', label: 'Map Width (Grid)', type: 'number', color: '#64B5F6' },
            { value: 'height', label: 'Map Height (Grid)', type: 'number', color: '#64B5F6' },
            { value: 'tileWidth', label: 'Tile Width', type: 'number', color: '#64B5F6' },
            { value: 'tileHeight', label: 'Tile Height', type: 'number', color: '#64B5F6' },
            { value: 'isSolid', label: 'Is Solid', type: 'boolean', color: '#E57373' },
            { value: 'opacity', label: 'Opacity', type: 'number', color: '#64B5F6' }
          ],
          code: 
`const targetId = inputs.targetEntity;
const entity = context.assert.exists(context.entity.get(targetId));
const comp = context.assert.hasComponent(entity, 'Tilemap');

outputs.assetId = comp.assetId;
outputs.width = comp.width;
outputs.height = comp.height;
outputs.tileWidth = comp.tileWidth;
outputs.tileHeight = comp.tileHeight;
outputs.isSolid = comp.isSolid;
outputs.opacity = comp.opacity;
return;`
        }
      }
    },
{
      type: 'setTilemap',
      label: 'Set Tilemap',
      description: 'Sets tilemap properties including tileset asset, solid collision, and opacity.',
      dynamicMode: 'inputProperty',
      defaultData: {
        settings: {
          headerTitle: 'Set Tilemap',
          headerColor: '#689F38',
          category: 'Rendering & Camera'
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
          propertyOptions: [
            { value: 'assetId', label: 'Tileset Asset', type: 'string', color: '#F48FB1' },
            { value: 'width', label: 'Map Width (Grid)', type: 'number', color: '#64B5F6' },
            { value: 'height', label: 'Map Height (Grid)', type: 'number', color: '#64B5F6' },
            { value: 'tileWidth', label: 'Tile Width', type: 'number', color: '#64B5F6' },
            { value: 'tileHeight', label: 'Tile Height', type: 'number', color: '#64B5F6' },
            { value: 'isSolid', label: 'Is Solid', type: 'boolean', color: '#E57373' },
            { value: 'opacity', label: 'Opacity', type: 'number', color: '#64B5F6' }
          ],
          code: 
`const targetId = inputs.targetEntity;
const entity = context.assert.exists(context.entity.get(targetId));
const comp = context.assert.hasComponent(entity, 'Tilemap');

if ('assetId' in inputs) comp.assetId = inputs.assetId;
if ('width' in inputs) comp.width = inputs.width;
if ('height' in inputs) comp.height = inputs.height;
if ('tileWidth' in inputs) comp.tileWidth = inputs.tileWidth;
if ('tileHeight' in inputs) comp.tileHeight = inputs.tileHeight;
if ('isSolid' in inputs) comp.isSolid = inputs.isSolid;
if ('opacity' in inputs) comp.opacity = inputs.opacity;

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'batchSet',
      label: 'Batch Set Properties',
      description: 'Updates multiple component properties across one or more entities in a single step.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Batch Set',
          headerColor: '#7E57C2',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          steps: [],
          values: {},
          code: 
`const steps = node.data.steps || [];

steps.forEach((step, index) => {
  const targetId = inputs[\`targetEntity\${index}\`] || 'self';
  const entity = context.assert.exists(context.entity.get(targetId));

  if (\`value\${index}\` in inputs) {
    const rawVal = inputs[\`value\${index}\`];
    if (step.component === 'Entity') {
      const rootProps = {
        name: v => v,
        tag: v => v,
        type: v => v,
        zIndex: v => v,
        orderIndex: v => v,
        active: v => v,
        visible: v => v,
        locked: v => v
      };

      if (rootProps[step.property]) {
        entity[step.property] = rootProps[step.property](rawVal);
      }
    } else {
      const comp = context.assert.hasComponent(entity, step.component);
      comp[step.property] = rawVal;
    }
  }
});

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'actionFadeScreen',
      label: 'Fade Screen',
      description: 'Fades the screen to or from a color over a specified duration in seconds.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Fade Screen',
          headerColor: '#7C3AED',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'mode', dataType: 'string', color: '#F48FB1', defaultValue: 'fade_out' },
          { id: 'duration', dataType: 'number', color: '#64B5F6', defaultValue: 1.0 },
          { id: 'color', dataType: 'string', color: '#F48FB1', defaultValue: '#000000' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'onComplete', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            mode: 'fade_out',
            duration: 1.0,
            color: '#000000'
          },
          options: {
            mode: [
              { label: 'Fade Out', value: 'fade_out' },
              { label: 'Fade In', value: 'fade_in' },
              { label: 'Fade In & Out', value: 'fade' }
            ]
          },
          code: 
`const rawDuration = Number(inputs.duration);
const duration = isNaN(rawDuration) ? 1.0 : Math.max(0, rawDuration);
outputs.execOut = true;

context.transition.fade(inputs.mode, duration, inputs.color, () => {
  outputs.onComplete = true;
  context.triggerFlow('onComplete');
});
return;`
        }
      }
    },
{
      type: 'actionCameraFollow',
      label: 'Camera Follow',
      description: 'Attaches the camera to smoothly follow a target entity with configurable lerp speed.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Camera Follow',
          headerColor: '#F59E0B',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' },
          { id: 'smoothSpeed', dataType: 'number', color: '#64B5F6', defaultValue: 0.1 },
          { id: 'offsetX', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'offsetY', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            targetEntity: 'self',
            smoothSpeed: 0.1,
            offsetX: 0,
            offsetY: 0
          },
          code: 
`const targetEntity = context.assert.exists(context.entity.get(inputs.targetEntity), 'Target entity must exist');

context.camera.setTarget(targetEntity, inputs.smoothSpeed, {
  x: inputs.offsetX,
  y: inputs.offsetY
});

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'actionCameraStopFollow',
      label: 'Stop Camera Follow',
      description: 'Stops the camera from following its current target entity.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Stop Follow',
          headerColor: '#F59E0B',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          code: 
`context.camera.clearTarget();

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'actionCameraSetTransform',
      label: 'Set Camera Transform',
      description: 'Sets camera position, zoom scale, and interpolation smoothing speed.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Set Camera Transform',
          headerColor: '#F59E0B',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'x', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'y', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'scale', dataType: 'number', color: '#64B5F6', defaultValue: 1 },
          { id: 'smoothSpeed', dataType: 'number', color: '#64B5F6', defaultValue: 0.1 }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            x: 0,
            y: 0,
            scale: 1,
            smoothSpeed: 0.1
          },
          code: 
`context.camera.setTransform(inputs.x, inputs.y, inputs.scale, inputs.smoothSpeed);

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'queryCameraInfo',
      label: 'Get Camera Info',
      description: 'Reads current camera coordinates, zoom scale, smoothing speed, and follow target entity ID.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Get Camera Info',
          headerColor: '#F59E0B',
          category: 'Rendering & Camera'
        },
        inputs: [],
        outputs: [
          { id: 'x', dataType: 'number', color: '#64B5F6' },
          { id: 'y', dataType: 'number', color: '#64B5F6' },
          { id: 'scale', dataType: 'number', color: '#64B5F6' },
          { id: 'smoothSpeed', dataType: 'number', color: '#64B5F6' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1' },
          { id: 'hasTarget', dataType: 'boolean', color: '#E57373' }
        ],
        data: {
          code: 
`const info = context.camera.getInfo();

outputs.x = info.x;
outputs.y = info.y;
outputs.scale = info.scale;
outputs.smoothSpeed = info.smoothSpeed;
outputs.targetEntity = info.targetEntity;
outputs.hasTarget = info.hasTarget;
return;`
        }
      }
    },
{
      type: 'shapeDrawRectBatch',
      label: 'Draw Shape Rect Batch',
      description: 'Draws a batch of pixel-space rectangles into a ShapeRenderer component.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Shape Rect Batch',
          headerColor: '#00ACC1',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' },
          { id: 'rects', dataType: 'list', color: '#4DD0E1' },
          { id: 'pixelWidth', dataType: 'number', color: '#64B5F6', defaultValue: 0 },
          { id: 'pixelHeight', dataType: 'number', color: '#64B5F6', defaultValue: 0 }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            targetEntity: 'self',
            pixelWidth: 0,
            pixelHeight: 0
          },
          code:
`const targetId = inputs.targetEntity || 'self';
const entity = context.assert.exists(context.entity.get(targetId));
const shapeComp = context.assert.hasComponent(entity, 'ShapeRenderer');
let rects = inputs.rects;
if (typeof rects === 'string' && rects.trim() !== '') {
  try { rects = JSON.parse(rects.trim()); } catch (_) { rects = []; }
}
const list = Array.isArray(rects) ? rects : [];
const tf = entity.components && (entity.components.Transform || entity.components.UITransform);
const pw = Number(inputs.pixelWidth) > 0 ? Number(inputs.pixelWidth) : (Number(tf && tf.width) > 0 ? Number(tf.width) : 100);
const ph = Number(inputs.pixelHeight) > 0 ? Number(inputs.pixelHeight) : (Number(tf && tf.height) > 0 ? Number(tf.height) : 100);
const useBuilder = context.shape && typeof context.shape.begin === 'function' && !(Number(inputs.pixelWidth) > 0) && !(Number(inputs.pixelHeight) > 0);

if (useBuilder) {
  const b = context.shape.begin(entity);
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r) continue;
    b.rect(Number(r.x) || 0, Number(r.y) || 0, Number('w' in r ? r.w : r.width) || 0, Number('h' in r ? r.h : r.height) || 0, {
      fillColor: 'fillColor' in r ? r.fillColor : r.color,
      fillOpacity: 'fillOpacity' in r ? r.fillOpacity : r.opacity,
      strokeColor: r.strokeColor,
      strokeOpacity: r.strokeOpacity,
      strokeWidth: Number(r.strokeWidth) || 0
    });
  }
  b.commit();
} else {
  const sx = 100 / pw;
  const sy = 100 / ph;
  const elements = [];
  let seq = 0;
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r) continue;
    const x = Number(r.x) || 0;
    const y = Number(r.y) || 0;
    const w = Number('w' in r ? r.w : r.width) || 0;
    const h = Number('h' in r ? r.h : r.height) || 0;
    const p0 = 'pt_' + (++seq);
    const p1 = 'pt_' + (++seq);
    const p2 = 'pt_' + (++seq);
    const p3 = 'pt_' + (++seq);
    elements.push(
      { id: p0, type: 'point', x: x * sx, y: y * sy },
      { id: p1, type: 'point', x: (x + w) * sx, y: y * sy },
      { id: p2, type: 'point', x: (x + w) * sx, y: (y + h) * sy },
      { id: p3, type: 'point', x: x * sx, y: (y + h) * sy },
      {
        id: 'poly_' + (++seq),
        type: 'polygon',
        points: [p0, p1, p2, p3],
        isFilled: 'isFilled' in r ? r.isFilled : true,
        fillColor: 'fillColor' in r ? r.fillColor : r.color,
        fillOpacity: 'fillOpacity' in r ? r.fillOpacity : r.opacity,
        strokeColor: r.strokeColor,
        strokeOpacity: r.strokeOpacity,
        strokeWidth: Number(r.strokeWidth) || 0,
        enabled: true
      }
    );
  }
  shapeComp.type = 'custom';
  shapeComp.lockToTransform = false;
  shapeComp.elements = elements;
}

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'shapeClearElements',
      label: 'Clear Shape Elements',
      description: 'Removes all custom shape elements from a ShapeRenderer component.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Clear Shape',
          headerColor: '#00ACC1',
          category: 'Rendering & Camera'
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
`const targetId = inputs.targetEntity || 'self';
const entity = context.assert.exists(context.entity.get(targetId));
const shapeComp = context.assert.hasComponent(entity, 'ShapeRenderer');
if (context.shape && typeof context.shape.clear === 'function') {
  context.shape.clear(entity);
} else {
  shapeComp.elements = [];
}
outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'shapeSetTint',
      label: 'Set Shape Tint',
      description: 'Updates the base tint color of a ShapeRenderer, optionally overriding polygon fillColor entries.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Set Shape Tint',
          headerColor: '#00ACC1',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' },
          { id: 'color', dataType: 'string', color: '#F48FB1', defaultValue: '#FFFFFF' },
          { id: 'overrideElements', dataType: 'boolean', color: '#E57373', defaultValue: true }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' }
        ],
        data: {
          values: {
            targetEntity: 'self',
            color: '#FFFFFF',
            overrideElements: true
          },
          code:
`const targetId = inputs.targetEntity || 'self';
const entity = context.assert.exists(context.entity.get(targetId));
const shapeComp = context.assert.hasComponent(entity, 'ShapeRenderer');
const color = String(inputs.color || '#FFFFFF');
const override = Boolean(inputs.overrideElements);

shapeComp.color = color;
if (override && Array.isArray(shapeComp.elements)) {
  shapeComp.elements = shapeComp.elements.map((el) => {
    if (el && el.type === 'polygon') {
      return Object.assign({}, el, { fillColor: color });
    }
    return el;
  });
}

outputs.execOut = true;
return;`
        }
      }
    },
{
      type: 'uiBarSetFill',
      label: 'Set UI Bar Fill',
      description: 'Scales a UI or world bar width based on value / maxValue relative to maxWidth.',
      dynamicMode: 'none',
      defaultData: {
        settings: {
          headerTitle: 'Set Bar Fill',
          headerColor: '#00ACC1',
          category: 'Rendering & Camera'
        },
        inputs: [
          { id: 'execIn', dataType: 'execution', color: '#FFFFFF' },
          { id: 'targetEntity', dataType: 'string', color: '#F48FB1', defaultValue: 'self' },
          { id: 'value', dataType: 'number', color: '#64B5F6', defaultValue: 1 },
          { id: 'maxValue', dataType: 'number', color: '#64B5F6', defaultValue: 1 },
          { id: 'maxWidth', dataType: 'number', color: '#64B5F6', defaultValue: 100 }
        ],
        outputs: [
          { id: 'execOut', dataType: 'execution', color: '#FFFFFF' },
          { id: 'ratio', dataType: 'number', color: '#64B5F6' },
          { id: 'width', dataType: 'number', color: '#64B5F6' }
        ],
        data: {
          values: {
            targetEntity: 'self',
            value: 1,
            maxValue: 1,
            maxWidth: 100
          },
          code:
`const targetId = inputs.targetEntity || 'self';
const entity = context.assert.exists(context.entity.get(targetId));
const tf = (entity.components && (entity.components.UITransform || entity.components.Transform)) || null;
context.assert.exists(tf, 'Target entity requires UITransform or Transform');

const val = Number(inputs.value) || 0;
const maxVal = Number(inputs.maxValue) || 0;
const maxW = Math.max(0, Number(inputs.maxWidth) || 0);
const ratio = maxVal > 0 ? Math.max(0, Math.min(1, val / maxVal)) : 0;
const width = ratio * maxW;

tf.width = width;
outputs.ratio = ratio;
outputs.width = width;
outputs.execOut = true;
return;`
        }
      }
    }
  ]
};
