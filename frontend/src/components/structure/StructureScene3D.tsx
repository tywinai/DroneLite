import { useMemo, useRef } from 'react';
import styled from '@emotion/styled';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Button, Inline } from '@/components/ui/primitives';
import type { StructureComponentDefinition, StructureViewMode } from './model';
import { StructureSceneFallback } from './StructureSceneFallback';
import { QuadXTeachingModel } from './scene/QuadXTeachingModel';

const Shell = styled.div`
  position: relative;
  height: clamp(430px, 58vh, 660px);
  overflow: hidden;
  border: 1px solid rgba(222, 236, 244, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background:
    radial-gradient(circle at 50% 30%, rgba(39, 91, 120, 0.82) 0%, rgba(16, 35, 51, 0.96) 56%, #081722 100%);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    height: 410px;
  }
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

export function StructureScene3D(props: {
  components: StructureComponentDefinition[];
  selectedComponentId: string;
  selectedSystemId: string | null;
  viewMode: StructureViewMode;
  onSelect: (id: string) => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const webgl = useMemo(supportsWebGL, []);
  if (!webgl) return <StructureSceneFallback {...props} />;
  return (
    <Shell aria-label="可旋转的精细化 Quad X 结构教学模型">
      <Toolbar>
        <Button type="button" variant="secondary" onClick={() => controls.current?.reset()}>复位视角</Button>
      </Toolbar>
      <Canvas camera={{ position: [4.8, 3.8, 4.8], fov: 38 }} dpr={[1, 1.5]} frameloop="demand" shadows>
        <color attach="background" args={['#0c2231']} />
        <fog attach="fog" args={['#0c2231', 9.5, 15]} />
        <ambientLight intensity={0.72} />
        <hemisphereLight args={['#b9def1', '#17252d', 0.86]} />
        <directionalLight
          position={[4.8, 7.2, 4.2]}
          intensity={2.35}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-near={1}
          shadow-camera-far={15}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
        />
        <directionalLight position={[-4, 3.5, -3]} intensity={0.92} color="#71b8db" />
        <pointLight position={[0, 3.5, -4.5]} intensity={0.72} color="#f4cf76" />
        <gridHelper args={[10, 20, '#31566c', '#1c3a4d']} position={[0, -0.84, 0]} />
        <mesh position={[0, -0.87, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow raycast={() => null}>
          <planeGeometry args={[12, 12]} />
          <meshStandardMaterial color="#0b1c27" roughness={0.96} metalness={0.08} transparent opacity={0.82} />
        </mesh>
        <ContactShadows position={[0, -0.82, 0]} opacity={0.46} scale={7.8} blur={2.4} far={4.8} resolution={512} frames={1} />
        <QuadXTeachingModel {...props} />
        <OrbitControls
          ref={controls}
          makeDefault
          enablePan={false}
          minDistance={4.4}
          maxDistance={10}
          minPolarAngle={0.32}
          maxPolarAngle={1.44}
          target={[0, 0.05, 0]}
        />
      </Canvas>
    </Shell>
  );
}
