import { createSystem } from '@iwsdk/core';
import { SquatDetector } from '../detectors/squat-detector.js';
import { motionEvents } from '../services/motion-events.js';
import { CalibrationSystem } from './calibration.system.js';
import { PoseTrackingSystem } from './pose-tracking.system.js';

/**
 * Feeds the tracked pose into the pure detectors and publishes their events on
 * {@link motionEvents}. Holds no detection logic of its own.
 */
export class DetectionSystem extends createSystem({}) {
  private tracking!: PoseTrackingSystem;
  private calibration!: CalibrationSystem;
  private seenMetricsVersion = -1;
  squat!: SquatDetector;

  init(): void {
    this.tracking = this.world.getSystem(PoseTrackingSystem)!;
    this.calibration = this.world.getSystem(CalibrationSystem)!;
    this.squat = new SquatDetector(this.calibration.metrics);
    this.seenMetricsVersion = this.calibration.metricsVersion;
  }

  update(): void {
    if (this.calibration.metricsVersion !== this.seenMetricsVersion) {
      this.seenMetricsVersion = this.calibration.metricsVersion;
      this.squat.setMetrics(this.calibration.metrics);
    }
    // Only count real movement in the headset, never during calibration.
    if (!this.tracking.inXR || this.calibration.flow.isRunning) return;

    const squat = this.squat.update(this.tracking.sample);
    if (squat) motionEvents.emit(squat);
  }
}
