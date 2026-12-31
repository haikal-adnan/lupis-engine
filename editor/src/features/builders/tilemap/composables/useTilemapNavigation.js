import { ref, computed } from 'vue';

export function useTilemapNavigation() {
  const WHEEL_SENSITIVITY = 0.8; 

  const viewX = ref(0);
  const viewY = ref(0);
  const viewScale = ref(1);
  const viewportRef = ref(null);

  const isPanning = ref(false);
  const lastPtrX = ref(0);
  const lastPtrY = ref(0);

  const resetView = (imgEventOrEl) => {
    viewScale.value = 1;
    const viewport = viewportRef.value;
    const imgEl = (imgEventOrEl?.target instanceof HTMLImageElement ? imgEventOrEl.target : null)
      || (imgEventOrEl instanceof HTMLImageElement ? imgEventOrEl : null)
      || viewport?.querySelector?.('img');

    if (viewport && imgEl && imgEl.complete && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      if (vw > 0 && vh > 0) {
        viewX.value = (vw - imgEl.naturalWidth) / 2;
        viewY.value = (vh - imgEl.naturalHeight) / 2;
        return;
      }
    }

    viewX.value = 20;
    viewY.value = 20;
  };

  const handleWheel = (e) => {
    if (!viewportRef.value) return;

    const dynamicSpeed = (e.deltaY * WHEEL_SENSITIVITY) / viewScale.value;

    if (e.shiftKey) {
      viewX.value -= dynamicSpeed; 
      return;
    }

    if (e.altKey) {
      viewY.value -= dynamicSpeed;
      return;
    }

    const rect = viewportRef.value.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const delta = e.deltaY > 0 ? -1 : 1;
    let newScale = viewScale.value * (delta < 0 ? 0.9 : 1.1);
    
    newScale = Math.max(0.25, Math.min(10, newScale));

    const worldX = (mouseX - viewX.value) / viewScale.value;
    const worldY = (mouseY - viewY.value) / viewScale.value;

    viewScale.value = newScale;
    viewX.value = mouseX - (worldX * newScale);
    viewY.value = mouseY - (worldY * newScale);
  };

  const getGridPos = (clientX, clientY, tileWidth, tileHeight) => {
    if (!viewportRef.value) return { x: 0, y: 0 };
    
    const rect = viewportRef.value.getBoundingClientRect();
    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;
    
    const worldX = (mouseX - viewX.value) / viewScale.value;
    const worldY = (mouseY - viewY.value) / viewScale.value;
    
    const tw = tileWidth || 32;
    const th = tileHeight || 32;
    
    return { 
      x: Math.floor(worldX / tw), 
      y: Math.floor(worldY / th) 
    };
  };

  const startPan = (clientX, clientY) => {
    isPanning.value = true;
    lastPtrX.value = clientX;
    lastPtrY.value = clientY;
  };

  const updatePan = (clientX, clientY) => {
    if (!isPanning.value) return;
    
    viewX.value += clientX - lastPtrX.value;
    viewY.value += clientY - lastPtrY.value;
    
    lastPtrX.value = clientX;
    lastPtrY.value = clientY;
  };

  const endPan = () => {
    isPanning.value = false;
  };

  const applyPinch = (midClientX, midClientY, lastMidX, lastMidY, nextScale) => {
    if (!viewportRef.value) return;
    const rect = viewportRef.value.getBoundingClientRect();
    const clampedScale = Math.max(0.25, Math.min(10, nextScale));
    const oldScale = viewScale.value;
    const localX = midClientX - rect.left;
    const localY = midClientY - rect.top;
    const worldX = (localX - viewX.value) / oldScale;
    const worldY = (localY - viewY.value) / oldScale;
    const dx = midClientX - lastMidX;
    const dy = midClientY - lastMidY;

    viewScale.value = clampedScale;
    viewX.value = (localX - (worldX * clampedScale)) + dx;
    viewY.value = (localY - (worldY * clampedScale)) + dy;
  };

  const containerStyle = computed(() => ({
    transform: `translate(${Math.floor(viewX.value)}px, ${Math.floor(viewY.value)}px) scale(${viewScale.value})`
  }));

  return {
    viewX,
    viewY,
    viewScale,
    viewportRef,
    isPanning,
    containerStyle,
    resetView,
    handleWheel,
    getGridPos,
    startPan,
    updatePan,
    endPan,
    applyPinch
  };
}