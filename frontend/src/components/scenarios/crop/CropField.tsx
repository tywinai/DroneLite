import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { InstancedMesh, ShaderMaterial } from 'three';
import { DataTexture, FloatType, Matrix4, RedFormat, Vector3 } from 'three';
import {
  DOSE_MISSED_RATIO,
  DOSE_OK_RATIO,
  DOSE_OVER_RATIO,
  DOSE_UNTREATED_RATIO,
  FIELD,
  FIELD_DEPTH_METERS,
  FIELD_WIDTH_METERS,
  GRID_COLUMNS,
  GRID_ROWS,
  OBSTACLES,
  PLOT_COLUMNS,
  PLOT_ROWS,
  REFILL_POINT,
  TARGET_DOSE_ML_PER_SQUARE_METER,
} from './params';

const PLANT_ROWS_PER_PLOT = 4;
const PLANT_INSTANCE_COUNT = PLOT_COLUMNS * PLOT_ROWS * PLANT_ROWS_PER_PLOT;

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform sampler2D doseMap;
  uniform float visible;
  varying vec2 vUv;

  vec3 doseColor(float ratio) {
    if (ratio < ${DOSE_UNTREATED_RATIO.toFixed(3)}) return vec3(0.25, 0.39, 0.20);
    if (ratio < ${DOSE_MISSED_RATIO.toFixed(3)}) return vec3(0.78, 0.32, 0.24);
    if (ratio < ${DOSE_OK_RATIO.toFixed(3)}) return vec3(0.91, 0.67, 0.20);
    if (ratio < ${DOSE_OVER_RATIO.toFixed(3)}) return vec3(0.15, 0.63, 0.38);
    return vec3(0.45, 0.22, 0.67);
  }

  void main() {
    float ratio = texture2D(doseMap, vec2(vUv.x, 1.0 - vUv.y)).r;
    vec3 base = vec3(0.31, 0.49, 0.23);
    vec3 color = mix(base, doseColor(ratio), visible * 0.78);
    gl_FragColor = vec4(color, 1.0);
  }
`;

export interface CropFieldProps {
  doseGrid: Float32Array;
  showHeatmap: boolean;
}

export function CropField({ doseGrid, showHeatmap }: CropFieldProps) {
  const plantsRef = useRef<InstancedMesh>(null);
  const materialRef = useRef<ShaderMaterial>(null);
  const normalizedDose = useMemo(() => new Float32Array(GRID_COLUMNS * GRID_ROWS), []);
  const doseTexture = useMemo(() => {
    const texture = new DataTexture(normalizedDose, GRID_COLUMNS, GRID_ROWS, RedFormat, FloatType);
    texture.needsUpdate = true;
    return texture;
  }, [normalizedDose]);

  useLayoutEffect(() => {
    const mesh = plantsRef.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    const position = new Vector3();
    let index = 0;
    const plotWidth = FIELD_WIDTH_METERS / PLOT_COLUMNS;
    const plotDepth = FIELD_DEPTH_METERS / PLOT_ROWS;
    for (let row = 0; row < PLOT_ROWS; row += 1) {
      for (let column = 0; column < PLOT_COLUMNS; column += 1) {
        for (let cropRow = 0; cropRow < PLANT_ROWS_PER_PLOT; cropRow += 1) {
          position.set(
            FIELD.minX + column * plotWidth + plotWidth / 2,
            0.11,
            FIELD.minZ + row * plotDepth + ((cropRow + 0.5) / PLANT_ROWS_PER_PLOT) * plotDepth
          );
          matrix.makeTranslation(position.x, position.y, position.z);
          mesh.setMatrixAt(index, matrix);
          index += 1;
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(() => {
    const count = Math.min(normalizedDose.length, doseGrid.length);
    for (let index = 0; index < count; index += 1) {
      normalizedDose[index] = Math.min(2, doseGrid[index] / TARGET_DOSE_ML_PER_SQUARE_METER);
    }
    normalizedDose.fill(0, count);
    doseTexture.needsUpdate = true;
  }, [doseGrid, doseTexture, normalizedDose]);

  useEffect(() => {
    if (materialRef.current) materialRef.current.uniforms.visible.value = showHeatmap ? 1 : 0;
  }, [showHeatmap]);

  useEffect(() => () => doseTexture.dispose(), [doseTexture]);

  const plotWidth = FIELD_WIDTH_METERS / PLOT_COLUMNS;
  const plotDepth = FIELD_DEPTH_METERS / PLOT_ROWS;

  return (
    <group>
      <mesh position={[0, -0.16, 1.2]} receiveShadow>
        <boxGeometry args={[48, 0.25, 28]} />
        <meshStandardMaterial color="#816b48" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[FIELD_WIDTH_METERS, FIELD_DEPTH_METERS, 1, 1]} />
        <shaderMaterial
          ref={materialRef}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={{ doseMap: { value: doseTexture }, visible: { value: showHeatmap ? 1 : 0 } }}
        />
      </mesh>

      <instancedMesh
        ref={plantsRef}
        args={[undefined, undefined, PLANT_INSTANCE_COUNT]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[plotWidth * 0.88, 0.2, 0.08]} />
        <meshStandardMaterial color="#3f762f" roughness={0.92} />
      </instancedMesh>

      {Array.from({ length: PLOT_COLUMNS - 1 }, (_, index) => {
        const x = FIELD.minX + (index + 1) * plotWidth;
        return (
          <mesh key={`plot-x-${x}`} position={[x, 0.025, 0]}>
            <boxGeometry args={[0.045, 0.045, FIELD_DEPTH_METERS]} />
            <meshStandardMaterial color="#bfaa72" transparent opacity={0.62} />
          </mesh>
        );
      })}
      {Array.from({ length: PLOT_ROWS - 1 }, (_, index) => {
        const z = FIELD.minZ + (index + 1) * plotDepth;
        return (
          <mesh key={`plot-z-${z}`} position={[0, 0.025, z]}>
            <boxGeometry args={[FIELD_WIDTH_METERS, 0.045, 0.045]} />
            <meshStandardMaterial color="#bfaa72" transparent opacity={0.62} />
          </mesh>
        );
      })}

      <mesh position={[0, 0.01, 11.4]} receiveShadow>
        <boxGeometry args={[44, 0.12, 2.6]} />
        <meshStandardMaterial color="#b89a66" roughness={1} />
      </mesh>
      <mesh position={[0, 0.035, FIELD.minZ - 0.4]}>
        <boxGeometry args={[41, 0.16, 0.8]} />
        <meshStandardMaterial color="#92794e" />
      </mesh>
      <mesh position={[FIELD.minX - 0.4, 0.035, 0]}>
        <boxGeometry args={[0.8, 0.16, 21.6]} />
        <meshStandardMaterial color="#92794e" />
      </mesh>
      <mesh position={[FIELD.maxX + 0.4, 0.035, 0]}>
        <boxGeometry args={[0.8, 0.16, 21.6]} />
        <meshStandardMaterial color="#92794e" />
      </mesh>

      <mesh position={[0, 0.055, 0]}>
        <boxGeometry args={[FIELD_WIDTH_METERS + 0.5, 0.05, FIELD_DEPTH_METERS + 0.5]} />
        <meshBasicMaterial color="#f0ad28" wireframe transparent opacity={0.8} />
      </mesh>

      <group position={[REFILL_POINT.x, 0.07, REFILL_POINT.z]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 1.03, 36]} />
          <meshBasicMaterial color="#2c7be5" />
        </mesh>
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.18, 24]} />
          <meshBasicMaterial color="#f4f8ff" />
        </mesh>
      </group>

      {OBSTACLES.map((obstacle, index) => (
        <group key={`${obstacle.x}-${obstacle.z}`} position={[obstacle.x, 0, obstacle.z]}>
          <mesh position={[0, 0.75, 0]} castShadow>
            <cylinderGeometry args={[0.36 + index * 0.05, 0.5, 1.5, 14]} />
            <meshStandardMaterial color={index === 0 ? '#75634f' : '#4e666b'} roughness={0.8} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.065, 0]}>
            <ringGeometry args={[obstacle.radius - 0.06, obstacle.radius, 48]} />
            <meshBasicMaterial color="#e74b3c" transparent opacity={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
