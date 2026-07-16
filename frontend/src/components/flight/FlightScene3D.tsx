import { useMemo, useRef, type RefObject } from 'react';
import styled from '@emotion/styled';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import { Group, Quaternion, Vector3 } from 'three';
import type { FlightCameraMode, FlightTrainingContent, Vector3Tuple } from './model';
import type { FlightState } from './simulation';
import { FlightSceneFallback } from './FlightSceneFallback';

const Shell = styled.div`
  height: clamp(430px, 58vh, 650px); overflow: hidden; border: 1px solid rgba(225,236,243,.16); border-radius: ${({ theme }) => theme.radii.md};
  background: radial-gradient(circle at 50% 25%, #6da1ba 0%, #2a5c78 48%, #17384d 100%);
  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) { height: 390px; }
`;

function DroneModel({ stateRef }: { stateRef: RefObject<FlightState> }) {
  const group = useRef<Group>(null);
  const rotors = useRef<Group[]>([]);
  useFrame((_, delta) => {
    const state = stateRef.current;
    if (!state || !group.current) return;
    group.current.position.set(...state.position);
    group.current.quaternion.set(...state.quaternion);
    if (state.armed) rotors.current.forEach((rotor, index) => { rotor.rotation.y += delta * (index < 2 ? 26 : -26); });
  });
  const stations: Vector3Tuple[] = [[0.82, 0, -0.82], [-0.82, 0, 0.82], [-0.82, 0, -0.82], [0.82, 0, 0.82]];
  return <group ref={group}>
    {[Math.PI / 4, -Math.PI / 4].map((rotation) => <RoundedBox key={rotation} args={[2.3, .1, .14]} radius={.04} smoothness={3} rotation={[0, rotation, 0]} castShadow><meshStandardMaterial color="#d5e1e6" metalness={.35} roughness={.42} /></RoundedBox>)}
    <RoundedBox args={[.72, .22, .62]} radius={.1} smoothness={4} position={[0,.08,0]} castShadow><meshStandardMaterial color="#2e79b7" roughness={.55} /></RoundedBox>
    <mesh position={[0,.22,-.18]} rotation={[-Math.PI/2,0,0]}><coneGeometry args={[.1,.3,3]} /><meshStandardMaterial color="#f4cf76" emissive="#f4cf76" emissiveIntensity={.22} /></mesh>
    {stations.map((position, index) => <group key={index} position={position}>
      <mesh position={[0,.08,0]} castShadow><cylinderGeometry args={[.16,.19,.18,24]} /><meshStandardMaterial color="#b5812b" metalness={.7} roughness={.3} /></mesh>
      <group ref={(node) => { if (node) rotors.current[index] = node; }} position={[0,.23,0]}>
        <mesh><boxGeometry args={[.92,.025,.08]} /><meshStandardMaterial color="#ead08b" roughness={.5} /></mesh>
        <mesh rotation={[0,Math.PI/2,0]}><boxGeometry args={[.92,.025,.08]} /><meshStandardMaterial color="#ead08b" roughness={.5} /></mesh>
      </group>
    </group>)}
  </group>;
}

function CameraRig({ stateRef, mode }: { stateRef: RefObject<FlightState>; mode: FlightCameraMode }) {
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
      desired.set(0, 2.4, 5.4).applyQuaternion(orientation).add(target);
      camera.position.lerp(desired, 1 - Math.exp(-3.4 * delta));
      camera.lookAt(target.x, target.y + .25, target.z);
    } else if (mode === 'pilot') {
      camera.up.set(0, 1, 0);
      desired.set(7, 4.2, 8);
      camera.position.lerp(desired, 1 - Math.exp(-4.5 * delta));
      camera.lookAt(target);
    } else {
      camera.up.set(0, 0, -1);
      desired.set(target.x, target.y + 8, target.z + .001);
      camera.position.lerp(desired, 1 - Math.exp(-5 * delta));
      camera.lookAt(target.x, 0, target.z);
    }
  });
  return null;
}

function FlightWorld({ stateRef, trail, cameraMode, content }: { stateRef: RefObject<FlightState>; trail: Vector3Tuple[]; cameraMode: FlightCameraMode; content: FlightTrainingContent }) {
  return <>
    <ambientLight intensity={.72} /><hemisphereLight args={['#c8e8f5','#28442d',1.05]} /><directionalLight position={[5,9,4]} intensity={2.1} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
    <mesh rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[60,60]} /><meshStandardMaterial color="#426c48" roughness={.96} /></mesh>
    <gridHelper args={[30,30,'#86a98c','#587b60']} position={[0,.008,0]} />
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.02,0]}><ringGeometry args={[content.training.hoverRadius-.04,content.training.hoverRadius+.04,64]} /><meshBasicMaterial color="#f4cf76" transparent opacity={.75} /></mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.025,0]}><ringGeometry args={[content.training.landingRadius*.45,content.training.landingRadius,64]} /><meshBasicMaterial color="#e7f1f5" transparent opacity={.72} /></mesh>
    <mesh position={[0,content.training.targetAltitude,0]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[content.training.hoverRadius,.025,10,64]} /><meshBasicMaterial color="#76c6e5" transparent opacity={.7} /></mesh>
    <mesh position={[0,content.training.targetAltitude/2,0]}><cylinderGeometry args={[.015,.015,content.training.targetAltitude,8]} /><meshBasicMaterial color="#76c6e5" transparent opacity={.35} /></mesh>
    {trail.length >= 2 ? <Line points={trail} color="#f4cf76" lineWidth={2} transparent opacity={.86} raycast={() => null} /> : null}
    <DroneModel stateRef={stateRef} /><CameraRig stateRef={stateRef} mode={cameraMode} />
  </>;
}

function supportsWebGL() {
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false;
  try { const canvas = document.createElement('canvas'); return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl')); } catch { return false; }
}

export function FlightScene3D({ stateRef, state, trail, cameraMode, content }: { stateRef: RefObject<FlightState>; state: FlightState; trail: Vector3Tuple[]; cameraMode: FlightCameraMode; content: FlightTrainingContent }) {
  const webgl = useMemo(supportsWebGL, []);
  if (!webgl) return <FlightSceneFallback state={state} trail={trail} cameraMode={cameraMode} content={content} />;
  return <Shell aria-label="可交互的 Quad X 飞行训练场"><Canvas camera={{ position:[7,4.2,8], fov:48 }} dpr={[1,1.5]} shadows><color attach="background" args={['#6d9db3']} /><fog attach="fog" args={['#8fb2bd',18,48]} /><FlightWorld stateRef={stateRef} trail={trail} cameraMode={cameraMode} content={content} /></Canvas></Shell>;
}
