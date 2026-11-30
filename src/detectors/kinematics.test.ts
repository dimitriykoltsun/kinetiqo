import { describe, expect, it } from 'vitest';
import { distance, smoothSpeed } from './kinematics.js';

describe('kinematics', () => {
  it('distance is euclidean', () => {
    expect(distance({ x: 0, y: 0, z: 0 }, { x: 1, y: 2, z: 2 })).toBe(3);
  });

  it('smoothSpeed converges to a constant speed at any frame rate', () => {
    for (const fps of [72, 90, 120]) {
      const dt = 1 / fps;
      let v = 0;
      for (let i = 0; i < fps; i += 1) v = smoothSpeed(v, 3 * dt, dt);
      expect(v).toBeCloseTo(3, 3);
    }
  });

  it('smoothSpeed ignores zero or negative dt', () => {
    expect(smoothSpeed(1.5, 1, 0)).toBe(1.5);
    expect(smoothSpeed(1.5, 1, -0.01)).toBe(1.5);
  });
});
