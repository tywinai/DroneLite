import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Group } from 'three';
import { PartRenderer } from '@/components/structure/scene/parts';
import type { AssemblyScenePart, Vector3Tuple } from '../model';
import { addVectors } from '../model';

export function InstalledPart({
  scene,
  animate,
  exploded,
}: {
  scene: AssemblyScenePart;
  animate: boolean;
  exploded: boolean;
}) {
  const group = useRef<Group>(null);
  const { invalidate } = useThree();
  const finalPosition = useMemo(
    () => addVectors(scene.position, exploded ? scene.explodedOffset : [0, 0, 0]),
    [exploded, scene.explodedOffset, scene.position]
  );
  const startPosition = useMemo(
    () => addVectors(scene.position, scene.explodedOffset),
    [scene.explodedOffset, scene.position]
  );
  const progress = useRef(animate ? 0 : 1);
  const settled = useRef(!animate);

  useEffect(() => {
    progress.current = animate ? 0 : 1;
    settled.current = !animate;
    invalidate();
  }, [animate, invalidate, scene.stepId]);

  useFrame((_, delta) => {
    if (!group.current || settled.current) return;
    progress.current = Math.min(1, progress.current + delta * 2.4);
    const t = 1 - (1 - progress.current) ** 3;
    const next: Vector3Tuple = [
      startPosition[0] + (finalPosition[0] - startPosition[0]) * t,
      startPosition[1] + (finalPosition[1] - startPosition[1]) * t,
      startPosition[2] + (finalPosition[2] - startPosition[2]) * t,
    ];
    group.current.position.set(...next);
    invalidate();
    if (progress.current >= 1) settled.current = true;
  });

  return (
    <group ref={group} position={animate ? startPosition : finalPosition} scale={scene.scale}>
      <PartRenderer primitive={scene.primitive} color={scene.color} selected={false} dimmed={false} />
    </group>
  );
}
