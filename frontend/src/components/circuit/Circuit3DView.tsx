import { useMemo } from 'react';
import styled from '@emotion/styled';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, MapControls, RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import type {
  CircuitComponent,
  CircuitConnectionRule,
  CircuitPort,
  CircuitPortType,
} from '@/components/circuit/model';
import {
  buildCircuit3DLayout,
  getCircuit3DPortSpan,
  getCircuit3DVisualPortSide,
  type Circuit3DDeviceSpec as DeviceSpec,
  type Circuit3DVector as Vec3,
} from '@/components/circuit/Circuit3DLayout';

interface Circuit3DViewProps {
  components: CircuitComponent[];
  connections: CircuitConnectionRule[];
  connectedRuleIds: ReadonlySet<string>;
  activeSourcePortId: string | null;
  validTargetIds: ReadonlySet<string>;
  usedPortIds: ReadonlySet<string>;
  connectable: boolean;
  onSelectPort: (portId: string) => void;
  onAttemptConnection: (fromPortId: string, toPortId: string) => void;
}

const Shell = styled.div`
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #111b20;
`;

const WIRE_COLORS: Record<CircuitPortType, string> = {
  vbat: '#d3463d',
  'regulated-5v': '#e89d32',
  'power-ground': '#30383d',
  'signal-ground': '#89979c',
  pwm: '#e9bf39',
  'uart-tx': '#35a67d',
  'uart-rx': '#3a86be',
  'i2c-sda': '#a178c7',
  'i2c-scl': '#39a7a1',
};

function getMotorOffset(id: string): Vec3 {
  const offsets: Record<string, Vec3> = {
    esc1: [1.42, 0, 1.32],
    esc2: [-1.42, 0, 1.32],
    esc3: [1.42, 0, -1.32],
    esc4: [-1.42, 0, -1.32],
  };
  return offsets[id] ?? [0.9, 0, 0.9];
}

function supportsWebGL() {
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

export function Circuit3DView({
  components,
  connections,
  connectedRuleIds,
  activeSourcePortId,
  validTargetIds,
  usedPortIds,
  connectable,
  onSelectPort,
  onAttemptConnection,
}: Circuit3DViewProps) {
  const webgl = useMemo(supportsWebGL, []);
  const layout = useMemo(() => buildCircuit3DLayout(components), [components]);
  const { specs, positions, ports } = layout;

  if (!webgl) {
    return <Fallback aria-label="3D 工作台不可用">当前设备无法显示 3D 工作台。请使用拓扑视图或端口选择接线。</Fallback>;
  }

  return (
    <Shell>
      <Canvas camera={{ position: [10.4, 8.8, 11.2], fov: 44 }} dpr={[1, 1.5]} shadows>
        <color attach="background" args={['#111b20']} />
        <fog attach="fog" args={['#111b20', 14, 25]} />
        <ambientLight intensity={0.52} />
        <hemisphereLight args={['#d8eceb', '#17252a', 1.2]} />
        <directionalLight position={[4, 9, 5]} intensity={2.7} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} />
        <directionalLight position={[-6, 4, -3]} intensity={0.95} color="#81b8bd" />
        <pointLight position={[1.4, 3.8, -2.6]} intensity={0.6} color="#f2ca82" />
        <Workbench />
        {components.map((component) => (
          <Device key={component.id} component={component} spec={specs.get(component.id)!} />
        ))}
        {ports.map(({ port, position, side }) => {
          return (
            <Terminal
              key={port.id}
              port={port}
              position={position}
              active={activeSourcePortId === port.id}
              target={validTargetIds.has(port.id)}
              used={usedPortIds.has(port.id)}
              showLabel
              side={side}
              enabled={connectable}
              onPress={(event) => {
                event.stopPropagation();
                if (usedPortIds.has(port.id) || !connectable) return;
                if (!activeSourcePortId || activeSourcePortId === port.id) onSelectPort(port.id);
                else onAttemptConnection(activeSourcePortId, port.id);
              }}
            />
          );
        })}
        {connections.filter((connection) => connectedRuleIds.has(connection.id)).map((connection, lane) => {
          const from = positions.get(connection.fromPortId);
          const to = positions.get(connection.toPortId);
          return from && to ? <Cable key={connection.id} from={from} to={to} color={WIRE_COLORS[connection.wireType]} lane={lane} /> : null;
        })}
        {activeSourcePortId ? <PreviewWire from={positions.get(activeSourcePortId)} targets={Array.from(validTargetIds, (id) => positions.get(id)).filter(Boolean) as THREE.Vector3[]} /> : null}
        <ContactShadows position={[0, -0.06, 0]} opacity={0.44} scale={12} blur={2.5} far={5} resolution={512} frames={1} />
        <MapControls makeDefault enableDamping enablePan screenSpacePanning mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }} minDistance={5.8} maxDistance={19} minPolarAngle={0.3} maxPolarAngle={1.35} target={[0, 0.1, 0.1]} />
      </Canvas>
    </Shell>
  );
}

const Fallback = styled.div`
  display: grid;
  place-items: center;
  height: 100%;
  padding: 24px;
  color: ${({ theme }) => theme.colors.textMuted};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  text-align: center;
`;

function Workbench() {
  return (
    <group>
      <mesh position={[0, -0.28, 0]} receiveShadow>
        <boxGeometry args={[13.8, 0.38, 9.4]} />
        <meshStandardMaterial color="#37454a" roughness={0.52} metalness={0.55} />
      </mesh>
      <mesh position={[0, -0.065, 0]} receiveShadow>
        <boxGeometry args={[13.3, 0.08, 8.9]} />
        <meshStandardMaterial color="#1b4147" roughness={0.86} metalness={0.1} />
      </mesh>
      <gridHelper args={[13, 26, '#3c6265', '#285156']} position={[0, -0.018, 0]} />
      {[-6.55, 6.55].map((x) => <mesh key={x} position={[x, -0.02, 0]}><boxGeometry args={[0.1, 0.16, 8.92]} /><meshStandardMaterial color="#8d9da0" metalness={0.75} roughness={0.28} /></mesh>)}
      {[-5.6, -2.8, 0, 2.8, 5.6].map((x) => <mesh key={`slot-${x}`} position={[x, -0.01, -4.05]}><boxGeometry args={[1.62, 0.012, 0.035]} /><meshStandardMaterial color="#0c2025" roughness={0.76} /></mesh>)}
      {[-6.3, 6.3].flatMap((x) => [-4.15, 4.15].map((z) => <mesh key={`${x}-${z}`} position={[x, -0.002, z]} rotation={[-Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.075, 0.075, 0.025, 16]} /><meshStandardMaterial color="#9ba8a8" metalness={0.82} roughness={0.18} /></mesh>))}
      <BenchRuler position={[0, 0.012, 4.28]} />
      <PartsTray position={[5.05, 0.04, 3.45]} />
    </group>
  );
}

function BenchRuler({ position }: { position: Vec3 }) {
  return <group position={position}><mesh><boxGeometry args={[3.55, 0.032, 0.18]} /><meshStandardMaterial color="#c0c7c1" metalness={0.74} roughness={0.24} /></mesh>{Array.from({ length: 19 }, (_, index) => <mesh key={index} position={[-1.6 + index * 0.18, 0.024, 0]}><boxGeometry args={[0.012, 0.025, index % 5 === 0 ? 0.13 : 0.075]} /><meshStandardMaterial color="#28383b" roughness={0.65} /></mesh>)}</group>;
}

function PartsTray({ position }: { position: Vec3 }) {
  return <group position={position}><mesh><boxGeometry args={[1.15, 0.12, 0.7]} /><meshStandardMaterial color="#29373b" roughness={0.48} metalness={0.38} /></mesh><mesh position={[0, 0.068, 0]}><boxGeometry args={[0.98, 0.025, 0.53]} /><meshStandardMaterial color="#101a1d" roughness={0.82} /></mesh>{[-0.3, 0, 0.3].map((x) => <mesh key={x} position={[x, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.075, 0.075, 0.03, 12]} /><meshStandardMaterial color="#c1c6c1" metalness={0.92} roughness={0.17} /></mesh>)}</group>;
}

function Device({ component, spec }: { component: CircuitComponent; spec: DeviceSpec }) {
  const [x, y, z] = spec.position;
  const [width, height, depth] = spec.size;
  const material = deviceMaterial(spec.kind);
  const motorOffset = getMotorOffset(component.id);
  const motorX = x + motorOffset[0];
  const motorZ = z + motorOffset[2];
  const motorDirection = new THREE.Vector3(motorOffset[0], 0, motorOffset[2]).normalize();
  const phaseExitScale = Math.min(
    (width / 2 - 0.025) / Math.max(Math.abs(motorDirection.x), 0.001),
    (depth / 2 - 0.025) / Math.max(Math.abs(motorDirection.z), 0.001)
  );
  const phaseExit: Vec3 = [x + motorDirection.x * (phaseExitScale - 0.06), y + height / 2 + 0.025, z + motorDirection.z * (phaseExitScale - 0.06)];
  const motorEntry: Vec3 = [motorX - motorDirection.x * 0.3, y + 0.22, motorZ - motorDirection.z * 0.3];
  const common = <RoundedBox args={[width, height, depth]} radius={Math.min(height / 2, 0.06)} smoothness={6} position={spec.position} castShadow receiveShadow><meshPhysicalMaterial {...material} /></RoundedBox>;
  const board = spec.kind === 'pdb' || spec.kind === 'controller' || spec.kind === 'power';
  const labelZ = spec.kind === 'controller' || spec.kind === 'power' || spec.kind === 'gps' ? z + depth * 0.38 : spec.kind === 'esc' ? z + depth * 0.28 : z;
  const integratedMark = spec.kind === 'battery' || spec.kind === 'receiver';
  return <group>
    {common}
    {board ? <mesh position={[x, y + height / 2 + 0.012, z]} receiveShadow><boxGeometry args={[width - 0.12, 0.025, depth - 0.12]} /><meshPhysicalMaterial color={spec.kind === 'power' ? '#216a4d' : '#1b7150'} roughness={0.34} metalness={0.2} clearcoat={0.4} clearcoatRoughness={0.25} /></mesh> : null}
    {spec.kind === 'esc' || spec.kind === 'battery' ? null : <CornerFasteners x={x} y={y + height / 2 + 0.035} z={z} width={width} depth={depth} />}
    <ConnectorRails component={component} spec={spec} />
    {spec.kind === 'pdb' ? <PdbDetails x={x} y={y} z={z} /> : null}{spec.kind === 'controller' ? <ControllerDetails x={x} y={y} z={z} /> : null}{spec.kind === 'esc' ? <><EscDetails x={x} y={y} z={z} /><EscPhaseSocket position={phaseExit} direction={[motorDirection.x, 0, motorDirection.z]} /><MotorAssembly x={motorX} y={y + 0.2} z={motorZ} motor={component.id.slice(-1)} inletDirection={[-motorDirection.x, 0, -motorDirection.z]} /><PhaseLeads from={phaseExit} to={motorEntry} /></> : null}{spec.kind === 'battery' ? <BatteryDetails x={x} y={y} z={z} /> : null}{spec.kind === 'receiver' ? <ReceiverDetails x={x} y={y} z={z} /> : null}{spec.kind === 'gps' ? <GpsDetails x={x} y={y} z={z} /> : null}{spec.kind === 'power' ? <PowerDetails x={x} y={y} z={z} /> : null}
    {integratedMark ? null : <Silkscreen position={[x, y + height / 2 + 0.043, labelZ]} label={deviceMark(component.id, component.name)} size={spec.kind === 'controller' ? 0.075 : spec.kind === 'esc' ? 0.055 : Math.min(0.12, width / 13)} />}
  </group>;
}

function CornerFasteners({ x, y, z, width, depth }: { x: number; y: number; z: number; width: number; depth: number }) {
  const points = [[-width / 2 + 0.13, -depth / 2 + 0.13], [width / 2 - 0.13, -depth / 2 + 0.13], [-width / 2 + 0.13, depth / 2 - 0.13], [width / 2 - 0.13, depth / 2 - 0.13]] as const;
  return <>{points.map(([dx, dz]) => <mesh key={`${dx}-${dz}`} position={[x + dx, y, z + dz]} castShadow><cylinderGeometry args={[0.045, 0.045, 0.018, 16]} /><meshPhysicalMaterial color="#c6cfcd" metalness={0.92} roughness={0.16} clearcoat={0.35} /></mesh>)}</>;
}

function EscPhaseSocket({ position, direction }: { position: Vec3; direction: Vec3 }) {
  const axis = new THREE.Vector3(...direction).normalize();
  const tangent = new THREE.Vector3(-axis.z, 0, axis.x);
  return <group>
    <mesh position={position} rotation={[0, -Math.atan2(axis.z, axis.x), 0]} castShadow><boxGeometry args={[0.2, 0.075, 0.22]} /><meshPhysicalMaterial color="#10171a" roughness={0.42} metalness={0.3} clearcoat={0.2} /></mesh>
    {[-0.07, 0, 0.07].map((offset, index) => <mesh key={offset} position={[position[0] + tangent.x * offset, position[1] + 0.045, position[2] + tangent.z * offset]}><cylinderGeometry args={[0.026, 0.026, 0.028, 12]} /><meshPhysicalMaterial color={['#d0a237', '#c94e45', '#3e4648'][index]} metalness={0.68} roughness={0.22} /></mesh>)}
  </group>;
}

/** Reference-inspired outrunner motor: anodized bell, exposed stator blocks, shaft and mounting screws. */
function MotorAssembly({ x, y, z, motor, inletDirection }: { x: number; y: number; z: number; motor: string; inletDirection: Vec3 }) {
  const coilSlots = Array.from({ length: 8 }, (_, index) => (index * Math.PI) / 4);
  const screwSlots = Array.from({ length: 4 }, (_, index) => (index * Math.PI) / 2 + Math.PI / 4);
  const inlet = new THREE.Vector3(...inletDirection).normalize();
  const tangent = new THREE.Vector3(-inlet.z, 0, inlet.x);
  return <group position={[x, y, z]}>
    <mesh position={[0, 0.08, 0]} castShadow><cylinderGeometry args={[0.36, 0.33, 0.2, 32]} /><meshPhysicalMaterial color="#13a9c4" roughness={0.2} metalness={0.72} clearcoat={0.68} clearcoatRoughness={0.18} /></mesh>
    <mesh position={[0, 0.19, 0]} castShadow><cylinderGeometry args={[0.29, 0.29, 0.045, 32]} /><meshPhysicalMaterial color="#0b6575" roughness={0.26} metalness={0.7} clearcoat={0.45} /></mesh>
    <mesh position={[0, 0.235, 0]}><cylinderGeometry args={[0.095, 0.095, 0.065, 20]} /><meshPhysicalMaterial color="#b9c4c2" roughness={0.2} metalness={0.85} /></mesh>
    {coilSlots.map((angle) => <mesh key={angle} position={[Math.cos(angle) * 0.195, 0.218, Math.sin(angle) * 0.195]} rotation={[0, -angle, 0]}><boxGeometry args={[0.105, 0.028, 0.16]} /><meshStandardMaterial color="#20282b" roughness={0.48} metalness={0.42} /></mesh>)}
    {screwSlots.map((angle) => <mesh key={angle} position={[Math.cos(angle) * 0.255, 0.235, Math.sin(angle) * 0.255]}><cylinderGeometry args={[0.028, 0.028, 0.018, 12]} /><meshPhysicalMaterial color="#d4dcda" roughness={0.16} metalness={0.9} /></mesh>)}
    <mesh position={[0, -0.06, 0]}><cylinderGeometry args={[0.045, 0.045, 0.18, 16]} /><meshStandardMaterial color="#879492" metalness={0.82} roughness={0.2} /></mesh>
    {[-0.07, 0, 0.07].map((offset, index) => <mesh key={`phase-pad-${offset}`} position={[inlet.x * 0.3 + tangent.x * offset, 0.01, inlet.z * 0.3 + tangent.z * offset]}><boxGeometry args={[0.055, 0.028, 0.055]} /><meshPhysicalMaterial color={['#d0a237', '#c94e45', '#3e4648'][index]} metalness={0.66} roughness={0.24} /></mesh>)}
    <Text position={[0, 0.26, 0.04]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.07} color="#e1fbff" anchorX="center" anchorY="middle" depthOffset={-1}>M{motor}</Text>
  </group>;
}

function PhaseLeads({ from, to }: { from: Vec3; to: Vec3 }) {
  const colors = ['#e3b337', '#c54a43', '#343b3d'];
  const startBase = new THREE.Vector3(...from);
  const endBase = new THREE.Vector3(...to);
  const direction = endBase.clone().sub(startBase).setY(0).normalize();
  const tangent = new THREE.Vector3(-direction.z, 0, direction.x);
  return <>{colors.map((color, index) => {
    const offset = (index - 1) * 0.07;
    const start = startBase.clone().addScaledVector(tangent, offset).setY(from[1] + index * 0.018);
    const end = endBase.clone().addScaledVector(tangent, offset).setY(to[1] + index * 0.018);
    return <mesh key={color} geometry={createCableGeometry(start, end, 0.025, false)} castShadow><meshStandardMaterial color={color} roughness={0.34} metalness={0.12} /></mesh>;
  })}</>;
}

function deviceMaterial(kind: string) {
  if (kind === 'pdb' || kind === 'power') return { color: '#185d42', roughness: 0.38, metalness: 0.16, clearcoat: 0.28, clearcoatRoughness: 0.42 };
  if (kind === 'esc') return { color: '#23272b', roughness: 0.62, metalness: 0.16, clearcoat: 0.12, clearcoatRoughness: 0.5 };
  if (kind === 'battery') return { color: '#202c48', roughness: 0.54, metalness: 0.06, clearcoat: 0.38, clearcoatRoughness: 0.34 };
  if (kind === 'gps') return { color: '#d5d7d0', roughness: 0.34, metalness: 0.12, clearcoat: 0.46, clearcoatRoughness: 0.22 };
  return { color: '#303b40', roughness: 0.4, metalness: 0.38, clearcoat: 0.26, clearcoatRoughness: 0.34 };
}

function deviceMark(id: string, fallback: string) {
  const marks: Record<string, string> = { controller: 'PIXHAWK 6C', pdb: 'POWER DISTRIBUTION', 'power-module': 'POWER MODULE', battery: 'LiPo 4S', receiver: 'S.BUS RX', gps: 'GPS / COMPASS' };
  return marks[id] ?? (id.startsWith('esc') ? `ESC ${id.slice(3)}` : fallback.slice(0, 16));
}

function Silkscreen({ position, label, size = 0.12 }: { position: Vec3; label: string; size?: number }) {
  return <Text position={position} rotation={[-Math.PI / 2, 0, 0]} fontSize={size} color="#dce7e5" anchorX="center" anchorY="middle" depthOffset={-1} outlineWidth={0.001} outlineColor="#0d1518">{label}</Text>;
}

function ConnectorRails({ component, spec }: { component: CircuitComponent; spec: DeviceSpec }) {
  const [x, y, z] = spec.position;
  const [width, height, depth] = spec.size;
  return <>{(['left', 'right'] as const).map((side) => {
    const ports = component.ports.filter(
      (port) => getCircuit3DVisualPortSide(component, spec, port) === side
    );
    if (!ports.length) return null;
    const railX = x + (side === 'left' ? -width / 2 - 0.08 : width / 2 + 0.08);
    const length = getCircuit3DPortSpan(depth, ports.length);
    return <group key={side}><mesh position={[railX, y + height / 2 - 0.01, z]} castShadow><boxGeometry args={[0.24, 0.12, length + 0.08]} /><meshPhysicalMaterial color="#0a1215" roughness={0.4} metalness={0.34} clearcoat={0.3} /></mesh>{ports.map((port, index) => { const fraction = ports.length === 1 ? 0.5 : index / (ports.length - 1); const railZ = z - length / 2 + 0.07 + fraction * (length - 0.14); return <group key={port.id}><mesh position={[railX, y + height / 2 + 0.043, railZ]}><boxGeometry args={[0.17, 0.018, 0.034]} /><meshStandardMaterial color={WIRE_COLORS[port.type]} emissive={WIRE_COLORS[port.type]} emissiveIntensity={0.12} metalness={0.76} roughness={0.18} /></mesh><mesh position={[railX, y + height / 2 + 0.053, railZ]}><boxGeometry args={[0.08, 0.012, 0.052]} /><meshStandardMaterial color="#c9d2ce" metalness={0.9} roughness={0.16} /></mesh></group>; })}</group>;
  })}</>;
}

function PdbDetails({ x, y, z }: { x: number; y: number; z: number }) {
  const mosfets = [-0.34, 0, 0.34].flatMap((dx) => [-0.32, 0.32].map((dz) => [dx, dz] as const));
  return <group>
    {[-0.5, 0.5].map((offset) => <mesh key={offset} position={[x + offset, y + 0.09, z]}><boxGeometry args={[0.06, 0.024, 1.02]} /><meshStandardMaterial color="#d09a3c" metalness={0.82} roughness={0.22} /></mesh>)}
    {mosfets.map(([dx, dz]) => <group key={`${dx}-${dz}`}>
      <mesh position={[x + dx, y + 0.105, z + dz]} castShadow><boxGeometry args={[0.16, 0.032, 0.12]} /><meshPhysicalMaterial color="#11191c" roughness={0.32} metalness={0.42} clearcoat={0.18} /></mesh>
      {[-0.05, 0, 0.05].map((pin) => <mesh key={pin} position={[x + dx + pin, y + 0.086, z + dz - 0.08]}><boxGeometry args={[0.025, 0.012, 0.05]} /><meshStandardMaterial color="#bdc6c3" metalness={0.88} roughness={0.15} /></mesh>)}
    </group>)}
    {[-0.58, 0.58].flatMap((dx) => [-0.47, 0.47].map((dz) => <mesh key={`${dx}-${dz}`} position={[x + dx, y + 0.09, z + dz]}><cylinderGeometry args={[0.045, 0.045, 0.03, 16]} /><meshStandardMaterial color="#b5bfc1" metalness={0.9} roughness={0.18} /></mesh>))}
    <mesh position={[x, y + 0.105, z + 0.48]}><boxGeometry args={[0.48, 0.036, 0.12]} /><meshPhysicalMaterial color="#d5a13d" metalness={0.75} roughness={0.23} /></mesh>
    <mesh position={[x, y + 0.108, z - 0.48]}><boxGeometry args={[0.42, 0.034, 0.1]} /><meshPhysicalMaterial color="#c4cbc8" metalness={0.84} roughness={0.18} /></mesh>
  </group>;
}
function ControllerDetails({ x, y, z }: { x: number; y: number; z: number }) {
  const top = y + 0.17;
  const pinOffsets = [-0.135, -0.045, 0.045, 0.135];
  const passives = [
    [-0.6, -0.38], [-0.48, -0.38], [-0.36, -0.38],
    [0.36, -0.38], [0.48, -0.38], [0.6, -0.38],
    [-0.58, 0.14], [-0.46, 0.14], [0.48, 0.14], [0.6, 0.14],
  ] as const;
  return <group>
    <mesh position={[x - 0.18, top, z - 0.11]} castShadow><boxGeometry args={[0.36, 0.038, 0.36]} /><meshPhysicalMaterial color="#11181b" roughness={0.3} metalness={0.42} clearcoat={0.2} /></mesh>
    {pinOffsets.flatMap((offset) => [
      <mesh key={`mx-${offset}`} position={[x - 0.18 + offset, top - 0.002, z - 0.31]}><boxGeometry args={[0.045, 0.016, 0.065]} /><meshStandardMaterial color="#b9c2bf" metalness={0.88} roughness={0.16} /></mesh>,
      <mesh key={`px-${offset}`} position={[x - 0.18 + offset, top - 0.002, z + 0.09]}><boxGeometry args={[0.045, 0.016, 0.065]} /><meshStandardMaterial color="#b9c2bf" metalness={0.88} roughness={0.16} /></mesh>,
      <mesh key={`mz-${offset}`} position={[x - 0.38, top - 0.002, z - 0.11 + offset]}><boxGeometry args={[0.065, 0.016, 0.045]} /><meshStandardMaterial color="#b9c2bf" metalness={0.88} roughness={0.16} /></mesh>,
      <mesh key={`pz-${offset}`} position={[x + 0.02, top - 0.002, z - 0.11 + offset]}><boxGeometry args={[0.065, 0.016, 0.045]} /><meshStandardMaterial color="#b9c2bf" metalness={0.88} roughness={0.16} /></mesh>,
    ])}
    <mesh position={[x + 0.34, top, z - 0.12]} castShadow><boxGeometry args={[0.2, 0.032, 0.2]} /><meshPhysicalMaterial color="#252d2f" roughness={0.28} metalness={0.5} clearcoat={0.18} /></mesh>
    <mesh position={[x + 0.35, top, z + 0.2]}><boxGeometry args={[0.22, 0.026, 0.09]} /><meshPhysicalMaterial color="#c5cbc8" roughness={0.2} metalness={0.82} /></mesh>
    <mesh position={[x + 0.02, top, z + 0.18]}><boxGeometry args={[0.13, 0.026, 0.08]} /><meshStandardMaterial color="#202729" roughness={0.38} metalness={0.38} /></mesh>
    {passives.map(([dx, dz], index) => <mesh key={`${dx}-${dz}`} position={[x + dx, top - 0.006, z + dz]}><boxGeometry args={[index % 3 === 0 ? 0.07 : 0.055, 0.018, 0.035]} /><meshStandardMaterial color={index % 3 === 0 ? '#d8d0b0' : '#2b3334'} roughness={0.48} metalness={index % 3 === 0 ? 0.3 : 0.16} /></mesh>)}
    {[-0.56, 0.56].flatMap((dx) => [-0.46, 0.46].map((dz) => <mesh key={`${dx}-${dz}`} position={[x + dx, top, z + dz]}><cylinderGeometry args={[0.032, 0.032, 0.025, 16]} /><meshStandardMaterial color="#c6d2d0" metalness={0.72} roughness={0.22} /></mesh>))}
    <mesh position={[x - 0.18, top - 0.014, z + 0.3]}><boxGeometry args={[0.55, 0.009, 0.015]} /><meshStandardMaterial color="#c89a38" metalness={0.72} roughness={0.22} /></mesh>
  </group>;
}
function EscDetails({ x, y, z }: { x: number; y: number; z: number }) {
  return <group>
    <RoundedBox args={[0.82, 0.045, 0.48]} radius={0.035} smoothness={4} position={[x, y + 0.14, z]} castShadow><meshPhysicalMaterial color="#414b4f" roughness={0.28} metalness={0.68} clearcoat={0.18} /></RoundedBox>
    {[-0.3, -0.16, 0.16, 0.3].map((offset) => <mesh key={offset} position={[x + offset, y + 0.18, z]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.024, 0.38, 4, 10]} /><meshPhysicalMaterial color="#758084" metalness={0.76} roughness={0.22} clearcoat={0.12} /></mesh>)}
    {[-0.19, 0.19].map((zOffset) => <mesh key={zOffset} position={[x - 0.42, y + 0.17, z + zOffset]}><cylinderGeometry args={[0.04, 0.04, 0.065, 18]} /><meshPhysicalMaterial color="#222a2d" metalness={0.52} roughness={0.28} /></mesh>)}
    {[-0.39, 0.39].map((offset) => <mesh key={offset} position={[x + offset, y + 0.185, z]}><cylinderGeometry args={[0.025, 0.025, 0.02, 12]} /><meshStandardMaterial color="#c5cecb" metalness={0.84} roughness={0.17} /></mesh>)}
  </group>;
}
function BatteryDetails({ x, y, z }: { x: number; y: number; z: number }) {
  return <group>
    {[-0.58, -0.19, 0.19, 0.58].map((offset) => <RoundedBox key={offset} args={[0.34, 0.075, 0.82]} radius={0.065} smoothness={4} position={[x + offset, y + 0.31, z]}><meshPhysicalMaterial color="#2a3c62" roughness={0.42} metalness={0.06} clearcoat={0.38} clearcoatRoughness={0.28} /></RoundedBox>)}
    {[-0.44, 0.44].map((offset) => <RoundedBox key={offset} args={[0.11, 0.038, 0.9]} radius={0.018} smoothness={3} position={[x + offset, y + 0.365, z]}><meshPhysicalMaterial color="#c4cdd0" roughness={0.3} metalness={0.38} /></RoundedBox>)}
    {[-0.72, 0.72].map((offset) => <RoundedBox key={offset} args={[0.13, 0.045, 0.92]} radius={0.025} smoothness={3} position={[x + offset, y + 0.345, z]}><meshStandardMaterial color="#121922" roughness={0.7} /></RoundedBox>)}
    <RoundedBox args={[0.5, 0.025, 0.22]} radius={0.025} smoothness={3} position={[x, y + 0.385, z + 0.2]}><meshPhysicalMaterial color="#d8dfdd" roughness={0.46} metalness={0.06} /></RoundedBox>
    <Text position={[x, y + 0.402, z + 0.2]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.055} color="#233041" anchorX="center" anchorY="middle" depthOffset={-2}>4S 4000mAh</Text>
    <RoundedBox args={[0.26, 0.15, 0.28]} radius={0.035} smoothness={3} position={[x + 1.03, y + 0.11, z]}><meshPhysicalMaterial color="#e09c2e" roughness={0.32} metalness={0.18} clearcoat={0.35} /></RoundedBox>
    {[-0.08, 0.08].map((zOffset, index) => <mesh key={zOffset} position={[x + 1.24, y + 0.12, z + zOffset]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.034, 0.034, 0.3, 12]} /><meshStandardMaterial color={index ? '#22282b' : '#c5423b'} roughness={0.45} /></mesh>)}
  </group>;
}
function ReceiverDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group>{[-0.22, 0.22].map((offset) => <group key={offset}><mesh position={[x + offset, y + 0.31, z - 0.03]} rotation={[0, 0, offset > 0 ? -0.48 : 0.48]}><cylinderGeometry args={[0.014, 0.014, 0.78, 8]} /><meshStandardMaterial color="#343c42" metalness={0.55} roughness={0.32} /></mesh><mesh position={[x + offset * 1.45, y + 0.31, z - 0.38]}><sphereGeometry args={[0.026, 10, 10]} /><meshStandardMaterial color="#c9d0ca" metalness={0.65} roughness={0.22} /></mesh></group>)}<mesh position={[x, y + 0.15, z]}><boxGeometry args={[0.34, 0.045, 0.28]} /><meshPhysicalMaterial color="#172024" roughness={0.38} metalness={0.42} clearcoat={0.26} /></mesh><mesh position={[x, y + 0.19, z]}><sphereGeometry args={[0.042, 12, 12]} /><meshStandardMaterial color="#61c682" emissive="#226b3c" emissiveIntensity={0.7} /></mesh><mesh position={[x, y + 0.18, z - 0.2]}><boxGeometry args={[0.38, 0.035, 0.07]} /><meshStandardMaterial color="#151e20" roughness={0.55} /></mesh><Text position={[x, y + 0.205, z + 0.08]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.055} color="#d9e6e4" anchorX="center" anchorY="middle" depthOffset={-1}>S.BUS RX</Text></group>; }
function GpsDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group><RoundedBox args={[0.64, 0.07, 0.64]} radius={0.045} smoothness={4} position={[x, y + 0.18, z]} castShadow><meshPhysicalMaterial color="#e5e5de" roughness={0.36} metalness={0.06} clearcoat={0.28} /></RoundedBox><mesh position={[x, y + 0.222, z]}><cylinderGeometry args={[0.17, 0.17, 0.012, 32]} /><meshStandardMaterial color="#c4c9c1" metalness={0.34} roughness={0.25} /></mesh><mesh position={[x - 0.31, y + 0.17, z - 0.31]}><boxGeometry args={[0.17, 0.035, 0.12]} /><meshPhysicalMaterial color="#c5cbc8" metalness={0.78} roughness={0.18} /></mesh><mesh position={[x, y + 0.232, z - 0.23]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.045, 0.12, 3]} /><meshStandardMaterial color="#3872a8" roughness={0.36} metalness={0.28} /></mesh></group>; }
function PowerDetails({ x, y, z }: { x: number; y: number; z: number }) {
  const pins = [-0.12, -0.04, 0.04, 0.12];
  return <group>
    <mesh position={[x - 0.3, y + 0.18, z - 0.06]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[0.12, 0.04, 10, 28]} /><meshPhysicalMaterial color="#c48b36" roughness={0.3} metalness={0.55} clearcoat={0.16} /></mesh>
    <mesh position={[x + 0.22, y + 0.17, z - 0.08]}><boxGeometry args={[0.28, 0.034, 0.22]} /><meshPhysicalMaterial color="#151d20" roughness={0.3} metalness={0.4} clearcoat={0.18} /></mesh>
    {pins.flatMap((offset) => [<mesh key={`l-${offset}`} position={[x + 0.05, y + 0.16, z - 0.08 + offset]}><boxGeometry args={[0.07, 0.014, 0.025]} /><meshStandardMaterial color="#bac3c0" metalness={0.86} roughness={0.16} /></mesh>, <mesh key={`r-${offset}`} position={[x + 0.39, y + 0.16, z - 0.08 + offset]}><boxGeometry args={[0.07, 0.014, 0.025]} /><meshStandardMaterial color="#bac3c0" metalness={0.86} roughness={0.16} /></mesh>])}
    <mesh position={[x, y + 0.17, z + 0.23]}><boxGeometry args={[0.34, 0.03, 0.09]} /><meshPhysicalMaterial color="#c9ceca" metalness={0.82} roughness={0.18} /></mesh>
    {[-0.45, 0.45].map((offset) => <mesh key={offset} position={[x + offset, y + 0.18, z + 0.16]}><cylinderGeometry args={[0.055, 0.055, 0.08, 18]} /><meshStandardMaterial color="#273033" metalness={0.46} roughness={0.32} /></mesh>)}
  </group>;
}

function Terminal({ port, position, active, target, used, showLabel, side, enabled, onPress }: { port: CircuitPort; position: THREE.Vector3; active: boolean; target: boolean; used: boolean; showLabel: boolean; side: CircuitPort['side']; enabled: boolean; onPress: (event: ThreeEvent<MouseEvent>) => void }) {
  const color = used ? '#69767a' : active ? '#f6fbff' : target ? '#63dba0' : WIRE_COLORS[port.type];
  const displayLabel = port.id.startsWith('esc') ? port.pin : port.label;
  const labelSize = Math.max(0.046, Math.min(0.066, 0.25 / Math.max(displayLabel.length, 3)));
  const direction = side === 'left' ? -1 : 1;
  const labelX = direction * 0.2;
  return <group position={position.toArray()}><mesh position={[0, 0.012, 0]} castShadow><boxGeometry args={[0.18, 0.065, 0.14]} /><meshPhysicalMaterial color="#0b1114" roughness={0.38} metalness={0.32} clearcoat={0.26} transparent opacity={enabled || used ? 1 : 0.42} /></mesh><mesh onClick={onPress} position={[0, 0.052, 0]} castShadow><boxGeometry args={[target || active ? 0.1 : 0.07, 0.032, 0.08]} /><meshStandardMaterial color={color} emissive={target || active ? color : '#000000'} emissiveIntensity={target || active ? 0.7 : 0} metalness={0.82} roughness={0.16} transparent opacity={enabled || used ? 1 : 0.42} /></mesh><Text position={[0, 0.074, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.04} color="#ffffff" anchorX="center" anchorY="middle" depthOffset={-2} outlineWidth={0.0015} outlineColor="#081013">{port.pin}</Text>{showLabel ? <group><mesh position={[labelX + direction * 0.06, 0.044, 0.05]}><boxGeometry args={[0.28, 0.012, 0.085]} /><meshPhysicalMaterial color="#071014" roughness={0.52} metalness={0.18} transparent opacity={0.92} /></mesh><Text position={[labelX, 0.056, 0.05]} rotation={[-Math.PI / 2, 0, 0]} fontSize={labelSize} color="#f2fbf8" anchorX={side === 'left' ? 'right' : 'left'} anchorY="middle" depthOffset={-2} maxWidth={0.26} outlineWidth={0.0015} outlineColor="#071014">{displayLabel}</Text></group> : null}</group>;
}

function Cable({ from, to, color, lane }: { from: THREE.Vector3; to: THREE.Vector3; color: string; lane: number }) {
  const geometry = useMemo(() => createCableGeometry(from, to, 0.034, true, lane), [from, lane, to]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={color} roughness={0.38} metalness={0.08} /></mesh>;
}

function PreviewWire({ from, targets }: { from: THREE.Vector3 | undefined; targets: THREE.Vector3[] }) {
  if (!from) return null;
  return <>{targets.map((target, index) => <mesh key={index} geometry={createCableGeometry(from, target, 0.02, true, index)}><meshStandardMaterial color="#a8f0ca" transparent opacity={0.6} roughness={0.34} /></mesh>)}</>;
}

function createCableGeometry(from: THREE.Vector3, to: THREE.Vector3, radius = 0.034, raised = true, lane = 0) {
  const distance = from.distanceTo(to);
  if (!raised) {
    const middle = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, Math.min(0.14, distance * 0.08), 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, middle, to]), 24, radius, 8, false);
  }

  const laneStep = lane === 0 ? 0 : Math.ceil(lane / 2) * (lane % 2 === 1 ? 0.16 : -0.16);
  const bridgeY = Math.max(from.y, to.y) + Math.min(1.35, 0.42 + distance * 0.08 + (lane % 4) * 0.1);
  const liftedFrom = new THREE.Vector3(from.x, bridgeY, from.z);
  const liftedTo = new THREE.Vector3(to.x, bridgeY, to.z);
  const horizontalFirst = Math.abs(to.x - from.x) >= Math.abs(to.z - from.z);
  const channelFrom = horizontalFirst
    ? new THREE.Vector3(from.x, bridgeY, from.z + laneStep)
    : new THREE.Vector3(from.x + laneStep, bridgeY, from.z);
  const channelTo = horizontalFirst
    ? new THREE.Vector3(to.x, bridgeY, from.z + laneStep)
    : new THREE.Vector3(from.x + laneStep, bridgeY, to.z);
  const points = [from, liftedFrom, channelFrom, channelTo, liftedTo, to].filter((point, index, all) => index === 0 || point.distanceToSquared(all[index - 1]) > 0.000001);
  const path = createRoundedCablePath(points, 0.18);
  return new THREE.TubeGeometry(path, 64, radius, 10, false);
}

function createRoundedCablePath(points: THREE.Vector3[], maxRadius: number) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cursor = points[0];
  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1];
    const corner = points[index];
    const next = points[index + 1];
    const incoming = corner.clone().sub(previous);
    const outgoing = next.clone().sub(corner);
    const radius = Math.min(maxRadius, incoming.length() * 0.28, outgoing.length() * 0.28);
    const before = corner.clone().addScaledVector(incoming.normalize(), -radius);
    const after = corner.clone().addScaledVector(outgoing.normalize(), radius);
    if (cursor.distanceToSquared(before) > 0.000001) path.add(new THREE.LineCurve3(cursor, before));
    path.add(new THREE.QuadraticBezierCurve3(before, corner, after));
    cursor = after;
  }
  const last = points[points.length - 1];
  if (cursor.distanceToSquared(last) > 0.000001) path.add(new THREE.LineCurve3(cursor, last));
  return path;
}
