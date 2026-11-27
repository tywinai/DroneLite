import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Color, Mesh, MeshStandardMaterial, type Material, type Object3D } from 'three';
import type { ScenePrimitive } from '../model';
import type { EngineeringGhostMode } from './materials';
import { materialColors, motorStations, type Vector3Tuple } from './constants';

const TEACHING_DRONE_GLB_URL = '/models/structure/quadx_teaching_drone.glb';

interface PartProps {
  color: string;
  selected: boolean;
  dimmed: false | 'context' | 'system';
}

interface SavedMaterialProps {
  color: Color;
  emissive: Color;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  map: MeshStandardMaterial['map'];
}

/**
 * Canonical parent group scales defined in backend/src/content/structureCourse.ts and
 * frontend/src/components/assembly/model.ts.
 * Our Blender CAD model is authored in true 1:1 world units with zero non-uniform squashing,
 * so PartRenderer applies inverse scale compensation to preserve exact mechanical geometry.
 */
const CANONICAL_PARENT_SCALES: Record<ScenePrimitive, Vector3Tuple> = {
  frame: [1, 1, 1],
  landing: [1, 1, 1],
  'motor-group': [1, 1, 1],
  'propeller-group': [1, 1, 1],
  'esc-group': [1, 1, 1],
  battery: [0.72, 0.22, 0.38],
  'power-distribution': [0.65, 0.08, 0.65],
  'power-module': [0.28, 0.12, 0.22],
  'flight-controller': [0.42, 0.12, 0.42],
  'vibration-mount': [0.5, 0.18, 0.5],
  'gps-compass': [0.24, 0.22, 0.24],
  receiver: [0.28, 0.1, 0.18],
  'telemetry-radio': [0.28, 0.1, 0.18],
  'payload-camera': [0.34, 0.28, 0.3],
};

const ACTIVE_GHOST_COLOR = new Color('#f4cf76');
const INACTIVE_GHOST_COLOR = new Color('#72b5da');
const SELECTED_EMISSIVE = new Color(materialColors.highlight);

function resolveNodeNames(primitive: ScenePrimitive, stationId?: string): string[] {
  if (primitive === 'motor-group' || primitive === 'propeller-group' || primitive === 'esc-group') {
    const prefix =
      primitive === 'motor-group'
        ? 'Part_motor_'
        : primitive === 'propeller-group'
          ? 'Part_propeller_'
          : 'Part_esc_';
    const ids = stationId ? [stationId] : motorStations.map((station) => station.id);
    return ids.map((id) => `${prefix}${id}`);
  }
  return [`Part_${primitive}`];
}

function cloneWithOwnMaterials(source: Object3D): { root: Object3D; materials: MeshStandardMaterial[] } {
  const root = source.clone(true);
  const materials: MeshStandardMaterial[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const cloneSingle = (mat: Material): Material => {
      if (!(mat instanceof MeshStandardMaterial)) return mat;
      const cloned = mat.clone();
      const saved: SavedMaterialProps = {
        color: cloned.color.clone(),
        emissive: cloned.emissive.clone(),
        emissiveIntensity: cloned.emissiveIntensity,
        opacity: cloned.opacity,
        transparent: cloned.transparent,
        depthWrite: cloned.depthWrite,
        map: cloned.map,
      };
      cloned.userData.__orig = saved;
      materials.push(cloned);
      return cloned;
    };

    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(cloneSingle);
    } else if (obj.material) {
      obj.material = cloneSingle(obj.material);
    }
  });

  return { root, materials };
}

function BlenderPartNode({
  nodeName,
  selected,
  dimmed,
  ghost,
}: {
  nodeName: string;
  selected: boolean;
  dimmed: PartProps['dimmed'];
  ghost: EngineeringGhostMode;
}) {
  const gltf = useGLTF(TEACHING_DRONE_GLB_URL);
  const { invalidate } = useThree();

  const cloned = useMemo(() => {
    const source = gltf.scene.getObjectByName(nodeName);
    if (!source) return null;
    return cloneWithOwnMaterials(source);
  }, [gltf.scene, nodeName]);

  useEffect(() => {
    if (!cloned) return undefined;
    return () => {
      cloned.materials.forEach((mat) => mat.dispose());
    };
  }, [cloned]);

  useEffect(() => {
    if (!cloned) return;
    const isSolid = !ghost && dimmed !== 'system';

    cloned.root.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      obj.castShadow = isSolid;
      obj.receiveShadow = isSolid;
    });

    cloned.materials.forEach((mat) => {
      const orig = mat.userData.__orig as SavedMaterialProps | undefined;
      if (!orig) return;

      const prevTransparent = mat.transparent;
      const prevMap = mat.map;

      if (ghost === 'active') {
        mat.color.copy(ACTIVE_GHOST_COLOR);
        mat.map = null;
        mat.emissive.copy(ACTIVE_GHOST_COLOR);
        mat.emissiveIntensity = 0.44;
        mat.transparent = true;
        mat.opacity = 0.42;
        mat.depthWrite = false;
      } else if (ghost === 'inactive') {
        mat.color.copy(INACTIVE_GHOST_COLOR);
        mat.map = null;
        mat.emissive.copy(INACTIVE_GHOST_COLOR);
        mat.emissiveIntensity = 0.16;
        mat.transparent = true;
        mat.opacity = 0.14;
        mat.depthWrite = false;
      } else if (dimmed === 'system') {
        mat.color.copy(orig.color);
        mat.map = orig.map;
        mat.emissive.copy(orig.emissive);
        mat.emissiveIntensity = orig.emissiveIntensity * 0.25;
        mat.transparent = true;
        mat.opacity = 0.22;
        mat.depthWrite = false;
      } else if (dimmed === 'context') {
        mat.color.copy(orig.color);
        mat.map = orig.map;
        mat.emissive.copy(orig.emissive);
        mat.emissiveIntensity = orig.emissiveIntensity * 0.55;
        mat.transparent = true;
        mat.opacity = 0.68;
        mat.depthWrite = true;
      } else {
        mat.color.copy(orig.color);
        mat.map = orig.map;
        mat.transparent = orig.transparent;
        mat.opacity = orig.opacity;
        mat.depthWrite = orig.depthWrite;
        if (selected) {
          mat.emissive.copy(SELECTED_EMISSIVE);
          mat.emissiveIntensity = Math.max(orig.emissiveIntensity, 0.22);
        } else {
          mat.emissive.copy(orig.emissive);
          mat.emissiveIntensity = orig.emissiveIntensity;
        }
      }

      if (mat.transparent !== prevTransparent || mat.map !== prevMap) {
        mat.needsUpdate = true;
      }
    });

    invalidate();
  }, [cloned, dimmed, ghost, invalidate, selected]);

  if (!cloned) return null;
  return <primitive object={cloned.root} />;
}

export function PartRenderer({
  primitive,
  stationId,
  selected,
  dimmed,
  ghost = false,
}: PartProps & {
  primitive: ScenePrimitive;
  stationId?: string;
  ghost?: EngineeringGhostMode;
  /** Kept for caller compatibility; Blender CAD meshes use smooth beveled silhouettes directly. */
  cleanRender?: boolean;
}) {
  const nodeNames = useMemo(
    () => resolveNodeNames(primitive, stationId),
    [primitive, stationId]
  );
  const [sx, sy, sz] = CANONICAL_PARENT_SCALES[primitive];
  const invScale: Vector3Tuple = [1 / sx, 1 / sy, 1 / sz];

  return (
    <group scale={invScale}>
      {nodeNames.map((nodeName) => (
        <BlenderPartNode
          key={nodeName}
          nodeName={nodeName}
          selected={selected}
          dimmed={dimmed}
          ghost={ghost}
        />
      ))}
    </group>
  );
}

useGLTF.preload(TEACHING_DRONE_GLB_URL);
