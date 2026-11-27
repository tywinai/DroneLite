import { Component, Suspense, useEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Sky } from '@react-three/drei';
import { ACESFilmicToneMapping, Vector3 } from 'three';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
import { CropDroneModel } from './CropDroneModel';
import { CropField } from './CropField';
import { CropMinimap } from './CropMinimap';
import { REFILL_POINT } from './params';
import { RouteOverlay } from './RouteOverlay';
import { SprayVisual } from './SprayVisual';
import type { CropRoute } from './route';
import type { CropState } from './state';

export type CropCameraMode = 'follow' | 'overview' | 'home';

export interface CropScene3DProps {
  state: CropState;
  doseGrid: Float32Array;
  route: CropRoute;
  showHeatmap: boolean;
  showRoute?: boolean;
  showSafety?: boolean;
  cameraMode?: CropCameraMode;
  cameraResetSeq?: number;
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

function CameraRig({
  state,
  cameraMode = 'follow',
  cameraResetSeq = 0,
}: {
  state: CropState;
  cameraMode?: CropCameraMode;
  cameraResetSeq?: number;
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const transitioningRef = useRef(true);
  const userInteractingRef = useRef(false);
  const initializedRef = useRef(false);
  const prevDronePosRef = useRef<{ x: number; y: number; z: number } | null>(null);

  const desiredPos = useMemo(() => new Vector3(), []);
  const desiredTarget = useMemo(() => new Vector3(), []);
  const droneDelta = useMemo(() => new Vector3(), []);

  useEffect(() => {
    transitioningRef.current = true;
  }, [cameraMode, cameraResetSeq]);

  useFrame(({ camera }, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const droneX = state.drone.position.x;
    const droneY = Math.max(0.55, state.altitude + 0.15);
    const droneZ = state.drone.position.z;

    if (prevDronePosRef.current) {
      droneDelta.set(
        droneX - prevDronePosRef.current.x,
        droneY - prevDronePosRef.current.y,
        droneZ - prevDronePosRef.current.z
      );
    } else {
      droneDelta.set(0, 0, 0);
    }
    prevDronePosRef.current = { x: droneX, y: droneY, z: droneZ };

    if (!initializedRef.current) {
      if (cameraMode === 'overview') {
        controls.target.set(0, 0, 0.5);
      } else if (cameraMode === 'home') {
        controls.target.set(REFILL_POINT.x - 1.6, 0.9, REFILL_POINT.z - 0.3);
      } else {
        controls.target.set(droneX, droneY, droneZ);
      }
      controls.update();
      initializedRef.current = true;
    }

    if (transitioningRef.current && !userInteractingRef.current) {
      const lerpAlpha = 1 - Math.exp(-4.2 * delta);
      if (cameraMode === 'overview') {
        desiredPos.set(0, 24.5, 11.5);
        desiredTarget.set(0, 0, 0.5);
      } else if (cameraMode === 'home') {
        desiredPos.set(REFILL_POINT.x + 5.2, 3.8, REFILL_POINT.z + 5.4);
        desiredTarget.set(REFILL_POINT.x - 1.6, 0.9, REFILL_POINT.z - 0.3);
      } else {
        const behindX = -Math.sin(state.drone.heading);
        const behindZ = Math.cos(state.drone.heading);
        desiredPos.set(
          droneX + behindX * 5.6,
          Math.max(3.8, state.altitude + 2.9),
          droneZ + behindZ * 5.6
        );
        desiredTarget.set(droneX, droneY, droneZ);
      }
      camera.position.lerp(desiredPos, lerpAlpha);
      controls.target.lerp(desiredTarget, lerpAlpha);
      if (
        camera.position.distanceTo(desiredPos) < 0.08 &&
        controls.target.distanceTo(desiredTarget) < 0.05
      ) {
        transitioningRef.current = false;
      }
    } else if (cameraMode === 'follow' && droneDelta.lengthSq() > 1e-8) {
      // Translate both camera and orbit target with drone motion while preserving user's orbit/zoom
      camera.position.add(droneDelta);
      controls.target.add(droneDelta);
    }

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enableRotate
      enableZoom
      enablePan
      rotateSpeed={0.75}
      zoomSpeed={0.95}
      panSpeed={0.85}
      minDistance={1.6}
      maxDistance={72}
      minPolarAngle={0.08}
      maxPolarAngle={Math.PI * 0.485}
      onStart={() => {
        userInteractingRef.current = true;
        transitioningRef.current = false;
      }}
      onEnd={() => {
        userInteractingRef.current = false;
      }}
    />
  );
}

function Fallback({
  state,
  doseGrid,
  route,
}: Omit<
  CropScene3DProps,
  'showHeatmap' | 'showRoute' | 'showSafety' | 'cameraMode' | 'cameraResetSeq'
>) {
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
        <Canvas
          shadows
          camera={{ position: [5.4, 4.2, 17.2], fov: 42, near: 0.1, far: 240 }}
          dpr={[1, 1.75]}
          gl={{
            antialias: true,
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          <color attach="background" args={['#b4d5df']} />
          <fog attach="fog" args={['#c2dce3', 44, 118]} />
          <Sky
            distance={450000}
            sunPosition={[44, 24, 28]}
            inclination={0.48}
            azimuth={0.22}
            turbidity={3.4}
            rayleigh={1.05}
            mieCoefficient={0.004}
            mieDirectionalG={0.82}
          />
          <StudioEnvironment preset="outdoor" />
          <ambientLight intensity={0.22} />
          <hemisphereLight intensity={0.92} color="#dff2ff" groundColor="#495b38" />
          <directionalLight
            position={[16, 22, 12]}
            intensity={2.35}
            color="#fff2d8"
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
            shadow-bias={-0.0003}
            shadow-normalBias={0.03}
            shadow-camera-left={-30}
            shadow-camera-right={30}
            shadow-camera-top={24}
            shadow-camera-bottom={-24}
            shadow-camera-far={75}
          />
          <Suspense fallback={null}>
            <CropField doseGrid={props.doseGrid} showHeatmap={props.showHeatmap} />
            <CropDroneModel state={props.state} />
          </Suspense>
          {props.showRoute !== false ? (
            <RouteOverlay
              route={props.route}
              state={props.state}
              showSafety={props.showSafety !== false}
            />
          ) : null}
          <SprayVisual state={props.state} />
          <CameraRig
            state={props.state}
            cameraMode={props.cameraMode}
            cameraResetSeq={props.cameraResetSeq}
          />
        </Canvas>
      </div>
    </CropSceneErrorBoundary>
  );
}
