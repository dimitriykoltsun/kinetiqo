import { createSystem } from '@iwsdk/core';
import type { UIKit, UIKitMLAsset } from '@iwsdk/core';
import { CalibrationSystem } from '../tracking/calibration.system.js';
import { DetectionSystem } from '../tracking/detection.system.js';
import { PoseTrackingSystem } from '../tracking/pose-tracking.system.js';

export const DEBUG_PANEL_NODE = 'debug-panel';

const FIELD_IDS = [
  'dbg-head',
  'dbg-head-pct',
  'dbg-left',
  'dbg-right',
  'dbg-squats',
  'dbg-metrics',
  'dbg-state',
] as const;
type FieldId = (typeof FIELD_IDS)[number];

/** Refresh rate of the panel text; per-frame text layout is wasted work. */
const REFRESH_S = 0.1;

/** Live tracking numbers for development, shown on the debug panel in VR. */
export class DebugPanelSystem extends createSystem({}) {
  private tracking!: PoseTrackingSystem;
  private calibration!: CalibrationSystem;
  private detection!: DetectionSystem;
  private fields = new Map<FieldId, UIKit.Text>();
  private shown = new Map<FieldId, string>();
  private sinceRefresh = REFRESH_S;

  init(): void {
    this.tracking = this.world.getSystem(PoseTrackingSystem)!;
    this.calibration = this.world.getSystem(CalibrationSystem)!;
    this.detection = this.world.getSystem(DetectionSystem)!;
    const panel = this.world.getSceneObject<UIKitMLAsset>(DEBUG_PANEL_NODE);
    if (!panel) {
      console.warn(`[kinetiqo] scene node "${DEBUG_PANEL_NODE}" not found`);
      return;
    }
    for (const id of FIELD_IDS) {
      const el = panel.getElementById<UIKit.Text>(id);
      if (el) this.fields.set(id, el);
    }
  }

  update(delta: number): void {
    this.sinceRefresh += delta;
    if (this.sinceRefresh < REFRESH_S || this.fields.size === 0) return;
    this.sinceRefresh = 0;

    const { sample, speed, inXR } = this.tracking;
    const { metrics, isCalibrated } = this.calibration;
    const headY = sample.head.y;

    this.set('dbg-squats', String(this.detection.squat.count));
    this.set('dbg-head', `${headY.toFixed(2)} m`);
    this.set('dbg-head-pct', `${Math.round((headY / metrics.heightM) * 100)} %`);
    this.set('dbg-left', sample.left ? `${speed.left.toFixed(2)} m/s` : 'not tracked');
    this.set('dbg-right', sample.right ? `${speed.right.toFixed(2)} m/s` : 'not tracked');
    this.set(
      'dbg-metrics',
      `${metrics.heightM.toFixed(2)} / ${metrics.armSpanM.toFixed(2)} m${isCalibrated ? '' : ' (default)'}`,
    );
    this.set(
      'dbg-state',
      `XR: ${inXR ? 'on' : 'off'}   squat phase: ${this.detection.squat.phase}`,
    );
  }

  private set(id: FieldId, text: string): void {
    if (this.shown.get(id) === text) return;
    this.shown.set(id, text);
    this.fields.get(id)?.setProperties({ text });
  }
}
