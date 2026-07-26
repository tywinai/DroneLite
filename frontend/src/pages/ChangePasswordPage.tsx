import { useState } from 'react';
import styled from '@emotion/styled';
import { Key, ShieldCheck } from '@phosphor-icons/react';
import { useLocation, useNavigate, type Location } from 'react-router-dom';
import { Button, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/workbench';
import { changeAccountPassword } from '@/services/teacherApi';
import { useStore } from '@/store';

const Page = styled.div`
  width: min(100%, 600px);
  margin: 0 auto;
  padding-block: ${({ theme }) => theme.spacing[5]};
`;

const PasswordPanel = styled(Panel)`
  margin-top: ${({ theme }) => theme.spacing[5]};
  padding: ${({ theme }) => theme.spacing[6]};
  box-shadow: ${({ theme }) => theme.shadows.raised};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    padding: ${({ theme }) => theme.spacing[4]};
  }
`;

const Form = styled.form`
  display: grid;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const Field = styled.label`
  display: grid;
  gap: ${({ theme }) => theme.spacing[2]};
  font-size: 14px;
  font-weight: 650;
`;

const Input = styled.input`
  min-height: 48px;
  padding: 0 ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
`;

const Notice = styled.div<{ $error?: boolean }>`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing[2]};
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme, $error }) =>
    $error ? theme.colors.dangerSubtle : theme.colors.accentSubtle};
  color: ${({ theme, $error }) => ($error ? theme.colors.danger : theme.colors.accent)};
  font-size: 14px;
`;

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useStore((state) => state.user);
  const setUser = useStore((state) => state.setUser);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const from = (location.state as { from?: Location } | null)?.from;
  const defaultDestination = user?.role === 'teacher' ? '/teacher' : '/structure';
  const destination = from ? `${from.pathname}${from.search}${from.hash}` : defaultDestination;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmation) {
      setError('两次输入的新密码不一致。');
      return;
    }

    setSubmitting(true);
    try {
      await changeAccountPassword(currentPassword, newPassword);
      if (user) setUser({ ...user, passwordResetRequired: false });
      navigate(destination, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '密码修改失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page>
      <PageHeader
        eyebrow="账号安全"
        title="设置你的新密码"
        description="首次登录或密码被教师重置后，需要先完成改密才能进入工作台。"
        status={<StatusBadge tone="warning">必须完成</StatusBadge>}
      />
      <PasswordPanel>
        <Form onSubmit={handleSubmit} aria-busy={submitting}>
          <Notice>
            <ShieldCheck size={20} aria-hidden="true" />
            新密码至少 8 个字符，且不能与当前密码相同。
          </Notice>
          <Field>
            当前密码
            <Input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              disabled={submitting}
            />
          </Field>
          <Field>
            新密码
            <Input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              minLength={8}
              required
              disabled={submitting}
            />
          </Field>
          <Field>
            再次输入新密码
            <Input
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              minLength={8}
              required
              disabled={submitting}
            />
          </Field>
          {error ? <Notice $error role="alert">{error}</Notice> : null}
          <Stack gap={2}>
            <Button type="submit" disabled={submitting}>
              <Key size={18} aria-hidden="true" />
              {submitting ? '正在保存…' : '保存新密码并继续'}
            </Button>
          </Stack>
        </Form>
      </PasswordPanel>
    </Page>
  );
}
