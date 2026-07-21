import { useMemo, useRef, useState, type ReactNode } from 'react';
import styled from '@emotion/styled';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls } from '@react-three/drei';
import { CatmullRomCurve3, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Button, Inline } from '@/components/ui/primitives';
import { PartRenderer } from '@/components/structure/scene/parts';
import type { ScenePrimitive } from '@/components/structure/model';
import type { FaultCourseContent, FaultScenario } from './model';
import { getProbe } from './model';
import { FaultSceneFallback } from './FaultSceneFallback';

const Shell = styled.div`
  position: relative;
  height: 100%;
  min-height: 360px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.md};
  background: #edf2f4;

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
  position: [number, number, number];
  scale: [number, number, number];
  anchorScale?: number;
  anchorLift?: number;
}

const PARTS: FaultPartDefinition[] = [
  {
    id: 'frame',
    primitive: 'frame',
    color: '#718596',
    position: [0, 0, 0],
    scale: [1, 1, 1],
  },
  {
    id: 'landing',
    primitive: 'landing',
    color: '#8998a3',
    position: [0, 0, 0],
    scale: [1, 1, 1],
  },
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
    scale: [0.5, 0.07, 0.5],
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

type CablePoint = [number, number, number];

function Cable({ points, color, radius = 0.018 }: { points: CablePoint[]; color: string; radius?: number }) {
  const curve = useMemo(
    () => new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z))),
    [points]
  );
  return (
    <mesh castShadow>
      <tubeGeometry args={[curve, 24, radius, 8, false]} />
      <meshStandardMaterial color={color} metalness={0.18} roughness={0.48} />
    </mesh>
  );
}

function FaultHarness() {
  const cables: Array<{ points: CablePoint[]; color: string; radius?: number }> = [
    {
      points: [[0.27, 0.22, 0.48], [0.22, 0.14, 0.34], [0.08, 0.02, 0.1]],
      color: '#c94b43',
      radius: 0.022,
    },
    {
      points: [[-0.27, 0.22, 0.48], [-0.22, 0.14, 0.34], [-0.08, 0.02, 0.1]],
      color: '#202a2f',
      radius: 0.022,
    },
    ...[
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(([x, z]) => ({
      points: [[0, 0.01, 0], [x * 0.45, 0.06, z * 0.45], [x * 0.9, 0.09, z * 0.9]] as CablePoint[],
      color: '#b64e43',
      radius: 0.014,
    })),
    {
      points: [[0, 0.9, -0.28], [0.08, 0.58, -0.18], [0, 0.36, -0.06]],
      color: '#5b8793',
      radius: 0.012,
    },
    {
      points: [[-0.3, 0.38, 0.2], [-0.18, 0.3, 0.1], [0, 0.34, 0]],
      color: '#7b5c9d',
      radius: 0.009,
    },
  ];

  return (
    <group>
      {cables.map((cable, index) => (
        <Cable key={index} {...cable} />
      ))}
      {[
        [0.1, 0.03, 0.12],
        [-0.1, 0.03, 0.12],
        [0.9, 0.11, 0.9],
        [-0.9, 0.11, 0.9],
        [-0.9, 0.11, -0.9],
        [0.9, 0.11, -0.9],
      ].map((position, index) => (
        <mesh key={`connector-${index}`} position={position as CablePoint} castShadow>
          <boxGeometry args={[0.11, 0.07, 0.09]} />
          <meshStandardMaterial color="#171f23" metalness={0.34} roughness={0.4} />
        </mesh>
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

function ProbeHotspot({
  position,
  selected,
  measured,
  label,
  onSelect,
}: {
  position: [number, number, number];
  selected: boolean;
  measured: boolean;
  label: string;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const color = selected ? '#2386c8' : measured ? '#20a873' : '#e8893f';
  return (
    <group position={position}>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <sphereGeometry args={[selected ? 0.09 : 0.072, 24, 18]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={selected ? 0.3 : 0.12}
          transparent
          opacity={0.95}
        />
      </mesh>
      {selected ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}>
          <ringGeometry args={[0.12, 0.17, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.7} />
        </mesh>
      ) : null}
      {selected || hovered ? (
        <Html center position={[0, 0.2, 0]} zIndexRange={[20, 0]}>
          <HotspotLabel $selected={selected}>{label}</HotspotLabel>
        </Html>
      ) : null}
    </group>
  );
}

function TeachingAirframe({ children }: { children: ReactNode }) {
  return (
    <group rotation={[0, -0.28, 0]} position={[0, 0.08, 0]}>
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
      const position: [number, number, number] = part
        ? [
            part.position[0] + offset[0] * anchorScale,
            part.position[1] + offset[1] * anchorScale + (part.anchorLift ?? 0),
            part.position[2] + offset[2] * anchorScale,
          ]
        : [
            (probe.diagramAnchor.x - 0.5) * 2.8,
            0.4,
            (probe.diagramAnchor.y - 0.5) * 2.8,
          ];
      return [
        {
          id: probeId,
          label: probe.label,
          position,
        },
      ];
    });
  }, [course, scenario.visibleProbeIds]);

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
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            controls.current?.reset();
          }}
        >
          复位视角
        </Button>
      </Toolbar>
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        shadows
        camera={{ position: [4, 3.15, 4.15], fov: 40, near: 0.1, far: 30 }}
        style={{ width: '100%', height: '100%' }}
        onCreated={({ gl }) => {
          gl.setClearColor('#edf2f4');
        }}
      >
        <ambientLight intensity={1.05} />
        <hemisphereLight args={['#ffffff', '#a8b6bc', 1.15]} />
        <directionalLight
          position={[4.5, 6.5, 3.5]}
          intensity={2.1}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight position={[-3.5, 2.8, -3]} intensity={0.65} color="#b9d9e8" />
        <gridHelper args={[8, 16, '#aebdc3', '#d2dde1']} position={[0, -0.854, 0]} />
        <mesh
          position={[0, -0.86, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          raycast={() => null}
        >
          <planeGeometry args={[10, 10]} />
          <meshStandardMaterial color="#e4eaec" roughness={0.96} />
        </mesh>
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
        <ContactShadows
          position={[0, -0.848, 0]}
          opacity={0.24}
          scale={6.5}
          blur={2.4}
          far={4}
          resolution={512}
          color="#64727a"
          frames={1}
        />
        <OrbitControls
          ref={controls}
          makeDefault
          enablePan={false}
          minDistance={3.5}
          maxDistance={8.5}
          minPolarAngle={0.28}
          maxPolarAngle={1.46}
          target={[0, 0.22, 0]}
        />
      </Canvas>
    </Shell>
  );
}
