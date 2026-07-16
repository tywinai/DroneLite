import { useCallback, useEffect, useRef, useState } from 'react';
import type { InputSource } from './model';
import { neutralFlightInput, normalizeFlightInput, type FlightControlInput } from './simulation';

const deadzone = (value: number, threshold = 0.1) => Math.abs(value) < threshold ? 0 : value;

export function useFlightInput(initial: FlightControlInput = neutralFlightInput) {
  const [input, setInput] = useState<FlightControlInput>(() => normalizeFlightInput(initial));
  const [source, setSource] = useState<InputSource>('touch');
  const inputRef = useRef(input);
  inputRef.current = input;

  const updateInput = useCallback((patch: Partial<FlightControlInput>, nextSource: InputSource = 'touch') => {
    setInput((current) => normalizeFlightInput({ ...current, ...patch }));
    setSource(nextSource);
  }, []);

  const resetInput = useCallback((next: FlightControlInput = neutralFlightInput) => {
    setInput(normalizeFlightInput(next));
    setSource('touch');
  }, []);

  useEffect(() => {
    const pressed = new Set<string>();
    const axisForKeys = () => {
      const roll = (pressed.has('ArrowRight') ? 1 : 0) - (pressed.has('ArrowLeft') ? 1 : 0);
      const pitch = (pressed.has('ArrowDown') ? 1 : 0) - (pressed.has('ArrowUp') ? 1 : 0);
      const yaw = (pressed.has('KeyD') ? 1 : 0) - (pressed.has('KeyA') ? 1 : 0);
      setInput((current) => ({ ...current, roll, pitch, yaw }));
      setSource('keyboard');
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement && event.target.type === 'range') return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'].includes(event.code)) event.preventDefault();
      pressed.add(event.code);
      if (event.code === 'KeyW') setInput((current) => ({ ...current, throttle: Math.min(1, current.throttle + 0.04) }));
      if (event.code === 'KeyS') setInput((current) => ({ ...current, throttle: Math.max(0, current.throttle - 0.04) }));
      if (event.code === 'Space') setInput((current) => ({ ...current, roll: 0, pitch: 0, yaw: 0 }));
      axisForKeys();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      pressed.delete(event.code);
      axisForKeys();
    };
    const clearKeys = () => {
      pressed.clear();
      setInput((current) => ({ ...current, roll: 0, pitch: 0, yaw: 0 }));
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    const poll = () => {
      const gamepad = navigator.getGamepads?.().find(Boolean);
      if (gamepad && gamepad.axes.length >= 4) {
        const roll = deadzone(gamepad.axes[0] ?? 0);
        const pitch = deadzone(gamepad.axes[1] ?? 0);
        const yaw = deadzone(gamepad.axes[2] ?? 0);
        const throttleAxis = gamepad.axes[3] ?? 0;
        const active = Math.abs(roll) + Math.abs(pitch) + Math.abs(yaw) + Math.abs(throttleAxis) > 0.18;
        if (active) {
          setInput(normalizeFlightInput({ throttle: (1 - throttleAxis) / 2, roll, pitch, yaw }));
          setSource('gamepad');
        }
      }
      frame = window.requestAnimationFrame(poll);
    };
    frame = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return { input, inputRef, source, updateInput, resetInput };
}
