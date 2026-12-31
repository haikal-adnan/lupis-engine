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
        data-testid="create-project-modal-overlay"
        @click.self="handleCancel"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="New Project"
          data-testid="create-project-modal"
          class="w-full max-w-4xl max-h-[calc(100dvh-2rem)] md:h-[540px] flex flex-col bg-background border border-border rounded-lg shadow-xl overflow-hidden"
        >
          <div class="px-4 py-3 border-b border-border bg-muted/30 shrink-0 flex items-center justify-between">
            <h3 class="text-sm font-semibold text-foreground truncate" data-testid="modal-title">
              New Project
            </h3>
          </div>

          <div class="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
            <!-- Left: Menu Level Sidebar -->
            <nav
              aria-label="Template levels"
              class="shrink-0 md:w-44 bg-muted/30 border-b md:border-b-0 md:border-r border-border p-2 flex md:flex-col gap-1 overflow-x-auto"
            >
              <button
                v-for="menu in TEMPLATE_MENUS"
                :key="menu.key"
                type="button"
                :data-testid="`template-menu-${menu.key}`"
                @click="activeMenu = menu.key"
                class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-xs transition-colors whitespace-nowrap text-left"
                :class="activeMenu === menu.key
                  ? 'bg-accent text-foreground font-medium border border-border'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60 border border-transparent'"
              >
                <span>{{ menu.label }}</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">
                  {{ getMenuCount(menu.key) }}
                </span>
              </button>
            </nav>

            <!-- Center: Template Browser -->
            <section class="flex-1 min-w-0 min-h-[200px] flex flex-col bg-background">
              <div class="p-3 border-b border-border shrink-0">
                <BaseSearchInput
                  v-model="searchQuery"
                  placeholder="Search templates or nodes..."
                  input-test-id="template-search-input"
                  class="max-w-none"
                />
              </div>

              <div class="flex-1 min-h-0">
                <ScrollArea>
                  <div v-if="filteredTemplates.length > 0" class="p-3 grid grid-cols-1 gap-2">
                    <button
                      v-for="template in filteredTemplates"
                      :key="template.id"
                      type="button"
                      :data-testid="`template-card-${template.id}`"
                      @click="selectedTemplateId = template.id"
                      class="w-full text-left p-2 rounded-md border transition-colors flex items-center gap-3"
                      :class="selectedTemplateId === template.id
                        ? 'bg-accent border-primary'
                        : 'bg-card border-border hover:bg-secondary/50'"
                    >
                      <img
                        v-if="template.thumbnail"
                        :src="template.thumbnail"
                        :alt="template.name"
                        loading="lazy"
                        class="w-24 aspect-video shrink-0 rounded border border-border bg-muted object-cover"
                      />
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-semibold text-foreground truncate">
                            {{ template.name }}
                          </span>
                          <span class="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">
                            {{ template.levelLabel }}
                          </span>
                        </div>
                        <p class="mt-1 text-[11px] text-muted-foreground line-clamp-1">
                          {{ template.description }}
                        </p>
                      </div>
                    </button>
                  </div>

                  <div v-else class="p-6 text-center text-xs text-muted-foreground">
                    No templates match your search.
                  </div>
                </ScrollArea>
              </div>
            </section>

            <!-- Right: Detail & Project Form -->
            <aside class="shrink-0 md:w-72 flex flex-col bg-muted/20 border-t md:border-t-0 md:border-l border-border">
              <div class="flex-1 min-h-0 p-4 space-y-4 overflow-y-auto custom-scroll">
                <img
                  v-if="selectedTemplate.thumbnail"
                  :src="selectedTemplate.thumbnail"
                  :alt="selectedTemplate.name"
                  class="w-full aspect-video rounded border border-border bg-muted object-cover"
                />

                <div class="space-y-3 pb-3 border-b border-border">
                  <BaseInput
                    ref="inputRef"
                    v-model="projectName"
                    label="Project Name"
                    :placeholder="defaultProjectName"
                    data-testid="project-name-input"
                    @input="handleNameInput"
                    @keydown.enter="handleConfirm"
                  />

                  <BaseInput
                    v-model="projectDescription"
                    label="Description"
                    placeholder="Short description..."
                    data-testid="project-desc-input"
                    @input="handleDescInput"
                    @keydown.enter="handleConfirm"
                  />
                </div>

                <div class="space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <h4 class="text-xs font-semibold text-foreground truncate">
                      {{ selectedTemplate.name }}
                    </h4>
                    <span class="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">
                      {{ selectedTemplate.levelLabel }}
                    </span>
                  </div>
                  <p class="text-[11px] text-muted-foreground leading-relaxed">
                    {{ selectedTemplate.description }}
                  </p>
                  <div class="flex items-center gap-3 text-[11px] text-muted-foreground">
                    <span>Scripts: {{ selectedTemplate.scriptCount }}</span>
                    <span>Assets: 0</span>
                  </div>
                  <div v-if="selectedTemplate.nodes?.length" class="pt-1 flex flex-wrap gap-1">
                    <span
                      v-for="nodeName in selectedTemplate.nodes"
                      :key="nodeName"
                      class="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground font-mono"
                    >
                      {{ nodeName }}
                    </span>
                  </div>
                </div>
              </div>

              <div class="px-4 py-3 bg-muted/30 border-t border-border flex justify-end gap-2 shrink-0">
                <BaseButton
                  ghost
                  height-class="h-7"
                  data-testid="cancel-create-project-btn"
                  @click="handleCancel"
                >
                  Cancel
                </BaseButton>

                <BaseButton
                  height-class="h-7"
                  data-testid="submit-create-project-btn"
                  @click="handleConfirm"
                >
                  Create
                </BaseButton>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue';
import { BaseInput, BaseSearchInput, BaseButton, ScrollArea } from '@components/components.js';
import { TEMPLATE_MENUS, PROJECT_TEMPLATES, getTemplateById } from '@projects/templates/index.js';

const ADJECTIVES = [
  'Amber', 'Bold', 'Bright', 'Calm', 'Clear', 'Crisp',
  'Dusk', 'Fierce', 'Frost', 'Gentle', 'Golden', 'Grand',
  'Iron', 'Jade', 'Kind', 'Lunar', 'Misty', 'Nimble',
  'Noble', 'North', 'Quiet', 'Rapid', 'Silver', 'Solar',
  'Steady', 'Still', 'Swift', 'Timber', 'Vivid', 'Wild'
];

const NOUNS = [
  'Anvil', 'Arrow', 'Beacon', 'Bridge', 'Canyon', 'Cedar',
  'Comet', 'Coral', 'Crest', 'Delta', 'Drift', 'Echo',
  'Ember', 'Falcon', 'Field', 'Forge', 'Glade', 'Harbor',
  'Hollow', 'Island', 'Lantern', 'Meadow', 'Orbit', 'Peak',
  'Pine', 'Prism', 'Quarry', 'Ridge', 'River', 'Tower'
];

const generateProjectName = (existingNames = []) => {
  const taken = new Set(existingNames.map((n) => String(n || '').trim().toLowerCase()));

  for (let i = 0; i < 50; i++) {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const candidate = `${adj} ${noun}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  const base = `${ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]} ${NOUNS[Math.floor(Math.random() * NOUNS.length)]}`;
  let suffix = 2;
  while (taken.has(`${base} ${suffix}`.toLowerCase())) {
    suffix++;
  }
  return `${base} ${suffix}`;
};

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  existingNames: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['close', 'create']);

const inputRef = ref(null);
const projectName = ref('');
const defaultProjectName = ref('');
const projectDescription = ref('');
const activeMenu = ref('all');
const searchQuery = ref('');
const selectedTemplateId = ref('empty');

const getMenuCount = (menuKey) => {
  if (menuKey === 'all') return PROJECT_TEMPLATES.length;
  return PROJECT_TEMPLATES.filter((t) => t.level === menuKey).length;
};

const filteredTemplates = computed(() => {
  const query = searchQuery.value.trim().toLowerCase();
  return PROJECT_TEMPLATES.filter((template) => {
    if (activeMenu.value !== 'all' && template.level !== activeMenu.value) {
      return false;
    }
    if (!query) return true;
    const haystack = [
      template.name,
      template.description,
      template.levelLabel,
      ...(template.tags || []),
      ...(template.nodes || [])
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
});

const selectedTemplate = computed(() => getTemplateById(selectedTemplateId.value));

watch(() => props.isOpen, async (isOpen) => {
  if (isOpen) {
    activeMenu.value = 'all';
    searchQuery.value = '';
    selectedTemplateId.value = 'empty';
    projectName.value = '';
    defaultProjectName.value = generateProjectName(props.existingNames);
    projectDescription.value = '';

    await nextTick();
    if (inputRef.value?.$el) {
      const inputEl = inputRef.value.$el.querySelector('input') || inputRef.value.$el;
      inputEl.focus();
    }
  }
});

const handleNameInput = (e) => {
  projectName.value = e?.target?.value ?? '';
};

const handleDescInput = (e) => {
  projectDescription.value = e?.target?.value ?? '';
};

const handleCancel = () => {
  emit('close');
};

const handleConfirm = () => {
  const finalName = projectName.value.trim() || defaultProjectName.value;
  if (!finalName) return;

  emit('create', {
    name: finalName,
    description: projectDescription.value.trim(),
    templateId: selectedTemplateId.value
  });
};
</script>
