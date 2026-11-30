import { createSystem, VisibilityState } from '@iwsdk/core';
import type { UIKit, UIKitMLAsset } from '@iwsdk/core';
import type { BodyMetrics } from '../detectors/types.js';
import {
  CalibrationFlow,
  type CalibrationStep,
  DEFAULT_METRICS,
  loadCalibration,
  saveCalibration,
} from './calibration.js';
import { PoseTrackingSystem } from './pose-tracking.system.js';

/** Scene node id of the calibration panel. */
export const CALIBRATION_PANEL_NODE = 'calibration-panel';

/**
 * Owns the player's body metrics: loads them from localStorage, runs the
 * guided calibration from the panel button, and saves the result. Consumers
 * read `metrics` and compare `metricsVersion` to notice recalibration.
 */
export class CalibrationSystem extends createSystem({}) {
  metrics: BodyMetrics = { ...DEFAULT_METRICS };
  /** Epoch ms of the stored calibration, or null while using defaults. */
  calibratedAt: number | null = null;
  /** Incremented whenever `metrics` changes. */
  metricsVersion = 0;
  readonly flow = new CalibrationFlow();

  private tracking!: PoseTrackingSystem;
  private status?: UIKit.Text;
  private buttonLabel?: UIKit.Text;
  private shownStep: CalibrationStep | null = null;
  private shownSeconds = -1;
  private shownInXR: boolean | null = null;

  init(): void {
    this.tracking = this.world.getSystem(PoseTrackingSystem)!;
    const stored = loadCalibration(localStorage);
    if (stored) {
      this.metrics = { heightM: stored.heightM, armSpanM: stored.armSpanM };
      this.calibratedAt = stored.calibratedAt;
    }
    this.bindPanel();
  }

  get isCalibrated(): boolean {
    return this.calibratedAt !== null;
  }

  update(): void {
    const sample = this.tracking.sample;
    if (this.flow.isRunning) {
      if (!this.tracking.inXR) {
        this.flow.cancel();
      } else if (this.flow.update(sample) && this.flow.step === 'done') {
        this.apply(this.flow.result!);
      }
    }
    this.refreshPanel(sample.t);
  }

  private apply(metrics: BodyMetrics): void {
    this.metrics = { ...metrics };
    this.calibratedAt = Date.now();
    this.metricsVersion += 1;
    saveCalibration(localStorage, { ...metrics, calibratedAt: this.calibratedAt });
  }

  private onCalibrateClick = (): void => {
    if (this.flow.isRunning) {
      this.flow.cancel();
    } else if (this.tracking.inXR) {
      this.flow.start(this.tracking.sample.t);
    }
    this.shownStep = null; // force a panel refresh
  };

  private bindPanel(): void {
    const panel = this.world.getSceneObject<UIKitMLAsset>(CALIBRATION_PANEL_NODE);
    if (!panel) {
      console.warn(`[kinetiqo] scene node "${CALIBRATION_PANEL_NODE}" not found`);
      return;
    }
    this.status = panel.getElementById<UIKit.Text>('calib-status') ?? undefined;
    this.buttonLabel =
      panel.getElementById<UIKit.Text>('calib-button-label') ?? undefined;
    const calibrate = panel.getElementById('calib-button');
    const xrButton = panel.getElementById('xr-button');
    const exitButton = panel.getElementById('exit-button');

    if (calibrate) {
      calibrate.addEventListener('click', this.onCalibrateClick);
      this.cleanupFuncs.push(() =>
        calibrate.removeEventListener('click', this.onCalibrateClick),
      );
    }
    if (!xrButton || !exitButton) return;
    if (!this.world.xrEnabled) {
      xrButton.setProperties({ display: 'none' });
      exitButton.setProperties({ display: 'none' });
      return;
    }
    const launchXR = () => this.world.launchXR();
    const exitXR = () => this.world.exitXR();
    xrButton.addEventListener('click', launchXR);
    exitButton.addEventListener('click', exitXR);
    this.cleanupFuncs.push(
      () => xrButton.removeEventListener('click', launchXR),
      () => exitButton.removeEventListener('click', exitXR),
      this.world.visibilityState.subscribe((state) => {
        const is2D = state === VisibilityState.NonImmersive;
        xrButton.setProperties({ display: is2D ? 'flex' : 'none' });
        exitButton.setProperties({ display: is2D ? 'none' : 'flex' });
      }),
    );
  }

  /** Updates panel text only when the visible content changes. */
  private refreshPanel(t: number): void {
    if (!this.status) return;
    const step = this.flow.step;
    const seconds = Math.ceil(this.flow.secondsLeft(t));
    const inXR = this.tracking.inXR;
    if (step === this.shownStep && seconds === this.shownSeconds && inXR === this.shownInXR) {
      return;
    }
    this.shownStep = step;
    this.shownSeconds = seconds;
    this.shownInXR = inXR;
    this.status.setProperties({ text: this.statusText(step, seconds, inXR) });
    this.buttonLabel?.setProperties({
      text: this.flow.isRunning ? 'Cancel' : this.isCalibrated ? 'Recalibrate' : 'Calibrate',
    });
  }

  private statusText(step: CalibrationStep, seconds: number, inXR: boolean): string {
    const { heightM, armSpanM } = this.metrics;
    const saved = `Height ${heightM.toFixed(2)} m, arm span ${armSpanM.toFixed(2)} m.`;
    switch (step) {
      case 'stand-countdown':
        return `Stand up straight and look ahead... ${seconds}`;
      case 'stand-sampling':
        return 'Hold still...';
      case 'arms-countdown':
        return `Spread your arms wide to the sides... ${seconds}`;
      case 'arms-sampling':
        return 'Hold your arms out...';
      case 'done':
        return `Done! ${saved}`;
      case 'failed':
        return `Calibration failed: ${this.flow.error}. Try again.`;
      case 'idle':
        if (!inXR) return 'Enter VR, stand in the circle, then calibrate.';
        return this.isCalibrated
          ? saved
          : 'Not calibrated (using defaults). Stand in the circle and press Calibrate.';
    }
  }
}
