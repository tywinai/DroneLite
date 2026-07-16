import { useCallback, useEffect, useRef, useState } from 'react';
import type { InputSource } from './model';
import { neutralFlightInput, normalizeFlightInput, type FlightControlInput } from './simulation';

const deadzone = (value: number, threshold = 0.1) => (Math.abs(value) < threshold ? 0 : value);

export function useFlightInput(initial: FlightControlInput = neutralFlightInput) {
  const [input, setInput] = useState<FlightControlInput>(() => normalizeFlightInput(initial));
  const [source, setSource] = useState<InputSource>('touch');
  const [activeKeys, setActiveKeys] = useState<ReadonlySet<string>>(() => new Set());
  const inputRef = useRef(input);
  const pressedKeysRef = useRef(new Set<string>());
  inputRef.current = input;

  const updateInput = useCallback(
    (patch: Partial<FlightControlInput>, nextSource: InputSource = 'touch') => {
      setInput((current) => normalizeFlightInput({ ...current, ...patch }));
      setSource(nextSource);
    },
    []
  );

  const resetInput = useCallback((next: FlightControlInput = neutralFlightInput) => {
    pressedKeysRef.current.clear();
    setActiveKeys(new Set());
    setInput(normalizeFlightInput(next));
    setSource('touch');
  }, []);

  useEffect(() => {
    const pressed = pressedKeysRef.current;
    const syncActiveKeys = () => setActiveKeys(new Set(pressed));
    const axisForKeys = () => {
      const centering = pressed.has('Space');
      const roll = centering
        ? 0
        : (pressed.has('ArrowRight') ? 1 : 0) - (pressed.has('ArrowLeft') ? 1 : 0);
      const pitch = centering
        ? 0
        : (pressed.has('ArrowDown') ? 1 : 0) - (pressed.has('ArrowUp') ? 1 : 0);
      const yaw = centering ? 0 : (pressed.has('KeyD') ? 1 : 0) - (pressed.has('KeyA') ? 1 : 0);
      setInput((current) => ({ ...current, roll, pitch, yaw }));
      setSource('keyboard');
      syncActiveKeys();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, select, textarea, button, [contenteditable="true"]')
      )
        return;
      if (
        ![
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'KeyA',
          'KeyD',
          'KeyW',
          'KeyS',
          'Space',
        ].includes(event.code)
      )
        return;
      event.preventDefault();
      pressed.add(event.code);
      if (event.code === 'KeyW')
        setInput((current) => ({ ...current, throttle: Math.min(1, current.throttle + 0.04) }));
      if (event.code === 'KeyS')
        setInput((current) => ({ ...current, throttle: Math.max(0, current.throttle - 0.04) }));
      axisForKeys();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!pressed.has(event.code)) return;
      pressed.delete(event.code);
      axisForKeys();
    };
    const clearKeys = () => {
      pressed.clear();
      setInput((current) => ({ ...current, roll: 0, pitch: 0, yaw: 0 }));
      syncActiveKeys();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      pressed.clear();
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
        const active =
          Math.abs(roll) + Math.abs(pitch) + Math.abs(yaw) + Math.abs(throttleAxis) > 0.18;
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

  return { input, inputRef, source, activeKeys, updateInput, resetInput };
}
