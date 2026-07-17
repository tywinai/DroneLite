import { useMemo, useRef } from 'react';
import styled from '@emotion/styled';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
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
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    radial-gradient(circle at 50% 28%, rgba(39, 91, 120, 0.88) 0%, rgba(16, 35, 51, 0.96) 55%, #081722 100%);
`;

const Toolbar = styled(Inline)`
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 5;
`;

const PARTS: Array<{
  id: string;
  primitive: ScenePrimitive;
  color: string;
  position: [number, number, number];
  scale: [number, number, number];
}> = [
  {
    id: 'frame',
    primitive: 'frame',
    color: '#4b5d67',
    position: [0, 0, 0],
    scale: [0.22, 0.22, 0.22],
  },
  {
    id: 'landing',
    primitive: 'landing',
    color: '#5b6d77',
    position: [0, 0, 0],
    scale: [0.22, 0.22, 0.22],
  },
  {
    id: 'battery',
    primitive: 'battery',
    color: '#d97706',
    position: [0, -0.02, 0.08],
    scale: [0.2, 0.2, 0.2],
  },
  {
    id: 'power-distribution',
    primitive: 'power-distribution',
    color: '#0f766e',
    position: [0, 0.04, 0],
    scale: [0.2, 0.2, 0.2],
  },
  {
    id: 'power-module',
    primitive: 'power-module',
    color: '#b45309',
    position: [0.08, 0.07, -0.02],
    scale: [0.2, 0.2, 0.2],
  },
  {
    id: 'flight-controller',
    primitive: 'flight-controller',
    color: '#c54d55',
    position: [0, 0.1, 0],
    scale: [0.22, 0.22, 0.22],
  },
  {
    id: 'motor-group',
    primitive: 'motor-group',
    color: '#64748b',
    position: [0, 0.02, 0],
    scale: [0.2, 0.2, 0.2],
  },
  {
    id: 'esc-group',
    primitive: 'esc-group',
    color: '#334155',
    position: [0, 0.03, 0],
    scale: [0.2, 0.2, 0.2],
  },
  {
    id: 'gps-compass',
    primitive: 'gps-compass',
    color: '#2563eb',
    position: [0, 0.22, -0.04],
    scale: [0.2, 0.2, 0.2],
  },
  {
    id: 'receiver',
    primitive: 'receiver',
    color: '#7c3aed',
    position: [-0.1, 0.08, 0.06],
    scale: [0.2, 0.2, 0.2],
  },
];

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
  const color = measured ? '#10b981' : selected ? '#f59e0b' : '#38bdf8';
  return (
    <group position={position}>
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
      >
        <sphereGeometry args={[selected ? 0.045 : 0.034, 18, 18]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={selected ? 0.55 : 0.3}
          transparent
          opacity={0.95}
        />
      </mesh>
      {selected ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
          <ringGeometry args={[0.05, 0.07, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.7} />
        </mesh>
      ) : null}
      <mesh visible={false}>
        {/* accessible label carrier for tests/debug */}
        <boxGeometry args={[0.01, 0.01, 0.01]} />
      </mesh>
      <HtmlLabel text={label} />
    </group>
  );
}

function HtmlLabel({ text }: { text: string }) {
  // Keep dependency-free: use sprite-like simple billboard via drei would need Html.
  // Labels are primarily in 2D diagram; 3D relies on selection state + list.
  void text;
  return null;
}

function TeachingAirframe() {
  return (
    <group rotation={[0, -0.35, 0]} position={[0, -0.02, 0]}>
      {PARTS.map((part) => (
        <group key={part.id} position={part.position} scale={part.scale}>
          <PartRenderer primitive={part.primitive} color={part.color} selected={false} dimmed={false} />
        </group>
      ))}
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
      const offset = probe.sceneAnchor?.offset ?? [
        (probe.diagramAnchor.x - 0.5) * 0.9,
        0.12 + (0.5 - probe.diagramAnchor.y) * 0.15,
        (probe.diagramAnchor.y - 0.5) * 0.9,
      ];
      return [
        {
          id: probeId,
          label: probe.label,
          position: offset as [number, number, number],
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
    <Shell>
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
        dpr={[1, 1.75]}
        camera={{ position: [1.15, 0.95, 1.2], fov: 38, near: 0.1, far: 30 }}
        style={{ width: '100%', height: '100%', minHeight: 360 }}
        onCreated={({ gl }) => {
          gl.setClearColor('#081722');
        }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[2.4, 3.2, 1.8]} intensity={1.15} castShadow />
        <hemisphereLight args={['#b8d4e8', '#1a2a33', 0.35]} />
        <TeachingAirframe />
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
        <ContactShadows opacity={0.4} scale={6} blur={2.2} far={3} resolution={256} color="#000" />
        <OrbitControls ref={controls} makeDefault maxPolarAngle={Math.PI * 0.49} minDistance={0.8} maxDistance={3.2} />
      </Canvas>
    </Shell>
  );
}
