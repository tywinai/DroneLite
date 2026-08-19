export type ScenarioPhase = 'ready' | 'running' | 'paused' | 'countdown' | 'finished';

export interface Vector2 {
  x: number;
  z: number;
}

export interface ScenarioInput {
  forward: number;
  strafe: number;
  yaw: number;
}

export const neutralScenarioInput: ScenarioInput = { forward: 0, strafe: 0, yaw: 0 };

export interface ScenarioDroneState {
  position: Vector2;
  heading: number;
  velocity: Vector2;
}

export interface CropPlot {
  id: number;
  position: Vector2;
  covered: boolean;
  contactSeconds: number;
}

export interface CropProtectionState {
  phase: ScenarioPhase;
  drone: ScenarioDroneState;
  plots: CropPlot[];
  sprayOn: boolean;
  battery: number;
  chemical: number;
  elapsedSeconds: number;
}

export interface CropMetrics {
  coveredPlots: number;
  totalPlots: number;
  coveragePercent: number;
  sprayedArea: number;
  battery: number;
  chemical: number;
}

export type FootballResult = 'win' | 'draw' | 'lose';

export interface FootballBallState {
  position: Vector2;
  velocity: Vector2;
}

export interface FootballState {
  phase: ScenarioPhase;
  player: ScenarioDroneState;
  opponent: ScenarioDroneState;
  ball: FootballBallState;
  playerScore: number;
  opponentScore: number;
  playerGoals: number;
  opponentGoals: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  kickoffSeconds: number;
  aiThinkSeconds: number;
  aiInput: ScenarioInput;
  result?: FootballResult;
}

export interface FootballMetrics {
  playerScore: number;
  opponentScore: number;
  playerGoals: number;
  opponentGoals: number;
  remainingSeconds: number;
  result?: FootballResult;
}
