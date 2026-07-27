import type { TrainingEventInput } from '../../../services/trainingApi';

/**
 * Pure bridge between FlightPage local simulation state and the server
 * `flight-assignment-v1` checkpoint shape. The page runs the physics simulation
 * locally and holds reached stages plus a summarized metrics object; the server
 * recomputes the score deterministically from those aggregates. Keeping this
 * mapping pure means the page's simulation loop stays untouched — the training
 * layer only reads a projection of the summarized state (never frame telemetry).
 *
 * Server checkpoint shape (see backend flightAdapter):
 *   { reachedStages: string[], metrics: FlightSummaryMetrics, completed: boolean }
 */
export interface FlightSummaryMetrics {
  altitudeErrorIntegral: number;
  airborneSeconds: number;
  maxHorizontalDrift: number;
  controlVariation: number;
  boundaryViolations: number;
  landingError: number;
  landingSpeed: number;
}

export interface FlightCheckpoint {
  reachedStages: string[];
  metrics: FlightSummaryMetrics;
  completed: boolean;
}

export interface FlightProgressState {
  reachedStages: Iterable<string>;
  metrics: FlightSummaryMetrics;
  completed: boolean;
}

const ZERO_METRICS: FlightSummaryMetrics = {
  altitudeErrorIntegral: 0,
  airborneSeconds: 0,
  maxHorizontalDrift: 0,
  controlVariation: 0,
  boundaryViolations: 0,
  landingError: 0,
  landingSpeed: 0,
};

export function toFlightCheckpoint(state: FlightProgressState): FlightCheckpoint {
  return {
    reachedStages: [...state.reachedStages],
    metrics: { ...state.metrics },
    completed: state.completed,
  };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * Restore page state from a server checkpoint on resume. Returns plain data the
 * page can load into its own useState containers. Malformed input degrades to
 * the preflight stage with zeroed metrics rather than throwing.
 */
export function fromFlightCheckpoint(checkpoint: unknown): {
  reachedStages: string[];
  metrics: FlightSummaryMetrics;
  completed: boolean;
} {
  const value = (checkpoint ?? {}) as Partial<FlightCheckpoint>;
  const metrics = (value.metrics ?? {}) as Partial<FlightSummaryMetrics>;
  return {
    reachedStages: Array.isArray(value.reachedStages) ? [...value.reachedStages] : [],
    metrics: {
      altitudeErrorIntegral: numberOr(metrics.altitudeErrorIntegral, ZERO_METRICS.altitudeErrorIntegral),
      airborneSeconds: numberOr(metrics.airborneSeconds, ZERO_METRICS.airborneSeconds),
      maxHorizontalDrift: numberOr(metrics.maxHorizontalDrift, ZERO_METRICS.maxHorizontalDrift),
      controlVariation: numberOr(metrics.controlVariation, ZERO_METRICS.controlVariation),
      boundaryViolations: numberOr(metrics.boundaryViolations, ZERO_METRICS.boundaryViolations),
      landingError: numberOr(metrics.landingError, ZERO_METRICS.landingError),
      landingSpeed: numberOr(metrics.landingSpeed, ZERO_METRICS.landingSpeed),
    },
    completed: value.completed === true,
  };
}

export function flightStageEvent(stageId: string): TrainingEventInput {
  return {
    clientEventId: globalThis.crypto.randomUUID(),
    kind: 'stage_completed',
    payload: { stageId },
    occurredAt: new Date().toISOString(),
  };
}
