import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import type { Group } from 'three';
import { OBSTACLES } from './params';
import type { CropRoute } from './route';
import type { CropState } from './state';

const circlePoints = (radius: number) =>
  Array.from({ length: 57 }, (_, index) => {
    const angle = (index / 56) * Math.PI * 2;
    return [Math.cos(angle) * radius, 0.12, Math.sin(angle) * radius] as [number, number, number];
  });

function WaypointBeacon({ x, z }: { x: number; z: number }) {
  const diamondRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (diamondRef.current) {
      diamondRef.current.rotation.y = t * 1.8;
      diamondRef.current.position.y = 0.62 + Math.sin(t * 3.4) * 0.09;
    }
  });

  return (
    <group position={[x, 0, z]}>
      {/* Ground target halo rings */}
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.24, 0.34, 32]} />
        <meshBasicMaterial color="#ffb42e" transparent opacity={0.85} />
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.47, 32]} />
        <meshBasicMaterial color="#ffe299" transparent opacity={0.5} />
      </mesh>
      {/* Subtle vertical holographic beam */}
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.025, 0.08, 0.85, 16, 1, true]} />
        <meshBasicMaterial color="#ffc44d" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {/* Floating rotating waypoint diamond */}
      <group ref={diamondRef} position={[0, 0.62, 0]}>
        <mesh>
          <octahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial
            color="#ffba33"
            emissive="#ff9f1a"
            emissiveIntensity={0.85}
            roughness={0.25}
          />
        </mesh>
      </group>
    </group>
  );
}

export function RouteOverlay({
  route,
  state,
  showSafety = true,
}: {
  route: CropRoute;
  state: CropState;
  showSafety?: boolean;
}) {
  const targetIndex = Math.min(state.working.waypointIndex, route.waypoints.length - 1);
  const activeWaypoint = route.waypoints[targetIndex];
  return (
    <group>
      {route.waypoints.slice(1).map((waypoint, index) => {
        const from = route.waypoints[index];
        const completed = waypoint.index < targetIndex;
        const active = waypoint.index === targetIndex;
        return (
          <Line
            key={`route-${waypoint.index}`}
            points={[
              [from.position.x, 0.24, from.position.z],
              [waypoint.position.x, 0.24, waypoint.position.z],
            ]}
            color={completed ? '#28d483' : active ? '#ffb42e' : '#e0f2f8'}
            lineWidth={active ? 2.8 : 1.5}
            transparent
            opacity={completed ? 0.95 : 0.76}
          />
        );
      })}
      {activeWaypoint ? (
        <WaypointBeacon x={activeWaypoint.position.x} z={activeWaypoint.position.z} />
      ) : null}
      {showSafety
        ? OBSTACLES.map((obstacle) => (
            <group
              key={`safety-${obstacle.x}-${obstacle.z}`}
              position={[obstacle.x, 0, obstacle.z]}
            >
              <Line points={circlePoints(obstacle.radius)} color="#ef5447" lineWidth={1.8} />
            </group>
          ))
        : null}
    </group>
  );
}
