import {
  PLAYER_CATALOG,
  STARTER_SQUAD_IDS,
  buildEqualizedTeamLineup,
  buildMatchPlayerSnapshot,
  getBatById,
  type AiDifficulty,
  type BatTierId,
  type BattingHand,
  type CrateType,
  type DeliveryType,
  type DivisionId,
  type PitchType,
  type PlayerRarity,
  type PlayerRole,
  type StadiumId,
  type TeamLineup,
  type TeamSide,
  type UserProfile,
} from '@pitchcraft/engine';

export function getTeamCode(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (cleaned.length === 0) return 'PCR';
  if (cleaned.length === 1) return cleaned[0]!.slice(0, 3).toUpperCase();
  if (cleaned.length === 2) {
    return `${cleaned[0]!.slice(0, 2)}${cleaned[1]!.slice(0, 1)}`.toUpperCase();
  }
  return cleaned
    .slice(0, 3)
    .map((w) => w[0]!)
    .join('')
    .toUpperCase();
}

export interface RarityMeta {
  label: string;
  hex: string;
  bgTint: string;
  badgeText: string;
}

export const RARITY_META: Record<PlayerRarity, RarityMeta> = {
  COMMON: {
    label: 'COMMON',
    hex: '#9bb0ba',
    bgTint: 'rgba(155, 176, 186, 0.12)',
    badgeText: '#0a151c',
  },
  RARE: {
    label: 'RARE',
    hex: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.13)',
    badgeText: '#0a151c',
  },
  EPIC: {
    label: 'EPIC',
    hex: '#e8703a',
    bgTint: 'rgba(232, 112, 58, 0.14)',
    badgeText: '#0a151c',
  },
  LEGEND: {
    label: 'LEGEND',
    hex: '#f5b942',
    bgTint: 'rgba(245, 185, 66, 0.15)',
    badgeText: '#0a151c',
  },
};

export const ROLE_LABELS: Record<PlayerRole, string> = {
  OPENER: 'OPENER',
  ANCHOR: 'ANCHOR',
  FINISHER: 'FINISHER',
  PACE: 'PACE',
  SPIN: 'SPIN',
  ALL_ROUNDER: 'ALL-RND',
  KEEPER: 'KEEPER',
};

export const PITCH_LABELS: Record<PitchType, { short: string; color: string }> = {
  FLAT: { short: 'FLAT DECK', color: '#e0a943' },
  GREEN_SEAMER: { short: 'GREEN SEAMER', color: '#22b561' },
  DRY_TURNER: { short: 'DRY TURNER', color: '#e8703a' },
  BALANCED: { short: 'BALANCED', color: '#38bdf8' },
};

export const DELIVERY_SHORT_LABELS: Record<DeliveryType, string> = {
  FAST_STRAIGHT: 'STRAIGHT',
  OUTSWINGER: 'OUTSWING',
  INSWINGER: 'INSWING',
  REVERSE_SWING: 'REV SWING',
  BOUNCER: 'BOUNCER',
  KNUCKLE_SLOWER: 'KNUCKLE',
  OFF_CUTTER: 'OFF CUT',
  LEG_CUTTER: 'LEG CUT',
  YORKER: 'YORKER',
  OFF_BREAK: 'OFF BRK',
  LEG_BREAK: 'LEG BRK',
  GOOGLY: 'GOOGLY',
  DOOSRA: 'DOOSRA',
  CARROM_BALL: 'CARROM',
  TOP_SPINNER: 'TOP SPIN',
  ARM_BALL: 'ARM BALL',
  SLIDER: 'SLIDER',
  FLIGHTED: 'FLIGHT',
};

export const CRATE_META: Record<CrateType, { label: string; accent: string; subtitle: string }> = {
  BRONZE: {
    label: 'BRONZE KIT CASE',
    accent: '#a8764a',
    subtitle: '2 Common Cards + Coins & Tokens',
  },
  SILVER: {
    label: 'SILVER KIT CASE',
    accent: '#9bb0ba',
    subtitle: '2 Common + 1 Rare Card',
  },
  GOLD: {
    label: 'GOLD KIT CASE',
    accent: '#e0a943',
    subtitle: '2 Rare + 1 Epic Card',
  },
  CHAMPIONSHIP: {
    label: 'CHAMPIONSHIP VAULT',
    accent: '#f5b942',
    subtitle: '2 Rare + 2 Epic + 1 Legend Card',
  },
};

export const DIVISION_META: Record<DivisionId, { label: string; color: string }> = {
  ROOKIE: { label: 'ROOKIE', color: '#9bb0ba' },
  CLUB: { label: 'CLUB', color: '#22b561' },
  STATE: { label: 'STATE', color: '#38bdf8' },
  NATIONAL: { label: 'NATIONAL', color: '#e8703a' },
  CHAMPION: { label: 'CHAMPION', color: '#f5b942' },
};

export function getShotZoneLabel(angleDeg: number, hand: BattingHand): string {
  const norm = ((angleDeg % 360) + 360) % 360;
  const rel = hand === 'LHB' ? (360 - norm) % 360 : norm;
  if (rel < 22 || rel >= 338) return 'STRAIGHT';
  if (rel < 62) return 'LONG OFF';
  if (rel < 95) return 'COVER';
  if (rel < 128) return 'POINT';
  if (rel < 160) return 'THIRD MAN';
  if (rel < 200) return 'BEHIND WK';
  if (rel < 232) return 'FINE LEG';
  if (rel < 268) return 'SQ LEG';
  if (rel < 304) return 'MID-WKT';
  return 'LONG ON';
}

export interface BatVisualSpec {
  blade: string;
  edge: string;
  sticker: string;
  gripLv5: string;
  trailLv10: string;
  isCarbonBack?: boolean;
  grainLines: string;
}

export const BAT_VISUAL_SPECS: Record<BatTierId, BatVisualSpec> = {
  KASHMIR_WILLOW: {
    blade: '#c9a26b',
    edge: '#a8804a',
    sticker: '#1a303f',
    gripLv5: '#c93832',
    trailLv10: '#f4f7f5',
    grainLines: 'rgba(92, 62, 28, 0.25)',
  },
  ENGLISH_WILLOW: {
    blade: '#e5cfa3',
    edge: '#c8ad7c',
    sticker: '#153e75',
    gripLv5: '#1d6f42',
    trailLv10: '#f7f3e3',
    grainLines: 'rgba(130, 96, 52, 0.22)',
  },
  PRO_GRADE_1: {
    blade: '#f0e1be',
    edge: '#d8c598',
    sticker: '#1d6f42',
    gripLv5: '#e0a943',
    trailLv10: '#22b561',
    grainLines: 'rgba(138, 114, 72, 0.20)',
  },
  CARBON_CORE: {
    blade: '#e6d6b5',
    edge: '#38bdf8',
    sticker: '#0a151c',
    gripLv5: '#38bdf8',
    trailLv10: '#38bdf8',
    isCarbonBack: true,
    grainLines: 'rgba(38, 50, 60, 0.16)',
  },
  LEGEND_MASTER: {
    blade: '#f6ecd4',
    edge: '#e0a943',
    sticker: '#b88224',
    gripLv5: '#f2c96b',
    trailLv10: '#f5b942',
    grainLines: 'rgba(184, 130, 36, 0.22)',
  },
};

export interface StadiumPreviewPalette {
  skyTop: string;
  skyBottom: string;
  turfLight: string;
  turfDark: string;
  clay: string;
  stand: string;
  accent: string;
  landmark: 'COASTAL' | 'PYLONS' | 'PAVILION' | 'SAILS' | 'MOUNTAINS' | 'HALO';
}

export const STADIUM_PREVIEW_PALETTES: Record<StadiumId, StadiumPreviewPalette> = {
  MUMBAI_BOWL: {
    skyTop: '#0d263d',
    skyBottom: '#2d5776',
    turfLight: '#24844f',
    turfDark: '#1c6a3e',
    clay: '#c59b70',
    stand: '#163354',
    accent: '#38bdf8',
    landmark: 'COASTAL',
  },
  MELBOURNE_COLOSSEUM: {
    skyTop: '#0f2433',
    skyBottom: '#355c74',
    turfLight: '#299252',
    turfDark: '#1f7641',
    clay: '#c8bfa2',
    stand: '#1a2832',
    accent: '#e0a943',
    landmark: 'PYLONS',
  },
  LONDON_PAVILION: {
    skyTop: '#245887',
    skyBottom: '#93bcd9',
    turfLight: '#2d8e4b',
    turfDark: '#21733b',
    clay: '#8f9d60',
    stand: '#ebe7dc',
    accent: '#7d2927',
    landmark: 'PAVILION',
  },
  CHENNAI_FORTRESS: {
    skyTop: '#2e3c4c',
    skyBottom: '#d89b56',
    turfLight: '#398842',
    turfDark: '#2c7136',
    clay: '#d6b17f',
    stand: '#d8d2c3',
    accent: '#f5b942',
    landmark: 'SAILS',
  },
  HIMALAYAN_ARENA: {
    skyTop: '#16304c',
    skyBottom: '#b07b6a',
    turfLight: '#23874e',
    turfDark: '#1b6d3f',
    clay: '#c6b696',
    stand: '#2c3e4c',
    accent: '#c93832',
    landmark: 'MOUNTAINS',
  },
  WORLD_XI_DOME: {
    skyTop: '#060d16',
    skyBottom: '#1c3244',
    turfLight: '#1e814a',
    turfDark: '#16683b',
    clay: '#cfbf9e',
    stand: '#111e28',
    accent: '#e0a943',
    landmark: 'HALO',
  },
};

export function buildUserTeamLineup(
  profile: UserProfile,
  side: TeamSide,
  equalized: boolean
): TeamLineup {
  const customFields: TeamLineup['customFields'] = {
    CUSTOM_1: profile.customFields.CUSTOM_1.coords,
    CUSTOM_2: profile.customFields.CUSTOM_2.coords,
    CUSTOM_3: profile.customFields.CUSTOM_3.coords,
  };

  if (equalized) {
    const eq = buildEqualizedTeamLineup(
      side,
      profile.playerId,
      profile.displayName || 'PitchCraft XI',
      profile.squad.map((s) => s.playerId)
    );
    return {
      ...eq,
      customFields,
    };
  }

  const ordered = [...profile.squad].sort((a, b) => a.battingOrder - b.battingOrder);
  const players = ordered.map((slot) => {
    const card =
      PLAYER_CATALOG.find((p) => p.id === slot.playerId) ??
      PLAYER_CATALOG.find((p) => p.id === STARTER_SQUAD_IDS[0])!;
    const owned = profile.ownedPlayers[card.id];
    const level = owned ? owned.level : 1;
    return buildMatchPlayerSnapshot(card, level, slot, false);
  });

  const batId = profile.equippedBatId;
  const batProg = profile.ownedBats[batId];
  return {
    side,
    teamId: profile.playerId,
    name: profile.displayName || 'PitchCraft XI',
    players,
    equippedBatId: batId,
    equippedBatLevel: batProg?.level ?? 1,
    customFields,
  };
}

const AI_TEAM_NAMES: Record<AiDifficulty, string[]> = {
  ROOKIE: ['Coastal Strikers', 'Harbour Colts', 'Club Academy XI'],
  CLUB: ['Metro Royals', 'Southern Stars', 'County Wanderers'],
  PRO: ['Apex Mavericks', 'Imperial Capitals', 'Highland Kings'],
  LEGEND: ['World Titans XI', 'Invincibles Select', 'Crown Champions'],
};

export function buildAiTeamLineup(
  side: TeamSide,
  difficulty: AiDifficulty,
  equalized: boolean,
  customName?: string
): TeamLineup {
  const names = AI_TEAM_NAMES[difficulty];
  const name = customName ?? names[0]!;
  if (equalized) {
    return buildEqualizedTeamLineup(side, `ai-${difficulty.toLowerCase()}`, name);
  }

  const levelMap: Record<AiDifficulty, number> = {
    ROOKIE: 1,
    CLUB: 3,
    PRO: 6,
    LEGEND: 9,
  };
  const batMap: Record<AiDifficulty, BatTierId> = {
    ROOKIE: 'KASHMIR_WILLOW',
    CLUB: 'ENGLISH_WILLOW',
    PRO: 'PRO_GRADE_1',
    LEGEND: 'LEGEND_MASTER',
  };

  // Pick a balanced AI XI by sorting roles
  const chosenIds: string[] = [];
  const preferredPool = [...PLAYER_CATALOG];
  if (difficulty === 'ROOKIE') {
    preferredPool.sort((a, b) => (a.rarity === 'COMMON' ? -1 : 1) - (b.rarity === 'COMMON' ? -1 : 1));
  } else if (difficulty === 'LEGEND') {
    const rank = { LEGEND: 0, EPIC: 1, RARE: 2, COMMON: 3 };
    preferredPool.sort((a, b) => rank[a.rarity] - rank[b.rarity]);
  } else if (difficulty === 'PRO') {
    const rank = { EPIC: 0, RARE: 1, LEGEND: 2, COMMON: 3 };
    preferredPool.sort((a, b) => rank[a.rarity] - rank[b.rarity]);
  } else {
    const rank = { RARE: 0, COMMON: 1, EPIC: 2, LEGEND: 3 };
    preferredPool.sort((a, b) => rank[a.rarity] - rank[b.rarity]);
  }

  const addByRoles = (roles: PlayerRole[], count: number) => {
    for (const p of preferredPool) {
      if (chosenIds.length >= 11) break;
      if (count <= 0) break;
      if (roles.includes(p.role) && !chosenIds.includes(p.id)) {
        chosenIds.push(p.id);
        count--;
      }
    }
  };
  addByRoles(['OPENER'], 2);
  addByRoles(['ANCHOR'], 2);
  addByRoles(['FINISHER'], 1);
  addByRoles(['KEEPER'], 1);
  addByRoles(['ALL_ROUNDER'], 1);
  addByRoles(['PACE'], 2);
  addByRoles(['SPIN'], 2);
  for (const p of preferredPool) {
    if (chosenIds.length >= 11) break;
    if (!chosenIds.includes(p.id)) chosenIds.push(p.id);
  }

  const players = chosenIds.map((id, i) => {
    const card = PLAYER_CATALOG.find((p) => p.id === id)!;
    const isWk = card.role === 'KEEPER' || (i === 5 && !chosenIds.some((cid) => PLAYER_CATALOG.find((p) => p.id === cid)?.role === 'KEEPER'));
    return buildMatchPlayerSnapshot(
      card,
      levelMap[difficulty],
      {
        battingOrder: i + 1,
        playerId: id,
        isCaptain: i === 0,
        isWicketKeeper: isWk,
      },
      false
    );
  });

  const batDef = getBatById(batMap[difficulty]);
  return {
    side,
    teamId: `ai-${difficulty.toLowerCase()}`,
    name,
    players,
    equippedBatId: batDef.id,
    equippedBatLevel: levelMap[difficulty],
  };
}

export function getPlayerOverallRating(stats: {
  timing: number;
  power: number;
  loftControl: number;
  runningSpeed: number;
  paceOrFlight: number;
  movement: number;
  control: number;
  stamina: number;
  fielding: number;
}, role: PlayerRole): number {
  if (role === 'PACE' || role === 'SPIN') {
    return Math.round(stats.paceOrFlight * 0.3 + stats.movement * 0.3 + stats.control * 0.25 + stats.stamina * 0.15);
  }
  if (role === 'ALL_ROUNDER') {
    return Math.round((stats.timing + stats.power + stats.movement + stats.control + stats.fielding) / 5);
  }
  return Math.round(stats.timing * 0.35 + stats.power * 0.3 + stats.loftControl * 0.2 + stats.runningSpeed * 0.15);
}

export function computeCardDuplicatesNeeded(currentLevel: number, rarity: PlayerRarity): number {
  const mult = rarity === 'COMMON' ? 2 : rarity === 'RARE' ? 2 : 1;
  return Math.max(1, Math.round(mult * currentLevel));
}

export function encodeJsonBase64(obj: unknown): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeJsonBase64<T>(encoded: string): T {
  const clean = encoded.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as T;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function getBallChipStyle(event: {
  isNoBall: boolean;
  isWide: boolean;
  runsOffBat: number;
  extraRuns: number;
  extraType?: string;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  dismissal?: unknown;
}): { label: string; className: string } {
  if (event.dismissal) {
    return { label: 'W', className: 'bg-out-scarlet-fill text-chalk font-bold' };
  }
  if (event.isBoundarySix) {
    return { label: '6', className: 'bg-willow-gold text-broadcast-950 font-bold' };
  }
  if (event.isBoundaryFour) {
    return { label: '4', className: 'bg-umpire-green-fill text-chalk font-bold' };
  }
  if (event.isNoBall) {
    return {
      label: event.runsOffBat > 0 ? `N${event.runsOffBat}` : 'NB',
      className: 'bg-broadcast-800 border border-floodlight text-floodlight font-semibold',
    };
  }
  if (event.isWide) {
    return {
      label: event.extraRuns > 1 ? `W${event.extraRuns}` : 'WD',
      className: 'bg-broadcast-800 border border-floodlight text-floodlight font-semibold',
    };
  }
  const total = event.runsOffBat + event.extraRuns;
  if (total === 0) {
    return { label: '•', className: 'bg-broadcast-800 text-chalk-muted font-bold' };
  }
  if (event.extraType === 'B' || event.extraType === 'LB') {
    return {
      label: `${total}${event.extraType}`,
      className: 'bg-broadcast-800 text-chalk-secondary font-semibold',
    };
  }
  return { label: String(total), className: 'bg-broadcast-800 text-chalk font-semibold' };
}
