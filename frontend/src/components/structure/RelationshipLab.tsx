import { useState } from 'react';
import styled from '@emotion/styled';
import { Button, Stack, StatusBadge } from '@/components/ui/primitives';
import { FeedbackBanner } from '@/components/workbench';
import type { LearningTask } from './model';
import { checkTask, sourceLabels } from './model';

const Option = styled.label`
  display: flex; gap: 10px; min-height: 48px; align-items: center; padding: 10px 12px; border: 1px solid ${({ theme }) => theme.colors.border}; border-radius: ${({ theme }) => theme.radii.sm}; cursor: pointer;

  [data-lab-overlay] & {
    border-color: rgba(148, 163, 184, 0.22);
    border-radius: 8px;
    background: rgba(6, 12, 22, 0.56);
    color: #e2e8f0;
    input { accent-color: #22d3ee; }
  }
`;
const TaskCard = styled.section`
  padding: 16px; border: 1px solid ${({ theme }) => theme.colors.border}; border-radius: ${({ theme }) => theme.radii.md};

  [data-lab-overlay] & {
    border-color: rgba(56, 189, 248, 0.22);
    background: rgba(15, 25, 41, 0.62);
    color: #f1f5f9;
  }
`;
export function RelationshipLab({ tasks, completedIds, onComplete }: { tasks: LearningTask[]; completedIds: Set<string>; onComplete: (id: string) => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedbackId, setFeedbackId] = useState<string | null>(null);
  return <Stack gap={4}>{tasks.map((task, index) => { const selected = answers[task.id] ?? ''; const feedback = feedbackId === task.id ? checkTask(task, selected) : null; return <TaskCard key={task.id}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><strong>{index + 1}. {task.title}</strong><StatusBadge tone={completedIds.has(task.id) ? 'success' : 'neutral'}>{completedIds.has(task.id) ? '通过' : sourceLabels[task.sourceType]}</StatusBadge></div><p>{task.prompt}</p><Stack gap={2}>{task.options.map((option) => <Option key={option.id}><input type="radio" name={task.id} value={option.id} checked={selected === option.id} onChange={() => { setAnswers((current) => ({ ...current, [task.id]: option.id })); setFeedbackId(null); }} />{option.label}</Option>)}</Stack><Button type="button" style={{ marginTop: 12 }} disabled={!selected} onClick={() => { setFeedbackId(task.id); if (selected === task.correctOptionId) onComplete(task.id); }}>检查答案</Button>{feedback ? <div style={{ marginTop: 12 }}><FeedbackBanner tone={feedback.correct ? 'success' : 'danger'} title={feedback.correct ? '判断正确' : '需要修正'}>{feedback.explanation}{feedback.correct ? '' : ` 可能后果：${feedback.consequence}`}</FeedbackBanner></div> : null}</TaskCard>; })}</Stack>;
}
