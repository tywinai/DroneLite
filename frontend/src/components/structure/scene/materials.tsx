import type { ComponentProps } from 'react';

type StandardMaterialProps = ComponentProps<'meshStandardMaterial'>;

interface EngineeringMaterialProps {
  color: string;
  kind?: 'carbon' | 'metal' | 'plastic' | 'pcb' | 'rubber' | 'glass';
  dimmed?: false | 'context' | 'system';
  selected?: boolean;
  opacity?: number;
}

const finishes: Record<NonNullable<EngineeringMaterialProps['kind']>, Pick<StandardMaterialProps, 'metalness' | 'roughness'>> = {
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
  const dimmedOpacity = dimmed === 'system' ? 0.28 : dimmed === 'context' ? 0.74 : opacity;
  const transparent = Boolean(dimmed) || opacity < 1;
  return (
    <meshStandardMaterial
      color={color}
      {...finishes[kind]}
      emissive={selected ? color : '#000000'}
      emissiveIntensity={selected ? 0.26 : 0}
      transparent={transparent}
      opacity={Math.min(opacity, dimmedOpacity)}
      depthWrite={!transparent}
    />
  );
}
