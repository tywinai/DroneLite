import { useEffect, useMemo, useRef, useState } from 'react';
import { Html, Line } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { DoubleSide, Group, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { escStations, motorStations } from '@/components/structure/scene/constants';
import { PartRenderer } from '@/components/structure/scene/parts';
import { type AssemblyRenderItem, type Vector3Tuple } from '../model';
import { getSlotWorldPosition, WORKBENCH_SURFACE_Y } from './workbenchLayout';

const TRAY_BASE_Y = WORKBENCH_SURFACE_Y + 0.085;

interface TraySlotLayout {
  position: Vector3Tuple;
  trayScale: number;
  /** Offset applied inside the scaled part so the mesh sits centered on the pocket. */
  centerOffset: Vector3Tuple;
  shortLabel: string;
}

function getTrayLayout(item: AssemblyRenderItem): TraySlotLayout {
  const slot = item.target.slotId;

  if (slot === 'frame') {
    return {
      position: [-4.55, TRAY_BASE_Y + 0.12, -1.62],
      trayScale: 0.42,
      centerOffset: [0, 0.25, 0],
      shortLabel: '机架套件',
    };
  }
  if (slot === 'pdb') {
    return {
      position: [-5.18, TRAY_BASE_Y + 0.04, -0.25],
      trayScale: 0.92,
      centerOffset: [0, 0.05, 0],
      shortLabel: '配电板 PDB',
    };
  }
  if (slot === 'controller') {
    return {
      position: [-3.82, TRAY_BASE_Y + 0.05, -0.25],
      trayScale: 1.02,
      centerOffset: [0, 0.04, 0],
      shortLabel: '飞控 / 减震座',
    };
  }
  if (item.scene.primitive === 'motor-group' && item.target.stationId) {
    const idx = ['M1', 'M2', 'M3', 'M4'].indexOf(item.target.stationId);
    const st = motorStations.find((s) => s.id === item.target.stationId);
    return {
      position: [-5.56 + idx * 0.67, TRAY_BASE_Y + 0.06, 0.88],
      trayScale: 0.56,
      centerOffset: st ? [-st.position[0], -0.04, -st.position[2]] : [0, 0, 0],
      shortLabel: `${item.target.stationId} 电机`,
    };
  }
  if (item.scene.primitive === 'esc-group' && item.target.stationId) {
    const idx = ['M1', 'M2', 'M3', 'M4'].indexOf(item.target.stationId);
    const st = escStations.find((s) => s.id === item.target.stationId);
    return {
      position: [-5.56 + idx * 0.67, TRAY_BASE_Y + 0.04, 1.88],
      trayScale: 0.84,
      centerOffset: st ? [-st.position[0], -0.06, -st.position[2]] : [0, 0, 0],
      shortLabel: `${item.target.stationId} 电调`,
    };
  }
  if (slot === 'power') {
    return {
      position: [3.55, TRAY_BASE_Y + 0.05, 0.52],
      trayScale: 1.1,
      centerOffset: [0.12, 0.0, 0],
      shortLabel: '电源模块',
    };
  }
  if (slot === 'receiver') {
    return {
      position: [4.25, TRAY_BASE_Y + 0.05, 0.52],
      trayScale: 1.1,
      centerOffset: [-0.15, 0.05, 0],
      shortLabel: '遥控接收机',
    };
  }
  // GPS / Compass mast standing upright on right avionics tray
  return {
    position: [4.95, TRAY_BASE_Y + 0.03, 0.28],
    trayScale: 0.88,
    centerOffset: [0, 0.59, 0.16],
    shortLabel: 'GPS / 指南针',
  };
}

interface ActiveDragFeedback {
  partPos: Vector3Tuple;
  targetPos: Vector3Tuple;
  targetLabel: string;
  valid: boolean;
}

function DraggableTrayPart({
  item,
  layout,
  allPending,
  currentStepId,
  selectedPartId,
  exploded,
  onDragChange,
  onSelectPart,
  onAttemptInstall,
  onDragFeedback,
}: {
  item: AssemblyRenderItem;
  layout: TraySlotLayout;
  allPending: AssemblyRenderItem[];
  currentStepId: string | null;
  selectedPartId: string | null;
  exploded: boolean;
  onDragChange: (dragging: boolean) => void;
  onSelectPart?: (partId: string) => void;
  onAttemptInstall?: (partId: string, slotId: string) => void;
  onDragFeedback: (feedback: ActiveDragFeedback | null) => void;
}) {
  const { camera, gl } = useThree();
  const groupRef = useRef<Group>(null);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const draggingRef = useRef(false);
  const pointerDownPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const currentPosRef = useRef(new Vector3(...layout.position));
  const desiredPosRef = useRef(new Vector3(...layout.position));
  const currentScaleRef = useRef(layout.trayScale);
  const nearestTargetRef = useRef<{ item: AssemblyRenderItem; pos: Vector3Tuple; dist: number } | null>(
    null
  );

  const raycaster = useMemo(() => new Raycaster(), []);
  const pointerNdc = useMemo(() => new Vector2(), []);
  const dragPlane = useMemo(() => new Plane(new Vector3(0, 1, 0), 0), []);
  const hitPoint = useMemo(() => new Vector3(), []);

  const isRecommended = item.scene.stepId === currentStepId;
  const isSelected = selectedPartId === item.scene.partId;
  const modelScale = exploded ? 0.88 : 1.04;

  // Keep resting position synced if layout changes
  useEffect(() => {
    if (!draggingRef.current) {
      desiredPosRef.current.set(...layout.position);
    }
  }, [layout.position]);

  // Reset cursor on unmount
  useEffect(
    () => () => {
      if (draggingRef.current) {
        onDragChange(false);
        onDragFeedback(null);
      }
      document.body.style.cursor = 'auto';
    },
    [onDragChange, onDragFeedback]
  );

  useEffect(() => {
    if (!dragging) return undefined;

    const dom = gl.domElement;

    const handleMove = (event: PointerEvent) => {
      if (!draggingRef.current) return;
      const rect = dom.getBoundingClientRect();
      pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      // Horizontal drag plane hovering comfortably over the workbench
      dragPlane.constant = -(WORKBENCH_SURFACE_Y + 0.72);
      if (!raycaster.ray.intersectPlane(dragPlane, hitPoint)) return;

      // Clamp drag area within workbench bounds
      const hx = Math.max(-6.4, Math.min(6.4, hitPoint.x));
      const hz = Math.max(-4.2, Math.min(4.2, hitPoint.z));

      // Find nearest pending mounting slot on the drone (prefer same-step slots when close!)
      let best: { item: AssemblyRenderItem; pos: Vector3Tuple; dist: number } | null = null;
      for (const candidate of allPending) {
        const slotPos = getSlotWorldPosition(candidate, exploded);
        const horizDist = Math.hypot(hx - slotPos[0], hz - slotPos[2]);
        const sameStepBonus = candidate.scene.stepId === item.scene.stepId ? 0.75 : 1.0;
        const score = horizDist * sameStepBonus;
        if (!best || score < best.dist) {
          best = { item: candidate, pos: slotPos, dist: horizDist };
        }
      }

      nearestTargetRef.current = best;

      // Smoothly lift elevation toward target slot Y as the user pushes the part over the ESD mat
      const distToCenter = Math.hypot(hx, hz);
      const centerBlend = Math.max(0, Math.min(1, 1 - (distToCenter - 1.6) / 2.6));
      const baseLiftY = WORKBENCH_SURFACE_Y + 0.56;
      const targetY = best ? best.pos[1] : 0.15;
      let finalX = hx;
      let finalY = baseLiftY + (targetY - baseLiftY) * centerBlend;
      let finalZ = hz;

      // Subtle magnetic pull when right over a target slot
      if (best && best.dist < 1.35) {
        const pull = Math.max(0, 1 - best.dist / 1.35) * 0.65;
        finalX = hx + (best.pos[0] - hx) * pull;
        finalY = finalY + (best.pos[1] - finalY) * pull;
        finalZ = hz + (best.pos[2] - hz) * pull;
        const valid =
          item.scene.stepId === currentStepId && best.item.scene.stepId === currentStepId;
        onDragFeedback({
          partPos: [finalX, finalY, finalZ],
          targetPos: best.pos,
          targetLabel: best.item.target.label,
          valid,
        });
      } else if (best && best.dist < 2.25) {
        const valid =
          item.scene.stepId === currentStepId && best.item.scene.stepId === currentStepId;
        onDragFeedback({
          partPos: [finalX, finalY, finalZ],
          targetPos: best.pos,
          targetLabel: best.item.target.label,
          valid,
        });
      } else {
        onDragFeedback(null);
      }

      desiredPosRef.current.set(finalX, finalY, finalZ);
    };

    const handleUp = (event: PointerEvent) => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setDragging(false);
      onDragChange(false);
      onDragFeedback(null);
      document.body.style.cursor = 'auto';

      const movedPx = Math.hypot(
        event.clientX - pointerDownPosRef.current.x,
        event.clientY - pointerDownPosRef.current.y
      );

      // Short click selects the part cleanly without moving it
      if (movedPx < 8) {
        desiredPosRef.current.set(...layout.position);
        onSelectPart?.(item.scene.partId);
        return;
      }

      const best = nearestTargetRef.current;
      const droppedOverJig = Math.hypot(desiredPosRef.current.x, desiredPosRef.current.z) < 2.55;

      if (best && (best.dist < 1.55 || (droppedOverJig && best.dist < 2.35))) {
        onAttemptInstall?.(item.scene.partId, best.item.target.slotId);
      }

      // Spring back to tray (if installation succeeded, React unmounts this pending item immediately)
      desiredPosRef.current.set(...layout.position);
      nearestTargetRef.current = null;
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [
    allPending,
    camera,
    currentStepId,
    dragPlane,
    dragging,
    exploded,
    gl.domElement,
    hitPoint,
    item.scene.partId,
    item.scene.stepId,
    layout.position,
    onAttemptInstall,
    onDragChange,
    onDragFeedback,
    onSelectPart,
    pointerNdc,
    raycaster,
  ]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const speed = draggingRef.current ? 18 : 11;
    const alpha = 1 - Math.exp(-speed * delta);

    const targetY = draggingRef.current
      ? desiredPosRef.current.y
      : layout.position[1] + (hovered || isSelected ? 0.08 : 0);

    currentPosRef.current.x += (desiredPosRef.current.x - currentPosRef.current.x) * alpha;
    currentPosRef.current.y += (targetY - currentPosRef.current.y) * alpha;
    currentPosRef.current.z += (desiredPosRef.current.z - currentPosRef.current.z) * alpha;
    groupRef.current.position.copy(currentPosRef.current);

    // Smoothly expand from tray pocket scale to true 1:1 drone scale when pulled onto the ESD mat
    const distFromCenter = Math.hypot(currentPosRef.current.x, currentPosRef.current.z);
    const expandT = draggingRef.current
      ? Math.max(0, Math.min(1, 1 - (distFromCenter - 1.5) / 2.6))
      : 0;
    const targetScale = layout.trayScale + (modelScale - layout.trayScale) * expandT;
    currentScaleRef.current += (targetScale - currentScaleRef.current) * alpha;
    groupRef.current.scale.setScalar(currentScaleRef.current);
  });

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    draggingRef.current = true;
    setDragging(true);
    pointerDownPosRef.current = { x: event.clientX, y: event.clientY };
    onDragChange(true);
    onSelectPart?.(item.scene.partId);
    document.body.style.cursor = 'grabbing';
  };

  return (
    <group>
      {/* Subtle glowing pocket ring on the EVA foam tray beneath the resting component */}
      <mesh
        position={[layout.position[0], WORKBENCH_SURFACE_Y + 0.068, layout.position[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={() => null}
      >
        <ringGeometry
          args={[
            item.target.slotId === 'frame' ? 0.78 : 0.25,
            item.target.slotId === 'frame' ? 0.85 : 0.29,
            32,
          ]}
        />
        <meshBasicMaterial
          color={
            isSelected
              ? '#5fe0c0'
              : isRecommended
                ? '#f4cf76'
                : hovered
                  ? '#9ecbe0'
                  : '#395260'
          }
          transparent
          opacity={isSelected || isRecommended ? 0.85 : hovered ? 0.65 : 0.35}
          side={DoubleSide}
        />
      </mesh>

      {/* Draggable 3D Blender CAD component */}
      <group
        ref={groupRef}
        position={layout.position}
        scale={layout.trayScale}
        onPointerDown={handlePointerDown}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
          if (!draggingRef.current) document.body.style.cursor = 'grab';
        }}
        onPointerOut={() => {
          setHovered(false);
          if (!draggingRef.current) document.body.style.cursor = 'auto';
        }}
      >
        {/* Invisible generous grab hit-volume so small parts are effortless to pick up */}
        <mesh visible={false}>
          <sphereGeometry args={[item.target.slotId === 'frame' ? 1.85 : 0.58, 12, 10]} />
          <meshBasicMaterial />
        </mesh>

        <group position={layout.centerOffset}>
          <group scale={item.scene.scale}>
            <PartRenderer
              primitive={item.scene.primitive}
              stationId={item.target.stationId}
              color={item.scene.color}
              selected={hovered || dragging || isSelected || isRecommended}
              dimmed={false}
              cleanRender
            />
          </group>
          {/* Also show companion landing gear / vibration mount together when grabbing frame or FC */}
          {!item.target.stationId &&
            item.scene.companions?.map((companion) => (
              <group
                key={companion.primitive}
                position={companion.position}
                scale={companion.scale}
              >
                <PartRenderer
                  primitive={companion.primitive}
                  color={companion.color}
                  selected={hovered || dragging || isSelected || isRecommended}
                  dimmed={false}
                  cleanRender
                />
              </group>
            ))}
        </group>

        {/* Crisp tooltip on hover or when this part is the active recommended step */}
        {(hovered || dragging) && (
          <Html position={[0, 0.68, 0]} center distanceFactor={9.5} style={{ pointerEvents: 'none' }}>
            <span
              style={{
                display: 'inline-flex',
                padding: '3px 8px',
                borderRadius: 5,
                border: `1px solid ${isRecommended ? 'rgba(244, 207, 118, 0.85)' : 'rgba(180, 215, 232, 0.45)'}`,
                background: 'rgba(8, 24, 35, 0.92)',
                color: isRecommended ? '#ffe6a3' : '#e8f4fa',
                fontSize: 10,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.28)',
              }}
            >
              {dragging ? `推入装调位 · ${layout.shortLabel}` : `按住拖拽 · ${layout.shortLabel}`}
            </span>
          </Html>
        )}
      </group>
    </group>
  );
}

export function WorkbenchPartsTray({
  pending,
  currentStepId,
  selectedPartId,
  exploded,
  onDragChange,
  onSelectPart,
  onAttemptInstall,
}: {
  pending: AssemblyRenderItem[];
  currentStepId: string | null;
  selectedPartId: string | null;
  exploded: boolean;
  onDragChange: (dragging: boolean) => void;
  onSelectPart?: (partId: string) => void;
  onAttemptInstall?: (partId: string, slotId: string) => void;
}) {
  const [dragFeedback, setDragFeedback] = useState<ActiveDragFeedback | null>(null);

  return (
    <group>
      {pending.map((item) => {
        const layout = getTrayLayout(item);
        return (
          <DraggableTrayPart
            key={item.id}
            item={item}
            layout={layout}
            allPending={pending}
            currentStepId={currentStepId}
            selectedPartId={selectedPartId}
            exploded={exploded}
            onDragChange={onDragChange}
            onSelectPart={onSelectPart}
            onAttemptInstall={onAttemptInstall}
            onDragFeedback={setDragFeedback}
          />
        );
      })}

      {/* Live 3D magnetic alignment laser tether & snap ring while dragging a part over the drone */}
      {dragFeedback ? (
        <group raycast={() => null}>
          <Line
            points={[dragFeedback.partPos, dragFeedback.targetPos]}
            color={dragFeedback.valid ? '#38e39a' : '#ef6b5b'}
            lineWidth={2.2}
            dashed
            dashSize={0.14}
            gapSize={0.08}
          />
          <mesh
            position={dragFeedback.targetPos}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.28, 0.38, 36]} />
            <meshBasicMaterial
              color={dragFeedback.valid ? '#38e39a' : '#ef6b5b'}
              transparent
              opacity={0.88}
              side={DoubleSide}
            />
          </mesh>
          <Html
            position={[
              dragFeedback.targetPos[0],
              dragFeedback.targetPos[1] + 0.42,
              dragFeedback.targetPos[2],
            ]}
            center
            distanceFactor={8.5}
            style={{ pointerEvents: 'none' }}
          >
            <span
              style={{
                display: 'inline-flex',
                padding: '4px 9px',
                borderRadius: 6,
                border: `1px solid ${dragFeedback.valid ? '#38e39a' : '#ef6b5b'}`,
                background: dragFeedback.valid
                  ? 'rgba(10, 48, 36, 0.92)'
                  : 'rgba(58, 18, 22, 0.92)',
                color: dragFeedback.valid ? '#9ff7cf' : '#ffc0b8',
                fontSize: 11,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.3)',
              }}
            >
              {dragFeedback.valid
                ? `松手锁紧 · ${dragFeedback.targetLabel}`
                : `顺序不符 · 请先装当前工序`}
            </span>
          </Html>
        </group>
      ) : null}
    </group>
  );
}
