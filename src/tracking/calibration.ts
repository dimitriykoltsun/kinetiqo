/**
 * Calibration logic without engine imports: the guided flow, validation and
 * persistence. `calibration.system.ts` drives it from live poses and the UI.
 */
import { distance } from '../detectors/kinematics.js';
import type { BodyMetrics, PoseSample } from '../detectors/types.js';

export const CALIBRATION_STORAGE_KEY = 'kinetiqo.calibration.v1';

/** Used until the player calibrates; roughly an average adult. */
export const DEFAULT_METRICS: Readonly<BodyMetrics> = {
  heightM: 1.65,
  armSpanM: 1.5,
};

export const HEIGHT_RANGE_M = [1.0, 2.3] as const;
export const ARM_SPAN_RANGE_M = [0.8, 2.6] as const;

export interface StoredCalibration extends BodyMetrics {
  /** Epoch milliseconds. */
  calibratedAt: number;
}

export function isValidMetrics(m: BodyMetrics): boolean {
  return (
    Number.isFinite(m.heightM) &&
    Number.isFinite(m.armSpanM) &&
    m.heightM >= HEIGHT_RANGE_M[0] &&
    m.heightM <= HEIGHT_RANGE_M[1] &&
    m.armSpanM >= ARM_SPAN_RANGE_M[0] &&
    m.armSpanM <= ARM_SPAN_RANGE_M[1]
  );
}

export function loadCalibration(
  storage: Pick<Storage, 'getItem'>,
): StoredCalibration | null {
  try {
    const raw = storage.getItem(CALIBRATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCalibration>;
    const c: StoredCalibration = {
      heightM: Number(parsed.heightM),
      armSpanM: Number(parsed.armSpanM),
      calibratedAt: Number(parsed.calibratedAt),
    };
    return isValidMetrics(c) && Number.isFinite(c.calibratedAt) ? c : null;
  } catch {
    return null;
  }
}

export function saveCalibration(
  storage: Pick<Storage, 'setItem'>,
  c: StoredCalibration,
): void {
  storage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(c));
}

/** Median of the first `n` values; sorts that prefix in place. */
export function median(values: Float64Array, n: number): number {
  if (n <= 0) return NaN;
  const view = values.subarray(0, n).sort();
  const mid = n >> 1;
  return n % 2 ? view[mid] : (view[mid - 1] + view[mid]) / 2;
}

export type CalibrationStep =
  | 'idle'
  | 'stand-countdown'
  | 'stand-sampling'
  | 'arms-countdown'
  | 'arms-sampling'
  | 'done'
  | 'failed';

export interface CalibrationTiming {
  countdownS: number;
  sampleS: number;
  /** Fewer valid samples than this fails the step. */
  minSamples: number;
}

export const DEFAULT_TIMING: Readonly<CalibrationTiming> = {
  countdownS: 3,
  sampleS: 1,
  minSamples: 10,
};

const MAX_SAMPLES = 512;

/**
 * Guided two-step calibration:
 * 1. "Stand straight" — countdown, then the median head height is the height.
 * 2. "Spread your arms" — countdown, then the median distance between the
 *    controllers is the arm span (a little shorter than fingertip span).
 */
export class CalibrationFlow {
  private _step: CalibrationStep = 'idle';
  private stepStartT = 0;
  private buffer = new Float64Array(MAX_SAMPLES);
  private n = 0;
  private heightM = NaN;
  private timing: CalibrationTiming;
  result: BodyMetrics | null = null;
  error: string | null = null;

  constructor(timing: Partial<CalibrationTiming> = {}) {
    this.timing = { ...DEFAULT_TIMING, ...timing };
  }

  get step(): CalibrationStep {
    return this._step;
  }

  get isRunning(): boolean {
    return this._step !== 'idle' && this._step !== 'done' && this._step !== 'failed';
  }

  /** Seconds remaining in the current timed step (0 when not timed). */
  secondsLeft(t: number): number {
    const len =
      this._step === 'stand-countdown' || this._step === 'arms-countdown'
        ? this.timing.countdownS
        : this._step === 'stand-sampling' || this._step === 'arms-sampling'
          ? this.timing.sampleS
          : 0;
    return Math.max(0, len - (t - this.stepStartT));
  }

  start(t: number): void {
    this.result = null;
    this.error = null;
    this.heightM = NaN;
    this.enter('stand-countdown', t);
  }

  cancel(): void {
    this._step = 'idle';
  }

  /** Advance with a new pose. Returns true when the step changed. */
  update(sample: PoseSample): boolean {
    const t = sample.t;
    const elapsed = t - this.stepStartT;
    switch (this._step) {
      case 'stand-countdown':
        if (elapsed >= this.timing.countdownS) {
          this.enter('stand-sampling', t);
          return true;
        }
        return false;
      case 'stand-sampling':
        this.push(sample.head.y);
        if (elapsed < this.timing.sampleS) return false;
        if (this.n < this.timing.minSamples) return this.fail('No head tracking');
        this.heightM = median(this.buffer, this.n);
        if (this.heightM < HEIGHT_RANGE_M[0] || this.heightM > HEIGHT_RANGE_M[1]) {
          return this.fail(`Height ${this.heightM.toFixed(2)} m is out of range`);
        }
        this.enter('arms-countdown', t);
        return true;
      case 'arms-countdown':
        if (elapsed >= this.timing.countdownS) {
          this.enter('arms-sampling', t);
          return true;
        }
        return false;
      case 'arms-sampling': {
        if (sample.left && sample.right) {
          this.push(distance(sample.left, sample.right));
        }
        if (elapsed < this.timing.sampleS) return false;
        if (this.n < this.timing.minSamples) {
          return this.fail('Both controllers must be tracked');
        }
        const metrics = { heightM: this.heightM, armSpanM: median(this.buffer, this.n) };
        if (!isValidMetrics(metrics)) {
          return this.fail(`Arm span ${metrics.armSpanM.toFixed(2)} m is out of range`);
        }
        this.result = metrics;
        this.enter('done', t);
        return true;
      }
      default:
        return false;
    }
  }

  private push(value: number): void {
    if (this.n < MAX_SAMPLES && Number.isFinite(value)) {
      this.buffer[this.n] = value;
      this.n += 1;
    }
  }

  private enter(step: CalibrationStep, t: number): void {
    this._step = step;
    this.stepStartT = t;
    this.n = 0;
  }

  private fail(message: string): boolean {
    this.error = message;
    this._step = 'failed';
    return true;
  }
}
