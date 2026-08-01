import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Group, Mesh, MeshStandardMaterial, Shape } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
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

function FlightPropellerBlade({ clockwise }: FlightPropellerBladeProps) {
  const shape = useMemo(() => {
    const blade = new Shape();
    const sweep = clockwise ? 1 : -1;
    blade.moveTo(0.026, -0.016 * sweep);
    blade.bezierCurveTo(0.065, -0.03 * sweep, 0.145, -0.032 * sweep, 0.205, -0.008 * sweep);
    blade.bezierCurveTo(0.187, 0.014 * sweep, 0.095, 0.034 * sweep, 0.026, 0.016 * sweep);
    blade.closePath();
    return blade;
  }, [clockwise]);

  const pitch = clockwise ? 0.07 : -0.07;

  return (
    <mesh rotation={[-Math.PI / 2 + pitch, 0, 0]} castShadow>
      <extrudeGeometry
        args={[
          shape,
          {
            depth: 0.006,
            bevelEnabled: true,
            bevelSegments: 1,
            bevelSize: 0.002,
            bevelThickness: 0.002,
            curveSegments: 5,
            steps: 1,
          },
        ]}
      />
      <meshStandardMaterial
        color={flightModelCalibration.rotorColor}
        metalness={0.36}
        roughness={0.24}
      />
    </mesh>
  );
}

function FlightPropeller({ clockwise }: FlightPropellerBladeProps) {
  return (
    <>
      <FlightPropellerBlade clockwise={clockwise} />
      <group rotation={[0, Math.PI, 0]}>
        <FlightPropellerBlade clockwise={clockwise} />
      </group>
      <mesh position={[0, 0.007, 0]} castShadow>
        <cylinderGeometry args={[0.028, 0.034, 0.018, 20]} />
        <meshStandardMaterial color="#4b5961" metalness={0.72} roughness={0.2} />
      </mesh>
    </>
  );
}

export function FlightDroneModel({ stateRef, motorOutputs }: FlightDroneModelProps) {
  const flightGroup = useRef<Group>(null);
  const rotors = useRef<Group[]>([]);
  const discs = useRef<Mesh[]>([]);
  const sourceModel = useLoader(OBJLoader, aircraftModelUrl);
  const bodyMaterial = useMemo(() => new MeshStandardMaterial({
    color: flightModelCalibration.bodyColor,
    metalness: 0.24,
    roughness: 0.36,
  }), []);

  const aircraft = useMemo(() => {
    const clone = sourceModel.clone(true);
    clone.position.set(...flightModelCalibration.sourceOffset);
    clone.traverse((child) => {
      if (sourcePropellerGroupNames.has(child.name)) {
        child.visible = false;
        return;
      }
      if (!(child instanceof Mesh)) return;
      child.material = bodyMaterial;
      child.castShadow = true;
      child.receiveShadow = true;
    });
    return clone;
  }, [bodyMaterial, sourceModel]);

  useEffect(() => () => bodyMaterial.dispose(), [bodyMaterial]);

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
      if (disc?.material instanceof MeshStandardMaterial) {
        disc.material.opacity = rotorDiscOpacity(output, state.armed);
      }
    });
  });

  return <group ref={flightGroup}>
    <group
      rotation={flightModelCalibration.sourceRotation}
      scale={flightModelCalibration.sourceUnitScale}
    >
      <primitive object={aircraft} dispose={null} />
    </group>

    <mesh position={[0, 0.17, -0.48]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
      <coneGeometry args={[0.055, 0.16, 3]} />
      <meshStandardMaterial
        color={flightModelCalibration.noseColor}
        emissive={flightModelCalibration.noseColor}
        emissiveIntensity={0.28}
      />
    </mesh>
    <mesh position={[-0.32, 0.16, -0.36]}>
      <sphereGeometry args={[0.022, 16, 12]} />
      <meshStandardMaterial color="#39c984" emissive="#39c984" emissiveIntensity={1.35} />
    </mesh>
    <mesh position={[0.32, 0.16, -0.36]}>
      <sphereGeometry args={[0.022, 16, 12]} />
      <meshStandardMaterial color="#e84b43" emissive="#e84b43" emissiveIntensity={1.35} />
    </mesh>

    {flightModelCalibration.rotorStations.map((position, index) => <group key={index} position={position}>
      <group ref={(node) => { if (node) rotors.current[index] = node; }}>
        <FlightPropeller clockwise={index < 2} />
      </group>
      <mesh
        ref={(node) => { if (node) discs.current[index] = node; }}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[0.21, 40]} />
        <meshStandardMaterial color="#b9d6df" transparent opacity={0} depthWrite={false} roughness={0.2} />
      </mesh>
    </group>)}
  </group>;
}
