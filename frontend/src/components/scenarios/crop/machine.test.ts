import { describe, expect, it } from 'vitest';
import {
  REFILL_DURATION_SECONDS,
  canTransition,
  createCropState,
  setCropPaused,
  transitionCropState,
} from './machine';

describe('crop state machine', () => {
  it('accepts the complete guarded workflow including refill loop', () => {
    let state = createCropState();
    for (const phase of [
      'preflight',
      'takeoff',
      'working',
      'returning',
      'refilling',
      'working',
      'landing',
      'summary',
    ] as const) {
      state = transitionCropState(state, phase);
      expect(state.phase).toBe(phase);
    }
  });

  it('rejects illegal phase jumps', () => {
    const state = createCropState();
    expect(canTransition(state, 'working')).toBe(false);
    expect(transitionCropState(state, 'working')).toBe(state);
  });

  it('keeps paused orthogonal to phase', () => {
    let state = transitionCropState(createCropState(), 'preflight');
    state = setCropPaused(state, true);
    expect(state.phase).toBe('preflight');
    expect(state.paused).toBe(true);
  });

  it('starts refill timer and restores a serializable resume point', () => {
    let state = createCropState();
    state = transitionCropState(state, 'preflight');
    state = transitionCropState(state, 'takeoff');
    state = transitionCropState(state, 'working');
    state = transitionCropState(state, 'returning', {
      resumePoint: {
        waypointIndex: 4,
        segmentProgress: 0.35,
        position: { x: 3, z: -2 },
      },
    });
    state = transitionCropState(state, 'refilling');
    expect(state.refillSecondsRemaining).toBe(REFILL_DURATION_SECONDS);
    state = transitionCropState(state, 'working');
    expect(state.working.waypointIndex).toBe(4);
    expect(state.working.segmentProgress).toBeCloseTo(0.35);
    expect(state.drone.position).toEqual({ x: 3, z: -2 });
    expect(state.resumePoint).toBeUndefined();
    expect(() => JSON.stringify(state)).not.toThrow();
  });
});
