import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useScenarioInput } from './useScenarioInput';

describe('useScenarioInput', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('maps keyboard movement and turn keys, then clears them on release', () => {
    const { result } = renderHook(() => useScenarioInput({ enabled: true }));

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    });
    expect(result.current.input).toEqual({ forward: 1, strafe: 1, yaw: 1 });

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' }));
    });
    expect(result.current.input).toEqual({ forward: 0, strafe: 0, yaw: 0 });
  });

  it('merges virtual controls with keyboard input and clamps each axis', () => {
    const { result } = renderHook(() => useScenarioInput({ enabled: true }));

    act(() => result.current.setVirtualInput({ forward: 1, strafe: -1, yaw: -1 }));
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })));
    expect(result.current.input).toEqual({ forward: 1, strafe: -1, yaw: -1 });
  });

  it('calls the scenario actions once for Space and Escape', () => {
    const spray = vi.fn();
    const pause = vi.fn();
    renderHook(() =>
      useScenarioInput({ enabled: false, onSprayToggle: spray, onPauseToggle: pause })
    );

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', repeat: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    });
    expect(spray).toHaveBeenCalledTimes(1);
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('clears held input when the window loses focus', () => {
    const { result } = renderHook(() => useScenarioInput({ enabled: true }));
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA' })));
    expect(result.current.input.strafe).toBe(-1);

    act(() => window.dispatchEvent(new Event('blur')));
    expect(result.current.input).toEqual({ forward: 0, strafe: 0, yaw: 0 });
  });
});
