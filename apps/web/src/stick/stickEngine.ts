export type StickFormat = '1OV' | '2OV' | '5OV';
export type StickDifficulty = 'EASY' | 'PRO';
export type StickMode = 'BAT' | 'BOWL' | 'MATCH';
export type SwingSide = 'LEFT' | 'RIGHT' | 'STRAIGHT';
export type BowlStyle = 'FAST' | 'SWING' | 'SPIN' | 'YORKER' | 'BOUNCER';

export type DeliveryKind =
  | 'FAST'
  | 'BOUNCER'
  | 'YORKER'
  | 'INSWING'
  | 'OUTSWING'
  | 'SPIN'
  | 'SLOWER';

export type GamePhase =
  | 'MENU'
  | 'BOWL_AIM'       // Player picks pitch spot, style & taps BOWL
  | 'BOWL_RELEASE'   // Fast single-ring release timing during run-up!
  | 'RUNUP'
  | 'IN_FLIGHT'
  | 'BALL_HIT'
  | 'RESULT_HOLD'
  | 'INNINGS_BREAK'  // Between innings in MATCH mode
  | 'GAME_OVER';

export type ShotGrade = 'PERFECT' | 'GREAT' | 'GOOD' | 'EARLY' | 'LATE' | 'MISS';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BallSpec {
  kind: DeliveryKind;
  label: string;
  speedKph: number;
  releasePos: Vec3;
  bouncePos: Vec3; // y in 1.2..11.5m from batter stumps (y=0 in BAT, flipped automatically in BOWL)
  endPos: Vec3;    // at stumps plane
  flightTimeSec: number;
  bounceFrac: number;
  swingX: number;
  turnX: number;
  bounceHeightZ: number;
  isWide: boolean;
  isNoBall: boolean;
}

export interface BallOutcome {
  runs: number;
  isWicket: boolean;
  wicketType?: 'BOWLED' | 'CAUGHT' | 'LBW';
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isWide: boolean;
  isNoBall: boolean;
  grade: ShotGrade;
  swingSide: SwingSide | null;
  timingErrorMs: number;
  headline: string;
  subline: string;
  hitDistanceM: number;
}

export interface Fielder {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  chaseX: number;
  chaseY: number;
  jerseyIdx: number;
}

export interface TimberPiece {
  pos: Vec3;
  vel: Vec3;
  angle: number;
  angVel: number;
  len: number;
  isBail: boolean;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  size: number;
  color: string;
}

export interface TrailPoint {
  x: number;
  y: number;
  z: number;
  age: number;
}

export interface StickMatchStats {
  runs: number;
  wickets: number;
  maxWickets: number;
  legalBalls: number;
  maxBalls: number;
  target: number;
  fours: number;
  sixes: number;
  perfects: number;
  dotStreak: number;
  boundaryStreak: number;
  ballChips: string[];
  won: boolean;
  bestScore: number;
  inningsNumber: 1 | 2;
  firstInningsRuns: number | null;
}

export interface StickGameState {
  phase: GamePhase;
  mode: StickMode;
  role: 'BAT' | 'BOWL';
  format: StickFormat;
  difficulty: StickDifficulty;
  timeSec: number;
  phaseTime: number;
  stats: StickMatchStats;

  // Player Bowling controls (used when role === 'BOWL')
  bowlStyle: BowlStyle;
  bowlTargetX: number; // -1.25 .. 1.25
  bowlTargetY: number; // 1.4 .. 11.2 (distance from batter stumps!)
  bowlReleaseCursor: number; // -1 .. +1 (0 = dead-center gold!)
  bowlReleaseDir: 1 | -1;
  bowlReleaseGrade: 'PERFECT' | 'GOOD' | 'LOOSE' | 'NO_BALL' | null;
  bowlSwingDir: -1 | 1; // toggle inswing/outswing or off/leg spin

  // Live actors (always rendered relative to active role perspective!)
  bowlerProgress: number; // 0 = start of run-up, 1 = crease release, >1 follow-through
  bowlerX: number;
  batterSwingSide: SwingSide | null;
  batterSwingProgress: number;
  batterSwungThisBall: boolean;
  batterStepKind: 'FRONT' | 'BACK' | 'NONE';
  umpireSignal: 'NONE' | 'FOUR' | 'SIX' | 'OUT' | 'WIDE' | 'NO_BALL';
  umpireSignalTime: number;
  freeHitNextBall: boolean;

  // Delivery & Ball (in active camera coordinates: y=0 near, y=20.12 far)
  currentBall: BallSpec | null;
  ballPos: Vec3;
  ballShadowPos: Vec3;
  ballVisible: boolean;
  ballBounced: boolean;
  ballTrail: TrailPoint[];

  // Hit projectile
  hitStart: Vec3;
  hitVel: Vec3;
  hitBounces: number;
  hitLandedAt: Vec3 | null;
  hitCrossedRope: boolean;
  hitDurationSec: number;
  hitResultApplied: boolean;
  pendingOutcome: BallOutcome | null;

  // AI batting decision when player is bowling
  aiPlannedSwingTimeSec: number | null;
  aiPlannedSwingSide: SwingSide;

  // Visual juice
  hitStopSec: number;
  shakeAmp: number;
  shakeTime: number;
  banner: { title: string; subtitle: string; color: string; age: number; duration: number } | null;
  stumpsBroken: boolean;
  stumpsBrokenAtFarEnd: boolean;
  timber: TimberPiece[];
  particles: Particle[];
  fielders: Fielder[];
  soundEvents: SoundEvent[];
}

export type SoundEvent =
  | { type: 'BOUNCE' }
  | { type: 'BAT_CRACK'; strength: 'PERFECT' | 'GOOD' | 'EDGE' }
  | { type: 'SWOOSH' }
  | { type: 'TIMBER' }
  | { type: 'CROWD_FOUR' }
  | { type: 'CROWD_SIX' }
  | { type: 'CROWD_OUT' }
  | { type: 'WIN' }
  | { type: 'WIDE' }
  | { type: 'FOOTSTEP' };

export const FIELD_BOUNDARY_R = 58;
export const BOWLER_START_Y = 26.8;
export const BOWLER_RELEASE_Y = 19.8;
export const CONTACT_Y = 0.72;
export const PITCH_LENGTH_Y = 20.12;
export const GRAVITY = 9.81;

const BASE_FIELDERS: ReadonlyArray<{ x: number; y: number }> = [
  { x: -8.5, y: 14 },   // mid-wicket
  { x: -19.5, y: 27 },  // deep mid-wicket / cow corner
  { x: -9.5, y: 40 },   // long on
  { x: 9.8, y: 41 },    // long off
  { x: 20.5, y: 25 },   // deep extra cover
  { x: 9.2, y: 13 },    // cover
  { x: 24.5, y: 11 },   // deep point
  { x: -24.0, y: 10 },  // deep square leg
  { x: -4.2, y: 31 },   // mid-on guard
];

const FORMAT_META: Record<
  StickFormat,
  { overs: number; maxWickets: number; targetEasy: [number, number]; targetPro: [number, number] }
> = {
  '1OV': { overs: 1, maxWickets: 3, targetEasy: [14, 18], targetPro: [18, 24] },
  '2OV': { overs: 2, maxWickets: 5, targetEasy: [28, 36], targetPro: [36, 46] },
  '5OV': { overs: 5, maxWickets: 10, targetEasy: [66, 80], targetPro: [82, 102] },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function loadBestScore(format: StickFormat, mode: StickMode): number {
  try {
    const raw = window.localStorage.getItem(`stick_cricket_best_${mode}_${format}`);
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(format: StickFormat, mode: StickMode, score: number): number {
  const prev = loadBestScore(format, mode);
  if (mode === 'BOWL') {
    // Track best economy/fewest runs conceded? Keep highest wickets or runs score simple
    if (score <= prev) return prev;
  } else if (score <= prev) {
    return prev;
  }
  try {
    window.localStorage.setItem(`stick_cricket_best_${mode}_${format}`, String(score));
  } catch {
    // Ignore storage denial in opaque iframes
  }
  return score;
}

function createFielders(): Fielder[] {
  return BASE_FIELDERS.map((p, i) => ({
    x: p.x,
    y: p.y,
    homeX: p.x,
    homeY: p.y,
    chaseX: p.x,
    chaseY: p.y,
    jerseyIdx: i,
  }));
}

function pickTarget(format: StickFormat, difficulty: StickDifficulty): number {
  const range = difficulty === 'EASY' ? FORMAT_META[format].targetEasy : FORMAT_META[format].targetPro;
  return Math.round(randRange(range[0], range[1]));
}

export function createInitialStickState(
  format: StickFormat = '2OV',
  difficulty: StickDifficulty = 'EASY',
  mode: StickMode = 'MATCH'
): StickGameState {
  const meta = FORMAT_META[format];
  const initialRole: 'BAT' | 'BOWL' = mode === 'BOWL' ? 'BOWL' : 'BAT';
  return {
    phase: 'MENU',
    mode,
    role: initialRole,
    format,
    difficulty,
    timeSec: 0,
    phaseTime: 0,
    stats: {
      runs: 0,
      wickets: 0,
      maxWickets: meta.maxWickets,
      legalBalls: 0,
      maxBalls: meta.overs * 6,
      target: pickTarget(format, difficulty),
      fours: 0,
      sixes: 0,
      perfects: 0,
      dotStreak: 0,
      boundaryStreak: 0,
      ballChips: [],
      won: false,
      bestScore: loadBestScore(format, mode),
      inningsNumber: 1,
      firstInningsRuns: null,
    },
    bowlStyle: 'FAST',
    bowlTargetX: 0.14,
    bowlTargetY: 5.2,
    bowlReleaseCursor: -0.75,
    bowlReleaseDir: 1,
    bowlReleaseGrade: null,
    bowlSwingDir: -1,
    bowlerProgress: 0,
    bowlerX: 0.68,
    batterSwingSide: null,
    batterSwingProgress: 0,
    batterSwungThisBall: false,
    batterStepKind: 'NONE',
    umpireSignal: 'NONE',
    umpireSignalTime: 0,
    freeHitNextBall: false,
    currentBall: null,
    ballPos: { x: 0.68, y: BOWLER_START_Y, z: 1.0 },
    ballShadowPos: { x: 0.68, y: BOWLER_START_Y, z: 0 },
    ballVisible: false,
    ballBounced: false,
    ballTrail: [],
    hitStart: { x: 0, y: CONTACT_Y, z: 0.9 },
    hitVel: { x: 0, y: 0, z: 0 },
    hitBounces: 0,
    hitLandedAt: null,
    hitCrossedRope: false,
    hitDurationSec: 1.2,
    hitResultApplied: false,
    pendingOutcome: null,
    aiPlannedSwingTimeSec: null,
    aiPlannedSwingSide: 'STRAIGHT',
    hitStopSec: 0,
    shakeAmp: 0,
    shakeTime: 0,
    banner: null,
    stumpsBroken: false,
    stumpsBrokenAtFarEnd: false,
    timber: [],
    particles: [],
    fielders: createFielders(),
    soundEvents: [],
  };
}

export function startNewStickMatch(
  format: StickFormat,
  difficulty: StickDifficulty,
  mode: StickMode = 'MATCH'
): StickGameState {
  const s = createInitialStickState(format, difficulty, mode);
  if (mode === 'BOWL') {
    s.role = 'BOWL';
    s.phase = 'BOWL_AIM';
    s.phaseTime = 0;
    s.bowlerProgress = 0;
    s.ballVisible = false;
  } else {
    s.role = 'BAT';
    s.phase = 'RUNUP';
    s.phaseTime = 0;
    s.currentBall = generateBallSpec(difficulty, 0);
    s.bowlerX = s.currentBall.releasePos.x;
    s.bowlerProgress = 0;
    s.ballVisible = true;
  }
  return s;
}

export function startSecondInnings(state: StickGameState): void {
  const meta = FORMAT_META[state.format];
  const target = Math.max(1, state.stats.runs + 1);
  state.stats = {
    ...state.stats,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    maxBalls: meta.overs * 6,
    maxWickets: meta.maxWickets,
    target,
    firstInningsRuns: state.stats.runs,
    inningsNumber: 2,
    ballChips: [],
    dotStreak: 0,
    boundaryStreak: 0,
  };
  state.role = state.role === 'BAT' ? 'BOWL' : 'BAT';
  state.freeHitNextBall = false;
  state.stumpsBroken = false;
  state.timber = [];
  state.ballTrail = [];
  state.banner = null;
  state.pendingOutcome = null;
  state.hitResultApplied = false;
  state.batterSwingSide = null;
  state.batterSwingProgress = 0;
  state.batterSwungThisBall = false;
  state.umpireSignal = 'NONE';
  resetFielders(state.fielders);

  if (state.role === 'BOWL') {
    state.phase = 'BOWL_AIM';
    state.phaseTime = 0;
    state.bowlerProgress = 0;
    state.ballVisible = false;
  } else {
    state.phase = 'RUNUP';
    state.phaseTime = 0;
    state.currentBall = generateBallSpec(state.difficulty, 0);
    state.bowlerX = state.currentBall.releasePos.x;
    state.bowlerProgress = 0;
    state.ballVisible = true;
  }
}

export function setBowlTarget(state: StickGameState, targetX: number, targetY: number): void {
  if (state.role !== 'BOWL' || state.phase !== 'BOWL_AIM') return;
  state.bowlTargetX = clamp(targetX, -1.22, 1.22);
  state.bowlTargetY = clamp(targetY, 1.4, 11.2);
}

export function setBowlStyle(state: StickGameState, style: BowlStyle): void {
  if (state.role !== 'BOWL' || state.phase !== 'BOWL_AIM') return;
  if (state.bowlStyle === style && (style === 'SWING' || style === 'SPIN')) {
    // Re-tapping SWING or SPIN flips direction (Out/In or Leg/Off!)
    state.bowlSwingDir = state.bowlSwingDir === -1 ? 1 : -1;
  }
  state.bowlStyle = style;
  if (style === 'YORKER') {
    state.bowlTargetY = 1.9;
  } else if (style === 'BOUNCER') {
    state.bowlTargetY = 9.4;
  } else if (state.bowlTargetY < 3.0 || state.bowlTargetY > 8.6) {
    state.bowlTargetY = 5.4;
  }
}

export function beginPlayerBowl(state: StickGameState): void {
  if (state.role !== 'BOWL' || state.phase !== 'BOWL_AIM') return;
  state.phase = 'BOWL_RELEASE';
  state.phaseTime = 0;
  state.bowlReleaseCursor = -0.82;
  state.bowlReleaseDir = 1;
  state.bowlReleaseGrade = null;
  state.bowlerProgress = 0;
  state.ballVisible = true;
}

export function lockPlayerBowlRelease(state: StickGameState, quickMode = false): void {
  if (state.role !== 'BOWL') return;
  if (quickMode && state.phase === 'BOWL_AIM') {
    state.bowlReleaseCursor = 0.04;
  } else if (state.phase !== 'BOWL_RELEASE') {
    return;
  }

  const err = quickMode ? 0.04 : Math.abs(state.bowlReleaseCursor);
  const isNoBall = !quickMode && state.bowlReleaseCursor > 0.88;
  let grade: StickGameState['bowlReleaseGrade'] = 'GOOD';
  let scatterX = 0.08;
  let scatterY = 0.35;
  let speedBonus = 0;

  if (isNoBall) {
    grade = 'NO_BALL';
    scatterX = 0.38;
    scatterY = 1.4;
    speedBonus = 4;
  } else if (err <= 0.16) {
    grade = 'PERFECT';
    scatterX = 0.02;
    scatterY = 0.1;
    speedBonus = 6;
  } else if (err <= 0.42) {
    grade = 'GOOD';
    scatterX = 0.12;
    scatterY = 0.55;
    speedBonus = 2;
  } else {
    grade = 'LOOSE';
    scatterX = 0.34;
    scatterY = 1.45;
    speedBonus = -4;
  }
  state.bowlReleaseGrade = grade;

  const isWide = Math.abs(state.bowlTargetX + (Math.random() * 2 - 1) * scatterX) > 1.04;
  const bounceY = clamp(state.bowlTargetY + (Math.random() * 2 - 1) * scatterY, 1.25, 11.4);
  const bounceX = clamp(state.bowlTargetX + (Math.random() * 2 - 1) * scatterX, -1.2, 1.2);

  let kind: DeliveryKind = 'FAST';
  let label = 'FAST';
  let swingX = 0;
  let turnX = 0;
  let speedKph = 138 + speedBonus;
  let flightTimeSec = 0.72;
  let bounceHeightZ = 0.78;
  let bounceFrac = clamp(1 - bounceY / PITCH_LENGTH_Y, 0.42, 0.90);

  switch (state.bowlStyle) {
    case 'FAST':
      kind = 'FAST';
      label = 'FAST';
      speedKph = 140 + speedBonus;
      flightTimeSec = 0.68;
      bounceHeightZ = bounceY <= 3.5 ? 0.42 : bounceY >= 8.2 ? 1.38 : 0.76;
      break;
    case 'SWING':
      kind = state.bowlSwingDir < 0 ? 'INSWING' : 'OUTSWING';
      label = state.bowlSwingDir < 0 ? 'INSWING' : 'OUTSWING';
      swingX = state.bowlSwingDir * (grade === 'PERFECT' ? 0.88 : 0.58);
      speedKph = 133 + speedBonus;
      flightTimeSec = 0.72;
      bounceHeightZ = bounceY <= 3.5 ? 0.44 : 0.74;
      break;
    case 'SPIN':
      kind = 'SPIN';
      label = state.bowlSwingDir < 0 ? 'OFF SPIN' : 'LEG SPIN';
      turnX = state.bowlSwingDir * (grade === 'PERFECT' ? 0.82 : 0.55);
      speedKph = 86 + speedBonus * 0.6;
      flightTimeSec = 0.92;
      bounceHeightZ = 0.96;
      break;
    case 'YORKER':
      kind = 'YORKER';
      label = 'YORKER';
      speedKph = 142 + speedBonus;
      flightTimeSec = 0.66;
      bounceFrac = 0.88;
      bounceHeightZ = 0.30;
      break;
    case 'BOUNCER':
      kind = 'BOUNCER';
      label = 'SHORT';
      speedKph = 139 + speedBonus;
      flightTimeSec = 0.74;
      bounceFrac = 0.52;
      bounceHeightZ = 1.48;
      break;
  }

  const endX = isWide
    ? bounceX * 1.15
    : clamp(bounceX + turnX * 0.65 + swingX * 0.35, -0.78, 0.78);

  // Store ball coordinates in STANDARD (batter=0, bowler=20.12) space!
  // Renderer handles flipping smoothly for BOWL perspective.
  state.currentBall = {
    kind,
    label: grade === 'PERFECT' ? `${label} ★` : isNoBall ? 'NO BALL' : label,
    speedKph: Math.round(speedKph),
    releasePos: { x: 0.68, y: BOWLER_RELEASE_Y, z: 2.08 },
    bouncePos: { x: bounceX, y: bounceY, z: 0.035 },
    endPos: { x: endX, y: 0, z: bounceHeightZ },
    flightTimeSec,
    bounceFrac,
    swingX,
    turnX,
    bounceHeightZ,
    isWide,
    isNoBall,
  };

  // Schedule AI batter reaction based on delivery quality!
  const perfectBonus = grade === 'PERFECT' ? 1 : 0;
  const loosePenalty = grade === 'LOOSE' || grade === 'NO_BALL' ? 1 : 0;
  const leaveChance = isWide ? 0.82 : 0.0;
  if (Math.random() < leaveChance) {
    state.aiPlannedSwingTimeSec = null;
  } else {
    const idealU = 1 - (CONTACT_Y / Math.max(2, bounceY)) * (1 - bounceFrac);
    const idealT = idealU * flightTimeSec;
    const baseErrMs =
      state.difficulty === 'EASY'
        ? randRange(-145, 165)
        : randRange(-110, 125);
    const qualityShift = perfectBonus * (Math.random() < 0.5 ? -58 : 65) - loosePenalty * baseErrMs * 0.48;
    const finalErrSec = (baseErrMs + qualityShift) / 1000;
    state.aiPlannedSwingTimeSec = Math.max(0.24, idealT + finalErrSec);
    state.aiPlannedSwingSide = endX < -0.1 ? 'LEFT' : endX > 0.1 ? 'RIGHT' : Math.random() < 0.5 ? 'STRAIGHT' : 'RIGHT';
  }

  state.batterSwingSide = null;
  state.batterSwingProgress = 0;
  state.batterSwungThisBall = false;
  state.ballBounced = false;
  state.ballTrail = [];
  state.bowlerX = 0.68;
  state.bowlerProgress = 0.72; // release transition seamlessly from release meter!
  state.phase = 'IN_FLIGHT';
  state.phaseTime = 0;
  state.ballVisible = true;
}

export function generateBallSpec(difficulty: StickDifficulty, ballNumber: number): BallSpec {
  const roll = Math.random();
  let kind: DeliveryKind = 'FAST';
  if (difficulty === 'EASY') {
    if (roll < 0.34) kind = 'FAST';
    else if (roll < 0.54) kind = 'SPIN';
    else if (roll < 0.70) kind = 'BOUNCER';
    else if (roll < 0.84) kind = 'YORKER';
    else kind = 'SLOWER';
  } else {
    if (roll < 0.20) kind = 'FAST';
    else if (roll < 0.36) kind = 'INSWING';
    else if (roll < 0.52) kind = 'OUTSWING';
    else if (roll < 0.67) kind = 'BOUNCER';
    else if (roll < 0.80) kind = 'YORKER';
    else if (roll < 0.91) kind = 'SPIN';
    else kind = 'SLOWER';
  }

  const speedBoost = difficulty === 'PRO' ? 6 : 0;
  const ballJitter = Math.min(4, ballNumber * 0.15);
  const wideChance = difficulty === 'EASY' ? 0.05 : 0.04;
  const isWide = Math.random() < wideChance;

  const overSide = Math.random() < 0.82 ? 0.68 : -0.68;
  let endX = isWide
    ? (Math.random() < 0.5 ? -1.32 : 1.32)
    : randRange(-0.46, 0.52);

  let bounceY = 5.4;
  let flightTimeSec = 0.78;
  let bounceFrac = 0.66;
  let swingX = 0;
  let turnX = 0;
  let bounceHeightZ = 0.76;
  let speedKph = 136 + speedBoost + ballJitter;
  let label = 'FAST';

  switch (kind) {
    case 'FAST':
      bounceY = randRange(4.8, 6.8);
      flightTimeSec = difficulty === 'EASY' ? randRange(0.78, 0.86) : randRange(0.66, 0.74);
      bounceFrac = 0.67;
      bounceHeightZ = randRange(0.68, 0.92);
      speedKph = randRange(134, 143) + speedBoost;
      label = 'FAST';
      break;
    case 'BOUNCER':
      bounceY = randRange(8.2, 10.6);
      flightTimeSec = difficulty === 'EASY' ? randRange(0.84, 0.92) : randRange(0.70, 0.78);
      bounceFrac = 0.52;
      bounceHeightZ = randRange(1.25, 1.58);
      speedKph = randRange(136, 145) + speedBoost;
      label = 'SHORT';
      break;
    case 'YORKER':
      bounceY = randRange(1.3, 2.5);
      flightTimeSec = difficulty === 'EASY' ? randRange(0.76, 0.84) : randRange(0.62, 0.70);
      bounceFrac = 0.88;
      bounceHeightZ = randRange(0.26, 0.44);
      speedKph = randRange(138, 147) + speedBoost;
      label = 'YORKER';
      break;
    case 'INSWING':
      bounceY = randRange(3.6, 5.8);
      flightTimeSec = randRange(0.68, 0.76);
      bounceFrac = 0.72;
      swingX = -0.72;
      bounceHeightZ = randRange(0.55, 0.80);
      speedKph = randRange(130, 139) + speedBoost;
      label = 'INSWING';
      break;
    case 'OUTSWING':
      bounceY = randRange(4.0, 6.2);
      flightTimeSec = randRange(0.68, 0.76);
      bounceFrac = 0.72;
      swingX = 0.74;
      bounceHeightZ = randRange(0.58, 0.82);
      speedKph = randRange(130, 139) + speedBoost;
      label = 'OUTSWING';
      break;
    case 'SPIN':
      bounceY = randRange(4.0, 6.6);
      flightTimeSec = difficulty === 'EASY' ? randRange(0.96, 1.06) : randRange(0.86, 0.96);
      bounceFrac = 0.70;
      turnX = Math.random() < 0.5 ? -0.68 : 0.68;
      bounceHeightZ = randRange(0.82, 1.06);
      speedKph = randRange(84, 94);
      label = turnX < 0 ? 'OFF SPIN' : 'LEG SPIN';
      break;
    case 'SLOWER':
      bounceY = randRange(4.6, 7.0);
      flightTimeSec = difficulty === 'EASY' ? randRange(0.92, 1.00) : randRange(0.82, 0.90);
      bounceFrac = 0.69;
      bounceHeightZ = randRange(0.68, 0.90);
      speedKph = randRange(108, 118);
      label = 'SLOWER';
      break;
  }

  const bounceX = isWide
    ? endX * 0.75
    : clamp(endX - turnX * 0.65 - swingX * 0.15, -0.78, 0.78);
  endX = isWide ? endX : clamp(endX, -0.62, 0.62);

  return {
    kind,
    label,
    speedKph: Math.round(speedKph),
    releasePos: { x: overSide, y: BOWLER_RELEASE_Y, z: 2.08 },
    bouncePos: { x: bounceX, y: bounceY, z: 0.035 },
    endPos: { x: endX, y: 0, z: bounceHeightZ },
    flightTimeSec,
    bounceFrac,
    swingX,
    turnX,
    bounceHeightZ,
    isWide,
    isNoBall: false,
  };
}

export function sampleBallAt(ball: BallSpec, uRaw: number): Vec3 {
  const u = clamp(uRaw, 0, 1.28);
  const bf = ball.bounceFrac;

  if (u <= bf) {
    const t = u / Math.max(0.05, bf);
    const arcLift = ball.kind === 'SPIN' ? 1.05 : ball.kind === 'SLOWER' ? 0.72 : 0.34;
    const x = lerp(ball.releasePos.x, ball.bouncePos.x, t) + Math.sin(t * Math.PI) * ball.swingX * 0.42;
    const y = lerp(ball.releasePos.y, ball.bouncePos.y, t);
    const zBase = lerp(ball.releasePos.z, 0.035, t * t);
    const z = Math.max(0.035, zBase + Math.sin(t * Math.PI) * arcLift);
    return { x, y, z };
  }

  const t = (u - bf) / Math.max(0.05, 1 - bf);
  const x =
    lerp(ball.bouncePos.x, ball.endPos.x, t) +
    Math.sin(Math.min(1, t) * Math.PI) * ball.swingX * 0.14;
  const y = lerp(ball.bouncePos.y, ball.endPos.y, t);
  const peak = ball.bounceHeightZ * (ball.kind === 'BOUNCER' ? 1.08 : 1.02);
  const z = Math.max(0.04, peak * (1 - Math.pow(t - 0.85, 2) * 1.15));
  return { x, y, z };
}

function resetFielders(fielders: Fielder[]): void {
  for (const f of fielders) {
    f.x = f.homeX;
    f.y = f.homeY;
    f.chaseX = f.homeX;
    f.chaseY = f.homeY;
  }
}

function spawnParticles(
  state: StickGameState,
  x: number,
  y: number,
  z: number,
  count: number,
  color: string,
  spread: number,
  upSpeed: number
): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = randRange(0.4, 1.0) * spread;
    state.particles.push({
      x,
      y,
      z,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      vz: randRange(0.4, 1.1) * upSpeed,
      age: 0,
      maxAge: randRange(0.32, 0.72),
      size: randRange(0.05, 0.12),
      color,
    });
  }
}

function breakStumps(state: StickGameState, impactVx: number, atFarEnd: boolean): void {
  if (state.stumpsBroken) return;
  state.stumpsBroken = true;
  state.stumpsBrokenAtFarEnd = atFarEnd;
  const sy = atFarEnd ? PITCH_LENGTH_Y : 0;
  const dirY = atFarEnd ? 1 : -1;
  state.timber = [
    { pos: { x: -0.11, y: sy, z: 0.36 }, vel: { x: impactVx - 1.4, y: dirY * 3.2, z: 2.2 }, angle: 0, angVel: 9, len: 0.72, isBail: false },
    { pos: { x: 0.0, y: sy, z: 0.36 }, vel: { x: impactVx + 0.3, y: dirY * 5.4, z: 3.1 }, angle: 0, angVel: -13, len: 0.72, isBail: false },
    { pos: { x: 0.11, y: sy, z: 0.36 }, vel: { x: impactVx + 1.8, y: dirY * 2.9, z: 1.9 }, angle: 0, angVel: 7, len: 0.72, isBail: false },
    { pos: { x: -0.06, y: sy, z: 0.74 }, vel: { x: impactVx - 2.6, y: dirY * 4.2, z: 4.9 }, angle: 0.4, angVel: 18, len: 0.14, isBail: true },
    { pos: { x: 0.06, y: sy, z: 0.74 }, vel: { x: impactVx + 2.8, y: dirY * 3.9, z: 5.3 }, angle: -0.4, angVel: -20, len: 0.14, isBail: true },
  ];
}

function finishMatch(state: StickGameState, userWon: boolean, title: string, subtitle: string, color: string): void {
  state.phase = 'GAME_OVER';
  state.stats.won = userWon;
  const metric = state.role === 'BOWL' && state.mode === 'BOWL' ? state.stats.wickets : state.stats.runs;
  state.stats.bestScore = saveBestScore(state.format, state.mode, metric);
  if (userWon) {
    state.soundEvents.push({ type: 'WIN' });
    spawnParticles(state, 0, 4, 1.8, 30, '#f5b942', 5.8, 7.6);
    spawnParticles(state, 0, 4, 1.8, 22, '#22b561', 4.6, 6.8);
  }
  state.banner = {
    title,
    subtitle,
    color,
    age: 0,
    duration: 99,
  };
}

function startNextBall(state: StickGameState): void {
  const isUserBowling = state.role === 'BOWL';
  const targetReached = state.stats.runs >= state.stats.target;
  const inningsDone =
    state.stats.wickets >= state.stats.maxWickets ||
    state.stats.legalBalls >= state.stats.maxBalls;

  if (state.mode === 'MATCH' && state.stats.inningsNumber === 1) {
    if (inningsDone) {
      state.phase = 'INNINGS_BREAK';
      state.phaseTime = 0;
      state.banner = null;
      return;
    }
  } else {
    if (targetReached) {
      if (isUserBowling) {
        finishMatch(
          state,
          false,
          'CHASED DOWN',
          `Opponent made ${state.stats.runs}/${state.stats.wickets} · Target ${state.stats.target}`,
          '#e03e36'
        );
      } else {
        finishMatch(
          state,
          true,
          'YOU WIN!',
          `${state.stats.runs}/${state.stats.wickets} · ${state.stats.maxBalls - state.stats.legalBalls} balls left`,
          '#f5b942'
        );
      }
      return;
    }
    if (inningsDone) {
      const short = Math.max(1, state.stats.target - state.stats.runs);
      if (isUserBowling) {
        finishMatch(
          state,
          true,
          'YOU WIN!',
          `Defended by ${short} run${short === 1 ? '' : 's'}!`,
          '#f5b942'
        );
      } else {
        finishMatch(
          state,
          false,
          'INNINGS OVER',
          `${state.stats.runs}/${state.stats.wickets} · Short by ${short}`,
          '#e03e36'
        );
      }
      return;
    }
  }

  state.batterSwingSide = null;
  state.batterSwingProgress = 0;
  state.batterSwungThisBall = false;
  state.batterStepKind = 'NONE';
  state.umpireSignal = 'NONE';
  state.ballBounced = false;
  state.ballTrail = [];
  state.stumpsBroken = false;
  state.stumpsBrokenAtFarEnd = false;
  state.timber = [];
  state.pendingOutcome = null;
  state.hitResultApplied = false;
  state.hitLandedAt = null;
  state.hitCrossedRope = false;
  state.hitBounces = 0;
  state.aiPlannedSwingTimeSec = null;
  resetFielders(state.fielders);

  if (isUserBowling) {
    state.phase = 'BOWL_AIM';
    state.phaseTime = 0;
    state.bowlerProgress = 0;
    state.bowlReleaseGrade = null;
    state.ballVisible = false;
  } else {
    state.phase = 'RUNUP';
    state.phaseTime = 0;
    state.currentBall = generateBallSpec(state.difficulty, state.stats.legalBalls);
    state.bowlerX = state.currentBall.releasePos.x;
    state.bowlerProgress = 0;
    state.ballVisible = true;
  }
}

function applyOutcome(state: StickGameState, outcome: BallOutcome): void {
  if (state.hitResultApplied) return;
  state.hitResultApplied = true;

  if (outcome.isNoBall) {
    state.stats.runs += 1 + outcome.runs;
    state.stats.ballChips.push('NB');
    state.umpireSignal = 'NO_BALL';
    state.freeHitNextBall = true;
    state.stats.boundaryStreak = 0;
    state.soundEvents.push({ type: 'WIDE' });
  } else if (outcome.isWide) {
    state.stats.runs += 1;
    state.stats.ballChips.push('WD');
    state.umpireSignal = 'WIDE';
    state.stats.boundaryStreak = 0;
    state.soundEvents.push({ type: 'WIDE' });
  } else {
    const canBeOut = !state.freeHitNextBall;
    state.freeHitNextBall = false;
    state.stats.legalBalls += 1;
    state.stats.runs += outcome.runs;

    if (outcome.isBoundaryFour) {
      state.stats.fours += 1;
      state.stats.boundaryStreak += 1;
      state.stats.dotStreak = 0;
    } else if (outcome.isBoundarySix) {
      state.stats.sixes += 1;
      state.stats.boundaryStreak += 1;
      state.stats.dotStreak = 0;
    } else if (outcome.runs === 0) {
      state.stats.dotStreak += 1;
      state.stats.boundaryStreak = 0;
    } else {
      state.stats.boundaryStreak = 0;
      state.stats.dotStreak = 0;
    }

    if (outcome.grade === 'PERFECT') state.stats.perfects += 1;

    if (outcome.isWicket && canBeOut) {
      state.stats.wickets += 1;
      state.stats.ballChips.push('W');
      state.umpireSignal = 'OUT';
      state.soundEvents.push({ type: 'CROWD_OUT' });
    } else if (outcome.isBoundarySix) {
      state.stats.ballChips.push('6');
      state.umpireSignal = 'SIX';
      state.soundEvents.push({ type: 'CROWD_SIX' });
      spawnParticles(state, 0, 12, 2.5, 24, '#f5b942', 6.4, 6.2);
    } else if (outcome.isBoundaryFour) {
      state.stats.ballChips.push('4');
      state.umpireSignal = 'FOUR';
      state.soundEvents.push({ type: 'CROWD_FOUR' });
      spawnParticles(state, 0, 12, 1.5, 16, '#22b561', 4.6, 4.6);
    } else {
      state.stats.ballChips.push(outcome.runs === 0 ? '•' : String(outcome.runs));
    }
  }

  if (state.stats.ballChips.length > 12) {
    state.stats.ballChips = state.stats.ballChips.slice(-12);
  }

  const color = outcome.isWicket
    ? state.role === 'BOWL' ? '#f5b942' : '#f06861'
    : outcome.isBoundarySix
      ? state.role === 'BOWL' ? '#f06861' : '#f5b942'
      : outcome.isBoundaryFour
        ? state.role === 'BOWL' ? '#f06861' : '#22b561'
        : outcome.isWide || outcome.isNoBall
          ? '#38bdf8'
          : '#f4f7f5';

  const streakTag =
    state.role === 'BAT' && state.stats.boundaryStreak >= 2
      ? ` · ${state.stats.boundaryStreak} IN A ROW!`
      : '';

  state.banner = {
    title: outcome.headline,
    subtitle: `${outcome.subline}${streakTag}`,
    color,
    age: 0,
    duration: outcome.isWicket || outcome.isBoundarySix ? 1.25 : 0.95,
  };
}

export function triggerBatterSwing(state: StickGameState, side: SwingSide): boolean {
  if (state.batterSwungThisBall) return false;
  if (state.phase !== 'IN_FLIGHT' || !state.currentBall) return false;

  const ball = state.currentBall;
  state.batterSwungThisBall = true;
  state.batterSwingSide = side;
  state.batterSwingProgress = 0.05;
  state.batterStepKind = ball.bouncePos.y >= 7.8 ? 'BACK' : 'FRONT';

  const uNow = clamp(state.phaseTime / ball.flightTimeSec, 0, 1.3);
  const idealU = 1 - (CONTACT_Y / Math.max(2, ball.bouncePos.y)) * (1 - ball.bounceFrac);
  const timingErrMs = (uNow - idealU) * ball.flightTimeSec * 1000;
  const absErr = Math.abs(timingErrMs);

  const ballSide: SwingSide =
    ball.endPos.x < -0.08 ? 'LEFT' : ball.endPos.x > 0.08 ? 'RIGHT' : 'STRAIGHT';
  const sideMatched = side === 'STRAIGHT' || ballSide === 'STRAIGHT' || side === ballSide;
  const easyBonusMs = state.difficulty === 'EASY' ? 22 : 0;
  const matchBonusMs = sideMatched ? 16 : -14;

  const perfectWin = 62 + easyBonusMs + matchBonusMs;
  const greatWin = 122 + easyBonusMs + matchBonusMs;
  const playableWin = 192 + easyBonusMs;

  const ballNow = sampleBallAt(ball, uNow);
  state.hitStart = { ...ballNow };

  // When player is bowling, punish bad balls more & reward lethal pinpoint balls!
  if (absErr > playableWin || (ball.isWide && absErr > greatWin)) {
    state.soundEvents.push({ type: 'SWOOSH' });
    if (state.role === 'BAT') {
      state.banner = {
        title: timingErrMs < 0 ? 'TOO EARLY' : 'TOO LATE',
        subtitle: 'Watch the ball near the crease',
        color: '#c8d3cf',
        age: 0,
        duration: 0.55,
      };
    }
    return false;
  }

  let grade: ShotGrade = 'GOOD';
  let speedMps = 22;
  let elevDeg = 14;
  let runs = 1;
  let isFour = false;
  let isSix = false;
  let isCaught = false;

  const sideBaseDeg = side === 'LEFT' ? -42 : side === 'RIGHT' ? 42 : 0;
  const timingJitter = clamp(timingErrMs / 160, -1, 1) * 18;
  const launchAngleDeg = sideBaseDeg + (side === 'LEFT' ? -timingJitter * 0.4 : timingJitter * 0.4);

  if (absErr <= perfectWin) {
    grade = 'PERFECT';
    if (side === 'STRAIGHT' || Math.random() < 0.68) {
      isSix = true;
      runs = 6;
      speedMps = randRange(31, 36);
      elevDeg = randRange(27, 36);
    } else {
      isFour = true;
      runs = 4;
      speedMps = randRange(32, 37);
      elevDeg = randRange(6, 12);
    }
    state.hitStopSec = 0.048;
    state.shakeAmp = isSix ? 8 : 5;
    state.shakeTime = 0.24;
    state.soundEvents.push({ type: 'BAT_CRACK', strength: 'PERFECT' });
    spawnParticles(state, ballNow.x, ballNow.y, ballNow.z, 16, '#f5b942', 4.5, 4.0);
  } else if (absErr <= greatWin) {
    grade = 'GREAT';
    if (side === 'STRAIGHT' && Math.random() < 0.42) {
      isSix = true;
      runs = 6;
      speedMps = randRange(28, 32);
      elevDeg = randRange(28, 35);
    } else if (Math.random() < 0.58) {
      isFour = true;
      runs = 4;
      speedMps = randRange(27, 31);
      elevDeg = randRange(6, 14);
    } else {
      runs = Math.random() < 0.55 ? 2 : 1;
      speedMps = runs === 2 ? randRange(20, 24) : randRange(15, 19);
      elevDeg = randRange(5, 15);
    }
    state.hitStopSec = 0.025;
    state.shakeAmp = 3.5;
    state.shakeTime = 0.16;
    state.soundEvents.push({ type: 'BAT_CRACK', strength: 'GOOD' });
    spawnParticles(state, ballNow.x, ballNow.y, ballNow.z, 9, '#f4f7f5', 3.0, 2.5);
  } else {
    grade = timingErrMs < 0 ? 'EARLY' : 'LATE';
    const catchBase = state.role === 'BOWL'
      ? (state.bowlReleaseGrade === 'PERFECT' ? 0.55 : 0.36)
      : (state.difficulty === 'EASY' ? 0.18 : 0.34);
    if (!state.freeHitNextBall && Math.random() < catchBase) {
      isCaught = true;
      runs = 0;
      speedMps = randRange(14, 18);
      elevDeg = randRange(36, 48);
    } else {
      runs = Math.random() < 0.45 ? 1 : 0;
      speedMps = runs === 1 ? randRange(14, 18) : randRange(9, 13);
      elevDeg = randRange(10, 28);
    }
    state.soundEvents.push({ type: 'BAT_CRACK', strength: 'EDGE' });
    spawnParticles(state, ballNow.x, ballNow.y, ballNow.z, 5, '#c8d3cf', 2.0, 1.5);
  }

  const radAz = (launchAngleDeg * Math.PI) / 180;
  const radEl = (elevDeg * Math.PI) / 180;
  const horiz = speedMps * Math.cos(radEl);
  state.hitVel = {
    x: Math.sin(radAz) * horiz,
    y: Math.cos(radAz) * horiz,
    z: speedMps * Math.sin(radEl),
  };

  const targetX = state.hitVel.x * 1.1;
  const targetY = Math.max(8, state.hitVel.y * 1.1);
  let nearestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < state.fielders.length; i++) {
    const f = state.fielders[i]!;
    const d = Math.hypot(f.homeX - targetX, f.homeY - targetY);
    if (d < bestDist) {
      bestDist = d;
      nearestIdx = i;
    }
  }
  const chaser = state.fielders[nearestIdx];
  if (chaser) {
    chaser.chaseX = clamp(targetX, -52, 52);
    chaser.chaseY = clamp(targetY, 4, 54);
  }

  const distEst = Math.round(
    (horiz * (state.hitVel.z + Math.sqrt(Math.max(0.1, state.hitVel.z * state.hitVel.z + 2 * GRAVITY * ballNow.z)))) /
      GRAVITY
  );

  state.pendingOutcome = {
    runs,
    isWicket: isCaught,
    wicketType: isCaught ? 'CAUGHT' : undefined,
    isBoundaryFour: isFour,
    isBoundarySix: isSix,
    isWide: false,
    isNoBall: ball.isNoBall,
    grade,
    swingSide: side,
    timingErrorMs: Math.round(timingErrMs),
    headline: ball.isNoBall
      ? `NO BALL +${runs}`
      : isCaught
        ? 'CAUGHT!'
        : isSix
          ? 'SIX!'
          : isFour
            ? 'FOUR!'
            : grade === 'PERFECT' || grade === 'GREAT'
              ? `${runs} RUN${runs === 1 ? '' : 'S'}`
              : runs === 0
                ? grade === 'EARLY' ? 'EARLY · DOT' : 'LATE · DOT'
                : `${runs} RUN`,
    subline: isCaught
      ? `${grade} edge · Taken in the field`
      : isSix
        ? `${grade}! ${Math.max(66, Math.min(108, distEst))}m hit`
        : isFour
          ? `${grade} timing · Four`
          : `${ball.speedKph} kph ${ball.label}`,
    hitDistanceM: distEst,
  };

  state.hitDurationSec = isSix ? 1.55 : isFour ? 1.35 : isCaught ? 1.25 : 1.05;
  state.phase = 'BALL_HIT';
  state.phaseTime = 0;
  state.ballTrail = [];
  return true;
}

export function stepStickGame(state: StickGameState, rawDt: number): void {
  const dt = clamp(rawDt, 0.001, 0.05);
  state.timeSec += dt;

  if (state.hitStopSec > 0) {
    state.hitStopSec = Math.max(0, state.hitStopSec - dt);
    return;
  }

  if (state.shakeTime > 0) {
    state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.shakeTime === 0) state.shakeAmp = 0;
  }

  if (state.banner) {
    state.banner.age += dt;
    if (state.banner.age >= state.banner.duration) {
      state.banner = null;
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]!;
    p.age += dt;
    if (p.age >= p.maxAge) {
      state.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z = Math.max(0.02, p.z + p.vz * dt);
    p.vz -= GRAVITY * 0.9 * dt;
  }

  for (let i = state.ballTrail.length - 1; i >= 0; i--) {
    state.ballTrail[i]!.age += dt;
    if (state.ballTrail[i]!.age > 0.36) {
      state.ballTrail.splice(i, 1);
    }
  }

  for (const piece of state.timber) {
    piece.pos.x += piece.vel.x * dt;
    piece.pos.y += piece.vel.y * dt;
    piece.pos.z += piece.vel.z * dt;
    piece.vel.z -= GRAVITY * dt;
    if (piece.pos.z < 0.05) {
      piece.pos.z = 0.05;
      piece.vel.z *= -0.35;
      piece.vel.x *= 0.65;
      piece.vel.y *= 0.65;
      piece.angVel *= 0.6;
    }
    piece.angle += piece.angVel * dt;
  }

  if (state.batterSwingSide && state.batterSwingProgress < 1) {
    state.batterSwingProgress = Math.min(1, state.batterSwingProgress + dt * 4.5);
  }

  state.phaseTime += dt;

  if (state.phase === 'MENU') {
    // Gentle athletic idle loop
    state.bowlerProgress = ((state.timeSec * 0.45) % 1) * 0.28;
    state.ballVisible = false;
    return;
  }

  if (state.phase === 'BOWL_AIM') {
    state.bowlerProgress = ((state.timeSec * 0.5) % 1) * 0.06;
    state.ballVisible = false;
    return;
  }

  if (state.phase === 'BOWL_RELEASE') {
    // Oscillate single crisp release gauge while bowler charges in!
    const speed = state.difficulty === 'PRO' ? 1.85 : 1.45;
    state.bowlReleaseCursor += state.bowlReleaseDir * dt * speed;
    if (state.bowlReleaseCursor >= 1) {
      state.bowlReleaseCursor = 1;
      state.bowlReleaseDir = -1;
    } else if (state.bowlReleaseCursor <= -1) {
      state.bowlReleaseCursor = -1;
      state.bowlReleaseDir = 1;
    }
    state.bowlerProgress = clamp(state.phaseTime * 0.45, 0, 0.72);
    return;
  }

  if (state.phase === 'RUNUP' && state.currentBall) {
    const runupDur = 0.92;
    const t = clamp(state.phaseTime / runupDur, 0, 1);
    state.bowlerProgress = t;
    const by = lerp(BOWLER_START_Y, BOWLER_RELEASE_Y, t);
    state.ballPos = {
      x: state.currentBall.releasePos.x + 0.16,
      y: by,
      z: t < 0.72 ? 1.1 : lerp(1.1, 2.08, (t - 0.72) / 0.28),
    };
    state.ballShadowPos = { x: state.ballPos.x, y: by, z: 0 };

    if (Math.random() < (t > 0.72 ? 0.35 : 0.16)) {
      spawnParticles(state, state.bowlerX, by, 0.03, 1, '#c59b70', 1.1, 1.1);
    }

    if (t >= 1) {
      state.phase = 'IN_FLIGHT';
      state.phaseTime = 0;
      state.ballTrail = [];
    }
    return;
  }

  if (state.phase === 'IN_FLIGHT' && state.currentBall) {
    const ball = state.currentBall;
    const u = state.phaseTime / ball.flightTimeSec;
    state.bowlerProgress = 1 + Math.min(0.65, state.phaseTime * 0.95);

    const pos = sampleBallAt(ball, u);
    state.ballPos = pos;
    state.ballShadowPos = { x: pos.x, y: pos.y, z: 0 };
    state.ballTrail.push({ x: pos.x, y: pos.y, z: pos.z, age: 0 });

    if (!state.ballBounced && u >= ball.bounceFrac) {
      state.ballBounced = true;
      state.soundEvents.push({ type: 'BOUNCE' });
      spawnParticles(state, ball.bouncePos.x, ball.bouncePos.y, 0.05, 9, '#c59b70', 2.4, 2.2);
    }

    // AI batter swing when player is bowling
    if (
      state.role === 'BOWL' &&
      !state.batterSwungThisBall &&
      state.aiPlannedSwingTimeSec !== null &&
      state.phaseTime >= state.aiPlannedSwingTimeSec
    ) {
      if (triggerBatterSwing(state, state.aiPlannedSwingSide)) return;
    }

    if (u >= 1.12) {
      const hitStumps =
        !ball.isWide &&
        !state.freeHitNextBall &&
        !ball.isNoBall &&
        Math.abs(ball.endPos.x) <= 0.30 &&
        ball.bounceHeightZ <= 0.96;

      if (hitStumps) {
        breakStumps(state, ball.endPos.x * 2.5, state.role === 'BOWL');
        state.shakeAmp = 7.5;
        state.shakeTime = 0.26;
        state.soundEvents.push({ type: 'TIMBER' });
        applyOutcome(state, {
          runs: 0,
          isWicket: true,
          wicketType: 'BOWLED',
          isBoundaryFour: false,
          isBoundarySix: false,
          isWide: false,
          isNoBall: false,
          grade: 'MISS',
          swingSide: state.batterSwingSide,
          timingErrorMs: 0,
          headline: 'BOWLED!',
          subline: `${ball.speedKph} kph ${ball.label} crashes stumps!`,
          hitDistanceM: 0,
        });
      } else if (ball.isNoBall) {
        applyOutcome(state, {
          runs: 0,
          isWicket: false,
          isBoundaryFour: false,
          isBoundarySix: false,
          isWide: false,
          isNoBall: true,
          grade: 'MISS',
          swingSide: state.batterSwingSide,
          timingErrorMs: 0,
          headline: 'NO BALL',
          subline: 'Overstepped · Free Hit next!',
          hitDistanceM: 0,
        });
      } else if (ball.isWide) {
        applyOutcome(state, {
          runs: 0,
          isWicket: false,
          isBoundaryFour: false,
          isBoundarySix: false,
          isWide: true,
          isNoBall: false,
          grade: 'MISS',
          swingSide: state.batterSwingSide,
          timingErrorMs: 0,
          headline: 'WIDE',
          subline: '+1 extra · Re-bowl',
          hitDistanceM: 0,
        });
      } else {
        applyOutcome(state, {
          runs: 0,
          isWicket: false,
          isBoundaryFour: false,
          isBoundarySix: false,
          isWide: false,
          isNoBall: false,
          grade: 'MISS',
          swingSide: state.batterSwingSide,
          timingErrorMs: 0,
          headline: state.batterSwungThisBall ? 'PLAY & MISS' : 'DOT BALL',
          subline: `${ball.speedKph} kph ${ball.label}`,
          hitDistanceM: 0,
        });
      }
      state.phase = 'RESULT_HOLD';
      state.phaseTime = 0;
    }
    return;
  }

  if (state.phase === 'BALL_HIT') {
    state.ballPos.x += state.hitVel.x * dt;
    state.ballPos.y += state.hitVel.y * dt;
    state.ballPos.z += state.hitVel.z * dt;
    state.hitVel.z -= GRAVITY * dt;
    state.ballTrail.push({ x: state.ballPos.x, y: state.ballPos.y, z: Math.max(0.05, state.ballPos.z), age: 0 });

    if (state.ballPos.z <= 0.05) {
      state.ballPos.z = 0.05;
      if (state.hitVel.z < -1.2) {
        state.hitBounces += 1;
        state.hitVel.z *= -0.45;
        state.hitVel.x *= 0.86;
        state.hitVel.y *= 0.86;
        spawnParticles(state, state.ballPos.x, state.ballPos.y, 0.05, 4, '#258a51', 1.2, 1.0);
      } else {
        state.hitVel.z = 0;
        state.hitVel.x *= 0.96;
        state.hitVel.y *= 0.96;
      }
      if (!state.hitLandedAt) {
        state.hitLandedAt = { ...state.ballPos };
      }
    }

    state.ballShadowPos = { x: state.ballPos.x, y: state.ballPos.y, z: 0 };

    for (const f of state.fielders) {
      const dx = f.chaseX - f.x;
      const dy = f.chaseY - f.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.2) {
        const move = Math.min(d, 7.2 * dt);
        f.x += (dx / d) * move;
        f.y += (dy / d) * move;
      }
    }

    const distFromCenter = Math.hypot(state.ballPos.x, state.ballPos.y - 10);
    if (!state.hitCrossedRope && distFromCenter >= FIELD_BOUNDARY_R) {
      state.hitCrossedRope = true;
    }

    if (state.pendingOutcome && !state.hitResultApplied && state.phaseTime >= 0.42) {
      applyOutcome(state, state.pendingOutcome);
    }

    if (state.phaseTime >= state.hitDurationSec) {
      if (state.pendingOutcome && !state.hitResultApplied) {
        applyOutcome(state, state.pendingOutcome);
      }
      state.phase = 'RESULT_HOLD';
      state.phaseTime = 0;
    }
    return;
  }

  if (state.phase === 'RESULT_HOLD') {
    const holdDur = state.pendingOutcome?.isWicket || state.pendingOutcome?.isBoundarySix ? 0.95 : 0.65;
    if (state.phaseTime >= holdDur) {
      startNextBall(state);
    }
    return;
  }
}

export function drainSoundEvents(state: StickGameState): SoundEvent[] {
  if (state.soundEvents.length === 0) return [];
  const copy = state.soundEvents.slice();
  state.soundEvents.length = 0;
  return copy;
}
