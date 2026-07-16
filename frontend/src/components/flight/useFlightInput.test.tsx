import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useFlightInput } from './useFlightInput';

function dispatchKey(
  type: 'keydown' | 'keyup',
  code: string,
  target: Window | HTMLElement = window
) {
  target.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, code }));
}

describe('useFlightInput', () => {
  it('keeps throttle changes while exposing active keyboard feedback', () => {
    const { result } = renderHook(() => useFlightInput());
    act(() => dispatchKey('keydown', 'KeyW'));
    expect(result.current.input.throttle).toBeCloseTo(0.04);
    expect(result.current.activeKeys.has('KeyW')).toBe(true);
    expect(result.current.source).toBe('keyboard');

    act(() => dispatchKey('keyup', 'KeyW'));
    expect(result.current.input.throttle).toBeCloseTo(0.04);
    expect(result.current.activeKeys.has('KeyW')).toBe(false);
  });

  it('centers attitude axes on keyup, Space, and window blur', () => {
    const { result } = renderHook(() => useFlightInput());
    act(() => {
      dispatchKey('keydown', 'KeyD');
      dispatchKey('keydown', 'ArrowUp');
    });
    expect(result.current.input.yaw).toBe(1);
    expect(result.current.input.pitch).toBe(-1);

    act(() => dispatchKey('keyup', 'ArrowUp'));
    expect(result.current.input.pitch).toBe(0);
    expect(result.current.input.yaw).toBe(1);

    act(() => dispatchKey('keydown', 'Space'));
    expect(result.current.input).toMatchObject({ roll: 0, pitch: 0, yaw: 0 });
    expect(result.current.activeKeys.has('Space')).toBe(true);

    act(() => dispatchKey('keyup', 'Space'));
    expect(result.current.input.yaw).toBe(1);

    act(() => window.dispatchEvent(new Event('blur')));
    expect(result.current.input).toMatchObject({ roll: 0, pitch: 0, yaw: 0 });
    expect(result.current.activeKeys.size).toBe(0);
  });

  it('does not intercept flight keys while a form control is focused', () => {
    const select = document.createElement('select');
    document.body.append(select);
    const { result } = renderHook(() => useFlightInput());

    act(() => {
      select.focus();
      dispatchKey('keydown', 'ArrowDown', select);
      dispatchKey('keydown', 'KeyW', select);
    });
    expect(result.current.input).toMatchObject({ throttle: 0, pitch: 0 });
    expect(result.current.activeKeys.size).toBe(0);
    select.remove();
  });

  it('clears pressed-key feedback when the input is reset', () => {
    const { result } = renderHook(() => useFlightInput());

    act(() => dispatchKey('keydown', 'ArrowRight'));
    expect(result.current.activeKeys.has('ArrowRight')).toBe(true);

    act(() => result.current.resetInput());
    expect(result.current.input).toMatchObject({ throttle: 0, roll: 0, pitch: 0, yaw: 0 });
    expect(result.current.activeKeys.size).toBe(0);
    expect(result.current.source).toBe('touch');
  });
});
