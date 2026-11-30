import type { MotionEvent } from '../detectors/types.js';

export type MotionListener = (event: MotionEvent) => void;

/**
 * Typed pub/sub between detection (producer) and training modes, UI and
 * scoring (consumers). Pure TypeScript, no engine imports.
 */
export class MotionEventBus {
  private listeners = new Set<MotionListener>();

  /** Subscribe; returns the unsubscribe function (push it to cleanupFuncs). */
  on(listener: MotionListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: MotionEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}

/** App-wide bus instance. */
export const motionEvents = new MotionEventBus();
