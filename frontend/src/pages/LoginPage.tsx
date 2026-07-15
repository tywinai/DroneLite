import { useState } from 'react';
import styled from '@emotion/styled';
import { useLocation, useNavigate, type Location } from 'react-router-dom';
import { useStore } from '@/store';
import {
  Badge,
  Button,
  ButtonRow,
  Hero,
  HeroEyebrow,
  HeroText,
  HeroTitle,
  PageShell,
  Panel,
  PanelText,
  PanelTitle,
} from '@/components/sim/Workbench';

const Wrap = styled.div`
  max-width: 1120px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(360px, 0.8fr);
  gap: 20px;
  align-items: start;

  @media (max-width: 980px) {
    grid-template-columns: 1fr;
  }
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #19344a;
`;

const Input = styled.input`
  padding: 14px 16px;
  border-radius: 16px;
  border: 1px solid rgba(16, 38, 58, 0.12);
  background: rgba(255, 255, 255, 0.92);
  color: #10263a;

  &:focus {
    outline: none;
    border-color: rgba(31, 110, 180, 0.4);
    box-shadow: 0 0 0 4px rgba(31, 110, 180, 0.12);
  }
`;

const HintList = styled.div`
  display: grid;
  gap: 12px;
`;

const Hint = styled.div`
  padding: 14px 16px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.78);
  border: 1px solid rgba(16, 38, 58, 0.08);
`;

const ErrorText = styled.div`
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(180, 71, 71, 0.1);
  color: #a03939;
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
  const destination = from
    ? `${from.pathname}${from.search}${from.hash}`
    : '/structure';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate(destination, { replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '登录失败，请稍后重试。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell>
      <Wrap>
        <Hero>
          <HeroEyebrow>Teaching Access</HeroEyebrow>
          <HeroTitle>进入统一实验工作台</HeroTitle>
          <HeroText>
            登录后即可进入结构认知、装配、电路、故障诊断、飞行仿真和学习中心。账号由本地教学数据库验证，
            访问令牌仅在当前浏览器会话中保存。
          </HeroText>
          <ButtonRow style={{ marginTop: 20 }}>
            <Button onClick={() => navigate('/')}>返回首页</Button>
            <Button variant="secondary" onClick={() => navigate('/learning')}>
              查看学习中心
            </Button>
          </ButtonRow>
        </Hero>

        <Panel>
          <Badge tone="green">教学账号</Badge>
          <PanelTitle style={{ marginTop: 14 }}>账号登录</PanelTitle>
          <PanelText>使用已初始化的学生或教师账号进入实验区。</PanelText>

          <Form onSubmit={handleSubmit} style={{ marginTop: 18 }}>
            <Field>
              邮箱
              <Input value={email} onChange={(event) => setEmail(event.target.value)} type="email" />
            </Field>
            <Field>
              密码
              <Input value={password} onChange={(event) => setPassword(event.target.value)} type="password" />
            </Field>
            {error ? <ErrorText>{error}</ErrorText> : null}
            <Button type="submit" disabled={loading}>
              {loading ? '登录中...' : '进入实验工作台'}
            </Button>
          </Form>

          {import.meta.env.DEV ? (
            <HintList style={{ marginTop: 20 }}>
              <Hint>
                <strong>学生账号</strong>
                <div>student@example.com / password</div>
              </Hint>
              <Hint>
                <strong>教师账号</strong>
                <div>teacher@example.com / password</div>
              </Hint>
            </HintList>
          ) : null}
        </Panel>
      </Wrap>
    </PageShell>
  );
}
