import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import type { BufferGeometry, InstancedMesh, ShaderMaterial, Texture } from 'three';
import {
  Color,
  DataTexture,
  DoubleSide,
  FloatType,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  RedFormat,
} from 'three';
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
  TARGET_DOSE_ML_PER_SQUARE_METER,
} from './params';

const CROP_ENV_GLB_URL = '/models/crop/crop_environment.glb';
const CROP_PLANT_GLB_URL = '/models/crop/crop_plant.glb';

const PLANT_ROWS_PER_PLOT = 4;
const PLANTS_PER_ROW = 12;
const PLANT_INSTANCE_COUNT = PLOT_COLUMNS * PLOT_ROWS * PLANT_ROWS_PER_PLOT * PLANTS_PER_ROW;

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
    if (ratio < ${DOSE_UNTREATED_RATIO.toFixed(3)}) return vec3(0.24, 0.37, 0.19);
    if (ratio < ${DOSE_MISSED_RATIO.toFixed(3)}) return vec3(0.78, 0.32, 0.24);
    if (ratio < ${DOSE_OK_RATIO.toFixed(3)}) return vec3(0.91, 0.67, 0.20);
    if (ratio < ${DOSE_OVER_RATIO.toFixed(3)}) return vec3(0.15, 0.63, 0.38);
    return vec3(0.45, 0.22, 0.67);
  }

  void main() {
    float ratio = texture2D(doseMap, vec2(vUv.x, 1.0 - vUv.y)).r;
    float furrow = sin(vUv.y * 200.0) * 0.025;
    float moisture = sin(vUv.x * 45.0 + vUv.y * 22.0) * 0.015;
    vec3 base = vec3(0.24 + furrow + moisture, 0.34 + furrow * 0.8, 0.17 + furrow * 0.4);
    vec3 color = mix(base, doseColor(ratio), visible * 0.76);
    gl_FragColor = vec4(color, 1.0);
  }
`;

function tuneOrganicEnvironmentMaterial(material: MeshStandardMaterial) {
  const name = material.name ?? '';
  // Alpha-cutout botanical tree leaf cards: crisp leafy silhouettes, dappled shadows, zero plastic glare
  if (name.startsWith('Env_FoliageCards')) {
    material.alphaTest = 0.42;
    material.transparent = false;
    material.depthWrite = true;
    material.side = DoubleSide;
    material.roughness = 0.96;
    material.metalness = 0.0;
    material.envMapIntensity = 0.28;
    // Subtle warm backlit chlorophyll subsurface feel so inner crown shadows never look dead black
    material.emissive.set('#1c3612');
    material.emissiveIntensity = 0.22;
    material.needsUpdate = true;
    return;
  }

  // Natural velvety matte finish for meadow, soil, berms, road, and tree bark (eliminates glossy plastic sheen)
  if (
    name.startsWith('Env_Meadow') ||
    name.startsWith('Env_GrassBerm') ||
    name.startsWith('Env_Soil') ||
    name.startsWith('Env_Road') ||
    name.startsWith('Env_Bark') ||
    name.startsWith('Barn_Stucco') ||
    name.startsWith('Barn_Timber') ||
    name.startsWith('Tent_Fabric')
  ) {
    material.roughness = 0.98;
    material.metalness = 0.0;
    material.envMapIntensity = 0.2;
    material.needsUpdate = true;
  }
}

export interface CropFieldProps {
  doseGrid: Float32Array;
  showHeatmap: boolean;
}

export function CropField({ doseGrid, showHeatmap }: CropFieldProps) {
  const plantsRef = useRef<InstancedMesh>(null);
  const materialRef = useRef<ShaderMaterial>(null);
  const windTime = useRef({ value: 0 });
  const envGltf = useGLTF(CROP_ENV_GLB_URL);
  const plantGltf = useGLTF(CROP_PLANT_GLB_URL);

  const envScene = useMemo(() => {
    const clone = envGltf.scene.clone(true);
    clone.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const isGround =
        child.name.includes('Terrain') ||
        child.name.includes('Soil_Apron') ||
        child.name.includes('Farm_Access_Road') ||
        child.name.includes('Canal_Water') ||
        child.name.includes('Canal_Bed');
      child.castShadow = !isGround;
      child.receiveShadow = true;

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      const tuned = mats.map((mat) => {
        if (!(mat instanceof MeshStandardMaterial)) return mat;
        const copy = mat.clone();
        tuneOrganicEnvironmentMaterial(copy);
        return copy;
      });
      child.material = Array.isArray(child.material) ? tuned : tuned[0];
    });
    return clone;
  }, [envGltf.scene]);

  useEffect(() => {
    return () => {
      envScene.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => m?.dispose?.());
      });
    };
  }, [envScene]);

  const { plantGeometry, plantTexture } = useMemo<{
    plantGeometry?: BufferGeometry;
    plantTexture?: Texture | null;
  }>(() => {
    let foundGeo: BufferGeometry | undefined;
    let foundTex: Texture | null = null;
    plantGltf.scene.traverse((child) => {
      if (!foundGeo && child instanceof Mesh && child.geometry) {
        foundGeo = child.geometry;
        const mat = Array.isArray(child.material) ? child.material[0] : child.material;
        if (mat instanceof MeshStandardMaterial) {
          foundTex = mat.map;
        }
      }
    });
    return { plantGeometry: foundGeo, plantTexture: foundTex };
  }, [plantGltf.scene]);

  // Matte botanical crop material with leaf-vein/ear map, low envMapIntensity & gentle GPU wind sway
  const plantMaterial = useMemo(() => {
    const mat = new MeshStandardMaterial({
      color: '#ffffff',
      map: plantTexture ?? null,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.22,
      emissive: new Color('#162a0d'),
      emissiveIntensity: 0.14,
      side: DoubleSide,
    });
    const timeUniform = windTime.current;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 instWorld = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            float swayPhase = uWindTime * 1.85 + instWorld.x * 0.42 + instWorld.z * 0.31;
            float tipFactor = clamp(position.y * 2.4, 0.0, 1.0);
            float bend = tipFactor * tipFactor * 0.055;
            transformed.x += sin(swayPhase) * bend;
            transformed.z += cos(swayPhase * 0.8) * bend * 0.65;
          #endif`
        );
    };
    mat.customProgramCacheKey = () => 'crop-foliage-wind-v1';
    return mat;
  }, [plantTexture]);

  useEffect(() => () => plantMaterial.dispose(), [plantMaterial]);

  useFrame((_, delta) => {
    windTime.current.value += delta;
  });

  const normalizedDose = useMemo(() => new Float32Array(GRID_COLUMNS * GRID_ROWS), []);
  const doseTexture = useMemo(() => {
    const texture = new DataTexture(normalizedDose, GRID_COLUMNS, GRID_ROWS, RedFormat, FloatType);
    texture.needsUpdate = true;
    return texture;
  }, [normalizedDose]);

  useLayoutEffect(() => {
    const mesh = plantsRef.current;
    if (!mesh) return;
    const dummy = new Object3D();
    const color = new Color();
    let index = 0;
    const plotWidth = FIELD_WIDTH_METERS / PLOT_COLUMNS;
    const plotDepth = FIELD_DEPTH_METERS / PLOT_ROWS;
    const stepX = (plotWidth * 0.9) / PLANTS_PER_ROW;

    for (let row = 0; row < PLOT_ROWS; row += 1) {
      for (let column = 0; column < PLOT_COLUMNS; column += 1) {
        for (let cropRow = 0; cropRow < PLANT_ROWS_PER_PLOT; cropRow += 1) {
          for (let plant = 0; plant < PLANTS_PER_ROW; plant += 1) {
            const seed = (index * 73 + row * 19 + column * 31) % 100;
            const x =
              FIELD.minX +
              column * plotWidth +
              plotWidth * 0.05 +
              (plant + 0.5) * stepX +
              ((seed % 7) - 3) * 0.015;
            const z =
              FIELD.minZ +
              row * plotDepth +
              ((cropRow + 0.5) / PLANT_ROWS_PER_PLOT) * plotDepth +
              (((seed * 3) % 7) - 3) * 0.018;
            const heightScale = 0.88 + (seed % 34) * 0.012;
            const widthScale = 0.88 + ((seed * 5) % 28) * 0.01;

            dummy.position.set(x, 0.01, z);
            dummy.rotation.set(0, (seed / 100) * Math.PI * 2, 0);
            dummy.scale.set(widthScale, heightScale, widthScale);
            dummy.updateMatrix();
            mesh.setMatrixAt(index, dummy.matrix);

            // Subtle natural sunlit-to-deep chlorophyll modulation over the leaf-vein texture
            color.setHSL(
              0.24 + (seed % 11) * 0.005,
              0.22 + (seed % 8) * 0.015,
              0.74 + (seed % 10) * 0.018
            );
            mesh.setColorAt(index, color);
            index += 1;
          }
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [plantGeometry]);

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
      {/* Blender-authored agricultural world with matte botanical foliage & terrain tuning */}
      <primitive object={envScene} dispose={null} />

      {/* Real-time dose deposition heatmap field plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <planeGeometry args={[FIELD_WIDTH_METERS, FIELD_DEPTH_METERS, 1, 1]} />
        <shaderMaterial
          ref={materialRef}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={{ doseMap: { value: doseTexture }, visible: { value: showHeatmap ? 1 : 0 } }}
        />
      </mesh>

      {/* 3,840 Blender-sculpted arched crop clumps with leaf veins, grain ears & live wind sway */}
      {plantGeometry ? (
        <instancedMesh
          ref={plantsRef}
          args={[plantGeometry, plantMaterial, PLANT_INSTANCE_COUNT]}
          castShadow
          receiveShadow
        />
      ) : null}

      {/* Earthen plot divider footpath ridges */}
      {Array.from({ length: PLOT_COLUMNS - 1 }, (_, index) => {
        const x = FIELD.minX + (index + 1) * plotWidth;
        return (
          <mesh key={`plot-x-${x}`} position={[x, 0.025, 0]} receiveShadow>
            <boxGeometry args={[0.08, 0.04, FIELD_DEPTH_METERS]} />
            <meshStandardMaterial
              color="#9a8354"
              roughness={0.98}
              metalness={0}
              envMapIntensity={0.2}
              transparent
              opacity={0.76}
            />
          </mesh>
        );
      })}
      {Array.from({ length: PLOT_ROWS - 1 }, (_, index) => {
        const z = FIELD.minZ + (index + 1) * plotDepth;
        return (
          <mesh key={`plot-z-${z}`} position={[0, 0.025, z]} receiveShadow>
            <boxGeometry args={[FIELD_WIDTH_METERS, 0.04, 0.08]} />
            <meshStandardMaterial
              color="#9a8354"
              roughness={0.98}
              metalness={0}
              envMapIntensity={0.2}
              transparent
              opacity={0.76}
            />
          </mesh>
        );
      })}

      {/* Ground obstacle safety exclusion rings aligned to OBSTACLES */}
      {OBSTACLES.map((obstacle) => (
        <mesh
          key={`obs-ring-${obstacle.x}-${obstacle.z}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[obstacle.x, 0.068, obstacle.z]}
        >
          <ringGeometry args={[obstacle.radius - 0.08, obstacle.radius, 56]} />
          <meshBasicMaterial color="#e74b3c" transparent opacity={0.82} />
        </mesh>
      ))}
    </group>
  );
}

useGLTF.preload(CROP_ENV_GLB_URL);
useGLTF.preload(CROP_PLANT_GLB_URL);
