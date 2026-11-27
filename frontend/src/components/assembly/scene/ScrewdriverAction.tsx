import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, Group, Mesh, TorusGeometry } from 'three';
import { WORKBENCH_GLB_URL } from './workbenchLayout';

export interface ScrewdriverActionProps {
  /** World-space position where the fastener sits. */
  position: [number, number, number] | null;
  /** Unique key per installation event to restart the animation cleanly. */
  triggerKey: string | null;
}

/**
 * Blender-sculpted vented CNC Hex Screwdriver with dual red rotating torque arrows —
 * descends onto newly assembled parts, spins 720° to tighten M3 fasteners, then retracts.
 */
export function ScrewdriverAction({ position, triggerKey }: ScrewdriverActionProps) {
  const gltf = useGLTF(WORKBENCH_GLB_URL);
  const rootRef = useRef<Group>(null);
  const driverRef = useRef<Group>(null);
  const arrowsRef = useRef<Group>(null);
  const elapsedRef = useRef(0);
  const lastKeyRef = useRef<string | null>(null);

  const driverMesh = useMemo(() => {
    const source = gltf.scene.getObjectByName('Tool_HexDriver');
    if (!source) return null;
    const cloned = source.clone(true);
    cloned.traverse((obj) => {
      if (obj instanceof Mesh) {
        obj.castShadow = true;
      }
    });
    return cloned;
  }, [gltf.scene]);

  // Curved arc geometry for the two red rotation arrows
  const arcGeo = useMemo(() => new TorusGeometry(0.42, 0.026, 10, 28, Math.PI * 0.68), []);

  useEffect(() => () => arcGeo.dispose(), [arcGeo]);

  useFrame((_, delta) => {
    if (triggerKey !== lastKeyRef.current) {
      lastKeyRef.current = triggerKey;
      elapsedRef.current = 0;
    }
    if (!rootRef.current || !driverRef.current || !arrowsRef.current) return;
    if (!position || !triggerKey) {
      rootRef.current.visible = false;
      return;
    }

    elapsedRef.current += delta;
    const t = elapsedRef.current;
    const totalDuration = 1.25;

    if (t >= totalDuration) {
      rootRef.current.visible = false;
      return;
    }

    rootRef.current.visible = true;
    rootRef.current.position.set(position[0], position[1], position[2]);

    // Phase 1 (0..0.22s): descend cleanly onto bolt
    // Phase 2 (0.22..0.95s): spin 720° tightening with red torque arrows pulsing
    // Phase 3 (0.95..1.25s): smoothly retract upward
    let liftY = 0;
    let spinY = 0;
    let arrowScale = 0;

    if (t < 0.22) {
      const p = t / 0.22;
      const ease = 1 - (1 - p) ** 3;
      liftY = (1 - ease) * 0.95;
      arrowScale = ease;
    } else if (t < 0.95) {
      const p = (t - 0.22) / 0.73;
      liftY = (1 - p) * 0.04;
      spinY = -p * Math.PI * 4.5;
      arrowScale = 1 + Math.sin(p * Math.PI * 4) * 0.06;
    } else {
      const p = (t - 0.95) / 0.3;
      const ease = p * p;
      liftY = ease * 1.15;
      spinY = -Math.PI * 4.5 - p * 0.6;
      arrowScale = Math.max(0.001, 1 - ease);
    }

    driverRef.current.position.y = liftY;
    driverRef.current.rotation.y = spinY;
    arrowsRef.current.position.y = liftY + 0.84;
    arrowsRef.current.rotation.y = -t * 3.8;
    arrowsRef.current.scale.setScalar(arrowScale);
  });

  return (
    <group ref={rootRef} visible={false} raycast={() => null}>
      {/* Blender-sculpted vented CNC Hex Driver */}
      <group ref={driverRef}>
        {driverMesh ? <primitive object={driverMesh} /> : null}
      </group>

      {/* Dual Red Curved Tightening Arrows */}
      <group ref={arrowsRef}>
        {[0, Math.PI].map((rotY) => (
          <group key={rotY} rotation={[0, rotY, 0]}>
            <mesh geometry={arcGeo} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial
                color="#e53935"
                emissive="#c62828"
                emissiveIntensity={0.65}
                roughness={0.32}
                side={DoubleSide}
              />
            </mesh>
            <mesh
              position={[Math.cos(Math.PI * 0.68) * 0.42, 0, Math.sin(Math.PI * 0.68) * 0.42]}
              rotation={[0, -Math.PI * 0.68, Math.PI / 2]}
            >
              <coneGeometry args={[0.078, 0.19, 12]} />
              <meshStandardMaterial
                color="#f44336"
                emissive="#d32f2f"
                emissiveIntensity={0.7}
                roughness={0.3}
              />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
