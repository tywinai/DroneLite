import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import { describe, expect, it, vi } from 'vitest';
import { theme } from '@/themes/theme';
import { VirtualFlightControls } from './VirtualFlightControls';

function renderControls({
  disabled = false,
  activeKeys = new Set<string>(),
  onInputChange = vi.fn(),
  variant = 'panel',
}: {
  disabled?: boolean;
  activeKeys?: Set<string>;
  onInputChange?: ReturnType<typeof vi.fn>;
  variant?: 'panel' | 'hud';
} = {}) {
  render(
    <ThemeProvider theme={theme}>
      <VirtualFlightControls
        input={{ throttle: 0.25, yaw: -0.4, pitch: 0.5, roll: -0.25 }}
        disabled={disabled}
        activeKeys={activeKeys}
        onInputChange={onInputChange}
        variant={variant}
      />
    </ThemeProvider>
  );
  return onInputChange;
}

function setTrackBounds(element: HTMLElement) {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      x: 0,
      y: 0,
      top: 0,
      right: 200,
      bottom: 200,
      left: 0,
      width: 200,
      height: 200,
      toJSON: () => undefined,
    }),
  });
}

function firePointer(
  element: HTMLElement,
  type: 'pointerdown' | 'pointerup' | 'pointercancel',
  { pointerId, clientX = 0, clientY = 0 }: { pointerId: number; clientX?: number; clientY?: number }
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX,
    clientY,
  });
  Object.defineProperties(event, {
    pointerId: { value: pointerId },
    pointerType: { value: 'touch' },
  });
  fireEvent(element, event);
}

describe('VirtualFlightControls', () => {
  it('shows Mode 2 values and active keyboard feedback', () => {
    renderControls({ activeKeys: new Set(['KeyW', 'ArrowLeft', 'Space']) });

    expect(screen.getByRole('group', { name: '左摇杆：油门 · 偏航' })).toHaveAttribute(
      'aria-disabled',
      'false'
    );
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByText('-0.40')).toBeInTheDocument();
    expect(screen.getByText('0.50')).toBeInTheDocument();
    expect(screen.getByText('-0.25')).toBeInTheDocument();
    expect(screen.getByLabelText('W 键已按下')).toBeInTheDocument();
    expect(screen.getByLabelText('← 键已按下')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Space 姿态回中' })).toBeEnabled();
  });

  it('supports independent pointers and applies each release policy', () => {
    const onInputChange = renderControls();
    const leftTrack = screen.getByTestId('left-stick-track');
    const rightTrack = screen.getByTestId('right-stick-track');
    setTrackBounds(leftTrack);
    setTrackBounds(rightTrack);

    firePointer(leftTrack, 'pointerdown', { pointerId: 1, clientX: 176, clientY: 24 });
    firePointer(rightTrack, 'pointerdown', { pointerId: 2, clientX: 24, clientY: 176 });

    expect(onInputChange).toHaveBeenNthCalledWith(1, { throttle: 1, yaw: 1 });
    expect(onInputChange).toHaveBeenNthCalledWith(2, { roll: -1, pitch: 1 });

    firePointer(leftTrack, 'pointerup', { pointerId: 1 });
    firePointer(rightTrack, 'pointercancel', { pointerId: 2 });
    expect(onInputChange).toHaveBeenNthCalledWith(3, { yaw: 0 });
    expect(onInputChange).toHaveBeenNthCalledWith(4, { roll: 0, pitch: 0 });
  });

  it('blocks pointer and center commands while disabled', () => {
    const onInputChange = renderControls({ disabled: true });
    const leftTrack = screen.getByTestId('left-stick-track');
    setTrackBounds(leftTrack);

    firePointer(leftTrack, 'pointerdown', { pointerId: 1, clientX: 176, clientY: 24 });
    expect(onInputChange).not.toHaveBeenCalled();
    expect(screen.getByRole('group', { name: '左摇杆：油门 · 偏航' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Space 姿态回中' })).toBeDisabled();
  });

  it('supports the HUD presentation without changing the control contract', () => {
    renderControls({ variant: 'hud' });

    expect(
      screen.getByRole('group', { name: '左摇杆：油门 · 偏航' }).parentElement
    ).toHaveAttribute('data-variant', 'hud');
    expect(screen.getByTestId('left-stick-track')).toHaveAttribute('aria-disabled', 'false');
    expect(screen.getByRole('button', { name: 'Space 姿态回中' })).toBeEnabled();
  });
});
