import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, Line, OrbitControls, Sky, useGLTF } from '@react-three/drei';
import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Object3D,
  ShaderMaterial,
  Vector3,
} from 'three';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
import {
  RTK_BASE_STATION,
  SURVEY_DRONE_GLB_URL,
  SURVEY_ENV_GLB_URL,
  SURVEY_GCPS,
  computeFootprintLength,
  computeSwathWidth,
  SURVEY_BOUNDS,
  surfaceElevation,
  terrainElevation,
  type SurveyPayloadMode,
} from './params';
import type { SurveyRoute } from './route';
import { GRID_COLS, GRID_ROWS, gridCellWorldPos, type SurveyState } from './simulation';
import { buildFacadePointSamples, MAX_FACADE_POINT_SAMPLES } from './pointCloud';

export type SurveyCameraMode = 'follow' | 'overview' | 'base' | 'payload' | 'results';
export type SurveySceneView = 'mission' | 'results';

export interface SurveyingScene3DProps {
  state: SurveyState;
  route: SurveyRoute;
  viewMode: SurveySceneView;
  showRoute: boolean;
  showPointCloud: boolean;
  showGcps: boolean;
  cameraMode: SurveyCameraMode;
  cameraResetSeq: number;
}

const POINT_SAMPLES_PER_CELL = 4;

function supportsWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return false;
  let context: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    const canvas = document.createElement('canvas');
    context = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    return Boolean(context);
  } catch {
    return false;
  } finally {
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

class SceneBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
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

function SurveyingEnvironmentMesh() {
  const { scene } = useGLTF(SURVEY_ENV_GLB_URL);
  const cloned = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={cloned} />;
}

function SurveyingDroneActor({ state }: { state: SurveyState }) {
  const { scene } = useGLTF(SURVEY_DRONE_GLB_URL);
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const propsRef = useRef<Object3D[]>([]);
  const scanFanRef = useRef<Group>(null);

  useEffect(() => {
    const found: Object3D[] = [];
    cloned.traverse((obj) => {
      if (/^Prop_/i.test(obj.name)) {
        found.push(obj);
      }
    });
    propsRef.current = found;
  }, [cloned]);

  useFrame(({ clock }, delta) => {
    const spinning =
      state.phase === 'takeoff' ||
      state.phase === 'working' ||
      state.phase === 'returning' ||
      state.phase === 'landing';
    if (spinning && !state.paused) {
      const rate = Math.min(delta, 0.05) * 32;
      propsRef.current.forEach((prop, idx) => {
        prop.rotation.y += idx % 2 === 0 ? rate : -rate;
      });
    }
    if (scanFanRef.current && state.phase === 'working' && !state.paused) {
      const t = clock.getElapsedTime();
      scanFanRef.current.rotation.z = Math.sin(t * 7.5) * 0.26;
    }
  });

  const groundY = terrainElevation(state.drone.x, state.drone.z);
  const agl = Math.max(0.8, state.drone.y - groundY);
  const swath = computeSwathWidth(state.params);
  const footprintLen = computeFootprintLength(state.params);
  const scanning = state.phase === 'working' && !state.paused;

  return (
    <group
      position={[state.drone.x, state.drone.y, state.drone.z]}
      rotation={[state.drone.pitch, -state.drone.heading, state.drone.roll]}
    >
      <group scale={2.1}>
        <primitive object={cloned} />
      </group>

      {/* Active sensor beam: LiDAR sweeping cyan laser fan OR Photogrammetry camera frustum */}
      {scanning ? (
        state.params.payload === 'lidar' ? (
          <group ref={scanFanRef} position={[0, 0.15, 0]}>
            <mesh position={[0, -agl * 0.5, 0]}>
              <coneGeometry args={[swath * 0.55, agl, 4, 1, true]} />
              <meshBasicMaterial
                color="#22d3ee"
                transparent
                opacity={0.18}
                side={DoubleSide}
                depthWrite={false}
              />
            </mesh>
            <Line
              points={[
                [0, 0, 0],
                [-swath * 0.52, -agl, 0],
                [swath * 0.52, -agl, 0],
                [0, 0, 0],
              ]}
              color="#34d399"
              lineWidth={1.6}
              transparent
              opacity={0.78}
            />
          </group>
        ) : (
          <group position={[0, 0.12, 0]}>
            <Line
              points={[
                [0, 0, 0],
                [-swath * 0.45, -agl, -footprintLen * 0.45],
                [swath * 0.45, -agl, -footprintLen * 0.45],
                [0, 0, 0],
                [swath * 0.45, -agl, footprintLen * 0.45],
                [-swath * 0.45, -agl, footprintLen * 0.45],
                [0, 0, 0],
              ]}
              color={state.shutterFlash > 0.15 ? '#fde047' : '#38bdf8'}
              lineWidth={state.shutterFlash > 0.15 ? 2.2 : 1.1}
              transparent
              opacity={state.shutterFlash > 0.15 ? 0.9 : 0.46}
            />
            {state.shutterFlash > 0.05 ? (
              <mesh position={[0, -agl + 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[swath * 0.9, footprintLen * 0.9]} />
                <meshBasicMaterial
                  color="#fde047"
                  transparent
                  opacity={state.shutterFlash * 0.28}
                  side={DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            ) : null}
          </group>
        )
      ) : null}
    </group>
  );
}

function ElevationPointCloud({
  coverageHits,
  payload,
}: {
  coverageHits: Uint8Array;
  payload: SurveyPayloadMode;
}) {
  const terrainSampleCount = GRID_COLS * GRID_ROWS * POINT_SAMPLES_PER_CELL;
  const total = terrainSampleCount + MAX_FACADE_POINT_SAMPLES;
  const color = useMemo(() => new Color(), []);
  const geometry = useMemo(() => {
    const cloud = new BufferGeometry();
    cloud.setAttribute('position', new BufferAttribute(new Float32Array(total * 3), 3));
    cloud.setAttribute('color', new BufferAttribute(new Float32Array(total * 3), 3));
    cloud.setAttribute('pointSize', new BufferAttribute(new Float32Array(total), 1));
    return cloud;
  }, [total]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        vertexColors: true,
        vertexShader: `
          attribute float pointSize;
          varying vec3 pointColor;

          void main() {
            pointColor = color;
            vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(pointSize * (300.0 / -viewPosition.z), 1.2, 8.0);
            gl_Position = projectionMatrix * viewPosition;
          }
        `,
        fragmentShader: `
          varying vec3 pointColor;

          void main() {
            float radius = length(gl_PointCoord - vec2(0.5));
            if (radius > 0.5) discard;
            float alpha = 1.0 - smoothstep(0.34, 0.5, radius);
            gl_FragColor = vec4(pointColor, alpha * 0.94);
          }
        `,
      }),
    []
  );

  useEffect(() => {
    const positions = geometry.getAttribute('position') as BufferAttribute;
    const colors = geometry.getAttribute('color') as BufferAttribute;
    const sizes = geometry.getAttribute('pointSize') as BufferAttribute;
    const cellWidth = (SURVEY_BOUNDS.maxX - SURVEY_BOUNDS.minX) / GRID_COLS;
    const cellDepth = (SURVEY_BOUNDS.maxZ - SURVEY_BOUNDS.minZ) / GRID_ROWS;

    const hash = (seed: number) => {
      const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
      return value - Math.floor(value);
    };

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cellIdx = r * GRID_COLS + c;
        const hits = coverageHits[cellIdx];
        const cellPosition = gridCellWorldPos(c, r);

        for (let sample = 0; sample < POINT_SAMPLES_PER_CELL; sample++) {
          const idx = cellIdx * POINT_SAMPLES_PER_CELL + sample;
          if (hits === 0) {
            positions.setXYZ(idx, 0, -100, 0);
            colors.setXYZ(idx, 0, 0, 0);
            sizes.setX(idx, 0);
            continue;
          }

          const x = cellPosition.x + (hash(idx * 2 + 1) - 0.5) * cellWidth * 0.94;
          const z = cellPosition.z + (hash(idx * 2 + 2) - 0.5) * cellDepth * 0.94;
          const elevation = surfaceElevation(x, z);
          positions.setXYZ(idx, x, elevation + 0.045, z);
          sizes.setX(idx, hits >= 4 ? 0.3 : hits >= 2 ? 0.24 : 0.18);

          // Elevation color ramp (DJI Terra LiDAR palette: blue -> cyan -> green -> amber -> red)
          const hNorm = Math.max(0, Math.min(1, elevation / 7.5));
          color.setHSL(0.62 - hNorm * 0.62, 0.92, 0.56);
          colors.setXYZ(idx, color.r, color.g, color.b);
        }
      }
    }

    const facadeSamples = buildFacadePointSamples(coverageHits, payload);
    for (let sample = 0; sample < MAX_FACADE_POINT_SAMPLES; sample++) {
      const idx = terrainSampleCount + sample;
      const facadePoint = facadeSamples[sample];
      if (!facadePoint) {
        positions.setXYZ(idx, 0, -100, 0);
        colors.setXYZ(idx, 0, 0, 0);
        sizes.setX(idx, 0);
        continue;
      }

      positions.setXYZ(idx, facadePoint.x, facadePoint.y, facadePoint.z);
      sizes.setX(idx, facadePoint.hits >= 4 ? 0.28 : facadePoint.hits >= 2 ? 0.22 : 0.17);
      const hNorm = Math.max(0, Math.min(1, facadePoint.y / 7.5));
      color.setHSL(0.62 - hNorm * 0.62, 0.92, 0.56);
      colors.setXYZ(idx, color.r, color.g, color.b);
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
    sizes.needsUpdate = true;
    geometry.computeBoundingSphere();
  }, [coverageHits, color, geometry, payload]);

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

function GcpMarkersOverlay({ gcpHits }: { gcpHits: Record<string, number> }) {
  return (
    <group>
      {SURVEY_GCPS.map((gcp) => {
        const hits = gcpHits[gcp.id] ?? 0;
        const locked = hits >= 2;
        const y = terrainElevation(gcp.x, gcp.z) + 0.14;
        const ringColor = locked ? '#10b981' : '#f59e0b';
        return (
          <group key={gcp.id} position={[gcp.x, y, gcp.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.92, 1.12, 32]} />
              <meshBasicMaterial color={ringColor} transparent opacity={0.85} side={DoubleSide} />
            </mesh>
            <Html position={[0, 1.35, 0]} center distanceFactor={28}>
              <div
                style={{
                  padding: '2px 7px',
                  borderRadius: 5,
                  border: `1px solid ${ringColor}`,
                  background: 'rgba(6, 13, 24, 0.84)',
                  color: locked ? '#6ee7b7' : '#fcd34d',
                  fontSize: 10,
                  fontWeight: 700,
                  fontFamily: 'monospace',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                }}
              >
                {gcp.id} {locked ? '✓' : `${hits}/2`}
              </div>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

function RtkLinkOverlay({ state }: { state: SurveyState }) {
  const mid = useMemo(() => {
    const mx = (RTK_BASE_STATION.x + state.drone.x) * 0.5;
    const my = Math.max(RTK_BASE_STATION.y, state.drone.y) + 2.8;
    const mz = (RTK_BASE_STATION.z + state.drone.z) * 0.5;
    return [mx, my, mz] as [number, number, number];
  }, [state.drone.x, state.drone.y, state.drone.z]);

  return (
    <group>
      <Line
        points={[
          [RTK_BASE_STATION.x, RTK_BASE_STATION.y, RTK_BASE_STATION.z],
          mid,
          [state.drone.x, state.drone.y + 1.0, state.drone.z],
        ]}
        color={state.rtkStatus === 'FIX' ? '#10b981' : '#f59e0b'}
        lineWidth={1.4}
        dashed
        dashSize={0.7}
        gapSize={0.5}
        transparent
        opacity={0.72}
      />
      <Html
        position={[RTK_BASE_STATION.x, RTK_BASE_STATION.y + 1.1, RTK_BASE_STATION.z]}
        center
        distanceFactor={26}
      >
        <div
          style={{
            padding: '2px 7px',
            borderRadius: 5,
            border: '1px solid #10b981',
            background: 'rgba(6, 13, 24, 0.86)',
            color: '#6ee7b7',
            fontSize: 10,
            fontWeight: 700,
            fontFamily: 'monospace',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          D-RTK 2 · {state.rtkStatus}
        </div>
      </Html>
    </group>
  );
}

function SurveyCameraRig({
  state,
  cameraMode,
  cameraResetSeq,
}: {
  state: SurveyState;
  cameraMode: SurveyCameraMode;
  cameraResetSeq: number;
}) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const transitioningRef = useRef(true);
  const interactingRef = useRef(false);
  const prevPosRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const desiredPos = useMemo(() => new Vector3(), []);
  const desiredTarget = useMemo(() => new Vector3(), []);
  const deltaVec = useMemo(() => new Vector3(), []);

  useEffect(() => {
    transitioningRef.current = true;
  }, [cameraMode, cameraResetSeq]);

  useFrame(({ camera }, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const { x, y, z, heading } = state.drone;
    if (prevPosRef.current) {
      deltaVec.set(x - prevPosRef.current.x, y - prevPosRef.current.y, z - prevPosRef.current.z);
    } else {
      deltaVec.set(0, 0, 0);
    }
    prevPosRef.current = { x, y, z };

    if (transitioningRef.current && !interactingRef.current) {
      const alpha = 1 - Math.exp(-4.2 * delta);
      if (cameraMode === 'overview') {
        desiredPos.set(0, 34, 24);
        desiredTarget.set(0, 1.0, -1.0);
      } else if (cameraMode === 'results') {
        desiredPos.set(0.5, 24, 25);
        desiredTarget.set(0.5, 3.0, -1.5);
      } else if (cameraMode === 'base') {
        desiredPos.set(-10.5, 5.2, 20.5);
        desiredTarget.set(-16.5, 1.4, 12.8);
      } else if (cameraMode === 'payload') {
        desiredPos.set(x + 2.8, y + 0.8, z + 3.2);
        desiredTarget.set(x, y + 0.25, z);
      } else {
        const bx = -Math.sin(heading);
        const bz = Math.cos(heading);
        desiredPos.set(x + bx * 9.5, Math.max(7.5, y + 4.8), z + bz * 9.5);
        desiredTarget.set(x, Math.max(1.5, y - 1.5), z);
      }
      camera.position.lerp(desiredPos, alpha);
      controls.target.lerp(desiredTarget, alpha);
      if (
        camera.position.distanceTo(desiredPos) < 0.12 &&
        controls.target.distanceTo(desiredTarget) < 0.08
      ) {
        transitioningRef.current = false;
      }
    } else if (
      (cameraMode === 'follow' || cameraMode === 'payload') &&
      deltaVec.lengthSq() > 1e-8
    ) {
      camera.position.add(deltaVec);
      controls.target.add(deltaVec);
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
      minDistance={2.2}
      maxDistance={85}
      maxPolarAngle={Math.PI * 0.485}
      onStart={() => {
        interactingRef.current = true;
        transitioningRef.current = false;
      }}
      onEnd={() => {
        interactingRef.current = false;
      }}
    />
  );
}

function Fallback2D({
  state,
  route,
  viewMode,
}: {
  state: SurveyState;
  route: SurveyRoute;
  viewMode: SurveySceneView;
}) {
  const points = useMemo(() => {
    if (viewMode !== 'results') return [];

    const result: Array<{ x: number; y: number; color: string }> = [];
    const facadeSamples = buildFacadePointSamples(state.coverageHits, state.params.payload);
    const colStep = Math.max(1, Math.ceil(GRID_COLS / 72));
    const rowStep = Math.max(1, Math.ceil(GRID_ROWS / 64));

    for (let row = 0; row < GRID_ROWS; row += rowStep) {
      for (let col = 0; col < GRID_COLS; col += colStep) {
        const cellIdx = row * GRID_COLS + col;
        if (state.coverageHits[cellIdx] === 0) continue;

        const { x: cellX, z: cellZ } = gridCellWorldPos(col, row);
        const elevation = surfaceElevation(cellX, cellZ);
        const hNorm = Math.max(0, Math.min(1, elevation / 7.5));
        const hue = (0.62 - hNorm * 0.62) * 360;
        result.push({
          x: 30 + ((col + 0.5) / GRID_COLS) * 580,
          y: 295 - ((row + 0.5) / GRID_ROWS) * 220 - elevation * 7,
          color: `hsl(${hue} 92% 56%)`,
        });
      }
    }

    for (const sample of facadeSamples) {
      const hNorm = Math.max(0, Math.min(1, sample.y / 7.5));
      const hue = (0.62 - hNorm * 0.62) * 360;
      result.push({
        x: 30 + ((sample.x - SURVEY_BOUNDS.minX) / (SURVEY_BOUNDS.maxX - SURVEY_BOUNDS.minX)) * 580,
        y:
          295 -
          ((sample.z - SURVEY_BOUNDS.minZ) / (SURVEY_BOUNDS.maxZ - SURVEY_BOUNDS.minZ)) * 220 -
          sample.y * 7,
        color: `hsl(${hue} 92% 56%)`,
      });
    }

    return result;
  }, [state.coverageHits, state.params.payload, viewMode]);

  if (viewMode === 'results') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'grid',
          placeItems: 'center',
          alignContent: 'center',
          gap: 12,
          padding: 24,
          boxSizing: 'border-box',
          background: '#071321',
          color: '#dbeafe',
          fontFamily: 'sans-serif',
          textAlign: 'center',
        }}
      >
        <svg
          role="img"
          aria-label={`二维点云降级预览，${points.length} 个高程采样点`}
          viewBox="0 0 640 340"
          style={{ width: 'min(100%, 780px)', maxHeight: '70%', overflow: 'visible' }}
        >
          <path d="M30 300H610M30 245H610M30 190H610M30 135H610" stroke="#24384a" strokeWidth="1" />
          {points.map((point, index) => (
            <circle key={index} cx={point.x} cy={point.y} r="2.2" fill={point.color} />
          ))}
        </svg>
        <div>
          <strong style={{ display: 'block', marginBottom: 5, fontSize: 16 }}>
            三维点云预览的二维降级视图
          </strong>
          <span style={{ color: '#94a3b8', fontSize: 12 }}>
            当前设备未启用 WebGL；仍显示已覆盖区域的高程采样点。
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'grid',
        placeItems: 'center',
        background: '#08121f',
        color: '#94a3b8',
        fontFamily: 'monospace',
        fontSize: 13,
      }}
    >
      无人机测绘三维视口 · {route.passCount} 条航带 · 已采集 {state.captureCount} 帧
    </div>
  );
}

export function SurveyingScene3D({
  state,
  route,
  viewMode,
  showRoute,
  showPointCloud,
  showGcps,
  cameraMode,
  cameraResetSeq,
}: SurveyingScene3DProps) {
  const routePoints = useMemo(
    () => route.waypoints.map((wp) => [wp.x, wp.y, wp.z] as [number, number, number]),
    [route.waypoints]
  );
  const [webglAvailable] = useState(supportsWebGL);

  if (!webglAvailable) {
    return <Fallback2D state={state} route={route} viewMode={viewMode} />;
  }

  return (
    <SceneBoundary fallback={<Fallback2D state={state} route={route} viewMode={viewMode} />}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 34, 24], fov: 44, near: 0.2, far: 220 }}
        gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.04 }}
      >
        <color attach="background" args={[viewMode === 'results' ? '#071321' : '#b7d4e8']} />
        {viewMode === 'mission' ? (
          <>
            <Sky sunPosition={[48, 36, 28]} turbidity={4} rayleigh={1.1} />
            <StudioEnvironment />
            <ambientLight intensity={0.55} />
            <directionalLight
              position={[32, 46, 24]}
              intensity={2.1}
              castShadow
              shadow-mapSize={[1024, 1024]}
            />
          </>
        ) : (
          <gridHelper args={[40, 40, '#35536b', '#1d3144']} position={[0.5, -0.05, -1.5]} />
        )}

        {viewMode === 'mission' ? (
          <Suspense fallback={null}>
            <SurveyingEnvironmentMesh />
            <SurveyingDroneActor state={state} />
          </Suspense>
        ) : null}

        {viewMode === 'mission' && showRoute && routePoints.length >= 2 ? (
          <Line
            points={routePoints}
            color={state.params.payload === 'oblique' ? '#f59e0b' : '#22d3ee'}
            lineWidth={1.8}
            transparent
            opacity={0.78}
          />
        ) : null}

        {viewMode === 'results' || showPointCloud ? (
          <ElevationPointCloud coverageHits={state.coverageHits} payload={state.params.payload} />
        ) : null}
        {viewMode === 'mission' && showGcps ? <GcpMarkersOverlay gcpHits={state.gcpHits} /> : null}
        {viewMode === 'mission' ? <RtkLinkOverlay state={state} /> : null}

        <SurveyCameraRig
          state={state}
          cameraMode={viewMode === 'results' ? 'results' : cameraMode}
          cameraResetSeq={cameraResetSeq}
        />
      </Canvas>
    </SceneBoundary>
  );
}
