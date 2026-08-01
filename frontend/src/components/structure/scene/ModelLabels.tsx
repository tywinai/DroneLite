import { Html, Line } from '@react-three/drei';
import type { ReactNode } from 'react';
import type { StructureComponentDefinition, StructureViewMode } from '../model';
import { addVectors, materialColors, motorStations, type Vector3Tuple } from './constants';

function Label({ position, children, accent = false }: { position: Vector3Tuple; children: ReactNode; accent?: boolean }) {
  return (
    <Html position={position} center distanceFactor={8} zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
      <span style={{
        display: 'inline-flex',
        padding: '4px 7px',
        border: `1px solid ${accent ? 'rgba(244,207,118,.82)' : 'rgba(194,219,232,.28)'}`,
        borderRadius: 6,
        background: 'rgba(8,24,35,.88)',
        color: accent ? '#ffe6a3' : '#f1f7fa',
        fontSize: 10,
        fontWeight: 720,
        whiteSpace: 'nowrap',
        boxShadow: '0 4px 14px rgba(0,0,0,.22)',
      }}>{children}</span>
    </Html>
  );
}

function offsetFor(component: StructureComponentDefinition, viewMode: StructureViewMode): Vector3Tuple {
  return viewMode === 'exploded' ? component.scene.explodedOffset : [0, 0, 0];
}

function DirectionArc({ position, clockwise }: { position: Vector3Tuple; clockwise: boolean }) {
  const start = clockwise ? 0.22 : Math.PI * 1.78;
  const direction = clockwise ? 1 : -1;
  const points = Array.from({ length: 18 }, (_, index) => {
    const angle = start + direction * index * (Math.PI * 1.42 / 17);
    return [position[0] + Math.cos(angle) * 0.48, position[1], position[2] + Math.sin(angle) * 0.48] as Vector3Tuple;
  });
  return <Line points={points} color={clockwise ? '#f1b85a' : '#76c6e5'} lineWidth={1.2} transparent opacity={0.78} raycast={() => null} />;
}

export function ModelLabels({
  selectedComponent,
  viewMode,
}: {
  selectedComponent: StructureComponentDefinition;
  viewMode: StructureViewMode;
}) {
  const selectedOrigin = addVectors(selectedComponent.scene.position, offsetFor(selectedComponent, viewMode));
  const selectedAnchor = addVectors(selectedOrigin, [0, 0.86, 0]);
  const motorLabelFactor = viewMode === 'exploded' ? 0.68 : 0.88;
  const showMotorTeaching =
    selectedComponent.scene.primitive === 'motor-group' ||
    selectedComponent.scene.primitive === 'propeller-group';
  return (
    <group>
      <Line points={[[0, 0.1, -2.05], [0, 0.1, -2.48]]} color={materialColors.highlight} lineWidth={2} raycast={() => null} />
      <mesh position={[0, 0.1, -2.56]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.14, 0.42, 3]} />
        <meshStandardMaterial color={materialColors.highlight} emissive={materialColors.highlight} emissiveIntensity={0.2} />
      </mesh>
      <Label position={[0, 0.45, -2.46]} accent>机头 · FRONT</Label>

      {showMotorTeaching
        ? motorStations.map((station) => (
            <group key={station.id}>
              <DirectionArc position={[station.position[0], 0.48, station.position[2]]} clockwise={station.rotation === 'CW'} />
              <Label position={[station.position[0] * motorLabelFactor, 0.82, station.position[2] * motorLabelFactor]}>
                {station.id} · {station.rotation}
              </Label>
            </group>
          ))
        : null}

      <Line points={[selectedOrigin, selectedAnchor]} color={materialColors.highlight} lineWidth={1.5} raycast={() => null} />
      <Label position={selectedAnchor} accent>{selectedComponent.name}</Label>
    </group>
  );
}
