import { useCallback, useEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';
import {
  Broadcast,
  Camera,
  CubeFocus,
  Eye,
  EyeSlash,
  MapPin,
  MapTrifold,
  NavigationArrow,
} from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { Inline, StatusBadge } from '@/components/ui/primitives';
import { TrainingHeader } from '@/components/workbench';
import type { ScenarioInput } from '@/components/scenarios/model';
import { useScenarioInput } from '@/components/scenarios/useScenarioInput';
import { SurveyingControlDeck } from '@/components/scenarios/surveying/SurveyingControlDeck';
import {
  SurveyingOverlay,
  type SurveyDrawerView,
  type SurveyOverlayView,
} from '@/components/scenarios/surveying/SurveyingOverlay';
import {
  SurveyingScene3D,
  type SurveyCameraMode,
} from '@/components/scenarios/surveying/SurveyingScene3D';
import { SurveyingTopMonitor } from '@/components/scenarios/surveying/SurveyingTopMonitor';
import { useSurveyingSimulation } from '@/components/scenarios/surveying/useSurveyingSimulation';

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
  bottom: 126px;
  display: grid;
  gap: 4px;
  padding: 5px;
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 10px;
  background: rgba(8, 17, 30, 0.88);
  box-shadow: 0 10px 26px rgba(2, 6, 14, 0.38);
  backdrop-filter: blur(12px);

  @media (max-width: 768px) {
    top: 86px;
    right: 8px;
    bottom: auto;
  }
`;

const DockDivider = styled.div`
  height: 1px;
  margin: 2px 4px;
  background: rgba(148, 163, 184, 0.2);
`;

const DockButton = styled.button<{ $active?: boolean }>`
  display: grid;
  width: 38px;
  min-height: 36px;
  place-items: center;
  border: 1px solid ${({ $active }) => ($active ? '#22d3ee' : 'transparent')};
  border-radius: 7px;
  background: ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.2)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#67e8f9' : 'rgba(226, 232, 240, 0.72)')};
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: rgba(34, 211, 238, 0.14);
    color: #f8fafc;
    outline: none;
  }
`;

const Legend = styled.div`
  position: absolute;
  z-index: 8;
  bottom: 124px;
  left: 12px;
  display: flex;
  max-width: calc(100% - 140px);
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid rgba(56, 189, 248, 0.2);
  border-radius: 8px;
  background: rgba(8, 17, 30, 0.78);
  color: rgba(226, 232, 240, 0.82);
  font-size: 10px;
  backdrop-filter: blur(10px);
  pointer-events: none;

  @media (max-width: 768px) {
    bottom: 128px;
    left: 8px;
    max-width: calc(100% - 62px);
    gap: 5px;
    padding: 5px 7px;
    font-size: 9px;
  }
`;

const RampBar = styled.span`
  width: 68px;
  height: 7px;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    #3b82f6 0%,
    #22d3ee 32%,
    #22c55e 58%,
    #f59e0b 82%,
    #ef4444 100%
  );
`;

const ResultsPanel = styled.aside`
  position: absolute;
  z-index: 9;
  top: 14px;
  left: 14px;
  width: min(420px, calc(100% - 92px));
  padding: 14px;
  border: 1px solid rgba(56, 189, 248, 0.3);
  border-radius: 12px;
  background: rgba(7, 19, 33, 0.9);
  color: #e2e8f0;
  box-shadow: 0 14px 34px rgba(2, 6, 14, 0.36);
  backdrop-filter: blur(12px);

  h2 {
    margin: 0;
    color: #f8fafc;
    font-size: 15px;
  }

  p {
    margin: 6px 0 12px;
    color: #94a3b8;
    font-size: 11px;
    line-height: 1.5;
  }

  button {
    min-height: 36px;
    padding: 0 11px;
    border: 1px solid rgba(56, 189, 248, 0.32);
    border-radius: 8px;
    background: rgba(14, 37, 57, 0.92);
    color: #bae6fd;
    cursor: pointer;
  }

  button:hover,
  button:focus-visible {
    border-color: #38bdf8;
    outline: 2px solid rgba(56, 189, 248, 0.36);
    outline-offset: 2px;
  }
`;

export default function SurveyingPage() {
  const navigate = useNavigate();
  const [drawer, setDrawer] = useState<SurveyDrawerView | null>(null);
  const [modalDismissed, setModalDismissed] = useState(false);
  const [cameraMode, setCameraMode] = useState<SurveyCameraMode>('overview');
  const [cameraResetSeq, setCameraResetSeq] = useState(0);
  const [viewMode, setViewMode] = useState<'mission' | 'results'>('mission');
  const [showRoute, setShowRoute] = useState(true);
  const [showPointCloud, setShowPointCloud] = useState(true);
  const [showGcps, setShowGcps] = useState(true);

  const controls = useScenarioInput({ enabled: true });
  const { input, virtualInput, setVirtualInput } = controls;
  const sim = useSurveyingSimulation(input);
  const { state, route, summary, captureNow } = sim;

  const prevPhaseRef = useRef(state.phase);
  useEffect(() => {
    if (prevPhaseRef.current !== state.phase) {
      setModalDismissed(false);
      if (state.phase === 'working') {
        setCameraMode('follow');
      } else if (state.phase === 'preflight') {
        setCameraMode('base');
      } else if (state.phase === 'summary') {
        setCameraMode('overview');
      }
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase]);

  // Spacebar triggers manual photo/scan capture in manual mode
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' && state.phase === 'working' && state.workingMode === 'manual') {
        event.preventDefault();
        captureNow();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.phase, state.workingMode, captureNow]);

  const phaseModal: SurveyOverlayView =
    state.phase === 'briefing'
      ? 'briefing'
      : state.phase === 'preflight'
        ? 'preflight'
        : state.phase === 'summary'
          ? 'summary'
          : null;

  const activeOverlay: SurveyOverlayView = drawer ?? (modalDismissed ? null : phaseModal);

  const setVirtual = useCallback((next: ScenarioInput) => setVirtualInput(next), [setVirtualInput]);

  const handleCameraPick = (mode: SurveyCameraMode) => {
    setCameraMode(mode);
    setCameraResetSeq((seq) => seq + 1);
  };

  const openResultsPreview = () => {
    setDrawer(null);
    setModalDismissed(true);
    setShowPointCloud(true);
    setShowRoute(false);
    setShowGcps(false);
    setViewMode('results');
    handleCameraPick('results');
  };

  const returnToMissionView = () => {
    setViewMode('mission');
    handleCameraPick('overview');
  };

  return (
    <Page>
      <TrainingHeader
        eyebrow="应用场景 / 无人机测绘"
        title="无人机测绘"
        meta="Matrice 350 RTK · 正射 / 倾斜摄影与激光雷达外业仿真"
        status={
          <Inline gap={2}>
            <StatusBadge tone={state.rtkStatus === 'FIX' ? 'success' : 'warning'}>
              RTK {state.rtkStatus}
            </StatusBadge>
          </Inline>
        }
        progress={{
          ariaLabel: '测区覆盖进度',
          label: '测区有效覆盖',
          value: Math.round(summary.coverageRatio * 100),
          detail: `${(summary.coverageRatio * 100).toFixed(1)}%`,
        }}
      />

      <Workbench aria-label="无人机测绘三维实训场">
        <SurveyingScene3D
          state={state}
          route={route}
          viewMode={viewMode}
          showRoute={showRoute}
          showPointCloud={showPointCloud}
          showGcps={showGcps}
          cameraMode={cameraMode}
          cameraResetSeq={cameraResetSeq}
        />

        {viewMode === 'results' ? (
          <ResultsPanel aria-label="三维测绘成果预览">
            <h2>三维高程点云预览</h2>
            <p>
              {summary.coverageRatio > 0
                ? `每个采集覆盖网格显示高程样本点。当前覆盖率 ${(summary.coverageRatio * 100).toFixed(1)}%，已采集 ${state.captureCount} 帧。拖拽旋转、滚轮缩放查看地形与建筑高低。`
                : '当前没有有效覆盖点，请返回测绘现场完成采集后再查看。'}{' '}
              此为教学仿真点云，不是由原始航片重建并导出的测绘成果文件。
            </p>
            <Inline style={{ justifyContent: 'space-between', alignItems: 'center' }} wrap>
              <Inline gap={2} style={{ color: '#94a3b8', fontSize: 10 }}>
                <span>低处</span>
                <RampBar />
                <span>高处</span>
              </Inline>
              <button type="button" onClick={returnToMissionView}>
                返回测绘现场
              </button>
            </Inline>
          </ResultsPanel>
        ) : (
          <>
            <SurveyingTopMonitor
              state={state}
              summary={summary}
              route={route}
              onOpenSop={() => setDrawer((prev) => (prev === 'sop' ? null : 'sop'))}
              onOpenRecords={() => setDrawer((prev) => (prev === 'records' ? null : 'records'))}
              onOpenCurrent={() => {
                if (state.phase === 'working') {
                  sim.togglePause();
                } else {
                  setDrawer(null);
                  setModalDismissed(false);
                }
              }}
              onExit={() => navigate('/scenarios')}
            />

            <Dock aria-label="视角与测绘图层工具">
              <DockButton
                type="button"
                $active={cameraMode === 'overview'}
                title="测区总览视角"
                aria-label="测区总览视角"
                onClick={() => handleCameraPick('overview')}
              >
                <MapTrifold size={18} />
              </DockButton>
              <DockButton
                type="button"
                $active={cameraMode === 'follow'}
                title="无人机跟飞视角"
                aria-label="无人机跟飞视角"
                onClick={() => handleCameraPick('follow')}
              >
                <NavigationArrow size={18} />
              </DockButton>
              <DockButton
                type="button"
                $active={cameraMode === 'base'}
                title="D-RTK 2 基准站视角"
                aria-label="D-RTK 2 基准站视角"
                onClick={() => handleCameraPick('base')}
              >
                <Broadcast size={18} />
              </DockButton>
              <DockButton
                type="button"
                $active={cameraMode === 'payload'}
                title="P1/L2 载荷特写"
                aria-label="P1/L2 载荷特写"
                onClick={() => handleCameraPick('payload')}
              >
                <Camera size={18} />
              </DockButton>

              <DockDivider />

              <DockButton
                type="button"
                $active={showPointCloud}
                title={showPointCloud ? '隐藏实时高程点云' : '显示实时高程点云'}
                aria-label="切换实时高程点云显示"
                onClick={() => setShowPointCloud((prev) => !prev)}
              >
                {showPointCloud ? <Eye size={18} /> : <EyeSlash size={18} />}
              </DockButton>
              <DockButton
                type="button"
                $active={showRoute}
                title={showRoute ? '隐藏三维规划航线' : '显示三维规划航线'}
                aria-label="切换三维规划航线显示"
                onClick={() => setShowRoute((prev) => !prev)}
              >
                <CubeFocus size={18} />
              </DockButton>
              <DockButton
                type="button"
                $active={showGcps}
                title={showGcps ? '隐藏 GCP 像控点标注' : '显示 GCP 像控点标注'}
                aria-label="切换 GCP 像控点标注"
                onClick={() => setShowGcps((prev) => !prev)}
              >
                <MapPin size={18} />
              </DockButton>
            </Dock>

            <Legend aria-label="三维场景图例">
              {showRoute ? (
                <span>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 14,
                      marginRight: 5,
                      borderTop: '2px solid #22d3ee',
                      verticalAlign: 'middle',
                    }}
                  />
                  青线：完整规划航线（未飞航带也会显示）
                </span>
              ) : null}
              <span>
                <span
                  style={{
                    display: 'inline-block',
                    width: 14,
                    height: 2,
                    marginRight: 5,
                    background: 'linear-gradient(90deg, #38bdf8, #fde047)',
                    verticalAlign: 'middle',
                  }}
                />
                蓝/黄扇形：载荷覆盖范围（闪黄提示采集）
              </span>
              {showPointCloud ? (
                <span>
                  彩色点：已扫区域 · 高程 <span>0m</span> <RampBar /> <span>8m+</span>
                </span>
              ) : null}
              <span>滚轮缩放 · 拖拽旋转</span>
            </Legend>

            <SurveyingControlDeck
              state={state}
              input={virtualInput}
              onInputChange={setVirtual}
              onModeChange={sim.setWorkingMode}
              onTogglePause={sim.togglePause}
              onManualCapture={sim.captureNow}
              onFinish={sim.finishAndReturn}
              onOpenCurrent={() => {
                setDrawer(null);
                setModalDismissed(false);
              }}
            />
          </>
        )}

        <SurveyingOverlay
          overlay={activeOverlay}
          state={state}
          route={route}
          summary={summary}
          onClose={() => {
            if (drawer) {
              setDrawer(null);
            } else {
              setModalDismissed(true);
            }
          }}
          onSelectPayload={sim.setPayload}
          onUpdateParams={sim.updateParams}
          onConfirmBriefing={sim.confirmBriefing}
          onToggleCheck={sim.toggleChecklistItem}
          onCompleteChecks={sim.completeAllChecklist}
          onModeChange={sim.setWorkingMode}
          onLaunch={sim.launchMission}
          onViewResults={openResultsPreview}
          onReset={() => {
            setDrawer(null);
            setModalDismissed(false);
            setViewMode('mission');
            sim.resetMission();
          }}
        />
      </Workbench>
    </Page>
  );
}
