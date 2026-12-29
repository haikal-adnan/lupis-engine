import { reactive, watch } from 'vue';

export const GRAPH_PREFS_STORAGE_KEY = 'lupis-graph-prefs';

export const DEFAULT_GRAPH_PREFS = Object.freeze({
  hideWires: false,
  hideWireBadges: false,
  hideGroups: false,
  hideGrid: false,
  hideValidationBadges: false,
  muteSelectionDimming: false,
  snapToGrid: true,
  preventOverlap: false
});

function readGraphPrefs() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(GRAPH_PREFS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_GRAPH_PREFS };
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const next = { ...DEFAULT_GRAPH_PREFS };
        for (const key of Object.keys(DEFAULT_GRAPH_PREFS)) {
          if (typeof parsed[key] === 'boolean') {
            next[key] = parsed[key];
          }
        }
        return next;
      }
    }
  } catch (e) {
    console.error(`Error reading ${GRAPH_PREFS_STORAGE_KEY} from localStorage`, e);
  }
  return { ...DEFAULT_GRAPH_PREFS };
}

function writeGraphPrefs(prefs) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(GRAPH_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch (e) {
    console.error(`Error writing ${GRAPH_PREFS_STORAGE_KEY} to localStorage`, e);
  }
}

const graphPrefs = reactive(readGraphPrefs());

watch(
  graphPrefs,
  (val) => {
    writeGraphPrefs({ ...val });
  },
  { deep: true, flush: 'sync' }
);

export function resetGraphPrefs() {
  Object.assign(graphPrefs, DEFAULT_GRAPH_PREFS);
}

export function useGraphPreferences() {
  return {
    graphPrefs,
    resetGraphPrefs
  };
}
