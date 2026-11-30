import type { MotionEvent } from '../detectors/types.js';
import type { MotionEventBus } from '../services/motion-events.js';

/**
 * Cardio-boxing mode (stub). It will spawn targets and squat/dodge bars to the
 * music beat and score the matching detector events. For now it only counts
 * the events it receives.
 */
export class BoxingMode {
  private detach: (() => void) | null = null;
  readonly counts: Record<MotionEvent['type'], number> = { squat: 0 };

  start(bus: MotionEventBus): void {
    this.stop();
    this.detach = bus.on(this.onEvent);
  }

  stop(): void {
    this.detach?.();
    this.detach = null;
  }

  private onEvent = (event: MotionEvent): void => {
    this.counts[event.type] += 1;
  };
}
