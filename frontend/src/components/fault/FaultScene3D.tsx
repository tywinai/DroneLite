import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import styled from '@emotion/styled';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, Line, OrbitControls, useGLTF } from '@react-three/drei';
import { Crosshair, Eye, Gauge, Wrench } from '@phosphor-icons/react';
import {
  ACESFilmicToneMapping,
  CatmullRomCurve3,
  DoubleSide,
  Group,
  Mesh,
  TubeGeometry,
  Vector3,
} from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
import { Button, Inline } from '@/components/ui/primitives';
import { PartRenderer } from '@/components/structure/scene/parts';
import type { ScenePrimitive } from '@/components/structure/model';
import type { FaultCourseContent, FaultProbeKind, FaultScenario } from './model';
import { getProbe } from './model';
import { FaultSceneFallback } from './FaultSceneFallback';

const FAULT_WORKBENCH_GLB_URL = '/models/fault/fault_workbench.glb';
const BENCH_Y = -1.16;
const AIRFRAME_ROT_Y = -0.28;
const AIRFRAME_Y = 0.08;

type Vec3 = [number, number, number];
type FaultCameraPreset = 'bench' | 'drone' | 'top' | 'instruments';

const CAMERA_PRESETS: Record<FaultCameraPreset, { pos: Vec3; target: Vec3; label: string }> = {
  bench: { pos: [0.85, 4.45, 7.65], target: [0.0, -0.35, -0.45], label: '排故工作台' },
  drone: { pos: [3.45, 2.65, 3.6], target: [0.0, 0.14, 0.0], label: '机体测点' },
  top: { pos: [0.0, 6.2, 1.65], target: [0.0, 0.0, -0.15], label: '俯视排查' },
  instruments: { pos: [-0.7, 2.45, 3.45], target: [2.2, -0.35, -1.05], label: '仪表区' },
};

const Shell = styled.div`
  position: relative;
  height: 100%;
  min-height: 360px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.md};
  background: #d3dde2;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 0;
  }
`;

const Toolbar = styled(Inline)`
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 5;
`;

const CameraDock = styled.div`
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 6;
  display: grid;
  gap: 3px;
  padding: 5px;
  border: 1px solid rgba(222, 236, 244, 0.24);
  border-radius: 8px;
  background: rgba(12, 26, 36, 0.86);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(10px);
`;

const DockTitle = styled.div`
  padding: 2px 6px 4px;
  border-bottom: 1px solid rgba(222, 236, 244, 0.16);
  color: rgba(243, 247, 249, 0.68);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: center;
`;

const PresetButton = styled.button<{ $active?: boolean }>`
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 8px;
  border: 1px solid ${({ $active }) => ($active ? '#70d1b9' : 'transparent')};
  border-radius: 6px;
  background: ${({ $active }) => ($active ? 'rgba(112, 209, 185, 0.2)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#f3f7f9' : 'rgba(243, 247, 249, 0.78)')};
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: rgba(243, 247, 249, 0.14);
    color: #ffffff;
    outline: none;
  }
`;

const HotspotLabel = styled.div<{ $selected: boolean }>`
  width: max-content;
  max-width: 190px;
  padding: 6px 9px;
  border: 1px solid ${({ $selected }) => ($selected ? '#2386c8' : '#a8bbc5')};
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 4px 12px rgba(37, 58, 68, 0.16);
  color: #18323f;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.35;
  pointer-events: none;
`;

interface FaultPartDefinition {
  id: string;
  primitive: ScenePrimitive;
  color: string;
  position: Vec3;
  scale: Vec3;
  anchorScale?: number;
  anchorLift?: number;
}

const PARTS: FaultPartDefinition[] = [
  { id: 'frame', primitive: 'frame', color: '#718596', position: [0, 0, 0], scale: [1, 1, 1] },
  { id: 'landing', primitive: 'landing', color: '#8998a3', position: [0, 0, 0], scale: [1, 1, 1] },
  {
    id: 'propellers',
    primitive: 'propeller-group',
    color: '#2c3438',
    position: [0, 0.28, 0],
    scale: [1, 1, 1],
  },
  {
    id: 'battery',
    primitive: 'battery',
    color: '#30383c',
    position: [0, 0.12, 0.32],
    scale: [0.72, 0.22, 0.38],
    anchorScale: 1.4,
  },
  {
    id: 'power-distribution',
    primitive: 'power-distribution',
    color: '#145b50',
    position: [0, -0.06, 0],
    scale: [0.65, 0.08, 0.65],
  },
  {
    id: 'power-module',
    primitive: 'power-module',
    color: '#3c474c',
    position: [-0.45, 0.1, 0.2],
    scale: [0.28, 0.12, 0.22],
  },
  {
    id: 'vibration-mount',
    primitive: 'vibration-mount',
    color: '#27343a',
    position: [0, 0.12, 0],
    scale: [0.5, 0.14, 0.5],
  },
  {
    id: 'flight-controller',
    primitive: 'flight-controller',
    color: '#1f5d55',
    position: [0, 0.22, 0],
    scale: [0.42, 0.12, 0.42],
  },
  {
    id: 'motor-group',
    primitive: 'motor-group',
    color: '#4b5960',
    position: [0, 0.1, 0],
    scale: [1, 1, 1],
    anchorScale: 3.8,
  },
  {
    id: 'esc-group',
    primitive: 'esc-group',
    color: '#30383c',
    position: [0, 0.02, 0],
    scale: [1, 1, 1],
    anchorScale: 3.6,
    anchorLift: 0.16,
  },
  {
    id: 'gps-compass',
    primitive: 'gps-compass',
    color: '#d9dfdf',
    position: [0, 0.72, -0.28],
    scale: [0.24, 0.22, 0.24],
    anchorScale: 2.2,
  },
  {
    id: 'receiver',
    primitive: 'receiver',
    color: '#30383c',
    position: [0.42, 0.2, 0.2],
    scale: [0.28, 0.1, 0.18],
  },
  {
    id: 'vtx',
    primitive: 'telemetry-radio',
    color: '#3d494e',
    position: [-0.42, 0.2, -0.12],
    scale: [0.28, 0.1, 0.18],
  },
];

const PART_BY_ID = new Map(PARTS.map((part) => [part.id, part]));

const NODE_PART_IDS: Record<string, string> = {
  'node.battery': 'battery',
  'node.pdb': 'power-distribution',
  'node.power-module': 'power-module',
  'node.flight-controller': 'flight-controller',
  'node.usb': 'flight-controller',
  'node.esc1': 'esc-group',
  'node.esc2': 'esc-group',
  'node.esc3': 'esc-group',
  'node.esc4': 'esc-group',
  'node.motors': 'motor-group',
  'node.gps': 'gps-compass',
  'node.receiver': 'receiver',
  'node.vtx': 'vtx',
};

function airframeLocalToWorld(local: Vec3): Vec3 {
  const cosY = Math.cos(AIRFRAME_ROT_Y);
  const sinY = Math.sin(AIRFRAME_ROT_Y);
  return [
    local[0] * cosY + local[2] * sinY,
    local[1] + AIRFRAME_Y,
    -local[0] * sinY + local[2] * cosY,
  ];
}

function Cable({ points, color, radius = 0.018 }: { points: Vec3[]; color: string; radius?: number }) {
  const geo = useMemo(() => {
    const curve = new CatmullRomCurve3(
      points.map(([x, y, z]) => new Vector3(x, y, z)),
      false,
      'catmullrom',
      0.35
    );
    return new TubeGeometry(curve, 28, radius, 10, false);
  }, [points, radius]);
  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <mesh geometry={geo} castShadow raycast={() => null}>
      <meshStandardMaterial color={color} metalness={0.1} roughness={0.44} />
    </mesh>
  );
}

function FaultHarness() {
  const armDirs: Array<[number, number]> = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];

  const cables: Array<{ points: Vec3[]; color: string; radius?: number }> = [
    {
      points: [
        [0.31, 0.25, 0.27],
        [0.34, 0.08, 0.06],
        [0.18, -0.02, 0.04],
      ],
      color: '#c94b43',
      radius: 0.022,
    },
    {
      points: [
        [0.25, 0.24, 0.27],
        [0.14, 0.06, 0.02],
        [-0.14, -0.02, 0.04],
      ],
      color: '#202a2f',
      radius: 0.022,
    },
    ...armDirs.flatMap(([x, z]) => {
      const px = -z * 0.045;
      const pz = x * 0.045;
      return [
        {
          points: [
            [x * 0.24 + px, -0.03, z * 0.24 + pz],
            [x * 0.56 + px, -0.01, z * 0.56 + pz],
            [x * 0.86 + px, 0.06, z * 0.86 + pz],
          ] as Vec3[],
          color: '#c94b43',
          radius: 0.015,
        },
        {
          points: [
            [x * 0.24 - px, -0.035, z * 0.24 - pz],
            [x * 0.56 - px, -0.015, z * 0.56 - pz],
            [x * 0.86 - px, 0.055, z * 0.86 - pz],
          ] as Vec3[],
          color: '#202a2f',
          radius: 0.015,
        },
      ];
    }),
    {
      points: [
        [0.04, 0.68, -0.44],
        [0.04, 0.36, -0.42],
        [0.055, 0.28, -0.24],
      ],
      color: '#4e8ca4',
      radius: 0.012,
    },
    {
      points: [
        [0.44, 0.18, 0.26],
        [0.26, 0.26, 0.24],
        [0.16, 0.27, 0.22],
      ],
      color: '#7b5c9d',
      radius: 0.01,
    },
  ];

  return (
    <group>
      {cables.map((cable, index) => (
        <Cable key={index} {...cable} />
      ))}
    </group>
  );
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

/** Blender-sculpted laboratory diagnostic workbench (oscilloscope, DC PSU, QGC laptop, multimeter, RC). */
function BlenderFaultBench() {
  const gltf = useGLTF(FAULT_WORKBENCH_GLB_URL);
  const benchScene = useMemo(() => {
    const src = gltf.scene.getObjectByName('Fault_Bench');
    if (!src) return null;
    const cloned = src.clone(true);
    cloned.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      obj.receiveShadow = true;
      obj.castShadow = true;
    });
    return cloned;
  }, [gltf.scene]);

  return (
    <group raycast={() => null}>
      {benchScene ? <primitive object={benchScene} /> : null}
      <Html position={[-4.2, BENCH_Y + 1.64, -3.35]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
        <span style={INSTRUMENT_BADGE_STYLE}>数字示波器</span>
      </Html>
      <Html position={[-1.1, BENCH_Y + 1.24, -3.75]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
        <span style={INSTRUMENT_BADGE_STYLE}>程控直流电源</span>
      </Html>
      <Html position={[3.85, BENCH_Y + 1.88, -2.55]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
        <span style={INSTRUMENT_BADGE_STYLE}>QGC 地面站诊断</span>
      </Html>
      <Html position={[4.25, BENCH_Y + 1.56, 1.15]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
        <span style={INSTRUMENT_BADGE_STYLE}>数字万用表</span>
      </Html>
      <Html position={[-4.45, BENCH_Y + 0.92, 1.35]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
        <span style={INSTRUMENT_BADGE_STYLE}>遥控器 · RF 链路</span>
      </Html>
    </group>
  );
}

const INSTRUMENT_BADGE_STYLE = {
  padding: '2px 7px',
  borderRadius: 4,
  background: 'rgba(12, 26, 36, 0.84)',
  border: '1px solid rgba(112, 209, 185, 0.45)',
  color: '#d8f3ec',
  fontSize: 10,
  fontWeight: 700,
  whiteSpace: 'nowrap' as const,
};

/**
 * Live 3D Red & Black Multimeter Test Probes that smoothly glide onto the selected probe point
 * on the drone, trailing flexible red & black silicone test leads back to the multimeter jacks.
 * Also illuminates USB-C laptop tether for USB/Pre-Arm probes and RF arc for RF probes!
 */
function LiveDiagnosticProbes({
  targetWorldPos,
  probeKind,
}: {
  targetWorldPos: Vec3 | null;
  probeKind: FaultProbeKind | null;
}) {
  const gltf = useGLTF(FAULT_WORKBENCH_GLB_URL);
  const redRef = useRef<Group>(null);
  const blackRef = useRef<Group>(null);

  const redRest = useMemo(() => new Vector3(3.15, BENCH_Y + 0.08, 2.25), []);
  const blackRest = useMemo(() => new Vector3(2.82, BENCH_Y + 0.08, 2.45), []);
  const redPosRef = useRef(redRest.clone());
  const blackPosRef = useRef(blackRest.clone());

  const [leadPts, setLeadPts] = useState<{ red: Vec3[]; black: Vec3[] }>({
    red: [
      [4.05, BENCH_Y + 0.34, 1.56],
      [3.65, BENCH_Y + 0.36, 2.35],
      [3.15, BENCH_Y + 0.16, 2.25],
    ],
    black: [
      [3.88, BENCH_Y + 0.34, 1.44],
      [3.35, BENCH_Y + 0.36, 2.55],
      [2.82, BENCH_Y + 0.16, 2.45],
    ],
  });

  const redMesh = useMemo(() => {
    const src = gltf.scene.getObjectByName('Tool_RedProbe');
    if (!src) return null;
    const cloned = src.clone(true);
    cloned.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = true;
    });
    return cloned;
  }, [gltf.scene]);

  const blackMesh = useMemo(() => {
    const src = gltf.scene.getObjectByName('Tool_BlackProbe');
    if (!src) return null;
    const cloned = src.clone(true);
    cloned.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = true;
    });
    return cloned;
  }, [gltf.scene]);

  const isMultimeterProbe =
    Boolean(targetWorldPos) &&
    probeKind !== 'usb-enum' &&
    probeKind !== 'prearm-flag' &&
    probeKind !== 'rf-link';
  const isUsbProbe = Boolean(targetWorldPos) && (probeKind === 'usb-enum' || probeKind === 'prearm-flag');
  const isRfProbe = Boolean(targetWorldPos) && probeKind === 'rf-link';

  const frameTickRef = useRef(0);

  useFrame((_, delta) => {
    const alpha = 1 - Math.exp(-7.5 * delta);
    const desiredRed = isMultimeterProbe && targetWorldPos
      ? new Vector3(targetWorldPos[0], targetWorldPos[1] + 0.04, targetWorldPos[2])
      : redRest;
    const desiredBlack = isMultimeterProbe && targetWorldPos
      ? new Vector3(targetWorldPos[0] - 0.18, targetWorldPos[1] + 0.02, targetWorldPos[2] + 0.15)
      : blackRest;

    redPosRef.current.lerp(desiredRed, alpha);
    blackPosRef.current.lerp(desiredBlack, alpha);

    if (redRef.current) {
      redRef.current.position.copy(redPosRef.current);
      const targetRotX = isMultimeterProbe ? 0.38 : 1.46;
      const targetRotZ = isMultimeterProbe ? -0.34 : 0.25;
      redRef.current.rotation.x += (targetRotX - redRef.current.rotation.x) * alpha;
      redRef.current.rotation.z += (targetRotZ - redRef.current.rotation.z) * alpha;
    }
    if (blackRef.current) {
      blackRef.current.position.copy(blackPosRef.current);
      const targetRotX = isMultimeterProbe ? 0.42 : 1.46;
      const targetRotZ = isMultimeterProbe ? 0.28 : 0.18;
      blackRef.current.rotation.x += (targetRotX - blackRef.current.rotation.x) * alpha;
      blackRef.current.rotation.z += (targetRotZ - blackRef.current.rotation.z) * alpha;
    }

    // Update flexing silicone test leads smoothly while probes are moving
    frameTickRef.current += 1;
    if (
      frameTickRef.current % 3 === 0 &&
      (redPosRef.current.distanceTo(desiredRed) > 0.008 ||
        blackPosRef.current.distanceTo(desiredBlack) > 0.008)
    ) {
      const rp = redPosRef.current;
      const bp = blackPosRef.current;
      const rTail: Vec3 = [rp.x + 0.4, rp.y + (isMultimeterProbe ? 1.05 : 0.14), rp.z + 0.42];
      const bTail: Vec3 = [bp.x - 0.28, bp.y + (isMultimeterProbe ? 1.05 : 0.14), bp.z + 0.45];
      setLeadPts({
        red: [
          [4.05, BENCH_Y + 0.34, 1.56],
          [(4.05 + rTail[0]) * 0.5, Math.max(BENCH_Y + 0.45, (BENCH_Y + 0.34 + rTail[1]) * 0.55), (1.56 + rTail[2]) * 0.5 + 0.35],
          rTail,
        ],
        black: [
          [3.88, BENCH_Y + 0.34, 1.44],
          [(3.88 + bTail[0]) * 0.5, Math.max(BENCH_Y + 0.45, (BENCH_Y + 0.34 + bTail[1]) * 0.55), (1.44 + bTail[2]) * 0.5 + 0.45],
          bTail,
        ],
      });
    }
  });

  // Snap lead endpoints once settled on a new target
  useEffect(() => {
    const rp = isMultimeterProbe && targetWorldPos
      ? new Vector3(targetWorldPos[0], targetWorldPos[1] + 0.04, targetWorldPos[2])
      : redRest;
    const bp = isMultimeterProbe && targetWorldPos
      ? new Vector3(targetWorldPos[0] - 0.18, targetWorldPos[1] + 0.02, targetWorldPos[2] + 0.15)
      : blackRest;
    const rTail: Vec3 = [rp.x + 0.4, rp.y + (isMultimeterProbe ? 1.05 : 0.14), rp.z + 0.42];
    const bTail: Vec3 = [bp.x - 0.28, bp.y + (isMultimeterProbe ? 1.05 : 0.14), bp.z + 0.45];
    setLeadPts({
      red: [
        [4.05, BENCH_Y + 0.34, 1.56],
        [(4.05 + rTail[0]) * 0.5, Math.max(BENCH_Y + 0.45, (BENCH_Y + 0.34 + rTail[1]) * 0.55), (1.56 + rTail[2]) * 0.5 + 0.35],
        rTail,
      ],
      black: [
        [3.88, BENCH_Y + 0.34, 1.44],
        [(3.88 + bTail[0]) * 0.5, Math.max(BENCH_Y + 0.45, (BENCH_Y + 0.34 + bTail[1]) * 0.55), (1.44 + bTail[2]) * 0.5 + 0.45],
        bTail,
      ],
    });
  }, [blackRest, isMultimeterProbe, redRest, targetWorldPos]);

  return (
    <group raycast={() => null}>
      <group ref={redRef} position={redRest.toArray()}>
        {redMesh ? <primitive object={redMesh} /> : null}
      </group>
      <group ref={blackRef} position={blackRest.toArray()}>
        {blackMesh ? <primitive object={blackMesh} /> : null}
      </group>
      <Cable points={leadPts.red} color="#d9382e" radius={0.017} />
      <Cable points={leadPts.black} color="#1e262b" radius={0.017} />

      {/* Live USB-C Diagnostic Cable from QGC Laptop to Flight Controller */}
      {isUsbProbe && targetWorldPos ? (
        <Cable
          points={[
            [2.78, BENCH_Y + 0.12, -1.78],
            [1.65, BENCH_Y + 0.45, -1.05],
            [0.65, targetWorldPos[1] + 0.18, -0.42],
            targetWorldPos,
          ]}
          color="#2eb8e6"
          radius={0.022}
        />
      ) : null}

      {/* Live 2.4GHz RF Link Telemetry Arc from RC Transmitter to Receiver/VTX */}
      {isRfProbe && targetWorldPos ? (
        <Line
          points={[
            [-4.1, BENCH_Y + 0.4, 0.42],
            [-2.05, 0.85, 0.32],
            targetWorldPos,
          ]}
          color="#38d9a9"
          lineWidth={2.2}
          dashed
          dashSize={0.18}
          gapSize={0.1}
        />
      ) : null}
    </group>
  );
}

/** Precision diagnostic probe test-point marker (machined brass collar + glowing probe bead). */
function ProbeHotspot({
  position,
  selected,
  measured,
  label,
  onSelect,
}: {
  position: Vec3;
  selected: boolean;
  measured: boolean;
  label: string;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const color = selected ? '#1d82cc' : measured ? '#1ca672' : '#e68437';
  const radius = selected ? 0.082 : hovered ? 0.076 : 0.066;

  return (
    <group position={position}>
      <mesh position={[0, -0.04, 0]} castShadow>
        <cylinderGeometry args={[0.042, 0.054, 0.036, 20]} />
        <meshStandardMaterial color="#cfa142" metalness={0.86} roughness={0.22} />
      </mesh>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <sphereGeometry args={[radius, 24, 18]} />
        <meshPhysicalMaterial
          color={color}
          emissive={color}
          emissiveIntensity={selected ? 0.5 : hovered ? 0.32 : 0.18}
          roughness={0.2}
          metalness={0.15}
          clearcoat={0.8}
        />
      </mesh>
      {selected || hovered ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <ringGeometry args={[0.115, 0.165, 36]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={selected ? 0.88 : 0.55}
            side={DoubleSide}
          />
        </mesh>
      ) : null}
      {selected || hovered ? (
        <Html center position={[0, 0.24, 0]} zIndexRange={[20, 0]}>
          <HotspotLabel $selected={selected}>{label}</HotspotLabel>
        </Html>
      ) : null}
    </group>
  );
}

function TeachingAirframe({ children }: { children: ReactNode }) {
  return (
    <group rotation={[0, AIRFRAME_ROT_Y, 0]} position={[0, AIRFRAME_Y, 0]}>
      {PARTS.map((part) => (
        <group key={part.id} position={part.position} scale={part.scale}>
          <PartRenderer primitive={part.primitive} color={part.color} selected={false} dimmed={false} />
        </group>
      ))}
      <FaultHarness />
      {children}
    </group>
  );
}

function FaultCameraRig({
  preset,
  presetSeq,
  controlsRef,
}: {
  preset: FaultCameraPreset;
  presetSeq: number;
  controlsRef: RefObject<OrbitControlsImpl>;
}) {
  const { camera } = useThree();
  const transitioningRef = useRef(true);
  const desiredPos = useMemo(() => new Vector3(), []);
  const desiredTarget = useMemo(() => new Vector3(), []);

  useEffect(() => {
    transitioningRef.current = true;
  }, [preset, presetSeq]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (transitioningRef.current) {
      const cfg = CAMERA_PRESETS[preset];
      desiredPos.set(...cfg.pos);
      desiredTarget.set(...cfg.target);
      const alpha = 1 - Math.exp(-5.2 * delta);
      camera.position.lerp(desiredPos, alpha);
      controls.target.lerp(desiredTarget, alpha);
      if (
        camera.position.distanceTo(desiredPos) < 0.05 &&
        controls.target.distanceTo(desiredTarget) < 0.04
      ) {
        transitioningRef.current = false;
      }
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan
      enableZoom
      enableRotate
      minDistance={2.2}
      maxDistance={15.5}
      minPolarAngle={0.14}
      maxPolarAngle={1.45}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
}

export function FaultScene3D({
  course,
  scenario,
  selectedProbeId,
  measuredProbeIds,
  onSelectProbe,
}: {
  course: FaultCourseContent;
  scenario: FaultScenario;
  selectedProbeId: string | null;
  measuredProbeIds: string[];
  onSelectProbe: (probeId: string) => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const webgl = useMemo(supportsWebGL, []);
  const [cameraPreset, setCameraPreset] = useState<FaultCameraPreset>('bench');
  const [cameraSeq, setCameraSeq] = useState(0);

  const selectPreset = useCallback((next: FaultCameraPreset) => {
    setCameraPreset(next);
    setCameraSeq((n) => n + 1);
  }, []);

  const hotspots = useMemo(() => {
    return scenario.visibleProbeIds.flatMap((probeId) => {
      const probe = getProbe(course, probeId);
      if (!probe) return [];
      const partId = probe.sceneAnchor?.partId ?? NODE_PART_IDS[probe.nodeId];
      const part = partId ? PART_BY_ID.get(partId) : undefined;
      const offset = probe.sceneAnchor?.offset ?? [
        (probe.diagramAnchor.x - 0.5) * 0.18,
        0.08,
        (probe.diagramAnchor.y - 0.5) * 0.3,
      ];
      const anchorScale = part?.anchorScale ?? 2.5;
      const position: Vec3 = part
        ? [
            part.position[0] + offset[0] * anchorScale,
            part.position[1] + offset[1] * anchorScale + (part.anchorLift ?? 0),
            part.position[2] + offset[2] * anchorScale,
          ]
        : [(probe.diagramAnchor.x - 0.5) * 2.8, 0.4, (probe.diagramAnchor.y - 0.5) * 2.8];
      return [{ id: probeId, label: probe.label, kind: probe.kind, position }];
    });
  }, [course, scenario.visibleProbeIds]);

  const activeHotspot = useMemo(
    () => hotspots.find((h) => h.id === selectedProbeId) ?? null,
    [hotspots, selectedProbeId]
  );
  const activeProbeWorldPos = useMemo(
    () => (activeHotspot ? airframeLocalToWorld(activeHotspot.position) : null),
    [activeHotspot]
  );

  if (!webgl) {
    return (
      <FaultSceneFallback
        course={course}
        scenario={scenario}
        selectedProbeId={selectedProbeId}
        measuredProbeIds={measuredProbeIds}
        onSelectProbe={onSelectProbe}
      />
    );
  }

  return (
    <Shell aria-label="无人机机体测点定位三维视图">
      <Toolbar>
        <Button type="button" variant="secondary" onClick={() => selectPreset('bench')}>
          复位视角
        </Button>
      </Toolbar>

      <CameraDock aria-label="排故视角定位">
        <DockTitle>视角定位</DockTitle>
        <PresetButton
          type="button"
          $active={cameraPreset === 'bench'}
          onClick={() => selectPreset('bench')}
        >
          <Wrench size={14} aria-hidden="true" />
          <span>排故工作台</span>
        </PresetButton>
        <PresetButton
          type="button"
          $active={cameraPreset === 'drone'}
          onClick={() => selectPreset('drone')}
        >
          <Crosshair size={14} aria-hidden="true" />
          <span>机体测点</span>
        </PresetButton>
        <PresetButton
          type="button"
          $active={cameraPreset === 'top'}
          onClick={() => selectPreset('top')}
        >
          <Eye size={14} aria-hidden="true" />
          <span>俯视排查</span>
        </PresetButton>
        <PresetButton
          type="button"
          $active={cameraPreset === 'instruments'}
          onClick={() => selectPreset('instruments')}
        >
          <Gauge size={14} aria-hidden="true" />
          <span>仪表区</span>
        </PresetButton>
      </CameraDock>

      <Canvas
        dpr={[1, 1.75]}
        gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        shadows
        camera={{ position: CAMERA_PRESETS.bench.pos, fov: 40, near: 0.1, far: 75 }}
        style={{ width: '100%', height: '100%' }}
      >
        <color attach="background" args={['#d2dce2']} />
        <fog attach="fog" args={['#d2dce2', 19, 44]} />
        <StudioEnvironment preset="diagnostic" />
        <ambientLight intensity={0.52} />
        <hemisphereLight args={['#ffffff', '#84939c', 0.92]} />
        <directionalLight
          position={[4.5, 8.6, 4.4]}
          intensity={2.15}
          color="#fffdf8"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.0003}
          shadow-normalBias={0.02}
          shadow-camera-left={-9.5}
          shadow-camera-right={9.5}
          shadow-camera-top={7.5}
          shadow-camera-bottom={-7.5}
          shadow-camera-far={26}
        />
        <directionalLight position={[-5.5, 4.2, -3.5]} intensity={0.78} color="#b4d9ec" />

        <Suspense fallback={null}>
          <BlenderFaultBench />
          <TeachingAirframe>
            {hotspots.map((hotspot) => (
              <ProbeHotspot
                key={hotspot.id}
                position={hotspot.position}
                label={hotspot.label}
                selected={selectedProbeId === hotspot.id}
                measured={measuredProbeIds.includes(hotspot.id)}
                onSelect={() => onSelectProbe(hotspot.id)}
              />
            ))}
          </TeachingAirframe>
          <LiveDiagnosticProbes
            targetWorldPos={activeProbeWorldPos}
            probeKind={activeHotspot?.kind ?? null}
          />
        </Suspense>

        <ContactShadows
          position={[0, BENCH_Y + 0.032, 0]}
          opacity={0.32}
          scale={14.5}
          blur={2.1}
          far={4.6}
          resolution={512}
          color="#465660"
          frames={1}
        />

        <FaultCameraRig preset={cameraPreset} presetSeq={cameraSeq} controlsRef={controls} />
      </Canvas>
    </Shell>
  );
}

useGLTF.preload(FAULT_WORKBENCH_GLB_URL);
