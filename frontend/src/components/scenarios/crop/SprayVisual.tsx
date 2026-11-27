import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, InstancedMesh, Matrix4, Object3D } from 'three';
import { CROP_DRONE_MODEL } from './cropModelConfig';
import { effectiveSwath, type FlowLevel } from './params';
import type { CropState } from './state';

const FLOW_OPACITY: Record<FlowLevel, number> = {
  low: 0.22,
  medium: 0.34,
  high: 0.48,
};

const DROPLET_COUNT = 160;

interface DropletSeed {
  nozzleSide: -1 | 1;
  phase: number;
  radialFraction: number;
  angle: number;
  speedMul: number;
  size: number;
}

export function SprayVisual({ state }: { state: CropState }) {
  const dropletsRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const tempMatrix = useMemo(() => new Matrix4(), []);

  const seeds = useMemo<DropletSeed[]>(
    () =>
      Array.from({ length: DROPLET_COUNT }, (_, i) => ({
        nozzleSide: i % 2 === 0 ? -1 : 1,
        phase: (i * 0.6180339887) % 1,
        radialFraction: 0.15 + ((i * 37) % 85) / 100,
        angle: ((i * 137.5) * Math.PI) / 180,
        speedMul: 0.82 + ((i * 19) % 36) / 100,
        size: 0.022 + ((i * 13) % 16) * 0.0014,
      })),
    []
  );

  const swath = effectiveSwath(state.params);
  const fallHeight = Math.max(0.25, state.altitude + 0.06);
  const model = CROP_DRONE_MODEL;

  useFrame(({ clock }) => {
    const mesh = dropletsRef.current;
    if (!mesh || !state.sprayOn) return;
    const t = clock.getElapsedTime();
    const flowSpeed =
      state.params.flowLevel === 'high' ? 2.4 : state.params.flowLevel === 'medium' ? 1.9 : 1.45;
    const maxConeRadius = swath * 0.34;

    for (let i = 0; i < DROPLET_COUNT; i += 1) {
      const s = seeds[i];
      const progress = (s.phase + t * flowSpeed * s.speedMul) % 1;
      // Accelerating downwash trajectory expanding outward as mist reaches crop canopy
      const y = fallHeight * (1 - progress * progress * 0.55 - progress * 0.45);
      const spread = 0.04 + Math.pow(progress, 0.85) * maxConeRadius * s.radialFraction;
      const swirl = s.angle + progress * 2.2 * s.nozzleSide;
      const x = s.nozzleSide * model.nozzleOffset + Math.cos(swirl) * spread;
      const z = Math.sin(swirl) * spread * 0.85 + progress * 0.18;
      const scale = s.size * (0.65 + progress * 0.95) * Math.sin(progress * Math.PI);

      dummy.position.set(x, Math.max(0.06, y), z);
      dummy.scale.set(scale, scale * 1.35, scale);
      dummy.updateMatrix();
      tempMatrix.copy(dummy.matrix);
      mesh.setMatrixAt(i, tempMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (!state.sprayOn) return null;
  const opacity = FLOW_OPACITY[state.params.flowLevel];

  return (
    <group
      position={[state.drone.position.x, 0, state.drone.position.z]}
      rotation={[0, state.drone.heading, 0]}
    >
      {/* Layered soft volumetric atomized mist plumes */}
      {[-model.nozzleOffset, model.nozzleOffset].map((x) => (
        <group key={x} position={[x, fallHeight / 2, 0]}>
          <mesh>
            <coneGeometry args={[swath * 0.3, fallHeight, 28, 1, true]} />
            <meshBasicMaterial
              color="#ccf4ff"
              transparent
              opacity={opacity * 0.42}
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
          <mesh>
            <coneGeometry args={[swath * 0.16, fallHeight * 0.96, 22, 1, true]} />
            <meshBasicMaterial
              color="#e6fbff"
              transparent
              opacity={opacity * 0.56}
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* Animated falling mist droplets driven by downwash */}
      <instancedMesh ref={dropletsRef} args={[undefined, undefined, DROPLET_COUNT]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color="#d9f7ff"
          transparent
          opacity={Math.min(0.85, opacity + 0.3)}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Soft wet-deposition swath halo over canopy */}
      <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[swath, 0.72]} />
        <meshBasicMaterial
          color="#7be0f2"
          transparent
          opacity={Math.min(0.38, opacity * 0.75)}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
