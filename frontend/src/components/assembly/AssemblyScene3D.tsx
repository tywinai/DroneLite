import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import styled from '@emotion/styled';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import {
  ArrowCounterClockwise,
  ArrowsOut,
  Crosshair,
  Cube,
  Eye,
  Package,
  PlugsConnected,
  Wrench,
} from '@phosphor-icons/react';
import { ACESFilmicToneMapping, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { StudioEnvironment } from '@/components/3d/StudioEnvironment';
import { IconButton } from '@/components/ui/primitives';
import { getAssemblyRenderItems, type Vector3Tuple } from './model';
import { AssemblySceneFallback } from './AssemblySceneFallback';
import { AssemblyModel } from './scene/AssemblyModel';
import { ScrewdriverAction } from './scene/ScrewdriverAction';
import { WorkbenchEnvironment } from './scene/WorkbenchEnvironment';
import { WorkbenchPartsTray } from './scene/WorkbenchPartsTray';
import {
  buildAssemblyWireBundles,
  getSlotWorldPosition,
  WORKBENCH_SURFACE_Y,
} from './scene/workbenchLayout';

type WorkbenchCameraPreset = 'bench' | 'jig' | 'tray' | 'top';

const CAMERA_PRESETS: Record<
  WorkbenchCameraPreset,
  { pos: Vector3Tuple; target: Vector3Tuple; label: string }
> = {
  bench: {
    pos: [0.35, 5.4, 8.2],
    target: [-0.85, -0.55, 0.15],
    label: '工作台',
  },
  jig: {
    pos: [4.2, 3.3, 4.4],
    target: [0, -0.22, 0],
    label: '装调区',
  },
  tray: {
    pos: [-4.4, 3.6, 4.1],
    target: [-4.45, -1.05, 0.15],
    label: '零件盘',
  },
  top: {
    pos: [-0.55, 8.4, 2.1],
    target: [-0.55, -0.85, 0.1],
    label: '俯视',
  },
};

const Shell = styled.div`
  position: relative;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  height: 100%;
  min-height: 560px;
  overflow: hidden;
  border: 1px solid rgba(222, 236, 244, 0.18);
  border-radius: ${({ theme }) => theme.radii.md};
  background: radial-gradient(
    circle at 50% 25%,
    rgba(46, 70, 86, 0.92) 0%,
    rgba(22, 35, 46, 0.98) 58%,
    #111c26 100%
  );

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: 540px;
  }
`;

const CameraDock = styled.div`
  position: absolute;
  right: 12px;
  top: 146px;
  z-index: 6;
  display: grid;
  gap: 3px;
  padding: 5px;
  border: 1px solid rgba(222, 236, 244, 0.22);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.86);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.26);
  backdrop-filter: blur(10px);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    top: auto;
    bottom: 180px;
  }
`;

const CameraDockTitle = styled.div`
  padding: 2px 6px 4px;
  border-bottom: 1px solid rgba(222, 236, 244, 0.14);
  color: rgba(243, 247, 249, 0.65);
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
  background: ${({ $active }) => ($active ? 'rgba(112, 209, 185, 0.18)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#f3f7f9' : 'rgba(243, 247, 249, 0.76)')};
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: rgba(243, 247, 249, 0.12);
    color: #ffffff;
    outline: none;
  }
`;

const Toolbar = styled.div`
  position: absolute;
  right: 12px;
  bottom: 126px;
  z-index: 5;
  display: flex;
  gap: 3px;
  padding: 3px;
  border: 1px solid rgba(222, 236, 244, 0.2);
  border-radius: ${({ theme }) => theme.radii.sm};
  background: rgba(8, 24, 35, 0.84);
  backdrop-filter: blur(10px);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    bottom: 132px;
  }
`;

const SceneButton = styled(IconButton)`
  width: 36px;
  height: 36px;
  min-height: 36px;
  border-color: transparent;
  background: transparent;
  color: rgba(243, 247, 249, 0.78);

  &:hover:not(:disabled) {
    background: rgba(243, 247, 249, 0.12);
    color: ${({ theme }) => theme.colors.textInverse};
  }
`;

const HarnessStatusBar = styled.div<{ $pending: boolean }>`
  position: absolute;
  top: 70px;
  left: 12px;
  z-index: 6;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(500px, calc(100% - 140px));
  padding: 5px 10px;
  border: 1px solid
    ${({ $pending }) => ($pending ? 'rgba(82, 224, 196, 0.55)' : 'rgba(112, 209, 185, 0.35)')};
  border-radius: 7px;
  background: rgba(8, 26, 36, 0.88);
  color: ${({ $pending }) => ($pending ? '#a8f6e4' : '#c6e8de')};
  font-size: 11px;
  font-weight: 600;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.24);
  backdrop-filter: blur(10px);
`;

const QuickWireButton = styled.button`
  padding: 3px 8px;
  border: 1px solid rgba(82, 224, 196, 0.65);
  border-radius: 5px;
  background: rgba(82, 224, 196, 0.16);
  color: #e6fff9;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background: rgba(82, 224, 196, 0.28);
  }
`;

function supportsWebGL() {
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

function WorkbenchCameraRig({
  preset,
  presetSeq,
  draggingPart,
  controlsRef,
}: {
  preset: WorkbenchCameraPreset;
  presetSeq: number;
  draggingPart: boolean;
  controlsRef: RefObject<OrbitControlsImpl>;
}) {
  const { camera, size } = useThree();
  const transitioningRef = useRef(true);
  const desiredPos = useMemo(() => new Vector3(), []);
  const desiredTarget = useMemo(() => new Vector3(), []);

  useEffect(() => {
    const compact = size.width <= 560;
    if (camera instanceof PerspectiveCamera) {
      camera.fov = compact ? 46 : 39;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width]);

  useEffect(() => {
    transitioningRef.current = true;
  }, [preset, presetSeq]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (transitioningRef.current && !draggingPart) {
      const cfg = CAMERA_PRESETS[preset];
      const compactScale = size.width <= 560 ? 1.2 : 1.0;
      desiredPos.set(cfg.pos[0] * compactScale, cfg.pos[1] * compactScale, cfg.pos[2] * compactScale);
      desiredTarget.set(...cfg.target);
      const alpha = 1 - Math.exp(-5.2 * delta);
      camera.position.lerp(desiredPos, alpha);
      controls.target.lerp(desiredTarget, alpha);
      if (
        camera.position.distanceTo(desiredPos) < 0.06 &&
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
      enabled={!draggingPart}
      enableDamping
      dampingFactor={0.08}
      enablePan
      enableZoom
      enableRotate
      minDistance={2.2}
      maxDistance={15.5}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI * 0.46}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
}

export function AssemblyScene3D({
  placedByStep,
  completedSlotsByStep,
  currentStepId,
  activeSlotId,
  selectedPartId = null,
  onSelectSlot,
  onSelectPart,
  onAttemptInstall,
}: {
  placedByStep: Record<string, string>;
  completedSlotsByStep: Record<string, string[]>;
  currentStepId: string | null;
  activeSlotId: string | null;
  selectedPartId?: string | null;
  onSelectSlot: (slotId: string) => void;
  onSelectPart?: (partId: string) => void;
  onAttemptInstall?: (partId: string, slotId: string) => void;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const webgl = useMemo(supportsWebGL, []);
  const [exploded, setExploded] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<WorkbenchCameraPreset>('bench');
  const [cameraPresetSeq, setCameraPresetSeq] = useState(0);
  const [draggingPart, setDraggingPart] = useState(false);
  const [draggingWire, setDraggingWire] = useState(false);
  const [pluggedWireIds, setPluggedWireIds] = useState<Set<string>>(() => new Set());
  const [animatingTargetId, setAnimatingTargetId] = useState<string | null>(null);
  const [driverEvent, setDriverEvent] = useState<{
    key: string;
    pos: Vector3Tuple;
  } | null>(null);
  const previousInstalled = useRef<Set<string>>(new Set());

  const { installed, pending } = useMemo(
    () => getAssemblyRenderItems(placedByStep, completedSlotsByStep),
    [completedSlotsByStep, placedByStep]
  );

  const wireBundles = useMemo(
    () => buildAssemblyWireBundles(installed, exploded),
    [exploded, installed]
  );
  const unpluggedBundles = useMemo(
    () => wireBundles.filter((bundle) => !pluggedWireIds.has(bundle.id)),
    [pluggedWireIds, wireBundles]
  );
  const nextUnpluggedWire = unpluggedBundles[0] ?? null;

  // Clear plugged wires when the user resets the assembly
  useEffect(() => {
    if (installed.length === 0 && pluggedWireIds.size > 0) {
      setPluggedWireIds(new Set());
    }
  }, [installed.length, pluggedWireIds.size]);

  const handlePlugWire = useCallback((wireId: string) => {
    setPluggedWireIds((prev) => {
      if (prev.has(wireId)) return prev;
      const next = new Set(prev);
      next.add(wireId);
      return next;
    });
  }, []);

  useEffect(() => {
    const current = new Set(installed.map((item) => item.id));
    const addedItem = installed.find((item) => !previousInstalled.current.has(item.id)) ?? null;
    previousInstalled.current = current;
    if (addedItem) {
      setAnimatingTargetId(addedItem.id);
      setDriverEvent({
        key: `${addedItem.id}-${Date.now()}`,
        pos: getSlotWorldPosition(addedItem, exploded),
      });
      const timer = window.setTimeout(() => setAnimatingTargetId(null), 900);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [exploded, installed]);

  const selectPreset = useCallback((next: WorkbenchCameraPreset) => {
    setCameraPreset(next);
    setCameraPresetSeq((seq) => seq + 1);
  }, []);

  if (!webgl) {
    return (
      <AssemblySceneFallback
        installed={installed}
        pending={pending}
        currentStepId={currentStepId}
        activeSlotId={activeSlotId}
        onSelectSlot={onSelectSlot}
      />
    );
  }

  return (
    <Shell aria-label="可旋转与拖拽装配的三维实验工作台">
      {/* Step-by-step Physical Cable Harness Status Bar (manual drag-to-plug only) */}
      {wireBundles.length > 0 ? (
        <HarnessStatusBar $pending={unpluggedBundles.length > 0} role="status">
          <PlugsConnected size={15} weight="bold" aria-hidden="true" />
          <span>
            {nextUnpluggedWire
              ? `逐步物理接线（剩 ${unpluggedBundles.length} 组）：按住「${nextUnpluggedWire.label}」插头拖入「${nextUnpluggedWire.targetLabel}」`
              : `机载物理线束已全部逐条插接完成（${wireBundles.length}/${wireBundles.length}）`}
          </span>
          {nextUnpluggedWire ? (
            <QuickWireButton type="button" onClick={() => selectPreset('jig')}>
              聚焦装调区
            </QuickWireButton>
          ) : null}
        </HarnessStatusBar>
      ) : null}

      {/* Right-side Workbench Camera Presets ("视角定位") */}
      <CameraDock aria-label="视角定位">
        <CameraDockTitle>视角定位</CameraDockTitle>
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
          $active={cameraPreset === 'jig'}
          onClick={() => selectPreset('jig')}
        >
          <Crosshair size={14} aria-hidden="true" />
          <span>装调区</span>
        </PresetButton>
        <PresetButton
          type="button"
          $active={cameraPreset === 'tray'}
          onClick={() => selectPreset('tray')}
        >
          <Package size={14} aria-hidden="true" />
          <span>零件盘</span>
        </PresetButton>
        <PresetButton
          type="button"
          $active={cameraPreset === 'top'}
          onClick={() => selectPreset('top')}
        >
          <Eye size={14} aria-hidden="true" />
          <span>俯视图</span>
        </PresetButton>
      </CameraDock>

      <Toolbar aria-label="装配场景控制">
        <SceneButton
          type="button"
          variant="ghost"
          aria-label="复位视角"
          title="复位视角"
          onClick={() => selectPreset('bench')}
        >
          <ArrowCounterClockwise weight="bold" aria-hidden="true" />
        </SceneButton>
        <SceneButton
          type="button"
          variant="ghost"
          aria-label={exploded ? '切换到合体视图' : '切换到分解视图'}
          title={exploded ? '合体视图' : '分解视图'}
          onClick={() => setExploded((value) => !value)}
        >
          {exploded ? (
            <Cube weight="bold" aria-hidden="true" />
          ) : (
            <ArrowsOut weight="bold" aria-hidden="true" />
          )}
        </SceneButton>
      </Toolbar>

      <Canvas
        camera={{ position: CAMERA_PRESETS.bench.pos, fov: 39, near: 0.1, far: 80 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.08 }}
        shadows
      >
        <color attach="background" args={['#1a2733']} />
        <fog attach="fog" args={['#1a2733', 16, 32]} />
        <StudioEnvironment preset="workbench" />
        <ambientLight intensity={0.48} />
        <hemisphereLight args={['#eef6fb', '#4e3f2f', 0.85]} />
        <directionalLight
          position={[4.2, 8.8, 4.6]}
          intensity={2.35}
          color="#fff7ea"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.0003}
          shadow-normalBias={0.025}
          shadow-camera-near={1}
          shadow-camera-far={24}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={7}
          shadow-camera-bottom={-7}
        />
        <directionalLight position={[-6.5, 4.2, -3.2]} intensity={0.78} color="#9ad2ee" />
        <pointLight position={[0, 4.2, -3.8]} intensity={0.55} color="#ffd99a" />

        {/* Blender-Sculpted Lab Workbench + Central Drone + Draggable Parts Tray + Hex Driver */}
        <Suspense fallback={null}>
          <WorkbenchEnvironment />
          <AssemblyModel
            installed={installed}
            pending={pending}
            currentStepId={currentStepId}
            activeSlotId={activeSlotId}
            exploded={exploded}
            animatingTargetId={animatingTargetId}
            onSelectSlot={onSelectSlot}
            wireBundles={wireBundles}
            pluggedWireIds={pluggedWireIds}
            onWireDragChange={setDraggingWire}
            onPlugWire={handlePlugWire}
          />
          <WorkbenchPartsTray
            pending={pending}
            currentStepId={currentStepId}
            selectedPartId={selectedPartId}
            exploded={exploded}
            onDragChange={setDraggingPart}
            onSelectPart={onSelectPart}
            onAttemptInstall={onAttemptInstall}
          />
          <ScrewdriverAction
            position={driverEvent?.pos ?? null}
            triggerKey={driverEvent?.key ?? null}
          />
        </Suspense>

        <ContactShadows
          position={[0, WORKBENCH_SURFACE_Y + 0.032, 0]}
          opacity={0.42}
          scale={15}
          blur={2.1}
          far={4.6}
          resolution={512}
          frames={1}
        />

        <WorkbenchCameraRig
          preset={cameraPreset}
          presetSeq={cameraPresetSeq}
          draggingPart={draggingPart || draggingWire}
          controlsRef={controls}
        />
      </Canvas>
    </Shell>
  );
}
