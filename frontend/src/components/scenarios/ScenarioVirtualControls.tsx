import { useRef, type PointerEvent } from 'react';
import styled from '@emotion/styled';
import {
  ArrowCounterClockwise,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
} from '@phosphor-icons/react';
import type { ScenarioInput } from './model';

const Controls = styled.div`
  display: grid;
  grid-template-columns: 150px minmax(132px, 150px);
  align-items: end;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};

  @media (max-width: 520px) {
    grid-template-columns: 132px 132px;
    gap: ${({ theme }) => theme.spacing[3]};
  }
`;

const Group = styled.div`
  min-width: 0;
  display: grid;
  justify-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const Label = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  font-weight: 700;
`;

const Stick = styled.div`
  position: relative;
  width: 132px;
  height: 132px;
  touch-action: none;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  box-shadow: inset 0 0 0 22px ${({ theme }) => theme.colors.surface};
`;

const Knob = styled.div<{ $x: number; $y: number }>`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 44px;
  height: 44px;
  transform: translate(
    calc(-50% + ${({ $x }) => $x * 38}px),
    calc(-50% + ${({ $y }) => $y * 38}px)
  );
  border: 2px solid ${({ theme }) => theme.colors.accent};
  border-radius: 50%;
  background: ${({ theme }) => theme.colors.accentSubtle};
  pointer-events: none;
`;

const Hint = styled.div`
  position: absolute;
  inset: 8px;
  color: ${({ theme }) => theme.colors.textSubtle};
  pointer-events: none;

  svg {
    position: absolute;
  }
  svg:nth-of-type(1) {
    top: 0;
    left: calc(50% - 8px);
  }
  svg:nth-of-type(2) {
    bottom: 0;
    left: calc(50% - 8px);
  }
  svg:nth-of-type(3) {
    left: 0;
    top: calc(50% - 8px);
  }
  svg:nth-of-type(4) {
    right: 0;
    top: calc(50% - 8px);
  }
`;

const TurnButtons = styled.div`
  width: 132px;
  height: 132px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: ${({ theme }) => theme.spacing[2]};
`;

const TurnButton = styled.button`
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;
  touch-action: none;

  &:active:not(:disabled) {
    background: ${({ theme }) => theme.colors.accentSubtle};
    color: ${({ theme }) => theme.colors.accent};
  }
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

export function ScenarioVirtualControls({
  input,
  disabled,
  onChange,
}: {
  input: ScenarioInput;
  disabled: boolean;
  onChange: (value: ScenarioInput) => void;
}) {
  const stickRef = useRef<HTMLDivElement>(null);

  const updateStick = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || !stickRef.current) return;
    const rect = stickRef.current.getBoundingClientRect();
    const x = Math.max(
      -1,
      Math.min(1, (event.clientX - rect.left - rect.width / 2) / (rect.width * 0.32))
    );
    const y = Math.max(
      -1,
      Math.min(1, (event.clientY - rect.top - rect.height / 2) / (rect.height * 0.32))
    );
    onChange({ ...input, strafe: x, forward: -y });
  };

  const releaseStick = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    onChange({ ...input, forward: 0, strafe: 0 });
  };

  const setYaw = (yaw: number) => onChange({ ...input, yaw });

  return (
    <Controls aria-label="页面虚拟控制器">
      <Group role="group" aria-label="移动摇杆" aria-disabled={disabled}>
        <Label>移动 · W A S D</Label>
        <Stick
          ref={stickRef}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            updateStick(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) updateStick(event);
          }}
          onPointerUp={releaseStick}
          onPointerCancel={releaseStick}
        >
          <Hint>
            <ArrowUp size={16} />
            <ArrowDown size={16} />
            <ArrowLeft size={16} />
            <ArrowRight size={16} />
          </Hint>
          <Knob $x={input.strafe} $y={-input.forward} />
        </Stick>
      </Group>
      <Group role="group" aria-label="转向控制" aria-disabled={disabled}>
        <Label>转向 · Q / E</Label>
        <TurnButtons>
          <TurnButton
            type="button"
            disabled={disabled}
            aria-label="向左转向"
            onPointerDown={() => setYaw(-1)}
            onPointerUp={() => setYaw(0)}
            onPointerCancel={() => setYaw(0)}
            onPointerLeave={() => setYaw(0)}
          >
            <ArrowCounterClockwise size={26} />
          </TurnButton>
          <TurnButton
            type="button"
            disabled={disabled}
            aria-label="向右转向"
            onPointerDown={() => setYaw(1)}
            onPointerUp={() => setYaw(0)}
            onPointerCancel={() => setYaw(0)}
            onPointerLeave={() => setYaw(0)}
          >
            <ArrowCounterClockwise size={26} style={{ transform: 'scaleX(-1)' }} />
          </TurnButton>
        </TurnButtons>
      </Group>
    </Controls>
  );
}
