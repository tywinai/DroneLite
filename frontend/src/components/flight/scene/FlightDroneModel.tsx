import { useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { Group, Mesh, MeshStandardMaterial } from 'three';
import type { FlightState } from '../simulation';
import { flightModelCalibration, rotorAngularSpeed, rotorDiscOpacity } from './modelConfig';

interface FlightDroneModelProps {
  stateRef: RefObject<FlightState>;
  motorOutputs: readonly number[];
}

const armRotations = [Math.PI / 4, -Math.PI / 4];

function LandingGear() {
  return <>
    {[-.42, .42].map((x) => <group key={x} position={[x, -.17, .08]}>
      <mesh position={[0,-.2,0]} rotation={[0,0,x < 0 ? -.18 : .18]} castShadow>
        <cylinderGeometry args={[.025,.032,.45,12]} /><meshStandardMaterial color="#30383d" metalness={.35} roughness={.48} />
      </mesh>
      <mesh position={[0,-.42,.02]} rotation={[0,0,Math.PI/2]} castShadow>
        <capsuleGeometry args={[.035,.68,6,12]} /><meshStandardMaterial color="#252d31" roughness={.58} />
      </mesh>
    </group>)}
  </>;
}

function CameraGimbal() {
  return <group position={[0,-.32,-.32]}>
    <mesh castShadow><cylinderGeometry args={[.12,.12,.08,24]} /><meshStandardMaterial color="#333c42" metalness={.48} roughness={.34} /></mesh>
    <RoundedBox args={[.28,.22,.25]} radius={.05} smoothness={4} position={[0,-.15,0]} castShadow>
      <meshStandardMaterial color="#20282d" metalness={.25} roughness={.42} />
    </RoundedBox>
    <mesh position={[0,-.15,-.135]} rotation={[Math.PI/2,0,0]}>
      <cylinderGeometry args={[.075,.075,.035,28]} /><meshStandardMaterial color="#0e151a" metalness={.7} roughness={.18} />
    </mesh>
    <mesh position={[0,-.15,-.158]} rotation={[Math.PI/2,0,0]}>
      <circleGeometry args={[.045,28]} /><meshStandardMaterial color="#315e76" emissive="#173e54" emissiveIntensity={.48} metalness={.8} roughness={.12} />
    </mesh>
  </group>;
}

export function FlightDroneModel({ stateRef, motorOutputs }: FlightDroneModelProps) {
  const flightGroup = useRef<Group>(null);
  const rotors = useRef<Group[]>([]);
  const discs = useRef<Mesh[]>([]);

  useFrame((_, delta) => {
    const state = stateRef.current;
    if (!state || !flightGroup.current) return;
    flightGroup.current.position.set(...state.position);
    flightGroup.current.quaternion.set(...state.quaternion);
    rotors.current.forEach((rotor, index) => {
      const output = motorOutputs[index] ?? 0;
      const direction = index < 2 ? 1 : -1;
      rotor.rotation.y += rotorAngularSpeed(output, state.armed) * direction * delta;
      const disc = discs.current[index];
      if (disc && disc.material instanceof MeshStandardMaterial) disc.material.opacity = rotorDiscOpacity(output, state.armed);
    });
  });

  return <group ref={flightGroup}>
    {armRotations.map((rotation) => <group key={rotation} rotation={[0,rotation,0]}>
      <RoundedBox args={[2.18,.13,.18]} radius={.055} smoothness={4} position={[0,.02,0]} castShadow>
        <meshStandardMaterial color="#dce4e7" metalness={.34} roughness={.38} />
      </RoundedBox>
      <mesh position={[.76,.08,0]} castShadow><boxGeometry args={[.42,.065,.22]} /><meshStandardMaterial color="#59666d" metalness={.55} roughness={.32} /></mesh>
      <mesh position={[-.76,.08,0]} castShadow><boxGeometry args={[.42,.065,.22]} /><meshStandardMaterial color="#59666d" metalness={.55} roughness={.32} /></mesh>
    </group>)}

    <RoundedBox args={[.92,.3,.78]} radius={.14} smoothness={6} position={[0,.12,0]} castShadow>
      <meshStandardMaterial color={flightModelCalibration.bodyColor} metalness={.16} roughness={.38} />
    </RoundedBox>
    <RoundedBox args={[.7,.13,.6]} radius={.08} smoothness={5} position={[0,.315,.04]} castShadow>
      <meshStandardMaterial color="#f7f9f8" metalness={.08} roughness={.3} />
    </RoundedBox>
    <RoundedBox args={[.48,.12,.5]} radius={.04} smoothness={4} position={[0,.285,.08]} castShadow>
      <meshStandardMaterial color="#313a40" metalness={.22} roughness={.46} />
    </RoundedBox>
    <mesh position={[0,.37,.05]} castShadow><cylinderGeometry args={[.09,.11,.08,24]} /><meshStandardMaterial color="#707d83" metalness={.62} roughness={.28} /></mesh>
    <mesh position={[0,.445,.05]} castShadow><cylinderGeometry args={[.13,.13,.07,28]} /><meshStandardMaterial color="#e7ecec" metalness={.12} roughness={.34} /></mesh>
    <mesh position={[0,.49,.05]}><cylinderGeometry args={[.075,.075,.015,24]} /><meshStandardMaterial color="#363f44" /></mesh>

    <mesh position={[0,.24,-.48]} rotation={[-Math.PI/2,0,0]} castShadow>
      <coneGeometry args={[.12,.28,3]} /><meshStandardMaterial color={flightModelCalibration.noseColor} emissive={flightModelCalibration.noseColor} emissiveIntensity={.3} />
    </mesh>
    <mesh position={[-.3,.18,-.42]}><sphereGeometry args={[.035,16,12]} /><meshStandardMaterial color="#39c984" emissive="#39c984" emissiveIntensity={1.2} /></mesh>
    <mesh position={[.3,.18,-.42]}><sphereGeometry args={[.035,16,12]} /><meshStandardMaterial color="#e84b43" emissive="#e84b43" emissiveIntensity={1.2} /></mesh>
    <mesh position={[0,.02,.42]}><boxGeometry args={[.38,.05,.05]} /><meshStandardMaterial color="#20272b" /></mesh>

    <LandingGear /><CameraGimbal />

    {flightModelCalibration.rotorStations.map((position, index) => <group key={index} position={position}>
      <mesh position={[0,-.07,0]} castShadow><cylinderGeometry args={[.145,.17,.2,28]} /><meshStandardMaterial color={flightModelCalibration.motorColor} metalness={.8} roughness={.24} /></mesh>
      <mesh position={[0,.04,0]} castShadow><cylinderGeometry args={[.07,.1,.07,22]} /><meshStandardMaterial color="#31393e" metalness={.62} roughness={.3} /></mesh>
      <group ref={(node) => { if (node) rotors.current[index] = node; }} position={[0,.09,0]}>
        <mesh position={[.22,0,0]} rotation={[0,.06,0]} castShadow><capsuleGeometry args={[.045,.5,5,12]} /><meshStandardMaterial color={flightModelCalibration.rotorColor} metalness={.08} roughness={.28} /></mesh>
        <mesh position={[-.22,0,0]} rotation={[0,.06,Math.PI]} castShadow><capsuleGeometry args={[.045,.5,5,12]} /><meshStandardMaterial color={flightModelCalibration.rotorColor} metalness={.08} roughness={.28} /></mesh>
      </group>
      <mesh ref={(node) => { if (node) discs.current[index] = node; }} position={[0,.09,0]} rotation={[-Math.PI/2,0,0]}>
        <circleGeometry args={[.49,40]} /><meshStandardMaterial color="#b9d6df" transparent opacity={0} depthWrite={false} roughness={.2} />
      </mesh>
    </group>)}
  </group>;
}
