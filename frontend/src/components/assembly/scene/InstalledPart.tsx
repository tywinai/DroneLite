import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Group } from 'three';
import type { AssemblyRenderItem, Vector3Tuple } from '../model';
import { addVectors } from '../model';
import { AssemblyPartGeometry } from './AssemblyPartGeometry';

function itemOffset(item: AssemblyRenderItem): Vector3Tuple {
  return addVectors(item.scene.explodedOffset, item.target.explodedOffset);
}

export function InstalledPart({
  item,
  animate,
  exploded,
}: {
  item: AssemblyRenderItem;
  animate: boolean;
  exploded: boolean;
}) {
  const group = useRef<Group>(null);
  const { invalidate } = useThree();
  const explodedPosition = useMemo(() => addVectors(item.scene.position, itemOffset(item)), [item]);
  const finalPosition = exploded ? explodedPosition : item.scene.position;
  const animationStart = exploded ? addVectors(explodedPosition, [0, 0.48, 0]) : explodedPosition;
  const progress = useRef(animate ? 0 : 1);
  const settled = useRef(!animate);

  useEffect(() => {
    progress.current = animate ? 0 : 1;
    settled.current = !animate;
    invalidate();
  }, [animate, invalidate, item.id]);

  useFrame((_, delta) => {
    if (!group.current || settled.current) return;
    progress.current = Math.min(1, progress.current + delta * 2.4);
    const t = 1 - (1 - progress.current) ** 3;
    const next: Vector3Tuple = [
      animationStart[0] + (finalPosition[0] - animationStart[0]) * t,
      animationStart[1] + (finalPosition[1] - animationStart[1]) * t,
      animationStart[2] + (finalPosition[2] - animationStart[2]) * t,
    ];
    group.current.position.set(...next);
    invalidate();
    if (progress.current >= 1) settled.current = true;
  });

  return (
    <group ref={group} position={animate ? animationStart : finalPosition}>
      <AssemblyPartGeometry item={item} exploded={exploded} />
    </group>
  );
}
