export type StickFormat = '1OV' | '2OV' | '5OV';
export type StickDifficulty = 'EASY' | 'PRO';
export type SwingSide = 'LEFT' | 'RIGHT' | 'STRAIGHT';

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
  | 'RUNUP'
  | 'IN_FLIGHT'
  | 'BALL_HIT'
  | 'RESULT_HOLD'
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
  bouncePos: Vec3; // y in 1.2..11.5m from batter stumps (y=0)
  endPos: Vec3; // at y=0 (batter stumps plane)
  flightTimeSec: number; // bowler hand -> y=0.55 ideal contact
  bounceFrac: number; // 0..1 when bounce occurs
  swingX: number; // lateral bend before/after bounce (+ right/off, - left/leg)
  turnX: number; // lateral turn off pitch after bounce
  bounceHeightZ: number; // height at y=0.55 hitting plane
  isWide: boolean;
}

export interface BallOutcome {
  runs: number;
  isWicket: boolean;
  wicketType?: 'BOWLED' | 'CAUGHT' | 'LBW';
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  isWide: boolean;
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
  ballChips: string[]; // '4', '6', 'W', '•', '1', '2', '3', 'WD'
  won: boolean;
  bestScore: number;
}

export interface StickGameState {
  phase: GamePhase;
  format: StickFormat;
  difficulty: StickDifficulty;
  timeSec: number;
  phaseTime: number;
  stats: StickMatchStats;

  // Live actors
  bowlerY: number;
  bowlerArmPhase: number;
  bowlerX: number;
  batterSwingSide: SwingSide | null;
  batterSwingProgress: number; // 0..1
  batterSwungThisBall: boolean;
  umpireSignal: 'NONE' | 'FOUR' | 'SIX' | 'OUT' | 'WIDE';
  umpireSignalTime: number;

  // Delivery & Ball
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

  // Visual juice
  hitStopSec: number;
  shakeAmp: number;
  shakeTime: number;
  banner: { title: string; subtitle: string; color: string; age: number; duration: number } | null;
  stumpsBroken: boolean;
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
  | { type: 'WIDE' };

export const FIELD_BOUNDARY_R = 58;
export const BOWLER_START_Y = 26.2;
export const BOWLER_RELEASE_Y = 19.8;
export const CONTACT_Y = 0.72;
export const GRAVITY = 9.81;

const BASE_FIELDERS: ReadonlyArray<{ x: number; y: number }> = [
  { x: -6.8, y: 12 },   // mid-wicket
  { x: -11.5, y: 26 },  // deep mid-wicket
  { x: -6.2, y: 38 },   // long on
  { x: 6.4, y: 39 },    // long off
  { x: 11.2, y: 24 },   // deep cover
  { x: 6.8, y: 11 },    // cover / point
  { x: 14, y: 4 },      // backward point
  { x: -14, y: 3 },     // square leg
  { x: -3.2, y: 31 },   // straight mid-on guard
];

const FORMAT_META: Record<StickFormat, { overs: number; maxWickets: number; targetEasy: [number, number]; targetPro: [number, number] }> = {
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

function loadBestScore(format: StickFormat): number {
  try {
    const raw = window.localStorage.getItem(`stick_cricket_best_${format}`);
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(format: StickFormat, score: number): number {
  const prev = loadBestScore(format);
  if (score <= prev) return prev;
  try {
    window.localStorage.setItem(`stick_cricket_best_${format}`, String(score));
  } catch {
    // Ignore storage denial in opaque sandboxed iframes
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
  difficulty: StickDifficulty = 'EASY'
): StickGameState {
  const meta = FORMAT_META[format];
  return {
    phase: 'MENU',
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
      ballChips: [],
      won: false,
      bestScore: loadBestScore(format),
    },
    bowlerY: BOWLER_START_Y,
    bowlerArmPhase: 0,
    bowlerX: 0.72,
    batterSwingSide: null,
    batterSwingProgress: 0,
    batterSwungThisBall: false,
    umpireSignal: 'NONE',
    umpireSignalTime: 0,
    currentBall: null,
    ballPos: { x: 0.72, y: BOWLER_START_Y, z: 1.0 },
    ballShadowPos: { x: 0.72, y: BOWLER_START_Y, z: 0 },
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
    hitStopSec: 0,
    shakeAmp: 0,
    shakeTime: 0,
    banner: null,
    stumpsBroken: false,
    timber: [],
    particles: [],
    fielders: createFielders(),
    soundEvents: [],
  };
}

export function startNewStickMatch(
  format: StickFormat,
  difficulty: StickDifficulty
): StickGameState {
  const s = createInitialStickState(format, difficulty);
  s.phase = 'RUNUP';
  s.phaseTime = 0;
  s.currentBall = generateBallSpec(difficulty, 0);
  s.bowlerX = s.currentBall.releasePos.x;
  s.bowlerY = BOWLER_START_Y;
  s.ballVisible = true;
  return s;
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

  // Slight natural ramp with overs
  const speedBoost = difficulty === 'PRO' ? 6 : 0;
  const ballJitter = Math.min(4, ballNumber * 0.15);
  const wideChance = difficulty === 'EASY' ? 0.05 : 0.04;
  const isWide = Math.random() < wideChance;

  const overSide = Math.random() < 0.82 ? 0.68 : -0.68;
  let endX = isWide
    ? (Math.random() < 0.5 ? -1.35 : 1.35)
    : randRange(-0.46, 0.52);

  let bounceY = 5.4;
  let flightTimeSec = 0.76;
  let bounceFrac = 0.66;
  let swingX = 0;
  let turnX = 0;
  let bounceHeightZ = 0.76;
  let speedKph = 136 + speedBoost + ballJitter;
  let label = 'FAST';

  switch (kind) {
    case 'FAST':
      bounceY = randRange(4.8, 6.8);
      flightTimeSec = difficulty === 'EASY' ? randRange(0.76, 0.84) : randRange(0.66, 0.74);
      bounceFrac = 0.67;
      bounceHeightZ = randRange(0.68, 0.92);
      speedKph = randRange(134, 143) + speedBoost;
      label = 'FAST';
      break;
    case 'BOUNCER':
      bounceY = randRange(8.2, 10.6);
      flightTimeSec = difficulty === 'EASY' ? randRange(0.82, 0.90) : randRange(0.70, 0.78);
      bounceFrac = 0.52;
      bounceHeightZ = randRange(1.25, 1.58);
      speedKph = randRange(136, 145) + speedBoost;
      label = 'SHORT';
      break;
    case 'YORKER':
      bounceY = randRange(1.3, 2.5);
      flightTimeSec = difficulty === 'EASY' ? randRange(0.74, 0.82) : randRange(0.62, 0.70);
      bounceFrac = 0.88;
      bounceHeightZ = randRange(0.26, 0.44);
      speedKph = randRange(138, 147) + speedBoost;
      label = 'YORKER';
      break;
    case 'INSWING':
      bounceY = randRange(3.6, 5.8);
      flightTimeSec = randRange(0.68, 0.76);
      bounceFrac = 0.72;
      swingX = -0.72; // curves right-to-left (off -> stumps/leg)
      bounceHeightZ = randRange(0.55, 0.80);
      speedKph = randRange(130, 139) + speedBoost;
      label = 'INSWING';
      break;
    case 'OUTSWING':
      bounceY = randRange(4.0, 6.2);
      flightTimeSec = randRange(0.68, 0.76);
      bounceFrac = 0.72;
      swingX = 0.74; // curves away to off-side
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

  // Keep bouncePos laterally coherent with endPos minus turn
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
  // Crisp bounce parabola rising off the clay strip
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

function breakStumps(state: StickGameState, impactVx: number): void {
  if (state.stumpsBroken) return;
  state.stumpsBroken = true;
  state.timber = [
    { pos: { x: -0.11, y: 0, z: 0.36 }, vel: { x: impactVx - 1.4, y: -3.2, z: 2.2 }, angle: 0, angVel: 9, len: 0.72, isBail: false },
    { pos: { x: 0.0, y: 0, z: 0.36 }, vel: { x: impactVx + 0.3, y: -5.4, z: 3.1 }, angle: 0, angVel: -13, len: 0.72, isBail: false },
    { pos: { x: 0.11, y: 0, z: 0.36 }, vel: { x: impactVx + 1.8, y: -2.9, z: 1.9 }, angle: 0, angVel: 7, len: 0.72, isBail: false },
    { pos: { x: -0.06, y: 0, z: 0.74 }, vel: { x: impactVx - 2.6, y: -4.2, z: 4.9 }, angle: 0.4, angVel: 18, len: 0.14, isBail: true },
    { pos: { x: 0.06, y: 0, z: 0.74 }, vel: { x: impactVx + 2.8, y: -3.9, z: 5.3 }, angle: -0.4, angVel: -20, len: 0.14, isBail: true },
  ];
}

function startNextBall(state: StickGameState): void {
  // Check match end conditions first
  if (state.stats.runs >= state.stats.target) {
    state.phase = 'GAME_OVER';
    state.stats.won = true;
    state.stats.bestScore = saveBestScore(state.format, state.stats.runs);
    state.soundEvents.push({ type: 'WIN' });
    spawnParticles(state, 0, 2, 1.5, 28, '#f5b942', 5.5, 7.5);
    spawnParticles(state, 0, 2, 1.5, 20, '#22b561', 4.5, 6.5);
    state.banner = {
      title: 'YOU WIN!',
      subtitle: `${state.stats.runs}/${state.stats.wickets} · ${state.stats.maxBalls - state.stats.legalBalls} balls left`,
      color: '#f5b942',
      age: 0,
      duration: 99,
    };
    return;
  }

  if (
    state.stats.wickets >= state.stats.maxWickets ||
    state.stats.legalBalls >= state.stats.maxBalls
  ) {
    state.phase = 'GAME_OVER';
    state.stats.won = false;
    state.stats.bestScore = saveBestScore(state.format, state.stats.runs);
    const short = Math.max(1, state.stats.target - state.stats.runs);
    state.banner = {
      title: 'INNINGS OVER',
      subtitle: `${state.stats.runs}/${state.stats.wickets} · Short by ${short}`,
      color: '#e03e36',
      age: 0,
      duration: 99,
    };
    return;
  }

  state.phase = 'RUNUP';
  state.phaseTime = 0;
  state.currentBall = generateBallSpec(state.difficulty, state.stats.legalBalls);
  state.bowlerX = state.currentBall.releasePos.x;
  state.bowlerY = BOWLER_START_Y;
  state.batterSwingSide = null;
  state.batterSwingProgress = 0;
  state.batterSwungThisBall = false;
  state.umpireSignal = 'NONE';
  state.ballBounced = false;
  state.ballVisible = true;
  state.ballTrail = [];
  state.stumpsBroken = false;
  state.timber = [];
  state.pendingOutcome = null;
  state.hitResultApplied = false;
  state.hitLandedAt = null;
  state.hitCrossedRope = false;
  state.hitBounces = 0;
  resetFielders(state.fielders);
}

function applyOutcome(state: StickGameState, outcome: BallOutcome): void {
  if (state.hitResultApplied) return;
  state.hitResultApplied = true;

  if (outcome.isWide) {
    state.stats.runs += 1;
    state.stats.ballChips.push('WD');
    state.umpireSignal = 'WIDE';
    state.soundEvents.push({ type: 'WIDE' });
  } else {
    state.stats.legalBalls += 1;
    state.stats.runs += outcome.runs;
    if (outcome.isBoundaryFour) state.stats.fours += 1;
    if (outcome.isBoundarySix) state.stats.sixes += 1;
    if (outcome.grade === 'PERFECT') state.stats.perfects += 1;
    if (outcome.isWicket) {
      state.stats.wickets += 1;
      state.stats.ballChips.push('W');
      state.umpireSignal = 'OUT';
      state.soundEvents.push({ type: 'CROWD_OUT' });
    } else if (outcome.isBoundarySix) {
      state.stats.ballChips.push('6');
      state.umpireSignal = 'SIX';
      state.soundEvents.push({ type: 'CROWD_SIX' });
      spawnParticles(state, 0, 12, 2.5, 22, '#f5b942', 6.0, 6.0);
    } else if (outcome.isBoundaryFour) {
      state.stats.ballChips.push('4');
      state.umpireSignal = 'FOUR';
      state.soundEvents.push({ type: 'CROWD_FOUR' });
      spawnParticles(state, 0, 12, 1.5, 14, '#22b561', 4.5, 4.5);
    } else {
      state.stats.ballChips.push(outcome.runs === 0 ? '•' : String(outcome.runs));
    }
  }

  // Keep only last 12 ball chips visible cleanly
  if (state.stats.ballChips.length > 12) {
    state.stats.ballChips = state.stats.ballChips.slice(-12);
  }

  const color = outcome.isWicket
    ? '#f06861'
    : outcome.isBoundarySix
      ? '#f5b942'
      : outcome.isBoundaryFour
        ? '#22b561'
        : outcome.isWide
          ? '#38bdf8'
          : '#f4f7f5';

  state.banner = {
    title: outcome.headline,
    subtitle: outcome.subline,
    color,
    age: 0,
    duration: outcome.isWicket || outcome.isBoundarySix ? 1.25 : 0.95,
  };
}

export function triggerBatterSwing(state: StickGameState, side: SwingSide): void {
  if (state.batterSwungThisBall) return;
  if (state.phase !== 'IN_FLIGHT' || !state.currentBall) return;

  const ball = state.currentBall;
  state.batterSwungThisBall = true;
  state.batterSwingSide = side;
  state.batterSwingProgress = 0.05;

  // Ideal contact time is when ball reaches CONTACT_Y (~y = 0.72)
  const uNow = clamp(state.phaseTime / ball.flightTimeSec, 0, 1.3);
  const idealU = 1 - CONTACT_Y / Math.max(2, ball.bouncePos.y) * (1 - ball.bounceFrac);
  const timingErrMs = (uNow - idealU) * ball.flightTimeSec * 1000;
  const absErr = Math.abs(timingErrMs);

  // Friendly side matching: pulling leg-side ball or driving off-side ball widens sweet spot!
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

  // Way too early or way too late = air swing miss!
  if (absErr > playableWin || (ball.isWide && absErr > greatWin)) {
    state.soundEvents.push({ type: 'SWOOSH' });
    state.banner = {
      title: timingErrMs < 0 ? 'TOO EARLY' : 'TOO LATE',
      subtitle: 'Wait for the ball near the crease',
      color: '#c8d3cf',
      age: 0,
      duration: 0.55,
    };
    // Keep phase IN_FLIGHT briefly so ball carries past stumps cleanly
    return;
  }

  let grade: ShotGrade = 'GOOD';
  let launchAngleDeg = 0; // 0 = straight down +y, - = left/leg, + = right/off
  let speedMps = 22;
  let elevDeg = 14;
  let runs = 1;
  let isFour = false;
  let isSix = false;
  let isCaught = false;

  const sideBaseDeg = side === 'LEFT' ? -36 : side === 'RIGHT' ? 36 : 0;
  const timingJitter = clamp(timingErrMs / 160, -1, 1) * 18;
  launchAngleDeg = sideBaseDeg + (side === 'LEFT' ? -timingJitter * 0.4 : timingJitter * 0.4);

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
    const catchChance = state.difficulty === 'EASY' ? 0.18 : 0.34;
    if (Math.random() < catchChance) {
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

  // Launch angle into world velocity (y = +forward toward bowler!)
  const radAz = (launchAngleDeg * Math.PI) / 180;
  const radEl = (elevDeg * Math.PI) / 180;
  const horiz = speedMps * Math.cos(radEl);
  state.hitVel = {
    x: Math.sin(radAz) * horiz,
    y: Math.cos(radAz) * horiz,
    z: speedMps * Math.sin(radEl),
  };

  // Pick nearest outfielder to chase realistically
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

  const distEst = Math.round((horiz * (state.hitVel.z + Math.sqrt(Math.max(0.1, state.hitVel.z * state.hitVel.z + 2 * GRAVITY * ballNow.z)))) / GRAVITY);

  state.pendingOutcome = {
    runs,
    isWicket: isCaught,
    wicketType: isCaught ? 'CAUGHT' : undefined,
    isBoundaryFour: isFour,
    isBoundarySix: isSix,
    isWide: false,
    grade,
    swingSide: side,
    timingErrorMs: Math.round(timingErrMs),
    headline: isCaught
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
      ? `${grade} timing · Taken in the deep`
      : isSix
        ? `${grade}! ${Math.max(66, Math.min(108, distEst))}m monster hit`
        : isFour
          ? `${grade} timing · Raced to rope`
          : `${ball.speedKph} kph ${ball.label}`,
    hitDistanceM: distEst,
  };

  state.hitDurationSec = isSix ? 1.55 : isFour ? 1.35 : isCaught ? 1.25 : 1.05;
  state.phase = 'BALL_HIT';
  state.phaseTime = 0;
  state.ballTrail = [];
}

export function stepStickGame(state: StickGameState, rawDt: number): void {
  const dt = clamp(rawDt, 0.001, 0.05);
  state.timeSec += dt;

  // Hit-stop freezes simulation action cleanly for impact crunch
  if (state.hitStopSec > 0) {
    state.hitStopSec = Math.max(0, state.hitStopSec - dt);
    return;
  }

  // Decay screen shake
  if (state.shakeTime > 0) {
    state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.shakeTime === 0) state.shakeAmp = 0;
  }

  // Advance banner age
  if (state.banner) {
    state.banner.age += dt;
    if (state.banner.age >= state.banner.duration) {
      state.banner = null;
    }
  }

  // Update particles & trail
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
    if (state.ballTrail[i]!.age > 0.34) {
      state.ballTrail.splice(i, 1);
    }
  }

  // Update exploding timber stumps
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

  // Advance bat swing visual arc
  if (state.batterSwingSide && state.batterSwingProgress < 1) {
    state.batterSwingProgress = Math.min(1, state.batterSwingProgress + dt * 4.4);
  }

  // Phase machine
  state.phaseTime += dt;

  if (state.phase === 'MENU') {
    // Live idling sunlit ground — bowler gently bouncing at top of runup
    state.bowlerY = BOWLER_START_Y - Math.sin(state.timeSec * 1.8) * 0.35;
    state.bowlerArmPhase = (state.timeSec * 0.9) % 1;
    state.ballVisible = false;
    return;
  }

  if (state.phase === 'RUNUP' && state.currentBall) {
    const runupDur = 0.72;
    const t = clamp(state.phaseTime / runupDur, 0, 1);
    state.bowlerY = lerp(BOWLER_START_Y, BOWLER_RELEASE_Y, t);
    state.bowlerArmPhase = t;
    state.ballPos = { x: state.currentBall.releasePos.x + 0.14, y: state.bowlerY, z: 1.1 + Math.sin(t * Math.PI) * 0.95 };
    state.ballShadowPos = { x: state.ballPos.x, y: state.ballPos.y, z: 0 };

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
    state.bowlerY = Math.max(17.5, BOWLER_RELEASE_Y - state.phaseTime * 3.0);
    state.bowlerArmPhase = 1;

    const pos = sampleBallAt(ball, u);
    state.ballPos = pos;
    state.ballShadowPos = { x: pos.x, y: pos.y, z: 0 };
    state.ballTrail.push({ x: pos.x, y: pos.y, z: pos.z, age: 0 });

    // Bounce dust & thud!
    if (!state.ballBounced && u >= ball.bounceFrac) {
      state.ballBounced = true;
      state.soundEvents.push({ type: 'BOUNCE' });
      spawnParticles(state, ball.bouncePos.x, ball.bouncePos.y, 0.05, 8, '#c59b70', 2.2, 2.0);
    }

    // Ball passes stumps without being hit
    if (u >= 1.12) {
      const hitStumps = !ball.isWide && Math.abs(ball.endPos.x) <= 0.30 && ball.bounceHeightZ <= 0.96;
      if (hitStumps) {
        breakStumps(state, ball.endPos.x * 2.5);
        state.shakeAmp = 7;
        state.shakeTime = 0.25;
        state.soundEvents.push({ type: 'TIMBER' });
        applyOutcome(state, {
          runs: 0,
          isWicket: true,
          wicketType: 'BOWLED',
          isBoundaryFour: false,
          isBoundarySix: false,
          isWide: false,
          grade: 'MISS',
          swingSide: state.batterSwingSide,
          timingErrorMs: 0,
          headline: 'BOWLED!',
          subline: `${ball.speedKph} kph ${ball.label} crashes stumps`,
          hitDistanceM: 0,
        });
      } else if (ball.isWide) {
        applyOutcome(state, {
          runs: 0,
          isWicket: false,
          isBoundaryFour: false,
          isBoundarySix: false,
          isWide: true,
          grade: 'MISS',
          swingSide: state.batterSwingSide,
          timingErrorMs: 0,
          headline: 'WIDE',
          subline: '+1 extra · Free ball',
          hitDistanceM: 0,
        });
      } else {
        applyOutcome(state, {
          runs: 0,
          isWicket: false,
          isBoundaryFour: false,
          isBoundarySix: false,
          isWide: false,
          grade: 'MISS',
          swingSide: state.batterSwingSide,
          timingErrorMs: 0,
          headline: state.batterSwungThisBall ? 'MISSED' : 'DOT BALL',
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

    // Outfielders chase the ball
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

    // Apply outcome slightly after impact so scoreboard flashes with excitement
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
