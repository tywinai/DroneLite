import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import styled from '@emotion/styled';
import { keyframes } from '@emotion/react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  HANGAR_CAMERA_PRESETS,
  HANGAR_DRONE_GLB_URL,
  hasWebGLContext,
  type HangarFocusZone,
} from './hangarPresets';

const radarSpin = keyframes`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`;

const StageWrap = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 280px;
  overflow: hidden;
  background:
    radial-gradient(circle at 54% 46%, rgba(34, 211, 238, 0.16) 0%, rgba(14, 116, 144, 0.06) 36%, transparent 66%),
    radial-gradient(circle at 50% 100%, rgba(16, 185, 129, 0.12), transparent 52%),
    #060c16;
`;

const TelemetryBadge = styled.div`
  position: absolute;
  z-index: 3;
  left: 16px;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 11px;
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 6px;
  background: rgba(7, 13, 24, 0.78);
  color: #67e8f9;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  backdrop-filter: blur(10px);
  pointer-events: none;
`;

const PulseDot = styled.span`
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #22d3ee;
  box-shadow: 0 0 8px #22d3ee;
`;

const CornerHint = styled.div`
  position: absolute;
  z-index: 3;
  right: 16px;
  bottom: 14px;
  padding: 5px 10px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 6px;
  background: rgba(7, 13, 24, 0.72);
  color: #94a3b8;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 10px;
  letter-spacing: 0.06em;
  pointer-events: none;
`;

const BlueprintFallback = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  background:
    radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.14), transparent 58%),
    linear-gradient(rgba(56, 189, 248, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.06) 1px, transparent 1px),
    #060c16;
  background-size: auto, 28px 28px, 28px 28px, auto;
`;

const RadarRing = styled.div`
  position: absolute;
  width: 240px;
  height: 240px;
  border-radius: 999px;
  border: 1px dashed rgba(34, 211, 238, 0.28);
  animation: ${radarSpin} 26s linear infinite;
`;

class CanvasErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function BlueprintSchematic({ label }: { label: string }) {
  return (
    <BlueprintFallback aria-hidden="true">
      <RadarRing />
      <svg width="230" height="190" viewBox="0 0 230 190" fill="none">
        <circle cx="115" cy="95" r="76" stroke="rgba(34,211,238,0.22)" strokeWidth="1" />
        <circle cx="115" cy="95" r="48" stroke="rgba(34,211,238,0.16)" strokeWidth="1" strokeDasharray="4 4" />
        <line x1="56" y1="42" x2="174" y2="148" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="174" y1="42" x2="56" y2="148" stroke="#38bdf8" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="92" y="72" width="46" height="46" rx="8" fill="rgba(14,23,38,0.92)" stroke="#22d3ee" strokeWidth="2" />
        <rect x="103" y="83" width="24" height="24" rx="4" fill="rgba(34,211,238,0.22)" stroke="#67e8f9" strokeWidth="1.2" />
        {[
          [56, 42],
          [174, 42],
          [56, 148],
          [174, 148],
        ].map(([cx, cy], index) => (
          <g key={index}>
            <circle cx={cx} cy={cy} r="24" stroke="rgba(34,211,238,0.45)" strokeWidth="1.4" strokeDasharray="6 4" />
            <circle cx={cx} cy={cy} r="8" fill="#0e1726" stroke="#22d3ee" strokeWidth="2" />
          </g>
        ))}
        <text x="115" y="182" textAnchor="middle" fill="#67e8f9" fontSize="10" fontFamily="monospace" letterSpacing="1.6">
          {label}
        </text>
      </svg>
    </BlueprintFallback>
  );
}

function HangarTurntable({ focusZone }: { focusZone: HangarFocusZone }) {
  const { scene } = useGLTF(HANGAR_DRONE_GLB_URL);
  const { camera } = useThree();
  const rigRef = useRef<THREE.Group>(null);
  const ringOuterRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);
  const propRefs = useRef<THREE.Object3D[]>([]);

  const clonedDrone = useMemo(() => {
    const clone = scene.clone(true);
    const props: THREE.Object3D[] = [];
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
      if (/^propeller/i.test(child.name)) {
        props.push(child);
      }
    });
    propRefs.current = props;
    return clone;
  }, [scene]);

  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const currentLook = useRef(new THREE.Vector3(0, 0.25, 0));

  useFrame((state, delta) => {
    const preset = HANGAR_CAMERA_PRESETS[focusZone];
    const t = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    const pointerX = state.pointer.x * 0.42;
    const pointerY = state.pointer.y * 0.24;

    targetPos.set(
      preset.position[0] + pointerX,
      preset.position[1] + pointerY,
      preset.position[2]
    );
    targetLook.set(...preset.target);

    camera.position.lerp(targetPos, 1 - Math.exp(-3.4 * dt));
    currentLook.current.lerp(targetLook, 1 - Math.exp(-4.0 * dt));
    camera.lookAt(currentLook.current);

    if (rigRef.current) {
      rigRef.current.rotation.y += dt * (preset.spinProps ? 0.36 : 0.24);
      rigRef.current.position.y = 0.34 + Math.sin(t * 1.8) * 0.065;
      const desiredPitch = preset.pitchTilt ?? 0;
      rigRef.current.rotation.x += (desiredPitch - rigRef.current.rotation.x) * (1 - Math.exp(-4 * dt));
    }

    if (ringOuterRef.current) {
      ringOuterRef.current.rotation.z = t * 0.14;
    }
    if (ringInnerRef.current) {
      ringInnerRef.current.rotation.z = -t * 0.26;
    }

    if (preset.spinProps) {
      propRefs.current.forEach((prop, index) => {
        prop.rotation.y += dt * (index % 2 === 0 ? 22 : -22);
      });
    }
  });

  return (
    <>
      <color attach="background" args={['#060c16']} />
      <fog attach="fog" args={['#060c16', 9, 22]} />
      <ambientLight intensity={0.75} color="#cbd5e1" />
      <hemisphereLight args={['#38bdf8', '#0a1628', 0.95]} />
      <directionalLight position={[5, 8, 6]} intensity={2.2} color="#f8fafc" />
      <directionalLight position={[-5, 3, -4]} intensity={1.35} color="#22d3ee" />
      <pointLight position={[0, -0.4, 0]} intensity={1.8} distance={6} color="#06b6d4" />

      {/* Illuminated Hangar Turntable Platform */}
      <group position={[0, -0.78, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[3.4, 64]} />
          <meshStandardMaterial color="#0b1424" metalness={0.55} roughness={0.42} />
        </mesh>
        <mesh ref={ringOuterRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[2.38, 2.45, 72]} />
          <meshBasicMaterial color="#22d3ee" transparent opacity={0.42} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={ringInnerRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[1.48, 1.53, 48]} />
          <meshBasicMaterial color="#10b981" transparent opacity={0.36} side={THREE.DoubleSide} />
        </mesh>
        <gridHelper args={[14, 28, '#164e63', '#0e2236']} position={[0, -0.01, 0]} />
      </group>

      {/* Levitating CAD Quad-X Drone */}
      <group ref={rigRef} position={[0, 0.34, 0]} scale={1.15}>
        <primitive object={clonedDrone} />
      </group>
    </>
  );
}

export interface HangarDroneCanvasProps {
  focusZone?: HangarFocusZone;
  className?: string;
}

export function HangarDroneCanvas({ focusZone = 'overview', className }: HangarDroneCanvasProps) {
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    setWebglReady(hasWebGLContext());
  }, []);

  const preset = HANGAR_CAMERA_PRESETS[focusZone];
  const fallback = <BlueprintSchematic label={preset.telemetryTag} />;

  return (
    <StageWrap className={className} aria-label="三维虚拟实验室机库无人机展示">
      {webglReady ? (
        <CanvasErrorBoundary fallback={fallback}>
          <Canvas
            dpr={[1, 1.75]}
            camera={{ position: [4.2, 2.35, 4.4], fov: 36, near: 0.1, far: 60 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
          >
            <Suspense fallback={null}>
              <HangarTurntable focusZone={focusZone} />
            </Suspense>
          </Canvas>
        </CanvasErrorBoundary>
      ) : (
        fallback
      )}

      <TelemetryBadge>
        <PulseDot aria-hidden="true" />
        <span>{preset.telemetryTag}</span>
      </TelemetryBadge>
      <CornerHint>{preset.label}</CornerHint>
    </StageWrap>
  );
}
