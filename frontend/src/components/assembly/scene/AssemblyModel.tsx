import type { AssemblyRenderItem, Vector3Tuple } from '../model';
import { AssemblyWireHarness } from './AssemblyWireHarness';
import { InstalledPart } from './InstalledPart';
import { TargetGhost } from './TargetGhost';
import type { AssemblyWireBundle } from './workbenchLayout';

export function AssemblyModel({
  installed,
  pending,
  currentStepId,
  activeSlotId,
  exploded,
  animatingTargetId,
  onSelectSlot,
  wireBundles = [],
  pluggedWireIds,
  onWireDragChange,
  onPlugWire,
}: {
  installed: AssemblyRenderItem[];
  pending: AssemblyRenderItem[];
  currentStepId: string | null;
  activeSlotId: string | null;
  exploded: boolean;
  animatingTargetId: string | null;
  onSelectSlot: (slotId: string) => void;
  wireBundles?: AssemblyWireBundle[];
  pluggedWireIds?: ReadonlySet<string>;
  onWireDragChange?: (dragging: boolean) => void;
  onPlugWire?: (wireId: string, worldPos: Vector3Tuple) => void;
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
      {wireBundles.length > 0 && pluggedWireIds && onWireDragChange && onPlugWire ? (
        <AssemblyWireHarness
          bundles={wireBundles}
          pluggedWireIds={pluggedWireIds}
          exploded={exploded}
          onDragChange={onWireDragChange}
          onPlugged={onPlugWire}
        />
      ) : null}
      <mesh position={[0, 0.05, -2.16]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <coneGeometry args={[0.12, 0.34, 3]} />
        <meshStandardMaterial color="#f4cf76" emissive="#f4cf76" emissiveIntensity={0.2} />
      </mesh>
    </group>
  );
}
