import type { AssemblyScenePart } from '../model';
import { InstalledPart } from './InstalledPart';
import { TargetGhost } from './TargetGhost';

export function AssemblyModel({
  installed,
  pending,
  currentStepId,
  exploded,
  animatingStepId,
  onSelectSlot,
}: {
  installed: AssemblyScenePart[];
  pending: AssemblyScenePart[];
  currentStepId: string | null;
  exploded: boolean;
  animatingStepId: string | null;
  onSelectSlot: (slotId: string) => void;
}) {
  return (
    <group rotation={[0, -0.22, 0]} scale={exploded ? 0.9 : 1.05}>
      {installed.map((scene) => (
        <InstalledPart
          key={scene.stepId}
          scene={scene}
          animate={animatingStepId === scene.stepId}
          exploded={exploded}
        />
      ))}
      {pending.map((scene) => (
        <TargetGhost
          key={scene.stepId}
          scene={scene}
          active={scene.stepId === currentStepId}
          exploded={exploded}
          onSelect={onSelectSlot}
        />
      ))}
    </group>
  );
}
