import { useMemo, useRef } from 'react';
import styled from '@emotion/styled';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Button, Inline } from '@/components/ui/primitives';
import type { StructureComponentDefinition, StructureViewMode } from './model';
import { StructureSceneFallback } from './StructureSceneFallback';

const Shell = styled.div`
  position: relative;
  height: clamp(430px, 58vh, 660px);
  overflow: hidden;
  border: 1px solid rgba(222, 236, 244, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background: radial-gradient(circle at 50% 35%, #1a4059 0%, #102333 58%, #091823 100%);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    height: 390px;
  }
`;

const Toolbar = styled(Inline)`
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 5;
`;

const Marker = ({ position, children }: { position: [number, number, number]; children: string }) => (
  <Html position={position} center distanceFactor={8} style={{ pointerEvents: 'none' }}>
    <span style={{ padding: '3px 6px', borderRadius: 5, background: 'rgba(8,24,35,.82)', color: '#f1f7fa', fontSize: 11, whiteSpace: 'nowrap' }}>{children}</span>
  </Html>
);

const motorPositions: Array<{ position: [number, number, number]; label: string }> = [
  { position: [1.55, 0.12, -1.55], label: 'M1 · CCW' },
  { position: [-1.55, 0.12, 1.55], label: 'M2 · CCW' },
  { position: [-1.55, 0.12, -1.55], label: 'M3 · CW' },
  { position: [1.55, 0.12, 1.55], label: 'M4 · CW' },
];

function Shape({ component, color }: { component: StructureComponentDefinition; color: string }) {
  const primitive = component.scene.primitive;
  if (primitive === 'frame') {
    return <group><mesh rotation={[0, Math.PI / 4, 0]}><boxGeometry args={[4.2, 0.12, 0.18]} /><meshStandardMaterial color={color} /></mesh><mesh rotation={[0, -Math.PI / 4, 0]}><boxGeometry args={[4.2, 0.12, 0.18]} /><meshStandardMaterial color={color} /></mesh><mesh><boxGeometry args={[1.05, 0.14, 1.05]} /><meshStandardMaterial color={color} /></mesh></group>;
  }
  if (primitive === 'landing') {
    return <group><mesh position={[-0.65, -0.42, 0]}><boxGeometry args={[0.08, 0.7, 2.5]} /><meshStandardMaterial color={color} /></mesh><mesh position={[0.65, -0.42, 0]}><boxGeometry args={[0.08, 0.7, 2.5]} /><meshStandardMaterial color={color} /></mesh></group>;
  }
  if (primitive === 'motor-group' || primitive === 'propeller-group' || primitive === 'esc-group') {
    return <group>{motorPositions.map(({ position }, index) => {
      const [x, , z] = position;
      if (primitive === 'motor-group') return <mesh key={index} position={[x, 0.14, z]}><cylinderGeometry args={[0.24, 0.28, 0.22, 24]} /><meshStandardMaterial color={color} /></mesh>;
      if (primitive === 'propeller-group') return <group key={index} position={[x, 0.32, z]} rotation={[0, index < 2 ? Math.PI / 4 : -Math.PI / 4, 0]}><mesh><boxGeometry args={[1.25, 0.035, 0.1]} /><meshStandardMaterial color={color} /></mesh><mesh rotation={[0, Math.PI / 2, 0]}><boxGeometry args={[1.25, 0.035, 0.1]} /><meshStandardMaterial color={color} /></mesh></group>;
      return <mesh key={index} position={[x * 0.58, 0.05, z * 0.58]} rotation={[0, x * z > 0 ? Math.PI / 4 : -Math.PI / 4, 0]}><boxGeometry args={[0.42, 0.09, 0.18]} /><meshStandardMaterial color={color} /></mesh>;
    })}</group>;
  }
  if (primitive === 'gps') {
    return <group><mesh position={[0, -0.3, 0]}><cylinderGeometry args={[0.035, 0.035, 0.65, 12]} /><meshStandardMaterial color="#a7b7c2" /></mesh><mesh><cylinderGeometry args={[0.24, 0.24, 0.11, 24]} /><meshStandardMaterial color={color} /></mesh></group>;
  }
  if (primitive === 'payload') {
    return <group><mesh><sphereGeometry args={[0.22, 20, 16]} /><meshStandardMaterial color={color} /></mesh><mesh position={[0, 0, 0.22]}><cylinderGeometry args={[0.12, 0.12, 0.18, 20]} /><meshStandardMaterial color="#263540" /></mesh></group>;
  }
  if (primitive === 'mount') {
    return <mesh><cylinderGeometry args={[0.44, 0.44, 0.08, 24]} /><meshStandardMaterial color={color} transparent opacity={0.75} /></mesh>;
  }
  return <mesh><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color={color} /></mesh>;
}

function CourseModel({ components, selectedComponentId, selectedSystemId, viewMode, onSelect }: {
  components: StructureComponentDefinition[]; selectedComponentId: string; selectedSystemId: string | null;
  viewMode: StructureViewMode; onSelect: (id: string) => void;
}) {
  return <group rotation={[0, -0.25, 0]}>
    {components.map((component) => {
      const selected = component.id === selectedComponentId;
      const dimmed = Boolean(selectedSystemId && component.systemId !== selectedSystemId);
      const base = component.scene.position;
      const offset = viewMode === 'exploded' ? component.scene.explodedOffset : [0, 0, 0];
      const position = base.map((value, index) => value + offset[index]) as [number, number, number];
      return <group key={component.id} position={position} scale={component.scene.scale} onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); onSelect(component.id); }}>
        <group scale={selected ? 1.1 : 1}><Shape component={component} color={dimmed ? '#42515c' : component.scene.color} /></group>
        {selected ? <Marker position={[0, 0.55, 0]}>{component.name}</Marker> : null}
      </group>;
    })}
    <Marker position={[0, 0.18, -2.65]}>机头 ↑ Front</Marker>
    {motorPositions.map((item) => <Marker key={item.label} position={[item.position[0], 0.62, item.position[2]]}>{item.label}</Marker>)}
  </group>;
}

function supportsWebGL() {
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch { return false; }
}

export function StructureScene3D(props: {
  components: StructureComponentDefinition[]; selectedComponentId: string; selectedSystemId: string | null;
  viewMode: StructureViewMode; onSelect: (id: string) => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const webgl = useMemo(supportsWebGL, []);
  if (!webgl) return <StructureSceneFallback {...props} />;
  return <Shell aria-label="可旋转的 Quad X 结构教学模型">
    <Toolbar><Button type="button" variant="secondary" onClick={() => controls.current?.reset()}>复位视角</Button></Toolbar>
    <Canvas camera={{ position: [5.2, 4.2, 5.2], fov: 42 }} dpr={[1, 1.5]} frameloop="demand">
      <ambientLight intensity={1.25} /><directionalLight position={[4, 7, 4]} intensity={2.2} />
      <gridHelper args={[10, 20, '#31566c', '#1c3a4d']} position={[0, -0.75, 0]} />
      <CourseModel {...props} />
      <OrbitControls ref={controls} makeDefault enablePan={false} minDistance={4.5} maxDistance={10} minPolarAngle={0.35} maxPolarAngle={1.42} />
    </Canvas>
  </Shell>;
}
