import type { Vec3 } from './types.js';

export function distance(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Exponentially smoothed speed (m/s). `tauS` is the smoothing time constant:
 * frame-rate independent, so 72 Hz and 120 Hz give the same response.
 */
export function smoothSpeed(
  prevSpeed: number,
  movedM: number,
  dtS: number,
  tauS = 0.08,
): number {
  if (!(dtS > 0)) return prevSpeed;
  const instant = movedM / dtS;
  const alpha = 1 - Math.exp(-dtS / tauS);
  return prevSpeed + (instant - prevSpeed) * alpha;
}
