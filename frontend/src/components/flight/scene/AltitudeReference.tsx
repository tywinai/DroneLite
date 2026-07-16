import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import { DoubleSide } from 'three';
import type { FlightCameraMode, Vector3Tuple } from '../model';
import { createAltitudeTicks, getAltitudeScaleHeight, normalizeVisualAltitude } from './altitudeConfig';

interface AltitudeReferenceProps {
  aircraftPosition: Vector3Tuple;
  targetAltitude: number;
  cameraMode: FlightCameraMode;
}

const labelStyle = {
  padding: '2px 5px',
  border: '1px solid rgba(221, 238, 244, 0.42)',
  borderRadius: '4px',
  background: 'rgba(8, 28, 40, 0.86)',
  color: '#f3f8fa',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '10px',
  lineHeight: 1.2,
  pointerEvents: 'none' as const,
  whiteSpace: 'nowrap' as const,
};

export function AltitudeReference({ aircraftPosition, targetAltitude, cameraMode }: AltitudeReferenceProps) {
  const ticks = useMemo(() => createAltitudeTicks(targetAltitude), [targetAltitude]);
  const scaleHeight = getAltitudeScaleHeight(targetAltitude);
  const altitude = normalizeVisualAltitude(aircraftPosition[1]);
  const [x, , z] = aircraftPosition;

  return <>
    {cameraMode !== 'down' ? <group position={[1.85, 0, -1.7]}>
      <mesh position={[0, scaleHeight / 2, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.035, scaleHeight, 12]} />
        <meshStandardMaterial color="#d7e1e4" metalness={0.55} roughness={0.35} />
      </mesh>
      {ticks.map((tick) => {
        const isTarget = Math.abs(tick - targetAltitude) < 0.001;
        return <group key={tick} position={[0, tick, 0]}>
          <mesh position={[-(isTarget ? 0.22 : 0.13), 0, 0]}>
            <boxGeometry args={[isTarget ? 0.48 : 0.3, 0.025, 0.035]} />
            <meshBasicMaterial color={isTarget ? '#71d1f0' : '#f1f5f5'} />
          </mesh>
          <Html center position={[-0.54, tick === 0 ? 0.08 : 0, 0]} style={labelStyle}>
            {tick.toFixed(tick % 1 === 0 ? 0 : 1)} m{isTarget ? ' 目标' : ''}
          </Html>
        </group>;
      })}
    </group> : null}

    <group position={[x, 0, z]}>
      <Line
        points={[[0, 0.035, 0], [0, Math.max(0.04, altitude), 0]]}
        color="#f4ca55"
        lineWidth={1.5}
        dashed
        dashSize={0.12}
        gapSize={0.08}
        transparent
        opacity={0.9}
        raycast={() => null}
      />
      <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.16, 0.22, 40]} />
        <meshBasicMaterial color="#f4ca55" transparent opacity={0.88} side={DoubleSide} />
      </mesh>
      <Html center position={[0.31, Math.max(0.24, altitude), 0]} style={labelStyle}>
        {altitude.toFixed(2)} m
      </Html>
    </group>
  </>;
}
