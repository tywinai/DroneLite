import { useMemo, useRef } from 'react';
import styled from '@emotion/styled';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Button, Inline } from '@/components/ui/primitives';
import type { FaultCourseContent, FaultScenario } from './model';
import { getProbe } from './model';
import { FaultSceneFallback } from './FaultSceneFallback';

const Shell = styled.div`
  position: relative;
  min-height: 320px;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: radial-gradient(circle at 50% 30%, rgba(39, 91, 120, 0.82) 0%, #081722 100%);
`;

const Toolbar = styled(Inline)`
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 5;
`;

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
  onSelect,
}: {
  position: [number, number, number];
  selected: boolean;
  measured: boolean;
  onSelect: () => void;
}) {
  const color = measured ? '#1f8f5f' : selected ? '#d29a32' : '#2e79b7';
  return (
    <mesh position={position} onClick={(event) => {
      event.stopPropagation();
      onSelect();
    }}>
      <sphereGeometry args={[selected ? 0.08 : 0.06, 16, 16]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />
    </mesh>
  );
}

function Airframe() {
  return (
    <group>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.45, 0.08, 0.45]} />
        <meshStandardMaterial color="#2a3f4f" />
      </mesh>
      {[
        [0.35, 0, 0.35],
        [-0.35, 0, 0.35],
        [0.35, 0, -0.35],
        [-0.35, 0, -0.35],
      ].map((pos, index) => (
        <mesh key={index} position={pos as [number, number, number]}>
          <boxGeometry args={[0.35, 0.04, 0.08]} />
          <meshStandardMaterial color="#3d5a70" />
        </mesh>
      ))}
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[0.16, 0.06, 0.2]} />
        <meshStandardMaterial color="#c54d55" />
      </mesh>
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

  const hotspots = scenario.visibleProbeIds.flatMap((probeId) => {
    const probe = getProbe(course, probeId);
    if (!probe) return [];
    const offset = probe.sceneAnchor?.offset ?? [
      (probe.diagramAnchor.x - 0.5) * 1.2,
      0.15,
      (probe.diagramAnchor.y - 0.5) * 1.2,
    ];
    return [
      {
        id: probeId,
        position: offset as [number, number, number],
      },
    ];
  });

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
        camera={{ position: [0.9, 0.8, 0.9], fov: 42 }}
        style={{ height: 320 }}
        onCreated={({ gl }) => {
          gl.setClearColor('#081722');
        }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[2, 3, 2]} intensity={1.1} />
        <Airframe />
        {hotspots.map((hotspot) => (
          <ProbeHotspot
            key={hotspot.id}
            position={hotspot.position}
            selected={selectedProbeId === hotspot.id}
            measured={measuredProbeIds.includes(hotspot.id)}
            onSelect={() => onSelectProbe(hotspot.id)}
          />
        ))}
        <OrbitControls ref={controls} makeDefault />
      </Canvas>
    </Shell>
  );
}
