import type {
  CrateType,
  DeliveryType,
  DivisionId,
  MatchFormat,
  RoughPatch,
} from './types.js';

export const PITCH_LENGTH_M = 20.12;
export const CREASE_TO_STUMPS_M = 1.22;
export const STRIKER_POPPING_CREASE_Y = 0;
export const STRIKER_STUMPS_Y = -1.22;
export const BOWLER_POPPING_CREASE_Y = 20.12;
export const BOWLER_STUMPS_Y = 21.34;
export const PITCH_CENTER_Y = 10.06;
export const STUMP_WIDTH_M = 0.2286;
export const HALF_STUMP_WIDTH_M = 0.1143;
export const STUMP_HEIGHT_M = 0.711;
export const BALL_RADIUS_M = 0.036;
export const BALL_MASS_KG = 0.16;
export const GRAVITY_MPS2 = 9.81;
export const INNER_CIRCLE_RADIUS_M = 27.432;
export const CLOSE_CATCH_RADIUS_M = 13.716;
export const WIDE_OFF_M = 0.89;
export const WIDE_LEG_M = -0.35;
export const OUTFIELD_FIELDERS_COUNT = 9;
export const MAX_LEG_SIDE_FIELDERS = 5;
export const MAX_BEHIND_SQUARE_LEG_FIELDERS = 2;
export const POWERPLAY_MAX_OUTSIDE_CIRCLE = 2;
export const POST_PP_MAX_OUTSIDE_CIRCLE = 5;
export const DRS_PROMPT_SECONDS = 15;
export const RECONNECT_GRACE_MS = 30_000;
export const ULTRA_EDGE_SAMPLE_COUNT = 64;
export const ULTRA_EDGE_SPIKE_THRESHOLD = 0.72;

// Explicit canonical constants pinned by PRODUCTION_MATRIX.md risks R-03, R-06, R-07, R-14, R-15
export const SPECIAL_UNLOCK_CONFIDENCE = 65;
export const HIGH_CONFIDENCE_BOOST = 75;
export const PITY_THRESHOLDS = {
  EPIC: 5,
  LEGEND: 15,
} as const;
export const REVERSE_SWING_SHINE_THRESHOLD = 35;
export const ROUGH_PATCH_SPIN_BONUS_PCT = 35;
export const DEW_SPIN_GRIP_PENALTY_PCT = 12;
export const DEW_SKID_BONUS_PCT = 6;
export const GREEN_EFFORT_MIN = 0.78;
export const GREEN_EFFORT_MAX = 0.92;
export const OVERDRIVE_THRESHOLD = 0.94;
export const OVERDRIVE_NO_BALL_CHANCE = 0.22;
export const FOOTWORK_FULL_MAX_Y = 4.2;
export const FOOTWORK_SHORT_MIN_Y = 7.2;
export const MAX_CARD_LEVEL = 10;
export const MAX_BAT_LEVEL = 10;
export const DEFAULT_TIMESTAMP_ISO = '2026-01-01T00:00:00.000Z';

export const DEFAULT_ROUGH_PATCHES: readonly RoughPatch[] = [
  { x: 0.72, y: 5.2, radiusM: 0.62, wear: 0.14 },   // bowler footmarks outside RHB off / LHB leg
  { x: -0.72, y: 5.5, radiusM: 0.58, wear: 0.1 },   // opposite angle footmarks
  { x: 0.45, y: 7.4, radiusM: 0.5, wear: 0.08 },    // short-of-length scuff zone
];

export interface FormatConfig {
  format: MatchFormat;
  label: string;
  overs: number;
  maxLegalBalls: number;
  maxWickets: number;
  maxOversPerBowler: number;
  powerplayOvers: number;
  drsReviewsPerInnings: number;
  winCoins: number;
  lossCoins: number;
  winTrophies: number;
  lossTrophies: number;
  winWillowTokens: number;
}

export const FORMAT_CONFIGS: Record<MatchFormat, FormatConfig> = {
  SUPER_OVER: {
    format: 'SUPER_OVER',
    label: 'Super Over',
    overs: 1,
    maxLegalBalls: 6,
    maxWickets: 2,
    maxOversPerBowler: 1,
    powerplayOvers: 1,
    drsReviewsPerInnings: 0,
    winCoins: 150,
    lossCoins: 40,
    winTrophies: 25,
    lossTrophies: -10,
    winWillowTokens: 2,
  },
  FIVE_OVER: {
    format: 'FIVE_OVER',
    label: 'Quick 5-Over',
    overs: 5,
    maxLegalBalls: 30,
    maxWickets: 10,
    maxOversPerBowler: 2,
    powerplayOvers: 2,
    drsReviewsPerInnings: 1,
    winCoins: 400,
    lossCoins: 100,
    winTrophies: 45,
    lossTrophies: -18,
    winWillowTokens: 5,
  },
  T20: {
    format: 'T20',
    label: 'Full T20',
    overs: 20,
    maxLegalBalls: 120,
    maxWickets: 10,
    maxOversPerBowler: 4,
    powerplayOvers: 6,
    drsReviewsPerInnings: 2,
    winCoins: 1200,
    lossCoins: 250,
    winTrophies: 90,
    lossTrophies: -30,
    winWillowTokens: 14,
  },
};

export const PACE_DELIVERIES: readonly DeliveryType[] = [
  'FAST_STRAIGHT',
  'OUTSWINGER',
  'INSWINGER',
  'REVERSE_SWING',
  'BOUNCER',
  'KNUCKLE_SLOWER',
  'OFF_CUTTER',
  'LEG_CUTTER',
  'YORKER',
] as const;

export const SPIN_DELIVERIES: readonly DeliveryType[] = [
  'OFF_BREAK',
  'LEG_BREAK',
  'GOOGLY',
  'DOOSRA',
  'CARROM_BALL',
  'TOP_SPINNER',
  'ARM_BALL',
  'SLIDER',
  'FLIGHTED',
] as const;

export const ALL_DELIVERIES: readonly DeliveryType[] = [
  ...PACE_DELIVERIES,
  ...SPIN_DELIVERIES,
] as const;

export const MILESTONE_REWARDS = {
  FIFTY: 100,
  CENTURY: 300,
  THREE_FER: 120,
  FIVE_FER: 350,
  HAT_TRICK: 400,
  MAIDEN: 75,
  DRS_OVERTURN: 50,
} as const;

export const DIVISION_THRESHOLDS: ReadonlyArray<{
  id: DivisionId;
  label: string;
  minTrophies: number;
}> = [
  { id: 'ROOKIE', label: 'Rookie', minTrophies: 0 },
  { id: 'CLUB', label: 'Club', minTrophies: 500 },
  { id: 'STATE', label: 'State', minTrophies: 1200 },
  { id: 'NATIONAL', label: 'National', minTrophies: 2500 },
  { id: 'CHAMPION', label: 'Champion', minTrophies: 4000 },
] as const;

export const CRATE_CONFIGS: Record<
  CrateType,
  {
    coins: number;
    willowTokens: number;
    commonCount: number;
    rareCount: number;
    epicCount: number;
    legendCount: number;
    rareUpgradeChance: number;
    epicUpgradeChance: number;
    legendUpgradeChance: number;
  }
> = {
  BRONZE: {
    coins: 100,
    willowTokens: 2,
    commonCount: 2,
    rareCount: 0,
    epicCount: 0,
    legendCount: 0,
    rareUpgradeChance: 0.15,
    epicUpgradeChance: 0,
    legendUpgradeChance: 0,
  },
  SILVER: {
    coins: 300,
    willowTokens: 5,
    commonCount: 2,
    rareCount: 1,
    epicCount: 0,
    legendCount: 0,
    rareUpgradeChance: 0,
    epicUpgradeChance: 0.2,
    legendUpgradeChance: 0,
  },
  GOLD: {
    coins: 700,
    willowTokens: 12,
    commonCount: 0,
    rareCount: 2,
    epicCount: 1,
    legendCount: 0,
    rareUpgradeChance: 0,
    epicUpgradeChance: 0,
    legendUpgradeChance: 0.2,
  },
  CHAMPIONSHIP: {
    coins: 1500,
    willowTokens: 25,
    commonCount: 0,
    rareCount: 2,
    epicCount: 2,
    legendCount: 1,
    rareUpgradeChance: 0,
    epicUpgradeChance: 0,
    legendUpgradeChance: 0,
  },
};

export const STAMINA_CONSTANTS = {
  initial: 100,
  drainPerOver: 18,
  lowThreshold: 40,
  lowReleasePenaltyPct: 18,
  lowPacePenaltyKph: 5,
  recoveryPerRestOver: 12,
} as const;

export const CONFIDENCE_CONSTANTS = {
  initial: 35,
  specialUnlockThreshold: SPECIAL_UNLOCK_CONFIDENCE,
  perfectBoostThreshold: HIGH_CONFIDENCE_BOOST,
  perfectWindowBoostPct: 15,
  defendGain: 4,
  timedGain: 8,
} as const;

export const BALL_AGING_CONSTANTS = {
  initialShine: 100,
  conventionalSwingMinShine: 50,
  reverseSwingMaxShine: REVERSE_SWING_SHINE_THRESHOLD,
  reverseSwingMinKph: 140,
  t20ReverseSwingOverStart: 13, // 0-indexed: after Over 13 (over 14+)
} as const;

export const ELO_CONSTANTS = {
  initial: 1000,
  kFactor: 32,
  minElo: 100,
  onlineRewardMultiplier: 1.5,
  streakBonusPerWin: 0.2,
  streakBonusMax: 1.0,
} as const;

export const DRS_CONSTANTS = {
  umpireErrorRate: 0.07,
  umpiresCallMarginM: 0.036,
} as const;
