import { Component, useMemo, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { CropDroneModel } from './CropDroneModel';
import { CropField } from './CropField';
import { CropMinimap } from './CropMinimap';
import { RouteOverlay } from './RouteOverlay';
import { SprayVisual } from './SprayVisual';
import type { CropRoute } from './route';
import type { CropState } from './state';

export interface CropScene3DProps {
  state: CropState;
  doseGrid: Float32Array;
  route: CropRoute;
  showHeatmap: boolean;
}

function supportsWebGL() {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function CameraRig({ state }: { state: CropState }) {
  const target = useMemo(() => new Vector3(), []);
  useFrame(({ camera }, delta) => {
    const behindX = -Math.sin(state.drone.heading);
    const behindZ = Math.cos(state.drone.heading);
    target.set(
      state.drone.position.x + behindX * 8,
      Math.max(7.2, state.altitude + 5.5),
      state.drone.position.z + behindZ * 8
    );
    camera.position.lerp(target, 1 - Math.exp(-3 * delta));
    camera.lookAt(state.drone.position.x, state.altitude, state.drone.position.z);
  });
  return null;
}

function Fallback({ state, doseGrid, route }: Omit<CropScene3DProps, 'showHeatmap'>) {
  return (
    <div>
      <p role="status" style={{ margin: '0 0 10px', color: '#8a4b16' }}>
        植保三维场景暂不可用，已切换到二维态势图，操作功能不受影响。
      </p>
      <CropMinimap
        state={state}
        doseGrid={doseGrid}
        route={route}
        statusText="植保三维场景暂不可用"
      />
    </div>
  );
}

class CropSceneErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function CropScene3D(props: CropScene3DProps) {
  const fallback = <Fallback state={props.state} doseGrid={props.doseGrid} route={props.route} />;
  if (!supportsWebGL()) return fallback;

  return (
    <CropSceneErrorBoundary fallback={fallback}>
      <div
        style={{ width: '100%', height: '100%', minHeight: 460 }}
        aria-label="植保无人机三维作业场景"
      >
        <Canvas shadows camera={{ position: [9, 8, 11], fov: 42 }} dpr={[1, 1.5]}>
          <color attach="background" args={['#aac9d0']} />
          <fog attach="fog" args={['#aac9d0', 36, 72]} />
          <ambientLight intensity={1.35} />
          <hemisphereLight intensity={0.75} color="#e7f5ff" groundColor="#756244" />
          <directionalLight position={[8, 14, 7]} intensity={2.1} castShadow />
          <CropField doseGrid={props.doseGrid} showHeatmap={props.showHeatmap} />
          <RouteOverlay route={props.route} state={props.state} />
          <CropDroneModel state={props.state} />
          <SprayVisual state={props.state} />
          <CameraRig state={props.state} />
        </Canvas>
      </div>
    </CropSceneErrorBoundary>
  );
}
