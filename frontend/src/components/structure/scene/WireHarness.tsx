import { useMemo } from 'react';
import { CatmullRomCurve3, Vector3 } from 'three';
import type { StructureComponentDefinition, StructureViewMode } from '../model';
import {
  addVectors,
  escStations,
  materialColors,
  motorStations,
  type Vector3Tuple,
} from './constants';

type WireKind = 'power-red' | 'power-black' | 'phase-a' | 'phase-b' | 'phase-c' | 'signal';

interface WireRoute {
  id: string;
  kind: WireKind;
  points: Vector3Tuple[];
  systems: string[];
}

const wireStyles: Record<WireKind, { color: string; radius: number }> = {
  'power-red': { color: materialColors.wireRed, radius: 0.025 },
  'power-black': { color: materialColors.wireBlack, radius: 0.025 },
  'phase-a': { color: materialColors.wirePhaseA, radius: 0.014 },
  'phase-b': { color: materialColors.wirePhaseB, radius: 0.014 },
  'phase-c': { color: materialColors.wirePhaseC, radius: 0.014 },
  signal: { color: materialColors.wireSignal, radius: 0.009 },
};

function Wire({ route, opacity }: { route: WireRoute; opacity: number }) {
  const curve = useMemo(
    () =>
      new CatmullRomCurve3(
        route.points.map((point) => new Vector3(...point)),
        false,
        'catmullrom',
        0.45
      ),
    [route.points]
  );
  const style = wireStyles[route.kind];
  return (
    <mesh raycast={() => null} castShadow={opacity > 0.55}>
      <tubeGeometry args={[curve, 18, style.radius, 6, false]} />
      <meshStandardMaterial
        color={style.color}
        roughness={0.7}
        transparent
        opacity={opacity}
        depthWrite={opacity > 0.5}
      />
    </mesh>
  );
}

function offsetFor(
  component: StructureComponentDefinition,
  viewMode: StructureViewMode
): Vector3Tuple {
  return viewMode === 'exploded' ? component.scene.explodedOffset : [0, 0, 0];
}

function origin(
  component: StructureComponentDefinition,
  viewMode: StructureViewMode
): Vector3Tuple {
  return addVectors(component.scene.position, offsetFor(component, viewMode));
}

function routeBetween(
  id: string,
  kind: WireKind,
  from: Vector3Tuple,
  to: Vector3Tuple,
  systems: string[],
  lift = 0.12
): WireRoute {
  return {
    id,
    kind,
    systems,
    points: [
      from,
      [(from[0] + to[0]) / 2, Math.max(from[1], to[1]) + lift, (from[2] + to[2]) / 2],
      to,
    ],
  };
}

function buildRoutes(
  components: StructureComponentDefinition[],
  viewMode: StructureViewMode
): WireRoute[] {
  const byId = new Map(components.map((component) => [component.id, component]));
  const battery = byId.get('battery');
  const pdb = byId.get('power-distribution');
  const powerModule = byId.get('power-module');
  const controller = byId.get('flight-controller');
  const gps = byId.get('gps-compass');
  const receiver = byId.get('receiver');
  const telemetry = byId.get('telemetry-radio');
  const esc = byId.get('esc-group');
  const motor = byId.get('motor-group');
  if (
    !battery ||
    !pdb ||
    !powerModule ||
    !controller ||
    !gps ||
    !receiver ||
    !telemetry ||
    !esc ||
    !motor
  )
    return [];

  const routes: WireRoute[] = [];
  const batteryOrigin = origin(battery, viewMode);
  const pdbOrigin = origin(pdb, viewMode);
  const powerOrigin = origin(powerModule, viewMode);
  const controllerOrigin = origin(controller, viewMode);
  routes.push(
    routeBetween(
      'battery-positive',
      'power-red',
      addVectors(batteryOrigin, [0.36, 0.08, -0.18]),
      addVectors(pdbOrigin, [0.18, 0.04, 0]),
      ['power']
    )
  );
  routes.push(
    routeBetween(
      'battery-negative',
      'power-black',
      addVectors(batteryOrigin, [0.28, 0.02, -0.24]),
      addVectors(pdbOrigin, [-0.18, 0.03, 0]),
      ['power']
    )
  );
  routes.push(
    routeBetween(
      'power-module-feed',
      'power-red',
      addVectors(pdbOrigin, [-0.12, 0.04, 0.1]),
      powerOrigin,
      ['power', 'control']
    )
  );
  routes.push(
    routeBetween(
      'power-module-signal',
      'signal',
      powerOrigin,
      addVectors(controllerOrigin, [-0.2, 0.04, 0.18]),
      ['power', 'control']
    )
  );

  escStations.forEach((station, index) => {
    const escOrigin = addVectors(origin(esc, viewMode), station.position);
    const motorOrigin = addVectors(origin(motor, viewMode), motorStations[index].position);
    routes.push(
      routeBetween(
        `pdb-esc-red-${station.id}`,
        'power-red',
        pdbOrigin,
        addVectors(escOrigin, [0.04, 0.02, 0.04]),
        ['power', 'propulsion'],
        0.035
      )
    );
    routes.push(
      routeBetween(
        `pdb-esc-black-${station.id}`,
        'power-black',
        addVectors(pdbOrigin, [0, -0.02, 0]),
        addVectors(escOrigin, [-0.04, 0, -0.04]),
        ['power', 'propulsion'],
        0.025
      )
    );
    (['phase-a', 'phase-b', 'phase-c'] as WireKind[]).forEach((kind, phaseIndex) => {
      const spread = (phaseIndex - 1) * 0.035;
      routes.push(
        routeBetween(
          `${kind}-${station.id}`,
          kind,
          addVectors(escOrigin, [spread, 0.08, -spread]),
          addVectors(motorOrigin, [spread, -0.04, -spread]),
          ['propulsion'],
          0.04
        )
      );
    });
    routes.push(
      routeBetween(
        `control-${station.id}`,
        'signal',
        addVectors(controllerOrigin, [0, -0.02, 0]),
        addVectors(escOrigin, [0, 0.05, 0]),
        ['control', 'propulsion'],
        0.07
      )
    );
  });

  routes.push(
    routeBetween(
      'gps-signal',
      'signal',
      origin(gps, viewMode),
      addVectors(controllerOrigin, [0, 0.08, -0.2]),
      ['navigation', 'control'],
      0.22
    )
  );
  routes.push(
    routeBetween(
      'receiver-signal',
      'signal',
      origin(receiver, viewMode),
      addVectors(controllerOrigin, [0.28, 0.03, 0.12]),
      ['communication', 'control'],
      0.14
    )
  );
  routes.push(
    routeBetween(
      'telemetry-signal',
      'signal',
      origin(telemetry, viewMode),
      addVectors(controllerOrigin, [-0.28, 0.03, -0.08]),
      ['communication', 'control'],
      0.14
    )
  );
  return routes;
}

export function WireHarness({
  components,
  viewMode,
  selectedSystemId,
}: {
  components: StructureComponentDefinition[];
  viewMode: StructureViewMode;
  selectedSystemId: string | null;
}) {
  const routes = useMemo(() => buildRoutes(components, viewMode), [components, viewMode]);
  return (
    <group>
      {routes.map((route) => {
        const opacity =
          viewMode === 'assembled'
            ? 0.24
            : selectedSystemId
              ? route.systems.includes(selectedSystemId)
                ? 0.92
                : 0.1
              : 0.46;
        return <Wire key={route.id} route={route} opacity={opacity} />;
      })}
    </group>
  );
}
