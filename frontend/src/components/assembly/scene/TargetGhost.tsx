import { useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Mesh } from 'three';
import type { AssemblyScenePart, Vector3Tuple } from '../model';
import { addVectors } from '../model';

export function TargetGhost({
  scene,
  active,
  exploded,
  onSelect,
}: {
  scene: AssemblyScenePart;
  active: boolean;
  exploded: boolean;
  onSelect: (slotId: string) => void;
}) {
  const mesh = useRef<Mesh>(null);
  const offset: Vector3Tuple = exploded ? scene.explodedOffset : [0, 0.08, 0];
  const position = addVectors(scene.position, offset);

  useFrame(({ clock }) => {
    if (!mesh.current || !active) return;
    const pulse = 0.28 + Math.sin(clock.elapsedTime * 3.2) * 0.12;
    const material = mesh.current.material;
    if (!Array.isArray(material) && 'opacity' in material) {
      material.opacity = pulse;
    }
  });

  const size: Vector3Tuple = [
    Math.max(0.28, scene.scale[0] * (scene.primitive.includes('group') ? 1.1 : 0.9)),
    Math.max(0.12, scene.scale[1] * 1.4),
    Math.max(0.28, scene.scale[2] * (scene.primitive.includes('group') ? 1.1 : 0.9)),
  ];

  return (
    <mesh
      ref={mesh}
      position={position}
      scale={size}
      onClick={(event: ThreeEvent<MouseEvent>) => {
        event.stopPropagation();
        onSelect(scene.slotIds[0]);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        color={active ? '#f4cf76' : '#72b5da'}
        transparent
        opacity={active ? 0.38 : 0.16}
        emissive={active ? '#f4cf76' : '#3d7ea3'}
        emissiveIntensity={active ? 0.55 : 0.18}
        depthWrite={false}
        wireframe={!active}
      />
    </mesh>
  );
}
