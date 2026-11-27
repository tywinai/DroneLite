import {
  Component,
  Suspense,
  useMemo,
  useRef,
  type ErrorInfo,
  type ReactNode,
  type RefObject,
} from 'react';
import styled from '@emotion/styled';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, RoundedBox, Sky } from '@react-three/drei';
import { ACESFilmicToneMapping, DoubleSide, Group, Quaternion, Vector3 } from 'three';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
import {
  getAirfieldGrassTextures,
  getConcreteTextures,
} from '@/components/3d/proceduralTextures';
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
  const concrete = useMemo(() => getConcreteTextures(2), []);
  const padLights = useMemo(
    () =>
      Array.from({ length: 8 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2;
        return [Math.cos(angle) * 2.02, 0.042, Math.sin(angle) * 2.02] as Vector3Tuple;
      }),
    []
  );

  return (
    <group position={[0, 0.025, 0]}>
      {/* Outer beveled concrete foundation apron */}
      <mesh position={[0, -0.012, 0]} receiveShadow>
        <cylinderGeometry args={[2.32, 2.48, 0.055, 64]} />
        <meshStandardMaterial color="#677276" map={concrete.map} roughness={0.9} metalness={0.05} />
      </mesh>
      {/* Main helipad deck */}
      <mesh receiveShadow>
        <cylinderGeometry args={[2.14, 2.18, 0.06, 64]} />
        <meshStandardMaterial color="#556066" map={concrete.map} roughness={0.86} metalness={0.06} />
      </mesh>
      {/* Outer safety amber perimeter ring */}
      <mesh position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.82, 1.9, 64]} />
        <meshBasicMaterial color="#e8ba42" />
      </mesh>
      {/* White aiming ring & crisp H marking */}
      <mesh position={[0, 0.038, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.24, 1.34, 64]} />
        <meshBasicMaterial color="#f1f4f0" />
      </mesh>
      <mesh position={[-0.32, 0.04, 0]}>
        <boxGeometry args={[0.16, 0.008, 1.06]} />
        <meshBasicMaterial color="#f1f4f0" />
      </mesh>
      <mesh position={[0.32, 0.04, 0]}>
        <boxGeometry args={[0.16, 0.008, 1.06]} />
        <meshBasicMaterial color="#f1f4f0" />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <boxGeometry args={[0.72, 0.008, 0.16]} />
        <meshBasicMaterial color="#f1f4f0" />
      </mesh>
      {/* Flush perimeter helipad beacon lights */}
      {padLights.map((pos, index) => (
        <group key={index} position={pos}>
          <mesh>
            <cylinderGeometry args={[0.058, 0.068, 0.025, 16]} />
            <meshStandardMaterial color="#273238" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.015, 0]}>
            <sphereGeometry args={[0.034, 12, 8]} />
            <meshStandardMaterial
              color="#78e8b0"
              emissive="#3ad189"
              emissiveIntensity={1.4}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function SafetyArea() {
  const cones = [-12, -8, -4, 0, 4, 8, 12];
  const concrete = useMemo(() => getConcreteTextures(3), []);
  return (
    <>
      {/* Pilot concrete standing apron */}
      <mesh position={[0, 0.014, 8.2]} receiveShadow>
        <boxGeometry args={[7.2, 0.03, 2.5]} />
        <meshStandardMaterial color="#4a575e" map={concrete.map} roughness={0.9} />
      </mesh>
      {/* Pilot standing box mat */}
      <mesh position={[0, 0.032, 8.2]} receiveShadow>
        <boxGeometry args={[2.5, 0.018, 1.16]} />
        <meshStandardMaterial color="#d8bc4d" roughness={0.76} />
      </mesh>
      <mesh position={[0, 0.042, 8.2]} receiveShadow>
        <boxGeometry args={[2.22, 0.008, 0.92]} />
        <meshStandardMaterial color="#2e3b42" roughness={0.85} />
      </mesh>
      {/* Field flight-instructor console table */}
      <group position={[2.2, 0, 8.3]}>
        {[-0.45, 0.45].flatMap((lx) =>
          [-0.24, 0.24].map((lz) => (
            <mesh key={`${lx}-${lz}`} position={[lx, 0.44, lz]} castShadow>
              <cylinderGeometry args={[0.024, 0.024, 0.88, 10]} />
              <meshStandardMaterial color="#8fa0a8" metalness={0.76} roughness={0.28} />
            </mesh>
          ))
        )}
        <RoundedBox args={[1.15, 0.055, 0.65]} radius={0.015} smoothness={2} position={[0, 0.88, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#38474f" roughness={0.55} metalness={0.25} />
        </RoundedBox>
        {/* Rugged GCS monitor */}
        <RoundedBox args={[0.56, 0.34, 0.04]} radius={0.012} smoothness={2} position={[0, 1.08, -0.14]} rotation={[-0.22, 0, 0]} castShadow>
          <meshStandardMaterial color="#192329" roughness={0.35} metalness={0.5} />
        </RoundedBox>
        <mesh position={[0, 1.08, -0.118]} rotation={[-0.22, 0, 0]}>
          <planeGeometry args={[0.48, 0.26]} />
          <meshStandardMaterial color="#1d5f78" emissive="#1b6782" emissiveIntensity={0.6} />
        </mesh>
      </group>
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
      {/* Realistic reflective traffic cones with weighted rubber bases */}
      {cones.map((x) => (
        <group key={x} position={[x, 0.02, 6]}>
          <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.34, 0.04, 0.34]} />
            <meshStandardMaterial color="#1d2428" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.23, 0]} castShadow>
            <coneGeometry args={[0.125, 0.42, 20]} />
            <meshStandardMaterial color="#eb6f25" roughness={0.52} />
          </mesh>
          <mesh position={[0, 0.26, 0]}>
            <cylinderGeometry args={[0.068, 0.088, 0.072, 20]} />
            <meshStandardMaterial color="#f2f6f8" roughness={0.3} metalness={0.15} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Animated segmented red-and-white aviation windsock. */
function Windsock() {
  const sockRef = useRef<Group>(null);
  const tailRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (sockRef.current) {
      sockRef.current.rotation.y = Math.sin(t * 0.9) * 0.14;
      sockRef.current.rotation.z = -0.14 + Math.sin(t * 2.4) * 0.05;
    }
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(t * 3.8 + 0.8) * 0.09;
      tailRef.current.rotation.y = Math.cos(t * 3.2) * 0.08;
    }
  });

  const bands = [
    { x: 0.26, r1: 0.27, r2: 0.24, color: '#df4732' },
    { x: 0.56, r1: 0.24, r2: 0.21, color: '#f3f2eb' },
    { x: 0.86, r1: 0.21, r2: 0.18, color: '#df4732' },
  ];

  return (
    <group position={[-9, 0, -5]}>
      {/* Concrete pole footing */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.18, 0.24, 0.24, 16]} />
        <meshStandardMaterial color="#7b868b" roughness={0.9} />
      </mesh>
      {/* Tapered galvanized mast */}
      <mesh position={[0, 2.3, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.062, 4.6, 18]} />
        <meshPhysicalMaterial color="#bec8ca" metalness={0.84} roughness={0.26} />
      </mesh>
      {/* Mast swivel assembly + animated striped windsock */}
      <group ref={sockRef} position={[0, 4.4, 0]}>
        <mesh position={[0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.275, 0.018, 10, 28]} />
          <meshStandardMaterial color="#a9b5b8" metalness={0.82} roughness={0.25} />
        </mesh>
        {bands.map((band) => (
          <mesh
            key={band.x}
            position={[band.x, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[band.r2, band.r1, 0.31, 22, 1, true]} />
            <meshStandardMaterial color={band.color} roughness={0.78} side={DoubleSide} />
          </mesh>
        ))}
        <group ref={tailRef} position={[1.01, 0, 0]}>
          <mesh position={[0.15, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.15, 0.18, 0.3, 22, 1, true]} />
            <meshStandardMaterial color="#f3f2eb" roughness={0.78} side={DoubleSide} />
          </mesh>
          <mesh position={[0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.115, 0.15, 0.3, 22, 1, true]} />
            <meshStandardMaterial color="#df4732" roughness={0.78} side={DoubleSide} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function StylizedTree({ position, seed }: { position: Vector3Tuple; seed: number }) {
  const heightScale = 0.85 + (seed % 5) * 0.11;
  const leafTint = seed % 3 === 0 ? '#2f5e39' : seed % 3 === 1 ? '#3b6d43' : '#295233';
  const accentTint = seed % 2 === 0 ? '#457a49' : '#35663d';

  return (
    <group position={position} scale={[heightScale, heightScale, heightScale]}>
      {/* Tapered organic trunk */}
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.2, 2.3, 12]} />
        <meshStandardMaterial color="#5d4531" roughness={0.96} />
      </mesh>
      {/* Multi-cluster natural foliage canopy */}
      <mesh position={[0, 2.65, 0]} castShadow>
        <dodecahedronGeometry args={[1.08, 1]} />
        <meshStandardMaterial color={leafTint} roughness={0.92} />
      </mesh>
      <mesh position={[0.58, 2.32, 0.34]} castShadow>
        <dodecahedronGeometry args={[0.72, 1]} />
        <meshStandardMaterial color={accentTint} roughness={0.92} />
      </mesh>
      <mesh position={[-0.54, 2.4, -0.28]} castShadow>
        <dodecahedronGeometry args={[0.76, 1]} />
        <meshStandardMaterial color={leafTint} roughness={0.92} />
      </mesh>
      <mesh position={[0.08, 3.45, -0.1]} castShadow>
        <dodecahedronGeometry args={[0.66, 1]} />
        <meshStandardMaterial color={accentTint} roughness={0.9} />
      </mesh>
    </group>
  );
}

function TrainingHangar() {
  const concrete = useMemo(() => getConcreteTextures(3), []);
  return (
    <group position={[13, 0, -14.5]}>
      {/* Concrete foundation plinth */}
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[15.8, 0.36, 5.8]} />
        <meshStandardMaterial color="#7a858a" map={concrete.map} roughness={0.92} />
      </mesh>
      {/* Main architectural hangar shell */}
      <mesh position={[0, 2.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[15.2, 3.9, 5.1]} />
        <meshStandardMaterial color="#d2d9d8" roughness={0.78} metalness={0.08} />
      </mesh>
      {/* Accent fascia stripe */}
      <mesh position={[0, 3.88, 2.57]}>
        <boxGeometry args={[15.25, 0.42, 0.08]} />
        <meshStandardMaterial color="#2a556a" roughness={0.5} metalness={0.25} />
      </mesh>
      {/* Sloped standing-seam metal roof & parapet */}
      <mesh position={[0, 4.35, 0]} rotation={[0, 0, -0.025]} castShadow>
        <boxGeometry args={[15.9, 0.32, 5.65]} />
        <meshStandardMaterial color="#495b63" roughness={0.62} metalness={0.42} />
      </mesh>
      {/* Rooftop HVAC units */}
      {[-4.2, -2.1].map((rx) => (
        <RoundedBox key={rx} args={[1.35, 0.65, 1.1]} radius={0.05} smoothness={2} position={[rx, 4.78, -0.6]} castShadow>
          <meshStandardMaterial color="#96a3a8" roughness={0.55} metalness={0.45} />
        </RoundedBox>
      ))}
      {/* Large corrugated hangar roll-up bay door */}
      <group position={[-4.2, 1.55, 2.58]}>
        <mesh>
          <boxGeometry args={[4.1, 2.75, 0.08]} />
          <meshStandardMaterial color="#3c4c54" roughness={0.58} metalness={0.4} />
        </mesh>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[0, -1.1 + i * 0.36, 0.05]}>
            <boxGeometry args={[3.96, 0.05, 0.03]} />
            <meshStandardMaterial color="#27343a" roughness={0.6} />
          </mesh>
        ))}
      </group>
      {/* Recessed glazed observation windows with dark aluminum mullions */}
      {[0.2, 2.6, 5.0].map((wx) => (
        <group key={wx} position={[wx, 2.35, 2.56]}>
          <mesh>
            <boxGeometry args={[1.85, 1.4, 0.1]} />
            <meshStandardMaterial color="#26343b" metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[1.68, 1.24, 0.04]} />
            <meshPhysicalMaterial
              color="#3d6e85"
              metalness={0.25}
              roughness={0.1}
              clearcoat={0.9}
              reflectivity={0.9}
            />
          </mesh>
          <mesh position={[0, 0, 0.07]}>
            <boxGeometry args={[0.06, 1.26, 0.03]} />
            <meshStandardMaterial color="#26343b" metalness={0.6} roughness={0.35} />
          </mesh>
        </group>
      ))}
      {/* Entrance rain canopy */}
      <mesh position={[2.6, 3.25, 3.05]} castShadow>
        <boxGeometry args={[7.2, 0.12, 1.05]} />
        <meshStandardMaterial color="#3c4f58" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

function Perimeter() {
  const treePositions = useMemo<Vector3Tuple[]>(
    () =>
      Array.from({ length: 18 }, (_, index) => {
        const x = -22 + index * 2.6;
        return [x, 0, -17.5 - (index % 3) * 0.9];
      }),
    []
  );
  const fencePosts = useMemo(() => Array.from({ length: 17 }, (_, index) => -20 + index * 2.5), []);

  return (
    <>
      <TrainingHangar />
      {treePositions.map((position, index) => (
        <StylizedTree key={index} position={position} seed={index + 1} />
      ))}
      {fencePosts.map((x, idx) => (
        <group key={x} position={[x, 0, -11.5]}>
          <mesh position={[0, 0.08, 0]} receiveShadow>
            <boxGeometry args={[0.2, 0.16, 0.2]} />
            <meshStandardMaterial color="#879296" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.85, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 1.65, 10]} />
            <meshStandardMaterial color="#9aa7ab" metalness={0.76} roughness={0.28} />
          </mesh>
          {idx < fencePosts.length - 1 ? (
            <>
              {[0.4, 0.88, 1.38].map((y) => (
                <mesh key={y} position={[1.25, y, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.018, 0.018, 2.5, 8]} />
                  <meshStandardMaterial color="#9aa7ab" metalness={0.76} roughness={0.3} />
                </mesh>
              ))}
            </>
          ) : null}
        </group>
      ))}
    </>
  );
}

function TrainingBase({ content }: { content: FlightTrainingContent }) {
  const grass = useMemo(() => getAirfieldGrassTextures(), []);

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <meshStandardMaterial
          color="#ffffff"
          map={grass.map}
          bumpMap={grass.bumpMap}
          bumpScale={0.08}
          roughness={0.96}
        />
      </mesh>
      <gridHelper args={[30, 30, '#8fb88c', '#699167']} position={[0, 0.012, 0]} />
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
        <torusGeometry args={[content.training.hoverRadius, 0.032, 14, 64]} />
        <meshBasicMaterial color="#71d1f0" transparent opacity={0.84} />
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
      <Sky
        distance={450000}
        sunPosition={[42, 26, 30]}
        inclination={0.48}
        azimuth={0.22}
        turbidity={4.2}
        rayleigh={1.15}
        mieCoefficient={0.004}
        mieDirectionalG={0.8}
      />
      <StudioEnvironment preset="outdoor" />
      <ambientLight intensity={0.34} />
      <hemisphereLight args={['#dff2fa', '#354f34', 0.95]} />
      <directionalLight
        position={[11, 16, 9]}
        intensity={2.45}
        color="#fff6e6"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-far={55}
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
        <Canvas
          camera={{ position: [5.8, 3.5, 7.2], fov: 46 }}
          dpr={[1, 1.75]}
          gl={{
            antialias: true,
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
          shadows
        >
          <color attach="background" args={['#94bfd1']} />
          <fog attach="fog" args={['#b6d2dc', 28, 74]} />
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
