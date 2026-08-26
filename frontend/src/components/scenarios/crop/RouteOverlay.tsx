import { Line } from '@react-three/drei';
import { OBSTACLES } from './params';
import type { CropRoute } from './route';
import type { CropState } from './state';

const circlePoints = (radius: number) =>
  Array.from({ length: 49 }, (_, index) => {
    const angle = (index / 48) * Math.PI * 2;
    return [Math.cos(angle) * radius, 0.1, Math.sin(angle) * radius] as [number, number, number];
  });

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
              [from.position.x, 0.14, from.position.z],
              [waypoint.position.x, 0.14, waypoint.position.z],
            ]}
            color={completed ? '#1fba73' : active ? '#ffb12b' : '#d7ecf4'}
            lineWidth={active ? 2.6 : 1.4}
            transparent
            opacity={completed ? 0.95 : 0.72}
          />
        );
      })}
      {route.waypoints[targetIndex] ? (
        <mesh
          position={[
            route.waypoints[targetIndex].position.x,
            0.22,
            route.waypoints[targetIndex].position.z,
          ]}
        >
          <sphereGeometry args={[0.22, 16, 10]} />
          <meshBasicMaterial color="#ffb12b" />
        </mesh>
      ) : null}
      {showSafety
        ? OBSTACLES.map((obstacle) => (
            <group
              key={`safety-${obstacle.x}-${obstacle.z}`}
              position={[obstacle.x, 0, obstacle.z]}
            >
              <Line points={circlePoints(obstacle.radius)} color="#ef5447" lineWidth={1.6} />
            </group>
          ))
        : null}
    </group>
  );
}
