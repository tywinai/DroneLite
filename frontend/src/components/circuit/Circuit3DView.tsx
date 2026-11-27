import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import styled from '@emotion/styled';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  ContactShadows,
  Html,
  OrbitControls,
  RoundedBox,
  Text,
  useGLTF,
} from '@react-three/drei';
import {
  ArrowCounterClockwise,
  Cpu,
  Eye,
  Flame,
  Wrench,
} from '@phosphor-icons/react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
import type {
  CircuitComponent,
  CircuitConnectionRule,
  CircuitPort,
  CircuitPortType,
} from '@/components/circuit/model';
import {
  buildCircuit3DLayout,
  getCircuit3DPortSpan,
  getCircuit3DVisualPortSide,
  type Circuit3DDeviceSpec as DeviceSpec,
  type Circuit3DPortPlacement,
  type Circuit3DVector as Vec3,
} from '@/components/circuit/Circuit3DLayout';

const CIRCUIT_WORKBENCH_GLB_URL = '/models/circuit/circuit_workbench.glb';

interface Circuit3DViewProps {
  components: CircuitComponent[];
  connections: CircuitConnectionRule[];
  connectedRuleIds: ReadonlySet<string>;
  activeSourcePortId: string | null;
  validTargetIds: ReadonlySet<string>;
  usedPortIds: ReadonlySet<string>;
  connectable: boolean;
  onSelectPort: (portId: string) => void;
  onAttemptConnection: (fromPortId: string, toPortId: string) => void;
}

type CircuitCameraPreset = 'bench' | 'top' | 'avionics' | 'solder';

const CAMERA_PRESETS: Record<
  CircuitCameraPreset,
  { pos: Vec3; target: Vec3; label: string }
> = {
  bench: { pos: [7.6, 6.8, 8.8], target: [0.1, 0.15, -0.25], label: '工作台' },
  top: { pos: [0.2, 11.4, 2.2], target: [0.2, 0.1, -0.15], label: '俯视接线' },
  avionics: { pos: [0.4, 3.6, 4.1], target: [0.1, 0.25, -0.45], label: '航电核心' },
  solder: { pos: [-3.4, 2.5, -0.35], target: [-4.5, 0.2, -4.05], label: '智能焊台' },
};

const Shell = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #cdd7dd;
`;

const CameraDock = styled.div`
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 6;
  display: grid;
  gap: 3px;
  padding: 5px;
  border: 1px solid rgba(222, 236, 244, 0.24);
  border-radius: 8px;
  background: rgba(12, 26, 36, 0.86);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(10px);
`;

const DockTitle = styled.div`
  padding: 2px 6px 4px;
  border-bottom: 1px solid rgba(222, 236, 244, 0.16);
  color: rgba(243, 247, 249, 0.68);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-align: center;
`;

const PresetButton = styled.button<{ $active?: boolean }>`
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 8px;
  border: 1px solid ${({ $active }) => ($active ? '#70d1b9' : 'transparent')};
  border-radius: 6px;
  background: ${({ $active }) => ($active ? 'rgba(112, 209, 185, 0.2)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#f3f7f9' : 'rgba(243, 247, 249, 0.78)')};
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: rgba(243, 247, 249, 0.14);
    color: #ffffff;
    outline: none;
  }
`;

const DragHintPill = styled.div`
  position: absolute;
  bottom: 12px;
  left: 12px;
  z-index: 6;
  padding: 6px 10px;
  border: 1px solid rgba(222, 236, 244, 0.22);
  border-radius: 7px;
  background: rgba(12, 26, 36, 0.84);
  color: rgba(243, 247, 249, 0.86);
  font-size: 11px;
  line-height: 1.35;
  backdrop-filter: blur(8px);
  pointer-events: none;
`;

const WIRE_COLORS: Record<CircuitPortType, string> = {
  vbat: '#d3463d',
  'regulated-5v': '#e89d32',
  'power-ground': '#30383d',
  'signal-ground': '#89979c',
  pwm: '#e9bf39',
  'uart-tx': '#35a67d',
  'uart-rx': '#3a86be',
  'i2c-sda': '#a178c7',
  'i2c-scl': '#39a7a1',
};

function getMotorOffset(id: string): Vec3 {
  const offsets: Record<string, Vec3> = {
    esc1: [1.42, 0, 1.32],
    esc2: [-1.42, 0, 1.32],
    esc3: [1.42, 0, -1.32],
    esc4: [-1.42, 0, -1.32],
  };
  return offsets[id] ?? [0.9, 0, 0.9];
}

function supportsWebGL() {
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

interface DragWireState {
  fromPortId: string;
  fromPos: THREE.Vector3;
  cursorPos: THREE.Vector3;
  color: string;
  snapPort: Circuit3DPortPlacement | null;
}

export function Circuit3DView({
  components,
  connections,
  connectedRuleIds,
  activeSourcePortId,
  validTargetIds,
  usedPortIds,
  connectable,
  onSelectPort,
  onAttemptConnection,
}: Circuit3DViewProps) {
  const webgl = useMemo(supportsWebGL, []);
  const layout = useMemo(() => buildCircuit3DLayout(components), [components]);
  const { specs, positions, ports } = layout;

  const controlsRef = useRef<OrbitControlsImpl>(null);
  const [cameraPreset, setCameraPreset] = useState<CircuitCameraPreset>('bench');
  const [cameraSeq, setCameraSeq] = useState(0);
  const [dragWire, setDragWire] = useState<DragWireState | null>(null);
  const [solderEvent, setSolderEvent] = useState<{
    key: string;
    pos: Vec3;
  } | null>(null);
  const prevConnectedRef = useRef<Set<string>>(new Set(connectedRuleIds));

  // Trigger 3D T100 Soldering Iron animation whenever a new wire connection succeeds!
  useEffect(() => {
    const newlyConnected = connections.find(
      (rule) => connectedRuleIds.has(rule.id) && !prevConnectedRef.current.has(rule.id)
    );
    prevConnectedRef.current = new Set(connectedRuleIds);
    if (newlyConnected) {
      const targetPos = positions.get(newlyConnected.toPortId) ?? positions.get(newlyConnected.fromPortId);
      if (targetPos) {
        setSolderEvent({
          key: `${newlyConnected.id}-${Date.now()}`,
          pos: [targetPos.x, targetPos.y + 0.06, targetPos.z],
        });
      }
    }
  }, [connectedRuleIds, connections, positions]);

  const selectPreset = useCallback((next: CircuitCameraPreset) => {
    setCameraPreset(next);
    setCameraSeq((n) => n + 1);
  }, []);

  if (!webgl) {
    return (
      <Fallback aria-label="3D 工作台不可用">
        当前设备无法显示 3D 工作台。请使用拓扑视图或端口选择接线。
      </Fallback>
    );
  }

  return (
    <Shell>
      {/* Right-side Camera Presets ("视角定位") */}
      <CameraDock aria-label="电路实训视角定位">
        <DockTitle>视角定位</DockTitle>
        <PresetButton
          type="button"
          $active={cameraPreset === 'bench'}
          onClick={() => selectPreset('bench')}
        >
          <Wrench size={14} aria-hidden="true" />
          <span>工作台</span>
        </PresetButton>
        <PresetButton
          type="button"
          $active={cameraPreset === 'top'}
          onClick={() => selectPreset('top')}
        >
          <Eye size={14} aria-hidden="true" />
          <span>俯视接线</span>
        </PresetButton>
        <PresetButton
          type="button"
          $active={cameraPreset === 'avionics'}
          onClick={() => selectPreset('avionics')}
        >
          <Cpu size={14} aria-hidden="true" />
          <span>航电核心</span>
        </PresetButton>
        <PresetButton
          type="button"
          $active={cameraPreset === 'solder'}
          onClick={() => selectPreset('solder')}
        >
          <Flame size={14} aria-hidden="true" />
          <span>智能焊台</span>
        </PresetButton>
        <PresetButton type="button" onClick={() => selectPreset('bench')}>
          <ArrowCounterClockwise size={14} aria-hidden="true" />
          <span>复位视角</span>
        </PresetButton>
      </CameraDock>

      <DragHintPill>
        {connectable
          ? '按住端子拖拽拉线至目标引脚即可磁吸插接，也可点击起止端子连线 · 左键旋转 / 右键平移 / 滚轮缩放'
          : '请先完成断电安全确认，解锁 3D 工作台端子接线'}
      </DragHintPill>

      <Canvas
        camera={{ position: CAMERA_PRESETS.bench.pos, fov: 42, near: 0.1, far: 80 }}
        dpr={[1, 1.75]}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        shadows
      >
        <color attach="background" args={['#ced8de']} />
        <fog attach="fog" args={['#ced8de', 22, 46]} />
        <StudioEnvironment preset="workbench" />
        <ambientLight intensity={0.48} />
        <hemisphereLight args={['#f5fbff', '#6c7980', 0.92]} />
        <directionalLight
          position={[4.5, 10.5, 5.2]}
          intensity={2.2}
          color="#fffdf8"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.00025}
          shadow-normalBias={0.02}
          shadow-camera-left={-9.5}
          shadow-camera-right={9.5}
          shadow-camera-top={8}
          shadow-camera-bottom={-8}
          shadow-camera-far={28}
        />
        <directionalLight position={[-6.5, 5.2, -3.5]} intensity={0.82} color="#b4d9ec" />

        <Suspense fallback={null}>
          <BlenderLabBench />
          {components.map((component) => (
            <BlenderDevice
              key={component.id}
              component={component}
              spec={specs.get(component.id)!}
            />
          ))}
          <SolderingAction
            position={solderEvent?.pos ?? null}
            triggerKey={solderEvent?.key ?? null}
          />
        </Suspense>

        {/* Interactive 3D Terminals supporting both direct Drag-to-Wire and Click-to-Wire */}
        <InteractiveTerminals
          ports={ports}
          activeSourcePortId={activeSourcePortId}
          validTargetIds={validTargetIds}
          usedPortIds={usedPortIds}
          connectable={connectable}
          dragWire={dragWire}
          onDragWireChange={setDragWire}
          onSelectPort={onSelectPort}
          onAttemptConnection={onAttemptConnection}
        />

        {/* Connected Molded Silicone Cables */}
        {connections
          .filter((connection) => connectedRuleIds.has(connection.id))
          .map((connection, lane) => {
            const from = positions.get(connection.fromPortId);
            const to = positions.get(connection.toPortId);
            return from && to ? (
              <Cable
                key={connection.id}
                from={from}
                to={to}
                color={WIRE_COLORS[connection.wireType]}
                lane={lane}
              />
            ) : null;
          })}

        {/* Active Elastic Dragging Wire with Molded Plug Tip & Magnetic Snap Ring */}
        {dragWire ? (
          <DraggingWireVisual
            dragWire={dragWire}
            validTargetIds={validTargetIds}
          />
        ) : null}

        {/* Subtle Guided Preview Arcs when a source terminal is clicked */}
        {!dragWire && activeSourcePortId ? (
          <PreviewWire
            from={positions.get(activeSourcePortId)}
            targets={
              Array.from(validTargetIds, (id) => positions.get(id)).filter(
                Boolean
              ) as THREE.Vector3[]
            }
          />
        ) : null}

        <ContactShadows
          position={[0, 0.002, 0]}
          opacity={0.34}
          scale={15}
          blur={2.1}
          far={4.6}
          resolution={512}
          frames={1}
        />

        <CircuitCameraRig
          preset={cameraPreset}
          presetSeq={cameraSeq}
          disabled={Boolean(dragWire)}
          controlsRef={controlsRef}
        />
      </Canvas>
    </Shell>
  );
}

const Fallback = styled.div`
  display: grid;
  place-items: center;
  height: 100%;
  padding: 24px;
  color: ${({ theme }) => theme.colors.textMuted};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  text-align: center;
`;

function CircuitCameraRig({
  preset,
  presetSeq,
  disabled,
  controlsRef,
}: {
  preset: CircuitCameraPreset;
  presetSeq: number;
  disabled: boolean;
  controlsRef: RefObject<OrbitControlsImpl>;
}) {
  const { camera } = useThree();
  const transitioningRef = useRef(true);
  const desiredPos = useMemo(() => new THREE.Vector3(), []);
  const desiredTarget = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    transitioningRef.current = true;
  }, [preset, presetSeq]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (transitioningRef.current && !disabled) {
      const cfg = CAMERA_PRESETS[preset];
      desiredPos.set(...cfg.pos);
      desiredTarget.set(...cfg.target);
      const alpha = 1 - Math.exp(-5.4 * delta);
      camera.position.lerp(desiredPos, alpha);
      controls.target.lerp(desiredTarget, alpha);
      if (
        camera.position.distanceTo(desiredPos) < 0.05 &&
        controls.target.distanceTo(desiredTarget) < 0.04
      ) {
        transitioningRef.current = false;
      }
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!disabled}
      enableDamping
      dampingFactor={0.08}
      enablePan
      enableZoom
      enableRotate
      minDistance={2.6}
      maxDistance={18.5}
      minPolarAngle={0.1}
      maxPolarAngle={1.38}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
}

/** Blender-sculpted laboratory electronics bench, T100 Smart Soldering Station, PSU, and Multimeter. */
function BlenderLabBench() {
  const gltf = useGLTF(CIRCUIT_WORKBENCH_GLB_URL);
  const benchScene = useMemo(() => {
    const src = gltf.scene.getObjectByName('Circuit_Bench');
    if (!src) return null;
    const cloned = src.clone(true);
    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.receiveShadow = true;
      obj.castShadow = true;
    });
    return cloned;
  }, [gltf.scene]);

  return (
    <group raycast={() => null}>
      {benchScene ? <primitive object={benchScene} /> : null}
      <Html position={[-4.25, 0.72, -4.15]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
        <span
          style={{
            padding: '2px 7px',
            borderRadius: 4,
            background: 'rgba(14, 24, 32, 0.88)',
            border: '1px solid rgba(244, 207, 118, 0.6)',
            color: '#f4cf76',
            fontSize: 10,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          T100 智能焊台
        </span>
      </Html>
      <Html position={[2.65, 1.12, -4.45]} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
        <span
          style={{
            padding: '2px 7px',
            borderRadius: 4,
            background: 'rgba(14, 24, 32, 0.82)',
            border: '1px solid rgba(112, 209, 185, 0.45)',
            color: '#9ee8da',
            fontSize: 10,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          直流稳压电源
        </span>
      </Html>
    </group>
  );
}

/** Animated Blender-sculpted T100 orange/black smart soldering iron with glowing molten-solder tip. */
function SolderingAction({
  position,
  triggerKey,
}: {
  position: Vec3 | null;
  triggerKey: string | null;
}) {
  const gltf = useGLTF(CIRCUIT_WORKBENCH_GLB_URL);
  const rootRef = useRef<THREE.Group>(null);
  const ironRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const elapsedRef = useRef(0);
  const lastKeyRef = useRef<string | null>(null);

  const ironMesh = useMemo(() => {
    const src = gltf.scene.getObjectByName('Tool_SolderingIron');
    if (!src) return null;
    const cloned = src.clone(true);
    cloned.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.castShadow = true;
    });
    return cloned;
  }, [gltf.scene]);

  useFrame((_, delta) => {
    if (triggerKey !== lastKeyRef.current) {
      lastKeyRef.current = triggerKey;
      elapsedRef.current = 0;
    }
    if (!rootRef.current || !ironRef.current || !glowRef.current) return;
    if (!position || !triggerKey) {
      rootRef.current.visible = false;
      return;
    }

    elapsedRef.current += delta;
    const t = elapsedRef.current;
    const duration = 1.05;
    if (t >= duration) {
      rootRef.current.visible = false;
      return;
    }

    rootRef.current.visible = true;
    rootRef.current.position.set(position[0], position[1], position[2]);

    let liftY = 0;
    let glowScale = 0;
    if (t < 0.2) {
      const p = t / 0.2;
      liftY = (1 - (1 - (1 - p) ** 3)) * 0.9;
      glowScale = p * 0.4;
    } else if (t < 0.78) {
      const p = (t - 0.2) / 0.58;
      liftY = Math.sin(p * Math.PI * 2) * 0.025;
      glowScale = 0.85 + Math.sin(p * Math.PI * 6) * 0.25;
    } else {
      const p = (t - 0.78) / 0.27;
      liftY = p * p * 1.1;
      glowScale = Math.max(0.001, (1 - p) * 0.6);
    }

    ironRef.current.position.set(0.02, liftY, 0.02);
    glowRef.current.scale.setScalar(glowScale);
  });

  return (
    <group ref={rootRef} visible={false} raycast={() => null}>
      {/* Angled ergonomically at ~26° like a real technician's hand soldering a PCB pad */}
      <group ref={ironRef} rotation={[0.38, 0.45, -0.22]}>
        {ironMesh ? <primitive object={ironMesh} /> : null}
      </group>
      {/* Warm amber molten-solder tip flash */}
      <mesh ref={glowRef} position={[0, 0.03, 0]}>
        <sphereGeometry args={[0.095, 16, 12]} />
        <meshStandardMaterial
          color="#ffd26a"
          emissive="#ff9524"
          emissiveIntensity={2.2}
          transparent
          opacity={0.78}
        />
      </mesh>
    </group>
  );
}

function BlenderDevice({ component, spec }: { component: CircuitComponent; spec: DeviceSpec }) {
  const gltf = useGLTF(CIRCUIT_WORKBENCH_GLB_URL);
  const [x, y, z] = spec.position;
  const [width, height, depth] = spec.size;

  const deviceNodeName = `Dev_${spec.kind}`;
  const deviceMesh = useMemo(() => {
    const src =
      gltf.scene.getObjectByName(deviceNodeName) ?? gltf.scene.getObjectByName('Dev_generic');
    if (!src) return null;
    const cloned = src.clone(true);
    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
    });
    return cloned;
  }, [deviceNodeName, gltf.scene]);

  const motorMesh = useMemo(() => {
    if (spec.kind !== 'esc') return null;
    const src = gltf.scene.getObjectByName('Dev_motor');
    if (!src) return null;
    const cloned = src.clone(true);
    cloned.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
    });
    return cloned;
  }, [gltf.scene, spec.kind]);

  const motorOffset = getMotorOffset(component.id);
  const motorX = x + motorOffset[0];
  const motorZ = z + motorOffset[2];
  const motorDirection = new THREE.Vector3(motorOffset[0], 0, motorOffset[2]).normalize();
  const phaseExitScale = Math.min(
    (width / 2 - 0.025) / Math.max(Math.abs(motorDirection.x), 0.001),
    (depth / 2 - 0.025) / Math.max(Math.abs(motorDirection.z), 0.001)
  );
  const phaseExit: Vec3 = [
    x + motorDirection.x * (phaseExitScale - 0.06),
    y + height / 2 + 0.025,
    z + motorDirection.z * (phaseExitScale - 0.06),
  ];
  const motorEntry: Vec3 = [
    motorX - motorDirection.x * 0.3,
    y + 0.22,
    motorZ - motorDirection.z * 0.3,
  ];

  const labelZ =
    spec.kind === 'controller' || spec.kind === 'power' || spec.kind === 'gps'
      ? z + depth * 0.42
      : spec.kind === 'esc'
        ? z + depth * 0.32
        : z + depth * 0.44;

  return (
    <group>
      {deviceMesh ? (
        <group position={spec.position}>
          <primitive object={deviceMesh} />
        </group>
      ) : null}

      <ConnectorRails component={component} spec={spec} />

      {spec.kind === 'esc' ? (
        <>
          <EscPhaseSocket
            position={phaseExit}
            direction={[motorDirection.x, 0, motorDirection.z]}
          />
          {motorMesh ? (
            <group position={[motorX, y + 0.2, motorZ]}>
              <primitive object={motorMesh} />
              <Text
                position={[0, 0.43, 0.02]}
                rotation={[-Math.PI / 2, 0, 0]}
                fontSize={0.085}
                color="#e1fbff"
                anchorX="center"
                anchorY="middle"
                depthOffset={-1}
                outlineWidth={0.003}
                outlineColor="#0b1a22"
              >
                M{component.id.slice(-1)}
              </Text>
            </group>
          ) : null}
          <PhaseLeads from={phaseExit} to={motorEntry} />
        </>
      ) : null}

      {spec.kind === 'battery' ? null : (
        <Silkscreen
          position={[x, y + height / 2 + 0.055, labelZ]}
          label={deviceMark(component.id, component.name)}
          size={spec.kind === 'esc' ? 0.062 : 0.082}
        />
      )}
    </group>
  );
}

function EscPhaseSocket({ position, direction }: { position: Vec3; direction: Vec3 }) {
  const axis = new THREE.Vector3(...direction).normalize();
  const tangent = new THREE.Vector3(-axis.z, 0, axis.x);
  return (
    <group>
      <mesh position={position} rotation={[0, -Math.atan2(axis.z, axis.x), 0]} castShadow>
        <boxGeometry args={[0.18, 0.072, 0.22]} />
        <meshPhysicalMaterial color="#10171a" roughness={0.38} metalness={0.3} clearcoat={0.25} />
      </mesh>
      {[-0.065, 0, 0.065].map((offset, index) => (
        <mesh
          key={offset}
          position={[
            position[0] + tangent.x * offset,
            position[1] + 0.042,
            position[2] + tangent.z * offset,
          ]}
        >
          <cylinderGeometry args={[0.024, 0.024, 0.03, 14]} />
          <meshPhysicalMaterial
            color={['#d0a237', '#c94e45', '#3e4648'][index]}
            metalness={0.76}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
}

function PhaseLeads({ from, to }: { from: Vec3; to: Vec3 }) {
  const colors = ['#e3b337', '#c54a43', '#343b3d'];
  const startBase = new THREE.Vector3(...from);
  const endBase = new THREE.Vector3(...to);
  const direction = endBase.clone().sub(startBase).setY(0).normalize();
  const tangent = new THREE.Vector3(-direction.z, 0, direction.x);

  const geometries = useMemo(
    () =>
      colors.map((_, index) => {
        const offset = (index - 1) * 0.068;
        const start = startBase
          .clone()
          .addScaledVector(tangent, offset)
          .setY(from[1] + index * 0.016);
        const end = endBase
          .clone()
          .addScaledVector(tangent, offset)
          .setY(to[1] + index * 0.016);
        return createCableGeometry(start, end, 0.024, false);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [from[0], from[1], from[2], to[0], to[1], to[2]]
  );

  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);

  return (
    <>
      {colors.map((color, index) => (
        <mesh key={color} geometry={geometries[index]} castShadow>
          <meshStandardMaterial color={color} roughness={0.34} metalness={0.1} />
        </mesh>
      ))}
    </>
  );
}

function deviceMark(id: string, fallback: string) {
  const marks: Record<string, string> = {
    controller: 'PIXHAWK 6C',
    pdb: 'PDB 配电板',
    'power-module': 'POWER MODULE',
    battery: 'LiPo 4S',
    receiver: 'S.BUS RX',
    gps: 'GPS / COMPASS',
  };
  return marks[id] ?? (id.startsWith('esc') ? `ESC ${id.slice(3)}` : fallback.slice(0, 16));
}

function Silkscreen({
  position,
  label,
  size = 0.09,
}: {
  position: Vec3;
  label: string;
  size?: number;
}) {
  return (
    <Text
      position={position}
      rotation={[-Math.PI / 2, 0, 0]}
      fontSize={size}
      color="#e8f3f1"
      anchorX="center"
      anchorY="middle"
      depthOffset={-1}
      outlineWidth={0.0025}
      outlineColor="#0d1518"
    >
      {label}
    </Text>
  );
}

function ConnectorRails({ component, spec }: { component: CircuitComponent; spec: DeviceSpec }) {
  const [x, y, z] = spec.position;
  const [width, height, depth] = spec.size;
  return (
    <>
      {(['left', 'right'] as const).map((side) => {
        const ports = component.ports.filter(
          (port) => getCircuit3DVisualPortSide(component, spec, port) === side
        );
        if (!ports.length) return null;
        const railX = x + (side === 'left' ? -width / 2 - 0.08 : width / 2 + 0.08);
        const length = getCircuit3DPortSpan(depth, ports.length);
        return (
          <group key={side}>
            <RoundedBox
              args={[0.25, 0.125, length + 0.1]}
              radius={0.018}
              smoothness={2}
              position={[railX, y + height / 2 - 0.01, z]}
              castShadow
            >
              <meshPhysicalMaterial
                color="#121c22"
                roughness={0.36}
                metalness={0.34}
                clearcoat={0.32}
              />
            </RoundedBox>
            {ports.map((port, index) => {
              const fraction = ports.length === 1 ? 0.5 : index / (ports.length - 1);
              const railZ = z - length / 2 + 0.07 + fraction * (length - 0.14);
              return (
                <mesh key={port.id} position={[railX, y + height / 2 + 0.044, railZ]}>
                  <boxGeometry args={[0.17, 0.02, 0.036]} />
                  <meshStandardMaterial
                    color={WIRE_COLORS[port.type]}
                    emissive={WIRE_COLORS[port.type]}
                    emissiveIntensity={0.14}
                    metalness={0.78}
                    roughness={0.18}
                  />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </>
  );
}

function InteractiveTerminals({
  ports,
  activeSourcePortId,
  validTargetIds,
  usedPortIds,
  connectable,
  dragWire,
  onDragWireChange,
  onSelectPort,
  onAttemptConnection,
}: {
  ports: Circuit3DPortPlacement[];
  activeSourcePortId: string | null;
  validTargetIds: ReadonlySet<string>;
  usedPortIds: ReadonlySet<string>;
  connectable: boolean;
  dragWire: DragWireState | null;
  onDragWireChange: (state: DragWireState | null) => void;
  onSelectPort: (portId: string) => void;
  onAttemptConnection: (fromPortId: string, toPortId: string) => void;
}) {
  const { camera, gl } = useThree();
  const dragSessionRef = useRef<{
    fromPort: Circuit3DPortPlacement;
    startClientX: number;
    startClientY: number;
    snapPort: Circuit3DPortPlacement | null;
  } | null>(null);

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);
  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.62), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (!dragWire) return undefined;
    const dom = gl.domElement;

    const onMove = (event: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;
      const rect = dom.getBoundingClientRect();
      ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(dragPlane, hit)) return;

      // Magnetic snap to closest available terminal within 0.58 units
      let best: { placement: Circuit3DPortPlacement; dist: number } | null = null;
      for (const candidate of ports) {
        if (candidate.port.id === session.fromPort.port.id || usedPortIds.has(candidate.port.id)) {
          continue;
        }
        const d = Math.hypot(hit.x - candidate.position.x, hit.z - candidate.position.z);
        if (d < 0.58 && (!best || d < best.dist)) {
          best = { placement: candidate, dist: d };
        }
      }

      session.snapPort = best ? best.placement : null;
      onDragWireChange({
        fromPortId: session.fromPort.port.id,
        fromPos: session.fromPort.position.clone(),
        cursorPos: best ? best.placement.position.clone() : hit.clone(),
        color: WIRE_COLORS[session.fromPort.port.type],
        snapPort: session.snapPort,
      });
    };

    const onUp = (event: PointerEvent) => {
      const session = dragSessionRef.current;
      dragSessionRef.current = null;
      onDragWireChange(null);
      document.body.style.cursor = 'auto';
      if (!session) return;

      const movedPx = Math.hypot(
        event.clientX - session.startClientX,
        event.clientY - session.startClientY
      );

      // Short click (< 8px): preserve click-A -> click-B workflow
      if (movedPx < 8) {
        if (!activeSourcePortId || activeSourcePortId === session.fromPort.port.id) {
          onSelectPort(session.fromPort.port.id);
        } else {
          onAttemptConnection(activeSourcePortId, session.fromPort.port.id);
        }
        return;
      }

      // Drag-and-drop release onto a snapped terminal
      if (session.snapPort) {
        onAttemptConnection(session.fromPort.port.id, session.snapPort.port.id);
      }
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
    activeSourcePortId,
    camera,
    dragPlane,
    dragWire,
    gl.domElement,
    hit,
    ndc,
    onAttemptConnection,
    onDragWireChange,
    onSelectPort,
    ports,
    raycaster,
    usedPortIds,
  ]);

  return (
    <>
      {ports.map((placement) => {
        const { port, position, side } = placement;
        const used = usedPortIds.has(port.id);
        const active =
          activeSourcePortId === port.id || dragWire?.fromPortId === port.id;
        const target = validTargetIds.has(port.id);
        const snapped = dragWire?.snapPort?.port.id === port.id;

        return (
          <Terminal
            key={port.id}
            port={port}
            position={position}
            active={active}
            target={target}
            snapped={snapped}
            used={used}
            side={side}
            enabled={connectable}
            onStartDrag={(event) => {
              if (event.button !== 0) return;
              event.stopPropagation();
              if (used || !connectable) return;
              // If user already picked another source and just clicks this target, allow immediate click OR drag
              if (!activeSourcePortId) {
                onSelectPort(port.id);
              }
              dragSessionRef.current = {
                fromPort: placement,
                startClientX: event.clientX,
                startClientY: event.clientY,
                snapPort: null,
              };
              document.body.style.cursor = 'grabbing';
              onDragWireChange({
                fromPortId: port.id,
                fromPos: position.clone(),
                cursorPos: position.clone().add(new THREE.Vector3(0, 0.25, 0)),
                color: WIRE_COLORS[port.type],
                snapPort: null,
              });
            }}
          />
        );
      })}
    </>
  );
}

function Terminal({
  port,
  position,
  active,
  target,
  snapped,
  used,
  side,
  enabled,
  onStartDrag,
}: {
  port: CircuitPort;
  position: THREE.Vector3;
  active: boolean;
  target: boolean;
  snapped: boolean;
  used: boolean;
  side: CircuitPort['side'];
  enabled: boolean;
  onStartDrag: (event: ThreeEvent<PointerEvent>) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const color = used
    ? '#69767a'
    : snapped
      ? '#4cf2a8'
      : active
        ? '#f6fbff'
        : target
          ? '#63dba0'
          : WIRE_COLORS[port.type];
  const displayLabel = port.id.startsWith('esc') ? port.pin : port.label;
  const labelSize = Math.max(0.048, Math.min(0.068, 0.26 / Math.max(displayLabel.length, 3)));
  const direction = side === 'left' ? -1 : 1;
  const labelX = direction * 0.21;

  return (
    <group position={position.toArray()}>
      {/* Shrouded terminal housing */}
      <mesh position={[0, 0.012, 0]} castShadow>
        <boxGeometry args={[0.18, 0.065, 0.14]} />
        <meshPhysicalMaterial
          color="#0e171c"
          roughness={0.36}
          metalness={0.34}
          clearcoat={0.28}
          transparent
          opacity={enabled || used ? 1 : 0.45}
        />
      </mesh>
      {/* Interactive gold/color contact pin */}
      <mesh
        onPointerDown={onStartDrag}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
          if (enabled && !used) document.body.style.cursor = 'grab';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        position={[0, 0.056, 0]}
        castShadow
      >
        <boxGeometry
          args={[
            snapped || target || active || hovered ? 0.115 : 0.078,
            snapped || hovered ? 0.044 : 0.032,
            snapped || target || active || hovered ? 0.095 : 0.082,
          ]}
        />
        <meshStandardMaterial
          color={color}
          emissive={snapped || target || active || hovered ? color : '#000000'}
          emissiveIntensity={snapped ? 1.1 : target || active ? 0.72 : hovered ? 0.4 : 0}
          metalness={0.82}
          roughness={0.16}
          transparent
          opacity={enabled || used ? 1 : 0.45}
        />
      </mesh>
      <Text
        position={[0, 0.084, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.042}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        depthOffset={-2}
        outlineWidth={0.0018}
        outlineColor="#081013"
      >
        {port.pin}
      </Text>
      <group>
        <mesh position={[labelX + direction * 0.06, 0.044, 0.05]}>
          <boxGeometry args={[0.29, 0.012, 0.088]} />
          <meshPhysicalMaterial
            color="#0b161c"
            roughness={0.48}
            metalness={0.18}
            transparent
            opacity={0.92}
          />
        </mesh>
        <Text
          position={[labelX, 0.058, 0.05]}
          rotation={[-Math.PI / 2, 0, 0]}
          fontSize={labelSize}
          color="#f2fbf8"
          anchorX={side === 'left' ? 'right' : 'left'}
          anchorY="middle"
          depthOffset={-2}
          maxWidth={0.27}
          outlineWidth={0.0016}
          outlineColor="#071014"
        >
          {displayLabel}
        </Text>
      </group>
    </group>
  );
}

/** Live elastic 3D wire + molded DuPont plug following the pointer during direct Drag-to-Wire. */
function DraggingWireVisual({
  dragWire,
  validTargetIds,
}: {
  dragWire: DragWireState;
  validTargetIds: ReadonlySet<string>;
}) {
  const geometry = useMemo(() => {
    const mid = dragWire.fromPos
      .clone()
      .lerp(dragWire.cursorPos, 0.5)
      .add(new THREE.Vector3(0, 0.58, 0));
    const curve = new THREE.CatmullRomCurve3([dragWire.fromPos, mid, dragWire.cursorPos]);
    return new THREE.TubeGeometry(curve, 36, 0.03, 12, false);
  }, [dragWire.cursorPos, dragWire.fromPos]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const snapValid = dragWire.snapPort ? validTargetIds.has(dragWire.snapPort.port.id) : false;

  return (
    <group raycast={() => null}>
      <mesh geometry={geometry} castShadow>
        <meshPhysicalMaterial
          color={dragWire.color}
          emissive={dragWire.color}
          emissiveIntensity={0.22}
          roughness={0.32}
          metalness={0.08}
          clearcoat={0.25}
        />
      </mesh>
      {/* Molded DuPont/JST plug housing held at cursor tip */}
      <group position={[dragWire.cursorPos.x, dragWire.cursorPos.y + 0.08, dragWire.cursorPos.z]}>
        <mesh castShadow>
          <boxGeometry args={[0.1, 0.12, 0.1]} />
          <meshStandardMaterial color="#141c20" roughness={0.4} metalness={0.24} />
        </mesh>
        <mesh position={[0, 0.075, 0]}>
          <cylinderGeometry args={[0.038, 0.048, 0.06, 12]} />
          <meshStandardMaterial color={dragWire.color} roughness={0.45} />
        </mesh>
      </group>
      {/* Magnetic snap indicator ring & tooltip when hovering near a terminal */}
      {dragWire.snapPort ? (
        <group position={dragWire.snapPort.position.toArray()}>
          <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.14, 0.21, 28]} />
            <meshBasicMaterial
              color={snapValid ? '#38e39a' : '#f06a5b'}
              transparent
              opacity={0.92}
              side={THREE.DoubleSide}
            />
          </mesh>
          <Html position={[0, 0.36, 0]} center distanceFactor={8.5} style={{ pointerEvents: 'none' }}>
            <span
              style={{
                padding: '3px 8px',
                borderRadius: 5,
                border: `1px solid ${snapValid ? '#38e39a' : '#f06a5b'}`,
                background: snapValid ? 'rgba(10, 46, 34, 0.94)' : 'rgba(58, 18, 22, 0.94)',
                color: snapValid ? '#a8f9d6' : '#ffc2ba',
                fontSize: 10,
                fontWeight: 700,
                whiteSpace: 'nowrap',
              }}
            >
              {snapValid
                ? `松手插接 · ${dragWire.snapPort.port.label}`
                : `校验引脚 · ${dragWire.snapPort.port.label}`}
            </span>
          </Html>
        </group>
      ) : null}
    </group>
  );
}

/** Connected wire with molded DuPont/JST plug housings & heat-shrink strain boots at both ends. */
function Cable({
  from,
  to,
  color,
  lane,
}: {
  from: THREE.Vector3;
  to: THREE.Vector3;
  color: string;
  lane: number;
}) {
  const geometry = useMemo(() => createCableGeometry(from, to, 0.032, true, lane), [from, lane, to]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <group>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshPhysicalMaterial color={color} roughness={0.34} metalness={0.08} clearcoat={0.18} />
      </mesh>
      {[from, to].map((pt, idx) => (
        <group key={idx} position={[pt.x, pt.y + 0.065, pt.z]}>
          <mesh castShadow>
            <boxGeometry args={[0.092, 0.11, 0.092]} />
            <meshStandardMaterial color="#141c20" roughness={0.44} metalness={0.24} />
          </mesh>
          <mesh position={[0, 0.072, 0]}>
            <cylinderGeometry args={[0.038, 0.048, 0.055, 12]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function PreviewWire({
  from,
  targets,
}: {
  from: THREE.Vector3 | undefined;
  targets: THREE.Vector3[];
}) {
  const geometries = useMemo(
    () => (from ? targets.map((target, index) => createCableGeometry(from, target, 0.02, true, index)) : []),
    [from, targets]
  );
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries]);

  if (!from) return null;
  return (
    <>
      {geometries.map((geometry, index) => (
        <mesh key={index} geometry={geometry}>
          <meshStandardMaterial
            color="#a8f0ca"
            emissive="#58d697"
            emissiveIntensity={0.35}
            transparent
            opacity={0.62}
            roughness={0.34}
          />
        </mesh>
      ))}
    </>
  );
}

function createCableGeometry(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius = 0.034,
  raised = true,
  lane = 0
) {
  const distance = from.distanceTo(to);
  if (!raised) {
    const middle = from
      .clone()
      .lerp(to, 0.5)
      .add(new THREE.Vector3(0, Math.min(0.14, distance * 0.08), 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([from, middle, to]), 28, radius, 12, false);
  }

  const laneStep = lane === 0 ? 0 : Math.ceil(lane / 2) * (lane % 2 === 1 ? 0.16 : -0.16);
  const bridgeY = Math.max(from.y, to.y) + Math.min(1.35, 0.42 + distance * 0.08 + (lane % 4) * 0.1);
  const liftedFrom = new THREE.Vector3(from.x, bridgeY, from.z);
  const liftedTo = new THREE.Vector3(to.x, bridgeY, to.z);
  const horizontalFirst = Math.abs(to.x - from.x) >= Math.abs(to.z - from.z);
  const channelFrom = horizontalFirst
    ? new THREE.Vector3(from.x, bridgeY, from.z + laneStep)
    : new THREE.Vector3(from.x + laneStep, bridgeY, from.z);
  const channelTo = horizontalFirst
    ? new THREE.Vector3(to.x, bridgeY, from.z + laneStep)
    : new THREE.Vector3(from.x + laneStep, bridgeY, to.z);
  const points = [from, liftedFrom, channelFrom, channelTo, liftedTo, to].filter(
    (point, index, all) => index === 0 || point.distanceToSquared(all[index - 1]) > 0.000001
  );
  const path = createRoundedCablePath(points, 0.18);
  return new THREE.TubeGeometry(path, 72, radius, 12, false);
}

function createRoundedCablePath(points: THREE.Vector3[], maxRadius: number) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  let cursor = points[0];
  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1];
    const corner = points[index];
    const next = points[index + 1];
    const incoming = corner.clone().sub(previous);
    const outgoing = next.clone().sub(corner);
    const radius = Math.min(maxRadius, incoming.length() * 0.28, outgoing.length() * 0.28);
    const before = corner.clone().addScaledVector(incoming.normalize(), -radius);
    const after = corner.clone().addScaledVector(outgoing.normalize(), radius);
    if (cursor.distanceToSquared(before) > 0.000001) path.add(new THREE.LineCurve3(cursor, before));
    path.add(new THREE.QuadraticBezierCurve3(before, corner, after));
    cursor = after;
  }
  const last = points[points.length - 1];
  if (cursor.distanceToSquared(last) > 0.000001) path.add(new THREE.LineCurve3(cursor, last));
  return path;
}

useGLTF.preload(CIRCUIT_WORKBENCH_GLB_URL);
