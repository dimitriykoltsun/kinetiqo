import { describe, expect, it } from 'vitest';
import type { PoseSample, Vec3 } from '../detectors/types.js';
import {
  CALIBRATION_STORAGE_KEY,
  CalibrationFlow,
  loadCalibration,
  median,
  saveCalibration,
} from './calibration.js';

const DT = 1 / 72;

function pose(t: number, headY: number, span: number | null): PoseSample {
  const half = (span ?? 0) / 2;
  const left: Vec3 | null = span === null ? null : { x: -half, y: 1.4, z: 0 };
  const right: Vec3 | null = span === null ? null : { x: half, y: 1.4, z: 0 };
  return { t, head: { x: 0, y: headY, z: 0 }, left, right };
}

/** Runs the flow for `seconds`, starting at `t0`; returns the end time. */
function feed(
  flow: CalibrationFlow,
  t0: number,
  seconds: number,
  headY: (t: number) => number,
  span: number | null,
): number {
  let t = t0;
  for (; t < t0 + seconds; t += DT) flow.update(pose(t, headY(t), span));
  return t;
}

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

describe('median', () => {
  it('handles odd and even counts and ignores the tail', () => {
    expect(median(new Float64Array([3, 1, 2, 99]), 3)).toBe(2);
    expect(median(new Float64Array([4, 1, 3, 2]), 4)).toBe(2.5);
    expect(median(new Float64Array(4), 0)).toBeNaN();
  });
});

describe('CalibrationFlow', () => {
  it('measures height then arm span', () => {
    const flow = new CalibrationFlow();
    flow.start(0);
    expect(flow.step).toBe('stand-countdown');
    // Fidgeting during the countdown must not affect the result.
    let t = feed(flow, 0, 3.05, () => 1.2, 1.0);
    expect(flow.step).toBe('stand-sampling');
    // Small sway around 1.72 m with one tracking spike.
    t = feed(flow, t, 1.05, (s) => (Math.abs(s - 3.5) < DT ? 2.2 : 1.72), 1.0);
    expect(flow.step).toBe('arms-countdown');
    t = feed(flow, t, 3.05, () => 1.72, 0.5);
    expect(flow.step).toBe('arms-sampling');
    feed(flow, t, 1.05, () => 1.72, 1.6);
    expect(flow.step).toBe('done');
    expect(flow.result?.heightM).toBeCloseTo(1.72, 5);
    expect(flow.result?.armSpanM).toBeCloseTo(1.6, 5);
    expect(flow.isRunning).toBe(false);
  });

  it('fails when controllers are not tracked during arm sampling', () => {
    const flow = new CalibrationFlow();
    flow.start(0);
    const t = feed(flow, 0, 7.2, () => 1.7, null);
    feed(flow, t, 1.1, () => 1.7, null);
    expect(flow.step).toBe('failed');
    expect(flow.error).toMatch(/controllers/);
    expect(flow.result).toBeNull();
  });

  it('fails on an implausible height (e.g. seated)', () => {
    const flow = new CalibrationFlow();
    flow.start(0);
    feed(flow, 0, 4.2, () => 0.8, 1.6);
    expect(flow.step).toBe('failed');
    expect(flow.error).toMatch(/Height/);
  });

  it('reports seconds left and can restart after failure', () => {
    const flow = new CalibrationFlow();
    flow.start(10);
    expect(flow.secondsLeft(11)).toBeCloseTo(2);
    flow.cancel();
    expect(flow.step).toBe('idle');
    flow.start(20);
    expect(flow.isRunning).toBe(true);
  });
});

describe('calibration storage', () => {
  it('round-trips a valid calibration', () => {
    const s = new MemoryStorage();
    saveCalibration(s, { heightM: 1.7, armSpanM: 1.6, calibratedAt: 123 });
    expect(loadCalibration(s)).toEqual({
      heightM: 1.7,
      armSpanM: 1.6,
      calibratedAt: 123,
    });
  });

  it('returns null for missing, corrupt or out-of-range data', () => {
    const s = new MemoryStorage();
    expect(loadCalibration(s)).toBeNull();
    s.setItem(CALIBRATION_STORAGE_KEY, '{not json');
    expect(loadCalibration(s)).toBeNull();
    s.setItem(
      CALIBRATION_STORAGE_KEY,
      JSON.stringify({ heightM: 5, armSpanM: 1.6, calibratedAt: 1 }),
    );
    expect(loadCalibration(s)).toBeNull();
  });
});
