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
  showBoots?: boolean;
}

const wireStyles: Record<WireKind, { color: string; radius: number }> = {
  'power-red': { color: materialColors.wireRed, radius: 0.024 },
  'power-black': { color: materialColors.wireBlack, radius: 0.024 },
  'phase-a': { color: materialColors.wirePhaseA, radius: 0.015 },
  'phase-b': { color: materialColors.wirePhaseB, radius: 0.015 },
  'phase-c': { color: materialColors.wirePhaseC, radius: 0.015 },
  signal: { color: materialColors.wireSignal, radius: 0.01 },
};

function Wire({ route, opacity }: { route: WireRoute; opacity: number }) {
  const curve = useMemo(
    () =>
      new CatmullRomCurve3(
        route.points.map((point) => new Vector3(...point)),
        false,
        'catmullrom',
        0.35
      ),
    [route.points]
  );
  const style = wireStyles[route.kind];
  const first = route.points[0];
  const last = route.points[route.points.length - 1];

  return (
    <group>
      <mesh raycast={() => null} castShadow={opacity > 0.55}>
        <tubeGeometry args={[curve, 28, style.radius, 10, false]} />
        <meshStandardMaterial
          color={style.color}
          roughness={0.46}
          metalness={0.08}
          transparent={opacity < 0.99}
          opacity={opacity}
          depthWrite={opacity > 0.5}
        />
      </mesh>
      {route.showBoots && opacity > 0.35 ? (
        <>
          <mesh position={first} raycast={() => null}>
            <sphereGeometry args={[style.radius * 1.45, 10, 8]} />
            <meshStandardMaterial color="#182127" roughness={0.6} transparent opacity={opacity} />
          </mesh>
          <mesh position={last} raycast={() => null}>
            <sphereGeometry args={[style.radius * 1.45, 10, 8]} />
            <meshStandardMaterial color="#182127" roughness={0.6} transparent opacity={opacity} />
          </mesh>
        </>
      ) : null}
    </group>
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
  const exploded = viewMode === 'exploded';

  // Main battery XT60 leads looping cleanly into PDB input pads
  routes.push({
    id: 'battery-positive',
    kind: 'power-red',
    systems: ['power'],
    showBoots: true,
    points: [
      addVectors(batteryOrigin, [0.31, 0.14, -0.05]),
      addVectors(batteryOrigin, [0.38, 0.02, -0.26]),
      addVectors(pdbOrigin, [0.28, 0.02, -0.14]),
      addVectors(pdbOrigin, [0.18, 0.03, 0]),
    ],
  });
  routes.push({
    id: 'battery-negative',
    kind: 'power-black',
    systems: ['power'],
    showBoots: true,
    points: [
      addVectors(batteryOrigin, [0.25, 0.14, -0.05]),
      addVectors(batteryOrigin, [0.16, 0.0, -0.28]),
      addVectors(pdbOrigin, [-0.14, 0.01, -0.18]),
      addVectors(pdbOrigin, [-0.18, 0.03, 0]),
    ],
  });

  // PDB -> Power Module -> Flight Controller POWER1
  routes.push({
    id: 'power-module-feed',
    kind: 'power-red',
    systems: ['power', 'control'],
    showBoots: true,
    points: [
      addVectors(pdbOrigin, [-0.22, 0.03, 0.14]),
      addVectors(pdbOrigin, [-0.52, 0.01, 0.24]),
      addVectors(powerOrigin, [-0.28, 0.08, 0]),
    ],
  });
  routes.push({
    id: 'power-module-signal',
    kind: 'signal',
    systems: ['power', 'control'],
    showBoots: true,
    points: [
      addVectors(powerOrigin, [0.06, 0.08, 0]),
      addVectors(powerOrigin, [0.16, 0.09, -0.22]),
      addVectors(controllerOrigin, [-0.16, 0.07, -0.24]),
    ],
  });

  // Arm-following ESC power, 3-phase motor, and PWM signal harnesses
  escStations.forEach((station, index) => {
    const escOrigin = addVectors(origin(esc, viewMode), station.position);
    const motorOrigin = addVectors(origin(motor, viewMode), motorStations[index].position);
    const dirX = Math.sign(station.position[0]);
    const dirZ = Math.sign(station.position[2]);
    // Perpendicular unit vector in XZ plane for neat side-by-side cable dressing
    const perpX = -dirZ * 0.707;
    const perpZ = dirX * 0.707;
    const armMidY = exploded ? (pdbOrigin[1] + escOrigin[1]) / 2 : -0.025;

    routes.push({
      id: `pdb-esc-red-${station.id}`,
      kind: 'power-red',
      systems: ['power', 'propulsion'],
      showBoots: true,
      points: [
        addVectors(pdbOrigin, [dirX * 0.24 + perpX * 0.05, 0.03, dirZ * 0.24 + perpZ * 0.05]),
        [
          (pdbOrigin[0] + escOrigin[0]) * 0.5 + perpX * 0.06,
          armMidY,
          (pdbOrigin[2] + escOrigin[2]) * 0.5 + perpZ * 0.06,
        ],
        addVectors(escOrigin, [-dirX * 0.16 + perpX * 0.04, 0.04, -dirZ * 0.16 + perpZ * 0.04]),
      ],
    });
    routes.push({
      id: `pdb-esc-black-${station.id}`,
      kind: 'power-black',
      systems: ['power', 'propulsion'],
      showBoots: true,
      points: [
        addVectors(pdbOrigin, [dirX * 0.24 - perpX * 0.05, 0.02, dirZ * 0.24 - perpZ * 0.05]),
        [
          (pdbOrigin[0] + escOrigin[0]) * 0.5 - perpX * 0.06,
          armMidY - 0.01,
          (pdbOrigin[2] + escOrigin[2]) * 0.5 - perpZ * 0.06,
        ],
        addVectors(escOrigin, [-dirX * 0.16 - perpX * 0.04, 0.03, -dirZ * 0.16 - perpZ * 0.04]),
      ],
    });

    // 3-phase motor wires tucked tightly along each arm channel
    (['phase-a', 'phase-b', 'phase-c'] as WireKind[]).forEach((kind, phaseIndex) => {
      const spread = (phaseIndex - 1) * 0.042;
      const sx = perpX * spread;
      const sz = perpZ * spread;
      const midY = exploded ? (escOrigin[1] + motorOrigin[1]) * 0.5 : 0.012;
      routes.push({
        id: `${kind}-${station.id}`,
        kind,
        systems: ['propulsion'],
        points: [
          addVectors(escOrigin, [dirX * 0.18 + sx, 0.05, dirZ * 0.18 + sz]),
          [
            escOrigin[0] * 0.45 + motorOrigin[0] * 0.55 + sx,
            midY,
            escOrigin[2] * 0.45 + motorOrigin[2] * 0.55 + sz,
          ],
          addVectors(motorOrigin, [-dirX * 0.16 + sx, -0.02, -dirZ * 0.16 + sz]),
        ],
      });
    });

    // PWM signal lead from FC rear rail down to deck and along arm to ESC
    routes.push({
      id: `control-${station.id}`,
      kind: 'signal',
      systems: ['control', 'propulsion'],
      points: [
        addVectors(controllerOrigin, [(index - 1.5) * 0.09, 0.02, 0.34]),
        addVectors(controllerOrigin, [dirX * 0.36, -0.04, dirZ * 0.36]),
        addVectors(escOrigin, [-dirX * 0.2, 0.08, -dirZ * 0.2]),
      ],
    });
  });

  // GPS cable routed neatly down the mast shaft into FC GPS1
  const gpsOrigin = origin(gps, viewMode);
  routes.push({
    id: 'gps-signal',
    kind: 'signal',
    systems: ['navigation', 'control'],
    showBoots: true,
    points: [
      addVectors(gpsOrigin, [0.04, -0.04, -0.16]),
      addVectors(gpsOrigin, [0.04, -0.36, -0.15]),
      [gpsOrigin[0] + 0.04, controllerOrigin[1] + 0.06, gpsOrigin[2] - 0.14],
      addVectors(controllerOrigin, [0.055, 0.07, -0.24]),
    ],
  });

  // Receiver S.BUS lead
  const rxOrigin = origin(receiver, viewMode);
  routes.push({
    id: 'receiver-signal',
    kind: 'signal',
    systems: ['communication', 'control'],
    showBoots: true,
    points: [
      addVectors(rxOrigin, [0.02, -0.02, 0.08]),
      [(rxOrigin[0] + controllerOrigin[0]) * 0.55, controllerOrigin[1] + 0.06, rxOrigin[2] + 0.06],
      addVectors(controllerOrigin, [0.16, 0.06, 0.24]),
    ],
  });

  // Telemetry UART lead
  const telemOrigin = origin(telemetry, viewMode);
  routes.push({
    id: 'telemetry-signal',
    kind: 'signal',
    systems: ['communication', 'control'],
    showBoots: true,
    points: [
      addVectors(telemOrigin, [0.0, -0.02, 0.0]),
      [
        (telemOrigin[0] + controllerOrigin[0]) * 0.55,
        controllerOrigin[1] + 0.07,
        telemOrigin[2] - 0.12,
      ],
      addVectors(controllerOrigin, [-0.055, 0.07, -0.24]),
    ],
  });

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
            ? 0.42
            : selectedSystemId
              ? route.systems.includes(selectedSystemId)
                ? 0.96
                : 0.12
              : 0.62;
        return <Wire key={route.id} route={route} opacity={opacity} />;
      })}
    </group>
  );
}
