/**
 * Make an element draggable within the viewport.
 * Moves the moveTarget element (defaults to element itself).
 * Returns a cleanup function.
 */
export function makeDraggable(
  element: HTMLElement,
  onPositionChange: (x: number, y: number) => void,
  moveTarget?: HTMLElement,
): () => void {
  const target = moveTarget || element;
  let isDragging = false;
  let wasDragged = false;
  let startX = 0;
  let startY = 0;

  const onPointerDown = (e: PointerEvent) => {
    isDragging = true;
    wasDragged = false;
    startX = e.clientX;
    startY = e.clientY;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    // Only start dragging after 5px threshold
    if (!wasDragged && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
    wasDragged = true;

    // Get current position of target
    const rect = target.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let newX = rect.left + (e.clientX - startX);
    let newY = rect.top + (e.clientY - startY);

    // Constrain to viewport
    newX = Math.max(0, Math.min(vw - rect.width, newX));
    newY = Math.max(0, Math.min(vh - rect.height, newY));

    target.style.left = `${newX}px`;
    target.style.top = `${newY}px`;
    target.style.right = 'auto';
    target.style.bottom = 'auto';

    startX = e.clientX;
    startY = e.clientY;
  };

  const onPointerUp = () => {
    if (!isDragging) return;
    isDragging = false;

    if (wasDragged) {
      const rect = target.getBoundingClientRect();
      onPositionChange(rect.left, rect.top);
    }
  };

  element.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  // Expose wasDragged check for click handler
  (element as DraggableElement).__wasDragged = () => wasDragged;
  (element as DraggableElement).__resetDrag = () => {
    wasDragged = false;
  };

  return () => {
    element.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
  };
}

export interface DraggableElement extends HTMLElement {
  __wasDragged?: () => boolean;
  __resetDrag?: () => void;
}
