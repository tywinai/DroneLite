import { useState } from 'react';
import styled from '@emotion/styled';
import { useLocation, useNavigate, type Location } from 'react-router-dom';
import { Button, Panel, Stack, StatusBadge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/workbench';
import { useStore } from '@/store';

const Page = styled.div`
  width: min(100%, 520px);
  margin: 0 auto;
  padding: ${({ theme }) => theme.spacing[5]} ${({ theme }) => theme.spacing[3]};
`;

const LoginPanel = styled(Panel)`
  margin-top: ${({ theme }) => theme.spacing[5]};
  padding: ${({ theme }) => theme.spacing[5]};
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[4]};
`;

const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[2]};
  color: ${({ theme }) => theme.colors.text};
  font-size: 14px;
  font-weight: 650;
`;

const Input = styled.input`
  min-height: 44px;
  padding: 0 ${({ theme }) => theme.spacing[3]};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  font: inherit;

  &:disabled {
    background: ${({ theme }) => theme.colors.surfaceSubtle};
    cursor: not-allowed;
  }
`;

const ErrorText = styled.div`
  padding: ${({ theme }) => theme.spacing[3]};
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.dangerSubtle};
  color: ${({ theme }) => theme.colors.danger};
  font-size: 14px;
`;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useStore();
  const [email, setEmail] = useState('student@example.com');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const from = (location.state as { from?: Location } | null)?.from;
  const requestedDestination = from ? `${from.pathname}${from.search}${from.hash}` : null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const user = await login(email, password);
      const destination = requestedDestination ?? (user.role === 'teacher' ? '/teacher' : '/structure');
      navigate(destination, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '登录失败，请稍后重试。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page>
      <PageHeader
        eyebrow="教学账号"
        title="登录实训工作台"
        description="使用学校提供的账号登录，继续课程训练并查看已保存的学习记录。"
        status={<StatusBadge tone="info">学生与教师入口</StatusBadge>}
      />
      <LoginPanel>
        <Form onSubmit={handleSubmit} aria-busy={loading}>
          <Stack gap={2}>
            <h2 style={{ margin: 0, fontSize: 18 }}>账号登录</h2>
            <span style={{ color: 'inherit', fontSize: 14 }}>请输入邮箱和密码。</span>
          </Stack>
          <Field>
            邮箱
            <Input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              name="email"
              autoComplete="username"
              required
              disabled={loading}
            />
          </Field>
          <Field>
            密码
            <Input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              name="password"
              autoComplete="current-password"
              required
              disabled={loading}
            />
          </Field>
          {error ? <ErrorText role="alert">{error}</ErrorText> : null}
          <Button type="submit" disabled={loading} aria-disabled={loading}>
            {loading ? '正在登录…' : '进入实训工作台'}
          </Button>
          <Button type="button" variant="ghost" onClick={() => navigate('/')} disabled={loading}>
            返回实训中心
          </Button>
        </Form>
      </LoginPanel>
    </Page>
  );
}
