// ── Core Enums / Literal Unions (BLUEPRINT §3 verbatim) ─────────────────────

export type MatchFormat = 'SUPER_OVER' | 'FIVE_OVER' | 'T20';
export type PitchType = 'FLAT' | 'GREEN_SEAMER' | 'DRY_TURNER' | 'BALANCED';
export type TimeOfDay = 'DAY' | 'DUSK' | 'NIGHT' | 'DYNAMIC_DUSK_TO_NIGHT';
export type StadiumId =
  | 'MUMBAI_BOWL'
  | 'MELBOURNE_COLOSSEUM'
  | 'LONDON_PAVILION'
  | 'CHENNAI_FORTRESS'
  | 'HIMALAYAN_ARENA'
  | 'WORLD_XI_DOME';
export type PlayMode = 'AI' | 'PASS_AND_PLAY' | 'WEBRTC' | 'SOCKET';
export type AiDifficulty = 'ROOKIE' | 'CLUB' | 'PRO' | 'LEGEND';
export type FairPlayMode = 'MY_SQUAD' | 'EQUALIZED_PRO';

export type PlayerRarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGEND';
export type PlayerRole =
  | 'OPENER'
  | 'ANCHOR'
  | 'FINISHER'
  | 'PACE'
  | 'SPIN'
  | 'ALL_ROUNDER'
  | 'KEEPER';
export type BowlerStyle = 'FAST' | 'MEDIUM_FAST' | 'OFF_SPIN' | 'LEG_SPIN';

export type DeliveryType =
  | 'FAST_STRAIGHT'
  | 'OUTSWINGER'
  | 'INSWINGER'
  | 'REVERSE_SWING'
  | 'BOUNCER'
  | 'KNUCKLE_SLOWER'
  | 'OFF_CUTTER'
  | 'LEG_CUTTER'
  | 'YORKER'
  | 'OFF_BREAK'
  | 'LEG_BREAK'
  | 'GOOGLY'
  | 'DOOSRA'
  | 'CARROM_BALL'
  | 'TOP_SPINNER'
  | 'ARM_BALL'
  | 'SLIDER'
  | 'FLIGHTED';

export type FootworkChoice = 'FRONT_FOOT' | 'BACK_FOOT' | 'STEP_OUT';
export type ShotPaceTier = 'DEFEND' | 'TIMED_GROUND' | 'POWER_LOFT' | 'UNORTHODOX_SPECIAL';

export type ShotAnimStyle =
  | 'FORWARD_DEFENSE'
  | 'COVER_DRIVE'
  | 'STRAIGHT_DRIVE'
  | 'BACKFOOT_CUT'
  | 'PULL_HOOK'
  | 'SWEEP_SLOG'
  | 'LOFT_SIX'
  | 'HELICOPTER_SHOT'
  | 'DILSCOOP_RAMP'
  | 'REVERSE_SWEEP'
  | 'UPPER_CUT'
  | 'PLAY_AND_MISS'
  | 'THICK_EDGE';

export type FieldPresetId =
  | 'POWERPLAY_ATTACK'
  | 'BALANCED'
  | 'DEATH_BOUNDARY'
  | 'SPIN_TRAP'
  | 'OFF_SIDE_RING'
  | 'ALL_OUT_ATTACK'
  | 'TEST_THREE_SLIPS'
  | 'BODYLINE_LEG_TRAP'
  | 'YORKER_STRAIGHT_SCREEN'
  | 'LEFT_HANDER_SPIN_CAGE'
  | 'SINGLE_SAVER_RING'
  | 'CUSTOM_1'
  | 'CUSTOM_2'
  | 'CUSTOM_3';

export type DismissalType = 'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED';
export type HawkEyeVerdict =
  | 'IN_LINE'
  | 'OUTSIDE_OFF'
  | 'OUTSIDE_LEG'
  | 'HITTING'
  | 'MISSING'
  | 'UMPIRES_CALL';

export type ExtraType = 'WD' | 'NB' | 'B' | 'LB';
export type TimingGrade =
  | 'TOO_EARLY'
  | 'EARLY'
  | 'GOOD'
  | 'PERFECT'
  | 'LATE'
  | 'TOO_LATE'
  | 'MISSED';
export type FootworkMatch = 'SYNERGY' | 'NEUTRAL' | 'MISMATCH';

// ── Supplementary Core Enums ─────────────────────────────────────────────────

export type BattingHand = 'RHB' | 'LHB';
export type BowlingArm = 'RIGHT' | 'LEFT';
export type TeamSide = 'HOME' | 'AWAY';
export type TossChoice = 'BAT' | 'BOWL';
export type CrateType = 'BRONZE' | 'SILVER' | 'GOLD' | 'CHAMPIONSHIP';
export type BatTierId =
  | 'KASHMIR_WILLOW'
  | 'ENGLISH_WILLOW'
  | 'PRO_GRADE_1'
  | 'CARBON_CORE'
  | 'LEGEND_MASTER';
export type DivisionId = 'ROOKIE' | 'CLUB' | 'STATE' | 'NATIONAL' | 'CHAMPION';
export type DrsStage =
  | 'IDLE'
  | 'PROMPT'
  | 'NO_BALL'
  | 'ULTRA_EDGE'
  | 'HAWK_EYE'
  | 'VERDICT';
export type MatchPhase =
  | 'TOSS'
  | 'SELECT_BOWLER'
  | 'AWAIT_BOWL'
  | 'AWAIT_BAT'
  | 'AWAIT_REVEAL'
  | 'DRS_PROMPT'
  | 'DRS_REVIEW'
  | 'SELECT_BATTER'
  | 'INNINGS_BREAK'
  | 'SUPER_OVER_SETUP'
  | 'MATCH_OVER';
export type InningsEndReason =
  | 'ALL_OUT'
  | 'OVERS_COMPLETE'
  | 'TARGET_REACHED'
  | 'FORFEIT';

// ── Input & Outcome Interfaces (BLUEPRINT §3 verbatim) ──────────────────────

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TimedVec3 extends Vec3 {
  t: number; // seconds from bowler release
}

export interface FielderCoord {
  id: string;
  label: string;
  x: number; // meters from pitch center (-74..+74; bounded by stadium oval)
  y: number; // meters from striker popping crease (-65..+84; bounded by stadium oval)
}

export interface BowlInput {
  deliveryType: DeliveryType;
  pitchX: number;         // -1.35m (RHB leg wide) to +1.35m (RHB off wide)
  pitchY: number;         // 0.0m (yorker) to 11.5m (bouncer)
  seamOrRevDial: number;  // 0.0 (max control) to 1.0 (max swing/RPM spin)
  paceEffort: number;     // 0.0..1.0 (0.78..0.92 express zone; >0.94 overdrive/NB risk)
  releaseTiming: number;  // -1.0 (early) to +1.0 (late); 0 = dead center
  aftertouchX: number;    // -1.0..+1.0 subtle late seam/drift tweak (world X)
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[]; // 9 outfielders when using custom/edited field
}

export interface BatInput {
  shotAngleDeg: number;   // Continuous 0..360° world azimuth (0° = +y straight)
  footwork: FootworkChoice;
  shotPace: ShotPaceTier;
  timingDeltaMs: number;  // 0 = perfect; negative = early; positive = late
  attemptedRuns: number;  // 0..3 interactive running trigger
  triggerDive: boolean;   // Emergency bat-slide dive on tight run-outs
}

export interface DrsData {
  reviewable: boolean;
  onFieldCall: 'OUT' | 'NOT_OUT';
  trueOutcome: 'OUT' | 'NOT_OUT';
  frontFootNoBall: boolean;
  ultraEdgeSamples: number[]; // length 64, normalized 0..1 (spike > 0.72 = edge)
  edgeDetected: boolean;
  hawkEye?: {
    pitching: HawkEyeVerdict;
    impact: HawkEyeVerdict;
    wickets: HawkEyeVerdict;
    projectedPoints: Vec3[];
  };
  finalDecision: 'OUT' | 'NOT_OUT';
  reviewRetained: boolean; // true on overturned OR Umpire's Call
}

export interface BallOutcome {
  ballId: string;
  seed: number;
  bowl: BowlInput;
  bat: BatInput;
  shotAnimStyle: ShotAnimStyle;
  speedKph: number;
  rpmSpin: number;
  swingDeg: number;
  spinDeg: number;
  footworkMatch: FootworkMatch;
  timingGrade: TimingGrade;
  isNoBall: boolean;
  isWide: boolean;
  isFreeHit: boolean;
  runsOffBat: number;
  extraRuns: number;
  extraType?: ExtraType;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  dismissal?: {
    type: DismissalType;
    fielderId?: string;
  };
  drs?: DrsData;
  trajectoryPoints: TimedVec3[];
  landingPoint: { x: number; y: number };
  commentary: string;
}

// ── Catalog & Equipment Schemas ──────────────────────────────────────────────

export interface TraitDefinition {
  id: string;
  name: string;
  category: 'BATTING' | 'BOWLING' | 'FIELDING' | 'MENTAL';
  description: string;
  modifiers: {
    powerPct?: number;
    timingWindowPct?: number;
    edgeProtectionPct?: number;
    unlockSpecialAtStart?: boolean;
    swingPct?: number;
    reverseSwingPct?: number;
    spinPct?: number;
    yorkerPrecisionPct?: number;
    staminaDrainPct?: number;
    confidenceGainPct?: number;
    catchRadiusPct?: number;
    throwSpeedPct?: number;
  };
}

export interface PlayerCard {
  id: string;
  name: string;
  shortName: string;
  role: PlayerRole;
  rarity: PlayerRarity;
  battingHand: BattingHand;
  bowlingArm: BowlingArm;
  bowlerStyle: BowlerStyle;
  isStarter: boolean;
  jerseyNumber: number;
  skinToneHex: string;
  baseStats: {
    timing: number;        // 1..100
    power: number;         // 1..100
    loftControl: number;   // 1..100
    runningSpeed: number;  // 1..100
    paceOrFlight: number;  // 1..100
    movement: number;      // 1..100 (swing or spin turn)
    control: number;       // 1..100
    stamina: number;       // 1..100
    fielding: number;      // 1..100
  };
  traitLv4Id: string;
  traitLv8Id: string;
  signatureShot: ShotAnimStyle;
}

export interface BatDefinition {
  id: BatTierId;
  tierIndex: number; // 0..4
  name: string;
  tierMultiplier: number; // 1.0, 1.4, 1.9, 2.6, 3.5
  unlockDescription: string;
  unlockRequirement: {
    minWins?: number;
    minTrophies?: number;
    minProOrOnlineWins?: number;
    requiresChampionshipCup?: boolean;
  };
  baseBonus: {
    sweetSpotPct: number;
    powerPct: number;
    loftControlPct: number;
    edgeProtectionPct: number;
  };
  perLevelBonus: {
    sweetSpotPct: number;
    powerPct: number;
    loftControlPct: number;
    edgeProtectionPct: number;
  };
  woodColorHex: string;
  gripLv5ColorHex: string;
  trailLv10ColorHex: string;
}

export interface StadiumDefinition {
  id: StadiumId;
  name: string;
  city: string;
  pitchType: PitchType;
  straightBoundaryM: number; // along Y from (0, 10.06)
  squareBoundaryM: number;   // along X from (0, 10.06)
  altitudeCarryPct: number;  // e.g. Dharamshala = +8
  humiditySwingPct: number;  // e.g. Mumbai = +10
  roughWearRate: number;     // 1.0 baseline, Chennai = 1.45
  dewFactorSecondInnings: number; // 0..1 (e.g. Mumbai = 0.85)
  defaultTimeOfDay: TimeOfDay;
  crowdPrimaryHex: string;
  crowdAccentHex: string;
  skyTintHex: string;
  unlockDescription: string;
  unlockRequirement: {
    starter?: boolean;
    minTrophies?: number;
    minWins?: number;
    requiresChampionshipCup?: boolean;
  };
}

export interface PitchConfig {
  type: PitchType;
  label: string;
  description: string;
  paceBounceFactor: number;     // >1 = extra bounce
  seamMovementFactor: number;   // multiplier on pacer swing/seam
  spinTurnFactor: number;       // multiplier on spinner turn
  roughWearMultiplier: number;  // speed at which footmarks deepen
  outfieldSpeedFactor: number;  // ground-ball friction/pace
  stripColorHex: string;
  grassColorHex: string;
}

export interface DeliveryDefinition {
  id: DeliveryType;
  label: string;
  shortLabel: string;
  category: 'PACE' | 'SPIN';
  primaryStyles: readonly BowlerStyle[];
  idealPitchYMin: number;
  idealPitchYMax: number;
  baseMovementDeg: number;
  speedDeltaKph: number;
  rpmBonus: number;
  requiresLowShine?: boolean;
  description: string;
}

// ── Profile, Squad, Economy & Progression ────────────────────────────────────

export interface OwnedPlayerProgress {
  cardId: string;
  level: number;       // 1..10
  duplicates: number;
  unlockedAtIso: string;
}

export interface OwnedBatProgress {
  batId: BatTierId;
  level: number;       // 1..10
  unlocked: boolean;
}

export interface SquadSlot {
  battingOrder: number; // 1..11
  playerId: string;
  isCaptain: boolean;
  isWicketKeeper: boolean;
}

export interface CustomFieldSlot {
  slotId: 'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3';
  name: string;
  coords: FielderCoord[]; // length 9
  updatedAtIso: string;
}

export interface CrateReward {
  crateId: string;
  crateType: CrateType;
  coins: number;
  willowTokens: number;
  cardDrops: Array<{
    cardId: string;
    rarity: PlayerRarity;
    isDuplicate: boolean;
    quantity: number;
  }>;
  triggeredEpicPity: boolean;
  triggeredLegendPity: boolean;
  openedAtIso: string;
}

export interface PendingCrate {
  crateId: string;
  crateType: CrateType;
  sourceLabel: string;
  earnedAtIso: string;
}

export interface UserSettings {
  minimalHud: boolean;
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  hapticsEnabled: boolean;
  showWagonWheelInFieldEditor: boolean;
}

export interface UserProfile {
  id: string; // 'local_profile' for IndexedDB primary key
  playerId: string; // UUID used for online server identity & leaderboard
  displayName: string;
  coins: number;
  willowTokens: number;
  trophies: number;
  elo: number;
  division: DivisionId;
  totalMatches: number;
  totalWins: number;
  totalLosses: number;
  totalTies: number;
  onlineWins: number;
  proAiOrOnlineWins: number;
  currentWinStreak: number;
  bestWinStreak: number;
  championshipCupsWon: number;
  cratesOpened: number;
  cratesSinceEpic: number;
  cratesSinceLegend: number;
  pendingCrates: PendingCrate[];
  ownedPlayers: Record<string, OwnedPlayerProgress>;
  ownedBats: Record<BatTierId, OwnedBatProgress>;
  equippedBatId: BatTierId;
  squad: SquadSlot[]; // length 11
  unlockedStadiums: StadiumId[];
  preferredStadiumId: StadiumId;
  customFields: Record<'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3', CustomFieldSlot>;
  settings: UserSettings;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  displayName: string;
  elo: number;
  trophies: number;
  wins: number;
  losses: number;
  winRatePct: number;
  division: DivisionId;
  updatedAtIso: string;
}

export interface TournamentMatchNode {
  round: 'ROUND_1' | 'QUARTER_FINAL' | 'SEMI_FINAL' | 'FINAL';
  roundIndex: 0 | 1 | 2 | 3;
  opponentName: string;
  opponentDifficulty: AiDifficulty;
  stadiumId: StadiumId;
  completed: boolean;
  won?: boolean;
  scoreSummary?: string;
}

export interface TournamentState {
  id: 'active_tournament';
  tournamentId: string;
  format: MatchFormat;
  currentRoundIndex: number; // 0..4 (4 = all 4 rounds complete)
  status: 'IN_PROGRESS' | 'WON' | 'ELIMINATED';
  matches: TournamentMatchNode[]; // length 4 (4-Match Knockout Cup per BLUEPRINT §7)
  championCrateClaimed: boolean;
  startedAtIso: string;
  updatedAtIso: string;
}

// ── Live Match State Machine ─────────────────────────────────────────────────

export interface MatchPlayerSnapshot {
  cardId: string;
  name: string;
  shortName: string;
  role: PlayerRole;
  battingHand: BattingHand;
  bowlingArm: BowlingArm;
  bowlerStyle: BowlerStyle;
  level: number;
  jerseyNumber: number;
  skinToneHex: string;
  stats: PlayerCard['baseStats'];
  activeTraitIds: string[];
  signatureShot: ShotAnimStyle;
  isCaptain: boolean;
  isWicketKeeper: boolean;
  battingOrder: number;
}

export interface TeamLineup {
  side: TeamSide;
  teamId: string;
  name: string;
  players: MatchPlayerSnapshot[]; // length 11
  equippedBatId: BatTierId;
  equippedBatLevel: number;
  customFields?: Partial<Record<'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3', FielderCoord[]>>;
}

export interface BatterInningsStats {
  playerId: string;
  name: string;
  shortName: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalType?: DismissalType;
  dismissedByBowlerId?: string;
  dismissedByFielderId?: string;
  confidence: number; // 0..100 (starts at 35)
  ballsFacedInMatchZones: Array<{ pitchX: number; pitchY: number; runs: number; isWicket: boolean }>;
  wagonWheel: Array<{ angleDeg: number; distanceM: number; runs: number; isBoundary: boolean }>;
}

export interface BowlerInningsStats {
  playerId: string;
  name: string;
  shortName: string;
  style: BowlerStyle;
  legalBalls: number; // overs = Math.floor(legalBalls/6) + '.' + (legalBalls%6)
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  dotBalls: number;
  economy: number;
  stamina: number; // 0..100 (starts at 100)
  currentRunBalls: number; // runs conceded in current over (for maiden detection)
  consecutiveHatTrickWickets: number;
}

export interface RoughPatch {
  x: number;
  y: number;
  radiusM: number;
  wear: number; // 0..1
}

export interface BallEvent extends BallOutcome {
  inningsNumber: 1 | 2 | 3 | 4; // 3 & 4 reserved for Super Over tie-breaker
  isSuperOver: boolean;
  overNumber: number;           // 0-indexed over number
  ballInOver: number;           // 1..6 for legal balls (or current count for extra)
  isLegalDelivery: boolean;
  batterId: string;
  bowlerId: string;
  teamScoreAfter: number;
  wicketsAfter: number;
  drsRequested: boolean;
  drsRequestedBy?: TeamSide;
  timestampIso: string;
}

export interface InningsState {
  inningsNumber: 1 | 2 | 3 | 4;
  isSuperOver: boolean;
  battingSide: TeamSide;
  bowlingSide: TeamSide;
  runs: number;
  wickets: number;
  legalBalls: number;
  maxBalls: number;
  maxWickets: number;
  targetRuns: number | null;
  ballShine: number;      // 100 -> 0 (reverse swing unlocks < 35)
  dewActive: boolean;     // true in innings 2 under floodlights/dynamic dusk
  drsReviewsRemainingBatting: number;
  drsReviewsRemainingBowling: number;
  strikerId: string;
  nonStrikerId: string;
  currentBowlerId: string;
  previousBowlerId: string | null;
  freeHitNextBall: boolean;
  activeFieldPreset: FieldPresetId;
  activeFieldCoords: FielderCoord[]; // always length 9 in world space
  batterStats: Record<string, BatterInningsStats>;
  bowlerStats: Record<string, BowlerInningsStats>;
  roughPatches: RoughPatch[];
  balls: BallEvent[];
  overRunsHistory: number[]; // runs per completed over (for Manhattan/Worm)
  overWicketsHistory: number[];
  fallOfWickets: Array<{ wicket: number; runs: number; overLabel: string; batterId: string }>;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    total: number;
  };
  ended: boolean;
  endReason?: InningsEndReason;
}

export interface PendingDrsPrompt {
  ballId: string;
  reviewingSide: TeamSide;
  onFieldCall: 'OUT' | 'NOT_OUT';
  dismissalType?: DismissalType;
  appealReason: 'LBW' | 'CAUGHT_BEHIND';
  reviewsRemaining: number;
  expiresAtMs: number;
}

export interface MatchConfig {
  matchId: string;
  seed: number;
  format: MatchFormat;
  playMode: PlayMode;
  fairPlayMode: FairPlayMode;
  aiDifficulty?: AiDifficulty;
  stadiumId: StadiumId;
  pitchType: PitchType;
  timeOfDay: TimeOfDay;
  homeTeam: TeamLineup;
  awayTeam: TeamLineup;
  drsReviewsOverride?: number; // e.g. 1 for optional Super Over DRS rooms/tests
  isTournamentMatch?: boolean;
  tournamentRoundIndex?: number;
}

export interface MatchState {
  config: MatchConfig;
  phase: MatchPhase;
  tossWinner: TeamSide;
  tossChoice: TossChoice | null; // null while phase === 'TOSS'
  currentInningsIndex: number; // index into innings[]
  innings: InningsState[];
  isSuperOverTieBreaker: boolean;
  turnSeq: number; // monotonic counter incremented on every state transition
  ballCounter: number;
  pendingFieldPreset: FieldPresetId;
  pendingCustomField?: FielderCoord[];
  pendingDrs: PendingDrsPrompt | null;
  lastBall: BallEvent | null;
  winner: TeamSide | 'TIE' | null;
  resultText: string | null;
  startedAtIso: string;
  updatedAtIso: string;
}

export interface MatchSummary {
  matchId: string;
  completedAtIso: string;
  format: MatchFormat;
  playMode: PlayMode;
  fairPlayMode: FairPlayMode;
  stadiumId: StadiumId;
  homeTeamName: string;
  awayTeamName: string;
  homeScore: string; // e.g. "48/2 (5.0)"
  awayScore: string;
  homeRuns: number;
  homeWickets: number;
  awayRuns: number;
  awayWickets: number;
  winner: TeamSide | 'TIE';
  userSide: TeamSide;
  userWon: boolean;
  wentToSuperOver: boolean;
  playerOfMatchId: string;
  playerOfMatchName: string;
  milestones: string[]; // e.g. ["FIFTY", "DRS_OVERTURN"]
  coinsEarned: number;
  trophiesDelta: number;
  eloDelta: number;
  willowTokensEarned: number;
  crateEarned: CrateType | null;
  isTournamentMatch: boolean;
}

export interface FieldValidationResult {
  valid: boolean;
  violations: Array<{
    code:
      | 'WRONG_FIELDER_COUNT'
      | 'OUTSIDE_BOUNDARY'
      | 'POWERPLAY_OUTSIDE_LIMIT'
      | 'POST_PP_OUTSIDE_LIMIT'
      | 'LEG_SIDE_LIMIT'
      | 'BEHIND_SQUARE_LEG_LIMIT';
    message: string;
    offendingFielderIds: string[];
  }>;
  outsideCircleCount: number;
  legSideCount: number;
  behindSquareLegCount: number;
  maxOutsideCircleAllowed: number;
}
