import styled from '@emotion/styled';
import {
  ArrowCounterClockwise,
  CheckCircle,
  Compass,
  Play,
  ShieldCheck,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { Button, Inline, Stack, StatusBadge } from '@/components/ui/primitives';
import {
  PAYLOAD_META,
  SURVEY_GCPS,
  computeGsdCm,
  computeLineSpacing,
  computePointDensity,
  evaluateSurveyParams,
  type SurveyParams,
  type SurveyPayloadMode,
  type SurveyWorkingMode,
} from './params';
import type { SurveyRoute } from './route';
import {
  isChecklistComplete,
  type SurveyChecklist,
  type SurveyState,
  type SurveySummary,
} from './simulation';

export type SurveyDrawerView = 'sop' | 'records';
export type SurveyOverlayView = SurveyDrawerView | 'briefing' | 'preflight' | 'summary' | null;

const ModalBackdrop = styled.div`
  position: absolute;
  inset: 0;
  z-index: 12;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(4, 10, 19, 0.72);
  backdrop-filter: blur(8px);
`;

const Dialog = styled.section`
  width: min(740px, 100%);
  max-height: calc(100% - 24px);
  overflow-y: auto;
  padding: 22px 24px;
  border: 1px solid rgba(56, 189, 248, 0.34);
  border-radius: 16px;
  background: rgba(9, 17, 30, 0.96);
  color: #f1f5f9;
  box-shadow: 0 28px 72px rgba(2, 6, 14, 0.68);
`;

const Drawer = styled.aside`
  position: absolute;
  top: 76px;
  right: 12px;
  bottom: 92px;
  z-index: 11;
  width: min(370px, calc(100% - 24px));
  overflow-y: auto;
  padding: 18px;
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 14px;
  background: rgba(9, 17, 30, 0.94);
  color: #f1f5f9;
  box-shadow: 0 20px 54px rgba(2, 6, 14, 0.62);
  backdrop-filter: blur(16px);
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);

  h2 {
    margin: 0;
    font-size: 18px;
    color: #f8fafc;
  }
`;

const CloseBtn = styled.button`
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(148, 163, 184, 0.24);
  border-radius: 8px;
  background: rgba(15, 25, 41, 0.8);
  color: #cbd5e1;
  cursor: pointer;

  &:hover {
    border-color: #22d3ee;
    color: #f8fafc;
  }
`;

const ModeGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  &[data-columns='2'] {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const ModeCard = styled.button<{ $active: boolean }>`
  text-align: left;
  padding: 12px;
  border: 1px solid ${({ $active }) => ($active ? '#22d3ee' : 'rgba(148, 163, 184, 0.2)')};
  border-radius: 10px;
  background: ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.16)' : 'rgba(15, 25, 41, 0.72)')};
  color: #f1f5f9;
  cursor: pointer;

  strong {
    display: block;
    font-size: 13px;
    color: ${({ $active }) => ($active ? '#67e8f9' : '#f8fafc')};
  }

  span {
    display: block;
    margin-top: 4px;
    color: #94a3b8;
    font-size: 11px;
    line-height: 1.45;
  }
`;

const ParamGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const FieldBox = styled.label`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 11px 12px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 10px;
  background: rgba(15, 25, 41, 0.62);
  font-size: 12px;
  color: #cbd5e1;

  div {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  strong {
    color: #67e8f9;
    font-family: ${({ theme }) => theme.typography.mono};
    font-variant-numeric: tabular-nums;
  }

  input[type='range'] {
    width: 100%;
    accent-color: #22d3ee;
  }
`;

const StatStrip = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;

  @media (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const StatCell = styled.div`
  padding: 10px;
  border: 1px solid rgba(56, 189, 248, 0.18);
  border-radius: 9px;
  background: rgba(6, 12, 22, 0.78);

  strong {
    display: block;
    color: #67e8f9;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 16px;
    font-variant-numeric: tabular-nums;
  }

  span {
    display: block;
    margin-top: 2px;
    color: #94a3b8;
    font-size: 11px;
  }
`;

const AdvisoryBox = styled.div<{ $warning: boolean }>`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid
    ${({ $warning }) => ($warning ? 'rgba(245, 158, 11, 0.38)' : 'rgba(16, 185, 129, 0.38)')};
  border-radius: 9px;
  background: ${({ $warning }) =>
    $warning ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.12)'};
  color: ${({ $warning }) => ($warning ? '#fcd34d' : '#6ee7b7')};
  font-size: 12px;
  line-height: 1.5;
`;

const CheckRow = styled.label<{ $checked: boolean }>`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  border: 1px solid
    ${({ $checked }) => ($checked ? 'rgba(16, 185, 129, 0.45)' : 'rgba(148, 163, 184, 0.2)')};
  border-radius: 10px;
  background: ${({ $checked }) =>
    $checked ? 'rgba(16, 185, 129, 0.12)' : 'rgba(15, 25, 41, 0.68)'};
  cursor: pointer;

  input {
    margin-top: 3px;
    accent-color: #10b981;
  }

  strong {
    display: block;
    font-size: 13px;
    color: #f8fafc;
  }

  span {
    display: block;
    margin-top: 3px;
    color: #94a3b8;
    font-size: 12px;
    line-height: 1.5;
  }
`;

const GcpRow = styled.div<{ $locked: boolean }>`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid
    ${({ $locked }) => ($locked ? 'rgba(16, 185, 129, 0.35)' : 'rgba(148, 163, 184, 0.16)')};
  border-radius: 8px;
  background: rgba(15, 25, 41, 0.7);
  font-size: 12px;

  strong {
    color: #f8fafc;
  }

  small {
    display: block;
    color: #94a3b8;
    font-size: 11px;
  }
`;

const CHECKLIST_ITEMS: Array<{ key: keyof SurveyChecklist; title: string; detail: string }> = [
  {
    key: 'rtkBase',
    title: 'D-RTK 2 移动基准站架设与固定解（RTK FIX）',
    detail: '确认西南开阔区三脚架稳固、遮挡角 >15°、卫星数 ≥24 颗，已收敛至厘米级固定解。',
  },
  {
    key: 'gcpLayout',
    title: '6 处像控点（GCP-01 ~ GCP-06）布设核验',
    detail: '4 个外围平高控制点 + 2 个路口检查点均采用黑白棋盘格靶标，避开树荫与阴影。',
  },
  {
    key: 'payloadCal',
    title: '测绘载荷自检与惯导标定（P1 快门 / L2 IMU）',
    detail: '云台水平自检正常、存储卡余量充足、激光安全联锁与曝光模式已校验。',
  },
  {
    key: 'airspace',
    title: '测区最高障碍物（建筑与铁塔）净空核查',
    detail: '规划航高高于东侧三层建筑（6m）与北侧铁塔（9m），风速处于 M350 RTK 允许范围内。',
  },
];

export function SurveyingOverlay({
  overlay,
  state,
  route,
  summary,
  onClose,
  onSelectPayload,
  onUpdateParams,
  onConfirmBriefing,
  onToggleCheck,
  onCompleteChecks,
  onModeChange,
  onLaunch,
  onViewResults,
  onReset,
}: {
  overlay: SurveyOverlayView;
  state: SurveyState;
  route: SurveyRoute;
  summary: SurveySummary;
  onClose: () => void;
  onSelectPayload: (payload: SurveyPayloadMode) => void;
  onUpdateParams: (patch: Partial<SurveyParams>) => void;
  onConfirmBriefing: () => void;
  onToggleCheck: (key: keyof SurveyChecklist) => void;
  onCompleteChecks: () => void;
  onModeChange: (mode: SurveyWorkingMode) => void;
  onLaunch: () => void;
  onViewResults: () => void;
  onReset: () => void;
}) {
  if (!overlay) return null;

  if (overlay === 'briefing') {
    const advisories = evaluateSurveyParams(state.params);
    return (
      <ModalBackdrop>
        <Dialog aria-label="无人机测绘任务参数规划">
          <Header>
            <h2>阶段 1 · 无人机测绘航线与载荷参数规划</h2>
            <CloseBtn type="button" onClick={onClose} aria-label="关闭规划窗口">
              <X size={16} />
            </CloseBtn>
          </Header>

          <Stack gap={4}>
            <ModeGrid>
              {(['ortho', 'oblique', 'lidar'] as SurveyPayloadMode[]).map((mode) => (
                <ModeCard
                  key={mode}
                  type="button"
                  $active={state.params.payload === mode}
                  onClick={() => onSelectPayload(mode)}
                >
                  <strong>{PAYLOAD_META[mode].name}</strong>
                  <span>{PAYLOAD_META[mode].sensor}</span>
                  <span>{PAYLOAD_META[mode].summary}</span>
                </ModeCard>
              ))}
            </ModeGrid>

            <ParamGrid>
              <FieldBox>
                <div>
                  <span>相对航高（AGL）</span>
                  <strong>{state.params.altitude} m</strong>
                </div>
                <input
                  type="range"
                  min={12}
                  max={28}
                  step={1}
                  value={state.params.altitude}
                  onChange={(e) => onUpdateParams({ altitude: Number(e.target.value) })}
                />
              </FieldBox>

              <FieldBox>
                <div>
                  <span>巡航速度</span>
                  <strong>{state.params.speed.toFixed(1)} m/s</strong>
                </div>
                <input
                  type="range"
                  min={3}
                  max={8}
                  step={0.2}
                  value={state.params.speed}
                  onChange={(e) => onUpdateParams({ speed: Number(e.target.value) })}
                />
              </FieldBox>

              <FieldBox>
                <div>
                  <span>航向重叠度（Front Overlap）</span>
                  <strong>{state.params.frontOverlap}%</strong>
                </div>
                <input
                  type="range"
                  min={60}
                  max={90}
                  step={5}
                  value={state.params.frontOverlap}
                  onChange={(e) => onUpdateParams({ frontOverlap: Number(e.target.value) })}
                />
              </FieldBox>

              <FieldBox>
                <div>
                  <span>旁向重叠度（Side Overlap）</span>
                  <strong>{state.params.sideOverlap}%</strong>
                </div>
                <input
                  type="range"
                  min={30}
                  max={85}
                  step={5}
                  value={state.params.sideOverlap}
                  onChange={(e) => onUpdateParams({ sideOverlap: Number(e.target.value) })}
                />
              </FieldBox>
            </ParamGrid>

            <CheckRow $checked={state.params.terrainFollowing}>
              <input
                type="checkbox"
                checked={state.params.terrainFollowing}
                onChange={(e) => onUpdateParams({ terrainFollowing: e.target.checked })}
              />
              <div>
                <strong>开启仿地飞行（DSM Terrain Following）</strong>
                <span>飞越西北丘陵与东北山脊时自动调整高度，保持恒定地面分辨率 GSD 与重叠度。</span>
              </div>
            </CheckRow>

            <StatStrip>
              <StatCell>
                <strong>{computeGsdCm(state.params.altitude).toFixed(2)} cm</strong>
                <span>地面分辨率 GSD</span>
              </StatCell>
              <StatCell>
                <strong>{route.passCount} 条</strong>
                <span>规划航带（间距 {computeLineSpacing(state.params)}m）</span>
              </StatCell>
              <StatCell>
                <strong>{route.estimatedCaptures} 张</strong>
                <span>预计曝光/扫描帧</span>
              </StatCell>
              <StatCell>
                <strong>{computePointDensity(state.params)} pts/m²</strong>
                <span>预计点云/像点密度</span>
              </StatCell>
            </StatStrip>

            <Stack gap={2}>
              {advisories.map((item, idx) => (
                <AdvisoryBox key={idx} $warning={item.level === 'warning'}>
                  {item.level === 'warning' ? (
                    <WarningCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                  ) : (
                    <CheckCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                  )}
                  <span>{item.message}</span>
                </AdvisoryBox>
              ))}
            </Stack>

            <Inline style={{ justifyContent: 'flex-end' }}>
              <Button onClick={onConfirmBriefing}>确认航线规划，进入外业自检</Button>
            </Inline>
          </Stack>
        </Dialog>
      </ModalBackdrop>
    );
  }

  if (overlay === 'preflight') {
    const ready = isChecklistComplete(state.checklist);
    return (
      <ModalBackdrop>
        <Dialog aria-label="外业测绘起飞前检查">
          <Header>
            <h2>阶段 2 · RTK 基准站与外业起飞前检查</h2>
            <CloseBtn type="button" onClick={onClose} aria-label="关闭检查窗口">
              <X size={16} />
            </CloseBtn>
          </Header>

          <Stack gap={3}>
            <div>
              <strong style={{ display: 'block', marginBottom: 8, color: '#cbd5e1', fontSize: 12 }}>
                选择作业方式（起飞后也可切换）
              </strong>
              <ModeGrid data-columns="2">
                <ModeCard
                  type="button"
                  $active={state.workingMode === 'auto'}
                  aria-pressed={state.workingMode === 'auto'}
                  onClick={() => onModeChange('auto')}
                >
                  <strong>自动航线</strong>
                  <span>按青色往复式航带自动采集；可暂停或随时切换手动驾驶。</span>
                </ModeCard>
                <ModeCard
                  type="button"
                  $active={state.workingMode === 'manual'}
                  aria-pressed={state.workingMode === 'manual'}
                  onClick={() => onModeChange('manual')}
                >
                  <strong>手动驾驶</strong>
                  <span>起飞后用 W/A/S/D 或摇杆移动，Q/E 转向；空格或快门按钮采集。</span>
                </ModeCard>
              </ModeGrid>
            </div>

            {CHECKLIST_ITEMS.map((item) => (
              <CheckRow key={item.key} $checked={state.checklist[item.key]}>
                <input
                  type="checkbox"
                  checked={state.checklist[item.key]}
                  onChange={() => onToggleCheck(item.key)}
                />
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                </div>
              </CheckRow>
            ))}

            <Inline style={{ justifyContent: 'space-between', marginTop: 6 }} wrap>
              <Button variant="secondary" onClick={onCompleteChecks}>
                <ShieldCheck size={16} /> 全部核验确认
              </Button>
              <Button disabled={!ready} onClick={onLaunch}>
                <Play size={16} /> 解锁起飞并执行航测
              </Button>
            </Inline>
          </Stack>
        </Dialog>
      </ModalBackdrop>
    );
  }

  if (overlay === 'summary') {
    return (
      <ModalBackdrop>
        <Dialog aria-label="测绘成果与空三精度复盘报告">
          <Header>
            <h2>测绘作业完成 · 空三与精度复盘报告</h2>
            <CloseBtn type="button" onClick={onClose} aria-label="关闭复盘窗口">
              <X size={16} />
            </CloseBtn>
          </Header>

          <Stack gap={4}>
            <Inline style={{ justifyContent: 'space-between' }} wrap>
              <StatusBadge
                tone={
                  summary.coverageRatio >= 0.88 && summary.lockedGcps >= 5 ? 'success' : 'warning'
                }
              >
                综合评定：{summary.grade}
              </StatusBadge>
              <span style={{ color: '#94a3b8', fontSize: 12 }}>
                用时 {Math.round(state.elapsedSeconds)} 秒 · 载荷：
                {PAYLOAD_META[state.params.payload].name}
              </span>
            </Inline>

            <StatStrip>
              <StatCell>
                <strong>{(summary.coverageRatio * 100).toFixed(1)}%</strong>
                <span>有效覆盖率</span>
              </StatCell>
              <StatCell>
                <strong>±{summary.horizontalRmseCm} cm</strong>
                <span>平面检查点中误差</span>
              </StatCell>
              <StatCell>
                <strong>±{summary.verticalRmseCm} cm</strong>
                <span>高程检查点中误差</span>
              </StatCell>
              <StatCell>
                <strong>
                  {summary.lockedGcps}/{summary.totalGcps}
                </strong>
                <span>GCP 像控点刺点锁定</span>
              </StatCell>
            </StatStrip>

            <Stack gap={2}>
              {summary.recommendations.map((rec, idx) => (
                <AdvisoryBox key={idx} $warning={summary.coverageRatio < 0.85}>
                  <Compass size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{rec}</span>
                </AdvisoryBox>
              ))}
            </Stack>

            <span style={{ color: '#94a3b8', fontSize: 11, lineHeight: 1.5 }}>
              点击“查看三维成果预览”会切换到独立点云视图：隐藏无人机、航线和场景模型，拖拽旋转、滚轮缩放查看高程。这里展示的是教学仿真点云，不是由原始航片空三重建并导出的成果文件。
            </span>

            <Inline style={{ justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={onViewResults}>
                查看三维成果预览
              </Button>
              <Button onClick={onReset}>
                <ArrowCounterClockwise size={16} /> 重新规划测绘任务
              </Button>
            </Inline>
          </Stack>
        </Dialog>
      </ModalBackdrop>
    );
  }

  // Side Drawers: 'sop' or 'records'
  return (
    <Drawer aria-label={overlay === 'sop' ? '测绘标准作业流程' : '测绘像控点与实时数据'}>
      <Header>
        <h2>{overlay === 'sop' ? '无人机测绘外业 SOP' : '像控点（GCP）与采集数据'}</h2>
        <CloseBtn type="button" onClick={onClose} aria-label="关闭侧栏">
          <X size={16} />
        </CloseBtn>
      </Header>

      {overlay === 'sop' ? (
        <Stack gap={3} style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.65 }}>
          <div>
            <strong style={{ color: '#67e8f9' }}>1. 载荷选型与重叠度设计</strong>
            <p style={{ margin: '4px 0 0' }}>
              正射影像推荐航向 75% / 旁向 65%；三维倾斜摄影需开启井字形交叉航线并设 ≥80% /
              75%；LiDAR 激光雷达需保证条带旁向 ≥30% 便于惯导检校拼接。
            </p>
          </div>
          <div>
            <strong style={{ color: '#67e8f9' }}>2. D-RTK 2 基站与像控点布设</strong>
            <p style={{ margin: '4px 0 0' }}>
              基站架设于开阔平坦处（高度角
              &gt;15°无遮挡）；像控点均匀分布在测区四角外扩处及内部明显道路标志处，用于空三绝对定向与精度检核。
            </p>
          </div>
          <div>
            <strong style={{ color: '#67e8f9' }}>3. 仿地飞行与数据复盘</strong>
            <p style={{ margin: '4px 0 0' }}>
              遇起伏丘陵开启仿地飞行保持恒定 GSD；采集完毕后核查有效覆盖率、GCP
              刺点数量与平面/高程检查点中误差（RMSE）。
            </p>
          </div>
          <Button variant="secondary" onClick={onReset}>
            <ArrowCounterClockwise size={15} /> 重置并重新规划
          </Button>
        </Stack>
      ) : (
        <Stack gap={2}>
          <StatStrip style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <StatCell>
              <strong>{state.captureCount} 张</strong>
              <span>已采集航片</span>
            </StatCell>
            <StatCell>
              <strong>{(state.pointCount / 1000).toFixed(1)}k</strong>
              <span>估算采样点数</span>
            </StatCell>
          </StatStrip>

          <strong style={{ fontSize: 12, color: '#67e8f9', marginTop: 6 }}>
            6 处像控点（GCP）刺点状态
          </strong>
          {SURVEY_GCPS.map((gcp) => {
            const hits = state.gcpHits[gcp.id] ?? 0;
            const locked = hits >= 2;
            return (
              <GcpRow key={gcp.id} $locked={locked}>
                <div>
                  <strong>
                    {gcp.id} · {gcp.label}
                  </strong>
                  <small>
                    {gcp.zone} · {gcp.role === 'control' ? '平高控制点' : '独立检查点'}
                  </small>
                </div>
                <StatusBadge tone={locked ? 'success' : 'warning'}>
                  {locked ? `已锁定 (${hits})` : `观测 ${hits}/2`}
                </StatusBadge>
              </GcpRow>
            );
          })}
        </Stack>
      )}
    </Drawer>
  );
}
