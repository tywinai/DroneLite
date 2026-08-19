import { describe, expect, it } from 'vitest';
import {
  CROP_BATTERY_PER_SECOND,
  CROP_CHEMICAL_PER_SECOND,
  CROP_CONTACT_THRESHOLD_SECONDS,
  CROP_PLOT_AREA_SQUARE_METERS,
  FOOTBALL_AI_THINK_SECONDS,
  FOOTBALL_BOUNDS,
  createCropState,
  createFootballState,
  getFootballResult,
  stepCropSimulation,
  stepFootballSimulation,
} from './simulation';
import type { CropProtectionState, FootballState } from './model';

const neutral = { forward: 0, strafe: 0, yaw: 0 };

describe('scenario simulation rules', () => {
  it('counts a crop plot only after continuous spray contact and clears interrupted contact', () => {
    const plot = createCropState().plots[0];
    let state: CropProtectionState = {
      ...createCropState(),
      phase: 'running',
      sprayOn: true,
      drone: { position: plot.position, heading: 0, velocity: { x: 0, z: 0 } },
    };

    state = stepCropSimulation(state, neutral, CROP_CONTACT_THRESHOLD_SECONDS - 0.01);
    expect(state.plots[0].covered).toBe(false);
    expect(state.plots[0].contactSeconds).toBeCloseTo(CROP_CONTACT_THRESHOLD_SECONDS - 0.01);

    state = stepCropSimulation(
      {
        ...state,
        drone: { ...state.drone, position: { x: plot.position.x + 3, z: plot.position.z } },
      },
      neutral,
      0.01
    );
    expect(state.plots[0].contactSeconds).toBe(0);
    expect(state.plots[0].covered).toBe(false);

    state = stepCropSimulation(
      { ...state, drone: { ...state.drone, position: plot.position } },
      neutral,
      CROP_CONTACT_THRESHOLD_SECONDS
    );
    expect(state.plots[0].covered).toBe(true);
  });

  it('consumes battery while running and chemical only while spraying', () => {
    let state: CropProtectionState = { ...createCropState(), phase: 'running' };
    state = stepCropSimulation(state, neutral, 1);
    expect(state.battery).toBeCloseTo(100 - CROP_BATTERY_PER_SECOND);
    expect(state.chemical).toBe(100);

    state = { ...state, sprayOn: true };
    state = stepCropSimulation(state, neutral, 1);
    expect(state.chemical).toBeCloseTo(100 - CROP_CHEMICAL_PER_SECOND);
  });

  it('finishes a crop round when either resource reaches zero', () => {
    const state: CropProtectionState = {
      ...createCropState(),
      phase: 'running',
      battery: 0.1,
    };
    const finished = stepCropSimulation(state, neutral, 1);
    expect(finished.phase).toBe('finished');
    expect(finished.battery).toBe(0);
    expect(finished.sprayOn).toBe(false);
  });

  it('uses a continuous three-minute football clock and determines a draw', () => {
    const state = { ...createFootballState(), playerScore: 2, opponentScore: 2 };
    expect(getFootballResult(state)).toBe('draw');
    const running = { ...createFootballState(), phase: 'running' as const };
    const finished = stepFootballSimulation(running, neutral, 180);
    expect(finished.remainingSeconds).toBe(0);
    expect(finished.phase).toBe('finished');
    expect(finished.result).toBe('draw');
  });

  it('advances a kickoff countdown while keeping the match clock moving', () => {
    const countdown = { ...createFootballState(), phase: 'countdown' as const, kickoffSeconds: 3 };
    const next = stepFootballSimulation(countdown, neutral, 1);
    expect(next.kickoffSeconds).toBeCloseTo(2);
    expect(next.remainingSeconds).toBe(179);
  });

  it('resets both drones and the ball after a goal while the match clock keeps running', () => {
    const state: FootballState = {
      ...createFootballState(),
      phase: 'running',
      ball: { position: { x: 0, z: FOOTBALL_BOUNDS.minZ + 0.1 }, velocity: { x: 0, z: -1 } },
    };
    const next = stepFootballSimulation(state, neutral, 0.01);
    expect(next.phase).toBe('countdown');
    expect(next.playerScore).toBe(1);
    expect(next.ball.position).toEqual({ x: 0, z: 0 });
    expect(next.kickoffSeconds).toBe(3);
    expect(next.remainingSeconds).toBeLessThan(180);
  });

  it('refreshes the standard AI direction at the configured interval', () => {
    const state = { ...createFootballState(), phase: 'running' as const };
    const next = stepFootballSimulation(state, neutral, FOOTBALL_AI_THINK_SECONDS);
    expect(next.aiThinkSeconds).toBeCloseTo(0);
    expect(next.opponent.position.z).toBeGreaterThan(state.opponent.position.z);
  });

  it('reflects the football at the simple field boundary', () => {
    const state: FootballState = {
      ...createFootballState(),
      phase: 'running',
      ball: { position: { x: FOOTBALL_BOUNDS.maxX - 0.01, z: 0 }, velocity: { x: 5, z: 0 } },
    };
    const next = stepFootballSimulation(state, neutral, 0.1);
    expect(next.ball.position.x).toBe(FOOTBALL_BOUNDS.maxX);
    expect(next.ball.velocity.x).toBeLessThan(0);
  });

  it('lets a moving drone automatically push the football on contact', () => {
    const state: FootballState = {
      ...createFootballState(),
      phase: 'running',
      player: {
        ...createFootballState().player,
        position: { x: 0, z: 0.8 },
        velocity: { x: 0, z: -1 },
      },
    };
    const next = stepFootballSimulation(state, { forward: 1, strafe: 0, yaw: 0 }, 0.01);
    expect(next.ball.velocity.z).toBeLessThan(0);
  });

  it('reports a win and loss from the final score', () => {
    expect(getFootballResult({ playerScore: 3, opponentScore: 1 })).toBe('win');
    expect(getFootballResult({ playerScore: 1, opponentScore: 3 })).toBe('lose');
    expect(CROP_PLOT_AREA_SQUARE_METERS).toBe(10);
  });
});
