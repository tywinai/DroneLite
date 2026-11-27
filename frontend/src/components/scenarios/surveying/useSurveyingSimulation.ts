import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ScenarioInput } from '@/components/scenarios/model';
import {
  DEFAULT_SURVEY_PARAMS,
  type SurveyParams,
  type SurveyPayloadMode,
  type SurveyWorkingMode,
} from './params';
import {
  buildSurveyRoute,
  computeSurveySummary,
  createInitialSurveyState,
  isChecklistComplete,
  stepSurveySimulation,
  triggerManualCapture,
  type SurveyChecklist,
  type SurveyState,
} from './simulation';

export function useSurveyingSimulation(input: ScenarioInput) {
  const [state, setState] = useState<SurveyState>(() => createInitialSurveyState('ortho'));
  const inputRef = useRef(input);
  inputRef.current = input;

  const route = useMemo(() => buildSurveyRoute(state.params), [state.params]);
  const summary = useMemo(() => computeSurveySummary(state), [state]);
  const routeRef = useRef(route);
  routeRef.current = route;

  useEffect(() => {
    const active =
      state.phase === 'takeoff' ||
      state.phase === 'working' ||
      state.phase === 'returning' ||
      state.phase === 'landing';
    if (!active || state.paused) return;

    let frameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      setState((prev) => stepSurveySimulation(prev, routeRef.current, dt, inputRef.current));
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [state.phase, state.paused]);

  const setPayload = useCallback((payload: SurveyPayloadMode) => {
    setState((prev) => ({
      ...prev,
      params: { ...DEFAULT_SURVEY_PARAMS[payload] },
    }));
  }, []);

  const updateParams = useCallback((patch: Partial<SurveyParams>) => {
    setState((prev) => ({
      ...prev,
      params: { ...prev.params, ...patch },
    }));
  }, []);

  const confirmBriefing = useCallback(() => {
    setState((prev) => ({
      ...prev,
      phase: 'preflight',
      rtkStatus: 'FIX',
    }));
  }, []);

  const toggleChecklistItem = useCallback((key: keyof SurveyChecklist) => {
    setState((prev) => ({
      ...prev,
      checklist: { ...prev.checklist, [key]: !prev.checklist[key] },
    }));
  }, []);

  const completeAllChecklist = useCallback(() => {
    setState((prev) => ({
      ...prev,
      checklist: {
        rtkBase: true,
        gcpLayout: true,
        payloadCal: true,
        airspace: true,
      },
      rtkStatus: 'FIX',
    }));
  }, []);

  const launchMission = useCallback(() => {
    setState((prev) => {
      if (!isChecklistComplete(prev.checklist)) return prev;
      return {
        ...prev,
        phase: 'takeoff',
        paused: false,
        rtkStatus: 'FIX',
        waypointIndex: 0,
      };
    });
  }, []);

  const setWorkingMode = useCallback((workingMode: SurveyWorkingMode) => {
    setState((prev) => ({ ...prev, workingMode }));
  }, []);

  const togglePause = useCallback(() => {
    setState((prev) => ({ ...prev, paused: !prev.paused }));
  }, []);

  const captureNow = useCallback(() => {
    setState((prev) => triggerManualCapture(prev));
  }, []);

  const finishAndReturn = useCallback(() => {
    setState((prev) => ({
      ...prev,
      phase: 'returning',
      paused: false,
    }));
  }, []);

  const resetMission = useCallback(() => {
    setState((prev) => createInitialSurveyState(prev.params.payload));
  }, []);

  return {
    state,
    route,
    summary,
    setPayload,
    updateParams,
    confirmBriefing,
    toggleChecklistItem,
    completeAllChecklist,
    launchMission,
    setWorkingMode,
    togglePause,
    captureNow,
    finishAndReturn,
    resetMission,
  };
}
