import { useEffect, useRef, useState } from 'react';
import type { FlightAssistMode, FlightTrainingContent, Vector3Tuple } from './model';
import {
  createInitialFlightState,
  createInitialMetrics,
  isHoverStable,
  stepFlight,
  updateFlightMetrics,
  type FlightControlInput,
  type FlightMetrics,
  type FlightState,
} from './simulation';

export interface FlightSimulationSnapshot {
  state: FlightState;
  metrics: FlightMetrics;
  hoverStableSeconds: number;
  trail: Vector3Tuple[];
}

function cloneState(state: FlightState): FlightState {
  return { ...state, position: [...state.position], velocity: [...state.velocity], quaternion: [...state.quaternion] };
}

export function useFlightSimulation({
  content,
  input,
  armed,
  mode,
  resetKey,
}: {
  content: FlightTrainingContent;
  input: FlightControlInput;
  armed: boolean;
  mode: FlightAssistMode;
  resetKey: number;
}) {
  const stateRef = useRef(createInitialFlightState(content));
  const metricsRef = useRef(createInitialMetrics());
  const inputRef = useRef(input);
  const modeRef = useRef(mode);
  const hoverStableRef = useRef(0);
  const trailRef = useRef<Vector3Tuple[]>([]);
  const [snapshot, setSnapshot] = useState<FlightSimulationSnapshot>(() => ({
    state: cloneState(stateRef.current), metrics: metricsRef.current, hoverStableSeconds: 0, trail: [],
  }));
  inputRef.current = input;
  modeRef.current = mode;

  useEffect(() => {
    stateRef.current.armed = armed;
  }, [armed]);

  useEffect(() => {
    stateRef.current = createInitialFlightState(content);
    metricsRef.current = createInitialMetrics();
    hoverStableRef.current = 0;
    trailRef.current = [];
    setSnapshot({ state: cloneState(stateRef.current), metrics: metricsRef.current, hoverStableSeconds: 0, trail: [] });
  }, [content, resetKey]);

  useEffect(() => {
    const fixedStep = 1 / 60;
    let frame = 0;
    let previous = performance.now();
    let accumulator = 0;
    let uiAccumulator = 0;
    let trailAccumulator = 0;
    const tick = (now: number) => {
      const frameDelta = Math.min((now - previous) / 1000, 0.1);
      previous = now;
      if (!document.hidden) {
        accumulator += frameDelta;
        uiAccumulator += frameDelta;
        trailAccumulator += frameDelta;
        while (accumulator >= fixedStep) {
          stateRef.current = stepFlight(stateRef.current, inputRef.current, content, modeRef.current, fixedStep);
          metricsRef.current = updateFlightMetrics(metricsRef.current, stateRef.current, inputRef.current, content, fixedStep);
          hoverStableRef.current = isHoverStable(stateRef.current, content) ? hoverStableRef.current + fixedStep : 0;
          accumulator -= fixedStep;
        }
        if (trailAccumulator >= 0.2 && stateRef.current.airborne) {
          trailRef.current = [...trailRef.current.slice(-179), [...stateRef.current.position]];
          trailAccumulator = 0;
        }
        if (uiAccumulator >= 0.1) {
          setSnapshot({
            state: cloneState(stateRef.current),
            metrics: { ...metricsRef.current, lastInput: { ...metricsRef.current.lastInput } },
            hoverStableSeconds: hoverStableRef.current,
            trail: trailRef.current,
          });
          uiAccumulator = 0;
        }
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [content]);

  return { snapshot, stateRef };
}
