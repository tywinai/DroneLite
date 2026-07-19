import { createContext, useContext, type ComponentProps, type ReactNode } from 'react';

type StandardMaterialProps = ComponentProps<'meshStandardMaterial'>;

interface EngineeringMaterialProps {
  color: string;
  kind?: 'carbon' | 'metal' | 'plastic' | 'pcb' | 'rubber' | 'glass';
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

const finishes: Record<
  NonNullable<EngineeringMaterialProps['kind']>,
  Pick<StandardMaterialProps, 'metalness' | 'roughness'>
> = {
  carbon: { metalness: 0.28, roughness: 0.52 },
  metal: { metalness: 0.82, roughness: 0.27 },
  plastic: { metalness: 0.06, roughness: 0.68 },
  pcb: { metalness: 0.12, roughness: 0.48 },
  rubber: { metalness: 0, roughness: 0.92 },
  glass: { metalness: 0.18, roughness: 0.16 },
};

export function EngineeringMaterial({
  color,
  kind = 'plastic',
  dimmed = false,
  selected = false,
  opacity = 1,
}: EngineeringMaterialProps) {
  const { ghost } = useContext(EngineeringRenderContext);
  const dimmedOpacity = dimmed === 'system' ? 0.28 : dimmed === 'context' ? 0.74 : opacity;
  const ghostOpacity = ghost === 'active' ? 0.36 : ghost === 'inactive' ? 0.12 : null;
  const transparent = Boolean(ghost) || Boolean(dimmed) || opacity < 1;
  const effectiveColor = ghost === 'active' ? '#f4cf76' : ghost === 'inactive' ? '#72b5da' : color;
  return (
    <meshStandardMaterial
      color={effectiveColor}
      {...finishes[kind]}
      emissive={ghost ? effectiveColor : selected ? color : '#000000'}
      emissiveIntensity={
        ghost === 'active' ? 0.42 : ghost === 'inactive' ? 0.14 : selected ? 0.16 : 0
      }
      flatShading={kind === 'metal'}
      transparent={transparent}
      opacity={ghostOpacity ?? Math.min(opacity, dimmedOpacity)}
      depthWrite={!transparent}
      wireframe={ghost === 'inactive'}
    />
  );
}
