import { createSystem, Vector3, VisibilityState } from '@iwsdk/core';
import type { Group } from '@iwsdk/core';
import { distance, smoothSpeed } from '../detectors/kinematics.js';
import type { PoseSample, Vec3 } from '../detectors/types.js';

type Hand = 'left' | 'right';

/**
 * Reads the headset and controller grip poses every frame into a reusable
 * {@link PoseSample} (world space, metres, seconds) and smoothed hand speeds.
 * Other systems read `sample`/`speed` via `world.getSystem(PoseTrackingSystem)`;
 * register this one first (lowest priority number).
 */
export class PoseTrackingSystem extends createSystem({}) {
  /** Latest pose. `left`/`right` are null while that hand is untracked. */
  readonly sample: PoseSample = {
    t: 0,
    head: { x: 0, y: 0, z: 0 },
    left: null,
    right: null,
  };
  /** Smoothed grip speed per hand, m/s (0 while untracked). */
  readonly speed: Record<Hand, number> = { left: 0, right: 0 };
  /** True while an immersive XR session is presenting. */
  inXR = false;

  private tmp = new Vector3();
  private hands: Record<Hand, { pos: Vec3; prev: Vec3; hasPrev: boolean }> = {
    left: { pos: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 0, z: 0 }, hasPrev: false },
    right: { pos: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 0, z: 0 }, hasPrev: false },
  };

  update(delta: number, time: number): void {
    this.inXR = this.visibilityState.peek() !== VisibilityState.NonImmersive;
    this.sample.t = time;
    this.read(this.player.head, this.sample.head);
    this.updateHand('left', delta);
    this.updateHand('right', delta);
  }

  private updateHand(hand: Hand, delta: number): void {
    const state = this.hands[hand];
    const tracked =
      this.inXR && this.input.xr.getPrimaryInputSource(hand) !== undefined;
    if (!tracked) {
      this.sample[hand] = null;
      this.speed[hand] = 0;
      state.hasPrev = false;
      return;
    }
    this.read(this.player.gripSpaces[hand], state.pos);
    this.speed[hand] = state.hasPrev
      ? smoothSpeed(this.speed[hand], distance(state.pos, state.prev), delta)
      : 0;
    state.prev.x = state.pos.x;
    state.prev.y = state.pos.y;
    state.prev.z = state.pos.z;
    state.hasPrev = true;
    this.sample[hand] = state.pos;
  }

  private read(object: Group, out: Vec3): void {
    object.getWorldPosition(this.tmp);
    out.x = this.tmp.x;
    out.y = this.tmp.y;
    out.z = this.tmp.z;
  }
}
