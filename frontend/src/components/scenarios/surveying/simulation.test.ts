import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SURVEY_PARAMS,
  computeGsdCm,
  evaluateSurveyParams,
  isPointInSurveyArea,
  SURVEY_BOUNDS,
  terrainElevation,
} from './params';
import { buildSurveyRoute } from './route';
import {
  computeSurveySummary,
  createInitialSurveyState,
  GRID_COLS,
  GRID_ROWS,
  isChecklistComplete,
  stepSurveySimulation,
  triggerManualCapture,
  type SurveyState,
} from './simulation';

describe('surveying simulation engine', () => {
  it('uses a dense point-cloud coverage grid', () => {
    const state = createInitialSurveyState();

    expect(GRID_COLS).toBeGreaterThanOrEqual(100);
    expect(GRID_ROWS).toBeGreaterThanOrEqual(90);
    expect(GRID_COLS * GRID_ROWS).toBeGreaterThanOrEqual(30000);
    expect(state.coverageHits).toHaveLength(GRID_COLS * GRID_ROWS);
  });

  it('includes covered cells at the far end of the survey mask in results', () => {
    const state = createInitialSurveyState();
    const coverageHits = new Uint8Array(state.coverageHits.length);
    let surveyAreaCellCount = 0;
    let lastSurveyCell = -1;

    for (let row = 0; row < GRID_ROWS; row++) {
      const z =
        SURVEY_BOUNDS.minZ + ((row + 0.5) / GRID_ROWS) * (SURVEY_BOUNDS.maxZ - SURVEY_BOUNDS.minZ);
      for (let col = 0; col < GRID_COLS; col++) {
        const x =
          SURVEY_BOUNDS.minX +
          ((col + 0.5) / GRID_COLS) * (SURVEY_BOUNDS.maxX - SURVEY_BOUNDS.minX);
        if (!isPointInSurveyArea(x, z)) continue;
        surveyAreaCellCount += 1;
        lastSurveyCell = row * GRID_COLS + col;
      }
    }

    coverageHits[lastSurveyCell] = 1;
    const summary = computeSurveySummary({ ...state, coverageHits });

    expect(summary.coverageRatio).toBeCloseTo(1 / surveyAreaCellCount, 8);
  });

  it('computes finer GSD at lower altitude and warns on insufficient oblique overlap', () => {
    expect(computeGsdCm(12)).toBeLessThan(computeGsdCm(24));

    const lowOverlap = evaluateSurveyParams({
      ...DEFAULT_SURVEY_PARAMS.oblique,
      frontOverlap: 65,
      sideOverlap: 55,
      terrainFollowing: false,
    });
    expect(
      lowOverlap.some((item) => item.level === 'warning' && item.message.includes('航向重叠度'))
    ).toBe(true);
    expect(
      lowOverlap.some((item) => item.level === 'warning' && item.message.includes('仿地飞行'))
    ).toBe(true);
  });

  it('generates double-grid criss-cross passes for oblique photogrammetry with terrain following', () => {
    const ortho = buildSurveyRoute(DEFAULT_SURVEY_PARAMS.ortho);
    const oblique = buildSurveyRoute(DEFAULT_SURVEY_PARAMS.oblique);

    expect(oblique.passCount).toBeGreaterThan(ortho.passCount);
    expect(oblique.waypoints.some((wp) => wp.axis === 'ns')).toBe(true);
    expect(oblique.waypoints.some((wp) => wp.axis === 'ew')).toBe(true);
    // NW hilltop has higher elevation than flat launch zone
    expect(terrainElevation(-12.5, -11)).toBeGreaterThan(terrainElevation(-14.5, 13.5) + 2);
  });

  it('tracks takeoff, route capture, GCP locks, and accuracy summary', () => {
    let state = createInitialSurveyState('lidar');
    expect(isChecklistComplete(state.checklist)).toBe(false);

    state = {
      ...state,
      phase: 'takeoff',
      rtkStatus: 'FIX',
      checklist: { rtkBase: true, gcpLayout: true, payloadCal: true, airspace: true },
    };
    const route = buildSurveyRoute(state.params);

    // Climb to cruise altitude
    for (let i = 0; i < 60; i++) {
      state = stepSurveySimulation(state, route, 0.1);
    }
    expect(state.phase).toBe('working');

    // Run along survey route and verify captures + point cloud accumulate
    for (let i = 0; i < 240; i++) {
      state = stepSurveySimulation(state, route, 0.1);
    }
    expect(state.captureCount).toBeGreaterThan(5);
    expect(state.pointCount).toBeGreaterThan(1000);

    const manual = triggerManualCapture(state);
    expect(manual.captureCount).toBeGreaterThan(state.captureCount);

    const summary = computeSurveySummary(manual);
    expect(summary.coverageRatio).toBeGreaterThan(0);
    expect(summary.horizontalRmseCm).toBeGreaterThan(0);
  });

  it('accumulates coverage across the complete LiDAR survey route', () => {
    let state: SurveyState = {
      ...createInitialSurveyState('lidar'),
      phase: 'takeoff' as const,
      rtkStatus: 'FIX' as const,
    };
    const route = buildSurveyRoute(state.params);
    let steps = 0;

    while (state.phase !== 'summary' && steps < 20000) {
      state = stepSurveySimulation(state, route, 0.1);
      steps += 1;
    }

    expect(state.phase).toBe('summary');
    expect(state.waypointIndex).toBe(route.waypoints.length);
    expect(computeSurveySummary(state).coverageRatio).toBeGreaterThanOrEqual(0.85);
  });

  it('moves the drone from manual flight input instead of advancing the route', () => {
    const initial = {
      ...createInitialSurveyState(),
      phase: 'working' as const,
      workingMode: 'manual' as const,
      drone: {
        ...createInitialSurveyState().drone,
        y: 16,
      },
    };
    const route = buildSurveyRoute(initial.params);
    const next = stepSurveySimulation(initial, route, 0.1, {
      forward: 1,
      strafe: 0,
      yaw: 0,
    });

    expect(next.drone.z).toBeLessThan(initial.drone.z);
    expect(next.waypointIndex).toBe(initial.waypointIndex);
    expect(next.drone.speed).toBeGreaterThan(0);
  });
});
