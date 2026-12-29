<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 sm:p-4"
        data-testid="import-conflict-modal-overlay"
        @click.self="emit('close')"
      >
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="import-conflict-title"
          aria-describedby="import-conflict-message"
          data-testid="import-conflict-modal"
          class="w-full max-w-sm max-h-[calc(100dvh-2rem)] flex flex-col bg-background border border-border rounded-lg shadow-xl overflow-hidden"
        >
          <div class="px-4 py-3 border-b border-border bg-muted/30 shrink-0">
            <h3
              id="import-conflict-title"
              class="text-sm font-semibold text-foreground truncate"
              data-testid="import-conflict-title"
            >
              Project Already Exists
            </h3>
          </div>

          <div class="px-4 py-4 overflow-y-auto custom-scroll">
            <p
              id="import-conflict-message"
              class="text-sm text-muted-foreground leading-relaxed"
              data-testid="import-conflict-message"
            >
              "{{ projectName }}" already exists. Override the existing project or create it as a new project?
            </p>
          </div>

          <div class="px-4 py-3 bg-muted/30 border-t border-border flex justify-end gap-2 shrink-0">
            <button
              type="button"
              data-testid="import-conflict-cancel-btn"
              class="px-3 py-1.5 text-xs font-medium text-foreground bg-transparent hover:bg-muted border border-border rounded transition-colors"
              @click="emit('close')"
            >
              Cancel
            </button>

            <button
              type="button"
              data-testid="import-conflict-create-new-btn"
              class="px-3 py-1.5 text-xs font-medium text-foreground bg-secondary hover:bg-secondary/80 border border-border rounded transition-colors"
              @click="emit('select', 'create-new')"
            >
              Create as New
            </button>

            <button
              type="button"
              data-testid="import-conflict-override-btn"
              class="px-3 py-1.5 text-xs font-medium text-white bg-destructive hover:bg-destructive/90 rounded transition-colors shadow-sm"
              @click="emit('select', 'override')"
            >
              Override
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { watch, onBeforeUnmount } from 'vue';

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  projectName: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['close', 'select']);

const handleKeydown = (e) => {
  if (e.key === 'Escape') {
    emit('close');
  }
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      window.addEventListener('keydown', handleKeydown);
    } else {
      window.removeEventListener('keydown', handleKeydown);
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>
