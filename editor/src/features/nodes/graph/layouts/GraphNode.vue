<template>
  <div 
    ref="nodeRef"
    data-testid="graph-node"
    :data-node-id="data.id"
    :data-node-type="data.type"
    class="node-container absolute w-[200px] flex flex-col select-none border-2 rounded-lg transition-[border-color,opacity] duration-150 ease-out" 
    :class="[
      isDragging ? 'transition-none' : '',
      'bg-white dark:bg-[#252526]',
      isSelected 
        ? 'border-blue-500 z-50 shadow-md' 
        : isRaised
          ? 'border-slate-200 dark:border-[#3f3f46] hover:border-slate-300 dark:hover:border-[#52525b] z-40'
          : 'border-slate-200 dark:border-[#3f3f46] hover:border-slate-300 dark:hover:border-[#52525b] z-10',
      isDimmed ? 'opacity-30' : 'opacity-100'
    ]"
    :style="{ 
        transform: `translate(${Math.round(position.x)}px, ${Math.round(position.y)}px)`,
        willChange: isDragging ? 'transform' : 'auto',
        contain: 'layout style'
    }"
    @pointerdown="$emit('drag-start',$event)"
    @contextmenu.stop.prevent="$emit('node-contextmenu',$event, data)"
  >
    
    <div 
      data-testid="graph-node-header"
      class="h-8 px-3 flex items-center justify-between border-b rounded-t-[4px] shrink-0 border-black/5 dark:border-white/5"
      :style="{ backgroundColor: headerBackground }"
    >
       <div class="flex items-center gap-2 truncate">
         <div class="w-2 h-2 rounded-full bg-white/50 shadow-sm shrink-0"></div>
         <span data-testid="graph-node-title" class="text-[11px] font-bold text-white uppercase tracking-wide truncate shadow-sm">
           {{ data.settings?.headerTitle || 'Node' }}
         </span>
       </div>
       <div class="flex items-center gap-1 shrink-0">
         <span
           v-if="validationBadge"
           data-testid="graph-node-validation-badge"
           :title="validationBadge.tooltip"
           class="px-1 py-0.5 rounded text-[9px] font-mono font-bold leading-none border"
           :class="validationBadge.hasError
             ? 'bg-red-500/20 text-white border-red-300/70'
             : 'bg-amber-500/20 text-white border-amber-300/70'"
         >
           {{ validationBadge.label }}
         </span>
         <button
           v-if="largeTouch"
           type="button"
           data-testid="graph-node-menu-btn"
           aria-label="Node actions"
           class="w-7 h-7 -mr-1.5 text-white/80 hover:text-white cursor-pointer flex items-center justify-center rounded"
           @pointerdown.stop
           @click.stop="$emit('node-contextmenu', $event, data)"
         >
           <MoreVertical class="w-3.5 h-3.5" />
         </button>
       </div>
    </div>

    <div 
      class="relative"
      :style="{ height: minBodyHeight + 'px' }"
    >
      <div class="absolute w-full px-3 py-2 flex flex-col gap-1 z-20" :style="{ top: (maxPorts * 24) + 'px' }">
         <div v-for="fieldKey in visibleFields" :key="fieldKey" class="n-field-row" @pointerdown.stop>
            <span class="n-label capitalize truncate flex-1">{{ fieldKey }}</span>
            <div 
              data-testid="graph-node-field-value"
              :data-field-key="fieldKey"
              class="n-value-box cursor-pointer hover:bg-black/5 dark:hover:bg-white/10 truncate max-w-[80px] text-right"
              :class="typeof data.data[fieldKey] === 'boolean' 
                ? 'text-red-500 dark:text-red-400' 
                : 'text-blue-600 dark:text-blue-300'"
              @click="editValue(fieldKey)"
            >
              <span v-if="typeof data.data[fieldKey] === 'boolean'">
                  {{ data.data[fieldKey] ? 'true' : 'false' }}
              </span>
              <span v-else>
                  {{ data.data[fieldKey] }}
              </span>
            </div>
         </div>
      </div>

      <div class="absolute left-0 top-0 w-1/2 h-full pointer-events-none">
        <div 
          v-for="(input, index) in data.inputs" 
          :key="input.id" 
          class="absolute left-0 w-full h-[24px] flex items-center"
          :style="{ top: (12 + (index * 24) - 6) + 'px' }" 
        >
          <span
            v-if="input.id === 'execIn' && isExecInAutoTrigger"
            data-testid="graph-node-exec-in-badge"
            class="absolute right-full mr-2 whitespace-nowrap px-1.5 py-0.5 rounded border text-[9px] font-mono leading-none pointer-events-none"
            :class="isExecInSignalUnset
              ? 'bg-background text-red-500 border-red-500/70'
              : 'bg-background text-slate-600 dark:text-slate-300 border-slate-300 dark:border-zinc-600'"
          >
            {{ execInBadgeText }}
          </span>

          <div 
            data-testid="graph-node-input-port"
            :data-port-id="input.id"
            :data-port-type="input.dataType"
            class="relative -left-1.5 w-3 h-3 rounded-full border-2 transition-colors hover:ring-2 hover:ring-blue-400 cursor-crosshair pointer-events-auto z-30 border-slate-400 dark:border-slate-600"
            :class="[
              { 'opacity-40': input.id === 'execIn' && isExecInAutoTrigger },
              largeTouch ? 'before:content-[\'\'] before:absolute before:-inset-x-3 before:-inset-y-1.5' : '',
              getPortVisualClass(input, 'input')
            ]"
            :style="{ backgroundColor: input.color }" 
            @pointerdown.stop="$emit('connect-start',$event, input.id, 'input')" 
            @click.stop="$emit('port-tap', input.id, 'input')"
            @mouseenter="!isTouchDevice && $emit('port-hover', $event, input.dataType)" 
            @mouseleave="!isTouchDevice && $emit('port-leave')"
          ></div>
          
          <span
            data-testid="graph-node-input-label"
            class="ml-2 text-[10px] font-medium truncate opacity-90 text-slate-600 dark:text-slate-300"
            :class="[
              canTapLabel ? 'pointer-events-auto cursor-pointer py-1' : '',
              isPortDimmed(input, 'input') ? 'opacity-30' : ''
            ]"
            @pointerdown="onLabelPointerDown($event, input.id, 'input')"
            @click="onLabelClick($event, input.id, 'input')"
          >
            {{ input.label || input.id }}
          </span>
        </div>
      </div>

      <div class="absolute right-0 top-0 w-1/2 h-full pointer-events-none">
        <div 
          v-for="(output, index) in data.outputs" 
          :key="output.id" 
          class="absolute right-0 w-full h-[24px] flex items-center justify-end"
          :style="{ top: (12 + (index * 24) - 6) + 'px' }"
        >
          <span
            data-testid="graph-node-output-label"
            class="mr-2 text-[10px] font-medium truncate opacity-90 text-right text-slate-600 dark:text-slate-300"
            :class="[
              canTapLabel ? 'pointer-events-auto cursor-pointer py-1' : '',
              isPortDimmed(output, 'output') ? 'opacity-30' : ''
            ]"
            @pointerdown="onLabelPointerDown($event, output.id, 'output')"
            @click="onLabelClick($event, output.id, 'output')"
          >
            {{ output.label || output.id }}
          </span>

          <div 
            data-testid="graph-node-output-port"
            :data-port-id="output.id"
            :data-port-type="output.dataType"
            class="relative -right-1.5 w-3 h-3 rounded-full border-2 transition-colors hover:ring-2 hover:ring-blue-400 cursor-crosshair pointer-events-auto z-30 border-slate-400 dark:border-slate-600"
            :class="[
              largeTouch ? 'before:content-[\'\'] before:absolute before:-inset-x-3 before:-inset-y-1.5' : '',
              getPortVisualClass(output, 'output')
            ]"
            :style="{ backgroundColor: output.color }" 
            @pointerdown.stop="$emit('connect-start',$event, output.id, 'output')"
            @click.stop="$emit('port-tap', output.id, 'output')"
            @mouseenter="!isTouchDevice && $emit('port-hover', $event, output.dataType)"
            @mouseleave="!isTouchDevice && $emit('port-leave')"
          ></div>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { computed } from 'vue'
import { MoreVertical } from 'lucide-vue-next'
import { usePrompt } from '@composables/composables.js'

const props = defineProps({ 
  data: Object, 
  position: { type: Object, default: () => ({ x: 0, y: 0 }) },
  isSelected: Boolean,
  isRaised: { type: Boolean, default: false },
  isDimmed: Boolean,
  isDragging: Boolean,
  pendingPort: { type: Object, default: null },
  connectMode: { type: Boolean, default: false },
  isPortCompatible: { type: Function, default: null },
  largeTouch: { type: Boolean, default: false },
  isExecInConnected: { type: Boolean, default: false },
  variableNameMap: { type: Object, default: null },
  validationIssues: { type: Array, default: () => [] },
  isTouchDevice: { type: Boolean, default: false }
})

const canTapLabel = computed(() => Boolean(props.connectMode || props.largeTouch))

const isPortPending = (portId, direction) => {
  return Boolean(
    props.pendingPort &&
    props.pendingPort.nodeId === props.data?.id &&
    props.pendingPort.portId === portId &&
    props.pendingPort.direction === direction
  )
}

const isPortDimmed = (port, direction) => {
  if (!props.pendingPort) return false
  if (isPortPending(port.id, direction)) return false
  if (props.pendingPort.nodeId === props.data?.id) return true
  if (props.pendingPort.direction === direction) return true
  if (port.enabled === false) return true
  if (typeof props.isPortCompatible === 'function') {
    const srcType = props.pendingPort.dataType || 'any'
    const tgtType = port.dataType || 'any'
    return !props.isPortCompatible(srcType, tgtType)
  }
  return false
}

const getPortVisualClass = (port, direction) => {
  if (!props.pendingPort) return ''
  if (isPortPending(port.id, direction)) return 'ring-2 ring-primary scale-125'
  if (isPortDimmed(port, direction)) return 'opacity-30'
  return 'ring-2 ring-emerald-500/80 scale-110'
}

const emit = defineEmits(['drag-start', 'connect-start', 'port-tap', 'port-hover', 'port-leave', 'node-contextmenu'])

const onLabelPointerDown = (event, portId, direction) => {
  if (!props.connectMode) return
  event.stopPropagation()
  emit('connect-start', event, portId, direction)
}

const onLabelClick = (event, portId, direction) => {
  if (!canTapLabel.value) return
  event.stopPropagation()
  emit('port-tap', portId, direction)
}

const { prompt } = usePrompt()

const headerBackground = computed(() => (props.data.settings?.headerColor || '#333') + 'CC')
const visibleFields = computed(() => props.data.settings?.visibleDataFields || [])

const execInMode = computed(() => props.data?.data?.execInMode || 'wire')
const isExecInAutoTrigger = computed(() => execInMode.value !== 'wire' && !props.isExecInConnected)

const execInSignalLabel = computed(() => {
  const mode = props.data?.data?.valueModes?.execInSignal || 'input'
  if (mode === 'variable') {
    const varId = props.data?.data?.variableBindings?.execInSignal
    if (!varId) return ''
    return props.variableNameMap?.get(varId) || 'var'
  }
  return String(props.data?.data?.execInSignal ?? '').trim()
})

const isExecInSignalUnset = computed(() => {
  return execInMode.value === 'onSignal' && !execInSignalLabel.value
})

const validationBadge = computed(() => {
  const list = props.validationIssues
  if (!Array.isArray(list) || list.length === 0) return null
  const critical = list.filter(i => i.severity === 'error' || i.severity === 'warn')
  if (critical.length === 0) return null
  const hasError = critical.some(i => i.severity === 'error')
  return {
    hasError,
    label: hasError ? `E:${critical.length}` : `W:${critical.length}`,
    tooltip: critical.map(i => `[${i.severity.toUpperCase()}] ${i.message}`).join('\n')
  }
})

const execInBadgeText = computed(() => {
  switch (execInMode.value) {
    case 'onTick': return 'tick'
    case 'onSceneStart': return 'scene'
    case 'onSignal': return `sig:${execInSignalLabel.value || '?'}`
    default: return ''
  }
})

const maxPorts = computed(() => {
  const inputCount = props.data.inputs?.length || 0
  const outputCount = props.data.outputs?.length || 0
  return Math.max(inputCount, outputCount)
})

const minBodyHeight = computed(() => {
  const portArea = 12 + (maxPorts.value * 24)
  const variableArea = visibleFields.value.length > 0 ? (visibleFields.value.length * 30) + 10 : 12
  return portArea + variableArea
})

const editValue = async (key) => {
  const current = props.data.data[key]
  if (typeof current === 'boolean') {
    props.data.data[key] = !current
    return
  }
  const res = await prompt({ title: `Edit ${key}`, defaultValue: current })
  if (res !== null) {
    props.data.data[key] = isNaN(Number(res)) ? res : Number(res)
  }
}
</script>