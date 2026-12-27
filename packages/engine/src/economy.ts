import {
  BAT_CATALOG,
  PLAYER_CATALOG,
  STADIUM_CATALOG,
  STARTER_SQUAD_IDS,
  getBatById,
  getPlayerById,
  isBatUnlocked,
  isStadiumUnlocked,
} from './catalog.js';
import {
  CRATE_CONFIGS,
  DEFAULT_TIMESTAMP_ISO,
  DIVISION_THRESHOLDS,
  ELO_CONSTANTS,
  FORMAT_CONFIGS,
  MAX_BAT_LEVEL,
  MAX_CARD_LEVEL,
  MILESTONE_REWARDS,
  PITY_THRESHOLDS,
} from './constants.js';
import { FIELD_PRESETS } from './fielding.js';
import { createRng, hashStringToSeed } from './rng.js';
import type {
  BatTierId,
  CrateReward,
  CrateType,
  DivisionId,
  MatchFormat,
  MatchState,
  MatchSummary,
  PendingCrate,
  PlayerRarity,
  SquadSlot,
  TeamSide,
  TournamentMatchNode,
  TournamentState,
  UserProfile,
} from './types.js';

export interface RewardBreakdown {
  coins: number;
  willowTokens: number;
  trophiesDelta: number;
  eloDelta: number;
  crateEarned: CrateType | null;
  milestones: string[];
  milestoneCoins: number;
  streakMultiplier: number;
  onlineMultiplier: number;
}

export interface UpgradeCost {
  coins: number;
  willowTokens: number;
  duplicatesRequired?: number;
}

export function getDivisionForTrophies(trophies: number): DivisionId {
  let current: DivisionId = 'ROOKIE';
  for (const tier of DIVISION_THRESHOLDS) {
    if (trophies >= tier.minTrophies) {
      current = tier.id;
    }
  }
  return current;
}

export function createStarterProfile(
  displayName = 'Skipper',
  nowIso = DEFAULT_TIMESTAMP_ISO
): UserProfile {
  const ownedPlayers: UserProfile['ownedPlayers'] = {};
  for (const id of STARTER_SQUAD_IDS) {
    ownedPlayers[id] = {
      cardId: id,
      level: 1,
      duplicates: 0,
      unlockedAtIso: nowIso,
    };
  }

  const squad: SquadSlot[] = STARTER_SQUAD_IDS.map((playerId, idx) => ({
    battingOrder: idx + 1,
    playerId,
    isCaptain: idx === 5,
    isWicketKeeper: playerId === 'c_keeper_1',
  }));

  const playerSeed = hashStringToSeed(`${displayName}|${nowIso}`);
  const idHex = playerSeed.toString(16).padStart(8, '0');

  return {
    id: 'local_profile',
    playerId: `pc-${idHex}`,
    displayName,
    coins: 250,
    willowTokens: 4,
    trophies: 0,
    elo: ELO_CONSTANTS.initial,
    division: 'ROOKIE',
    totalMatches: 0,
    totalWins: 0,
    totalLosses: 0,
    totalTies: 0,
    onlineWins: 0,
    proAiOrOnlineWins: 0,
    currentWinStreak: 0,
    bestWinStreak: 0,
    championshipCupsWon: 0,
    cratesOpened: 0,
    cratesSinceEpic: 0,
    cratesSinceLegend: 0,
    pendingCrates: [],
    ownedPlayers,
    ownedBats: {
      KASHMIR_WILLOW: { batId: 'KASHMIR_WILLOW', level: 1, unlocked: true },
      ENGLISH_WILLOW: { batId: 'ENGLISH_WILLOW', level: 1, unlocked: false },
      PRO_GRADE_1: { batId: 'PRO_GRADE_1', level: 1, unlocked: false },
      CARBON_CORE: { batId: 'CARBON_CORE', level: 1, unlocked: false },
      LEGEND_MASTER: { batId: 'LEGEND_MASTER', level: 1, unlocked: false },
    },
    equippedBatId: 'KASHMIR_WILLOW',
    squad,
    unlockedStadiums: ['MUMBAI_BOWL'],
    preferredStadiumId: 'MUMBAI_BOWL',
    customFields: {
      CUSTOM_1: {
        slotId: 'CUSTOM_1',
        name: 'Custom 1',
        coords: FIELD_PRESETS.BALANCED.map((f) => ({ ...f })),
        updatedAtIso: nowIso,
      },
      CUSTOM_2: {
        slotId: 'CUSTOM_2',
        name: 'Custom 2',
        coords: FIELD_PRESETS.POWERPLAY_ATTACK.map((f) => ({ ...f })),
        updatedAtIso: nowIso,
      },
      CUSTOM_3: {
        slotId: 'CUSTOM_3',
        name: 'Custom 3',
        coords: FIELD_PRESETS.DEATH_BOUNDARY.map((f) => ({ ...f })),
        updatedAtIso: nowIso,
      },
    },
    settings: {
      minimalHud: false,
      sfxEnabled: true,
      sfxVolume: 0.75,
      hapticsEnabled: true,
      showWagonWheelInFieldEditor: true,
    },
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export function calculateEloDelta(
  playerElo: number,
  opponentElo: number,
  score: 0 | 0.5 | 1
): number {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const raw = Math.round(ELO_CONSTANTS.kFactor * (score - expected));
  if (playerElo + raw < ELO_CONSTANTS.minElo) {
    return ELO_CONSTANTS.minElo - playerElo;
  }
  return raw;
}

/**
 * Evaluates all 7 skill milestones from match state for userSide:
 * FIFTY, CENTURY, THREE_FER, FIVE_FER, HAT_TRICK, MAIDEN, DRS_OVERTURN.
 */
export function evaluateMilestones(state: MatchState, userSide: TeamSide): string[] {
  const milestones = new Set<string>();

  for (const inn of state.innings) {
    if (inn.battingSide === userSide) {
      for (const b of Object.values(inn.batterStats)) {
        if (b.runs >= 100) milestones.add('CENTURY');
        else if (b.runs >= 50) milestones.add('FIFTY');
      }
    }

    if (inn.bowlingSide === userSide) {
      for (const bo of Object.values(inn.bowlerStats)) {
        if (bo.wickets >= 5) milestones.add('FIVE_FER');
        else if (bo.wickets >= 3) milestones.add('THREE_FER');
        if (bo.maidens >= 1) milestones.add('MAIDEN');
      }

      // Accurate Hat-Trick scan across legal deliveries (handles DRS flips cleanly)
      let streak = 0;
      let prevBowler: string | null = null;
      for (const ball of inn.balls) {
        if (!ball.isLegalDelivery) continue;
        const isBowlerWicket = ball.dismissal !== undefined && ball.dismissal.type !== 'RUN_OUT';
        if (isBowlerWicket) {
          if (ball.bowlerId === prevBowler) {
            streak += 1;
          } else {
            prevBowler = ball.bowlerId;
            streak = 1;
          }
          if (streak >= 3) {
            milestones.add('HAT_TRICK');
          }
        } else {
          streak = 0;
          prevBowler = null;
        }
      }
    }

    // Check DRS Overturns triggered by userSide
    for (const ball of inn.balls) {
      if (
        ball.drsRequested &&
        ball.drsRequestedBy === userSide &&
        ball.drs &&
        ball.drs.finalDecision !== ball.drs.onFieldCall
      ) {
        milestones.add('DRS_OVERTURN');
      }
    }
  }

  return Array.from(milestones);
}

function getMilestoneCoins(milestones: readonly string[]): number {
  let total = 0;
  for (const m of milestones) {
    if (m in MILESTONE_REWARDS) {
      total += MILESTONE_REWARDS[m as keyof typeof MILESTONE_REWARDS];
    }
  }
  return total;
}

export function calculateMatchRewards(
  profile: UserProfile,
  summary: Pick<
    MatchSummary,
    'format' | 'playMode' | 'userWon' | 'wentToSuperOver' | 'isTournamentMatch' | 'milestones'
  > & {
    opponentElo?: number;
    tournamentCompletedWin?: boolean;
  },
  isTie = false
): RewardBreakdown {
  const fmt = FORMAT_CONFIGS[summary.format];
  const isOnline = summary.playMode === 'SOCKET' || summary.playMode === 'WEBRTC';
  const onlineMultiplier = isOnline && summary.userWon ? ELO_CONSTANTS.onlineRewardMultiplier : 1.0;

  // Streak multiplier applies on wins (+20% per consecutive win, capped at +100%)
  const streakAfterWin = summary.userWon ? profile.currentWinStreak + 1 : 0;
  const streakBonus = summary.userWon
    ? Math.min(ELO_CONSTANTS.streakBonusMax, streakAfterWin * ELO_CONSTANTS.streakBonusPerWin)
    : 0;
  const streakMultiplier = Number((1 + streakBonus).toFixed(2));

  const baseCoins = summary.userWon
    ? fmt.winCoins
    : isTie
      ? Math.round((fmt.winCoins + fmt.lossCoins) * 0.45)
      : fmt.lossCoins;
  const baseTokens = summary.userWon ? fmt.winWillowTokens : 0;

  const milestoneCoins = getMilestoneCoins(summary.milestones);
  // Multiplicative base * onlineMult * streakMult + flat milestone bonuses (R-14)
  const coins = Math.round(baseCoins * onlineMultiplier * streakMultiplier) + milestoneCoins;
  const willowTokens = Math.round(baseTokens * onlineMultiplier * streakMultiplier);

  const trophiesDelta = summary.userWon
    ? fmt.winTrophies
    : isTie
      ? Math.round(fmt.winTrophies * 0.25)
      : fmt.lossTrophies;

  const eloDelta = isOnline
    ? calculateEloDelta(
        profile.elo,
        summary.opponentElo ?? profile.elo,
        summary.userWon ? 1 : isTie ? 0.5 : 0
      )
    : 0;

  let crateEarned: CrateType | null = null;
  if (summary.userWon) {
    if (summary.tournamentCompletedWin) {
      crateEarned = 'CHAMPIONSHIP';
    } else if (
      summary.format === 'T20' ||
      (isOnline && (profile.onlineWins + 1) % 3 === 0)
    ) {
      crateEarned = 'GOLD';
    } else if (summary.format === 'FIVE_OVER' || streakAfterWin >= 3) {
      crateEarned = 'SILVER';
    } else {
      crateEarned = 'BRONZE';
    }
  }

  return {
    coins,
    willowTokens,
    trophiesDelta,
    eloDelta,
    crateEarned,
    milestones: [...summary.milestones],
    milestoneCoins,
    streakMultiplier,
    onlineMultiplier,
  };
}

export function syncUnlocks(
  profile: UserProfile,
  nowIso = profile.updatedAtIso
): UserProfile {
  const next: UserProfile = JSON.parse(JSON.stringify(profile)) as UserProfile;
  next.division = getDivisionForTrophies(next.trophies);

  for (const stadium of STADIUM_CATALOG) {
    if (isStadiumUnlocked(stadium.id, next) && !next.unlockedStadiums.includes(stadium.id)) {
      next.unlockedStadiums.push(stadium.id);
    }
  }

  for (const bat of BAT_CATALOG) {
    if (isBatUnlocked(bat.id, next)) {
      next.ownedBats[bat.id] = {
        batId: bat.id,
        level: next.ownedBats[bat.id]?.level ?? 1,
        unlocked: true,
      };
    }
  }

  next.updatedAtIso = nowIso;
  return next;
}

export function applyMatchRewards(
  profile: UserProfile,
  rewards: RewardBreakdown,
  userWon: boolean,
  isOnline: boolean,
  isProAi: boolean,
  isTie = false,
  nowIso = profile.updatedAtIso
): UserProfile {
  const next: UserProfile = JSON.parse(JSON.stringify(profile)) as UserProfile;
  next.coins = Math.max(0, next.coins + rewards.coins);
  next.willowTokens = Math.max(0, next.willowTokens + rewards.willowTokens);
  next.trophies = Math.max(0, next.trophies + rewards.trophiesDelta);
  next.elo = Math.max(ELO_CONSTANTS.minElo, next.elo + rewards.eloDelta);
  next.totalMatches += 1;

  if (userWon) {
    next.totalWins += 1;
    next.currentWinStreak += 1;
    next.bestWinStreak = Math.max(next.bestWinStreak, next.currentWinStreak);
    if (isOnline) next.onlineWins += 1;
    if (isOnline || isProAi) next.proAiOrOnlineWins += 1;
  } else if (isTie) {
    next.totalTies += 1;
  } else {
    next.totalLosses += 1;
    next.currentWinStreak = 0;
  }

  if (rewards.crateEarned) {
    const pending: PendingCrate = {
      crateId: `crate-${next.totalMatches}-${rewards.crateEarned.toLowerCase()}`,
      crateType: rewards.crateEarned,
      sourceLabel: `${rewards.crateEarned} Victory Crate`,
      earnedAtIso: nowIso,
    };
    next.pendingCrates.push(pending);
    if (rewards.crateEarned === 'CHAMPIONSHIP') {
      next.championshipCupsWon += 1;
    }
  }

  return syncUnlocks(next, nowIso);
}

function pickCardByRarity(rarity: PlayerRarity, rng: ReturnType<typeof createRng>): string {
  const pool = PLAYER_CATALOG.filter((p) => p.rarity === rarity);
  return rng.pick(pool).id;
}

/**
 * Opens an instant-open crate with zero timers and pity counters (Epic@5, Legend@15).
 * Per R-14: Epic pity resets when any Epic OR Legend drops; Legend pity resets when any Legend drops.
 */
export function openCrate(
  profile: UserProfile,
  crateId: string,
  seed: number,
  nowIso = profile.updatedAtIso
): { profile: UserProfile; reward: CrateReward } {
  const idx = profile.pendingCrates.findIndex((c) => c.crateId === crateId);
  if (idx < 0) {
    throw new Error(`Crate ${crateId} not found in pendingCrates`);
  }

  const next: UserProfile = JSON.parse(JSON.stringify(profile)) as UserProfile;
  const pending = next.pendingCrates.splice(idx, 1)[0]!;
  const cfg = CRATE_CONFIGS[pending.crateType];
  const rng = createRng(seed);

  const rolledRarities: PlayerRarity[] = [];
  for (let i = 0; i < cfg.commonCount; i++) rolledRarities.push('COMMON');
  for (let i = 0; i < cfg.rareCount; i++) rolledRarities.push('RARE');
  for (let i = 0; i < cfg.epicCount; i++) rolledRarities.push('EPIC');
  for (let i = 0; i < cfg.legendCount; i++) rolledRarities.push('LEGEND');

  // Bonus upgrade rolls
  if (cfg.rareUpgradeChance > 0 && rng.chance(cfg.rareUpgradeChance)) {
    const cIdx = rolledRarities.indexOf('COMMON');
    if (cIdx >= 0) rolledRarities[cIdx] = 'RARE';
  }
  if (cfg.epicUpgradeChance > 0 && rng.chance(cfg.epicUpgradeChance)) {
    const rIdx = rolledRarities.indexOf('RARE');
    if (rIdx >= 0) rolledRarities[rIdx] = 'EPIC';
  }
  if (cfg.legendUpgradeChance > 0 && rng.chance(cfg.legendUpgradeChance)) {
    const eIdx = rolledRarities.indexOf('EPIC');
    if (eIdx >= 0) rolledRarities[eIdx] = 'LEGEND';
  }

  let triggeredEpicPity = false;
  let triggeredLegendPity = false;
  let gotLegend = rolledRarities.includes('LEGEND');
  let gotEpic = rolledRarities.includes('EPIC');

  // Legend pity every 15th crate without a Legend
  if (!gotLegend && next.cratesSinceLegend + 1 >= PITY_THRESHOLDS.LEGEND) {
    if (rolledRarities.length > 0) {
      rolledRarities[0] = 'LEGEND';
    } else {
      rolledRarities.push('LEGEND');
    }
    gotLegend = true;
    triggeredLegendPity = true;
  }

  // Epic pity every 5th crate without an Epic (or Legend)
  if (!gotEpic && !gotLegend && next.cratesSinceEpic + 1 >= PITY_THRESHOLDS.EPIC) {
    const replaceIdx = rolledRarities.findIndex((r) => r !== 'LEGEND' && r !== 'EPIC');
    if (replaceIdx >= 0) {
      rolledRarities[replaceIdx] = 'EPIC';
    } else {
      rolledRarities.push('EPIC');
    }
    gotEpic = true;
    triggeredEpicPity = true;
  }

  next.cratesOpened += 1;
  if (gotLegend) {
    next.cratesSinceLegend = 0;
    next.cratesSinceEpic = 0;
  } else if (gotEpic) {
    next.cratesSinceEpic = 0;
    next.cratesSinceLegend += 1;
  } else {
    next.cratesSinceEpic += 1;
    next.cratesSinceLegend += 1;
  }

  next.coins += cfg.coins;
  next.willowTokens += cfg.willowTokens;

  const cardDrops: CrateReward['cardDrops'] = [];
  for (const rarity of rolledRarities) {
    const cardId = pickCardByRarity(rarity, rng);
    const existing = next.ownedPlayers[cardId];
    if (existing) {
      existing.duplicates += 1;
      cardDrops.push({ cardId, rarity, isDuplicate: true, quantity: 1 });
    } else {
      next.ownedPlayers[cardId] = {
        cardId,
        level: 1,
        duplicates: 0,
        unlockedAtIso: nowIso,
      };
      cardDrops.push({ cardId, rarity, isDuplicate: false, quantity: 1 });
    }
  }

  next.updatedAtIso = nowIso;
  const reward: CrateReward = {
    crateId: pending.crateId,
    crateType: pending.crateType,
    coins: cfg.coins,
    willowTokens: cfg.willowTokens,
    cardDrops,
    triggeredEpicPity,
    triggeredLegendPity,
    openedAtIso: nowIso,
  };

  return { profile: next, reward };
}

/**
 * BLUEPRINT §7 formula (canonicalized in R-14: L = currentLevel 1..9, tierIdx = 0..4):
 * - coins = Math.round(120 * tierMult * Math.pow(1.42, currentLevel - 1))
 * - willowTokens = Math.round(2 * tierIndex + currentLevel)
 */
export function getBatUpgradeCost(batId: BatTierId, currentLevel: number): UpgradeCost {
  const bat = getBatById(batId);
  const L = Math.max(1, Math.min(MAX_BAT_LEVEL - 1, Math.floor(currentLevel)));
  return {
    coins: Math.round(120 * bat.tierMultiplier * Math.pow(1.42, L - 1)),
    willowTokens: Math.round(2 * bat.tierIndex + L),
  };
}

export function canUpgradeBat(profile: UserProfile, batId: BatTierId): boolean {
  const owned = profile.ownedBats[batId];
  if (!owned || (!owned.unlocked && !isBatUnlocked(batId, profile))) return false;
  if (owned.level >= MAX_BAT_LEVEL) return false;
  const cost = getBatUpgradeCost(batId, owned.level);
  return profile.coins >= cost.coins && profile.willowTokens >= cost.willowTokens;
}

export function upgradeBat(
  profile: UserProfile,
  batId: BatTierId,
  nowIso = profile.updatedAtIso
): UserProfile {
  if (!canUpgradeBat(profile, batId)) {
    throw new Error(`Cannot upgrade bat ${batId}: insufficient resources, locked, or max level`);
  }
  const next: UserProfile = JSON.parse(JSON.stringify(profile)) as UserProfile;
  const owned = next.ownedBats[batId];
  const cost = getBatUpgradeCost(batId, owned.level);
  next.coins -= cost.coins;
  next.willowTokens -= cost.willowTokens;
  owned.unlocked = true;
  owned.level += 1;
  next.updatedAtIso = nowIso;
  return next;
}

const RARITY_COIN_MULT: Record<PlayerRarity, number> = {
  COMMON: 1.0,
  RARE: 1.6,
  EPIC: 2.5,
  LEGEND: 3.8,
};

export function getPlayerUpgradeCost(rarity: PlayerRarity, currentLevel: number): UpgradeCost {
  const L = Math.max(1, Math.min(MAX_CARD_LEVEL - 1, Math.floor(currentLevel)));
  const duplicatesRequired = Math.max(1, Math.ceil(L * 0.85));
  return {
    coins: Math.round(90 * RARITY_COIN_MULT[rarity] * Math.pow(1.38, L - 1)),
    willowTokens: 0,
    duplicatesRequired,
  };
}

export function canUpgradePlayer(profile: UserProfile, cardId: string): boolean {
  const owned = profile.ownedPlayers[cardId];
  const card = getPlayerById(cardId);
  if (!owned || !card) return false;
  if (owned.level >= MAX_CARD_LEVEL) return false;
  const cost = getPlayerUpgradeCost(card.rarity, owned.level);
  return (
    profile.coins >= cost.coins &&
    owned.duplicates >= (cost.duplicatesRequired ?? 1)
  );
}

export function upgradePlayer(
  profile: UserProfile,
  cardId: string,
  nowIso = profile.updatedAtIso
): UserProfile {
  if (!canUpgradePlayer(profile, cardId)) {
    throw new Error(`Cannot upgrade card ${cardId}: insufficient coins/duplicates or max level`);
  }
  const next: UserProfile = JSON.parse(JSON.stringify(profile)) as UserProfile;
  const card = getPlayerById(cardId)!;
  const owned = next.ownedPlayers[cardId]!;
  const cost = getPlayerUpgradeCost(card.rarity, owned.level);
  next.coins -= cost.coins;
  owned.duplicates -= cost.duplicatesRequired ?? 1;
  owned.level += 1;
  next.updatedAtIso = nowIso;
  return next;
}

export function createTournamentState(
  format: MatchFormat = 'FIVE_OVER',
  seed = 101,
  nowIso = DEFAULT_TIMESTAMP_ISO
): TournamentState {
  const rng = createRng(seed);
  const opponents = rng.shuffle([
    'Harbor Strikers',
    'Southern Royals',
    'Crown XI',
    'Deccan Chargers',
    'Northern Peaks',
    'Global All-Stars',
  ]);

  const matches: TournamentMatchNode[] = [
    {
      round: 'ROUND_1',
      roundIndex: 0,
      opponentName: opponents[0]!,
      opponentDifficulty: 'ROOKIE',
      stadiumId: 'MUMBAI_BOWL',
      completed: false,
    },
    {
      round: 'QUARTER_FINAL',
      roundIndex: 1,
      opponentName: opponents[1]!,
      opponentDifficulty: 'CLUB',
      stadiumId: 'MELBOURNE_COLOSSEUM',
      completed: false,
    },
    {
      round: 'SEMI_FINAL',
      roundIndex: 2,
      opponentName: opponents[2]!,
      opponentDifficulty: 'PRO',
      stadiumId: 'LONDON_PAVILION',
      completed: false,
    },
    {
      round: 'FINAL',
      roundIndex: 3,
      opponentName: 'World XI Titans',
      opponentDifficulty: 'LEGEND',
      stadiumId: 'WORLD_XI_DOME',
      completed: false,
    },
  ];

  return {
    id: 'active_tournament',
    tournamentId: `cup-${seed >>> 0}`,
    format,
    currentRoundIndex: 0,
    status: 'IN_PROGRESS',
    matches,
    championCrateClaimed: false,
    startedAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}
