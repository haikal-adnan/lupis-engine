import { ref, reactive, computed, watch } from 'vue';

const STORAGE_KEY = 'lupis_mobile_editor_prefs';

const DEFAULT_PREFS = {
  authoringMobileMode: 'disable', // 'disable' | 'partial' | 'full'
  oneFingerPan: false,
  largeTouchHandles: true,
  tapToConnectPins: true,
  inPagePreview: false
};

function normalizeMode(parsed) {
  if (['disable', 'partial', 'full'].includes(parsed?.authoringMobileMode)) {
    return parsed.authoringMobileMode;
  }
  if (parsed?.floatingToolbarMode === 'show') return 'partial';
  return 'disable';
}

function loadPrefs() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_PREFS };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      authoringMobileMode: normalizeMode(parsed),
      oneFingerPan: Boolean(parsed.oneFingerPan),
      largeTouchHandles: parsed.largeTouchHandles !== false,
      tapToConnectPins: parsed.tapToConnectPins !== false,
      inPagePreview: Boolean(parsed.inPagePreview)
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

const mobilePrefs = reactive(loadPrefs());
const isNarrowScreen = ref(false);
const isPhoneDevice = ref(false);
const activeMobileTool = ref(mobilePrefs.oneFingerPan ? 'pan' : 'move');
const autoContextMenu = ref(false);

let listenersInitialized = false;
let zoomLockActive = false;
let narrowMq = null;
let phoneMq = null;

const BASE_VIEWPORT = 'width=device-width, initial-scale=1.0, viewport-fit=cover, interactive-widget=resizes-visual';
const LOCKED_VIEWPORT = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover, interactive-widget=resizes-visual';

const preventGesture = (e) => e.preventDefault();
const preventMultiTouchMove = (e) => {
  if (e.touches && e.touches.length > 1) e.preventDefault();
};
const preventCtrlWheel = (e) => {
  if (e.ctrlKey) e.preventDefault();
};
const blockContextMenu = (e) => {
  const target = e.target;
  if (target && (['INPUT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable)) {
    return;
  }
  e.preventDefault();
  e.stopImmediatePropagation();
};

function syncZoomLock(mode) {
  if (typeof document === 'undefined') return;
  const shouldLock = mode === 'full';
  if (shouldLock === zoomLockActive) return;
  zoomLockActive = shouldLock;

  const meta = document.querySelector('meta[name="viewport"]');
  if (meta) {
    meta.setAttribute('content', shouldLock ? LOCKED_VIEWPORT : BASE_VIEWPORT);
  }

  document.documentElement.classList.toggle('mobile-lock-zoom', shouldLock);

  if (shouldLock) {
    document.addEventListener('gesturestart', preventGesture, { passive: false });
    document.addEventListener('gesturechange', preventGesture, { passive: false });
    document.addEventListener('touchmove', preventMultiTouchMove, { passive: false });
    document.addEventListener('wheel', preventCtrlWheel, { passive: false });
    document.addEventListener('contextmenu', blockContextMenu, { capture: true });
  } else {
    document.removeEventListener('gesturestart', preventGesture);
    document.removeEventListener('gesturechange', preventGesture);
    document.removeEventListener('touchmove', preventMultiTouchMove);
    document.removeEventListener('wheel', preventCtrlWheel);
    document.removeEventListener('contextmenu', blockContextMenu, { capture: true });
  }
}

function syncMediaQueries() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    isNarrowScreen.value = false;
    isPhoneDevice.value = false;
    return;
  }

  narrowMq = window.matchMedia('(max-width: 767px)');
  phoneMq = window.matchMedia('(max-width: 767px) and (pointer: coarse)');

  isNarrowScreen.value = Boolean(narrowMq.matches);
  isPhoneDevice.value = Boolean(phoneMq.matches);

  if (listenersInitialized) return;

  const onNarrowChange = (e) => { isNarrowScreen.value = Boolean(e.matches); };
  const onPhoneChange = (e) => { isPhoneDevice.value = Boolean(e.matches); };

  if (typeof narrowMq.addEventListener === 'function') {
    narrowMq.addEventListener('change', onNarrowChange);
    phoneMq.addEventListener('change', onPhoneChange);
  } else if (typeof narrowMq.addListener === 'function') {
    narrowMq.addListener(onNarrowChange);
    phoneMq.addListener(onPhoneChange);
  }
  listenersInitialized = true;
}

watch(
  mobilePrefs,
  (val) => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...val }));
      }
    } catch {}
  },
  { deep: true }
);

watch(
  () => mobilePrefs.authoringMobileMode,
  (mode) => syncZoomLock(mode),
  { immediate: true }
);

export function useMobileEditor() {
  syncMediaQueries();
  syncZoomLock(mobilePrefs.authoringMobileMode);

  const showFloatingToolbar = computed(() => {
    return mobilePrefs.authoringMobileMode === 'partial' || mobilePrefs.authoringMobileMode === 'full';
  });

  const isMobileLayout = computed(() => {
    return isNarrowScreen.value || mobilePrefs.authoringMobileMode === 'full';
  });

  const isFullMobileMode = computed(() => {
    return mobilePrefs.authoringMobileMode === 'full';
  });

  const toggleAutoContextMenu = () => {
    autoContextMenu.value = !autoContextMenu.value;
  };

  const setMobileTool = (tool) => {
    if (!['select', 'pan', 'move', 'resize', 'connect', 'marquee'].includes(tool)) return;
    activeMobileTool.value = tool;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('lupis:mobile-tool', { detail: { tool } }));
    }
  };

  const resetPrefs = () => {
    Object.assign(mobilePrefs, DEFAULT_PREFS);
    activeMobileTool.value = 'move';
    autoContextMenu.value = false;
  };

  return {
    mobilePrefs,
    isNarrowScreen,
    isPhoneDevice,
    isMobileLayout,
    isFullMobileMode,
    showFloatingToolbar,
    activeMobileTool,
    autoContextMenu,
    toggleAutoContextMenu,
    setMobileTool,
    resetPrefs,
    syncMediaQueries
  };
}
