import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import { ACESFilmicToneMapping } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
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
  const shadowSize = compactCamera ? 1024 : 2048;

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
        dpr={[1, 1.75]}
        gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.06 }}
        frameloop="demand"
        shadows
      >
        <color attach="background" args={['#0c2231']} />
        <fog attach="fog" args={['#0c2231', 10.5, 17]} />
        <StudioEnvironment preset="studio" />
        <ambientLight intensity={0.32} />
        <hemisphereLight args={['#c2e3f5', '#15252e', 0.56]} />
        <directionalLight
          position={[4.8, 7.6, 4.4]}
          intensity={2.45}
          castShadow
          shadow-mapSize-width={shadowSize}
          shadow-mapSize-height={shadowSize}
          shadow-bias={-0.0003}
          shadow-normalBias={0.02}
          shadow-camera-near={1}
          shadow-camera-far={16}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
        />
        <directionalLight position={[-4.5, 3.8, -3.5]} intensity={0.78} color="#79c4e6" />
        <pointLight position={[0, 3.5, -4.5]} intensity={0.55} color="#f4cf76" />
        {/* Studio turntable calibration ring + grid */}
        <mesh position={[0, groundPlaneY + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[2.85, 2.92, 72]} />
          <meshBasicMaterial color="#3c738f" transparent opacity={0.48} />
        </mesh>
        <gridHelper args={[10, 20, '#31566c', '#1c3a4d']} position={[0, groundPlaneY + 0.006, 0]} />
        <mesh
          position={[0, groundPlaneY, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
          raycast={() => null}
        >
          <planeGeometry args={[14, 14]} />
          <meshStandardMaterial
            color="#0b1c27"
            roughness={0.84}
            metalness={0.18}
            transparent
            opacity={0.88}
          />
        </mesh>
        <ContactShadows
          position={[0, groundPlaneY + 0.012, 0]}
          opacity={0.52}
          scale={8.2}
          blur={2.2}
          far={4.8}
          resolution={512}
          frames={1}
        />
        <Suspense fallback={null}>
          <QuadXTeachingModel {...props} />
        </Suspense>
        <OrbitControls
          ref={controls}
          makeDefault
          enablePan={false}
          minDistance={compactCamera ? 3.4 : 2.1}
          maxDistance={compactCamera ? 20 : 10.5}
          minPolarAngle={0.22}
          maxPolarAngle={1.48}
          target={[0, 0.05, 0]}
        />
      </Canvas>
    </Shell>
  );
}
