import { useEffect, useMemo, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { ArrowCounterClockwise, ArrowsOut, Cube } from '@phosphor-icons/react';
import { PerspectiveCamera } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { IconButton } from '@/components/ui/primitives';
import { getAssemblyRenderItems } from './model';
import { AssemblySceneFallback } from './AssemblySceneFallback';
import { AssemblyModel } from './scene/AssemblyModel';

const Shell = styled.div`
  position: relative;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  height: 100%;
  min-height: 560px;
  overflow: hidden;
  border: 1px solid rgba(222, 236, 244, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background: radial-gradient(
    circle at 50% 30%,
    rgba(39, 91, 120, 0.82) 0%,
    rgba(16, 35, 51, 0.96) 56%,
    #081722 100%
  );

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 540px;
  }
`;

const Toolbar = styled.div`
  position: absolute;
  right: 12px;
  bottom: 126px;
  z-index: 5;
  display: flex;
  gap: 3px;
  padding: 3px;
  border: 1px solid rgba(222, 236, 244, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.84);
  backdrop-filter: blur(10px);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    bottom: 132px;
  }
`;

const SceneButton = styled(IconButton)`
  width: 36px;
  height: 36px;
  min-height: 36px;
  border-color: transparent;
  background: transparent;
  color: rgba(243, 247, 249, 0.78);

  &:hover:not(:disabled) {
    background: rgba(243, 247, 249, 0.12);
    color: ${({ theme }) => theme.colors.textInverse};
  }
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

function ResponsiveAssemblyCamera() {
  const { camera, size, invalidate } = useThree();

  useEffect(() => {
    const compact = size.width <= 560;
    camera.position.set(compact ? 6.9 : 5.2, compact ? 4.7 : 3.7, compact ? 6.9 : 5.2);
    if (camera instanceof PerspectiveCamera) camera.fov = compact ? 44 : 36;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, size.width]);

  return null;
}

export function AssemblyScene3D({
  placedByStep,
  completedSlotsByStep,
  currentStepId,
  activeSlotId,
  onSelectSlot,
}: {
  placedByStep: Record<string, string>;
  completedSlotsByStep: Record<string, string[]>;
  currentStepId: string | null;
  activeSlotId: string | null;
  onSelectSlot: (slotId: string) => void;
}) {
  const groundY = -1.22;
  const controls = useRef<OrbitControlsImpl>(null);
  const webgl = useMemo(supportsWebGL, []);
  const [exploded, setExploded] = useState(true);
  const [animatingTargetId, setAnimatingTargetId] = useState<string | null>(null);
  const previousInstalled = useRef<Set<string>>(new Set());

  const { installed, pending } = useMemo(
    () => getAssemblyRenderItems(placedByStep, completedSlotsByStep),
    [completedSlotsByStep, placedByStep]
  );

  useEffect(() => {
    const current = new Set(installed.map((item) => item.id));
    const added = Array.from(current).find((id) => !previousInstalled.current.has(id)) ?? null;
    previousInstalled.current = current;
    if (added) {
      setAnimatingTargetId(added);
      const timer = window.setTimeout(() => setAnimatingTargetId(null), 900);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [installed]);

  if (!webgl) {
    return (
      <AssemblySceneFallback
        installed={installed}
        pending={pending}
        currentStepId={currentStepId}
        activeSlotId={activeSlotId}
        onSelectSlot={onSelectSlot}
      />
    );
  }

  return (
    <Shell aria-label="可旋转的爆炸式装配工作台">
      <Toolbar aria-label="装配场景控制">
        <SceneButton
          type="button"
          variant="ghost"
          aria-label="复位视角"
          title="复位视角"
          onClick={() => controls.current?.reset()}
        >
          <ArrowCounterClockwise weight="bold" aria-hidden="true" />
        </SceneButton>
        <SceneButton
          type="button"
          variant="ghost"
          aria-label={exploded ? '切换到合体视图' : '切换到分解视图'}
          title={exploded ? '合体视图' : '分解视图'}
          onClick={() => setExploded((value) => !value)}
        >
          {exploded ? (
            <Cube weight="bold" aria-hidden="true" />
          ) : (
            <ArrowsOut weight="bold" aria-hidden="true" />
          )}
        </SceneButton>
      </Toolbar>
      <Canvas
        camera={{ position: [5.2, 3.7, 5.2], fov: 36 }}
        dpr={[1, 1.5]}
        frameloop="demand"
        shadows
      >
        <ResponsiveAssemblyCamera />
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
        <gridHelper args={[10, 20, '#31566c', '#1c3a4d']} position={[0, groundY + 0.03, 0]} />
        <mesh
          position={[0, groundY, 0]}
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
          position={[0, groundY + 0.05, 0]}
          opacity={0.46}
          scale={7.8}
          blur={2.4}
          far={4.8}
          resolution={512}
          frames={1}
        />
        <AssemblyModel
          installed={installed}
          pending={pending}
          currentStepId={currentStepId}
          activeSlotId={activeSlotId}
          exploded={exploded}
          animatingTargetId={animatingTargetId}
          onSelectSlot={onSelectSlot}
        />
        <OrbitControls
          ref={controls}
          makeDefault
          enablePan={false}
          minDistance={4.8}
          maxDistance={11}
          minPolarAngle={0.32}
          maxPolarAngle={1.44}
          target={[0, 0.05, 0]}
        />
      </Canvas>
    </Shell>
  );
}
