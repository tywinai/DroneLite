import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { CROP_DRONE_MODEL, CROP_MOTOR_POSITIONS } from './cropModelConfig';
import { TANK_CAPACITY_LITERS } from './params';
import type { CropState } from './state';

export function CropDroneModel({ state }: { state: CropState }) {
  const rotors = useRef<Group[]>([]);
  const armed =
    state.phase !== 'briefing' && state.phase !== 'preflight' && state.phase !== 'summary';
  const speed = Math.hypot(state.drone.velocity.x, state.drone.velocity.z);
  useFrame((_, delta) => {
    if (!armed) return;
    const radians = delta * (18 + speed * 3.5);
    rotors.current.forEach((rotor, index) => {
      rotor.rotation.y += index % 2 === 0 ? radians : -radians;
    });
  });

  const liquidRatio = Math.max(0, Math.min(1, state.tankLiters / TANK_CAPACITY_LITERS));
  const model = CROP_DRONE_MODEL;
  return (
    <group
      position={[state.drone.position.x, state.altitude + 0.48, state.drone.position.z]}
      rotation={[0, state.drone.heading, 0]}
    >
      <mesh castShadow>
        <boxGeometry args={[model.body.width, model.body.height, model.body.depth]} />
        <meshStandardMaterial color="#263b46" roughness={0.34} metalness={0.28} />
      </mesh>
      <mesh position={[0, 0.08, -0.23]} castShadow>
        <coneGeometry args={[0.2, 0.32, 4]} />
        <meshStandardMaterial color="#e6a522" roughness={0.38} />
      </mesh>
      {CROP_MOTOR_POSITIONS.map((motor, index) => {
        const angle = Math.atan2(motor.x, motor.z);
        return (
          <group key={`${motor.x}-${motor.z}`}>
            <mesh
              position={[motor.x / 2, 0, motor.z / 2]}
              rotation={[Math.PI / 2, 0, angle]}
              castShadow
            >
              <cylinderGeometry args={[model.armRadius, model.armRadius, model.armLength, 10]} />
              <meshStandardMaterial color="#364d57" metalness={0.35} />
            </mesh>
            <mesh position={[motor.x, 0.045, motor.z]} castShadow>
              <cylinderGeometry args={[model.motorRadius, model.motorRadius * 0.84, 0.14, 16]} />
              <meshStandardMaterial color="#18272f" metalness={0.55} />
            </mesh>
            <group
              position={[motor.x, 0.14, motor.z]}
              ref={(node) => {
                if (node) rotors.current[index] = node;
              }}
            >
              <mesh>
                <boxGeometry args={[model.rotorRadius * 2, 0.018, 0.045]} />
                <meshStandardMaterial color="#c9d5d8" transparent opacity={armed ? 0.58 : 0.9} />
              </mesh>
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <boxGeometry args={[model.rotorRadius * 2, 0.018, 0.045]} />
                <meshStandardMaterial color="#c9d5d8" transparent opacity={armed ? 0.58 : 0.9} />
              </mesh>
            </group>
          </group>
        );
      })}
      <mesh position={[0, -0.28, 0]} castShadow>
        <cylinderGeometry
          args={[model.tank.radius, model.tank.radius * 0.86, model.tank.height, 20]}
        />
        <meshPhysicalMaterial color="#dce9e9" transparent opacity={0.55} roughness={0.2} />
      </mesh>
      <mesh
        position={[0, -0.42 + liquidRatio * 0.15, 0]}
        scale={[1, Math.max(0.04, liquidRatio), 1]}
      >
        <cylinderGeometry args={[model.tank.radius * 0.86, model.tank.radius * 0.78, 0.29, 20]} />
        <meshStandardMaterial color="#2f9d67" transparent opacity={0.76} />
      </mesh>
      <mesh position={[0, -0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[model.boomRadius, model.boomRadius, model.boomWidth, 10]} />
        <meshStandardMaterial color="#202f35" metalness={0.5} />
      </mesh>
      {[-model.nozzleOffset, model.nozzleOffset].map((x) => (
        <group key={x} position={[x, -0.35, 0]}>
          <mesh>
            <cylinderGeometry args={[0.025, 0.025, 0.11, 10]} />
            <meshStandardMaterial color="#d59b24" />
          </mesh>
          <mesh position={[0, -0.07, 0]}>
            <coneGeometry args={[0.05, 0.09, 10]} />
            <meshStandardMaterial color="#e3b23b" />
          </mesh>
        </group>
      ))}
      {[-0.34, 0.34].map((x) => (
        <group key={x} position={[x, -0.32, 0]}>
          <mesh position={[0, -0.2, 0]}>
            <boxGeometry args={[0.025, 0.42, 0.025]} />
            <meshStandardMaterial color="#253940" />
          </mesh>
          <mesh position={[0, -0.4, 0]}>
            <boxGeometry args={[0.14, 0.025, 0.62]} />
            <meshStandardMaterial color="#253940" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
