import type { AssemblyRenderItem } from '../model';
import { InstalledPart } from './InstalledPart';
import { TargetGhost } from './TargetGhost';

export function AssemblyModel({
  installed,
  pending,
  currentStepId,
  activeSlotId,
  exploded,
  animatingTargetId,
  onSelectSlot,
}: {
  installed: AssemblyRenderItem[];
  pending: AssemblyRenderItem[];
  currentStepId: string | null;
  activeSlotId: string | null;
  exploded: boolean;
  animatingTargetId: string | null;
  onSelectSlot: (slotId: string) => void;
}) {
  return (
    <group rotation={[0, -0.22, 0]} scale={exploded ? 0.88 : 1.04}>
      {installed.map((item) => (
        <InstalledPart
          key={item.id}
          item={item}
          animate={animatingTargetId === item.id}
          exploded={exploded}
        />
      ))}
      {pending.map((item) => (
        <TargetGhost
          key={item.id}
          item={item}
          active={
            item.scene.stepId === currentStepId &&
            (!activeSlotId || item.target.slotId === activeSlotId)
          }
          exploded={exploded}
          onSelect={onSelectSlot}
        />
      ))}
      <mesh position={[0, 0.05, -2.16]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <coneGeometry args={[0.12, 0.34, 3]} />
        <meshStandardMaterial color="#f4cf76" emissive="#f4cf76" emissiveIntensity={0.2} />
      </mesh>
    </group>
  );
}
