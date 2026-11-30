import type { BodyMetrics, SquatEvent, Vec3 } from './types.js';

export interface SquatDetectorConfig {
  /** Squat starts when head height drops below this fraction of height. */
  downRatio: number;
  /** Squat completes when head height rises above this fraction of height. */
  upRatio: number;
  /** Down phases shorter than this are tracking glitches, not squats. */
  minDurationS: number;
  /** Down phases longer than this are sitting/kneeling, not squats. */
  maxDurationS: number;
}

export const DEFAULT_SQUAT_CONFIG: Readonly<SquatDetectorConfig> = {
  downRatio: 0.8,
  upRatio: 0.92,
  minDurationS: 0.25,
  maxDurationS: 8,
};

/**
 * - `waiting`: not seen standing yet (e.g. session started crouched);
 * - `up`: standing, armed for the next squat;
 * - `down`: below the down threshold, waiting to come back up.
 */
export type SquatPhase = 'waiting' | 'up' | 'down';

/**
 * Counts squats from head height with hysteresis: going below `downRatio`
 * arms a squat, coming back above `upRatio` completes it. The gap between the
 * two thresholds absorbs tracking noise, so hovering near one threshold never
 * double-counts.
 */
export class SquatDetector {
  private config: SquatDetectorConfig;
  private heightM: number;
  private _phase: SquatPhase = 'waiting';
  private _count = 0;
  private downStartT = 0;
  private minHeadY = Infinity;

  constructor(
    metrics: Pick<BodyMetrics, 'heightM'>,
    config: Partial<SquatDetectorConfig> = {},
  ) {
    this.config = { ...DEFAULT_SQUAT_CONFIG, ...config };
    if (!(this.config.downRatio < this.config.upRatio)) {
      throw new RangeError('SquatDetector: downRatio must be below upRatio');
    }
    this.heightM = SquatDetector.checkHeight(metrics.heightM);
  }

  get phase(): SquatPhase {
    return this._phase;
  }

  get count(): number {
    return this._count;
  }

  /** Apply a new calibration; an in-progress squat is abandoned. */
  setMetrics(metrics: Pick<BodyMetrics, 'heightM'>): void {
    this.heightM = SquatDetector.checkHeight(metrics.heightM);
    this._phase = 'waiting';
    this.minHeadY = Infinity;
  }

  reset(): void {
    this._phase = 'waiting';
    this._count = 0;
    this.minHeadY = Infinity;
  }

  /** Feed one sample; returns an event only on the frame a squat completes. */
  update(sample: { t: number; head: Vec3 }): SquatEvent | null {
    const y = sample.head.y;
    const downY = this.config.downRatio * this.heightM;
    const upY = this.config.upRatio * this.heightM;

    switch (this._phase) {
      case 'waiting':
        if (y > upY) this._phase = 'up';
        return null;
      case 'up':
        if (y < downY) {
          this._phase = 'down';
          this.downStartT = sample.t;
          this.minHeadY = y;
        }
        return null;
      case 'down': {
        if (y < this.minHeadY) this.minHeadY = y;
        if (y <= upY) return null;
        this._phase = 'up';
        const durationS = sample.t - this.downStartT;
        if (
          durationS < this.config.minDurationS ||
          durationS > this.config.maxDurationS
        ) {
          return null;
        }
        this._count += 1;
        return {
          type: 'squat',
          t: sample.t,
          depthRatio: this.minHeadY / this.heightM,
          durationS,
        };
      }
    }
  }

  private static checkHeight(heightM: number): number {
    if (!(heightM > 0) || !Number.isFinite(heightM)) {
      throw new RangeError(`SquatDetector: invalid heightM ${heightM}`);
    }
    return heightM;
  }
}
