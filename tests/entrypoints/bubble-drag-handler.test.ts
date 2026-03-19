import { describe, it, expect, beforeEach, vi } from 'vitest';
import { makeDraggable, type DraggableElement } from '@/entrypoints/chat-bubble.content/bubble-drag-handler';

describe('bubble-drag-handler', () => {
  let element: HTMLElement;
  let onPositionChange: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    element = document.createElement('div');
    // Mock APIs not available in jsdom
    element.setPointerCapture = vi.fn();
    element.releasePointerCapture = vi.fn();
    Object.defineProperty(element, 'offsetWidth', { value: 56, configurable: true });
    Object.defineProperty(element, 'offsetHeight', { value: 56, configurable: true });
    element.getBoundingClientRect = vi.fn(() => ({
      left: 100, top: 200, right: 156, bottom: 256,
      width: 56, height: 56, x: 100, y: 200, toJSON: () => {},
    }));
    document.body.appendChild(element);
    onPositionChange = vi.fn();
  });

  describe('makeDraggable', () => {
    it('returns a cleanup function', () => {
      const cleanup = makeDraggable(element, onPositionChange);
      expect(typeof cleanup).toBe('function');
      cleanup();
    });

    it('does not treat small movements as drag', () => {
      makeDraggable(element, onPositionChange);

      element.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 200 }));
      element.dispatchEvent(new PointerEvent('pointermove', { clientX: 102, clientY: 201 }));
      element.dispatchEvent(new PointerEvent('pointerup'));

      expect(onPositionChange).not.toHaveBeenCalled();
    });

    it('treats large movements as drag and calls onPositionChange', () => {
      makeDraggable(element, onPositionChange);

      element.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 200 }));
      element.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, clientY: 300 }));
      element.dispatchEvent(new PointerEvent('pointerup'));

      expect(onPositionChange).toHaveBeenCalled();
    });

    it('exposes __wasDragged and __resetDrag helpers', () => {
      makeDraggable(element, onPositionChange);
      const d = element as DraggableElement;

      expect(d.__wasDragged!()).toBe(false);

      element.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 200 }));
      element.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, clientY: 300 }));

      expect(d.__wasDragged!()).toBe(true);

      d.__resetDrag!();
      expect(d.__wasDragged!()).toBe(false);
    });

    it('cleanup removes all listeners', () => {
      const cleanup = makeDraggable(element, onPositionChange);
      cleanup();

      element.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 200 }));
      element.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, clientY: 300 }));
      element.dispatchEvent(new PointerEvent('pointerup'));

      expect(onPositionChange).not.toHaveBeenCalled();
    });
  });
});
