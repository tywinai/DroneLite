import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Edges, RoundedBox } from '@react-three/drei';
import { DoubleSide, Shape } from 'three';
import type { ScenePrimitive } from '../model';
import { EngineeringMaterial, EngineeringRenderMode, type EngineeringGhostMode } from './materials';
import {
  escStations,
  frameArmColor,
  materialColors,
  motorStations,
  type Vector3Tuple,
} from './constants';

interface PartProps {
  color: string;
  selected: boolean;
  dimmed: false | 'context' | 'system';
}

const PartRenderPolicyContext = createContext({ showDecorativeEdges: true });

function PartEdges({ color, threshold, scale }: { color: string; threshold: number; scale: number }) {
  const { showDecorativeEdges } = useContext(PartRenderPolicyContext);
  return showDecorativeEdges ? <Edges color={color} threshold={threshold} scale={scale} /> : null;
}

function SelectionEdges({ selected }: { selected: boolean }) {
  return selected ? <PartEdges color={materialColors.highlight} threshold={20} scale={1.035} /> : null;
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
  selectionOutline = true,
  showEdges = true,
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
  selectionOutline?: boolean;
  showEdges?: boolean;
}) {
  const edgeColor =
    selected && selectionOutline
      ? materialColors.highlight
      : dimmed === 'system'
        ? '#3e4d56'
        : dimmed === 'context'
          ? '#445863'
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
      {showEdges && selected && selectionOutline ? (
        <PartEdges
          color={edgeColor}
          threshold={28}
          scale={selected && selectionOutline ? 1.012 : 1.003}
        />
      ) : null}
    </RoundedBox>
  );
}

function Fastener({
  position,
  selected = false,
  dimmed = false,
}: {
  position: [number, number, number];
  selected?: boolean;
  dimmed?: PartProps['dimmed'];
}) {
  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.055, 6]} />
        <EngineeringMaterial
          color={materialColors.fastener}
          kind="metal"
          selected={selected}
          dimmed={dimmed}
        />
      </mesh>
      <mesh position={[0, 0.031, 0]} castShadow>
        <boxGeometry args={[0.055, 0.008, 0.012]} />
        <EngineeringMaterial color="#34434c" kind="metal" dimmed={dimmed} />
      </mesh>
    </group>
  );
}

function ChamferedPlate({
  width,
  depth,
  thickness,
  positionY,
  chamfer,
  color,
  selected,
  dimmed,
}: {
  width: number;
  depth: number;
  thickness: number;
  positionY: number;
  chamfer: number;
  color: string;
  selected: boolean;
  dimmed: PartProps['dimmed'];
}) {
  const shape = useMemo(() => {
    const halfWidth = width / 2;
    const halfDepth = depth / 2;
    const outline = new Shape();
    outline.moveTo(-halfWidth + chamfer, -halfDepth);
    outline.lineTo(halfWidth - chamfer, -halfDepth);
    outline.lineTo(halfWidth, -halfDepth + chamfer);
    outline.lineTo(halfWidth, halfDepth - chamfer);
    outline.lineTo(halfWidth - chamfer, halfDepth);
    outline.lineTo(-halfWidth + chamfer, halfDepth);
    outline.lineTo(-halfWidth, halfDepth - chamfer);
    outline.lineTo(-halfWidth, -halfDepth + chamfer);
    outline.closePath();
    return outline;
  }, [chamfer, depth, width]);

  return (
    <mesh position={[0, positionY, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
      <extrudeGeometry
        args={[
          shape,
          {
            depth: thickness,
            bevelEnabled: true,
            bevelSegments: 1,
            bevelSize: 0.018,
            bevelThickness: 0.012,
            curveSegments: 1,
            steps: 1,
          },
        ]}
      />
      <EngineeringMaterial color={color} kind="carbon" dimmed={dimmed} selected={selected} />
      {selected ? (
        <PartEdges color={materialColors.highlight} threshold={24} scale={1.018} />
      ) : null}
    </mesh>
  );
}

function TrussBeam({
  from,
  to,
  positionY,
  color,
  thickness = 0.055,
  height = 0.105,
  selected,
  dimmed,
}: {
  from: [number, number];
  to: [number, number];
  positionY: number;
  color: string;
  thickness?: number;
  height?: number;
  selected: boolean;
  dimmed: PartProps['dimmed'];
}) {
  const deltaX = to[0] - from[0];
  const deltaZ = to[1] - from[1];
  const length = Math.hypot(deltaX, deltaZ);
  return (
    <EngineeringBox
      size={[length, height, thickness]}
      position={[(from[0] + to[0]) / 2, positionY, (from[1] + to[1]) / 2]}
      rotation={[0, -Math.atan2(deltaZ, deltaX), 0]}
      color={color}
      kind="plastic"
      radius={0.009}
      smoothness={1}
      selected={selected}
      dimmed={dimmed}
      receiveShadow
      selectionOutline={false}
      showEdges={false}
    />
  );
}

function MotorMountPlate({
  color,
  selected,
  dimmed,
}: {
  color: string;
  selected: boolean;
  dimmed: PartProps['dimmed'];
}) {
  const shape = useMemo(() => {
    const outline = new Shape();
    outline.moveTo(-0.22, -0.29);
    outline.lineTo(0.22, -0.29);
    outline.lineTo(0.31, -0.2);
    outline.lineTo(0.31, 0.2);
    outline.lineTo(0.22, 0.29);
    outline.lineTo(-0.22, 0.29);
    outline.lineTo(-0.31, 0.2);
    outline.lineTo(-0.31, -0.2);
    outline.closePath();
    return outline;
  }, []);

  return (
    <group position={[2.03, 0, 0]}>
      <mesh position={[0, -0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <extrudeGeometry
          args={[
            shape,
            {
              depth: 0.13,
              bevelEnabled: true,
              bevelSegments: 1,
              bevelSize: 0.014,
              bevelThickness: 0.01,
              curveSegments: 1,
              steps: 1,
            },
          ]}
        />
        <EngineeringMaterial color={color} kind="plastic" selected={selected} dimmed={dimmed} />
        {selected ? <PartEdges color={materialColors.highlight} threshold={26} scale={1.012} /> : null}
      </mesh>
      <mesh position={[0, 0.105, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.21, 0.045, 16]} />
        <EngineeringMaterial
          color={materialColors.carbon}
          kind="carbon"
          selected={selected}
          dimmed={dimmed}
        />
      </mesh>
    </group>
  );
}

function TrussArm({
  rotation,
  color,
  selected,
  dimmed,
}: {
  rotation: number;
  color: string;
  selected: boolean;
  dimmed: PartProps['dimmed'];
}) {
  const inner = 0.42;
  const outer = 2.03;
  const sectionCount = 6;
  const samples = Array.from({ length: sectionCount + 1 }, (_, index) => {
    const ratio = index / sectionCount;
    return {
      x: inner + (outer - inner) * ratio,
      halfWidth: 0.27 - ratio * 0.085,
    };
  });

  return (
    <group rotation={[0, rotation, 0]}>
      {samples.slice(0, -1).flatMap((sample, index) => {
        const next = samples[index + 1];
        const diagonalFromLeft = index % 2 === 0;
        return [
          <TrussBeam
            key={`rail-left-${index}`}
            from={[sample.x, sample.halfWidth]}
            to={[next.x, next.halfWidth]}
            positionY={0.035}
            color={color}
            selected={selected}
            dimmed={dimmed}
            thickness={0.065}
          />,
          <TrussBeam
            key={`rail-right-${index}`}
            from={[sample.x, -sample.halfWidth]}
            to={[next.x, -next.halfWidth]}
            positionY={0.035}
            color={color}
            selected={selected}
            dimmed={dimmed}
            thickness={0.065}
          />,
          <TrussBeam
            key={`brace-${index}`}
            from={diagonalFromLeft ? [sample.x, sample.halfWidth] : [sample.x, -sample.halfWidth]}
            to={diagonalFromLeft ? [next.x, -next.halfWidth] : [next.x, next.halfWidth]}
            positionY={0.038}
            color={color}
            selected={selected}
            dimmed={dimmed}
            thickness={0.045}
            height={0.09}
          />,
        ];
      })}
      {samples.map((sample, index) => (
        <group key={`station-${index}`}>
          <TrussBeam
            from={[sample.x, -sample.halfWidth]}
            to={[sample.x, sample.halfWidth]}
            positionY={0.036}
            color={color}
            selected={selected}
            dimmed={dimmed}
            thickness={0.04}
            height={0.09}
          />
          {[-sample.halfWidth, sample.halfWidth].map((z) => (
            <mesh key={z} position={[sample.x, 0.092, z]} castShadow>
              <cylinderGeometry args={[0.032, 0.032, 0.024, 10]} />
              <EngineeringMaterial color="#303c43" kind="metal" dimmed={dimmed} />
            </mesh>
          ))}
        </group>
      ))}
      <EngineeringBox
        size={[0.48, 0.13, 0.62]}
        position={[0.54, 0.035, 0]}
        color={color}
        kind="plastic"
        radius={0.014}
        selected={selected}
        dimmed={dimmed}
        receiveShadow
      />
      <MotorMountPlate color={color} selected={selected} dimmed={dimmed} />
      {[
        [0.49, 0.18],
        [0.49, -0.18],
        [2.03, 0.16],
        [2.03, -0.16],
      ].map(([x, z]) => (
        <Fastener key={`${x}-${z}`} position={[x, 0.13, z]} selected={selected} dimmed={dimmed} />
      ))}
    </group>
  );
}

function FlatBeam({
  from,
  to,
  positionZ = 0,
  width,
  depth,
  color,
  selected,
  dimmed,
}: {
  from: [number, number];
  to: [number, number];
  positionZ?: number;
  width: number;
  depth: number;
  color: string;
  selected: boolean;
  dimmed: PartProps['dimmed'];
}) {
  const deltaX = to[0] - from[0];
  const deltaY = to[1] - from[1];
  return (
    <EngineeringBox
      size={[Math.hypot(deltaX, deltaY), width, depth]}
      position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, positionZ]}
      rotation={[0, 0, Math.atan2(deltaY, deltaX)]}
      color={color}
      kind="plastic"
      radius={0.015}
      smoothness={1}
      selected={selected}
      dimmed={dimmed}
      receiveShadow
    />
  );
}

function LandingLegShell({
  color,
  selected,
  dimmed,
}: {
  color: string;
  selected: boolean;
  dimmed: PartProps['dimmed'];
}) {
  const shape = useMemo(() => {
    const outline = new Shape();
    outline.moveTo(1.28, 0.015);
    outline.lineTo(1.52, 0.015);
    outline.bezierCurveTo(1.73, -0.18, 1.96, -0.78, 2.16, -1.04);
    outline.lineTo(2.06, -1.17);
    outline.bezierCurveTo(1.78, -0.91, 1.61, -0.49, 1.42, -0.2);
    outline.lineTo(1.28, -0.07);
    outline.closePath();
    return outline;
  }, []);

  return (
    <group>
      <mesh position={[0, 0, -0.11]} castShadow receiveShadow>
        <extrudeGeometry
          args={[
            shape,
            {
              depth: 0.22,
              bevelEnabled: true,
              bevelSegments: 2,
              bevelSize: 0.016,
              bevelThickness: 0.012,
              curveSegments: 8,
              steps: 1,
            },
          ]}
        />
        <EngineeringMaterial color={color} kind="plastic" selected={selected} dimmed={dimmed} />
        {selected ? <PartEdges color={materialColors.highlight} threshold={28} scale={1.012} /> : null}
      </mesh>
      {[-0.116, 0.116].flatMap((positionZ) => [
        <FlatBeam
          key={`upper-${positionZ}`}
          from={[1.42, -0.105]}
          to={[1.73, -0.58]}
          positionZ={positionZ}
          width={0.027}
          depth={0.014}
          color={materialColors.rubber}
          selected={false}
          dimmed={dimmed}
        />,
        <FlatBeam
          key={`lower-${positionZ}`}
          from={[1.73, -0.58]}
          to={[2.03, -1.02]}
          positionZ={positionZ}
          width={0.027}
          depth={0.014}
          color={materialColors.rubber}
          selected={false}
          dimmed={dimmed}
        />,
      ])}
    </group>
  );
}

function FramePart({ color: _color, selected, dimmed }: PartProps) {
  const fasteners: Array<[number, number, number]> = [
    [-0.42, 0.15, -0.42],
    [0.42, 0.15, -0.42],
    [-0.42, 0.15, 0.42],
    [0.42, 0.15, 0.42],
  ];
  return (
    <group>
      {motorStations.map((station) => (
        <TrussArm
          key={station.id}
          rotation={Math.atan2(-station.position[2], station.position[0])}
          color={frameArmColor(station)}
          selected={selected}
          dimmed={dimmed}
        />
      ))}
      <ChamferedPlate
        width={1.56}
        depth={1.4}
        thickness={0.08}
        positionY={-0.17}
        chamfer={0.2}
        color={materialColors.carbon}
        selected={selected}
        dimmed={dimmed}
      />
      <ChamferedPlate
        width={1.5}
        depth={1.32}
        thickness={0.075}
        positionY={0.06}
        chamfer={0.2}
        color={materialColors.boardBlack}
        selected={selected}
        dimmed={dimmed}
      />
      <TrussBeam
        from={[0, -0.59]}
        to={[-0.18, -0.4]}
        positionY={0.145}
        color={materialColors.boardGold}
        selected={selected}
        dimmed={dimmed}
        thickness={0.026}
        height={0.014}
      />
      <TrussBeam
        from={[0, -0.59]}
        to={[0.18, -0.4]}
        positionY={0.145}
        color={materialColors.boardGold}
        selected={selected}
        dimmed={dimmed}
        thickness={0.026}
        height={0.014}
      />
      {fasteners.map((position, index) => (
        <Fastener key={index} position={position} selected={selected} dimmed={dimmed} />
      ))}
      {[-0.47, 0.47].flatMap((x) =>
        [-0.42, 0.42].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, -0.035, z]} castShadow>
            <cylinderGeometry args={[0.042, 0.042, 0.19, 12]} />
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
      {motorStations.map((station) => (
        <group
          key={station.id}
          rotation={[0, Math.atan2(-station.position[2], station.position[0]), 0]}
        >
          <EngineeringBox
            size={[0.4, 0.13, 0.32]}
            position={[1.44, -0.03, 0]}
            color={color}
            kind="plastic"
            radius={0.02}
            smoothness={1}
            selected={selected}
            dimmed={dimmed}
            selectionOutline={false}
          />
          <LandingLegShell color={color} selected={selected} dimmed={dimmed} />
          <FlatBeam
            from={[1.32, -0.09]}
            to={[1.95, -1.0]}
            width={0.062}
            depth={0.16}
            color={materialColors.aluminum}
            selected={selected}
            dimmed={dimmed}
          />
          <EngineeringBox
            size={[0.32, 0.085, 0.27]}
            position={[2.1, -1.13, 0]}
            rotation={[0, 0, -0.16]}
            color={materialColors.rubber}
            kind="rubber"
            radius={0.024}
            smoothness={2}
            selected={selected}
            dimmed={dimmed}
          />
          <mesh position={[1.44, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.095, 0.095, 0.34, 16]} />
            <EngineeringMaterial color={materialColors.aluminum} kind="metal" dimmed={dimmed} />
          </mesh>
          <Fastener position={[1.44, 0.05, 0]} selected={selected} dimmed={dimmed} />
        </group>
      ))}
    </group>
  );
}

function MotorUnit({
  position,
  color: _color,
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
        <cylinderGeometry args={[0.245, 0.28, 0.28, 20]} />
        <EngineeringMaterial
          color={materialColors.frameRed}
          kind="metal"
          dimmed={dimmed}
          selected={selected}
        />
        <SelectionEdges selected={selected} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.205, 0.035, 8, 24]} />
        <EngineeringMaterial color="#329a67" kind="metal" dimmed={dimmed} />
      </mesh>
      {coolingFins.map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 0.267, 0, Math.sin(angle) * 0.267]}
          rotation={[0, -angle, 0]}
          castShadow
        >
          <boxGeometry args={[0.035, 0.21, 0.025]} />
          <EngineeringMaterial color="#7f302e" kind="metal" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[0, 0.135, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.23, 0.055, 16]} />
        <EngineeringMaterial color="#26333a" kind="metal" dimmed={dimmed} selected={selected} />
      </mesh>
      <mesh position={[0, 0.168, 0]} castShadow>
        <cylinderGeometry args={[0.105, 0.118, 0.025, 18]} />
        <EngineeringMaterial color="#172126" kind="metal" dimmed={dimmed} />
      </mesh>
      <mesh position={[0, 0.23, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.18, 16]} />
        <EngineeringMaterial color={materialColors.fastener} kind="metal" dimmed={dimmed} />
      </mesh>
      {mountBolts.map((boltPosition) => (
        <Fastener
          key={boltPosition.join('-')}
          position={boltPosition}
          selected={selected}
          dimmed={dimmed}
        />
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
      <extrudeGeometry
        args={[
          shape,
          {
            depth: 0.024,
            bevelEnabled: true,
            bevelSegments: 1,
            bevelSize: 0.006,
            bevelThickness: 0.006,
            curveSegments: 5,
            steps: 1,
          },
        ]}
      />
      <EngineeringMaterial
        color={selected ? color : '#263139'}
        kind="plastic"
        dimmed={dimmed}
        selected={selected}
      />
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
            radius={0.012}
            smoothness={1}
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
        color="#242d32"
        kind="plastic"
        radius={0.045}
        smoothness={1}
        dimmed={dimmed}
        selected={selected}
      />
      {[-0.42, 0, 0.42].map((y) => (
        <mesh key={y} position={[0, y, 0.782]} castShadow>
          <boxGeometry args={[1.5, 0.025, 0.025]} />
          <EngineeringMaterial color={color} kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[0, -0.52, 0.786]} castShadow>
        <boxGeometry args={[1.12, 0.32, 0.028]} />
        <EngineeringMaterial color="#3d484d" kind="plastic" dimmed={dimmed} />
      </mesh>
      <mesh position={[0, -0.52, 0.806]} castShadow>
        <boxGeometry args={[0.62, 0.11, 0.012]} />
        <EngineeringMaterial color="#d8dfd9" kind="plastic" dimmed={dimmed} />
      </mesh>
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
        radius={0.025}
        smoothness={1}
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
      {[-0.42, 0.42].flatMap((x) => [-0.16, 0.16].map((z) => (
        <mesh key={`${x}-${z}`} position={[x, 0.55, z]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.052, 16]} />
          <EngineeringMaterial color={materialColors.copper} kind="metal" dimmed={dimmed} />
        </mesh>
      )))}
      {[-0.34, 0, 0.34].map((offset) => (
        <mesh key={offset} position={[offset, 0.552, 0]} castShadow>
          <boxGeometry args={[0.052, 0.035, 0.88]} />
          <EngineeringMaterial color="#b79042" kind="metal" dimmed={dimmed} />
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
        radius={0.035}
        smoothness={1}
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
        color={materialColors.boardBlack}
        kind="plastic"
        radius={0.035}
        smoothness={1}
        dimmed={dimmed}
        selected={selected}
      />
      <EngineeringBox
        size={[0.72, 0.08, 0.34]}
        position={[0, 0.8, 0.12]}
        color={color}
        kind="plastic"
        radius={0.012}
        smoothness={1}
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
      {[-0.52, -0.18, 0.18, 0.52].flatMap((x) =>
        [-0.48, 0.48].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.79, z]} castShadow>
            <boxGeometry args={[0.18, 0.035, 0.065]} />
            <EngineeringMaterial color="#0e171c" kind="plastic" dimmed={dimmed} />
          </mesh>
        ))
      )}
      {[-0.64, -0.32, 0, 0.32, 0.64].map((x) => (
        <mesh key={x} position={[x, 0.15, -0.84]} castShadow>
          <boxGeometry args={[0.18, 0.52, 0.16]} />
          <EngineeringMaterial color="#283842" kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
      {[-0.44, -0.22, 0, 0.22, 0.44].map((x) => (
        <mesh key={x} position={[x, 0.775, -0.12]} castShadow>
          <boxGeometry args={[0.1, 0.016, 0.38]} />
          <EngineeringMaterial color="#0b1115" kind="plastic" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh position={[0, 0.79, 0.34]} castShadow>
        <boxGeometry args={[0.48, 0.04, 0.12]} />
        <EngineeringMaterial color="#b9d6cd" kind="plastic" dimmed={dimmed} />
      </mesh>
      {[-0.7, 0.7].flatMap((x) =>
        [-0.6, 0.6].map((z) => (
          <Fastener key={`${x}-${z}`} position={[x, 0.82, z]} selected={selected} dimmed={dimmed} />
        ))
      )}
    </group>
  );
}

function VibrationMountPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <EngineeringBox
        size={[1.55, 0.22, 1.55]}
        color={color}
        kind="carbon"
        radius={0.035}
        smoothness={1}
        dimmed={dimmed}
        selected={selected}
      />
      {[-0.58, 0.58].flatMap((x) =>
        [-0.58, 0.58].map((z) => (
          <group key={`${x}-${z}`} position={[x, 0.24, z]}>
            <mesh position={[0, -0.1, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.18, 0.045, 16]} />
              <EngineeringMaterial color={materialColors.aluminum} kind="metal" dimmed={dimmed} />
            </mesh>
            <mesh castShadow>
              <sphereGeometry args={[0.15, 16, 12]} />
              <EngineeringMaterial
                color={materialColors.rubber}
                kind="rubber"
                dimmed={dimmed}
                selected={selected}
              />
            </mesh>
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.075, 0.12, 12]} />
              <EngineeringMaterial color={materialColors.aluminum} kind="metal" dimmed={dimmed} />
            </mesh>
          </group>
        ))
      )}
    </group>
  );
}

function GpsPart({ color, selected, dimmed }: PartProps) {
  return (
    <group>
      <mesh position={[0, -2.69, 0]} castShadow>
        <cylinderGeometry args={[0.31, 0.34, 0.08, 20]} />
        <EngineeringMaterial color="#1b282f" kind="plastic" dimmed={dimmed} />
      </mesh>
      <mesh position={[0, -1.45, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.18, 2.6, 18]} />
        <EngineeringMaterial color={materialColors.aluminum} kind="metal" dimmed={dimmed} />
      </mesh>
      {[-0.12, 0.12].map((x) => (
        <mesh key={x} position={[x, -1.46, 0]} rotation={[0, 0, x > 0 ? -0.18 : 0.18]} castShadow>
          <boxGeometry args={[0.026, 2.28, 0.028]} />
          <EngineeringMaterial color="#6b7b83" kind="metal" dimmed={dimmed} />
        </mesh>
      ))}
      <mesh castShadow>
        <cylinderGeometry args={[0.9, 0.9, 0.34, 32]} />
        <EngineeringMaterial
          color={materialColors.boardBlack}
          kind="plastic"
          dimmed={dimmed}
          selected={selected}
        />
        <SelectionEdges selected={selected} />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.76, 0.8, 0.07, 32]} />
        <EngineeringMaterial color="#20292b" kind="plastic" dimmed={dimmed} />
      </mesh>
      <mesh position={[0, 0.25, 0.08]} castShadow>
        <boxGeometry args={[0.58, 0.018, 0.28]} />
        <EngineeringMaterial color={color} kind="plastic" dimmed={dimmed} />
      </mesh>
      <mesh position={[0, 0.255, 0.24]} castShadow>
        <boxGeometry args={[0.48, 0.024, 0.1]} />
        <EngineeringMaterial color="#c7d2cf" kind="plastic" dimmed={dimmed} />
      </mesh>
      <mesh position={[0, 0.26, -0.32]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.2, 0.52, 3]} />
        <EngineeringMaterial
          color={materialColors.highlight}
          kind="plastic"
          dimmed={dimmed}
          selected={selected}
        />
      </mesh>
      <EngineeringBox
        size={[0.28, 0.18, 0.34]}
        position={[0.78, -0.02, 0]}
        color="#dbe5e8"
        kind="plastic"
        radius={0.025}
        dimmed={dimmed}
      />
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
        radius={0.035}
        smoothness={1}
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
        radius={0.03}
        smoothness={1}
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
  cleanRender = false,
  ...props
}: PartProps & {
  primitive: ScenePrimitive;
  stationId?: string;
  ghost?: EngineeringGhostMode;
  /** Assembly uses material-defined silhouettes instead of per-submesh edge overlays. */
  cleanRender?: boolean;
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
  return (
    <PartRenderPolicyContext.Provider value={{ showDecorativeEdges: !cleanRender }}>
      <EngineeringRenderMode ghost={ghost}>{part}</EngineeringRenderMode>
    </PartRenderPolicyContext.Provider>
  );
}
