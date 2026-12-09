import type { ReactNode } from 'react';
import styled from '@emotion/styled';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Surface = 'default' | 'subtle' | 'inverse';
type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const buttonBackground: Record<ButtonVariant, string> = {
  primary: 'accent',
  secondary: 'surface',
  ghost: 'transparent',
  danger: 'danger',
};

export const Button = styled.button<{ variant?: ButtonVariant }>`
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: 0 ${({ theme }) => theme.spacing[4]};
  border: 1px solid
    ${({ theme, variant = 'primary' }) =>
      variant === 'primary'
        ? theme.colors.accent
        : variant === 'danger'
          ? theme.colors.danger
          : variant === 'ghost'
            ? 'transparent'
            : theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, variant = 'primary' }) => {
    const key = buttonBackground[variant];
    return key === 'transparent' ? 'transparent' : theme.colors[key as 'accent' | 'surface' | 'danger'];
  }};
  color: ${({ theme, variant = 'primary' }) =>
    variant === 'primary' || variant === 'danger' ? theme.colors.textInverse : theme.colors.text};
  font-size: 14px;
  font-weight: 650;
  cursor: pointer;
  transition:
    transform ${({ theme }) => theme.transitions.fast},
    background-color ${({ theme }) => theme.transitions.fast},
    border-color ${({ theme }) => theme.transitions.fast};

  &:hover:not(:disabled) {
    background: ${({ theme, variant = 'primary' }) =>
      variant === 'primary'
        ? theme.colors.accentHover
        : variant === 'danger'
          ? '#8f3439'
          : variant === 'ghost'
            ? theme.colors.surfaceSubtle
            : theme.colors.surfaceRaised};
  }

  &:active:not(:disabled) {
    transform: translateY(1px);
  }

  &:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }

  [data-lab-overlay] & {
    border-color: ${({ variant = 'primary' }) =>
      variant === 'primary'
        ? 'rgba(34, 211, 238, 0.72)'
        : variant === 'danger'
          ? 'rgba(244, 63, 94, 0.56)'
          : variant === 'ghost'
            ? 'transparent'
            : 'rgba(148, 163, 184, 0.28)'};
    background: ${({ variant = 'primary' }) =>
      variant === 'primary'
        ? 'linear-gradient(135deg, #0891b2 0%, #0284c7 100%)'
        : variant === 'danger'
          ? 'rgba(244, 63, 94, 0.18)'
          : variant === 'ghost'
            ? 'transparent'
            : 'rgba(15, 25, 41, 0.84)'};
    color: ${({ variant = 'primary' }) =>
      variant === 'primary'
        ? '#f0fdfa'
        : variant === 'danger'
          ? '#fda4af'
          : '#e2e8f0'};
    box-shadow: ${({ variant = 'primary' }) =>
      variant === 'primary' ? '0 0 18px rgba(34, 211, 238, 0.22)' : 'none'};

    &:hover:not(:disabled) {
      border-color: ${({ theme, variant = 'primary' }) =>
        variant === 'primary'
          ? theme.lab.accent
          : variant === 'danger'
            ? theme.lab.crimson
            : 'rgba(56, 189, 248, 0.48)'};
      background: ${({ variant = 'primary' }) =>
        variant === 'primary'
          ? 'linear-gradient(135deg, #06b6d4 0%, #0ea5e9 100%)'
          : variant === 'danger'
            ? 'rgba(244, 63, 94, 0.28)'
            : variant === 'ghost'
              ? 'rgba(56, 189, 248, 0.12)'
              : 'rgba(21, 34, 54, 0.94)'};
      color: ${({ variant = 'primary' }) => (variant === 'danger' ? '#ffe4e6' : '#f8fafc')};
    }
  }
`;

export const IconButton = styled(Button)`
  width: 44px;
  padding: 0;
`;

export const Panel = styled.section<{ surface?: Surface }>`
  border: 1px solid
    ${({ theme, surface = 'default' }) =>
      surface === 'inverse' ? 'rgba(225, 236, 243, 0.16)' : theme.colors.border};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme, surface = 'default' }) =>
    surface === 'inverse'
      ? theme.colors.surfaceInverse
      : surface === 'subtle'
        ? theme.colors.surfaceSubtle
        : theme.colors.surface};
  color: ${({ theme, surface = 'default' }) =>
    surface === 'inverse' ? theme.colors.textInverse : theme.colors.text};

  [data-lab-overlay] & {
    border-color: ${({ surface = 'default' }) =>
      surface === 'subtle' ? 'rgba(56, 189, 248, 0.18)' : 'rgba(56, 189, 248, 0.22)'};
    background: ${({ surface = 'default' }) =>
      surface === 'subtle' ? 'rgba(14, 23, 38, 0.78)' : 'rgba(12, 21, 36, 0.82)'};
    color: ${({ theme }) => theme.lab.text};
  }
`;

const toneStyles = {
  neutral: ['surfaceSubtle', 'textMuted'],
  info: ['accentSubtle', 'accent'],
  success: ['successSubtle', 'success'],
  warning: ['warningSubtle', 'warning'],
  danger: ['dangerSubtle', 'danger'],
} as const;

const labBadgeStyles: Record<StatusTone, { bg: string; fg: string; border: string }> = {
  neutral: { bg: 'rgba(148, 163, 184, 0.14)', fg: '#cbd5e1', border: 'rgba(148, 163, 184, 0.24)' },
  info: { bg: 'rgba(34, 211, 238, 0.14)', fg: '#67e8f9', border: 'rgba(34, 211, 238, 0.34)' },
  success: { bg: 'rgba(16, 185, 129, 0.16)', fg: '#6ee7b7', border: 'rgba(16, 185, 129, 0.36)' },
  warning: { bg: 'rgba(245, 158, 11, 0.16)', fg: '#fcd34d', border: 'rgba(245, 158, 11, 0.36)' },
  danger: { bg: 'rgba(244, 63, 94, 0.16)', fg: '#fda4af', border: 'rgba(244, 63, 94, 0.36)' },
};

export const StatusBadge = styled.span<{ tone?: StatusTone }>`
  display: inline-flex;
  min-height: 24px;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[1]};
  padding: 2px ${({ theme }) => theme.spacing[2]};
  border-radius: ${({ theme }) => theme.radii.xs};
  background: ${({ theme, tone = 'neutral' }) => theme.colors[toneStyles[tone][0]]};
  color: ${({ theme, tone = 'neutral' }) => theme.colors[toneStyles[tone][1]]};
  font-size: 12px;
  font-weight: 650;

  [data-lab-overlay] & {
    border: 1px solid ${({ tone = 'neutral' }) => labBadgeStyles[tone].border};
    border-radius: ${({ theme }) => theme.radii.full};
    padding: 2px 10px;
    background: ${({ tone = 'neutral' }) => labBadgeStyles[tone].bg};
    color: ${({ tone = 'neutral' }) => labBadgeStyles[tone].fg};
  }
`;

export const Stack = styled('div', {
  shouldForwardProp: (prop) => prop !== 'gap',
})<{ gap?: 1 | 2 | 3 | 4 | 5 | 6 }>`
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: ${({ theme, gap = 4 }) => theme.spacing[gap]};
`;

export const Inline = styled('div', {
  shouldForwardProp: (prop) => prop !== 'gap' && prop !== 'wrap',
})<{ gap?: 1 | 2 | 3 | 4 | 5; wrap?: boolean }>`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: ${({ theme, gap = 3 }) => theme.spacing[gap]};
  flex-wrap: ${({ wrap }) => (wrap ? 'wrap' : 'nowrap')};
`;

export const Metric = styled.div`
  min-width: 0;
  padding: ${({ theme }) => theme.spacing[3]} 0;

  strong {
    display: block;
    color: inherit;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 22px;
    line-height: 1.2;
  }

  span {
    display: block;
    margin-top: ${({ theme }) => theme.spacing[1]};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
  }

  [data-lab-overlay] & {
    padding: 10px 12px;
    border: 1px solid rgba(56, 189, 248, 0.16);
    border-radius: ${({ theme }) => theme.radii.sm};
    background: rgba(6, 12, 22, 0.72);

    strong {
      color: #67e8f9;
      font-variant-numeric: tabular-nums;
    }

    span {
      color: ${({ theme }) => theme.lab.textMuted};
    }
  }
`;

const ProgressTrack = styled.div`
  height: 6px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surfaceSubtle};

  [data-lab-overlay] & {
    background: rgba(148, 163, 184, 0.18);
  }
`;

const ProgressValue = styled.div<{ value: number }>`
  width: ${({ value }) => `${Math.max(0, Math.min(100, value))}%`};
  height: 100%;
  border-radius: inherit;
  background: ${({ theme }) => theme.colors.accent};
  transition: width ${({ theme }) => theme.transitions.normal};

  [data-lab-overlay] & {
    background: linear-gradient(90deg, #06b6d4 0%, #22d3ee 65%, #67e8f9 100%);
    box-shadow: 0 0 10px rgba(34, 211, 238, 0.5);
  }
`;

export function Progress({ label, value }: { label: string; value: number }) {
  const normalized = Math.max(0, Math.min(100, value));

  return (
    <Stack gap={2} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={normalized}>
      <Inline style={{ justifyContent: 'space-between' }}>
        <span>{label}</span>
        <strong>{normalized}%</strong>
      </Inline>
      <ProgressTrack>
        <ProgressValue value={normalized} />
      </ProgressTrack>
    </Stack>
  );
}

export const Skeleton = styled.div<{ height?: string }>`
  min-height: ${({ height = '18px' }) => height};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: linear-gradient(90deg, #e6ecef 20%, #f4f7f8 40%, #e6ecef 60%);
  background-size: 220% 100%;
  animation: skeleton-shimmer 1.2s ease-in-out infinite;

  @keyframes skeleton-shimmer {
    from {
      background-position: 100% 0;
    }
    to {
      background-position: -100% 0;
    }
  }
`;

const StateBox = styled(Panel)`
  display: grid;
  min-height: 220px;
  place-items: center;
  padding: ${({ theme }) => theme.spacing[6]};
  text-align: center;
`;

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <StateBox surface="subtle">
      <Stack gap={3} style={{ alignItems: 'center', maxWidth: 440 }}>
        <strong>{title}</strong>
        <span>{description}</span>
        {action}
      </Stack>
    </StateBox>
  );
}

export function ErrorState({ title = '内容加载失败', description, onRetry }: { title?: string; description: string; onRetry?: () => void }) {
  return (
    <StateBox role="alert">
      <Stack gap={3} style={{ alignItems: 'center', maxWidth: 440 }}>
        <strong>{title}</strong>
        <span>{description}</span>
        {onRetry ? <Button onClick={onRetry}>重新加载</Button> : null}
      </Stack>
    </StateBox>
  );
}

export function LoadingState({ label = '正在加载内容' }: { label?: string }) {
  return (
    <Panel aria-label={label} aria-busy="true" style={{ padding: 24 }}>
      <Stack gap={3}>
        <Skeleton height="24px" style={{ width: '34%' }} />
        <Skeleton height="72px" />
        <Inline>
          <Skeleton height="96px" style={{ flex: 1 }} />
          <Skeleton height="96px" style={{ flex: 1 }} />
        </Inline>
      </Stack>
    </Panel>
  );
}

export type { ButtonVariant, StatusTone, Surface };
