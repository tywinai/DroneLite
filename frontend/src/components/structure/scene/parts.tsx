import { useMemo, type ReactNode } from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { DoubleSide, Shape } from 'three';
import type { ScenePrimitive } from '../model';
import { EngineeringMaterial, EngineeringRenderMode, type EngineeringGhostMode } from './materials';
import { escStations, materialColors, motorStations, type Vector3Tuple } from './constants';

interface PartProps {
  color: string;
  selected: boolean;
  dimmed: false | 'context' | 'system';
}

function SelectionEdges({ selected }: { selected: boolean }) {
  return selected ? <Edges color={materialColors.highlight} threshold={20} scale={1.035} /> : null;
}

function EngineeringBox({
  size,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color,
  kind = 'plastic',
  radius = 0.025,
  smoothness = 2,
  selected = false,
  dimmed = false,
  receiveShadow = false,
}: {
  size: Vector3Tuple;
  position?: Vector3Tuple;
  rotation?: Vector3Tuple;
  color: string;
  kind?: 'carbon' | 'metal' | 'plastic' | 'pcb' | 'rubber' | 'glass';
  radius?: number;
  smoothness?: number;
  selected?: boolean;
  dimmed?: PartProps['dimmed'];
  receiveShadow?: boolean;
}) {
  const edgeColor = selected
    ? materialColors.highlight
    : dimmed === 'system'
      ? '#3e4d56'
      : materialColors.carbonEdge;

  return (
    <RoundedBox
      args={size}
      radius={radius}
      smoothness={smoothness}
      position={position}
      rotation={rotation}
      castShadow
      receiveShadow={receiveShadow}
    >
      <EngineeringMaterial color={color} kind={kind} dimmed={dimmed} selected={selected} />
      <Edges color={edgeColor} threshold={28} scale={selected ? 1.018 : 1.003} />
    </RoundedBox>
  );
}

function Fastener({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.055, 6]} />
        <EngineeringMaterial color={materialColors.fastener} kind="metal" />
      </mesh>
      <mesh position={[0, 0.031, 0]} castShadow>
        <boxGeometry args={[0.055, 0.008, 0.012]} />
        <EngineeringMaterial color="#34434c" kind="metal" />
      </mesh>
    </group>
  );
}

function FramePart({ color, selected, dimmed }: PartProps) {
  const fasteners: Array<[number, number, number]> = [
    [-0.42, 0.15, -0.42],
    [0.42, 0.15, -0.42],
    [-0.42, 0.15, 0.42],
    [0.42, 0.15, 0.42],
  ];
  return (
    <group>
      {[Math.PI / 4, -Math.PI / 4].map((rotation) => (
        <EngineeringBox
          key={rotation}
          size={[4.3, 0.12, 0.23]}
          rotation={[0, rotation, 0]}
          color={color}
          kind="carbon"
          dimmed={dimmed}
          selected={selected}
          receiveShadow
        />
      ))}
      <EngineeringBox
        size={[1.24, 0.1, 1.08]}
        position={[0, 0.09, 0]}
        color={materialColors.carbon}
        kind="carbon"
        dimmed={dimmed}
        selected={selected}
        receiveShadow
      />
      <EngineeringBox
        size={[1.1, 0.08, 0.94]}
        position={[0, -0.13, 0]}
        color="#344650"
        kind="carbon"
        dimmed={dimmed}
        selected={selected}
        receiveShadow
      />
      {[Math.PI / 4, -Math.PI / 4].map((rotation) => (
        <mesh key={`arm-spine-${rotation}`} rotation={[0, rotation, 0]} position={[0, 0.072, 0]} castShadow>
          <boxGeometry args={[3.98, 0.018, 0.07]} />
          <EngineeringMaterial color="#82939d" kind="metal" dimmed={dimmed} />
        </mesh>
      ))}
      {fasteners.map((position, index) => (
        <Fastener key={index} position={position} />
      ))}
      {[-0.47, 0.47].flatMap((x) =>
        [-0.42, 0.42].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, -0.01, z]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 0.2, 10]} />
            <EngineeringMaterial color={materialColors.aluminum} kind="metal" dimmed={dimmed} />
          </mesh>
        ))
      )}
    </group>
  );
}

function LandingPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      {[-0.64, 0.64].map((x) => (
        <group key={x} position={[x, -0.34, 0]}>
          {[-0.72, 0.72].map((z) => (
            <mesh
              key={z}
              position={[0, -0.12, z]}
              rotation={[z > 0 ? -0.28 : 0.28, 0, x > 0 ? -0.12 : 0.12]}
              castShadow
            >
              <cylinderGeometry args={[0.055, 0.065, 0.82, 14]} />
              <EngineeringMaterial
                color={color}
                kind="carbon"
                dimmed={dimmed}
                selected={selected}
              />
            </mesh>
          ))}
          <mesh position={[0, -0.49, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 2.18, 16]} />
            <EngineeringMaterial
              color={materialColors.carbon}
              kind="carbon"
              dimmed={dimmed}
              selected={selected}
            />
            <SelectionEdges selected={selected} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function MotorUnit({
  position,
  color,
  selected,
  dimmed,
}: PartProps & { position: [number, number, number] }) {
  const coolingFins = Array.from({ length: 10 }, (_, index) => (index / 10) * Math.PI * 2);
  const mountBolts: Array<[number, number, number]> = [
    [-0.19, -0.035, -0.19],
    [0.19, -0.035, -0.19],
    [-0.19, -0.035, 0.19],
    [0.19, -0.035, 0.19],
  ];
  return (
    <group position={[position[0], 0.08, position[2]]}>
      <mesh position={[0, -0.08, 0]} castShadow>
        <cylinderGeometry args={[0.31, 0.34, 0.08, 12]} />
        <EngineeringMaterial
          color={materialColors.carbon}
          kind="carbon"
          dimmed={dimmed}
          selected={selected}
        />
      </mesh>
      <mesh castShadow>
        <cylinderGeometry args={[0.245, 0.28, 0.28, 16]} />
        <EngineeringMaterial color={color} kind="metal" dimmed={dimmed} selected={selected} />
        <SelectionEdges selected={selected} />
      </mesh>
      {coolingFins.map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 0.267, 0, Math.sin(angle) * 0.267]}
          rotation={[0, -angle, 0]}
          castShadow
        >
          <boxGeometry args={[0.035, 0.21, 0.025]} />
          <EngineeringMaterial color="#586a74" kind="metal" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[0, 0.135, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.23, 0.055, 16]} />
        <EngineeringMaterial color="#34434c" kind="metal" dimmed={dimmed} selected={selected} />
      </mesh>
      <mesh position={[0, 0.23, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.18, 16]} />
        <EngineeringMaterial color={materialColors.fastener} kind="metal" dimmed={dimmed} />
      </mesh>
      {mountBolts.map((boltPosition) => (
        <Fastener key={boltPosition.join('-')} position={boltPosition} />
      ))}
    </group>
  );
}

function MotorGroupPart(props: PartProps & { stationId?: string }) {
  const stations = props.stationId
    ? motorStations.filter((station) => station.id === props.stationId)
    : motorStations;
  return (
    <group>
      {stations.map((station) => (
        <MotorUnit key={station.id} position={station.position} {...props} />
      ))}
    </group>
  );
}

function PropellerBlade({
  clockwise,
  color,
  dimmed,
  selected,
}: PartProps & { clockwise: boolean }) {
  const shape = useMemo(() => {
    const curve = new Shape();
    const bend = clockwise ? 1 : -1;
    curve.moveTo(0.08, -0.07 * bend);
    curve.bezierCurveTo(0.35, -0.12 * bend, 0.72, -0.13 * bend, 1.02, -0.04 * bend);
    curve.bezierCurveTo(0.84, 0.13 * bend, 0.42, 0.17 * bend, 0.08, 0.07 * bend);
    curve.closePath();
    return curve;
  }, [clockwise]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
      <shapeGeometry args={[shape, 4]} />
      <EngineeringMaterial color={color} kind="plastic" dimmed={dimmed} selected={selected} />
      <SelectionEdges selected={selected} />
    </mesh>
  );
}

function PropellerGroupPart(props: PartProps & { stationId?: string }) {
  const stations = props.stationId
    ? motorStations.filter((station) => station.id === props.stationId)
    : motorStations;
  return (
    <group>
      {stations.map((station) => {
        const clockwise = station.rotation === 'CW';
        return (
          <group
            key={station.id}
            position={[station.position[0], 0.39, station.position[2]]}
            rotation={[0, clockwise ? Math.PI / 5 : -Math.PI / 5, 0]}
          >
            <PropellerBlade clockwise={clockwise} {...props} />
            <group rotation={[0, Math.PI, 0]}>
              <PropellerBlade clockwise={clockwise} {...props} />
            </group>
            <mesh position={[0, 0.035, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.16, 0.09, 24]} />
              <EngineeringMaterial
                color={materialColors.fastener}
                kind="metal"
                dimmed={props.dimmed}
                selected={props.selected}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function EscGroupPart({ color, selected, dimmed, stationId }: PartProps & { stationId?: string }) {
  const stations = stationId
    ? escStations.filter((station) => station.id === stationId)
    : escStations;
  return (
    <group>
      {stations.map((station) => (
        <group
          key={station.id}
          position={[station.position[0], 0.06, station.position[2]]}
          rotation={[
            0,
            station.position[0] * station.position[2] > 0 ? Math.PI / 4 : -Math.PI / 4,
            0,
          ]}
        >
          <EngineeringBox
            size={[0.54, 0.13, 0.25]}
            color={color}
            kind="plastic"
            radius={0.022}
            dimmed={dimmed}
            selected={selected}
          />
          {[-0.16, -0.08, 0, 0.08, 0.16].map((x) => (
            <mesh key={x} position={[x, 0.075, 0]} castShadow>
              <boxGeometry args={[0.025, 0.025, 0.21]} />
              <EngineeringMaterial color={materialColors.aluminum} kind="metal" dimmed={dimmed} />
            </mesh>
          ))}
          <mesh position={[0, 0.09, 0]} castShadow>
            <boxGeometry args={[0.09, 0.025, 0.29]} />
            <EngineeringMaterial color={materialColors.rubber} kind="rubber" dimmed={dimmed} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function BatteryPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <EngineeringBox
        size={[1.65, 1.35, 1.55]}
        color={color}
        kind="plastic"
        radius={0.09}
        smoothness={3}
        dimmed={dimmed}
        selected={selected}
      />
      {[-0.42, 0, 0.42].map((y) => (
        <mesh key={y} position={[0, y, 0.782]} castShadow>
          <boxGeometry args={[1.5, 0.025, 0.025]} />
          <EngineeringMaterial color="#7d3037" kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[0, 0.71, 0]} castShadow>
        <boxGeometry args={[0.23, 0.08, 1.72]} />
        <EngineeringMaterial color={materialColors.rubber} kind="rubber" dimmed={dimmed} />
      </mesh>
      <mesh position={[-0.38, 0.688, 0.08]} castShadow>
        <boxGeometry args={[0.58, 0.018, 0.46]} />
        <EngineeringMaterial color="#d9dde0" kind="plastic" dimmed={dimmed} />
      </mesh>
      {[-0.52, -0.2, 0.12].map((x) => (
        <mesh key={x} position={[x, 0.702, 0.08]} castShadow>
          <boxGeometry args={[0.18, 0.012, 0.035]} />
          <EngineeringMaterial color="#5d6870" kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[0.61, 0.44, -0.58]} castShadow>
        <boxGeometry args={[0.22, 0.25, 0.24]} />
        <EngineeringMaterial color="#e5b13f" kind="plastic" dimmed={dimmed} />
      </mesh>
      <mesh position={[0, 0.69, -0.78]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.045, 0.045, 1.35, 12]} />
        <EngineeringMaterial color="#eff3f5" kind="plastic" dimmed={dimmed} />
      </mesh>
    </group>
  );
}

function PdbPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <EngineeringBox
        size={[1.38, 1, 1.38]}
        rotation={[0, Math.PI / 4, 0]}
        color={color}
        kind="pcb"
        radius={0.055}
        dimmed={dimmed}
        selected={selected}
      />
      {motorStations.map((station) => (
        <mesh
          key={station.id}
          position={[station.position[0] * 0.18, 0.55, station.position[2] * 0.18]}
          castShadow
        >
          <cylinderGeometry args={[0.08, 0.08, 0.08, 16]} />
          <EngineeringMaterial color={materialColors.copper} kind="metal" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 0.055, 24]} />
        <EngineeringMaterial color="#26313a" kind="plastic" dimmed={dimmed} />
      </mesh>
    </group>
  );
}

function PowerModulePart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <EngineeringBox
        size={[2.1, 1.25, 1.55]}
        color={color}
        kind="plastic"
        radius={0.07}
        dimmed={dimmed}
        selected={selected}
      />
      {[-0.45, 0, 0.45].map((z) => (
        <mesh key={z} position={[0, 0.64, z]} castShadow>
          <boxGeometry args={[1.62, 0.035, 0.06]} />
          <EngineeringMaterial color="#8f3e45" kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[-0.92, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.16, 0.16, 0.25, 16]} />
        <EngineeringMaterial color="#e2ad38" kind="plastic" dimmed={dimmed} />
      </mesh>
      <mesh position={[0.98, 0, 0]} castShadow>
        <boxGeometry args={[0.18, 0.62, 0.62]} />
        <EngineeringMaterial color="#e9eef1" kind="plastic" dimmed={dimmed} />
      </mesh>
    </group>
  );
}

function FlightControllerPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <EngineeringBox
        size={[1.75, 1.5, 1.65]}
        color={color}
        kind="plastic"
        radius={0.08}
        dimmed={dimmed}
        selected={selected}
      />
      <EngineeringBox
        size={[1.22, 0.1, 0.72]}
        position={[0, 0.8, 0.14]}
        color="#dce8ee"
        kind="plastic"
        radius={0.02}
        dimmed={dimmed}
      />
      <EngineeringBox
        size={[1.5, 0.07, 1.38]}
        position={[0, -0.78, 0]}
        color="#245f46"
        kind="pcb"
        radius={0.015}
        dimmed={dimmed}
      />
      <mesh position={[0, 0.86, -0.38]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.22, 0.54, 3]} />
        <EngineeringMaterial
          color={materialColors.highlight}
          kind="plastic"
          dimmed={dimmed}
          selected={selected}
        />
      </mesh>
      {[-0.64, -0.32, 0, 0.32, 0.64].map((x) => (
        <mesh key={x} position={[x, 0.15, -0.84]} castShadow>
          <boxGeometry args={[0.18, 0.52, 0.16]} />
          <EngineeringMaterial color="#283842" kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
    </group>
  );
}

function VibrationMountPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <EngineeringBox
        size={[1.55, 0.35, 1.55]}
        color={color}
        kind="carbon"
        radius={0.055}
        dimmed={dimmed}
        selected={selected}
      />
      {[-0.58, 0.58].flatMap((x) =>
        [-0.58, 0.58].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.28, z]} castShadow>
            <sphereGeometry args={[0.17, 16, 12]} />
            <EngineeringMaterial
              color={materialColors.rubber}
              kind="rubber"
              dimmed={dimmed}
              selected={selected}
            />
          </mesh>
        ))
      )}
    </group>
  );
}

function GpsPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <mesh position={[0, -1.45, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.18, 2.6, 18]} />
        <EngineeringMaterial color={materialColors.aluminum} kind="metal" dimmed={dimmed} />
      </mesh>
      <EngineeringBox
        size={[2.15, 0.55, 2.15]}
        color={color}
        kind="plastic"
        radius={0.14}
        smoothness={3}
        dimmed={dimmed}
        selected={selected}
      />
      <mesh position={[0, 0.32, 0]} castShadow>
        <cylinderGeometry args={[0.72, 0.82, 0.14, 28]} />
        <EngineeringMaterial color="#dbe8e2" kind="plastic" dimmed={dimmed} />
      </mesh>
      <mesh position={[0, 0.44, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.2, 0.52, 3]} />
        <EngineeringMaterial
          color={materialColors.highlight}
          kind="plastic"
          dimmed={dimmed}
          selected={selected}
        />
      </mesh>
    </group>
  );
}

function ReceiverPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <EngineeringBox
        size={[2.15, 1.2, 1.45]}
        color={color}
        kind="plastic"
        radius={0.085}
        dimmed={dimmed}
        selected={selected}
      />
      {[-0.55, -0.18, 0.18, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.62, 0]} castShadow>
          <boxGeometry args={[0.08, 0.05, 1.08]} />
          <EngineeringMaterial color="#5e4c8b" kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
      {[-1, 1].map((direction) => (
        <mesh
          key={direction}
          position={[direction * 1.35, 0.2, 0]}
          rotation={[0, 0, direction * -0.72]}
          castShadow
        >
          <cylinderGeometry args={[0.045, 0.06, 1.6, 12]} />
          <EngineeringMaterial color="#d7e3e9" kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
    </group>
  );
}

function TelemetryPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <EngineeringBox
        size={[2.2, 1.2, 1.45]}
        color={color}
        kind="metal"
        radius={0.06}
        dimmed={dimmed}
        selected={selected}
      />
      {[-0.62, -0.3, 0, 0.3, 0.62].map((x) => (
        <mesh key={x} position={[x, 0.63, 0]} castShadow>
          <boxGeometry args={[0.08, 0.08, 1.12]} />
          <EngineeringMaterial color={materialColors.aluminum} kind="metal" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[-1.45, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 1.4, 14]} />
        <EngineeringMaterial color="#26343d" kind="rubber" dimmed={dimmed} />
      </mesh>
    </group>
  );
}

function PayloadPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow>
        <torusGeometry args={[0.72, 0.08, 14, 32, Math.PI]} />
        <EngineeringMaterial
          color={materialColors.aluminum}
          kind="metal"
          dimmed={dimmed}
          selected={selected}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.62, 0.07, 14, 32, Math.PI]} />
        <EngineeringMaterial
          color={materialColors.aluminum}
          kind="metal"
          dimmed={dimmed}
          selected={selected}
        />
      </mesh>
      <EngineeringBox
        size={[1.55, 1.15, 1.25]}
        position={[0, -0.18, 0]}
        color={color}
        kind="plastic"
        radius={0.095}
        dimmed={dimmed}
        selected={selected}
      />
      <mesh position={[0, -0.15, -0.65]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.48, 0.48, 28]} />
        <EngineeringMaterial color="#27343c" kind="metal" dimmed={dimmed} selected={selected} />
      </mesh>
      <mesh position={[0, -0.15, -0.91]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.27, 0.27, 0.08, 28]} />
        <meshPhysicalMaterial
          color="#102b3d"
          metalness={0.4}
          roughness={0.08}
          clearcoat={0.7}
          side={DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function PartRenderer({
  primitive,
  stationId,
  ghost = false,
  ...props
}: PartProps & {
  primitive: ScenePrimitive;
  stationId?: string;
  ghost?: EngineeringGhostMode;
}) {
  let part: ReactNode = null;
  switch (primitive) {
    case 'frame':
      part = <FramePart {...props} />;
      break;
    case 'landing':
      part = <LandingPart {...props} />;
      break;
    case 'motor-group':
      part = <MotorGroupPart {...props} stationId={stationId} />;
      break;
    case 'propeller-group':
      part = <PropellerGroupPart {...props} stationId={stationId} />;
      break;
    case 'esc-group':
      part = <EscGroupPart {...props} stationId={stationId} />;
      break;
    case 'battery':
      part = <BatteryPart {...props} />;
      break;
    case 'power-distribution':
      part = <PdbPart {...props} />;
      break;
    case 'power-module':
      part = <PowerModulePart {...props} />;
      break;
    case 'flight-controller':
      part = <FlightControllerPart {...props} />;
      break;
    case 'vibration-mount':
      part = <VibrationMountPart {...props} />;
      break;
    case 'gps-compass':
      part = <GpsPart {...props} />;
      break;
    case 'receiver':
      part = <ReceiverPart {...props} />;
      break;
    case 'telemetry-radio':
      part = <TelemetryPart {...props} />;
      break;
    case 'payload-camera':
      part = <PayloadPart {...props} />;
      break;
  }
  return <EngineeringRenderMode ghost={ghost}>{part}</EngineeringRenderMode>;
}
