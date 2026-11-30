import { World } from '@iwsdk/core';
import projectOptions from 'virtual:iwsdk-project';
import { CalibrationSystem } from './tracking/calibration.system.js';
import { DetectionSystem } from './tracking/detection.system.js';
import { PoseTrackingSystem } from './tracking/pose-tracking.system.js';
import { DebugPanelSystem } from './ui/debug-panel.system.js';

World.create(
  document.getElementById('scene-container') as HTMLDivElement,
  projectOptions,
).then((world) => {
  // Lower priority runs first: pose -> calibration -> detection -> UI.
  // Later systems look up earlier ones in init(), so register in this order.
  world
    .registerSystem(PoseTrackingSystem, { priority: 10 })
    .registerSystem(CalibrationSystem, { priority: 20 })
    .registerSystem(DetectionSystem, { priority: 30 })
    .registerSystem(DebugPanelSystem, { priority: 40 });
});
