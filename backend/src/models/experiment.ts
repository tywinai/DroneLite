/**
 * 实验任务数据模型
 */

export enum ExperimentMode {
  LEARNING = 'learning',
  PRACTICE = 'practice',
  EXAM = 'exam',
}

export enum ExperimentType {
  STRUCTURE = 'structure',
  CIRCUIT = 'circuit',
  ASSEMBLY = 'assembly',
  FAULT = 'fault',
  FLIGHT = 'flight',
}

export interface ExperimentStep {
  id: string;
  title: string;
  description: string;
  instructions: string[];
  expectedActions: string[];
  maxScore: number;
  timeLimit?: number;
}

export interface Experiment {
  id: string;
  title: string;
  description: string;
  type: ExperimentType;
  difficulty: 'easy' | 'medium' | 'hard';
  steps: ExperimentStep[];
  maxScore: number;
  estimatedTime: number; // 分钟
  requiredKnowledge: string[];
  learningObjectives: string[];
}

export interface FaultScenario {
  id: string;
  name: string;
  description: string;
  symptoms: string[];
  faultType: 'electrical' | 'sensor' | 'mechanical' | 'software';
  difficulty: 'easy' | 'medium' | 'hard';
  diagnosisSteps: Array<{
    step: string;
    expectedObservations: string;
  }>;
  solution: {
    faultComponent: string;
    fixDescription: string;
  };
  hints: string[];
}

export interface StudentAttempt {
  id: string;
  userId: string;
  experimentId: string;
  mode: ExperimentMode;
  startedAt: Date;
  completedAt?: Date;
  score: number;
  maxScore: number;
  attempts: number;
  passed: boolean;
  answers: Record<string, any>;
  errors: string[];
  timeSpent: number; // 秒
}

export interface LearningProgress {
  userId: string;
  moduleId: string;
  completedExperiments: string[];
  totalExperiments: number;
  averageScore: number;
  timeSpent: number; // 秒
  lastAccessed: Date;
}
