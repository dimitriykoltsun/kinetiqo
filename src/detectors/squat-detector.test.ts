import { describe, expect, it } from 'vitest';
import { SquatDetector } from './squat-detector.js';
import type { SquatEvent } from './types.js';

const FPS = 72;

/** Head-height track sampled at 72 Hz from a function of time. */
function track(durationS: number, headY: (t: number) => number) {
  const samples: { t: number; head: { x: number; y: number; z: number } }[] =
    [];
  const n = Math.round(durationS * FPS);
  for (let i = 0; i <= n; i += 1) {
    const t = i / FPS;
    samples.push({ t, head: { x: 0, y: headY(t), z: 0 } });
  }
  return samples;
}

function run(detector: SquatDetector, samples: ReturnType<typeof track>) {
  const events: SquatEvent[] = [];
  for (const s of samples) {
    const e = detector.update(s);
    if (e) events.push(e);
  }
  return events;
}

/**
 * Smooth squats: head dips from `height` to `height * (1 - depth)` once per
 * `periodS`, starting and ending standing.
 */
function squats(height: number, depth: number, reps: number, periodS = 2) {
  return track(reps * periodS + 0.5, (t) => {
    if (t >= reps * periodS) return height;
    const phase = (t % periodS) / periodS;
    return height * (1 - (depth * (1 - Math.cos(2 * Math.PI * phase))) / 2);
  });
}

describe('SquatDetector', () => {
  it('counts every full squat', () => {
    const d = new SquatDetector({ heightM: 1.7 });
    const events = run(d, squats(1.7, 0.35, 5));
    expect(events).toHaveLength(5);
    expect(d.count).toBe(5);
    expect(d.phase).toBe('up');
  });

  it('reports depth and duration of each squat', () => {
    const d = new SquatDetector({ heightM: 1.7 });
    const [e] = run(d, squats(1.7, 0.35, 1, 2));
    expect(e.type).toBe('squat');
    expect(e.depthRatio).toBeCloseTo(0.65, 2);
    expect(e.durationS).toBeGreaterThan(0.5);
    expect(e.durationS).toBeLessThan(2);
  });

  it('ignores shallow squats that never cross the down threshold', () => {
    const d = new SquatDetector({ heightM: 1.7 });
    // 15% dip: head reaches 0.85 * height, above downRatio 0.8.
    expect(run(d, squats(1.7, 0.15, 4))).toHaveLength(0);
  });

  it('does not double count noise around a threshold (hysteresis)', () => {
    const h = 1.7;
    const d = new SquatDetector({ heightM: h });
    // Stand, then hover around the down threshold with ±2 cm jitter for 2 s,
    // then stand up once.
    const samples = track(4, (t) => {
      if (t < 0.5) return h;
      if (t < 2.5) return 0.8 * h + 0.02 * Math.sin(t * 40);
      return h;
    });
    expect(run(d, samples)).toHaveLength(1);
  });

  it('does not count noise around the up threshold while standing', () => {
    const h = 1.7;
    const d = new SquatDetector({ heightM: h });
    const samples = track(3, (t) => 0.92 * h + 0.02 * Math.sin(t * 40));
    expect(run(d, samples)).toHaveLength(0);
  });

  it('scales thresholds with height', () => {
    for (const h of [1.5, 1.9]) {
      const d = new SquatDetector({ heightM: h });
      expect(run(d, squats(h, 0.3, 3))).toHaveLength(3);
    }
    // The same 33 cm head dip is a squat for a short player (22% of 1.5 m)
    // but too shallow for a tall one (17% of 1.9 m).
    const dip = 0.33;
    const short = new SquatDetector({ heightM: 1.5 });
    expect(run(short, squats(1.5, dip / 1.5, 1))).toHaveLength(1);
    const tall = new SquatDetector({ heightM: 1.9 });
    expect(run(tall, squats(1.9, dip / 1.9, 1))).toHaveLength(0);
  });

  it('waits until the player has stood up before counting', () => {
    const h = 1.7;
    const d = new SquatDetector({ heightM: h });
    // Session starts crouched, then the player stands: not a squat.
    const samples = track(2, (t) => (t < 1 ? 0.6 * h : h));
    expect(run(d, samples)).toHaveLength(0);
    expect(d.phase).toBe('up');
  });

  it('rejects glitches shorter than minDurationS', () => {
    const h = 1.7;
    const d = new SquatDetector({ heightM: h });
    // One-frame tracking drop to 1 m.
    const samples = track(1, (t) => (Math.abs(t - 0.5) < 0.5 / FPS ? 1 : h));
    expect(run(d, samples)).toHaveLength(0);
  });

  it('rejects down phases longer than maxDurationS (sitting)', () => {
    const h = 1.7;
    const d = new SquatDetector({ heightM: h }, { maxDurationS: 3 });
    const samples = track(6, (t) => (t > 0.5 && t < 5 ? 0.6 * h : h));
    expect(run(d, samples)).toHaveLength(0);
  });

  it('reset clears count and requires standing again', () => {
    const d = new SquatDetector({ heightM: 1.7 });
    run(d, squats(1.7, 0.35, 2));
    d.reset();
    expect(d.count).toBe(0);
    expect(d.phase).toBe('waiting');
    expect(run(d, squats(1.7, 0.35, 1))).toHaveLength(1);
  });

  it('setMetrics re-scales thresholds and abandons an open squat', () => {
    const d = new SquatDetector({ heightM: 1.7 });
    run(d, track(1, (t) => (t < 0.5 ? 1.7 : 1.2)));
    expect(d.phase).toBe('down');
    d.setMetrics({ heightM: 1.5 });
    expect(d.phase).toBe('waiting');
    expect(run(d, squats(1.5, 0.3, 2))).toHaveLength(2);
  });

  it('validates configuration', () => {
    expect(() => new SquatDetector({ heightM: 0 })).toThrow(RangeError);
    expect(() => new SquatDetector({ heightM: NaN })).toThrow(RangeError);
    expect(
      () => new SquatDetector({ heightM: 1.7 }, { downRatio: 0.9, upRatio: 0.8 }),
    ).toThrow(RangeError);
  });
});
