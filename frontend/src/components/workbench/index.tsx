import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styled from '@emotion/styled';
import { Inline, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { TrainingHeaderPortalContext } from '@/components/Layout/TrainingHeaderPortal';

const Header = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
  padding-bottom: ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    flex-direction: column;
  }
`;

const Breadcrumb = styled.div`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
`;

const Title = styled.h1`
  margin: ${({ theme }) => theme.spacing[1]} 0 0;
  font-size: clamp(24px, 3vw, 32px);
  line-height: 1.2;
`;

const Description = styled.p`
  max-width: 72ch;
  margin: ${({ theme }) => theme.spacing[2]} 0 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 14px;
  line-height: 1.65;
`;

export function PageHeader({
  eyebrow = '实训课程',
  title,
  description,
  status,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  status?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Header>
      <div>
        <Breadcrumb>{eyebrow}</Breadcrumb>
        <Title id="page-title" tabIndex={-1}>{title}</Title>
        <Description>{description}</Description>
      </div>
      <Inline wrap>
        {status}
        {actions}
      </Inline>
    </Header>
  );
}

const TrainingHeaderRoot = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: ${({ theme }) => theme.spacing[2]} ${({ theme }) => theme.spacing[4]};
  padding-bottom: ${({ theme }) => theme.spacing[3]};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};

  [data-training-header-slot] & {
    grid-template-columns: 120px minmax(240px, 360px) minmax(0, 1fr);
    align-items: center;
    gap: ${({ theme }) => theme.spacing[1]} ${({ theme }) => theme.spacing[3]};
    padding-bottom: 0;
    border-bottom: 0;

    @media (max-width: 1050px) {
      grid-template-columns: 120px minmax(180px, 280px) minmax(0, 1fr);
    }

    @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const TrainingIdentity = styled.div`
  min-width: 0;

  [data-training-header-slot] & > div:first-of-type {
    display: none;
  }
`;

const TrainingTitleRow = styled.div`
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: ${({ theme }) => theme.spacing[2]};
  margin-top: ${({ theme }) => theme.spacing[1]};
  flex-wrap: wrap;

  [data-training-header-slot] & {
    display: grid;
    align-items: start;
    gap: 1px;
    margin-top: 0;
  }
`;

const TrainingTitle = styled.h1`
  margin: 0;
  font-size: 24px;
  line-height: 1.25;

  [data-training-header-slot] & {
    overflow: hidden;
    color: ${({ theme }) => theme.lab.text};
    font-size: 15px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: 0.02em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const TrainingMeta = styled.div`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  line-height: 1.4;

  [data-training-header-slot] & {
    overflow: hidden;
    color: ${({ theme }) => theme.lab.textMuted};
    font-size: 11px;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const TrainingControls = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
  flex-wrap: wrap;

  [data-training-header-slot] & {
    grid-column: 3;
    grid-row: 1;
    flex-wrap: nowrap;

    button {
      min-height: 32px;
      padding-inline: ${({ theme }) => theme.spacing[3]};
      font-size: 12px;
    }
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;
    justify-content: flex-start;

    [data-training-header-slot] & {
      grid-column: 1;
      grid-row: auto;
      flex-wrap: wrap;

      button {
        min-height: 44px;
        flex: 1;
      }
    }
  }
`;

const TrainingProgress = styled.div`
  grid-column: 1 / -1;
  display: grid;
  min-width: 0;
  gap: ${({ theme }) => theme.spacing[1]};

  [data-training-header-slot] & {
    grid-column: 2;
    grid-row: 1;
    gap: 4px;
    padding: 5px 10px;
    border: 1px solid rgba(56, 189, 248, 0.16);
    border-radius: 7px;
    background: rgba(14, 23, 38, 0.72);

    @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
      grid-column: 1;
      grid-row: auto;
    }
  }
`;

const TrainingProgressText = styled.div`
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;

  strong {
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.typography.mono};
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  [data-training-header-slot] & {
    color: ${({ theme }) => theme.lab.textMuted};
    font-size: 11px;

    strong {
      color: ${({ theme }) => theme.lab.accent};
    }
  }
`;

const TrainingProgressTrack = styled.div`
  height: 5px;
  overflow: hidden;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.surfaceSubtle};

  [data-training-header-slot] & {
    height: 4px;
    background: rgba(148, 163, 184, 0.18);
  }
`;

const TrainingProgressValue = styled.div<{ $value: number }>`
  width: ${({ $value }) => `${Math.max(0, Math.min(100, $value))}%`};
  height: 100%;
  border-radius: inherit;
  background: ${({ theme }) => theme.colors.accent};
  transition: width ${({ theme }) => theme.transitions.normal};

  [data-training-header-slot] & {
    background: linear-gradient(90deg, #06b6d4 0%, #22d3ee 65%, #67e8f9 100%);
    box-shadow: 0 0 10px rgba(34, 211, 238, 0.55);
  }
`;

export function TrainingHeader({
  eyebrow,
  title,
  meta,
  status,
  actions,
  progress,
}: {
  eyebrow: string;
  title: string;
  meta?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  progress?: { ariaLabel: string; label: ReactNode; value: number; detail?: ReactNode };
}) {
  const portalTarget = useContext(TrainingHeaderPortalContext);
  const normalizedProgress = progress
    ? Math.max(0, Math.min(100, progress.value))
    : 0;

  const content = (
    <TrainingHeaderRoot>
      <TrainingIdentity>
        <Breadcrumb>{eyebrow}</Breadcrumb>
        <TrainingTitleRow>
          <TrainingTitle id="page-title" tabIndex={-1}>{title}</TrainingTitle>
          {meta ? <TrainingMeta>{meta}</TrainingMeta> : null}
        </TrainingTitleRow>
      </TrainingIdentity>
      {status || actions ? <TrainingControls>{status}{actions}</TrainingControls> : null}
      {progress ? (
        <TrainingProgress
          role="progressbar"
          aria-label={progress.ariaLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={normalizedProgress}
        >
          <TrainingProgressText>
            <span>{progress.label}</span>
            <strong>{progress.detail ?? `${normalizedProgress}%`}</strong>
          </TrainingProgressText>
          <TrainingProgressTrack>
            <TrainingProgressValue $value={normalizedProgress} />
          </TrainingProgressTrack>
        </TrainingProgress>
      ) : null}
    </TrainingHeaderRoot>
  );

  if (portalTarget === undefined) {
    return content;
  }

  return portalTarget ? createPortal(content, portalTarget) : null;
}

export const WorkspaceLayout = styled.div<{ asideWidth?: string }>`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, ${({ asideWidth = '320px' }) => asideWidth});
  gap: ${({ theme }) => theme.spacing[4]};
  align-items: start;

  @media (max-width: 1100px) {
    grid-template-columns: 1fr;
  }
`;

export const WorkPanel = styled(Panel)`
  padding: ${({ theme }) => theme.spacing[4]};
`;

export function FeedbackBanner({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  children: ReactNode;
}) {
  return (
    <Panel surface="subtle" aria-live={tone === 'danger' ? 'assertive' : 'polite'} style={{ padding: 16 }}>
      <Stack gap={2}>
        <StatusBadge tone={tone}>{title}</StatusBadge>
        <div>{children}</div>
      </Stack>
    </Panel>
  );
}

export {
  LabOverlayBackdrop,
  LabOverlayBody,
  LabOverlayClose,
  LabOverlayFooter,
  LabOverlayHeader,
  LabOverlaySurface,
} from './LabOverlay';
