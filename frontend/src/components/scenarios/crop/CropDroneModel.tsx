import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { DoubleSide, Group, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { getRotorBlurTexture } from '@/components/3d/proceduralTextures';
import { CROP_DRONE_MODEL, CROP_MOTOR_POSITIONS } from './cropModelConfig';
import { TANK_CAPACITY_LITERS } from './params';
import type { CropState } from './state';

const CROP_DRONE_GLB_URL = '/models/crop/crop_drone.glb';

export function CropDroneModel({ state }: { state: CropState }) {
  const bodyTiltRef = useRef<Group>(null);
  const discs = useRef<Mesh[]>([]);
  const gltf = useGLTF(CROP_DRONE_GLB_URL);
  const blurTexture = useMemo(() => getRotorBlurTexture(), []);

  const { modelScene, rotorNodes, liquidNode } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const foundRotors: Array<Object3D | null> = [null, null, null, null];
    let foundLiquid: Object3D | null = null;

    clone.traverse((child) => {
      if (child.name === 'Rotor_0') foundRotors[0] = child;
      else if (child.name === 'Rotor_1') foundRotors[1] = child;
      else if (child.name === 'Rotor_2') foundRotors[2] = child;
      else if (child.name === 'Rotor_3') foundRotors[3] = child;
      else if (child.name === 'TankLiquid') foundLiquid = child;

      if (child instanceof Mesh) {
        const isTransparent =
          child.name.includes('TankShell') ||
          child.name.includes('TankLiquid') ||
          child.name.includes('Hose');
        child.castShadow = !isTransparent;
        child.receiveShadow = true;
      }
    });

    return {
      modelScene: clone,
      rotorNodes: foundRotors,
      liquidNode: foundLiquid as Object3D | null,
    };
  }, [gltf.scene]);

  const armed =
    state.phase !== 'briefing' && state.phase !== 'preflight' && state.phase !== 'summary';
  const speed = Math.hypot(state.drone.velocity.x, state.drone.velocity.z);
  const liquidRatio = Math.max(0.05, Math.min(1, state.tankLiters / TANK_CAPACITY_LITERS));

  useEffect(() => {
    if (liquidNode) {
      liquidNode.scale.set(1, liquidRatio, 1);
    }
  }, [liquidNode, liquidRatio]);

  useFrame((_, delta) => {
    if (bodyTiltRef.current) {
      const cosH = Math.cos(state.drone.heading);
      const sinH = Math.sin(state.drone.heading);
      const forwardSpeed = -state.drone.velocity.x * sinH - state.drone.velocity.z * cosH;
      const rightSpeed = state.drone.velocity.x * cosH - state.drone.velocity.z * sinH;
      const targetPitch = armed ? Math.max(-0.15, Math.min(0.15, -forwardSpeed * 0.032)) : 0;
      const targetRoll = armed ? Math.max(-0.15, Math.min(0.15, -rightSpeed * 0.032)) : 0;
      const blend = 1 - Math.exp(-6 * delta);
      bodyTiltRef.current.rotation.x += (targetPitch - bodyTiltRef.current.rotation.x) * blend;
      bodyTiltRef.current.rotation.z += (targetRoll - bodyTiltRef.current.rotation.z) * blend;
    }

    rotorNodes.forEach((rotor, index) => {
      const dir = index === 0 || index === 3 ? 1 : -1;
      if (armed && rotor) {
        const radians = delta * (26 + speed * 4.5);
        rotor.rotation.y += dir * radians;
      }
      const disc = discs.current[index];
      if (disc) {
        if (armed) disc.rotation.z -= dir * delta * 8.5;
        if (disc.material instanceof MeshStandardMaterial) {
          disc.material.opacity = armed ? Math.min(0.7, 0.42 + speed * 0.04) : 0;
        }
      }
    });
  });

  const model = CROP_DRONE_MODEL;

  return (
    <group
      position={[state.drone.position.x, state.altitude + 0.48, state.drone.position.z]}
      rotation={[0, state.drone.heading, 0]}
    >
      <group ref={bodyTiltRef}>
        <primitive object={modelScene} dispose={null} />

        {/* Dynamic translucent radial motion-blur rotor discs matched to 0.36m sweeping blades */}
        {CROP_MOTOR_POSITIONS.map((motor, index) => (
          <mesh
            key={`${motor.x}-${motor.z}`}
            ref={(node) => {
              if (node) discs.current[index] = node;
            }}
            position={[motor.x, 0.095, motor.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[Math.max(model.rotorRadius, 0.365), 44]} />
            <meshStandardMaterial
              color="#d8e7ec"
              map={blurTexture ?? undefined}
              transparent
              opacity={0}
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

useGLTF.preload(CROP_DRONE_GLB_URL);
