import { useCallback, useEffect, useRef, useState } from 'react';
import type { ScenarioInput } from '../model';
import { neutralScenarioInput } from '../model';
import { createCropEngine, type CropEngine } from './engine';
import type { CropSummary } from './metrics';
import { SIMULATION_STEP_SECONDS, defaultCropParams, type CropParams } from './params';
import type { CropState, WorkingMode } from './state';

const UI_REFRESH_SECONDS = 0.08;
const MAX_FRAME_SECONDS = 0.1;

export interface CropSimulationSnapshot {
  state: CropState;
  doseGrid: Float32Array;
  summary: CropSummary;
}

const readSnapshot = (engine: CropEngine): CropSimulationSnapshot => ({
  state: engine.snapshot(),
  doseGrid: new Float32Array(engine.doseGrid),
  summary: engine.summary(),
});

export function useCropSimulation(input: ScenarioInput = neutralScenarioInput) {
  const engineRef = useRef<CropEngine>();
  if (!engineRef.current) engineRef.current = createCropEngine(defaultCropParams);
  const inputRef = useRef(input);
  const manualSprayRef = useRef(false);
  const [snapshot, setSnapshot] = useState(() => readSnapshot(engineRef.current!));
  inputRef.current = input;

  const publish = useCallback(() => setSnapshot(readSnapshot(engineRef.current!)), []);

  const replaceEngine = useCallback((params: CropParams = defaultCropParams) => {
    engineRef.current = createCropEngine(params);
    manualSprayRef.current = false;
    setSnapshot(readSnapshot(engineRef.current));
  }, []);

  useEffect(() => {
    let frameId = 0;
    let previous = performance.now();
    let accumulator = 0;
    let uiAccumulator = 0;

    const frame = (now: number) => {
      const elapsed = Math.min(Math.max(0, (now - previous) / 1000), MAX_FRAME_SECONDS);
      previous = now;
      const engine = engineRef.current!;
      if (!document.hidden && !engine.state.paused) {
        accumulator += elapsed;
        uiAccumulator += elapsed;
        while (accumulator >= SIMULATION_STEP_SECONDS) {
          engine.tick(inputRef.current, { manualSprayOn: manualSprayRef.current });
          accumulator -= SIMULATION_STEP_SECONDS;
        }
        if (uiAccumulator >= UI_REFRESH_SECONDS) {
          setSnapshot(readSnapshot(engine));
          uiAccumulator = 0;
        }
      }
      frameId = requestAnimationFrame(frame);
    };

    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden) return;
      const engine = engineRef.current!;
      if (
        engine.state.phase === 'takeoff' ||
        engine.state.phase === 'working' ||
        engine.state.phase === 'returning' ||
        engine.state.phase === 'refilling' ||
        engine.state.phase === 'landing'
      ) {
        engine.setPaused(true);
        manualSprayRef.current = false;
        publish();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [publish]);

  return {
    ...snapshot,
    route: engineRef.current.route,
    confirmParameters: (params: CropParams) => {
      replaceEngine(params);
      engineRef.current!.confirmParameters();
      publish();
    },
    completePreflight: () => {
      engineRef.current!.completePreflight();
      publish();
    },
    setMode: (mode: WorkingMode) => {
      engineRef.current!.setMode(mode);
      if (mode === 'auto') manualSprayRef.current = false;
      publish();
    },
    togglePause: () => {
      const engine = engineRef.current!;
      engine.setPaused(!engine.state.paused);
      if (engine.state.paused) manualSprayRef.current = false;
      publish();
    },
    toggleManualSpray: () => {
      if (
        engineRef.current!.state.phase !== 'working' ||
        engineRef.current!.state.working.mode !== 'manual'
      )
        return;
      manualSprayRef.current = !manualSprayRef.current;
      publish();
    },
    finishManually: () => {
      engineRef.current!.finishManually();
      manualSprayRef.current = false;
      publish();
    },
    reset: (params: CropParams = snapshot.state.params) => replaceEngine(params),
  };
}
