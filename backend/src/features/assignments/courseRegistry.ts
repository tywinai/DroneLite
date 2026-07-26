import { moduleSnapshots } from '../../content/catalog.js';
import { AppError } from '../../types/errors.js';
import type { TrainingModuleKey } from './types.js';

const scoringVersions: Record<TrainingModuleKey, string> = {
  structure: 'structure-assignment-v1',
  circuit: 'circuit-assignment-v1',
  assembly: 'assembly-assignment-v1',
  fault: 'fault-assignment-v1',
  flight: 'flight-assignment-v1',
};

export interface AssignmentCourseSnapshot {
  moduleKey: TrainingModuleKey;
  courseVersion: string;
  scoringVersion: string;
  snapshot: Record<string, unknown>;
}

function cloneJson(value: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

export function loadAssignmentCourse(
  moduleKey: TrainingModuleKey
): AssignmentCourseSnapshot {
  const content = moduleSnapshots[moduleKey]?.content;
  const version = content?.version;
  if (!content || typeof version !== 'string' || version.trim().length === 0) {
    throw new AppError('课程内容缺少有效版本，暂时无法发布任务。');
  }

  return {
    moduleKey,
    courseVersion: version,
    scoringVersion: scoringVersions[moduleKey],
    snapshot: cloneJson(content),
  };
}
