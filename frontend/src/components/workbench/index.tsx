import type { ReactNode } from 'react';
import styled from '@emotion/styled';
import { Inline, Panel, Stack, StatusBadge } from '@/components/ui/primitives';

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
