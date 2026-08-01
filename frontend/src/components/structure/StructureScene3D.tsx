import { useEffect, useMemo, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { IconButton, Inline } from '@/components/ui/primitives';
import type { StructureComponentDefinition, StructureViewMode } from './model';
import { StructureSceneFallback } from './StructureSceneFallback';
import { QuadXTeachingModel } from './scene/QuadXTeachingModel';

const Shell = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid rgba(222, 236, 244, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background: radial-gradient(
    circle at 50% 30%,
    rgba(39, 91, 120, 0.82) 0%,
    rgba(16, 35, 51, 0.96) 56%,
    #081722 100%
  );
`;

const Toolbar = styled(Inline)`
  position: absolute;
  bottom: 16px;
  left: 16px;
  z-index: 5;
`;
const ResetButton = styled(IconButton)`
  width: 36px;
  min-height: 36px;
  height: 36px;

  svg {
    width: 17px;
    height: 17px;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 44px;
    min-height: 44px;
    height: 44px;
  }
`;

const groundPlaneY = -1.24;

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
  onSelect: (id: string, anchor?: { x: number; y: number }) => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const webgl = useMemo(supportsWebGL, []);
  const [compactCamera, setCompactCamera] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const media = window.matchMedia('(max-width: 768px)');
    const onChange = (event: MediaQueryListEvent) => setCompactCamera(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  if (!webgl) return <StructureSceneFallback {...props} />;
  const cameraPosition: [number, number, number] = compactCamera
    ? [8.8, 6.8, 8.8]
    : [5.55, 4.4, 5.55];
  return (
    <Shell aria-label="可旋转的精细化 Quad X 结构教学模型">
      <Toolbar>
        <ResetButton
          type="button"
          variant="secondary"
          aria-label="复位视角"
          title="复位视角"
          onClick={() => controls.current?.reset()}
        >
          <ArrowCounterClockwise weight="bold" aria-hidden="true" />
        </ResetButton>
      </Toolbar>
      <Canvas
        key={compactCamera ? 'compact-camera' : 'desktop-camera'}
        camera={{ position: cameraPosition, fov: 38 }}
        dpr={[1, 1.5]}
        frameloop="demand"
        shadows
      >
        <color attach="background" args={['#0c2231']} />
        <fog attach="fog" args={['#0c2231', 9.5, 15]} />
        <ambientLight intensity={0.48} />
        <hemisphereLight args={['#b9def1', '#17252d', 0.62]} />
        <directionalLight
          position={[4.8, 7.2, 4.2]}
          intensity={2.7}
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
        <directionalLight position={[-4, 3.5, -3]} intensity={0.68} color="#71b8db" />
        <pointLight position={[0, 3.5, -4.5]} intensity={0.48} color="#f4cf76" />
        <gridHelper args={[10, 20, '#31566c', '#1c3a4d']} position={[0, groundPlaneY + 0.006, 0]} />
        <mesh
          position={[0, groundPlaneY, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          raycast={() => null}
        >
          <planeGeometry args={[12, 12]} />
          <meshStandardMaterial
            color="#0b1c27"
            roughness={0.96}
            metalness={0.08}
            transparent
            opacity={0.82}
          />
        </mesh>
        <ContactShadows
          position={[0, groundPlaneY + 0.012, 0]}
          opacity={0.46}
          scale={7.8}
          blur={2.4}
          far={4.8}
          resolution={512}
          frames={1}
        />
        <QuadXTeachingModel {...props} />
        <OrbitControls
          ref={controls}
          makeDefault
          enablePan={false}
          minDistance={compactCamera ? 6.5 : 4.4}
          maxDistance={compactCamera ? 20 : 10}
          minPolarAngle={0.32}
          maxPolarAngle={1.44}
          target={[0, 0.05, 0]}
        />
      </Canvas>
    </Shell>
  );
}
