import { useMemo } from 'react';
import { Html, useGLTF } from '@react-three/drei';
import { Mesh } from 'three';
import { WORKBENCH_GLB_URL, WORKBENCH_SURFACE_Y } from './workbenchLayout';

/**
 * Blender 5.3 sculpted laboratory assembly workbench:
 * - Laminated birch/oak butcher-block tabletop with brushed aluminum T-slot rail & rear AC outlets
 * - Central metric-grid ESD anti-static assembly mat & 4 silicone jig pads ("装调区")
 * - Left CNC aluminum + recessed EVA foam parts organizer tray ("待装零件盘")
 * - Right avionics foam pad, translucent M3 fastener box, digital caliper, tweezers & magnetic screw dish
 */
export function WorkbenchEnvironment() {
  const gltf = useGLTF(WORKBENCH_GLB_URL);

  const deskScene = useMemo(() => {
    const source = gltf.scene.getObjectByName('Workbench_Desk');
    if (!source) return null;
    const cloned = source.clone(true);
    cloned.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      obj.receiveShadow = true;
      obj.castShadow = true;
    });
    return cloned;
  }, [gltf.scene]);

  return (
    <group raycast={() => null}>
      {deskScene ? <primitive object={deskScene} /> : null}

      <Html
        position={[0, WORKBENCH_SURFACE_Y + 0.04, 2.26]}
        center
        distanceFactor={11}
        style={{ pointerEvents: 'none' }}
      >
        <span
          style={{
            padding: '2px 8px',
            borderRadius: 4,
            background: 'rgba(10, 32, 42, 0.78)',
            border: '1px solid rgba(112, 209, 185, 0.4)',
            color: '#a8e6dc',
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.08em',
            whiteSpace: 'nowrap',
          }}
        >
          装调区 · ASSEMBLY JIG
        </span>
      </Html>

      <Html
        position={[-4.55, WORKBENCH_SURFACE_Y + 0.09, 2.58]}
        center
        distanceFactor={11}
        style={{ pointerEvents: 'none' }}
      >
        <span
          style={{
            padding: '2px 8px',
            borderRadius: 4,
            background: 'rgba(10, 26, 36, 0.84)',
            border: '1px solid rgba(244, 207, 118, 0.5)',
            color: '#f4cf76',
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.06em',
            whiteSpace: 'nowrap',
          }}
        >
          待装零件盘 · 拖拽组件推入装调区
        </span>
      </Html>

      <Html
        position={[4.25, WORKBENCH_SURFACE_Y + 0.09, 2.68]}
        center
        distanceFactor={11}
        style={{ pointerEvents: 'none' }}
      >
        <span
          style={{
            padding: '2px 8px',
            borderRadius: 4,
            background: 'rgba(10, 26, 36, 0.8)',
            border: '1px solid rgba(194, 219, 232, 0.34)',
            color: '#cfe2ec',
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.06em',
            whiteSpace: 'nowrap',
          }}
        >
          工具与航电区 · TOOLS & AVIONICS
        </span>
      </Html>
    </group>
  );
}

useGLTF.preload(WORKBENCH_GLB_URL);
