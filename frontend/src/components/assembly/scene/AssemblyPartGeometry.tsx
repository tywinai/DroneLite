import { PartRenderer } from '@/components/structure/scene/parts';
import type { EngineeringGhostMode } from '@/components/structure/scene/materials';
import type { AssemblyRenderItem } from '../model';

export function AssemblyPartGeometry({
  item,
  exploded,
  ghost = false,
}: {
  item: AssemblyRenderItem;
  exploded: boolean;
  ghost?: EngineeringGhostMode;
}) {
  const { scene, target } = item;
  const selected = ghost === 'active';
  return (
    <>
      <group scale={scene.scale}>
        <PartRenderer
          primitive={scene.primitive}
          stationId={target.stationId}
          color={scene.color}
          selected={selected}
          dimmed={false}
          ghost={ghost}
          cleanRender
        />
      </group>
      {target.stationId && scene.targetCompanion ? (
        <group
          position={exploded ? scene.targetCompanion.explodedOffset : [0, 0, 0]}
          scale={scene.scale}
        >
          <PartRenderer
            primitive={scene.targetCompanion.primitive}
            stationId={target.stationId}
            color={scene.targetCompanion.color}
            selected={selected}
            dimmed={false}
            ghost={ghost}
            cleanRender
          />
        </group>
      ) : null}
      {!target.stationId
        ? scene.companions?.map((companion) => (
            <group
              key={companion.primitive}
              position={
                exploded
                  ? (companion.position.map(
                      (value, index) => value + companion.explodedOffset[index]
                    ) as [number, number, number])
                  : companion.position
              }
              scale={companion.scale}
            >
              <PartRenderer
                primitive={companion.primitive}
                color={companion.color}
                selected={selected}
                dimmed={false}
                ghost={ghost}
                cleanRender
              />
            </group>
          ))
        : null}
    </>
  );
}
