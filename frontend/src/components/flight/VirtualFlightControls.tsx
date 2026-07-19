import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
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
  variant?: 'panel' | 'hud';
  centerAccessory?: ReactNode;
}

interface StickProps {
  side: 'left' | 'right';
  title: string;
  axes: string;
  position: JoystickVector;
  disabled: boolean;
  activeKeys: ReadonlySet<string>;
  onInputChange: (patch: Partial<FlightControlInput>) => void;
  hud: boolean;
}

interface KeyDefinition {
  code: string;
  label: string;
  position: 'top' | 'right' | 'bottom' | 'left';
}

const Controls = styled.div<{ $hud: boolean }>`
  display: grid;
  grid-template-columns: ${({ $hud }) =>
    $hud
      ? 'minmax(148px, 190px) minmax(120px, 1fr) minmax(148px, 190px)'
      : 'repeat(2, minmax(0, 1fr))'};
  align-items: end;
  gap: ${({ theme, $hud }) => ($hud ? theme.spacing[2] : theme.spacing[3])};
  min-width: 0;

  @media (max-width: 460px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: ${({ theme }) => theme.spacing[2]};
  }
`;

const StickGroup = styled.div<{ $disabled: boolean; $hud: boolean; $side: 'left' | 'right' }>`
  display: grid;
  min-width: 0;
  grid-column: ${({ $hud, $side }) => ($hud ? ($side === 'left' ? '1' : '3') : 'auto')};
  gap: ${({ theme, $hud }) => ($hud ? theme.spacing[1] : theme.spacing[2])};
  padding: ${({ $hud }) => ($hud ? '6px' : '0')};
  border: ${({ $hud }) => ($hud ? '1px solid rgba(222, 236, 244, 0.18)' : '0')};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ $hud }) => ($hud ? 'rgba(8, 24, 35, 0.66)' : 'transparent')};
  opacity: ${({ $disabled }) => ($disabled ? 0.62 : 1)};
  backdrop-filter: ${({ $hud }) => ($hud ? 'blur(8px)' : 'none')};
  transition: opacity ${({ theme }) => theme.transitions.fast};

  @media (max-width: 460px) {
    grid-column: ${({ $side }) => ($side === 'left' ? '1' : '2')};
  }
`;

const StickHeader = styled.div<{ $hud: boolean }>`
  display: flex;
  min-width: 0;
  align-items: baseline;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[2]};

  strong {
    color: ${({ theme, $hud }) => ($hud ? theme.colors.textInverse : theme.colors.text)};
    font-size: ${({ $hud }) => ($hud ? '11px' : '14px')};
  }

  span {
    overflow: hidden;
    color: ${({ theme, $hud }) => ($hud ? 'rgba(243, 247, 249, 0.58)' : theme.colors.textMuted)};
    font-size: ${({ $hud }) => ($hud ? '9px' : '11px')};
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const Track = styled.div<{ $disabled: boolean; $hud: boolean }>`
  position: relative;
  width: 100%;
  max-width: ${({ $hud }) => ($hud ? '172px' : '220px')};
  aspect-ratio: 1;
  justify-self: center;
  overflow: hidden;
  border: 1px solid
    ${({ theme, $hud }) => ($hud ? 'rgba(222, 236, 244, 0.32)' : theme.colors.borderStrong)};
  border-radius: ${({ theme }) => theme.radii.lg};
  background:
    linear-gradient(
      90deg,
      transparent 49.5%,
      ${({ theme, $hud }) => ($hud ? 'rgba(222, 236, 244, 0.18)' : theme.colors.border)} 49.5%,
      ${({ theme, $hud }) => ($hud ? 'rgba(222, 236, 244, 0.18)' : theme.colors.border)} 50.5%,
      transparent 50.5%
    ),
    linear-gradient(
      transparent 49.5%,
      ${({ theme, $hud }) => ($hud ? 'rgba(222, 236, 244, 0.18)' : theme.colors.border)} 49.5%,
      ${({ theme, $hud }) => ($hud ? 'rgba(222, 236, 244, 0.18)' : theme.colors.border)} 50.5%,
      transparent 50.5%
    ),
    radial-gradient(
      circle at center,
      ${({ theme, $hud }) => ($hud ? 'rgba(8, 24, 35, 0.4)' : theme.colors.surface)} 0 20%,
      ${({ theme, $hud }) => ($hud ? 'rgba(31, 62, 81, 0.66)' : theme.colors.surfaceSubtle)} 72%,
      ${({ theme, $hud }) => ($hud ? 'rgba(8, 24, 35, 0.8)' : theme.colors.surfaceRaised)} 100%
    );
  box-shadow: inset 0 0 0 1px
    ${({ theme, $hud }) => ($hud ? 'rgba(243, 247, 249, 0.08)' : theme.colors.surface)};
  cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'grab')};
  touch-action: none;
  user-select: none;

  &:active {
    cursor: ${({ $disabled }) => ($disabled ? 'not-allowed' : 'grabbing')};
  }

  @media (max-width: 460px) {
    max-width: ${({ $hud }) => ($hud ? '142px' : '220px')};
  }
`;

const TravelRing = styled.div<{ $hud: boolean }>`
  position: absolute;
  inset: 12%;
  border: 1px dashed
    ${({ theme, $hud }) => ($hud ? 'rgba(222, 236, 244, 0.3)' : theme.colors.borderStrong)};
  border-radius: 50%;
  pointer-events: none;
`;

const Knob = styled.div<{ $x: number; $y: number; $disabled: boolean; $hud: boolean }>`
  position: absolute;
  top: ${({ $y }) => `calc(50% + ${$y * JOYSTICK_TRAVEL_RATIO * 100}%)`};
  left: ${({ $x }) => `calc(50% + ${$x * JOYSTICK_TRAVEL_RATIO * 100}%)`};
  width: clamp(32px, 24%, 48px);
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border: 2px solid
    ${({ theme, $disabled, $hud }) =>
      $disabled
        ? $hud
          ? 'rgba(222, 236, 244, 0.34)'
          : theme.colors.borderStrong
        : theme.colors.accent};
  border-radius: 50%;
  background: ${({ theme, $disabled, $hud }) =>
    $disabled
      ? $hud
        ? 'rgba(243, 247, 249, 0.12)'
        : theme.colors.surfaceRaised
      : $hud
        ? 'rgba(23, 105, 170, 0.36)'
        : theme.colors.accentSubtle};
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

const KeyCap = styled.kbd<{
  $position: KeyDefinition['position'];
  $active: boolean;
  $hud: boolean;
}>`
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
    ${({ theme, $active, $hud }) =>
      $active
        ? theme.colors.accent
        : $hud
          ? 'rgba(222, 236, 244, 0.26)'
          : theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme, $active, $hud }) =>
    $active ? theme.colors.accent : $hud ? 'rgba(8, 24, 35, 0.72)' : theme.colors.surface};
  color: ${({ theme, $active, $hud }) =>
    $active
      ? theme.colors.textInverse
      : $hud
        ? 'rgba(243, 247, 249, 0.66)'
        : theme.colors.textMuted};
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

const Readouts = styled.div<{ $hud: boolean }>`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[1]};

  span {
    min-width: 0;
    padding: ${({ $hud }) => ($hud ? '3px 5px' : '5px 6px')};
    border-radius: ${({ theme }) => theme.radii.xs};
    background: ${({ theme, $hud }) =>
      $hud ? 'rgba(243, 247, 249, 0.08)' : theme.colors.surfaceSubtle};
    color: ${({ theme, $hud }) => ($hud ? 'rgba(243, 247, 249, 0.54)' : theme.colors.textMuted)};
    font-size: ${({ $hud }) => ($hud ? '9px' : '10px')};
    text-align: center;
  }

  output {
    display: block;
    overflow: hidden;
    margin-top: 2px;
    color: ${({ theme, $hud }) => ($hud ? theme.colors.textInverse : theme.colors.text)};
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 12px;
    font-weight: 800;
    text-overflow: ellipsis;
  }
`;

const CenterCommands = styled.div<{ $hud: boolean }>`
  grid-column: ${({ $hud }) => ($hud ? '2' : '1 / -1')};
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: ${({ $hud }) => ($hud ? '34px' : '38px')};
  align-self: end;

  @media (max-width: 460px) {
    grid-column: 1 / -1;
  }
`;

const CenterCommand = styled.button<{ $active: boolean; $hud: boolean; $compact: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[2]};
  width: ${({ $hud, $compact }) =>
    $hud ? ($compact ? 'min(154px, 100%)' : 'min(220px, 100%)') : '100%'};
  min-height: ${({ $hud }) => ($hud ? '34px' : '38px')};
  padding: 0 ${({ theme }) => theme.spacing[2]};
  border: 1px solid
    ${({ theme, $active, $hud }) =>
      $active ? theme.colors.accent : $hud ? 'rgba(222, 236, 244, 0.22)' : theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $active, $hud }) =>
    $active
      ? $hud
        ? 'rgba(23, 105, 170, 0.38)'
        : theme.colors.accentSubtle
      : $hud
        ? 'rgba(8, 24, 35, 0.78)'
        : theme.colors.surfaceRaised};
  color: ${({ theme, $hud }) => ($hud ? theme.colors.textInverse : theme.colors.text)};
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

  @media (max-width: 460px) {
    width: ${({ $hud }) => ($hud ? 'min(154px, 100%)' : '100%')};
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

function Stick({
  side,
  title,
  axes,
  position,
  disabled,
  activeKeys,
  onInputChange,
  hud,
}: StickProps) {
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
      $hud={hud}
      $side={side}
    >
      <StickHeader $hud={hud}>
        <strong>{title}</strong>
        <span>{axes}</span>
      </StickHeader>
      <Track
        ref={trackRef}
        data-testid={`${side}-stick-track`}
        aria-label={`${title}操纵区`}
        aria-disabled={disabled}
        $disabled={disabled}
        $hud={hud}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
      >
        <TravelRing $hud={hud} />
        {keys.map((key) => (
          <KeyCap
            key={key.code}
            aria-label={`${key.label} 键${activeKeys.has(key.code) ? '已按下' : '未按下'}`}
            $position={key.position}
            $active={activeKeys.has(key.code)}
            $hud={hud}
          >
            {key.label}
          </KeyCap>
        ))}
        <Knob aria-hidden $x={position.x} $y={position.y} $disabled={disabled} $hud={hud} />
      </Track>
      <Readouts $hud={hud}>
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
  variant = 'panel',
  centerAccessory,
}: VirtualFlightControlsProps) {
  const hud = variant === 'hud';
  return (
    <Controls $hud={hud} data-variant={variant}>
      <Stick
        side="left"
        title="左摇杆"
        axes="油门 · 偏航"
        position={leftStickPosition(input)}
        disabled={disabled}
        activeKeys={activeKeys}
        onInputChange={onInputChange}
        hud={hud}
      />
      <Stick
        side="right"
        title="右摇杆"
        axes="俯仰 · 横滚"
        position={rightStickPosition(input)}
        disabled={disabled}
        activeKeys={activeKeys}
        onInputChange={onInputChange}
        hud={hud}
      />
      <CenterCommands role="group" aria-label="中央控制" $hud={hud}>
        <CenterCommand
          type="button"
          disabled={disabled}
          $active={activeKeys.has('Space')}
          $hud={hud}
          $compact={Boolean(centerAccessory)}
          onClick={() => onInputChange({ roll: 0, pitch: 0, yaw: 0 })}
        >
          <kbd>Space</kbd>
          姿态回中
        </CenterCommand>
        {centerAccessory}
      </CenterCommands>
    </Controls>
  );
}
