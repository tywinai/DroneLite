import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import {
  Box3,
  DoubleSide,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { useAirfoilBladeGeometry } from '@/components/3d/AirfoilPropeller';
import {
  getBrushedMetalTextures,
  getCarbonTextures,
  getRotorBlurTexture,
} from '@/components/3d/proceduralTextures';
import aircraftModelUrl from '../../../obj/4zhou.obj?url';
import type { FlightState } from '../simulation';
import {
  flightModelCalibration,
  rotorAngularSpeed,
  rotorDiscOpacity,
  sourcePropellerGroupNames,
} from './modelConfig';

interface FlightDroneModelProps {
  stateRef: RefObject<FlightState>;
  motorOutputs: readonly number[];
}

interface FlightPropellerBladeProps {
  clockwise: boolean;
}

/** Raw OBJ motor XY centers in centimeters (before sourceOffset & unitScale). */
const OBJ_MOTOR_XY: ReadonlyArray<readonly [number, number]> = [
  [-31.3, 41.8],
  [31.3, 41.8],
  [-38.3, -28.8],
  [38.3, -28.8],
];

type AircraftMaterialRole =
  | 'upperShell'
  | 'lowerBelly'
  | 'carbonArm'
  | 'motorBell'
  | 'copperAccent'
  | 'opticalGlass'
  | 'rubberFoot';

function classifyObjMesh(mesh: Mesh): AircraftMaterialRole {
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new Box3();
  const center = new Vector3();
  const size = new Vector3();
  box.getCenter(center);
  box.getSize(size);

  // Landing gear rubber contact pads touching the ground plane (z ≈ 0)
  if (box.min.z < 1.8 && size.z < 3.6) {
    return 'rubberFoot';
  }

  // Motor bells, stator rings, and quick-release hubs near the 4 motor XY stations
  for (const [mx, my] of OBJ_MOTOR_XY) {
    const dist = Math.hypot(center.x - mx, center.y - my);
    if (dist < 4.6) {
      if (size.z < 0.35 && size.x > 3.2) return 'copperAccent';
      return 'motorBell';
    }
  }

  // Front/rear optical sensors & gimbal lens glass
  if (Math.abs(center.x) < 4.8 && center.y < -27.2 && center.z > 4.2 && center.z < 8.8) {
    return 'opticalGlass';
  }
  if (Math.abs(Math.abs(center.x) - 13) < 2.2 && center.y < -26.5 && size.x < 4.2 && size.z < 4.2) {
    return 'opticalGlass';
  }
  // Gimbal yoke & optical carriage
  if (Math.abs(center.x) < 9.5 && center.y < -18 && center.z < 9.5) {
    return 'motorBell';
  }

  // Top metallic status emblem / badge
  if (center.z > 17 && Math.abs(center.x) < 6) {
    return 'copperAccent';
  }

  // Outer folding carbon arms & brackets
  if (Math.abs(center.x) > 13.5) {
    return 'carbonArm';
  }

  // Lower chassis belly vs sculpted upper aerospace shell
  if (center.z < 10.6) {
    return 'lowerBelly';
  }
  return 'upperShell';
}

function FlightPropellerBlade({ clockwise }: FlightPropellerBladeProps) {
  const geometry = useAirfoilBladeGeometry({
    length: 0.215,
    maxChord: 0.044,
    rootOffset: 0.022,
    clockwise,
    radialSegments: 14,
    profileSegments: 12,
  });

  return (
    <group>
      <mesh geometry={geometry} castShadow>
        <meshPhysicalMaterial
          color={flightModelCalibration.rotorColor}
          metalness={0.28}
          roughness={0.26}
          clearcoat={0.42}
        />
      </mesh>
      {/* High-visibility aerodynamic tip stripe */}
      <mesh position={[0.196, 0.001, clockwise ? 0.003 : -0.003]}>
        <boxGeometry args={[0.022, 0.004, 0.022]} />
        <meshStandardMaterial
          color={clockwise ? '#f0a63a' : '#d6e3ea'}
          roughness={0.32}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

function FlightPropeller({ clockwise }: FlightPropellerBladeProps) {
  return (
    <>
      <FlightPropellerBlade clockwise={clockwise} />
      <group rotation={[0, Math.PI, 0]}>
        <FlightPropellerBlade clockwise={clockwise} />
      </group>
      {/* CNC anodized spinner hub & cap */}
      <mesh position={[0, 0.006, 0]} castShadow>
        <cylinderGeometry args={[0.026, 0.032, 0.016, 24]} />
        <meshPhysicalMaterial
          color={clockwise ? '#232c32' : '#bcc8ce'}
          metalness={0.86}
          roughness={0.18}
          clearcoat={0.24}
        />
      </mesh>
      <mesh position={[0, 0.018, 0]} castShadow>
        <coneGeometry args={[0.022, 0.014, 24]} />
        <meshPhysicalMaterial color="#d4dee3" metalness={0.9} roughness={0.16} />
      </mesh>
    </>
  );
}

export function FlightDroneModel({ stateRef, motorOutputs }: FlightDroneModelProps) {
  const flightGroup = useRef<Group>(null);
  const rotors = useRef<Group[]>([]);
  const discs = useRef<Mesh[]>([]);
  const sourceModel = useLoader(OBJLoader, aircraftModelUrl);
  const blurTexture = useMemo(() => getRotorBlurTexture(), []);

  const materials = useMemo(() => {
    const carbon = getCarbonTextures(6);
    const metal = getBrushedMetalTextures(3);

    return {
      upperShell: new MeshPhysicalMaterial({
        color: '#dde4e7',
        metalness: 0.16,
        roughness: 0.3,
        clearcoat: 0.48,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.15,
      }),
      lowerBelly: new MeshPhysicalMaterial({
        color: '#344149',
        metalness: 0.28,
        roughness: 0.44,
        clearcoat: 0.22,
        envMapIntensity: 1.0,
      }),
      carbonArm: new MeshPhysicalMaterial({
        color: '#2c373f',
        map: carbon.map,
        bumpMap: carbon.bumpMap,
        bumpScale: 0.02,
        metalness: 0.26,
        roughness: 0.38,
        clearcoat: 0.4,
        envMapIntensity: 1.15,
      }),
      motorBell: new MeshPhysicalMaterial({
        color: '#253139',
        bumpMap: metal.bumpMap,
        bumpScale: 0.008,
        metalness: 0.86,
        roughness: 0.24,
        clearcoat: 0.24,
        envMapIntensity: 1.4,
      }),
      copperAccent: new MeshPhysicalMaterial({
        color: '#c9883a',
        metalness: 0.9,
        roughness: 0.22,
        clearcoat: 0.25,
        envMapIntensity: 1.45,
      }),
      opticalGlass: new MeshPhysicalMaterial({
        color: '#0c2738',
        metalness: 0.22,
        roughness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        reflectivity: 1,
        envMapIntensity: 2.0,
      }),
      rubberFoot: new MeshStandardMaterial({
        color: '#171f24',
        metalness: 0.02,
        roughness: 0.9,
      }),
    } satisfies Record<AircraftMaterialRole, MeshStandardMaterial>;
  }, []);

  const aircraft = useMemo(() => {
    const clone = sourceModel.clone(true);
    clone.position.set(...flightModelCalibration.sourceOffset);
    clone.traverse((child) => {
      if (sourcePropellerGroupNames.has(child.name)) {
        child.visible = false;
        return;
      }
      if (!(child instanceof Mesh)) return;
      const role = classifyObjMesh(child);
      child.material = materials[role];
      child.castShadow = true;
      child.receiveShadow = true;
    });
    return clone;
  }, [materials, sourceModel]);

  useEffect(
    () => () => {
      Object.values(materials).forEach((material) => material.dispose());
    },
    [materials]
  );

  useFrame((_, delta) => {
    const state = stateRef.current;
    if (!state || !flightGroup.current) return;
    flightGroup.current.position.set(...state.position);
    flightGroup.current.quaternion.set(...state.quaternion);
    rotors.current.forEach((rotor, index) => {
      const output = motorOutputs[index] ?? 0;
      const direction = index < 2 ? 1 : -1;
      const speed = rotorAngularSpeed(output, state.armed);
      rotor.rotation.y += speed * direction * delta;
      const disc = discs.current[index];
      if (disc) {
        disc.rotation.z -= speed * direction * delta * 0.28;
        if (disc.material instanceof MeshStandardMaterial) {
          disc.material.opacity = rotorDiscOpacity(output, state.armed) * 2.4;
        }
      }
    });
  });

  return (
    <group ref={flightGroup}>
      <group
        rotation={flightModelCalibration.sourceRotation}
        scale={flightModelCalibration.sourceUnitScale}
      >
        <primitive object={aircraft} dispose={null} />
      </group>

      {/* Sleek forward heading indicator collar */}
      <group position={[0, 0.165, -0.45]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.045, 0.11, 3]} />
          <meshPhysicalMaterial
            color={flightModelCalibration.noseColor}
            emissive={flightModelCalibration.noseColor}
            emissiveIntensity={0.34}
            roughness={0.26}
            metalness={0.2}
            clearcoat={0.5}
          />
        </mesh>
      </group>

      {/* Integrated port (green) & starboard (red) LED navigation light pods */}
      {[
        { pos: [-0.32, 0.148, -0.355] as [number, number, number], color: '#39d888' },
        { pos: [0.32, 0.148, -0.355] as [number, number, number], color: '#ef4d44' },
      ].map(({ pos, color }) => (
        <group key={color} position={pos}>
          <mesh>
            <cylinderGeometry args={[0.022, 0.025, 0.014, 16]} />
            <meshStandardMaterial color="#1f282e" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.008, 0]}>
            <sphereGeometry args={[0.017, 16, 12]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.8} />
          </mesh>
        </group>
      ))}
      {/* Rear white anti-collision strobe */}
      <mesh position={[0, 0.14, 0.36]}>
        <sphereGeometry args={[0.015, 14, 10]} />
        <meshStandardMaterial color="#eef8ff" emissive="#c2e8ff" emissiveIntensity={1.5} />
      </mesh>

      {flightModelCalibration.rotorStations.map((position, index) => (
        <group key={index} position={position}>
          <group
            ref={(node) => {
              if (node) rotors.current[index] = node;
            }}
          >
            <FlightPropeller clockwise={index < 2} />
          </group>
          <mesh
            ref={(node) => {
              if (node) discs.current[index] = node;
            }}
            position={[0, 0.006, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[0.22, 40]} />
            <meshStandardMaterial
              color="#d4e7ee"
              map={blurTexture ?? undefined}
              transparent
              opacity={0}
              depthWrite={false}
              roughness={0.2}
              side={DoubleSide}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
