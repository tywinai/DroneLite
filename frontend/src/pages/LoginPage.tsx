import { useState } from 'react';
import styled from '@emotion/styled';
import { useLocation, useNavigate, type Location } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Circuitry,
  Cpu,
  LockKey,
  ShieldCheck,
  Wrench,
} from '@phosphor-icons/react';
import { HangarDroneCanvas } from '@/components/lobby/HangarDroneCanvas';
import { useStore } from '@/store';

const Shell = styled.div`
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(380px, 500px);
  background:
    radial-gradient(circle at 26% 30%, rgba(34, 211, 238, 0.12), transparent 46%),
    radial-gradient(circle at 84% 78%, rgba(16, 185, 129, 0.08), transparent 42%),
    linear-gradient(rgba(56, 189, 248, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.05) 1px, transparent 1px),
    #060b13;
  background-size: auto, auto, 40px 40px, 40px 40px, auto;
  color: #f1f5f9;

  @media (max-width: 960px) {
    grid-template-columns: 1fr;
  }
`;

const ShowcaseColumn = styled.section`
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 28px 34px;
  border-right: 1px solid rgba(56, 189, 248, 0.16);
  overflow: hidden;

  @media (max-width: 960px) {
    border-right: 0;
    border-bottom: 1px solid rgba(56, 189, 248, 0.16);
    padding: 20px;
  }
`;

const TopHud = styled.div`
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

const BrandCluster = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const BrandEmblem = styled.div`
  width: 42px;
  height: 36px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(34, 211, 238, 0.45);
  border-radius: 8px;
  background: linear-gradient(135deg, rgba(34, 211, 238, 0.24), rgba(14, 116, 144, 0.36));
  color: #e0faff;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.1em;
  box-shadow: 0 0 22px rgba(34, 211, 238, 0.24);
`;

const BrandText = styled.div`
  strong {
    display: block;
    font-size: 15px;
    letter-spacing: 0.04em;
    color: #f8fafc;
  }

  span {
    display: block;
    margin-top: 2px;
    color: #67e8f9;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 10px;
    letter-spacing: 0.14em;
  }
`;

const StatusPill = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 11px;
  border: 1px solid rgba(16, 185, 129, 0.32);
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.12);
  color: #6ee7b7;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;

  &::before {
    content: '';
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: #10b981;
    box-shadow: 0 0 8px #10b981;
  }
`;

const HangarStageBox = styled.div`
  position: relative;
  flex: 1;
  min-height: 300px;
  margin: 20px 0;
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(2, 6, 14, 0.56);

  &::before,
  &::after {
    content: '';
    position: absolute;
    z-index: 4;
    width: 18px;
    height: 18px;
    border-color: rgba(34, 211, 238, 0.65);
    border-style: solid;
    pointer-events: none;
  }

  &::before {
    top: 10px;
    left: 10px;
    border-width: 2px 0 0 2px;
  }

  &::after {
    right: 10px;
    bottom: 10px;
    border-width: 0 2px 2px 0;
  }
`;

const CapabilityRow = styled.div`
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;

  @media (max-width: 640px) {
    grid-template-columns: 1fr;
  }
`;

const CapabilityCard = styled.div`
  padding: 12px 14px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 10px;
  background: rgba(11, 19, 32, 0.78);
  backdrop-filter: blur(10px);

  strong {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13px;
    color: #e2e8f0;
  }

  span {
    display: block;
    margin-top: 5px;
    color: #94a3b8;
    font-size: 11px;
    line-height: 1.5;
  }
`;

const AuthColumn = styled.main`
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 36px 34px;
  background: linear-gradient(180deg, rgba(9, 16, 28, 0.94), rgba(6, 11, 19, 0.98));

  @media (max-width: 960px) {
    padding: 24px 20px 36px;
  }
`;

const TerminalCard = styled.section`
  position: relative;
  width: 100%;
  max-width: 430px;
  margin: 0 auto;
  padding: 28px;
  border: 1px solid rgba(56, 189, 248, 0.24);
  border-radius: 16px;
  background: rgba(13, 22, 37, 0.86);
  box-shadow: 0 24px 64px rgba(2, 6, 14, 0.54), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(18px);
`;

const TerminalEyebrow = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px;
  border: 1px solid rgba(34, 211, 238, 0.28);
  border-radius: 6px;
  background: rgba(34, 211, 238, 0.1);
  color: #67e8f9;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
`;

const TerminalTitle = styled.h1`
  margin: 14px 0 6px;
  font-size: 26px;
  line-height: 1.2;
  color: #f8fafc;
`;

const TerminalDescription = styled.p`
  margin: 0 0 22px;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.65;
`;

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: 7px;
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 650;
`;

const Input = styled.input`
  min-height: 44px;
  padding: 0 13px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  border-radius: 8px;
  background: rgba(6, 12, 22, 0.88);
  color: #f8fafc;
  font-family: ${({ theme }) => theme.typography.sans};
  font-size: 14px;
  transition: border-color 140ms ease, box-shadow 140ms ease;

  &:focus {
    outline: none;
    border-color: #22d3ee;
    box-shadow: 0 0 0 3px rgba(34, 211, 238, 0.18);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const ErrorText = styled.div`
  padding: 11px 13px;
  border: 1px solid rgba(244, 63, 94, 0.38);
  border-radius: 8px;
  background: rgba(244, 63, 94, 0.14);
  color: #fda4af;
  font-size: 13px;
`;

const PrimaryAction = styled.button`
  min-height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 18px;
  border: 1px solid rgba(34, 211, 238, 0.55);
  border-radius: 9px;
  background: linear-gradient(135deg, #0891b2 0%, #0284c7 100%);
  color: #f8fafc;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.02em;
  cursor: pointer;
  box-shadow: 0 10px 24px rgba(8, 145, 178, 0.34);
  transition: transform 140ms ease, filter 140ms ease, box-shadow 140ms ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    filter: brightness(1.08);
    box-shadow: 0 14px 28px rgba(34, 211, 238, 0.32);
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

const SecondaryAction = styled.button`
  min-height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 14px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 9px;
  background: rgba(15, 25, 41, 0.68);
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;

  &:hover:not(:disabled) {
    border-color: rgba(56, 189, 248, 0.45);
    background: rgba(34, 211, 238, 0.1);
    color: #f8fafc;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const RoleBadge = styled.div`
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: #64748b;
  font-size: 12px;

  span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #94a3b8;
  }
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
    <Shell>
      <ShowcaseColumn>
        <TopHud>
          <BrandCluster>
            <BrandEmblem>UAS</BrandEmblem>
            <BrandText>
              <strong>DroneLite 无人机虚拟仿真实验室</strong>
              <span>AEROSPACE VIRTUAL TRAINING TERMINAL</span>
            </BrandText>
          </BrandCluster>
          <StatusPill>SIM ENGINE ONLINE</StatusPill>
        </TopHud>

        <HangarStageBox>
          <HangarDroneCanvas focusZone="overview" />
        </HangarStageBox>

        <CapabilityRow>
          <CapabilityCard>
            <strong>
              <Wrench size={16} color="#22d3ee" weight="duotone" aria-hidden="true" />
              3D 物理装调工作台
            </strong>
            <span>全真机械臂件拖拽装配、扭矩紧固与分步线束插接实训。</span>
          </CapabilityCard>
          <CapabilityCard>
            <strong>
              <Circuitry size={16} color="#10b981" weight="duotone" aria-hidden="true" />
              智能焊台与电路实训
            </strong>
            <span>T100 智能焊台、稳压供电与飞控总线实时防呆校验。</span>
          </CapabilityCard>
          <CapabilityCard>
            <strong>
              <Cpu size={16} color="#f59e0b" weight="duotone" aria-hidden="true" />
              示波排故与飞行仿真
            </strong>
            <span>万用表表笔测点联动、示波波形诊断与多场景飞行模拟。</span>
          </CapabilityCard>
        </CapabilityRow>
      </ShowcaseColumn>

      <AuthColumn>
        <TerminalCard>
          <TerminalEyebrow>
            <LockKey size={13} weight="bold" aria-hidden="true" />
            AUTH TERMINAL · 教学账号
          </TerminalEyebrow>
          <TerminalTitle id="page-title" tabIndex={-1}>
            登录实训工作台
          </TerminalTitle>
          <TerminalDescription>
            使用学校提供的账号登录，进入全屏 3D 实验室继续课程训练并同步学习记录。
          </TerminalDescription>

          <Form onSubmit={handleSubmit} aria-busy={loading}>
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
                placeholder="请输入教学账号密码"
                required
                disabled={loading}
              />
            </Field>

            {error ? <ErrorText role="alert">{error}</ErrorText> : null}

            <PrimaryAction type="submit" disabled={loading}>
              {loading ? '正在验证并启动实验舱…' : '进入实训工作台'}
              {!loading ? <ArrowRight size={17} weight="bold" aria-hidden="true" /> : null}
            </PrimaryAction>

            <SecondaryAction
              type="button"
              onClick={() => navigate('/')}
              disabled={loading}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              返回实训中心
            </SecondaryAction>
          </Form>

          <RoleBadge>
            <span>
              <ShieldCheck size={15} color="#22d3ee" weight="duotone" aria-hidden="true" />
              学生与教师统一入口
            </span>
            <span>QUAD-X LAB</span>
          </RoleBadge>
        </TerminalCard>
      </AuthColumn>
    </Shell>
  );
}
