import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  getBrushedMetalTextures,
  getCarbonTextures,
  getPcbTextures,
} from '@/components/3d/proceduralTextures';

export type EngineeringMaterialKind = 'carbon' | 'metal' | 'plastic' | 'pcb' | 'rubber' | 'glass';

interface EngineeringMaterialProps {
  color: string;
  kind?: EngineeringMaterialKind;
  dimmed?: false | 'context' | 'system';
  selected?: boolean;
  opacity?: number;
}

export type EngineeringGhostMode = false | 'active' | 'inactive';

const EngineeringRenderContext = createContext<{ ghost: EngineeringGhostMode }>({ ghost: false });

export function EngineeringRenderMode({
  ghost,
  children,
}: {
  ghost: EngineeringGhostMode;
  children: ReactNode;
}) {
  return (
    <EngineeringRenderContext.Provider value={{ ghost }}>
      {children}
    </EngineeringRenderContext.Provider>
  );
}

interface FinishProfile {
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  envMapIntensity: number;
}

const finishes: Record<EngineeringMaterialKind, FinishProfile> = {
  carbon: {
    metalness: 0.24,
    roughness: 0.42,
    clearcoat: 0.42,
    clearcoatRoughness: 0.26,
    envMapIntensity: 1.15,
  },
  metal: {
    metalness: 0.88,
    roughness: 0.24,
    clearcoat: 0.16,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.35,
  },
  plastic: {
    metalness: 0.05,
    roughness: 0.46,
    clearcoat: 0.18,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.9,
  },
  pcb: {
    metalness: 0.18,
    roughness: 0.34,
    clearcoat: 0.48,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.1,
  },
  rubber: {
    metalness: 0.02,
    roughness: 0.88,
    clearcoat: 0,
    clearcoatRoughness: 1,
    envMapIntensity: 0.55,
  },
  glass: {
    metalness: 0.12,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
  },
};

export function EngineeringMaterial({
  color,
  kind = 'plastic',
  dimmed = false,
  selected = false,
  opacity = 1,
}: EngineeringMaterialProps) {
  const { ghost } = useContext(EngineeringRenderContext);
  const dimmedOpacity = dimmed === 'system' ? 0.26 : dimmed === 'context' ? 0.72 : opacity;
  const ghostOpacity = ghost === 'active' ? 0.38 : ghost === 'inactive' ? 0.13 : null;
  const transparent = Boolean(ghost) || Boolean(dimmed) || opacity < 1;
  const effectiveColor = ghost === 'active' ? '#f4cf76' : ghost === 'inactive' ? '#72b5da' : color;
  const finish = finishes[kind];

  const textures = useMemo(() => {
    if (ghost) return null;
    if (kind === 'carbon') return getCarbonTextures(4);
    if (kind === 'metal') return getBrushedMetalTextures(2);
    if (kind === 'pcb') return getPcbTextures(2);
    return null;
  }, [ghost, kind]);

  const bumpScale = kind === 'carbon' ? 0.016 : kind === 'metal' ? 0.006 : kind === 'pcb' ? 0.012 : 0;

  if (transparent) {
    return (
      <meshStandardMaterial
        color={effectiveColor}
        metalness={finish.metalness}
        roughness={finish.roughness}
        envMapIntensity={finish.envMapIntensity}
        emissive={ghost ? effectiveColor : selected ? color : '#000000'}
        emissiveIntensity={
          ghost === 'active' ? 0.44 : ghost === 'inactive' ? 0.15 : selected ? 0.16 : 0
        }
        transparent
        opacity={ghostOpacity ?? Math.min(opacity, dimmedOpacity)}
        depthWrite={false}
        wireframe={false}
      />
    );
  }

  return (
    <meshPhysicalMaterial
      color={effectiveColor}
      map={kind === 'carbon' || kind === 'pcb' ? textures?.map : undefined}
      bumpMap={textures?.bumpMap}
      bumpScale={bumpScale}
      metalness={finish.metalness}
      roughness={finish.roughness}
      clearcoat={finish.clearcoat}
      clearcoatRoughness={finish.clearcoatRoughness}
      envMapIntensity={finish.envMapIntensity}
      emissive={selected ? color : '#000000'}
      emissiveIntensity={selected ? 0.16 : 0}
      wireframe={false}
    />
  );
}
