import type {
  CropMetrics,
  CropPlot,
  CropProtectionState,
  FootballMetrics,
  FootballResult,
  FootballState,
  ScenarioDroneState,
  ScenarioInput,
  Vector2,
} from './model';

export const CROP_COLUMNS = 10;
export const CROP_ROWS = 8;
export const CROP_PLOT_COUNT = CROP_COLUMNS * CROP_ROWS;
export const CROP_PLOT_AREA_SQUARE_METERS = 10;
export const CROP_CONTACT_THRESHOLD_SECONDS = 0.4;
export const CROP_SPRAY_RADIUS = 1.65;
export const CROP_CHEMICAL_PER_SECOND = 1.25;
export const CROP_BATTERY_PER_SECOND = 0.4;

export const FOOTBALL_MATCH_SECONDS = 180;
export const FOOTBALL_KICKOFF_SECONDS = 3;
export const FOOTBALL_AI_THINK_SECONDS = 0.3;
export const FOOTBALL_PLAYER_SPEED = 6.4;
export const FOOTBALL_AI_SPEED = FOOTBALL_PLAYER_SPEED * 0.85;

export const CROP_BOUNDS = { minX: -10, maxX: 10, minZ: -7, maxZ: 7 } as const;
export const FOOTBALL_BOUNDS = { minX: -14, maxX: 14, minZ: -8, maxZ: 8 } as const;
export const FOOTBALL_GOAL_Z = 0;
export const FOOTBALL_GOAL_HALF_WIDTH = 2.5;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const length = (vector: Vector2) => Math.hypot(vector.x, vector.z);

function normalizeInput(input: ScenarioInput): ScenarioInput {
  const magnitude = Math.hypot(input.forward, input.strafe);
  const scale = magnitude > 1 ? 1 / magnitude : 1;
  return {
    forward: clamp(input.forward * scale, -1, 1),
    strafe: clamp(input.strafe * scale, -1, 1),
    yaw: clamp(input.yaw, -1, 1),
  };
}

function moveDrone(
  drone: ScenarioDroneState,
  input: ScenarioInput,
  deltaSeconds: number,
  speed: number,
  bounds: typeof CROP_BOUNDS | typeof FOOTBALL_BOUNDS
): ScenarioDroneState {
  const normalized = normalizeInput(input);
  const sin = Math.sin(drone.heading);
  const cos = Math.cos(drone.heading);
  const worldX = normalized.strafe * cos + normalized.forward * sin;
  const worldZ = normalized.strafe * sin - normalized.forward * cos;
  const velocity = { x: worldX * speed, z: worldZ * speed };
  return {
    position: {
      x: clamp(drone.position.x + velocity.x * deltaSeconds, bounds.minX, bounds.maxX),
      z: clamp(drone.position.z + velocity.z * deltaSeconds, bounds.minZ, bounds.maxZ),
    },
    heading: drone.heading + normalized.yaw * 2.2 * deltaSeconds,
    velocity,
  };
}

function initialDrone(position: Vector2, heading = 0): ScenarioDroneState {
  return { position, heading, velocity: { x: 0, z: 0 } };
}

function worldDirectionToInput(heading: number, direction: Vector2): ScenarioInput {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return {
    forward: direction.x * sin - direction.z * cos,
    strafe: direction.x * cos + direction.z * sin,
    yaw: 0,
  };
}

export function createCropPlots(): CropPlot[] {
  return Array.from({ length: CROP_PLOT_COUNT }, (_, id) => ({
    id,
    position: {
      x: (id % CROP_COLUMNS) * 2 - 9,
      z: Math.floor(id / CROP_COLUMNS) * 1.7 - 5.95,
    },
    covered: false,
    contactSeconds: 0,
  }));
}

export function createCropState(): CropProtectionState {
  return {
    phase: 'ready',
    drone: initialDrone({ x: 0, z: 7 }, 0),
    plots: createCropPlots(),
    sprayOn: false,
    battery: 100,
    chemical: 100,
    elapsedSeconds: 0,
  };
}

export function getCropMetrics(state: CropProtectionState): CropMetrics {
  const coveredPlots = state.plots.filter((plot) => plot.covered).length;
  return {
    coveredPlots,
    totalPlots: state.plots.length,
    coveragePercent: Math.round((coveredPlots / state.plots.length) * 100),
    sprayedArea: coveredPlots * CROP_PLOT_AREA_SQUARE_METERS,
    battery: Math.max(0, state.battery),
    chemical: Math.max(0, state.chemical),
  };
}

export function stepCropSimulation(
  state: CropProtectionState,
  input: ScenarioInput,
  deltaSeconds: number
): CropProtectionState {
  if (state.phase !== 'running' || deltaSeconds <= 0) return state;
  const delta = deltaSeconds;
  const drone = moveDrone(state.drone, input, delta, 5.5, CROP_BOUNDS);
  const spraying = state.sprayOn && state.chemical > 0;
  const plots = state.plots.map((plot) => {
    if (plot.covered || !spraying) {
      return plot.contactSeconds === 0 ? plot : { ...plot, contactSeconds: 0 };
    }
    const distance = Math.hypot(
      drone.position.x - plot.position.x,
      drone.position.z - plot.position.z
    );
    if (distance > CROP_SPRAY_RADIUS) return { ...plot, contactSeconds: 0 };
    const contactSeconds = plot.contactSeconds + delta;
    return { ...plot, contactSeconds, covered: contactSeconds >= CROP_CONTACT_THRESHOLD_SECONDS };
  });
  const next = {
    ...state,
    drone,
    plots,
    battery: Math.max(0, state.battery - CROP_BATTERY_PER_SECOND * delta),
    chemical: Math.max(0, state.chemical - (spraying ? CROP_CHEMICAL_PER_SECOND * delta : 0)),
    elapsedSeconds: state.elapsedSeconds + delta,
  };
  const metrics = getCropMetrics(next);
  return metrics.coveragePercent >= 100 || metrics.battery <= 0 || metrics.chemical <= 0
    ? { ...next, phase: 'finished', sprayOn: false }
    : next;
}

export function setCropPhase(
  state: CropProtectionState,
  phase: CropProtectionState['phase']
): CropProtectionState {
  if (state.phase === 'finished' && phase !== 'ready') return state;
  return { ...state, phase, sprayOn: phase === 'running' ? state.sprayOn : false };
}

export function createFootballState(): FootballState {
  return {
    phase: 'ready',
    player: initialDrone({ x: 0, z: 5.2 }, 0),
    opponent: initialDrone({ x: 0, z: -5.2 }, Math.PI),
    ball: { position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 } },
    playerScore: 0,
    opponentScore: 0,
    playerGoals: 0,
    opponentGoals: 0,
    remainingSeconds: FOOTBALL_MATCH_SECONDS,
    elapsedSeconds: 0,
    kickoffSeconds: 0,
    aiThinkSeconds: 0,
    aiInput: { forward: 0, strafe: 0, yaw: 0 },
  };
}

function addVectors(left: Vector2, right: Vector2): Vector2 {
  return { x: left.x + right.x, z: left.z + right.z };
}

function scaleVector(vector: Vector2, scale: number): Vector2 {
  return { x: vector.x * scale, z: vector.z * scale };
}

function toward(from: Vector2, target: Vector2): Vector2 {
  const delta = { x: target.x - from.x, z: target.z - from.z };
  const size = length(delta);
  return size === 0 ? { x: 0, z: 0 } : scaleVector(delta, 1 / size);
}

function reflectBall(ball: FootballState['ball']): FootballState['ball'] {
  const position = { ...ball.position };
  const velocity = { ...ball.velocity };
  if (position.x < FOOTBALL_BOUNDS.minX || position.x > FOOTBALL_BOUNDS.maxX) {
    position.x = clamp(position.x, FOOTBALL_BOUNDS.minX, FOOTBALL_BOUNDS.maxX);
    velocity.x *= -0.8;
  }
  if (position.z < FOOTBALL_BOUNDS.minZ || position.z > FOOTBALL_BOUNDS.maxZ) {
    position.z = clamp(position.z, FOOTBALL_BOUNDS.minZ, FOOTBALL_BOUNDS.maxZ);
    velocity.z *= -0.8;
  }
  return { position, velocity };
}

function pushBall(
  ball: FootballState['ball'],
  drone: ScenarioDroneState,
  strength: number
): FootballState['ball'] {
  const distance = Math.hypot(
    ball.position.x - drone.position.x,
    ball.position.z - drone.position.z
  );
  if (distance > 1.25) return ball;
  const direction = toward(drone.position, ball.position);
  const push =
    length(drone.velocity) > 0.1
      ? scaleVector(drone.velocity, 0.72)
      : scaleVector(direction, strength);
  return { ...ball, velocity: addVectors(ball.velocity, push) };
}

function goalFor(ball: FootballState['ball']): 'player' | 'opponent' | undefined {
  if (Math.abs(ball.position.x) > FOOTBALL_GOAL_HALF_WIDTH) return undefined;
  if (ball.position.z <= FOOTBALL_BOUNDS.minZ + 0.2) return 'player';
  if (ball.position.z >= FOOTBALL_BOUNDS.maxZ - 0.2) return 'opponent';
  return undefined;
}

function withGoal(state: FootballState, goal: 'player' | 'opponent'): FootballState {
  const playerScore = state.playerScore + (goal === 'player' ? 1 : 0);
  const opponentScore = state.opponentScore + (goal === 'opponent' ? 1 : 0);
  return {
    ...state,
    phase: 'countdown',
    playerScore,
    opponentScore,
    playerGoals: playerScore,
    opponentGoals: opponentScore,
    player: initialDrone({ x: 0, z: 5.2 }, 0),
    opponent: initialDrone({ x: 0, z: -5.2 }, Math.PI),
    ball: { position: { x: 0, z: 0 }, velocity: { x: 0, z: 0 } },
    kickoffSeconds: FOOTBALL_KICKOFF_SECONDS,
    aiThinkSeconds: 0,
    aiInput: { forward: 0, strafe: 0, yaw: 0 },
  };
}

export function stepFootballSimulation(
  state: FootballState,
  input: ScenarioInput,
  deltaSeconds: number
): FootballState {
  if ((state.phase !== 'running' && state.phase !== 'countdown') || deltaSeconds <= 0) return state;
  const delta = deltaSeconds;
  const remainingSeconds = Math.max(0, state.remainingSeconds - delta);
  if (remainingSeconds <= 0) {
    return { ...state, remainingSeconds: 0, phase: 'finished', result: getFootballResult(state) };
  }
  if (state.phase === 'countdown') {
    const kickoffSeconds = Math.max(0, state.kickoffSeconds - delta);
    return {
      ...state,
      remainingSeconds,
      elapsedSeconds: state.elapsedSeconds + delta,
      kickoffSeconds,
      phase: kickoffSeconds > 0 ? 'countdown' : 'running',
    };
  }
  const player = moveDrone(state.player, input, delta, FOOTBALL_PLAYER_SPEED, FOOTBALL_BOUNDS);
  const nextAiThinkSeconds = state.aiThinkSeconds + delta;
  const shouldRefreshAi = nextAiThinkSeconds >= FOOTBALL_AI_THINK_SECONDS;
  const aiDirection = shouldRefreshAi
    ? toward(state.opponent.position, state.ball.position)
    : undefined;
  const aiInput = aiDirection
    ? worldDirectionToInput(state.opponent.heading, aiDirection)
    : state.aiInput;
  const ai = moveDrone(state.opponent, aiInput, delta, FOOTBALL_AI_SPEED, FOOTBALL_BOUNDS);
  let ball = {
    ...state.ball,
    position: addVectors(state.ball.position, scaleVector(state.ball.velocity, delta)),
    velocity: scaleVector(state.ball.velocity, Math.max(0, 1 - delta * 1.8)),
  };
  ball = pushBall(pushBall(ball, player, 3.2), ai, 2.4);
  ball = reflectBall(ball);
  const goal = goalFor(ball);
  const next = {
    ...state,
    player,
    opponent: ai,
    ball,
    remainingSeconds,
    elapsedSeconds: state.elapsedSeconds + delta,
    aiThinkSeconds: shouldRefreshAi
      ? nextAiThinkSeconds % FOOTBALL_AI_THINK_SECONDS
      : nextAiThinkSeconds,
    aiInput,
  };
  return goal ? withGoal(next, goal) : next;
}

export function getFootballResult(
  state: Pick<FootballState, 'playerScore' | 'opponentScore'>
): FootballResult {
  if (state.playerScore > state.opponentScore) return 'win';
  if (state.playerScore < state.opponentScore) return 'lose';
  return 'draw';
}

export function getFootballMetrics(state: FootballState): FootballMetrics {
  return {
    playerScore: state.playerScore,
    opponentScore: state.opponentScore,
    playerGoals: state.playerGoals,
    opponentGoals: state.opponentGoals,
    remainingSeconds: state.remainingSeconds,
    result: state.result,
  };
}
