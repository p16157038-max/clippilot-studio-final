import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

interface DragSession {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  element: HTMLButtonElement;
  dragging: boolean;
}
interface DragState {
  draggingId: string;
  overIndex: number | null;
  pointer: { x: number; y: number } | null;
}
const resting: DragState = { draggingId: '', overIndex: null, pointer: null };

function sceneIndexAt(x: number, y: number): number | null {
  const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-editor-scene-index]');
  const value = element?.dataset.editorSceneIndex;
  if (value === undefined || !/^\d+$/.test(value)) return null;
  const index = Number(value);
  return Number.isSafeInteger(index) ? index : null;
}

/** Pointer-based reordering keeps project changes in the caller's move action. */
export default function useSceneDrag(onMove: (id: string, target: number) => void) {
  const [state, setState] = useState<DragState>(resting);
  const session = useRef<DragSession | null>(null);
  const move = useRef(onMove);
  const suppressClickUntil = useRef(0);
  move.current = onMove;

  useEffect(() => {
    function release(current: DragSession) {
      try {
        if (current.element.hasPointerCapture(current.pointerId)) current.element.releasePointerCapture(current.pointerId);
      } catch { /* A cancelled pointer may already have lost its capture. */ }
    }
    function finish(event: PointerEvent | null, commit: boolean) {
      const current = session.current;
      if (!current) return;
      session.current = null;
      if (current.dragging) suppressClickUntil.current = performance.now() + 500;
      release(current);
      setState(resting);
      if (commit && current.dragging && event) {
        const target = sceneIndexAt(event.clientX, event.clientY);
        if (target !== null) move.current(current.id, target);
      }
    }
    function pointerMove(event: PointerEvent) {
      const current = session.current;
      if (!current || current.pointerId !== event.pointerId) return;
      if (!current.dragging) {
        if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < 8) return;
        current.dragging = true;
        try { current.element.setPointerCapture(current.pointerId); }
        catch { /* Window listeners still finish the drag without capture. */ }
      }
      if (event.cancelable) event.preventDefault();
      setState({ draggingId: current.id, overIndex: sceneIndexAt(event.clientX, event.clientY), pointer: { x: event.clientX, y: event.clientY } });
    }
    function pointerUp(event: PointerEvent) {
      if (session.current?.pointerId === event.pointerId) finish(event, true);
    }
    function pointerCancel(event: PointerEvent) {
      if (session.current?.pointerId === event.pointerId) finish(event, false);
    }
    function keyDown(event: KeyboardEvent) {
      // Keyboard activation remains an ordinary click, even just after a drag.
      if (event.key === 'Enter' || event.key === ' ') suppressClickUntil.current = 0;
      if (event.key === 'Escape' && session.current) {
        if (session.current.dragging) event.preventDefault();
        finish(null, false);
      }
    }
    const blur = () => finish(null, false);
    const preventNativeDrag = (event: DragEvent) => { if (session.current) event.preventDefault(); };
    window.addEventListener('pointermove', pointerMove, { passive: false });
    window.addEventListener('pointerup', pointerUp);
    window.addEventListener('pointercancel', pointerCancel);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('blur', blur);
    window.addEventListener('dragstart', preventNativeDrag, true);
    return () => {
      window.removeEventListener('pointermove', pointerMove);
      window.removeEventListener('pointerup', pointerUp);
      window.removeEventListener('pointercancel', pointerCancel);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('blur', blur);
      window.removeEventListener('dragstart', preventNativeDrag, true);
      if (session.current) release(session.current);
      session.current = null;
      suppressClickUntil.current = 0;
    };
  }, []);

  const startDrag = useCallback((event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (event.button !== 0 || session.current) return;
    suppressClickUntil.current = 0;
    session.current = { id, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, element: event.currentTarget, dragging: false };
  }, []);
  const consumeClick = useCallback(() => {
    const suppress = performance.now() < suppressClickUntil.current;
    suppressClickUntil.current = 0;
    return suppress;
  }, []);

  return { ...state, startDrag, consumeClick };
}
