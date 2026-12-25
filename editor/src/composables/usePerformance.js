import { ref, watch } from 'vue';
import { useResourcePrefs } from '@composables/useResourcePrefs.js';

const isReduceMotion = ref(
  typeof window !== 'undefined'
    ? localStorage.getItem('perf_reduce_motion') === 'true' || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false
);

function applyMotion() {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  if (isReduceMotion.value) {
    html.classList.add('reduce-motion');
  } else {
    html.classList.remove('reduce-motion');
  }
}

let syncedWithPrefs = false;
function initSync() {
  if (syncedWithPrefs) return;
  syncedWithPrefs = true;

  const { resourcePrefs } = useResourcePrefs();

  if (typeof window !== 'undefined') {
    const hasLegacy = localStorage.getItem('perf_reduce_motion') !== null;
    if (hasLegacy) {
      resourcePrefs.editor.reduceMotion = isReduceMotion.value;
    } else {
      isReduceMotion.value = Boolean(resourcePrefs.editor.reduceMotion);
    }
    applyMotion();
  }

  watch(
    () => resourcePrefs.editor.reduceMotion,
    (val) => {
      isReduceMotion.value = Boolean(val);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('perf_reduce_motion', String(isReduceMotion.value));
      }
      applyMotion();
    },
    { flush: 'sync' }
  );
}

if (typeof window !== 'undefined') {
  applyMotion();
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    if (localStorage.getItem('perf_reduce_motion') === null) {
      isReduceMotion.value = e.matches;
      applyMotion();
    }
  });
}

export function usePerformance() {
  initSync();
  const { resourcePrefs } = useResourcePrefs();

  function setReduceMotion(val) {
    const next = Boolean(val);
    isReduceMotion.value = next;
    resourcePrefs.editor.reduceMotion = next;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('perf_reduce_motion', String(next));
    }
    applyMotion();
  }

  function toggleReduceMotion() {
    setReduceMotion(!isReduceMotion.value);
  }

  return {
    isReduceMotion,
    toggleReduceMotion,
    setReduceMotion
  };
}
