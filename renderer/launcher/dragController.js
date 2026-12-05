const DRAG_THRESHOLD_PX = 5;

/**
 * Attach pointer drag vs click handlers to the floating bubble element.
 */
export function attachBubbleDragController(bubble, { isCollapsed, onClick, api }) {
  let pointerState = null;

  bubble.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    pointerState = {
      pointerId: event.pointerId,
      startX: event.screenX,
      startY: event.screenY,
      isDragging: false,
    };
    bubble.setPointerCapture(event.pointerId);
  });

  bubble.addEventListener('pointermove', (event) => {
    if (!pointerState || event.pointerId !== pointerState.pointerId) return;

    const dist = Math.hypot(event.screenX - pointerState.startX, event.screenY - pointerState.startY);
    if (!pointerState.isDragging && dist > DRAG_THRESHOLD_PX) {
      pointerState.isDragging = true;
      if (isCollapsed()) {
        bubble.classList.add('dragging');
        api.startDrag();
      }
    }

    if (pointerState.isDragging && isCollapsed()) {
      api.moveDrag();
    }
  });

  function handlePointerFinish(event) {
    if (!pointerState || event.pointerId !== pointerState.pointerId) return;

    const wasDragging = pointerState.isDragging;
    pointerState = null;

    if (bubble.hasPointerCapture(event.pointerId)) {
      bubble.releasePointerCapture(event.pointerId);
    }
    bubble.classList.remove('dragging');

    if (wasDragging) {
      if (isCollapsed()) {
        api.endDrag();
      }
      return;
    }

    onClick();
  }

  bubble.addEventListener('pointerup', handlePointerFinish);
  bubble.addEventListener('pointercancel', handlePointerFinish);
}
