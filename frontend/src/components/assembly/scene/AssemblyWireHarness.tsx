import { useEffect, useMemo, useRef, useState } from 'react';
import { Html, Line } from '@react-three/drei';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import {
  CatmullRomCurve3,
  DoubleSide,
  Plane,
  Raycaster,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { type Vector3Tuple } from '@/components/structure/scene/constants';
import { type AssemblyWireBundle } from './workbenchLayout';

const DRONE_ROT_Y = -0.22;

function localToWorld(local: Vector3Tuple, exploded: boolean): Vector3 {
  const s = exploded ? 0.88 : 1.04;
  const cosY = Math.cos(DRONE_ROT_Y);
  const sinY = Math.sin(DRONE_ROT_Y);
  return new Vector3(
    (local[0] * cosY + local[2] * sinY) * s,
    local[1] * s,
    (-local[0] * sinY + local[2] * cosY) * s
  );
}

function worldToLocal(world: Vector3, exploded: boolean): Vector3 {
  const invS = 1 / (exploded ? 0.88 : 1.04);
  const cosY = Math.cos(-DRONE_ROT_Y);
  const sinY = Math.sin(-DRONE_ROT_Y);
  const x = world.x * invS;
  const z = world.z * invS;
  return new Vector3(x * cosY + z * sinY, world.y * invS, -x * sinY + z * cosY);
}

function DressedStrand({
  color,
  radius,
  points,
}: {
  color: string;
  radius: number;
  points: Vector3Tuple[];
}) {
  const geo = useMemo(() => {
    const curve = new CatmullRomCurve3(
      points.map((p) => new Vector3(...p)),
      false,
      'catmullrom',
      0.35
    );
    return new TubeGeometry(curve, 24, radius, 10, false);
  }, [points, radius]);

  useEffect(() => () => geo.dispose(), [geo]);

  const first = points[0];
  const last = points[points.length - 1];

  return (
    <group raycast={() => null}>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial color={color} roughness={0.42} metalness={0.08} />
      </mesh>
      {[first, last].map((pt, idx) => (
        <mesh key={idx} position={pt}>
          <boxGeometry args={[radius * 3.1, radius * 3.1, radius * 3.1]} />
          <meshStandardMaterial color="#141e24" roughness={0.48} metalness={0.22} />
        </mesh>
      ))}
    </group>
  );
}

function InteractiveUnpluggedWire({
  bundle,
  exploded,
  onDragChange,
  onPlugged,
}: {
  bundle: AssemblyWireBundle;
  exploded: boolean;
  onDragChange: (dragging: boolean) => void;
  onPlugged: (wireId: string, worldPos: Vector3Tuple) => void;
}) {
  const { camera, gl } = useThree();
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [plugPos, setPlugPos] = useState<Vector3Tuple>(bundle.loosePlugPos);
  const [nearSocket, setNearSocket] = useState(false);

  const draggingRef = useRef(false);
  const nearSocketRef = useRef(false);
  const raycaster = useMemo(() => new Raycaster(), []);
  const ndc = useMemo(() => new Vector2(), []);
  const hit = useMemo(() => new Vector3(), []);

  useEffect(() => {
    if (!draggingRef.current) {
      setPlugPos(bundle.loosePlugPos);
    }
  }, [bundle.loosePlugPos]);

  useEffect(() => {
    if (!dragging) return undefined;
    const dom = gl.domElement;
    const socketWorld = localToWorld(bundle.socketPos, exploded);
    const dragPlane = new Plane(new Vector3(0, 1, 0), -(socketWorld.y + 0.14));

    const onMove = (event: PointerEvent) => {
      if (!draggingRef.current) return;
      const rect = dom.getBoundingClientRect();
      ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(dragPlane, hit)) return;

      const localPt = worldToLocal(hit, exploded);
      const dist = Math.hypot(
        localPt.x - bundle.socketPos[0],
        localPt.z - bundle.socketPos[2]
      );

      if (dist < 0.68) {
        nearSocketRef.current = true;
        setNearSocket(true);
        setPlugPos(bundle.socketPos);
      } else {
        nearSocketRef.current = false;
        setNearSocket(false);
        setPlugPos([localPt.x, Math.max(-0.2, Math.min(1.6, localPt.y)), localPt.z]);
      }
    };

    const onUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      setDragging(false);
      onDragChange(false);
      document.body.style.cursor = 'auto';

      if (nearSocketRef.current) {
        const w = localToWorld(bundle.socketPos, exploded);
        onPlugged(bundle.id, [w.x, w.y, w.z]);
      } else {
        setPlugPos(bundle.loosePlugPos);
      }
      nearSocketRef.current = false;
      setNearSocket(false);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [
    bundle.id,
    bundle.loosePlugPos,
    bundle.socketPos,
    camera,
    dragging,
    exploded,
    gl.domElement,
    hit,
    ndc,
    onDragChange,
    onPlugged,
    raycaster,
  ]);

  const liveWireGeo = useMemo(() => {
    const start = new Vector3(...bundle.plugOrigin);
    const end = new Vector3(...plugPos);
    const mid = start.clone().lerp(end, 0.5).add(new Vector3(0, 0.16, 0));
    const curve = new CatmullRomCurve3([start, mid, end]);
    return new TubeGeometry(curve, 22, 0.017, 10, false);
  }, [bundle.plugOrigin, plugPos]);

  useEffect(() => () => liveWireGeo.dispose(), [liveWireGeo]);

  const handlePlugDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    draggingRef.current = true;
    setDragging(true);
    onDragChange(true);
    document.body.style.cursor = 'grabbing';
  };

  return (
    <group>
      {/* Elastic loose cable attached to the draggable plug */}
      <mesh geometry={liveWireGeo} castShadow raycast={() => null}>
        <meshStandardMaterial
          color={bundle.color}
          emissive={bundle.color}
          emissiveIntensity={dragging ? 0.35 : 0.15}
          roughness={0.38}
        />
      </mesh>

      {/* Dashed hint tether between loose plug and target socket */}
      <Line
        points={[plugPos, bundle.socketPos]}
        color={nearSocket ? '#38e39a' : '#f4cf76'}
        lineWidth={1.6}
        dashed
        dashSize={0.09}
        gapSize={0.06}
        raycast={() => null}
      />

      {/* Draggable 3D Molded JST / DuPont Plug Housing */}
      <group
        position={plugPos}
        onPointerDown={handlePlugDown}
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
        {/* Invisible generous hit sphere so tiny plugs are super easy to grab */}
        <mesh visible={false}>
          <sphereGeometry args={[0.2, 10, 8]} />
          <meshBasicMaterial />
        </mesh>
        <mesh castShadow>
          <boxGeometry args={[0.11, 0.13, 0.11]} />
          <meshStandardMaterial
            color={nearSocket ? '#38e39a' : '#eef4f6'}
            emissive={nearSocket ? '#38e39a' : '#f4cf76'}
            emissiveIntensity={nearSocket ? 0.9 : hovered || dragging ? 0.65 : 0.35}
            roughness={0.32}
          />
        </mesh>
        <mesh position={[0, -0.075, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.055, 10]} />
          <meshStandardMaterial color="#e6be4c" metalness={0.9} roughness={0.2} />
        </mesh>
      </group>

      {/* Target Socket Ring (requires physical 3D plug drag-in — no one-click skip) */}
      <group position={bundle.socketPos} raycast={() => null}>
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.09, 0.145, 24]} />
          <meshBasicMaterial
            color={nearSocket ? '#38e39a' : '#52e0c4'}
            transparent
            opacity={nearSocket ? 0.96 : 0.78}
            side={DoubleSide}
          />
        </mesh>
        <Html position={[0, 0.24, 0]} center distanceFactor={7.8} style={{ pointerEvents: 'none' }}>
          <span
            style={{
              display: 'inline-flex',
              padding: '3px 7px',
              borderRadius: 5,
              border: `1px solid ${nearSocket ? '#38e39a' : 'rgba(82, 224, 196, 0.85)'}`,
              background: nearSocket ? 'rgba(10, 48, 34, 0.94)' : 'rgba(8, 28, 38, 0.9)',
              color: nearSocket ? '#a4f9d4' : '#9cf3e2',
              fontSize: 10,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              boxShadow: '0 3px 10px rgba(0,0,0,0.28)',
            }}
          >
            {nearSocket ? `松手插接 · ${bundle.targetLabel}` : `拖入插头 · ${bundle.targetLabel}`}
          </span>
        </Html>
      </group>
    </group>
  );
}

export function AssemblyWireHarness({
  bundles,
  pluggedWireIds,
  exploded,
  onDragChange,
  onPlugged,
}: {
  bundles: AssemblyWireBundle[];
  pluggedWireIds: ReadonlySet<string>;
  exploded: boolean;
  onDragChange: (dragging: boolean) => void;
  onPlugged: (wireId: string, worldPos: Vector3Tuple) => void;
}) {
  return (
    <group>
      {bundles.map((bundle) =>
        pluggedWireIds.has(bundle.id) ? (
          <group key={bundle.id}>
            {bundle.strands.map((strand, idx) => (
              <DressedStrand
                key={`${bundle.id}-${idx}`}
                color={strand.color}
                radius={strand.radius}
                points={strand.points}
              />
            ))}
          </group>
        ) : (
          <InteractiveUnpluggedWire
            key={bundle.id}
            bundle={bundle}
            exploded={exploded}
            onDragChange={onDragChange}
            onPlugged={onPlugged}
          />
        )
      )}
    </group>
  );
}
