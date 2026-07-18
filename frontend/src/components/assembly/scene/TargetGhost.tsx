import { useEffect } from 'react';
import { Html } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { escStations, motorStations } from '@/components/structure/scene/constants';
import type { AssemblyRenderItem, Vector3Tuple } from '../model';
import { addVectors } from '../model';
import { AssemblyPartGeometry } from './AssemblyPartGeometry';

function targetAnchor(item: AssemblyRenderItem): Vector3Tuple {
  if (!item.target.stationId) return [0, 0.85, 0];
  const stations = item.scene.primitive === 'esc-group' ? escStations : motorStations;
  const station = stations.find((candidate) => candidate.id === item.target.stationId);
  return station ? [station.position[0] * 0.2, 0.64, station.position[2] * 0.3] : [0, 0.85, 0];
}

export function TargetGhost({
  item,
  active,
  exploded,
  onSelect,
}: {
  item: AssemblyRenderItem;
  active: boolean;
  exploded: boolean;
  onSelect: (slotId: string) => void;
}) {
  useEffect(
    () => () => {
      document.body.style.cursor = 'auto';
    },
    []
  );

  const explodedOffset = addVectors(item.scene.explodedOffset, item.target.explodedOffset);
  const position = addVectors(item.scene.position, exploded ? explodedOffset : [0, 0.045, 0]);

  return (
    <group
      position={position}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        onSelect(item.target.slotId);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <AssemblyPartGeometry
        item={item}
        exploded={exploded}
        ghost={active ? 'active' : 'inactive'}
      />
      {active ? (
        <Html
          position={targetAnchor(item)}
          center
          distanceFactor={7.4}
          style={{ pointerEvents: 'none' }}
        >
          <span
            style={{
              display: 'inline-flex',
              padding: '5px 8px',
              border: '1px solid rgba(244, 207, 118, 0.82)',
              borderRadius: 6,
              background: 'rgba(8, 24, 35, 0.92)',
              color: '#ffe6a3',
              fontSize: 10,
              fontWeight: 720,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.24)',
            }}
          >
            {item.target.label}
          </span>
        </Html>
      ) : null}
    </group>
  );
}
