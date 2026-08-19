import { useCallback, useEffect, useRef, useState } from 'react';
import type { CropProtectionState, FootballState, ScenarioInput } from './model';
import {
  createCropState,
  createFootballState,
  stepCropSimulation,
  stepFootballSimulation,
} from './simulation';

function useAnimationLoop<T>({
  initial,
  input,
  step,
  shouldRun,
}: {
  initial: () => T;
  input: ScenarioInput;
  step: (state: T, input: ScenarioInput, delta: number) => T;
  shouldRun: (state: T) => boolean;
}) {
  const stateRef = useRef<T>(initial());
  const inputRef = useRef(input);
  const [snapshot, setSnapshot] = useState<T>(stateRef.current);
  inputRef.current = input;

  const replace = useCallback((next: T | ((current: T) => T)) => {
    const value = typeof next === 'function' ? (next as (current: T) => T)(stateRef.current) : next;
    stateRef.current = value;
    setSnapshot(value);
  }, []);

  useEffect(() => {
    let frame = 0;
    let previous = performance.now();
    let accumulator = 0;
    let uiAccumulator = 0;
    const fixedStep = 1 / 60;
    const tick = (now: number) => {
      const frameDelta = Math.min((now - previous) / 1000, 0.1);
      previous = now;
      if (!document.hidden && shouldRun(stateRef.current)) {
        accumulator += frameDelta;
        uiAccumulator += frameDelta;
        while (accumulator >= fixedStep) {
          stateRef.current = step(stateRef.current, inputRef.current, fixedStep);
          accumulator -= fixedStep;
        }
        if (uiAccumulator >= 0.08) {
          setSnapshot(stateRef.current);
          uiAccumulator = 0;
        }
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [shouldRun, step]);

  return { snapshot, replace };
}

const cropRuns = (state: CropProtectionState) => state.phase === 'running';
const footballRuns = (state: FootballState) =>
  state.phase === 'running' || state.phase === 'countdown';

export function useCropProtectionSimulation(input: ScenarioInput) {
  const { snapshot, replace } = useAnimationLoop({
    initial: createCropState,
    input,
    step: stepCropSimulation,
    shouldRun: cropRuns,
  });
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden)
        replace((state) =>
          state.phase === 'running' ? { ...state, phase: 'paused', sprayOn: false } : state
        );
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [replace]);
  return {
    state: snapshot,
    start: () =>
      replace((state) => (state.phase === 'ready' ? { ...state, phase: 'running' } : state)),
    reset: () => replace(createCropState()),
    togglePause: () =>
      replace((state) =>
        state.phase === 'running'
          ? { ...state, phase: 'paused', sprayOn: false }
          : state.phase === 'paused'
            ? { ...state, phase: 'running' }
            : state
      ),
    toggleSpray: () =>
      replace((state) =>
        state.phase === 'running' && state.chemical > 0
          ? { ...state, sprayOn: !state.sprayOn }
          : state
      ),
  };
}

export function useFootballSimulation(input: ScenarioInput) {
  const { snapshot, replace } = useAnimationLoop({
    initial: createFootballState,
    input,
    step: stepFootballSimulation,
    shouldRun: footballRuns,
  });
  return {
    state: snapshot,
    start: () =>
      replace((state) => (state.phase === 'ready' ? { ...state, phase: 'running' } : state)),
    reset: () => replace(createFootballState()),
  };
}
