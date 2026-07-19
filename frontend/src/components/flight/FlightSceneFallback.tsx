import styled from '@emotion/styled';
import type { FlightTrainingContent, FlightCameraMode, Vector3Tuple } from './model';
import type { FlightState } from './simulation';

const Scene = styled.div`
  position: relative;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  height: 100%;
  min-height: 620px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.md};
  background: linear-gradient(180deg, #14354d 0%, #5f91a9 55%, #66865d 55%, #33543b 100%);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 600px;
  }
`;
const Horizon = styled.div`
  position: absolute;
  inset: 55% 0 auto;
  border-top: 1px solid rgba(255, 255, 255, 0.45);
`;
const Target = styled.div<{ $radius: number }>`
  position: absolute;
  left: 50%;
  bottom: 12%;
  width: ${({ $radius }) => `${$radius}px`};
  height: ${({ $radius }) => `${$radius}px`};
  border: 3px solid rgba(244, 207, 118, 0.9);
  border-radius: 50%;
  transform: translateX(-50%) rotateX(58deg);
`;
const Drone = styled.div<{ $x: number; $y: number; $yaw: number; $roll: number }>`
  position: absolute;
  left: ${({ $x }) => `${50 + $x * 4}%`};
  bottom: ${({ $y }) => `${18 + $y * 14}%`};
  width: 92px;
  height: 92px;
  transform: translate(-50%, 50%) rotate(${({ $yaw, $roll }) => $yaw + $roll * 0.35}deg);
  transition:
    left 90ms linear,
    bottom 90ms linear,
    transform 90ms linear;
  &::before,
  &::after {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 88px;
    height: 8px;
    border-radius: 999px;
    background: #d8e5eb;
    content: '';
  }
  &::before {
    transform: translate(-50%, -50%) rotate(45deg);
  }
  &::after {
    transform: translate(-50%, -50%) rotate(-45deg);
  }
`;
const Core = styled.div`
  position: absolute;
  inset: 31px;
  z-index: 2;
  border-radius: 8px;
  background: #2e79b7;
  color: white;
  display: grid;
  place-items: center;
  font-weight: 800;
`;
const Notice = styled.div`
  position: absolute;
  top: 168px;
  right: 12px;
  bottom: auto;
  max-width: min(320px, calc(100% - 260px));
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(8, 24, 35, 0.78);
  color: #eef6fa;
  font-size: 11px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    display: none;
  }
`;

export function FlightSceneFallback({
  state,
  cameraMode,
  content,
}: {
  state: FlightState;
  cameraMode: FlightCameraMode;
  content: FlightTrainingContent;
  trail: Vector3Tuple[];
}) {
  return (
    <Scene aria-label="Quad X 飞行训练替代视图">
      <Horizon />
      <Target $radius={content.training.landingRadius * 90} />
      <Drone
        $x={state.position[0]}
        $y={state.position[1]}
        $yaw={(state.yaw * 180) / Math.PI}
        $roll={(state.roll * 180) / Math.PI}
      >
        <Core>↑</Core>
      </Drone>
      <Notice>
        替代视图 · {cameraMode} · ALT {state.position[1].toFixed(1)} m
      </Notice>
    </Scene>
  );
}
