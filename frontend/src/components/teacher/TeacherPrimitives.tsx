import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styled from '@emotion/styled';
import { ArrowRight, X } from '@phosphor-icons/react';
import { Button, Inline, Stack } from '@/components/ui/primitives';

export const TeacherShell = styled.div`
  min-width: 0;
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.xxl};
  background:
    radial-gradient(circle at 82% 4%, rgba(23, 105, 170, 0.08), transparent 27%),
    linear-gradient(145deg, rgba(255, 255, 255, 0.72), rgba(238, 242, 244, 0.76));
  animation: teacher-enter 720ms cubic-bezier(0.32, 0.72, 0, 1) both;

  @keyframes teacher-enter {
    from {
      opacity: 0;
      transform: translateY(18px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;
    padding: 0;
    border-radius: 0;
    background: transparent;
  }
`;

const Intro = styled.header`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: ${({ theme }) => theme.spacing[5]};
  padding: ${({ theme }) => theme.spacing[6]} ${({ theme }) => theme.spacing[5]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: 1fr;
    align-items: start;
    gap: ${({ theme }) => theme.spacing[4]};
    padding: ${({ theme }) => theme.spacing[5]} ${({ theme }) => theme.spacing[2]};
  }
`;

const Eyebrow = styled.div`
  width: fit-content;
  margin-bottom: ${({ theme }) => theme.spacing[3]};
  padding: 5px 10px;
  border-radius: ${({ theme }) => theme.radii.full};
  background: ${({ theme }) => theme.colors.accentSubtle};
  color: ${({ theme }) => theme.colors.accent};
  font-size: 10px;
  font-weight: 760;
  letter-spacing: 0.16em;
`;

const IntroTitle = styled.h1`
  max-width: 820px;
  margin: 0;
  color: ${({ theme }) => theme.colors.text};
  font-size: clamp(30px, 3vw, 48px);
  line-height: 1.04;
  letter-spacing: -0.035em;
`;

const IntroDescription = styled.p`
  max-width: 720px;
  margin: ${({ theme }) => theme.spacing[3]} 0 0;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 15px;
  line-height: 1.75;
`;

const IntroActions = styled(Inline)`
  justify-content: flex-end;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    width: 100%;
    justify-content: flex-start;

    & > * {
      flex: 1;
    }
  }
`;

export function TeacherPageIntro({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <Intro>
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <IntroTitle>{title}</IntroTitle>
        <IntroDescription>{description}</IntroDescription>
      </div>
      {actions ? <IntroActions wrap>{actions}</IntroActions> : null}
    </Intro>
  );
}

export const TeacherAction = styled(Button)`
  min-height: 46px;
  border-radius: ${({ theme }) => theme.radii.full};
  padding-inline: ${({ theme }) => theme.spacing[5]};
  transition:
    transform ${({ theme }) => theme.transitions.fluid},
    background-color ${({ theme }) => theme.transitions.fluid},
    border-color ${({ theme }) => theme.transitions.fluid};

  &:hover:not(:disabled) {
    transform: translateY(-2px);
  }

  &:active:not(:disabled) {
    transform: scale(0.98);
  }
`;

export function TeacherPrimaryAction({ children, ...props }: React.ComponentProps<typeof TeacherAction>) {
  return (
    <TeacherAction {...props}>
      {children}
      <span
        aria-hidden="true"
        style={{
          width: 26,
          height: 26,
          display: 'inline-grid',
          placeItems: 'center',
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.16)',
        }}
      >
        <ArrowRight size={14} />
      </span>
    </TeacherAction>
  );
}

export const BentoGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: ${({ theme }) => theme.spacing[4]};
  padding: 0 ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[3]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: minmax(0, 1fr);
    gap: ${({ theme }) => theme.spacing[4]};
    padding: 0;

    & > * {
      grid-column: 1 !important;
    }
  }
`;

const Bezel = styled.section<{ $span?: number }>`
  min-width: 0;
  grid-column: span ${({ $span = 12 }) => $span};
  padding: 6px;
  border-radius: ${({ theme }) => theme.radii.xl};
  background: ${({ theme }) => theme.colors.teacherShell};
  box-shadow: inset 0 1px 0 ${({ theme }) => theme.colors.teacherHighlight};
`;

const Core = styled.div`
  height: 100%;
  min-width: 0;
  overflow: hidden;
  border-radius: 19px;
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: ${({ theme }) => theme.shadows.teacherPanel};
`;

const MetricCore = styled(Core)`
  position: relative;
  min-height: 176px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: ${({ theme }) => theme.spacing[5]};

  &::after {
    content: '';
    position: absolute;
    right: -44px;
    bottom: -54px;
    width: 132px;
    height: 132px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.accentSubtle};
    opacity: 0.72;
  }
`;

const MetricIcon = styled.div`
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.accent};
`;

const MetricValue = styled.strong`
  position: relative;
  z-index: 1;
  display: block;
  margin-top: ${({ theme }) => theme.spacing[4]};
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 36px;
  line-height: 1;
  letter-spacing: -0.04em;
`;

const MetricLabel = styled.span`
  position: relative;
  z-index: 1;
  display: block;
  margin-top: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
`;

export function MetricTile({
  icon,
  value,
  label,
  span = 3,
}: {
  icon: ReactNode;
  value: string | number;
  label: string;
  span?: number;
}) {
  return (
    <Bezel $span={span}>
      <MetricCore>
        <MetricIcon>{icon}</MetricIcon>
        <div>
          <MetricValue>{value}</MetricValue>
          <MetricLabel>{label}</MetricLabel>
        </div>
      </MetricCore>
    </Bezel>
  );
}

const PanelCore = styled(Core)`
  padding: ${({ theme }) => theme.spacing[5]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    padding: ${({ theme }) => theme.spacing[4]};
  }
`;

const PanelHeading = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
  margin-bottom: ${({ theme }) => theme.spacing[5]};

  h2 {
    margin: 0;
    font-size: 20px;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  p {
    margin: ${({ theme }) => theme.spacing[2]} 0 0;
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 13px;
    line-height: 1.55;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    flex-direction: column;
  }
`;

export function ManagementPanel({
  title,
  description,
  action,
  children,
  span = 12,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  span?: number;
}) {
  return (
    <Bezel $span={span}>
      <PanelCore>
        <PanelHeading>
          <div>
            <h2>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          {action}
        </PanelHeading>
        {children}
      </PanelCore>
    </Bezel>
  );
}

export const TeacherToolbar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[3]};
  margin-bottom: ${({ theme }) => theme.spacing[4]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    align-items: stretch;
    flex-direction: column;
  }
`;

export const TeacherInput = styled.input`
  min-width: 0;
  min-height: 46px;
  padding: 0 ${({ theme }) => theme.spacing[3]};
  border: 0;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.teacherLine};

  &::placeholder {
    color: ${({ theme }) => theme.colors.textSubtle};
  }
`;

export const TeacherSelect = styled.select`
  min-height: 46px;
  padding: 0 38px 0 ${({ theme }) => theme.spacing[3]};
  border: 0;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.teacherLine};
`;

export const TeacherTextarea = styled.textarea`
  min-height: 96px;
  resize: vertical;
  padding: ${({ theme }) => theme.spacing[3]};
  border: 0;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.teacherLine};
`;

export const FormField = styled.label`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.text};
  font-size: 13px;
  font-weight: 680;
`;

export const DataList = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
`;

export const DataRow = styled.div`
  min-width: 0;
  min-height: 76px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[4]};
  padding: ${({ theme }) => theme.spacing[3]} ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.lg};
  background: ${({ theme }) => theme.colors.surfaceRaised};
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.teacherLine};
  transition:
    transform ${({ theme }) => theme.transitions.fluid},
    background-color ${({ theme }) => theme.transitions.fluid};

  &:hover {
    transform: translateY(-2px);
    background: ${({ theme }) => theme.colors.surface};
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    padding: ${({ theme }) => theme.spacing[4]};
  }
`;

export const RowIdentity = styled.div`
  min-width: 0;

  strong {
    display: block;
    overflow: hidden;
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    display: block;
    overflow: hidden;
    margin-top: ${({ theme }) => theme.spacing[1]};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export const RowActions = styled(Inline)`
  justify-content: flex-end;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    justify-content: flex-start;

    & > button,
    & > a {
      min-height: 44px;
    }
  }
`;

export const FormError = styled.div`
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.dangerSubtle};
  color: ${({ theme }) => theme.colors.danger};
  font-size: 13px;
`;

const DialogOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${({ theme }) => theme.zIndex.drawerBackdrop};
  display: grid;
  place-items: center;
  padding: ${({ theme }) => theme.spacing[4]};
  background: ${({ theme }) => theme.colors.overlay};
  backdrop-filter: blur(14px);
  animation: dialog-fade 260ms cubic-bezier(0.32, 0.72, 0, 1) both;

  @keyframes dialog-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }
`;

const DialogBezel = styled.div`
  width: min(100%, 560px);
  max-height: min(88dvh, 760px);
  overflow: auto;
  padding: 7px;
  border-radius: ${({ theme }) => theme.radii.xxl};
  background: ${({ theme }) => theme.colors.teacherShell};
  box-shadow: ${({ theme }) => theme.shadows.overlay};
  animation: dialog-rise 480ms cubic-bezier(0.32, 0.72, 0, 1) both;

  @keyframes dialog-rise {
    from { opacity: 0; transform: translateY(22px) scale(0.985); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
`;

const DialogCore = styled.div`
  padding: ${({ theme }) => theme.spacing[5]};
  border-radius: 25px;
  background: ${({ theme }) => theme.colors.surface};
  box-shadow: inset 0 1px 0 ${({ theme }) => theme.colors.teacherHighlight};
`;

const DialogHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.spacing[4]};
  margin-bottom: ${({ theme }) => theme.spacing[5]};

  h2 { margin: 0; font-size: 22px; letter-spacing: -0.025em; }
  p { margin: ${({ theme }) => theme.spacing[2]} 0 0; color: ${({ theme }) => theme.colors.textMuted}; font-size: 13px; line-height: 1.55; }
`;

const DialogForm = styled.form`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
`;

export function FormDialog({
  open,
  title,
  description,
  submitLabel,
  submitting,
  submitDisabled,
  onClose,
  onSubmit,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  submitLabel: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus());

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href]') ?? []);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      previousFocus.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <DialogOverlay
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <DialogBezel ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <DialogCore>
          <DialogHeader>
            <div>
              <h2 id={titleId}>{title}</h2>
              {description ? <p>{description}</p> : null}
            </div>
            <Button type="button" variant="ghost" onClick={onClose} aria-label="关闭对话框">
              <X size={18} aria-hidden="true" />
            </Button>
          </DialogHeader>
          <DialogForm onSubmit={onSubmit} aria-busy={submitting}>
            {children}
            <Inline gap={2} wrap style={{ justifyContent: 'flex-end' }}>
              <TeacherAction type="button" variant="ghost" onClick={onClose} disabled={submitting}>
                取消
              </TeacherAction>
              <TeacherAction type="submit" disabled={submitting || submitDisabled}>
                {submitting ? '正在保存…' : submitLabel}
              </TeacherAction>
            </Inline>
          </DialogForm>
        </DialogCore>
      </DialogBezel>
    </DialogOverlay>,
    document.body
  );
}

export { Inline, Stack };
