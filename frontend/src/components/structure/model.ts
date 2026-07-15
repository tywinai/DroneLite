export type SourceType = 'general' | 'px4' | 'teaching-derived';
export type CourseMode = 'guided' | 'explore';
export type StructureViewMode = 'assembled' | 'exploded' | 'systems';
export type TaskType = 'identify' | 'classify' | 'sequence' | 'installation-check' | 'mapping-compare';
export type ScenePrimitive =
  | 'frame'
  | 'landing'
  | 'motor-group'
  | 'propeller-group'
  | 'esc-group'
  | 'battery'
  | 'power-distribution'
  | 'power-module'
  | 'flight-controller'
  | 'vibration-mount'
  | 'gps-compass'
  | 'receiver'
  | 'telemetry-radio'
  | 'payload-camera';

export interface StandardReference {
  id: string;
  label: string;
  sourceType: SourceType;
  detail: string;
}

export interface CourseStage {
  id: string;
  title: string;
  shortTitle: string;
  objective: string;
  instruction: string;
  estimatedMinutes: number;
}

export interface SystemDefinition {
  id: string;
  name: string;
  summary: string;
  input: string;
  output: string;
  color: string;
}

export interface ComponentParameter {
  label: string;
  value: string;
  meaning: string;
}

export interface SceneDefinition {
  primitive: ScenePrimitive;
  color: string;
  position: [number, number, number];
  scale: [number, number, number];
  explodedOffset: [number, number, number];
}

export interface StructureComponentDefinition {
  id: string;
  name: string;
  systemId: string;
  category: string;
  location: string;
  role: string;
  parameters: ComponentParameter[];
  relatedComponentIds: string[];
  installation: string[];
  commonMistakes: string[];
  sourceType: SourceType;
  scene: SceneDefinition;
}

export interface SystemRelationship {
  id: string;
  title: string;
  kind: 'energy' | 'signal' | 'mechanical';
  nodeIds: string[];
  explanation: string;
}

export interface TaskOption {
  id: string;
  label: string;
}

export interface LearningTask {
  id: string;
  type: TaskType;
  title: string;
  prompt: string;
  options: TaskOption[];
  correctOptionId: string;
  explanation: string;
  consequence: string;
  reviewStageId: string;
  sourceType: SourceType;
}

export interface AssessmentQuestion extends LearningTask {}

export interface StructureCourseContent {
  version: string;
  profile: {
    id: string;
    title: string;
    aircraftType: 'quad-x';
    referencePlatform: 'px4';
    estimatedMinutes: number;
    passScore: number;
  };
  stages: CourseStage[];
  systems: SystemDefinition[];
  components: StructureComponentDefinition[];
  relationships: SystemRelationship[];
  scenarios: LearningTask[];
  assessment: AssessmentQuestion[];
  standards: StandardReference[];
}

export interface AssessmentResult {
  answered: number;
  correct: number;
  score: number;
  passed: boolean;
  incorrectQuestionIds: string[];
  reviewStageIds: string[];
}

export interface StructureTrainingResult {
  courseVersion: string;
  completedStageIds: string[];
  completedScenarioIds: string[];
  assessment: AssessmentResult | null;
}

const sourceTypes = new Set<SourceType>(['general', 'px4', 'teaching-derived']);
const taskTypes = new Set<TaskType>(['identify', 'classify', 'sequence', 'installation-check', 'mapping-compare']);
export const scenePrimitives = new Set<ScenePrimitive>([
  'frame', 'landing', 'motor-group', 'propeller-group', 'esc-group', 'battery', 'power-distribution',
  'power-module', 'flight-controller', 'vibration-mount', 'gps-compass', 'receiver', 'telemetry-radio',
  'payload-camera',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasStrings(value: unknown, keys: string[]): value is Record<string, string> {
  return isRecord(value) && keys.every((key) => typeof value[key] === 'string');
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isVector(value: unknown): value is [number, number, number] {
  return Array.isArray(value) && value.length === 3 && value.every((item) => typeof item === 'number');
}

function isStage(value: unknown): value is CourseStage {
  return hasStrings(value, ['id', 'title', 'shortTitle', 'objective', 'instruction']) &&
    typeof value.estimatedMinutes === 'number';
}

function isSystem(value: unknown): value is SystemDefinition {
  return hasStrings(value, ['id', 'name', 'summary', 'input', 'output', 'color']);
}

function isParameter(value: unknown): value is ComponentParameter {
  return hasStrings(value, ['label', 'value', 'meaning']);
}

function isScene(value: unknown): value is SceneDefinition {
  return hasStrings(value, ['primitive', 'color']) &&
    scenePrimitives.has(value.primitive as ScenePrimitive) &&
    isVector(value.position) && isVector(value.scale) && isVector(value.explodedOffset);
}

function isComponent(value: unknown): value is StructureComponentDefinition {
  return hasStrings(value, ['id', 'name', 'systemId', 'category', 'location', 'role', 'sourceType']) &&
    sourceTypes.has(value.sourceType as SourceType) &&
    Array.isArray(value.parameters) && value.parameters.every(isParameter) &&
    isStringArray(value.relatedComponentIds) &&
    isStringArray(value.installation) &&
    isStringArray(value.commonMistakes) &&
    isScene(value.scene);
}

function isRelationship(value: unknown): value is SystemRelationship {
  return hasStrings(value, ['id', 'title', 'kind', 'explanation']) &&
    ['energy', 'signal', 'mechanical'].includes(value.kind) && isStringArray(value.nodeIds);
}

function isOption(value: unknown): value is TaskOption {
  return hasStrings(value, ['id', 'label']);
}

function isTask(value: unknown): value is LearningTask {
  return hasStrings(value, [
    'id', 'type', 'title', 'prompt', 'correctOptionId', 'explanation', 'consequence', 'reviewStageId', 'sourceType',
  ]) && taskTypes.has(value.type as TaskType) && sourceTypes.has(value.sourceType as SourceType) &&
    Array.isArray(value.options) && value.options.length >= 2 && value.options.every(isOption) &&
    value.options.some((option) => option.id === value.correctOptionId);
}

function isStandard(value: unknown): value is StandardReference {
  return hasStrings(value, ['id', 'label', 'sourceType', 'detail']) && sourceTypes.has(value.sourceType as SourceType);
}

export function parseStructureCourse(value: unknown): StructureCourseContent | null {
  if (!isRecord(value) || typeof value.version !== 'string' || !isRecord(value.profile)) {
    return null;
  }
  const profile = value.profile;
  if (
    typeof profile.id !== 'string' || typeof profile.title !== 'string' ||
    profile.aircraftType !== 'quad-x' || profile.referencePlatform !== 'px4' ||
    typeof profile.estimatedMinutes !== 'number' || typeof profile.passScore !== 'number'
  ) {
    return null;
  }
  if (
    !Array.isArray(value.stages) || !value.stages.every(isStage) ||
    !Array.isArray(value.systems) || !value.systems.every(isSystem) ||
    !Array.isArray(value.components) || !value.components.every(isComponent) ||
    !Array.isArray(value.relationships) || !value.relationships.every(isRelationship) ||
    !Array.isArray(value.scenarios) || !value.scenarios.every(isTask) ||
    !Array.isArray(value.assessment) || !value.assessment.every(isTask) ||
    !Array.isArray(value.standards) || !value.standards.every(isStandard)
  ) {
    return null;
  }

  const stageIds = new Set(value.stages.map((stage) => stage.id));
  const systemIds = new Set(value.systems.map((system) => system.id));
  const componentIds = new Set(value.components.map((component) => component.id));
  const validComponents = value.components.every((component) =>
    systemIds.has(component.systemId) && component.relatedComponentIds.every((id) => componentIds.has(id))
  );
  const validRelationships = value.relationships.every((relationship) =>
    relationship.nodeIds.every((id) => componentIds.has(id))
  );
  const validTasks = [...value.scenarios, ...value.assessment].every((task) => stageIds.has(task.reviewStageId));
  if (!validComponents || !validRelationships || !validTasks || value.stages.length === 0 || value.systems.length === 0) {
    return null;
  }

  return value as unknown as StructureCourseContent;
}

export function checkTask(task: LearningTask, selectedOptionId: string) {
  return {
    correct: selectedOptionId === task.correctOptionId,
    explanation: task.explanation,
    consequence: task.consequence,
  };
}

export function calculateAssessment(
  questions: AssessmentQuestion[],
  answers: Record<string, string>,
  passScore: number
): AssessmentResult {
  const incorrectQuestionIds: string[] = [];
  const reviewStageIds = new Set<string>();
  let correct = 0;
  questions.forEach((question) => {
    if (answers[question.id] === question.correctOptionId) {
      correct += 1;
    } else {
      incorrectQuestionIds.push(question.id);
      reviewStageIds.add(question.reviewStageId);
    }
  });
  const score = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
  return {
    answered: questions.filter((question) => Boolean(answers[question.id])).length,
    correct,
    score,
    passed: score >= passScore,
    incorrectQuestionIds,
    reviewStageIds: Array.from(reviewStageIds),
  };
}

export function buildTrainingResult(
  course: StructureCourseContent,
  completedStageIds: string[],
  completedScenarioIds: string[],
  assessment: AssessmentResult | null
): StructureTrainingResult {
  return {
    courseVersion: course.version,
    completedStageIds,
    completedScenarioIds,
    assessment,
  };
}

export const sourceLabels: Record<SourceType, string> = {
  general: '通用原则',
  px4: 'PX4 映射',
  'teaching-derived': '教学归纳',
};
