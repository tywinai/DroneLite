import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { Button, Panel, Stack } from '@/components/ui/primitives';

export const PREFLIGHT_CHECKS = [
  { id: 'battery', label: '电池安装牢固，电量满足本次作业' },
  { id: 'airframe', label: '桨叶、机臂与电机无裂纹、松动或异物' },
  { id: 'liquid', label: '药液配制正确，药箱、泵体与管路无渗漏' },
  { id: 'nozzle', label: '双喷头通畅，试喷雾化与流量正常' },
  { id: 'positioning', label: 'RTK/GNSS 定位稳定，返航点已记录' },
  { id: 'route', label: '航线、田块边界和障碍安全圈已复核' },
  { id: 'area', label: '作业区人员已疏散，地头起降点保持净空' },
] as const;

const Check = styled.label<{ $checked?: boolean }>`
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  gap: 10px;
  align-items: start;
  padding: 11px 13px;
  border: 1px solid
    ${({ $checked }) =>
      $checked ? 'rgba(16, 185, 129, 0.45)' : 'rgba(148, 163, 184, 0.2)'};
  border-radius: 10px;
  background: ${({ $checked }) =>
    $checked ? 'rgba(16, 185, 129, 0.12)' : 'rgba(15, 25, 41, 0.68)'};
  color: ${({ $checked }) => ($checked ? '#f8fafc' : '#cbd5e1')};
  line-height: 1.5;
  cursor: pointer;

  input {
    width: 18px;
    height: 18px;
    margin-top: 2px;
    accent-color: #10b981;
  }
`;

export function PreflightPanel({ onComplete }: { onComplete: () => void }) {
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const incomplete = useMemo(
    () => PREFLIGHT_CHECKS.filter((item) => !checked.has(item.id)),
    [checked]
  );
  const complete = incomplete.length === 0;

  return (
    <Panel aria-labelledby="crop-preflight-title" style={{ padding: 20 }}>
      <Stack gap={4}>
        <div>
          <h2 id="crop-preflight-title" style={{ margin: 0, fontSize: 20 }}>
            2. 起飞前检查
          </h2>
          <p style={{ margin: '8px 0 0', color: '#94a3b8', lineHeight: 1.65 }}>
            必须逐项实检，不允许用“一键通过”替代。全部确认后才能解锁并起飞。
          </p>
        </div>
        <Stack gap={2}>
          {PREFLIGHT_CHECKS.map((item) => (
            <Check key={item.id} $checked={checked.has(item.id)}>
              <input
                type="checkbox"
                checked={checked.has(item.id)}
                onChange={(event) => {
                  setChecked((current) => {
                    const next = new Set(current);
                    if (event.target.checked) next.add(item.id);
                    else next.delete(item.id);
                    return next;
                  });
                }}
              />
              <span>{item.label}</span>
            </Check>
          ))}
        </Stack>
        <p role="status" style={{ margin: 0, color: complete ? '#6ee7b7' : '#fcd34d' }}>
          {complete
            ? '检查完成，可以解锁起飞。'
            : `尚有 ${incomplete.length} 项未确认，解锁起飞已禁用。`}
        </p>
        <Button disabled={!complete} onClick={onComplete}>
          解锁并起飞
        </Button>
      </Stack>
    </Panel>
  );
}
