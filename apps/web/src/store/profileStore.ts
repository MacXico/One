import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { create } from 'zustand';
import {
  canUpgradeBat,
  canUpgradePlayer,
  createStarterProfile,
  createTournamentState,
  hashStringToSeed,
  openCrate,
  syncUnlocks,
  upgradeBat,
  upgradePlayer,
  applyMatchRewards,
  type BatTierId,
  type CrateReward,
  type FielderCoord,
  type MatchFormat,
  type MatchSummary,
  type PendingCrate,
  type RewardBreakdown,
  type SquadSlot,
  type StadiumId,
  type TournamentState,
  type UserProfile,
  type UserSettings,
} from '@pitchcraft/engine';
import { soundEngine } from '../audio/soundEngine';
import { setHapticsEnabled } from '../lib/haptics';

const DB_NAME = 'pitchcraft-cricket-db';
const DB_VERSION = 1;
const PROFILE_KEY = 'local_profile';
const TOURNAMENT_KEY = 'active_tournament';

export interface ProfileBackupV1 {
  schemaVersion: 1;
  exportedAtIso: string;
  profile: UserProfile;
  matchHistory: MatchSummary[];
  tournament: TournamentState | null;
}

interface PitchCraftDbSchema extends DBSchema {
  profile: {
    key: string;
    value: UserProfile;
  };
  matchHistory: {
    key: string;
    value: MatchSummary;
    indexes: { byCompletedAt: string };
  };
  tournament: {
    key: string;
    value: TournamentState;
  };
}

let dbPromise: Promise<IDBPDatabase<PitchCraftDbSchema>> | null = null;

async function getDb(): Promise<IDBPDatabase<PitchCraftDbSchema> | null> {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB<PitchCraftDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profile')) {
          db.createObjectStore('profile', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('matchHistory')) {
          const store = db.createObjectStore('matchHistory', { keyPath: 'matchId' });
          store.createIndex('byCompletedAt', 'completedAtIso');
        }
        if (!db.objectStoreNames.contains('tournament')) {
          db.createObjectStore('tournament', { keyPath: 'id' });
        }
      },
    }).catch(() => {
      dbPromise = null;
      return null as unknown as IDBPDatabase<PitchCraftDbSchema>;
    });
  }
  const db = await dbPromise;
  return db || null;
}

async function persistProfile(profile: UserProfile): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.put('profile', profile);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

async function persistMatch(summary: MatchSummary): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.put('matchHistory', summary);
  } catch {
    // Ignore
  }
}

async function persistTournament(tournament: TournamentState | null): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    if (tournament) {
      await db.put('tournament', tournament);
    } else {
      await db.delete('tournament', TOURNAMENT_KEY);
    }
  } catch {
    // Ignore
  }
}

function applyAudioAndHapticSettings(settings: UserSettings): void {
  soundEngine.setEnabled(settings.sfxEnabled);
  soundEngine.setVolume(settings.sfxVolume);
  setHapticsEnabled(settings.hapticsEnabled);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateBackupPayload(raw: unknown): ProfileBackupV1 {
  if (!isRecord(raw)) {
    throw new Error('Backup JSON must be an object.');
  }
  if (raw.schemaVersion !== 1) {
    throw new Error('Unsupported backup schema version.');
  }
  if (!isRecord(raw.profile)) {
    throw new Error('Backup is missing profile data.');
  }
  const p = raw.profile;
  if (
    typeof p.playerId !== 'string' ||
    typeof p.displayName !== 'string' ||
    typeof p.coins !== 'number' ||
    typeof p.willowTokens !== 'number' ||
    typeof p.trophies !== 'number' ||
    !Array.isArray(p.squad) ||
    !isRecord(p.ownedPlayers) ||
    !isRecord(p.ownedBats) ||
    !isRecord(p.customFields) ||
    !isRecord(p.settings)
  ) {
    throw new Error('Backup profile structure is incomplete or corrupted.');
  }

  const history = Array.isArray(raw.matchHistory) ? (raw.matchHistory as MatchSummary[]) : [];
  const tournament =
    raw.tournament === null || raw.tournament === undefined
      ? null
      : isRecord(raw.tournament) && Array.isArray(raw.tournament.matches)
        ? (raw.tournament as unknown as TournamentState)
        : null;

  return {
    schemaVersion: 1,
    exportedAtIso:
      typeof raw.exportedAtIso === 'string' ? raw.exportedAtIso : new Date().toISOString(),
    profile: {
      ...(p as unknown as UserProfile),
      id: PROFILE_KEY,
    },
    matchHistory: history,
    tournament,
  };
}

export interface ProfileStoreState {
  profile: UserProfile;
  matchHistory: MatchSummary[];
  tournament: TournamentState | null;
  hydrated: boolean;
  lastCrateReward: CrateReward | null;

  hydrate(): Promise<void>;
  setDisplayName(name: string): Promise<void>;
  recordMatchResult(summary: MatchSummary, rewards: RewardBreakdown): Promise<void>;
  claimCrate(crateId: string): Promise<CrateReward | null>;
  clearLastCrateReward(): void;
  upgradeBatTier(batId: BatTierId): Promise<boolean>;
  equipBat(batId: BatTierId): Promise<void>;
  upgradePlayerCard(cardId: string): Promise<boolean>;
  setSquadXI(squad: SquadSlot[]): Promise<void>;
  setCustomFieldSlot(
    slotId: 'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3',
    name: string,
    coords: FielderCoord[]
  ): Promise<void>;
  setPreferredStadium(stadiumId: StadiumId): Promise<void>;
  updateSettings(patch: Partial<UserSettings>): Promise<void>;
  startNewTournament(format?: MatchFormat): Promise<void>;
  recordTournamentResult(won: boolean, scoreSummary: string): Promise<void>;
  exportBackupJson(): Promise<string>;
  importBackupJson(json: string): Promise<void>;
  resetProfile(): Promise<void>;
}

const initialProfile = createStarterProfile('Skipper XI');

export const useProfileStore = create<ProfileStoreState>((set, get) => ({
  profile: initialProfile,
  matchHistory: [],
  tournament: null,
  hydrated: false,
  lastCrateReward: null,

  async hydrate() {
    const db = await getDb();
    if (!db) {
      applyAudioAndHapticSettings(get().profile.settings);
      set({ hydrated: true });
      return;
    }

    try {
      const [storedProfile, storedHistory, storedTournament] = await Promise.all([
        db.get('profile', PROFILE_KEY),
        db.getAllFromIndex('matchHistory', 'byCompletedAt'),
        db.get('tournament', TOURNAMENT_KEY),
      ]);

      let nextProfile = storedProfile;
      if (!nextProfile) {
        nextProfile = createStarterProfile('Skipper XI');
        await db.put('profile', nextProfile);
      } else {
        nextProfile = syncUnlocks(nextProfile);
        await db.put('profile', nextProfile);
      }

      const sortedHistory = [...(storedHistory ?? [])].sort((a, b) =>
        b.completedAtIso.localeCompare(a.completedAtIso)
      );

      applyAudioAndHapticSettings(nextProfile.settings);
      set({
        profile: nextProfile,
        matchHistory: sortedHistory,
        tournament: storedTournament ?? null,
        hydrated: true,
      });
    } catch {
      applyAudioAndHapticSettings(get().profile.settings);
      set({ hydrated: true });
    }
  },

  async setDisplayName(name: string) {
    const cleaned = name.trim().slice(0, 24) || 'Skipper XI';
    const nextProfile: UserProfile = {
      ...get().profile,
      displayName: cleaned,
      updatedAtIso: new Date().toISOString(),
    };
    set({ profile: nextProfile });
    await persistProfile(nextProfile);
  },

  async recordMatchResult(summary: MatchSummary, rewards: RewardBreakdown) {
    const existing = get().matchHistory.find((m) => m.matchId === summary.matchId);
    if (existing) return;

    const nowIso = new Date().toISOString();
    const isOnline = summary.playMode === 'SOCKET' || summary.playMode === 'WEBRTC';
    const isProAi = summary.playMode === 'AI' && summary.milestones.includes('PRO_OR_LEGEND_AI');
    const isTie = summary.winner === 'TIE';

    let nextProfile = applyMatchRewards(
      get().profile,
      rewards,
      summary.userWon,
      isOnline,
      isProAi,
      isTie,
      nowIso
    );
    nextProfile = syncUnlocks(nextProfile, nowIso);

    const nextHistory = [summary, ...get().matchHistory].slice(0, 100);
    set({ profile: nextProfile, matchHistory: nextHistory });
    await Promise.all([persistProfile(nextProfile), persistMatch(summary)]);
  },

  async claimCrate(crateId: string) {
    const current = get().profile;
    const exists = current.pendingCrates.some((c) => c.crateId === crateId);
    if (!exists) return null;

    const nowIso = new Date().toISOString();
    const seed = hashStringToSeed(`${current.playerId}:${crateId}:${current.cratesOpened}:${nowIso}`);
    const { profile: updated, reward } = openCrate(current, crateId, seed, nowIso);
    const synced = syncUnlocks(updated, nowIso);

    set({ profile: synced, lastCrateReward: reward });
    await persistProfile(synced);
    return reward;
  },

  clearLastCrateReward() {
    set({ lastCrateReward: null });
  },

  async upgradeBatTier(batId: BatTierId) {
    const current = get().profile;
    if (!canUpgradeBat(current, batId)) return false;
    const nextProfile = upgradeBat(current, batId, new Date().toISOString());
    set({ profile: nextProfile });
    await persistProfile(nextProfile);
    return true;
  },

  async equipBat(batId: BatTierId) {
    const current = get().profile;
    if (!current.ownedBats[batId]?.unlocked) return;
    const nextProfile: UserProfile = {
      ...current,
      equippedBatId: batId,
      updatedAtIso: new Date().toISOString(),
    };
    set({ profile: nextProfile });
    await persistProfile(nextProfile);
  },

  async upgradePlayerCard(cardId: string) {
    const current = get().profile;
    if (!canUpgradePlayer(current, cardId)) return false;
    const nextProfile = upgradePlayer(current, cardId, new Date().toISOString());
    set({ profile: nextProfile });
    await persistProfile(nextProfile);
    return true;
  },

  async setSquadXI(squad: SquadSlot[]) {
    if (squad.length !== 11) return;
    const normalized = squad.map((s, idx) => ({
      ...s,
      battingOrder: idx + 1,
    }));
    const nextProfile: UserProfile = {
      ...get().profile,
      squad: normalized,
      updatedAtIso: new Date().toISOString(),
    };
    set({ profile: nextProfile });
    await persistProfile(nextProfile);
  },

  async setCustomFieldSlot(
    slotId: 'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3',
    name: string,
    coords: FielderCoord[]
  ) {
    if (coords.length !== 9) return;
    const nowIso = new Date().toISOString();
    const current = get().profile;
    const nextProfile: UserProfile = {
      ...current,
      customFields: {
        ...current.customFields,
        [slotId]: {
          slotId,
          name: name.trim().slice(0, 20) || slotId.replace('_', ' '),
          coords: coords.map((c) => ({ ...c })),
          updatedAtIso: nowIso,
        },
      },
      updatedAtIso: nowIso,
    };
    set({ profile: nextProfile });
    await persistProfile(nextProfile);
  },

  async setPreferredStadium(stadiumId: StadiumId) {
    const current = get().profile;
    if (!current.unlockedStadiums.includes(stadiumId)) return;
    const nextProfile: UserProfile = {
      ...current,
      preferredStadiumId: stadiumId,
      updatedAtIso: new Date().toISOString(),
    };
    set({ profile: nextProfile });
    await persistProfile(nextProfile);
  },

  async updateSettings(patch: Partial<UserSettings>) {
    const current = get().profile;
    const nextSettings: UserSettings = {
      ...current.settings,
      ...patch,
    };
    applyAudioAndHapticSettings(nextSettings);
    const nextProfile: UserProfile = {
      ...current,
      settings: nextSettings,
      updatedAtIso: new Date().toISOString(),
    };
    set({ profile: nextProfile });
    await persistProfile(nextProfile);
  },

  async startNewTournament(format: MatchFormat = 'FIVE_OVER') {
    const nowIso = new Date().toISOString();
    const seed = hashStringToSeed(`${get().profile.playerId}:cup:${nowIso}`);
    const nextTournament = createTournamentState(format, seed, nowIso);
    set({ tournament: nextTournament });
    await persistTournament(nextTournament);
  },

  async recordTournamentResult(won: boolean, scoreSummary: string) {
    const current = get().tournament;
    if (!current || current.status !== 'IN_PROGRESS') return;

    const nowIso = new Date().toISOString();
    const roundIdx = Math.min(3, Math.max(0, current.currentRoundIndex));
    const matches = current.matches.map((node, i) =>
      i === roundIdx
        ? { ...node, completed: true, won, scoreSummary }
        : node
    );

    if (!won) {
      const nextTournament: TournamentState = {
        ...current,
        matches,
        status: 'ELIMINATED',
        updatedAtIso: nowIso,
      };
      set({ tournament: nextTournament });
      await persistTournament(nextTournament);
      return;
    }

    const nextRoundIndex = current.currentRoundIndex + 1;
    if (nextRoundIndex >= 4) {
      const champCrate: PendingCrate = {
        crateId: `cup-${current.tournamentId}-${Date.now()}`,
        crateType: 'CHAMPIONSHIP',
        sourceLabel: 'Knockout Cup Champion',
        earnedAtIso: nowIso,
      };
      let nextProfile: UserProfile = {
        ...get().profile,
        championshipCupsWon: get().profile.championshipCupsWon + 1,
        pendingCrates: [champCrate, ...get().profile.pendingCrates],
        updatedAtIso: nowIso,
      };
      nextProfile = syncUnlocks(nextProfile, nowIso);

      const nextTournament: TournamentState = {
        ...current,
        matches,
        currentRoundIndex: 4,
        status: 'WON',
        championCrateClaimed: true,
        updatedAtIso: nowIso,
      };

      set({ profile: nextProfile, tournament: nextTournament });
      await Promise.all([persistProfile(nextProfile), persistTournament(nextTournament)]);
    } else {
      const nextTournament: TournamentState = {
        ...current,
        matches,
        currentRoundIndex: nextRoundIndex,
        status: 'IN_PROGRESS',
        updatedAtIso: nowIso,
      };
      set({ tournament: nextTournament });
      await persistTournament(nextTournament);
    }
  },

  async exportBackupJson() {
    const state = get();
    const backup: ProfileBackupV1 = {
      schemaVersion: 1,
      exportedAtIso: new Date().toISOString(),
      profile: state.profile,
      matchHistory: state.matchHistory,
      tournament: state.tournament,
    };
    return JSON.stringify(backup, null, 2);
  },

  async importBackupJson(json: string) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      throw new Error('Invalid JSON file. Please provide a valid PitchCraft backup.');
    }
    const backup = validateBackupPayload(parsed);
    const syncedProfile = syncUnlocks(backup.profile, new Date().toISOString());

    applyAudioAndHapticSettings(syncedProfile.settings);
    set({
      profile: syncedProfile,
      matchHistory: backup.matchHistory,
      tournament: backup.tournament,
      lastCrateReward: null,
    });

    const db = await getDb();
    if (db) {
      try {
        await db.put('profile', syncedProfile);
        await db.clear('matchHistory');
        for (const m of backup.matchHistory) {
          await db.put('matchHistory', m);
        }
        if (backup.tournament) {
          await db.put('tournament', backup.tournament);
        } else {
          await db.delete('tournament', TOURNAMENT_KEY);
        }
      } catch {
        // Ignore IDB write error after updating memory
      }
    }
  },

  async resetProfile() {
    const fresh = createStarterProfile('Skipper XI');
    applyAudioAndHapticSettings(fresh.settings);
    set({
      profile: fresh,
      matchHistory: [],
      tournament: null,
      lastCrateReward: null,
    });

    const db = await getDb();
    if (db) {
      try {
        await db.clear('profile');
        await db.clear('matchHistory');
        await db.clear('tournament');
        await db.put('profile', fresh);
      } catch {
        // Ignore
      }
    }
  },
}));
