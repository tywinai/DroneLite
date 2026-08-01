import type { ThreeEvent } from '@react-three/fiber';
import type { StructureComponentDefinition, StructureViewMode } from '../model';
import { ModelLabels } from './ModelLabels';
import { PartRenderer } from './parts';
import { WireHarness } from './WireHarness';

export function QuadXTeachingModel({
  components,
  selectedComponentId,
  selectedSystemId,
  viewMode,
  onSelect,
}: {
  components: StructureComponentDefinition[];
  selectedComponentId: string;
  selectedSystemId: string | null;
  viewMode: StructureViewMode;
  onSelect: (id: string, anchor?: { x: number; y: number }) => void;
}) {
  const selectedComponent = components.find((component) => component.id === selectedComponentId) ?? components[0];
  const relatedIds = new Set([selectedComponent.id, ...selectedComponent.relatedComponentIds]);
  return (
    <group rotation={[0, -0.22, 0]} scale={viewMode === 'exploded' ? 0.84 : 1.08}>
      {components.map((component) => {
        const selected = component.id === selectedComponent.id;
        const systemDimmed = Boolean(selectedSystemId && component.systemId !== selectedSystemId);
        const contextDimmed = !selectedSystemId && !relatedIds.has(component.id);
        const offset = viewMode === 'exploded' ? component.scene.explodedOffset : [0, 0, 0];
        const position = component.scene.position.map((value, index) => value + offset[index]) as [number, number, number];
        return (
          <group
            key={component.id}
            position={position}
            scale={component.scene.scale}
            onClick={(event: ThreeEvent<MouseEvent>) => {
              event.stopPropagation();
              onSelect(component.id, { x: event.nativeEvent.clientX, y: event.nativeEvent.clientY });
            }}
          >
            <PartRenderer
              primitive={component.scene.primitive}
              color={component.scene.color}
              selected={selected}
              dimmed={systemDimmed ? 'system' : contextDimmed ? 'context' : false}
            />
          </group>
        );
      })}
      <WireHarness components={components} viewMode={viewMode} selectedSystemId={selectedSystemId} />
      <ModelLabels selectedComponent={selectedComponent} viewMode={viewMode} />
    </group>
  );
}
