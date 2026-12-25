<script setup>
import { IconButton } from "@components/components.js";
import { PanelRightClose, PanelRightOpen } from 'lucide-vue-next'
import { useMobileEditor } from '@composables/composables.js'

const { isMobileLayout } = useMobileEditor()

const props = defineProps({
  collapsed: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: 'Inspector'
  },
  locked: {
    type: Boolean,
    default: false
  }
})

defineEmits(['toggle'])
</script>

<template>
  <div class="h-full flex flex-col bg-editor-sidebar overflow-hidden border-l border-border">
    
    <div
      v-if="!collapsed && !isMobileLayout"
      class="h-10 shrink-0 flex items-center justify-between px-2 border-b border-border bg-muted/70"
    >
      <h3
        data-testid="right-panel-title"
        class="pl-2 text-xs font-bold uppercase tracking-wider text-foreground/90 select-none truncate"
      >
        {{ title }}
      </h3>

      <IconButton
        ghost
        tooltip="Collapse Panel"
        @click="$emit('toggle')"
      >
        <PanelRightClose
          class="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors"
          :stroke-width="1.5"
        />
      </IconButton>
    </div>

    <div
      v-else-if="collapsed"
      class="h-10 shrink-0 flex items-center justify-center border-b border-border bg-muted/40"
    >
      <IconButton
        ghost
        tooltip="Expand Panel"
        @click="$emit('toggle')"
      >
        <PanelRightOpen
          class="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors"
          :stroke-width="1.5"
        />
      </IconButton>
    </div>

    <div
      v-show="!collapsed"
      class="flex-1 scrollbar-thin bg-editor-sidebar relative"
      :class="locked ? 'overflow-hidden pointer-events-none select-none' : 'overflow-y-auto'"
    >
      <slot />
    </div>

    <div
      v-if="collapsed"
      class="flex-1 py-4 flex items-center justify-center bg-background cursor-pointer hover:bg-secondary/30 transition-colors group"
      :title="'Expand ' + title"
      @click="$emit('toggle')"
    >
      <div
        class="writing-vertical-lr text-[10px] font-bold text-muted-foreground tracking-widest uppercase opacity-70 group-hover:opacity-100 group-hover:text-primary transition-all select-none whitespace-nowrap"
      >
        {{ title }}
      </div>
    </div>

  </div>
</template>

<style scoped>
.writing-vertical-lr {
  writing-mode: vertical-lr;
  text-orientation: mixed;
  transform: rotate(180deg);
}
</style>