import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import styled from '@emotion/styled';
import {
  JOYSTICK_TRAVEL_RATIO,
  leftStickPatch,
  leftStickPosition,
  pointerToJoystickVector,
  rightStickPatch,
  rightStickPosition,
  type JoystickVector,
} from './joystickMath';
import type { FlightControlInput } from './simulation';

interface VirtualFlightControlsProps {
  input: FlightControlInput;
  disabled: boolean;
  activeKeys: ReadonlySet<string>;
  onInputChange: (patch: Partial<FlightControlInput>) => void;
}

interface StickProps {
  side: 'left' | 'right';
  title: string;
  axes: string;
  position: JoystickVector;
  disabled: boolean;
  activeKeys: ReadonlySet<string>;
  onInputChange: (patch: Partial<FlightControlInput>) => void;
}

interface KeyDefinition {
  code: string;
  label: string;
  position: 'top' | 'right' | 'bottom' | 'left';
}

const Controls = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[3]};
  min-width: 0;

  @media (max-width: 460px) {
    gap: ${({ theme }) => theme.spacing[2]};
  }
`;

const StickGroup = styled.div<{ $disabled: boolean }>`
  display: grid;
  min-width: 0;
  gap: ${({ theme }) => theme.spacing[2]};
  opacity: ${({ $disabled }) => ($disabled ? 0.62 : 1)};
  transition: opacity ${({ theme }) => theme.transitions.fast};
`;

const StickHeader = styled.div`
  display: flex;
  min-width: 0;
  align-items: baseline;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};

  strong {
    color: ${({ theme }) => theme.colors.text};
    font-size: 14px;
  }

  span {
    overflow: hidden;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const Track = styled.div<{ $disabled: boolean }>`
  position: relative;
  width: 100%;
  max-width: 220px;
  aspect-ratio: 1;
  justify-self: center;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.lg};
  background:
    linear-gradient(
      90deg,
      transparent 49.5%,
      ${({ theme }) => theme.colors.border} 49.5%,
      ${({ theme }) => theme.colors.border} 50.5%,
      transparent 50.5%
    ),
    linear-gradient(
      transparent 49.5%,
      ${({ theme }) => theme.colors.border} 49.5%,
      ${({ theme }) => theme.colors.border} 50.5%,
      transparent 50.5%
    ),
    radial-gradient(
      circle at center,
      ${({ theme }) => theme.colors.surface} 0 20%,
      ${({ theme }) => theme.colors.surfaceSubtle} 72%,
      ${({ theme }) => theme.colors.surfaceRaised} 100%
    );
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.surface};
  cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'grab')};
  touch-action: none;
  user-select: none;

  &:active {
    cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'grabbing')};
  }
`;

const TravelRing = styled.div`
  position: absolute;
  inset: 12%;
  border: 1px dashed ${({ theme }) => theme.colors.borderStrong};
  border-radius: 50%;
  pointer-events: none;
`;

const Knob = styled.div<{ $x: number; $y: number; $disabled: boolean }>`
  position: absolute;
  top: ${({ $y }) => `calc(50% + ${$y * JOYSTICK_TRAVEL_RATIO * 100}%)`};
  left: ${({ $x }) => `calc(50% + ${$x * JOYSTICK_TRAVEL_RATIO * 100}%)`};
  width: clamp(32px, 24%, 48px);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border: 2px solid
    ${({ theme, $disabled }) => ($disabled ? theme.colors.borderStrong : theme.colors.accent)};
  border-radius: 50%;
  background: ${({ theme, $disabled }) =>
    $disabled ? theme.colors.surfaceRaised : theme.colors.accentSubtle};
  box-shadow: ${({ theme }) => theme.shadows.raised};
  pointer-events: none;
  transition:
    top ${({ theme }) => theme.transitions.fast},
    left ${({ theme }) => theme.transitions.fast},
    border-color ${({ theme }) => theme.transitions.fast},
    background-color ${({ theme }) => theme.transitions.fast};

  &::after {
    position: absolute;
    inset: 28%;
    border-radius: 50%;
    background: ${({ theme, $disabled }) =>
      $disabled ? theme.colors.textSubtle : theme.colors.accent};
    content: '';
  }
`;

const KeyCap = styled.kbd<{ $position: KeyDefinition['position']; $active: boolean }>`
  position: absolute;
  top: ${({ $position }) => ($position === 'top' || $position === 'right' ? '6px' : 'auto')};
  right: ${({ $position }) => ($position === 'right' || $position === 'bottom' ? '6px' : 'auto')};
  bottom: ${({ $position }) => ($position === 'bottom' || $position === 'left' ? '6px' : 'auto')};
  left: ${({ $position }) => ($position === 'left' || $position === 'top' ? '6px' : 'auto')};
  min-width: 25px;
  min-height: 25px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 5px;
  border: 1px solid
    ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.borderStrong)};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.surface)};
  color: ${({ theme, $active }) => ($active ? theme.colors.textInverse : theme.colors.textMuted)};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 800;
  line-height: 1;
  box-shadow: ${({ theme, $active }) => ($active ? theme.shadows.raised : 'none')};
  pointer-events: none;
  transition:
    background-color ${({ theme }) => theme.transitions.fast},
    border-color ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast};
`;

const Readouts = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[1]};

  span {
    min-width: 0;
    padding: 5px 6px;
    border-radius: ${({ theme }) => theme.radii.xs};
    background: ${({ theme }) => theme.colors.surfaceSubtle};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 10px;
    text-align: center;
  }

  output {
    display: block;
    overflow: hidden;
    margin-top: 2px;
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 12px;
    font-weight: 800;
    text-overflow: ellipsis;
  }
`;

const CenterCommand = styled.button<{ $active: boolean }>`
  grid-column: 1 / -1;
  min-height: 38px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[2]};
  border: 1px solid ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $active }) =>
    $active ? theme.colors.accentSubtle : theme.colors.surfaceRaised};
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  font-weight: 700;

  &:disabled {
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 2px;
  }

  kbd {
    padding: 3px 8px;
    border: 1px solid
      ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.borderStrong)};
    border-radius: ${({ theme }) => theme.radii.xs};
    background: ${({ theme, $active }) => ($active ? theme.colors.accent : theme.colors.surface)};
    color: ${({ theme, $active }) => ($active ? theme.colors.textInverse : theme.colors.textMuted)};
    font-family: ${({ theme }) => theme.typography.mono};
  }
`;

const leftKeys: KeyDefinition[] = [
  { code: 'KeyW', label: 'W', position: 'top' },
  { code: 'KeyD', label: 'D', position: 'right' },
  { code: 'KeyS', label: 'S', position: 'bottom' },
  { code: 'KeyA', label: 'A', position: 'left' },
];

const rightKeys: KeyDefinition[] = [
  { code: 'ArrowUp', label: '↑', position: 'top' },
  { code: 'ArrowRight', label: '→', position: 'right' },
  { code: 'ArrowDown', label: '↓', position: 'bottom' },
  { code: 'ArrowLeft', label: '←', position: 'left' },
];

function Stick({ side, title, axes, position, disabled, activeKeys, onInputChange }: StickProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const keys = side === 'left' ? leftKeys : rightKeys;

  const applyPointer = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      const vector = pointerToJoystickVector(event.clientX, event.clientY, bounds);
      onInputChange(side === 'left' ? leftStickPatch(vector) : rightStickPatch(vector));
    },
    [onInputChange, side]
  );

  const release = useCallback(
    (pointerId?: number) => {
      if (pointerId !== undefined && activePointerId.current !== pointerId) return;
      if (activePointerId.current === null) return;
      const capturedPointerId = activePointerId.current;
      activePointerId.current = null;
      const track = trackRef.current;
      if (track?.hasPointerCapture?.(capturedPointerId)) {
        track.releasePointerCapture(capturedPointerId);
      }
      onInputChange(side === 'left' ? { yaw: 0 } : { roll: 0, pitch: 0 });
    },
    [onInputChange, side]
  );

  useEffect(() => {
    const onWindowBlur = () => release();
    window.addEventListener('blur', onWindowBlur);
    return () => window.removeEventListener('blur', onWindowBlur);
  }, [release]);

  useEffect(() => {
    if (disabled) release();
  }, [disabled, release]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (
      disabled ||
      activePointerId.current !== null ||
      (event.pointerType === 'mouse' && event.button !== 0)
    )
      return;
    event.preventDefault();
    activePointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    applyPointer(event);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) return;
    event.preventDefault();
    applyPointer(event);
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) return;
    release(event.pointerId);
  };

  const values =
    side === 'left'
      ? [
          { label: '油门', value: `${Math.round(((1 - position.y) / 2) * 100)}%` },
          { label: '偏航', value: position.x.toFixed(2) },
        ]
      : [
          { label: '俯仰', value: position.y.toFixed(2) },
          { label: '横滚', value: position.x.toFixed(2) },
        ];

  return (
    <StickGroup
      role="group"
      aria-label={`${title}：${axes}`}
      aria-disabled={disabled}
      $disabled={disabled}
    >
      <StickHeader>
        <strong>{title}</strong>
        <span>{axes}</span>
      </StickHeader>
      <Track
        ref={trackRef}
        data-testid={`${side}-stick-track`}
        aria-label={`${title}操纵区`}
        aria-disabled={disabled}
        $disabled={disabled}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
      >
        <TravelRing />
        {keys.map((key) => (
          <KeyCap
            key={key.code}
            aria-label={`${key.label} 键${activeKeys.has(key.code) ? '已按下' : '未按下'}`}
            $position={key.position}
            $active={activeKeys.has(key.code)}
          >
            {key.label}
          </KeyCap>
        ))}
        <Knob aria-hidden $x={position.x} $y={position.y} $disabled={disabled} />
      </Track>
      <Readouts>
        {values.map((item) => (
          <span key={item.label}>
            {item.label}
            <output>{item.value}</output>
          </span>
        ))}
      </Readouts>
    </StickGroup>
  );
}

export function VirtualFlightControls({
  input,
  disabled,
  activeKeys,
  onInputChange,
}: VirtualFlightControlsProps) {
  return (
    <Controls>
      <Stick
        side="left"
        title="左摇杆"
        axes="油门 · 偏航"
        position={leftStickPosition(input)}
        disabled={disabled}
        activeKeys={activeKeys}
        onInputChange={onInputChange}
      />
      <Stick
        side="right"
        title="右摇杆"
        axes="俯仰 · 横滚"
        position={rightStickPosition(input)}
        disabled={disabled}
        activeKeys={activeKeys}
        onInputChange={onInputChange}
      />
      <CenterCommand
        type="button"
        disabled={disabled}
        $active={activeKeys.has('Space')}
        onClick={() => onInputChange({ roll: 0, pitch: 0, yaw: 0 })}
      >
        <kbd>Space</kbd>
        姿态回中
      </CenterCommand>
    </Controls>
  );
}
