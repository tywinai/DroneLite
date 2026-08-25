import { CROP_DRONE_MODEL } from './cropModelConfig';
import { effectiveSwath, type FlowLevel } from './params';
import type { CropState } from './state';

const FLOW_OPACITY: Record<FlowLevel, number> = {
  low: 0.22,
  medium: 0.34,
  high: 0.48,
};

export function SprayVisual({ state }: { state: CropState }) {
  if (!state.sprayOn) return null;
  const opacity = FLOW_OPACITY[state.params.flowLevel];
  const fallHeight = Math.max(0.2, state.altitude + 0.12);
  const swath = effectiveSwath(state.params);
  const model = CROP_DRONE_MODEL;

  return (
    <group
      position={[state.drone.position.x, 0, state.drone.position.z]}
      rotation={[0, state.drone.heading, 0]}
    >
      {[-model.nozzleOffset, model.nozzleOffset].map((x) => (
        <mesh key={x} position={[x, fallHeight / 2, 0]}>
          <coneGeometry args={[swath * 0.28, fallHeight, 24, 1, true]} />
          <meshBasicMaterial color="#bfefff" transparent opacity={opacity} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[swath, 0.62]} />
        <meshBasicMaterial
          color="#73d7ec"
          transparent
          opacity={Math.min(0.48, opacity + 0.06)}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
