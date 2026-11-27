import { useCallback, useEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { Eye, EyeSlash, MapTrifold, NavigationArrow, ShieldCheck } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { Inline, StatusBadge } from '@/components/ui/primitives';
import { TrainingHeader } from '@/components/workbench';
import type { ScenarioInput } from '@/components/scenarios/model';
import { useScenarioInput } from '@/components/scenarios/useScenarioInput';
import { CropControlDeck } from '@/components/scenarios/crop/CropControlDeck';
import { CropScene3D, type CropCameraMode } from '@/components/scenarios/crop/CropScene3D';
import { CropTopMonitor } from '@/components/scenarios/crop/CropTopMonitor';
import {
  CropWorkbenchOverlay,
  type CropDrawerView,
  type CropOverlayView,
} from '@/components/scenarios/crop/CropWorkbenchOverlay';
import { useCropSimulation } from '@/components/scenarios/crop/useCropSimulation';

const Page = styled.div`
  min-width: 0;
  height: calc(100dvh - ${({ theme }) => theme.sizes.trainingTopbar});
  min-height: 620px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    height: max(600px, calc(100dvh - 148px));
    min-height: 600px;
  }
`;

const Workbench = styled.section`
  position: relative;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  border-radius: 0;
  background: ${({ theme }) => theme.lab.canvas};
`;

const Dock = styled.div`
  position: absolute;
  z-index: 9;
  right: 12px;
  bottom: 128px;
  display: grid;
  gap: 4px;
  padding: 4px;
  border: 1px solid rgba(222, 236, 244, 0.2);
  border-radius: 10px;
  background: rgba(8, 24, 35, 0.84);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(10px);

  @media (max-width: 768px) {
    top: 92px;
    right: 8px;
    bottom: auto;
  }
`;

const DockButton = styled.button<{ $active?: boolean }>`
  display: grid;
  width: 38px;
  min-height: 38px;
  place-items: center;
  border: 1px solid ${({ $active }) => ($active ? '#70d1b9' : 'transparent')};
  border-radius: 7px;
  background: ${({ $active }) => ($active ? 'rgba(112, 209, 185, 0.16)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#f3f7f9' : 'rgba(243,247,249,.68)')};
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: rgba(243, 247, 249, 0.12);
    outline: none;
  }

  @media (max-width: 768px) {
    width: 42px;
    min-height: 42px;
  }
`;

const Legend = styled.div`
  position: absolute;
  z-index: 8;
  bottom: 126px;
  left: 12px;
  display: flex;
  max-width: calc(100% - 150px);
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border: 1px solid rgba(222, 236, 244, 0.18);
  border-radius: 8px;
  background: rgba(8, 24, 35, 0.72);
  color: rgba(243, 247, 249, 0.72);
  font-size: 10px;
  backdrop-filter: blur(8px);

  span {
    white-space: nowrap;
  }
  i {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  .route {
    background: #5ff0a7;
  }
  .dose {
    background: #f0c04a;
  }
  .hazard {
    background: #ef665b;
  }

  @media (max-width: 768px) {
    bottom: 105px;
    left: 8px;
    gap: 5px;
    padding: 5px 6px;
    font-size: 8px;
  }
`;

const phaseLabels = {
  briefing: '参数规划',
  preflight: '起飞前检查',
  takeoff: '起飞爬升',
  working: '田间作业',
  returning: '返航',
  refilling: '地头加药',
  landing: '降落',
  summary: '作业总结',
} as const;

export default function CropProtectionPage() {
  const navigate = useNavigate();
  const [cameraMode, setCameraMode] = useState<CropCameraMode>('follow');
  const [cameraResetSeq, setCameraResetSeq] = useState(0);
  const selectCameraMode = useCallback((mode: CropCameraMode) => {
    setCameraMode(mode);
    setCameraResetSeq((seq) => seq + 1);
  }, []);
  const [drawerView, setDrawerView] = useState<CropDrawerView | null>(null);
  const [overlayView, setOverlayView] = useState<CropOverlayView | null>('briefing');
  const [viewOptions, setViewOptions] = useState({
    showRoute: true,
    showHeatmap: true,
    showSafety: true,
  });
  const [logs, setLogs] = useState<string[]>(['场景已载入，等待完成参数规划。']);
  const lastPhase = useRef<string>('briefing');
  const lastTrigger = useRef<HTMLElement | null>(null);
  const actionsRef = useRef<{ spray: () => void; pause: () => void }>({
    spray: () => undefined,
    pause: () => undefined,
  });
  const onSprayToggle = useCallback(() => actionsRef.current.spray(), []);
  const onPauseToggle = useCallback(() => actionsRef.current.pause(), []);
  const controls = useScenarioInput({ enabled: true, onSprayToggle, onPauseToggle });
  const simulation = useCropSimulation(controls.input);
  actionsRef.current = {
    spray: simulation.toggleManualSpray,
    pause: simulation.togglePause,
  };
  const { state } = simulation;
  const exit = () => navigate('/scenarios');
  const addLog = useCallback((message: string) => {
    setLogs((current) => [message, ...current].slice(0, 8));
  }, []);
  const openDrawer = (view: CropDrawerView) => {
    setOverlayView(null);
    setDrawerView((current) => (current === view ? null : view));
  };
  const openOverlay = (view: CropOverlayView) => {
    setDrawerView(null);
    setOverlayView(view);
  };
  const closePanels = useCallback(() => {
    setDrawerView(null);
    setOverlayView(null);
    window.requestAnimationFrame(() => lastTrigger.current?.focus());
  }, []);
  const setInput = useCallback((next: ScenarioInput) => controls.setVirtualInput(next), [controls]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    if (drawerView || overlayView) document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerView, overlayView]);

  useEffect(() => {
    const phase = state.phase;
    const returnPurpose = state.returnPurpose;
    if (lastPhase.current === phase) return;
    const messages: Partial<Record<typeof phase, string>> = {
      preflight: '参数已确认，进入起飞前逐项检查。',
      takeoff: '检查完成，已解锁并开始自动爬升。',
      working: '已进入田间作业航段。',
      returning:
        returnPurpose === 'refill'
          ? '低药量触发返航，准备地头加药。'
          : '作业结束或低电量，正在返航降落。',
      refilling: '已到达加药点，完成加药后将从断点续喷。',
      landing: '已进入降落流程。',
      summary: '作业完成，已生成本次复盘数据。',
    };
    addLog(messages[phase] ?? `进入${phaseLabels[phase]}阶段。`);
    lastPhase.current = phase;
    if (phase === 'preflight') setOverlayView('preflight');
    if (phase === 'summary') setOverlayView('summary');
  }, [addLog, state.phase, state.returnPurpose]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && (drawerView || overlayView)) closePanels();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closePanels, drawerView, overlayView]);

  const actionForCurrent = () => {
    if (state.phase === 'briefing') openOverlay('briefing');
    else if (state.phase === 'preflight') openOverlay('preflight');
    else if (state.phase === 'summary') openOverlay('summary');
    else if (state.phase === 'working') simulation.togglePause();
  };

  return (
    <>
      <TrainingHeader
        eyebrow="实训模块 / 植保作业仿真"
        title="植保无人机标准作业"
        meta="800 m² 教学田块 · 自动航线 / 手动作业 · 结果仅保留在当前页面"
        status={
          <Inline wrap>
            <StatusBadge
              tone={state.phase === 'summary' ? 'success' : state.paused ? 'warning' : 'info'}
            >
              {state.paused ? '已暂停' : phaseLabels[state.phase]}
            </StatusBadge>
            <StatusBadge>{state.working.mode === 'auto' ? '自动航线' : '手动作业'}</StatusBadge>
          </Inline>
        }
        progress={{
          ariaLabel: '植保作业流程进度',
          label: `当前：${phaseLabels[state.phase]}`,
          value:
            state.phase === 'summary'
              ? 100
              : state.phase === 'briefing'
                ? 0
                : simulation.summary.coverageRatio * 100,
          detail: `${phaseLabels[state.phase]} · ${Math.round(simulation.summary.coverageRatio * 100)}% 达标覆盖`,
        }}
      />
      <Page>
        <Workbench aria-label="植保无人机标准作业主工作台">
          <CropScene3D
            state={state}
            doseGrid={simulation.doseGrid}
            route={simulation.route}
            showHeatmap={viewOptions.showHeatmap}
            showRoute={viewOptions.showRoute}
            showSafety={viewOptions.showSafety}
            cameraMode={cameraMode}
            cameraResetSeq={cameraResetSeq}
          />
          <CropTopMonitor
            state={state}
            summary={simulation.summary}
            route={simulation.route}
            onOpenSop={() => openDrawer('sop')}
            onOpenRecords={() => openDrawer('records')}
            onOpenCurrent={actionForCurrent}
            onExit={exit}
          />
          <Dock aria-label="植保场景工具">
            <DockButton
              type="button"
              $active={cameraMode === 'follow'}
              aria-label="作业跟随视角"
              title="作业跟随视角（点击复位）"
              onClick={() => selectCameraMode('follow')}
            >
              <NavigationArrow size={18} />
            </DockButton>
            <DockButton
              type="button"
              $active={cameraMode === 'overview'}
              aria-label="全田俯视视角"
              title="全田俯视视角（点击复位）"
              onClick={() => selectCameraMode('overview')}
            >
              <MapTrifold size={18} />
            </DockButton>
            <DockButton
              type="button"
              $active={cameraMode === 'home'}
              aria-label="起降点观察视角"
              title="起降点观察视角（点击复位）"
              onClick={() => selectCameraMode('home')}
            >
              <ShieldCheck size={18} />
            </DockButton>
            <DockButton
              type="button"
              $active={viewOptions.showRoute}
              aria-label={viewOptions.showRoute ? '隐藏规划航线' : '显示规划航线'}
              title="切换规划航线"
              onClick={() => setViewOptions((v) => ({ ...v, showRoute: !v.showRoute }))}
            >
              <NavigationArrow size={18} />
            </DockButton>
            <DockButton
              type="button"
              $active={viewOptions.showHeatmap}
              aria-label={viewOptions.showHeatmap ? '隐藏剂量热力图' : '显示剂量热力图'}
              title="切换剂量热力图"
              onClick={() => setViewOptions((v) => ({ ...v, showHeatmap: !v.showHeatmap }))}
            >
              {viewOptions.showHeatmap ? <EyeSlash size={18} /> : <Eye size={18} />}
            </DockButton>
            <DockButton
              type="button"
              $active={viewOptions.showSafety}
              aria-label={viewOptions.showSafety ? '隐藏障碍安全圈' : '显示障碍安全圈'}
              title="切换障碍安全圈"
              onClick={() => setViewOptions((v) => ({ ...v, showSafety: !v.showSafety }))}
            >
              <ShieldCheck size={18} />
            </DockButton>
          </Dock>
          <Legend aria-label="场景图例">
            <span>
              <i className="route" /> 已完成/规划航线
            </span>
            <span>
              <i className="dose" /> 当前喷幅
            </span>
            <span>
              <i className="hazard" /> 障碍安全圈
            </span>
          </Legend>
          <CropControlDeck
            state={state}
            input={controls.virtualInput}
            onInputChange={setInput}
            onModeChange={(mode) => {
              simulation.setMode(mode);
              addLog(mode === 'auto' ? '切换为自动航线作业。' : '切换为手动作业。');
            }}
            onTogglePause={() => {
              simulation.togglePause();
              addLog(state.paused ? '恢复作业。' : '暂停作业。');
            }}
            onToggleSpray={() => {
              simulation.toggleManualSpray();
              addLog(state.sprayOn ? '关闭手动喷洒。' : '开启手动喷洒。');
            }}
            onFinish={() => {
              simulation.finishManually();
              addLog('手动结束作业，返航降落。');
            }}
            onOpenCurrent={actionForCurrent}
          />
          <CropWorkbenchOverlay
            drawerView={drawerView}
            overlayView={overlayView}
            state={state}
            summary={simulation.summary}
            route={simulation.route}
            doseGrid={simulation.doseGrid}
            logs={logs}
            params={state.params}
            onClose={closePanels}
            onOpenOverlay={openOverlay}
            onConfirmParameters={(params) => {
              simulation.confirmParameters(params);
              addLog('已确认作业参数。');
            }}
            onCompletePreflight={() => {
              simulation.completePreflight();
              addLog('起飞前检查已完成。');
            }}
            onReset={() => {
              simulation.reset();
              setLogs(['作业已复位，等待重新规划。']);
              setOverlayView('briefing');
            }}
            onExit={exit}
          />
        </Workbench>
      </Page>
    </>
  );
}
