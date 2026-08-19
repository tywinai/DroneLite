import { Component, useMemo, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Vector3 } from 'three';
import type { CropProtectionState, FootballState, ScenarioDroneState } from './model';

function supportsWebGL() {
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const fallback = (
  <div role="img" aria-label="三维场景暂不可用">
    三维场景暂不可用，仍可使用下方键盘和页面控制器操作。
  </div>
);

class ScenarioSceneErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? fallback : this.props.children;
  }
}

function CameraRig({ drone }: { drone: ScenarioDroneState }) {
  const target = useMemo(() => new Vector3(), []);
  useFrame(({ camera }, delta) => {
    const { position, heading } = drone;
    const behindX = -Math.sin(heading);
    const behindZ = Math.cos(heading);
    target.set(position.x + behindX * 7, 7, position.z + behindZ * 7);
    camera.position.lerp(target, 1 - Math.exp(-3 * delta));
    camera.lookAt(position.x, 0, position.z);
  });
  return null;
}

function Drone({ state, color = '#1769aa' }: { state: ScenarioDroneState; color?: string }) {
  return (
    <group position={[state.position.x, 1.7, state.position.z]} rotation={[0, state.heading, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.72, 0.16, 0.34]} />
        <meshStandardMaterial color={color} roughness={0.36} />
      </mesh>
      {[-0.55, 0.55].flatMap((x) =>
        [-0.3, 0.3].map((z) => (
          <group key={`${x}-${z}`} position={[x, 0, z]}>
            <mesh>
              <cylinderGeometry args={[0.035, 0.035, 0.55, 10]} />
              <meshStandardMaterial color={color} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.18, 0.018, 8, 20]} />
              <meshStandardMaterial color="#bac6cb" />
            </mesh>
          </group>
        ))
      )}
    </group>
  );
}

function CropWorld({ state }: { state: CropProtectionState }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 24]} />
        <meshStandardMaterial color="#6b9a57" />
      </mesh>
      {state.plots.map((plot) => (
        <mesh key={plot.id} position={[plot.position.x, 0.04, plot.position.z]} receiveShadow>
          <boxGeometry args={[1.85, 0.08, 1.45]} />
          <meshStandardMaterial
            color={plot.covered ? '#3d8a57' : plot.contactSeconds > 0 ? '#d5ba55' : '#9ab86b'}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.08, 8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[24, 2.4]} />
        <meshStandardMaterial color="#b59b68" />
      </mesh>
      {state.sprayOn ? (
        <mesh
          position={[state.drone.position.x, 0.12, state.drone.position.z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[1.65, 32]} />
          <meshStandardMaterial color="#b7e4f2" transparent opacity={0.42} />
        </mesh>
      ) : null}
      <Drone state={state.drone} color="#1769aa" />
      <CameraRig drone={state.drone} />
    </>
  );
}

function FootballWorld({ state }: { state: FootballState }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[34, 22]} />
        <meshStandardMaterial color="#3d8053" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[2.1, 2.16, 48]} />
        <meshStandardMaterial color="#d8e4d5" />
      </mesh>
      <mesh position={[0, 0.5, -8.5]}>
        <boxGeometry args={[5.6, 1, 0.18]} />
        <meshStandardMaterial color="#e8ece7" />
      </mesh>
      <mesh position={[0, 0.5, 8.5]}>
        <boxGeometry args={[5.6, 1, 0.18]} />
        <meshStandardMaterial color="#e8ece7" />
      </mesh>
      <mesh position={[state.ball.position.x, 0.35, state.ball.position.z]}>
        <sphereGeometry args={[0.34, 20, 12]} />
        <meshStandardMaterial color="#f7f3df" />
      </mesh>
      <Drone state={state.player} color="#1769aa" />
      <Drone state={state.opponent} color="#a33f44" />
      <CameraRig drone={state.player} />
    </>
  );
}

export function ScenarioScene3D({
  kind,
  cropState,
  footballState,
}: {
  kind: 'crop' | 'football';
  cropState?: CropProtectionState;
  footballState?: FootballState;
}) {
  if (!supportsWebGL()) return fallback;
  return (
    <ScenarioSceneErrorBoundary>
      <Canvas shadows camera={{ position: [8, 8, 10], fov: 42 }} dpr={[1, 1.5]}>
        <color attach="background" args={[kind === 'crop' ? '#b8d0d5' : '#9dbfc9']} />
        <ambientLight intensity={1.4} />
        <directionalLight position={[4, 9, 5]} intensity={2.2} castShadow />
        {kind === 'crop' && cropState ? <CropWorld state={cropState} /> : null}
        {kind === 'football' && footballState ? <FootballWorld state={footballState} /> : null}
        <OrbitControls enablePan={false} enableZoom={false} enableRotate={false} />
      </Canvas>
    </ScenarioSceneErrorBoundary>
  );
}
