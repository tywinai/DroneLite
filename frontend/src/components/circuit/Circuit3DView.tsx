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

type Vec3 = [number, number, number];
type DeviceSpec = { position: Vec3; size: Vec3; kind: string };

const WORKBENCH_LAYOUT: Record<string, DeviceSpec> = {
  controller: { position: [0, 0.38, -0.2], size: [2.1, 0.32, 1.48], kind: 'controller' },
  pdb: { position: [-2.55, 0.23, 0.85], size: [1.72, 0.12, 1.45], kind: 'pdb' },
  'power-module': { position: [-2.55, 0.28, -1.6], size: [1.4, 0.3, 0.85], kind: 'power' },
  battery: { position: [-0.5, 0.32, 2.3], size: [2.2, 0.55, 1.15], kind: 'battery' },
  receiver: { position: [2.7, 0.28, 1.45], size: [1.05, 0.24, 0.72], kind: 'receiver' },
  gps: { position: [2.65, 0.28, -1.38], size: [1.1, 0.24, 1.1], kind: 'gps' },
  esc1: { position: [-4.35, 0.25, -1.8], size: [1.28, 0.25, 0.68], kind: 'esc' },
  esc2: { position: [-4.35, 0.25, -0.58], size: [1.28, 0.25, 0.68], kind: 'esc' },
  esc3: { position: [-4.35, 0.25, 0.64], size: [1.28, 0.25, 0.68], kind: 'esc' },
  esc4: { position: [-4.35, 0.25, 1.86], size: [1.28, 0.25, 0.68], kind: 'esc' },
};

function genericSpec(index: number): DeviceSpec {
  const column = index % 3;
  const row = Math.floor(index / 3);
  return { position: [-2.6 + column * 2.6, 0.28, -1.6 + row * 2.4], size: [1.55, 0.3, 0.95], kind: 'generic' };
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

function getDeviceSpecs(components: CircuitComponent[]) {
  return new Map(components.map((component, index) => [component.id, WORKBENCH_LAYOUT[component.id] ?? genericSpec(index)]));
}

function buildPortPositions(components: CircuitComponent[], specs: Map<string, DeviceSpec>) {
  const positions = new Map<string, THREE.Vector3>();
  components.forEach((component) => {
    const spec = specs.get(component.id);
    if (!spec) return;
    const left = component.ports.filter((port) => port.side === 'left');
    const right = component.ports.filter((port) => port.side === 'right');
    ([left, right] as const).forEach((ports, side) => {
      ports.forEach((port, index) => {
        const fraction = ports.length === 1 ? 0.5 : index / (ports.length - 1);
        const x = spec.position[0] + (side === 0 ? -spec.size[0] / 2 - 0.08 : spec.size[0] / 2 + 0.08);
        const y = spec.position[1] + spec.size[1] / 2 + 0.03;
        const z = spec.position[2] - spec.size[2] / 2 + 0.12 + fraction * (spec.size[2] - 0.24);
        positions.set(port.id, new THREE.Vector3(x, y, z));
      });
    });
  });
  return positions;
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
  const specs = useMemo(() => getDeviceSpecs(components), [components]);
  const positions = useMemo(() => buildPortPositions(components, specs), [components, specs]);

  if (!webgl) {
    return <Fallback aria-label="3D 工作台不可用">当前设备无法显示 3D 工作台。请使用拓扑视图或端口选择接线。</Fallback>;
  }

  return (
    <Shell>
      <Canvas camera={{ position: [8.6, 7.5, 9.2], fov: 42 }} dpr={[1, 1.5]} shadows>
        <color attach="background" args={['#111b20']} />
        <fog attach="fog" args={['#111b20', 11, 20]} />
        <ambientLight intensity={0.8} />
        <hemisphereLight args={['#d8eceb', '#17252a', 1.05]} />
        <directionalLight position={[4, 8, 5]} intensity={2.35} castShadow shadow-mapSize={[2048, 2048]} />
        <directionalLight position={[-6, 4, -3]} intensity={0.82} color="#81b8bd" />
        <pointLight position={[1.4, 3.8, -2.6]} intensity={0.42} color="#f2ca82" />
        <Workbench />
        {components.map((component) => (
          <Device key={component.id} component={component} spec={specs.get(component.id)!} />
        ))}
        {components.flatMap((component) => component.ports).map((port) => {
          const position = positions.get(port.id);
          if (!position) return null;
          return (
            <Terminal
              key={port.id}
              port={port}
              position={position}
              active={activeSourcePortId === port.id}
              target={validTargetIds.has(port.id)}
              used={usedPortIds.has(port.id)}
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
        {connections.filter((connection) => connectedRuleIds.has(connection.id)).map((connection) => {
          const from = positions.get(connection.fromPortId);
          const to = positions.get(connection.toPortId);
          return from && to ? <Cable key={connection.id} from={from} to={to} color={WIRE_COLORS[connection.wireType]} /> : null;
        })}
        {activeSourcePortId ? <PreviewWire from={positions.get(activeSourcePortId)} targets={Array.from(validTargetIds, (id) => positions.get(id)).filter(Boolean) as THREE.Vector3[]} /> : null}
        <ContactShadows position={[0, -0.06, 0]} opacity={0.44} scale={12} blur={2.5} far={5} resolution={512} frames={1} />
        <MapControls makeDefault enableDamping enablePan screenSpacePanning mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }} minDistance={4.8} maxDistance={15.5} minPolarAngle={0.3} maxPolarAngle={1.35} target={[0, 0.1, 0.1]} />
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
        <boxGeometry args={[11.2, 0.38, 7.4]} />
        <meshStandardMaterial color="#37454a" roughness={0.52} metalness={0.55} />
      </mesh>
      <mesh position={[0, -0.065, 0]} receiveShadow>
        <boxGeometry args={[10.7, 0.08, 6.9]} />
        <meshStandardMaterial color="#18343a" roughness={0.9} metalness={0.08} />
      </mesh>
      <gridHelper args={[10.5, 21, '#33565b', '#24464c']} position={[0, -0.018, 0]} />
      {[-5.25, 5.25].map((x) => <mesh key={x} position={[x, -0.02, 0]}><boxGeometry args={[0.1, 0.16, 6.92]} /><meshStandardMaterial color="#8d9da0" metalness={0.75} roughness={0.28} /></mesh>)}
      {[-4.25, -2.1, 0, 2.1, 4.25].map((x) => <mesh key={`slot-${x}`} position={[x, -0.01, -3.08]}><boxGeometry args={[1.42, 0.012, 0.035]} /><meshStandardMaterial color="#0c2025" roughness={0.76} /></mesh>)}
      {[-5.05, 5.05].flatMap((x) => [-3.15, 3.15].map((z) => <mesh key={`${x}-${z}`} position={[x, -0.002, z]} rotation={[-Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.075, 0.075, 0.025, 16]} /><meshStandardMaterial color="#9ba8a8" metalness={0.82} roughness={0.18} /></mesh>))}
      <BenchRuler position={[0, 0.012, 3.18]} />
      <PartsTray position={[3.95, 0.04, 2.65]} />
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
  const common = <RoundedBox args={[width, height, depth]} radius={Math.min(height / 2, 0.06)} smoothness={4} position={spec.position} castShadow receiveShadow><meshPhysicalMaterial {...material} /></RoundedBox>;
  return <group>{common}<ConnectorRails component={component} spec={spec} />{spec.kind === 'pdb' || spec.kind === 'controller' || spec.kind === 'power' ? <BoardDetailField x={x} y={y + height / 2} z={z} width={width} depth={depth} kind={spec.kind} /> : null}{spec.kind === 'pdb' ? <PdbDetails x={x} y={y} z={z} /> : null}{spec.kind === 'controller' ? <ControllerDetails x={x} y={y} z={z} /> : null}{spec.kind === 'esc' ? <EscDetails x={x} y={y} z={z} /> : null}{spec.kind === 'battery' ? <BatteryDetails x={x} y={y} z={z} /> : null}{spec.kind === 'receiver' ? <ReceiverDetails x={x} y={y} z={z} /> : null}{spec.kind === 'gps' ? <GpsDetails x={x} y={y} z={z} /> : null}{spec.kind === 'power' ? <PowerDetails x={x} y={y} z={z} /> : null}<Silkscreen position={[x, y + height / 2 + 0.018, z]} label={deviceMark(component.id, component.name)} size={Math.min(0.18, width / 9)} /></group>;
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
  return <Text position={position} rotation={[-Math.PI / 2, 0, 0]} fontSize={size} color="#dce7e5" anchorX="center" anchorY="middle" outlineWidth={0.002} outlineColor="#0d1518">{label}</Text>;
}

function BoardDetailField({ x, y, z, width, depth, kind }: { x: number; y: number; z: number; width: number; depth: number; kind: string }) {
  const chipColor = kind === 'power' ? '#202a2c' : '#151d20';
  const traces = Array.from({ length: 4 }, (_, index) => -depth / 2 + 0.2 + index * ((depth - 0.4) / 3));
  return <group>{traces.map((offset) => <mesh key={`trace-${offset}`} position={[x, y + 0.015, z + offset]}><boxGeometry args={[width * 0.52, 0.012, 0.018]} /><meshStandardMaterial color="#c89735" metalness={0.78} roughness={0.2} /></mesh>)}{[-0.3, 0, 0.3].map((dx) => <mesh key={`chip-${dx}`} position={[x + dx, y + 0.04, z - depth * 0.18]}><boxGeometry args={[0.19, 0.055, 0.16]} /><meshPhysicalMaterial color={chipColor} roughness={0.3} metalness={0.45} clearcoat={0.24} /></mesh>)}{[-width / 2 + 0.18, width / 2 - 0.18].flatMap((dx) => [-depth / 2 + 0.16, depth / 2 - 0.16].map((dz) => <mesh key={`${dx}-${dz}`} position={[x + dx, y + 0.025, z + dz]}><cylinderGeometry args={[0.055, 0.055, 0.025, 16]} /><meshStandardMaterial color="#c3c8c6" metalness={0.9} roughness={0.17} /></mesh>))}</group>;
}

function ConnectorRails({ component, spec }: { component: CircuitComponent; spec: DeviceSpec }) {
  const [x, y, z] = spec.position;
  const [width, height, depth] = spec.size;
  return <>{(['left', 'right'] as const).map((side) => {
    const ports = component.ports.filter((port) => port.side === side);
    if (!ports.length) return null;
    const railX = x + (side === 'left' ? -width / 2 - 0.08 : width / 2 + 0.08);
    const length = Math.min(depth - 0.08, Math.max(0.22, ports.length * 0.17));
    return <group key={side}><mesh position={[railX, y + height / 2 - 0.01, z]} castShadow><boxGeometry args={[0.2, 0.095, length]} /><meshPhysicalMaterial color="#0d1518" roughness={0.46} metalness={0.3} clearcoat={0.24} /></mesh>{ports.map((_, index) => { const fraction = ports.length === 1 ? 0.5 : index / (ports.length - 1); const railZ = z - length / 2 + 0.07 + fraction * (length - 0.14); return <mesh key={index} position={[railX, y + height / 2 + 0.043, railZ]}><boxGeometry args={[0.14, 0.012, 0.018]} /><meshStandardMaterial color="#707d7d" metalness={0.86} roughness={0.17} /></mesh>; })}</group>;
  })}</>;
}

function PdbDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group>{[-0.46, 0.46].map((offset) => <mesh key={offset} position={[x + offset, y + 0.09, z]}><boxGeometry args={[0.08, 0.025, 1.06]} /><meshStandardMaterial color="#d09a3c" metalness={0.82} roughness={0.22} /></mesh>)}{[-0.58, 0.58].flatMap((dx) => [-0.47, 0.47].map((dz) => <mesh key={`${dx}-${dz}`} position={[x + dx, y + 0.09, z + dz]}><cylinderGeometry args={[0.06, 0.06, 0.03, 12]} /><meshStandardMaterial color="#b5bfc1" metalness={0.9} roughness={0.18} /></mesh>))}{[-0.27, 0.27].map((dx) => [-0.3, 0.3].map((dz) => <mesh key={`${dx}-${dz}`} position={[x + dx, y + 0.1, z + dz]}><boxGeometry args={[0.22, 0.035, 0.15]} /><meshStandardMaterial color="#111a1c" roughness={0.5} metalness={0.3} /></mesh>))}<mesh position={[x, y + 0.108, z + 0.46]}><boxGeometry args={[0.5, 0.045, 0.18]} /><meshPhysicalMaterial color="#d5a13d" metalness={0.75} roughness={0.23} /></mesh><mesh position={[x, y + 0.13, z - 0.47]}><boxGeometry args={[0.58, 0.06, 0.12]} /><meshStandardMaterial color="#3c2d20" roughness={0.55} /></mesh></group>; }
function ControllerDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group><mesh position={[x, y + 0.2, z]}><boxGeometry args={[0.62, 0.06, 0.62]} /><meshStandardMaterial color="#171d20" roughness={0.42} metalness={0.5} /></mesh><mesh position={[x, y + 0.235, z - 0.04]}><boxGeometry args={[0.34, 0.04, 0.34]} /><meshPhysicalMaterial color="#9ca9a7" metalness={0.72} roughness={0.2} /></mesh>{[-0.68, 0.68].map((offset) => <mesh key={offset} position={[x + offset, y + 0.2, z]}><boxGeometry args={[0.34, 0.1, 0.92]} /><meshStandardMaterial color="#202a2e" roughness={0.36} /></mesh>)}{[-0.75, -0.45, 0.45, 0.75].map((offset) => <mesh key={offset} position={[x + offset, y + 0.23, z + 0.42]}><boxGeometry args={[0.12, 0.08, 0.18]} /><meshStandardMaterial color="#d4d7d2" roughness={0.46} metalness={0.12} /></mesh>)}{[-0.76, 0.76].flatMap((dx) => [-0.48, 0.48].map((dz) => <mesh key={`${dx}-${dz}`} position={[x + dx, y + 0.21, z + dz]}><cylinderGeometry args={[0.052, 0.052, 0.055, 12]} /><meshStandardMaterial color="#c6d2d0" metalness={0.45} roughness={0.38} /></mesh>))}</group>; }
function EscDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group>{[-0.32, -0.16, 0, 0.16, 0.32].map((offset) => <mesh key={offset} position={[x + offset, y + 0.15, z]}><boxGeometry args={[0.055, 0.05, 0.5]} /><meshStandardMaterial color="#667075" metalness={0.72} roughness={0.25} /></mesh>)}{[-0.52, 0.52].map((offset) => <mesh key={offset} position={[x + offset, y + 0.135, z]}><boxGeometry args={[0.025, 0.035, 0.56]} /><meshStandardMaterial color="#111518" roughness={0.8} /></mesh>)}{[-0.12, 0.12].map((zOffset, index) => <mesh key={zOffset} position={[x - 0.68, y + 0.145, z + zOffset]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.028, 0.028, 0.38, 10]} /><meshStandardMaterial color={index ? '#24292d' : '#c8493e'} roughness={0.52} /></mesh>)}<mesh position={[x + 0.48, y + 0.15, z]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.12, 0.12, 0.14, 20]} /><meshStandardMaterial color="#202c30" metalness={0.5} /></mesh></group>; }
function BatteryDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group>{[-0.5, 0, 0.5].map((offset) => <mesh key={offset} position={[x + offset, y + 0.3, z]}><boxGeometry args={[0.035, 0.025, 1.0]} /><meshStandardMaterial color="#87979b" metalness={0.28} /></mesh>)}{[-0.65, 0.65].map((offset) => <mesh key={offset} position={[x + offset, y + 0.32, z]}><boxGeometry args={[0.16, 0.035, 1.2]} /><meshStandardMaterial color="#171c22" roughness={0.7} /></mesh>)}<mesh position={[x + 1.28, y + 0.09, z]}><boxGeometry args={[0.3, 0.16, 0.32]} /><meshStandardMaterial color="#d69a32" roughness={0.4} /></mesh>{[-0.08, 0.08].map((zOffset, index) => <mesh key={zOffset} position={[x + 1.52, y + 0.1, z + zOffset]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.038, 0.038, 0.34, 10]} /><meshStandardMaterial color={index ? '#202428' : '#c5423b'} roughness={0.48} /></mesh>)}</group>; }
function ReceiverDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group>{[-0.28, 0.28].map((offset) => <mesh key={offset} position={[x + offset, y + 0.32, z]} rotation={[0, 0, offset > 0 ? -0.6 : 0.6]}><cylinderGeometry args={[0.018, 0.018, 1.15, 8]} /><meshStandardMaterial color="#343c42" metalness={0.5} /></mesh>)}<mesh position={[x, y + 0.15, z]}><sphereGeometry args={[0.05, 12, 12]} /><meshStandardMaterial color="#61c682" emissive="#226b3c" emissiveIntensity={0.7} /></mesh><mesh position={[x, y + 0.17, z - 0.22]}><boxGeometry args={[0.54, 0.04, 0.08]} /><meshStandardMaterial color="#151e20" roughness={0.55} /></mesh></group>; }
function GpsDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group><mesh position={[x, y + 0.19, z]}><cylinderGeometry args={[0.38, 0.42, 0.1, 32]} /><meshStandardMaterial color="#deded5" roughness={0.46} metalness={0.1} /></mesh><mesh position={[x, y + 0.25, z]}><cylinderGeometry args={[0.18, 0.18, 0.012, 24]} /><meshStandardMaterial color="#b2b8ae" metalness={0.3} /></mesh><mesh position={[x, y + 0.26, z - 0.22]} rotation={[-Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.036, 0.036, 0.016, 16]} /><meshStandardMaterial color="#446b9b" metalness={0.36} roughness={0.35} /></mesh></group>; }
function PowerDetails({ x, y, z }: { x: number; y: number; z: number }) { return <group><mesh position={[x - 0.27, y + 0.19, z]}><cylinderGeometry args={[0.14, 0.14, 0.36, 20]} /><meshStandardMaterial color="#c7cfd0" metalness={0.85} roughness={0.18} /></mesh><mesh position={[x + 0.32, y + 0.19, z]}><boxGeometry args={[0.34, 0.1, 0.52]} /><meshStandardMaterial color="#161e23" roughness={0.4} /></mesh><mesh position={[x - 0.03, y + 0.19, z - 0.25]}><boxGeometry args={[0.38, 0.07, 0.12]} /><meshPhysicalMaterial color="#bd9541" metalness={0.72} roughness={0.2} /></mesh></group>; }

function Terminal({ port, position, active, target, used, enabled, onPress }: { port: CircuitPort; position: THREE.Vector3; active: boolean; target: boolean; used: boolean; enabled: boolean; onPress: (event: ThreeEvent<MouseEvent>) => void }) {
  const color = used ? '#69767a' : active ? '#f6fbff' : target ? '#63dba0' : WIRE_COLORS[port.type];
  const labelSize = Math.max(0.048, Math.min(0.072, 0.25 / Math.max(port.label.length, 3)));
  return <group position={position.toArray()}><mesh position={[0, 0.012, 0]} castShadow><boxGeometry args={[0.145, 0.055, 0.112]} /><meshPhysicalMaterial color="#11191c" roughness={0.42} metalness={0.28} clearcoat={0.2} transparent opacity={enabled || used ? 1 : 0.42} /></mesh><mesh onClick={onPress} position={[0, 0.045, 0]} castShadow><boxGeometry args={[target || active ? 0.078 : 0.052, 0.025, 0.065]} /><meshStandardMaterial color={color} emissive={target || active ? color : '#000000'} emissiveIntensity={target || active ? 0.62 : 0} metalness={0.78} roughness={0.18} transparent opacity={enabled || used ? 1 : 0.42} /></mesh><mesh position={[0, 0.01, 0.17]}><boxGeometry args={[0.28, 0.016, 0.076]} /><meshStandardMaterial color="#e8e5d9" roughness={0.56} metalness={0.08} transparent opacity={enabled || used ? 0.98 : 0.42} /></mesh><Text position={[0, 0.02, 0.172]} rotation={[-Math.PI / 2, 0, 0]} fontSize={labelSize} color="#152123" anchorX="center" anchorY="middle" maxWidth={0.26}>{port.label}</Text></group>;
}

function Cable({ from, to, color }: { from: THREE.Vector3; to: THREE.Vector3; color: string }) {
  const geometry = useMemo(() => createCableGeometry(from, to), [from, to]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={color} roughness={0.38} metalness={0.08} /></mesh>;
}

function PreviewWire({ from, targets }: { from: THREE.Vector3 | undefined; targets: THREE.Vector3[] }) {
  if (!from) return null;
  return <>{targets.map((target, index) => <mesh key={index} geometry={createCableGeometry(from, target, 0.02)}><meshStandardMaterial color="#a8f0ca" transparent opacity={0.6} roughness={0.34} /></mesh>)}</>;
}

function createCableGeometry(from: THREE.Vector3, to: THREE.Vector3, radius = 0.034) {
  const distance = from.distanceTo(to);
  const middle = from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, -Math.min(0.75, distance * 0.16), 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, from.clone().lerp(middle, 0.5), middle, middle.clone().lerp(to, 0.5), to]), 32, radius, 8, false);
}
