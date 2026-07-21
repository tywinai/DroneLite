import {
  Component,
  Suspense,
  useMemo,
  type ErrorInfo,
  type ReactNode,
  type RefObject,
} from 'react';
import styled from '@emotion/styled';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { Quaternion, Vector3 } from 'three';
import type { FlightCameraMode, FlightTrainingContent, Vector3Tuple } from './model';
import type { FlightState } from './simulation';
import { AltitudeReference } from './scene/AltitudeReference';
import { FlightDroneModel } from './scene/FlightDroneModel';

const Shell = styled.div`
  width: 100%;
  min-width: 0;
  max-width: 100%;
  height: 100%;
  min-height: 620px;
  overflow: hidden;
  border: 1px solid rgba(225, 236, 243, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background: radial-gradient(circle at 50% 25%, #91b8c7 0%, #517f96 48%, #24485d 100%);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 600px;
  }
`;

const SceneUnavailable = styled.div`
  display: grid;
  width: 100%;
  height: 100%;
  min-height: 620px;
  place-items: center;
  border: 1px solid rgba(225, 236, 243, 0.16);
  border-radius: ${({ theme }) => theme.radii.md};
  background: #102f43;
  color: ${({ theme }) => theme.colors.textInverse};
  font-size: 14px;
`;

function CameraRig({
  stateRef,
  mode,
}: {
  stateRef: RefObject<FlightState>;
  mode: FlightCameraMode;
}) {
  const desired = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);
  const orientation = useMemo(() => new Quaternion(), []);
  useFrame(({ camera }, delta) => {
    const state = stateRef.current;
    if (!state) return;
    target.set(...state.position);
    if (mode === 'follow') {
      camera.up.set(0, 1, 0);
      orientation.set(...state.quaternion);
      desired.set(0, 2.05, 4.8).applyQuaternion(orientation).add(target);
      camera.position.lerp(desired, 1 - Math.exp(-3.4 * delta));
      camera.lookAt(target.x, target.y + 0.35, target.z);
    } else if (mode === 'pilot') {
      camera.up.set(0, 1, 0);
      desired.set(5.8, 3.5, 7.2);
      camera.position.lerp(desired, 1 - Math.exp(-4.5 * delta));
      camera.lookAt(target.x, target.y + 0.3, target.z);
    } else {
      camera.up.set(0, 0, -1);
      desired.set(target.x, target.y + 6.5, target.z + 0.001);
      camera.position.lerp(desired, 1 - Math.exp(-5 * delta));
      camera.lookAt(target.x, 0, target.z);
    }
  });
  return null;
}

function LandingPad() {
  return (
    <group position={[0, 0.025, 0]}>
      <mesh receiveShadow>
        <cylinderGeometry args={[2.15, 2.15, 0.06, 64]} />
        <meshStandardMaterial color="#505b61" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.25, 1.34, 64]} />
        <meshBasicMaterial color="#f1f3ef" />
      </mesh>
      <mesh position={[-0.32, 0.05, 0]}>
        <boxGeometry args={[0.16, 0.012, 1.05]} />
        <meshBasicMaterial color="#f1f3ef" />
      </mesh>
      <mesh position={[0.32, 0.05, 0]}>
        <boxGeometry args={[0.16, 0.012, 1.05]} />
        <meshBasicMaterial color="#f1f3ef" />
      </mesh>
      <mesh position={[0, 0.05, 0]}>
        <boxGeometry args={[0.72, 0.012, 0.16]} />
        <meshBasicMaterial color="#f1f3ef" />
      </mesh>
    </group>
  );
}

function SafetyArea() {
  const cones = [-12, -8, -4, 0, 4, 8, 12];
  return (
    <>
      <mesh position={[0, 0.012, 8.2]}>
        <boxGeometry args={[7, 0.024, 2.4]} />
        <meshStandardMaterial color="#34434a" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.03, 8.2]}>
        <boxGeometry args={[2.4, 0.035, 1.1]} />
        <meshStandardMaterial color="#d9c45c" roughness={0.8} />
      </mesh>
      <Line
        points={[
          [-13, 0.05, 6],
          [13, 0.05, 6],
        ]}
        color="#f2d356"
        lineWidth={2}
        dashed
        dashSize={0.45}
        gapSize={0.28}
      />
      <Line
        points={[
          [-13, 0.05, -9],
          [13, 0.05, -9],
          [13, 0.05, 6],
          [-13, 0.05, 6],
          [-13, 0.05, -9],
        ]}
        color="#e6ece9"
        lineWidth={1.5}
      />
      {cones.map((x) => (
        <group key={x} position={[x, 0.18, 6]}>
          <mesh castShadow>
            <coneGeometry args={[0.13, 0.38, 18]} />
            <meshStandardMaterial color="#e97b31" roughness={0.7} />
          </mesh>
          <mesh position={[0, -0.15, 0]}>
            <cylinderGeometry args={[0.21, 0.21, 0.04, 18]} />
            <meshStandardMaterial color="#ece7d9" />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Windsock() {
  return (
    <group position={[-9, 0, -5]}>
      <mesh position={[0, 2.2, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.05, 4.4, 12]} />
        <meshStandardMaterial color="#b8c1c3" metalness={0.7} />
      </mesh>
      <group position={[0, 4.15, 0]} rotation={[0, 0, -0.18]}>
        <mesh position={[0.75, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <coneGeometry args={[0.3, 1.5, 18, 1, true]} />
          <meshStandardMaterial color="#e04d37" side={2} />
        </mesh>
        <mesh position={[0.44, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.31, 0.035, 8, 24]} />
          <meshStandardMaterial color="#f0eee5" />
        </mesh>
      </group>
    </group>
  );
}

function Perimeter() {
  const treePositions = useMemo<Vector3Tuple[]>(
    () =>
      Array.from({ length: 18 }, (_, index) => {
        const x = -22 + index * 2.6;
        return [x, 0, -17 - (index % 3) * 0.6];
      }),
    []
  );
  const fencePosts = useMemo(() => Array.from({ length: 17 }, (_, index) => -20 + index * 2.5), []);
  return (
    <>
      <group position={[13, 0, -14]}>
        <mesh position={[0, 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[15, 4, 4.8]} />
          <meshStandardMaterial color="#c8d0cf" roughness={0.82} />
        </mesh>
        <mesh position={[0, 4.15, 0]} rotation={[0, 0, -0.04]}>
          <boxGeometry args={[15.6, 0.35, 5.3]} />
          <meshStandardMaterial color="#53646b" roughness={0.75} />
        </mesh>
        {[-5, -2.5, 0, 2.5, 5].map((x) => (
          <mesh key={x} position={[x, 2.25, 2.43]}>
            <boxGeometry args={[1.4, 1.25, 0.08]} />
            <meshStandardMaterial color="#4b778d" metalness={0.15} roughness={0.32} />
          </mesh>
        ))}
      </group>
      {treePositions.map((position, index) => (
        <group key={index} position={position}>
          <mesh position={[0, 1.2, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.17, 2.4, 10]} />
            <meshStandardMaterial color="#654c37" roughness={1} />
          </mesh>
          <mesh position={[0, 2.8, 0]} castShadow>
            <coneGeometry args={[0.9, 2.7, 10]} />
            <meshStandardMaterial color={index % 2 ? '#315c3c' : '#3c6945'} roughness={1} />
          </mesh>
        </group>
      ))}
      {fencePosts.map((x) => (
        <group key={x} position={[x, 0, -11.5]}>
          <mesh position={[0, 0.8, 0]}>
            <boxGeometry args={[0.06, 1.6, 0.06]} />
            <meshStandardMaterial color="#8b999d" metalness={0.65} />
          </mesh>
          <mesh position={[1.25, 0.45, 0]}>
            <boxGeometry args={[2.5, 0.035, 0.035]} />
            <meshStandardMaterial color="#8b999d" metalness={0.65} />
          </mesh>
          <mesh position={[1.25, 1.1, 0]}>
            <boxGeometry args={[2.5, 0.035, 0.035]} />
            <meshStandardMaterial color="#8b999d" metalness={0.65} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function TrainingBase({ content }: { content: FlightTrainingContent }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[70, 70]} />
        <meshStandardMaterial color="#527a51" roughness={0.98} />
      </mesh>
      <gridHelper args={[30, 30, '#82a77f', '#668e65']} position={[0, 0.012, 0]} />
      <LandingPad />
      <SafetyArea />
      <Windsock />
      <Perimeter />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.075, 0]}>
        <ringGeometry
          args={[content.training.hoverRadius - 0.045, content.training.hoverRadius + 0.045, 64]}
        />
        <meshBasicMaterial color="#f3d35c" transparent opacity={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <ringGeometry
          args={[content.training.landingRadius * 0.45, content.training.landingRadius, 64]}
        />
        <meshBasicMaterial color="#f7faf8" transparent opacity={0.86} />
      </mesh>
      <mesh position={[0, content.training.targetAltitude, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[content.training.hoverRadius, 0.035, 12, 64]} />
        <meshBasicMaterial color="#71d1f0" transparent opacity={0.82} />
      </mesh>
    </>
  );
}

function FlightWorld({
  stateRef,
  state,
  trail,
  cameraMode,
  content,
  motorOutputs,
}: {
  stateRef: RefObject<FlightState>;
  state: FlightState;
  trail: Vector3Tuple[];
  cameraMode: FlightCameraMode;
  content: FlightTrainingContent;
  motorOutputs: readonly number[];
}) {
  return (
    <>
      <ambientLight intensity={0.58} />
      <hemisphereLight args={['#d9eef4', '#304b31', 1.25]} />
      <directionalLight
        position={[7, 12, 6]}
        intensity={2.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <TrainingBase content={content} />
      <AltitudeReference
        aircraftPosition={state.position}
        targetAltitude={content.training.targetAltitude}
        cameraMode={cameraMode}
      />
      {trail.length >= 2 ? (
        <Line
          points={trail}
          color="#f5cf54"
          lineWidth={2.2}
          transparent
          opacity={0.9}
          raycast={() => null}
        />
      ) : null}
      <Suspense fallback={null}>
        <FlightDroneModel stateRef={stateRef} motorOutputs={motorOutputs} />
      </Suspense>
      <CameraRig stateRef={stateRef} mode={cameraMode} />
    </>
  );
}

class SceneErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Fallback preserves the training path. */
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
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

interface FlightScene3DProps {
  stateRef: RefObject<FlightState>;
  state: FlightState;
  trail: Vector3Tuple[];
  cameraMode: FlightCameraMode;
  content: FlightTrainingContent;
  motorOutputs: readonly number[];
}

export function FlightScene3D({
  stateRef,
  state,
  trail,
  cameraMode,
  content,
  motorOutputs,
}: FlightScene3DProps) {
  const webgl = useMemo(supportsWebGL, []);
  const unavailable = <SceneUnavailable>真实三维飞行场暂不可用</SceneUnavailable>;
  if (!webgl) return unavailable;
  return (
    <SceneErrorBoundary fallback={unavailable}>
      <Shell aria-label="学校无人机规范飞行训练场">
        <Canvas camera={{ position: [5.8, 3.5, 7.2], fov: 46 }} dpr={[1, 1.5]} shadows>
          <color attach="background" args={['#86afbf']} />
          <fog attach="fog" args={['#a9c2c8', 24, 62]} />
          <FlightWorld
            stateRef={stateRef}
            state={state}
            trail={trail}
            cameraMode={cameraMode}
            content={content}
            motorOutputs={motorOutputs}
          />
        </Canvas>
      </Shell>
    </SceneErrorBoundary>
  );
}
