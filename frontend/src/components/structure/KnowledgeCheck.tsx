import styled from '@emotion/styled';
import { Button, Stack } from '@/components/ui/primitives';
import { FeedbackBanner } from '@/components/workbench';
import type { AssessmentQuestion, AssessmentResult, CourseStage } from './model';

const Question = styled.fieldset`
  margin: 0; padding: 14px; border: 1px solid ${({ theme }) => theme.colors.border}; border-radius: ${({ theme }) => theme.radii.sm};
  legend { padding: 0 6px; font-weight: 700; }

  [data-lab-overlay] & {
    border-color: rgba(56, 189, 248, 0.22);
    border-radius: 10px;
    background: rgba(15, 25, 41, 0.62);
    color: #f1f5f9;
    legend { color: #f8fafc; }
    input { accent-color: #22d3ee; }
  }
`;
const Option = styled.label`display: flex; min-height: 44px; align-items: center; gap: 10px; cursor: pointer;`;
export function KnowledgeCheck({ questions, stages, answers, result, onAnswer, onSubmit, onRetry }: { questions: AssessmentQuestion[]; stages: CourseStage[]; answers: Record<string, string>; result: AssessmentResult | null; onAnswer: (id: string, optionId: string) => void; onSubmit: () => void; onRetry: () => void }) {
  const reviewNames = result?.reviewStageIds.map((id) => stages.find((stage) => stage.id === id)?.shortTitle).filter(Boolean).join('、');
  return <Stack gap={4}>{questions.map((question, index) => <Question key={question.id} disabled={Boolean(result)}><legend>{index + 1}. {question.prompt}</legend>{question.options.map((option) => <Option key={option.id}><input type="radio" name={question.id} checked={answers[question.id] === option.id} onChange={() => onAnswer(question.id, option.id)} />{option.label}</Option>)}</Question>)}{result ? <FeedbackBanner tone={result.passed ? 'success' : 'warning'} title={result.passed ? `认知检查通过 · ${result.score}%` : `建议复习 · ${result.score}%`}>{result.passed ? '你已经达到建议通过线，可以进入电路连接继续训练。' : `建议复习：${reviewNames || '相关阶段'}。本结果仅用于本次训练，不会自动保存。`}<div style={{ marginTop: 12 }}><Button type="button" variant="secondary" onClick={onRetry}>重新检查</Button></div></FeedbackBanner> : <Button type="button" disabled={questions.some((question) => !answers[question.id])} onClick={onSubmit}>提交认知检查</Button>}</Stack>;
}
