/**
 * Shared detector types. Pure TypeScript: this folder must never import from
 * `@iwsdk/core` or `three`, so detectors stay unit-testable in Node.
 */

/** Position in metres, world space (Y is up, floor is Y = 0). */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** One tracked frame. `t` is in seconds; controllers are null when untracked. */
export interface PoseSample {
  t: number;
  head: Vec3;
  left: Vec3 | null;
  right: Vec3 | null;
}

/**
 * Player body metrics from calibration. All detector thresholds are expressed
 * as fractions of these values, never as absolute metres.
 */
export interface BodyMetrics {
  /** Head height when standing straight, metres. */
  heightM: number;
  /** Distance between controllers with arms spread, metres. */
  armSpanM: number;
}

export type MotionEventType = 'punch' | 'squat' | 'dodge' | 'jump' | 'hold';

export interface SquatEvent {
  type: 'squat';
  /** Time the player came back up (completion), seconds. */
  t: number;
  /** Lowest head height during the squat as a fraction of standing height. */
  depthRatio: number;
  /** Time from crossing the down threshold to crossing the up threshold. */
  durationS: number;
}

/** Union of all detector outputs; punch/dodge/jump/hold are added later. */
export type MotionEvent = SquatEvent;
