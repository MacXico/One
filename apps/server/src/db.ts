import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import {
  ELO_CONSTANTS,
  FORMAT_CONFIGS,
  calculateEloDelta,
  getDivisionForTrophies,
  type FairPlayMode,
  type LeaderboardEntry,
  type MatchFormat,
  type MatchSummary,
  type StadiumId,
  type TeamSide,
} from '@pitchcraft/engine';
import { sanitizeDisplayName } from './protocol.js';

interface ProfileRow {
  player_id: string;
  display_name: string;
  elo: number;
  trophies: number;
  wins: number;
  losses: number;
  ties: number;
  updated_at: string;
}

interface MatchRow {
  match_id: string;
  format: MatchFormat;
  fair_play_mode: FairPlayMode;
  stadium_id: StadiumId;
  home_player_id: string;
  away_player_id: string;
  winner_side: TeamSide | 'TIE';
  summary_json: string;
  completed_at: string;
}

export interface MatchHistoryRow {
  matchId: string;
  playerId: string;
  opponentId: string;
  side: TeamSide;
  result: 'WIN' | 'LOSS' | 'TIE';
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  trophiesDelta: number;
  format: MatchFormat;
  completedAt: string;
}

export interface RecordMatchInput {
  matchId: string;
  format: MatchFormat;
  fairPlayMode: FairPlayMode;
  stadiumId: StadiumId;
  homePlayerId: string;
  homeDisplayName: string;
  awayPlayerId: string;
  awayDisplayName: string;
  winnerSide: TeamSide | 'TIE';
  summary: MatchSummary;
  completedAtIso?: string;
}

export interface SideRatingUpdate {
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  trophiesDelta: number;
  newTrophies: number;
}

export interface RecordMatchOutcomeResult {
  alreadyRecorded: boolean;
  home: SideRatingUpdate;
  away: SideRatingUpdate;
}

export class PitchCraftDb {
  private readonly db: Database.Database;
  public readonly dbPath: string;

  constructor(dbPath?: string) {
    this.dbPath = dbPath ?? process.env.DATABASE_PATH ?? './data/pitchcraft.sqlite';
    if (this.dbPath !== ':memory:') {
      const resolved = path.resolve(this.dbPath);
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      this.db = new Database(resolved);
    } else {
      this.db = new Database(':memory:');
    }

    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
    this.db.pragma('busy_timeout = 5000');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS profiles (
        player_id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        elo INTEGER NOT NULL DEFAULT ${ELO_CONSTANTS.initial},
        trophies INTEGER NOT NULL DEFAULT 0,
        wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0,
        ties INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_profiles_elo_trophies
        ON profiles (elo DESC, trophies DESC, wins DESC, updated_at ASC);

      CREATE TABLE IF NOT EXISTS matches (
        match_id TEXT PRIMARY KEY,
        format TEXT NOT NULL,
        fair_play_mode TEXT NOT NULL,
        stadium_id TEXT NOT NULL,
        home_player_id TEXT NOT NULL,
        away_player_id TEXT NOT NULL,
        winner_side TEXT NOT NULL,
        summary_json TEXT NOT NULL,
        completed_at TEXT NOT NULL,
        FOREIGN KEY (home_player_id) REFERENCES profiles(player_id),
        FOREIGN KEY (away_player_id) REFERENCES profiles(player_id)
      );

      CREATE INDEX IF NOT EXISTS idx_matches_completed_at
        ON matches (completed_at DESC);

      CREATE TABLE IF NOT EXISTS match_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id TEXT NOT NULL,
        player_id TEXT NOT NULL,
        opponent_id TEXT NOT NULL,
        side TEXT NOT NULL,
        result TEXT NOT NULL,
        elo_before INTEGER NOT NULL,
        elo_after INTEGER NOT NULL,
        elo_delta INTEGER NOT NULL,
        trophies_delta INTEGER NOT NULL,
        format TEXT NOT NULL,
        completed_at TEXT NOT NULL,
        UNIQUE (match_id, player_id),
        FOREIGN KEY (match_id) REFERENCES matches(match_id),
        FOREIGN KEY (player_id) REFERENCES profiles(player_id)
      );

      CREATE INDEX IF NOT EXISTS idx_match_history_player
        ON match_history (player_id, completed_at DESC);
    `);
  }

  private rowToLeaderboardEntry(row: ProfileRow, rank: number): LeaderboardEntry {
    const decided = row.wins + row.losses;
    const winRatePct = decided > 0 ? Math.round((row.wins / decided) * 1000) / 10 : 0;
    return {
      rank,
      playerId: row.player_id,
      displayName: row.display_name,
      elo: row.elo,
      trophies: row.trophies,
      wins: row.wins,
      losses: row.losses,
      winRatePct,
      division: getDivisionForTrophies(row.trophies),
      updatedAtIso: row.updated_at,
    };
  }

  private getProfileRow(playerId: string): ProfileRow | undefined {
    const stmt = this.db.prepare<string, ProfileRow>(
      `SELECT player_id, display_name, elo, trophies, wins, losses, ties, updated_at
       FROM profiles
       WHERE player_id = ?`
    );
    return stmt.get(playerId);
  }

  public upsertProfile(params: {
    playerId: string;
    displayName: string;
    initialElo?: number;
    nowIso?: string;
  }): LeaderboardEntry {
    const nowIso = params.nowIso ?? new Date().toISOString();
    const displayName = sanitizeDisplayName(params.displayName);
    const seedElo = Math.max(
      ELO_CONSTANTS.minElo,
      Math.round(params.initialElo ?? ELO_CONSTANTS.initial)
    );

    const existing = this.getProfileRow(params.playerId);
    if (existing) {
      this.db
        .prepare(`UPDATE profiles SET display_name = ?, updated_at = ? WHERE player_id = ?`)
        .run(displayName, nowIso, params.playerId);
    } else {
      this.db
        .prepare(
          `INSERT INTO profiles (player_id, display_name, elo, trophies, wins, losses, ties, updated_at)
           VALUES (?, ?, ?, 0, 0, 0, 0, ?)`
        )
        .run(params.playerId, displayName, seedElo, nowIso);
    }

    const profile = this.getProfile(params.playerId);
    if (!profile) {
      throw new Error(`Failed to load profile after upsert: ${params.playerId}`);
    }
    return profile;
  }

  public getProfile(playerId: string): LeaderboardEntry | null {
    const row = this.getProfileRow(playerId);
    if (!row) return null;

    const rankRow = this.db
      .prepare<
        [number, number, number, number, number, number, number, number, number, string],
        { higher: number }
      >(
        `SELECT COUNT(*) AS higher
         FROM profiles
         WHERE elo > ?
            OR (elo = ? AND trophies > ?)
            OR (elo = ? AND trophies = ? AND wins > ?)
            OR (elo = ? AND trophies = ? AND wins = ? AND updated_at < ?)`
      )
      .get(
        row.elo,
        row.elo,
        row.trophies,
        row.elo,
        row.trophies,
        row.wins,
        row.elo,
        row.trophies,
        row.wins,
        row.updated_at
      );

    const rank = (rankRow?.higher ?? 0) + 1;
    return this.rowToLeaderboardEntry(row, rank);
  }

  public getLeaderboard(limit = 50): LeaderboardEntry[] {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit) || 50));
    const rows = this.db
      .prepare<number, ProfileRow>(
        `SELECT player_id, display_name, elo, trophies, wins, losses, ties, updated_at
         FROM profiles
         ORDER BY elo DESC, trophies DESC, wins DESC, updated_at ASC
         LIMIT ?`
      )
      .all(safeLimit);

    return rows.map((row, idx) => this.rowToLeaderboardEntry(row, idx + 1));
  }

  public recordMatchOutcome(input: RecordMatchInput): RecordMatchOutcomeResult {
    const tx = this.db.transaction((payload: RecordMatchInput): RecordMatchOutcomeResult => {
      const completedAt = payload.completedAtIso ?? new Date().toISOString();

      const existingMatch = this.db
        .prepare<string, { match_id: string }>(`SELECT match_id FROM matches WHERE match_id = ?`)
        .get(payload.matchId);

      // Ensure both players exist with authoritative ratings
      this.upsertProfile({
        playerId: payload.homePlayerId,
        displayName: payload.homeDisplayName,
        nowIso: completedAt,
      });
      this.upsertProfile({
        playerId: payload.awayPlayerId,
        displayName: payload.awayDisplayName,
        nowIso: completedAt,
      });

      const homeRow = this.getProfileRow(payload.homePlayerId);
      const awayRow = this.getProfileRow(payload.awayPlayerId);
      if (!homeRow || !awayRow) {
        throw new Error('Player rows missing inside recordMatchOutcome transaction');
      }

      if (existingMatch) {
        const homeHistory = this.db
          .prepare<[string, string], { elo_before: number; elo_after: number; elo_delta: number; trophies_delta: number }>(
            `SELECT elo_before, elo_after, elo_delta, trophies_delta
             FROM match_history WHERE match_id = ? AND player_id = ?`
          )
          .get(payload.matchId, payload.homePlayerId);
        const awayHistory = this.db
          .prepare<[string, string], { elo_before: number; elo_after: number; elo_delta: number; trophies_delta: number }>(
            `SELECT elo_before, elo_after, elo_delta, trophies_delta
             FROM match_history WHERE match_id = ? AND player_id = ?`
          )
          .get(payload.matchId, payload.awayPlayerId);

        return {
          alreadyRecorded: true,
          home: {
            eloBefore: homeHistory?.elo_before ?? homeRow.elo,
            eloAfter: homeHistory?.elo_after ?? homeRow.elo,
            eloDelta: homeHistory?.elo_delta ?? 0,
            trophiesDelta: homeHistory?.trophies_delta ?? 0,
            newTrophies: homeRow.trophies,
          },
          away: {
            eloBefore: awayHistory?.elo_before ?? awayRow.elo,
            eloAfter: awayHistory?.elo_after ?? awayRow.elo,
            eloDelta: awayHistory?.elo_delta ?? 0,
            trophiesDelta: awayHistory?.trophies_delta ?? 0,
            newTrophies: awayRow.trophies,
          },
        };
      }

      const formatCfg = FORMAT_CONFIGS[payload.format];
      const homeScore: 0 | 0.5 | 1 =
        payload.winnerSide === 'HOME' ? 1 : payload.winnerSide === 'TIE' ? 0.5 : 0;
      const awayScore: 0 | 0.5 | 1 =
        payload.winnerSide === 'AWAY' ? 1 : payload.winnerSide === 'TIE' ? 0.5 : 0;

      const homeEloDelta = calculateEloDelta(homeRow.elo, awayRow.elo, homeScore);
      const awayEloDelta = calculateEloDelta(awayRow.elo, homeRow.elo, awayScore);

      const homeEloAfter = Math.max(ELO_CONSTANTS.minElo, homeRow.elo + homeEloDelta);
      const awayEloAfter = Math.max(ELO_CONSTANTS.minElo, awayRow.elo + awayEloDelta);

      const homeTrophiesDelta =
        payload.winnerSide === 'HOME'
          ? formatCfg.winTrophies
          : payload.winnerSide === 'TIE'
            ? 0
            : -formatCfg.lossTrophies;
      const awayTrophiesDelta =
        payload.winnerSide === 'AWAY'
          ? formatCfg.winTrophies
          : payload.winnerSide === 'TIE'
            ? 0
            : -formatCfg.lossTrophies;

      const homeNewTrophies = Math.max(0, homeRow.trophies + homeTrophiesDelta);
      const awayNewTrophies = Math.max(0, awayRow.trophies + awayTrophiesDelta);

      const updateStmt = this.db.prepare(
        `UPDATE profiles
         SET elo = ?, trophies = ?, wins = wins + ?, losses = losses + ?, ties = ties + ?, updated_at = ?
         WHERE player_id = ?`
      );

      updateStmt.run(
        homeEloAfter,
        homeNewTrophies,
        payload.winnerSide === 'HOME' ? 1 : 0,
        payload.winnerSide === 'AWAY' ? 1 : 0,
        payload.winnerSide === 'TIE' ? 1 : 0,
        completedAt,
        payload.homePlayerId
      );
      if (payload.awayPlayerId !== payload.homePlayerId) {
        updateStmt.run(
          awayEloAfter,
          awayNewTrophies,
          payload.winnerSide === 'AWAY' ? 1 : 0,
          payload.winnerSide === 'HOME' ? 1 : 0,
          payload.winnerSide === 'TIE' ? 1 : 0,
          completedAt,
          payload.awayPlayerId
        );
      }

      this.db
        .prepare(
          `INSERT INTO matches (
            match_id, format, fair_play_mode, stadium_id,
            home_player_id, away_player_id, winner_side, summary_json, completed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          payload.matchId,
          payload.format,
          payload.fairPlayMode,
          payload.stadiumId,
          payload.homePlayerId,
          payload.awayPlayerId,
          payload.winnerSide,
          JSON.stringify(payload.summary),
          completedAt
        );

      const historyStmt = this.db.prepare(
        `INSERT OR IGNORE INTO match_history (
          match_id, player_id, opponent_id, side, result,
          elo_before, elo_after, elo_delta, trophies_delta, format, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      const homeResult =
        payload.winnerSide === 'HOME' ? 'WIN' : payload.winnerSide === 'TIE' ? 'TIE' : 'LOSS';
      const awayResult =
        payload.winnerSide === 'AWAY' ? 'WIN' : payload.winnerSide === 'TIE' ? 'TIE' : 'LOSS';

      historyStmt.run(
        payload.matchId,
        payload.homePlayerId,
        payload.awayPlayerId,
        'HOME',
        homeResult,
        homeRow.elo,
        homeEloAfter,
        homeEloAfter - homeRow.elo,
        homeNewTrophies - homeRow.trophies,
        payload.format,
        completedAt
      );
      if (payload.awayPlayerId !== payload.homePlayerId) {
        historyStmt.run(
          payload.matchId,
          payload.awayPlayerId,
          payload.homePlayerId,
          'AWAY',
          awayResult,
          awayRow.elo,
          awayEloAfter,
          awayEloAfter - awayRow.elo,
          awayNewTrophies - awayRow.trophies,
          payload.format,
          completedAt
        );
      }

      return {
        alreadyRecorded: false,
        home: {
          eloBefore: homeRow.elo,
          eloAfter: homeEloAfter,
          eloDelta: homeEloAfter - homeRow.elo,
          trophiesDelta: homeNewTrophies - homeRow.trophies,
          newTrophies: homeNewTrophies,
        },
        away: {
          eloBefore: awayRow.elo,
          eloAfter: awayEloAfter,
          eloDelta: awayEloAfter - awayRow.elo,
          trophiesDelta: awayNewTrophies - awayRow.trophies,
          newTrophies: awayNewTrophies,
        },
      };
    });

    return tx(input);
  }

  public getMatchHistory(playerId: string, limit = 20): MatchHistoryRow[] {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit) || 20));
    const rows = this.db
      .prepare<
        [string, number],
        {
          match_id: string;
          player_id: string;
          opponent_id: string;
          side: TeamSide;
          result: 'WIN' | 'LOSS' | 'TIE';
          elo_before: number;
          elo_after: number;
          elo_delta: number;
          trophies_delta: number;
          format: MatchFormat;
          completed_at: string;
        }
      >(
        `SELECT match_id, player_id, opponent_id, side, result,
                elo_before, elo_after, elo_delta, trophies_delta, format, completed_at
         FROM match_history
         WHERE player_id = ?
         ORDER BY completed_at DESC, id DESC
         LIMIT ?`
      )
      .all(playerId, safeLimit);

    return rows.map((r) => ({
      matchId: r.match_id,
      playerId: r.player_id,
      opponentId: r.opponent_id,
      side: r.side,
      result: r.result,
      eloBefore: r.elo_before,
      eloAfter: r.elo_after,
      eloDelta: r.elo_delta,
      trophiesDelta: r.trophies_delta,
      format: r.format,
      completedAt: r.completed_at,
    }));
  }

  public getMatchById(matchId: string): (MatchRow & { summary: MatchSummary }) | null {
    const row = this.db
      .prepare<string, MatchRow>(
        `SELECT match_id, format, fair_play_mode, stadium_id,
                home_player_id, away_player_id, winner_side, summary_json, completed_at
         FROM matches
         WHERE match_id = ?`
      )
      .get(matchId);
    if (!row) return null;
    return {
      ...row,
      summary: JSON.parse(row.summary_json) as MatchSummary,
    };
  }

  public close(): void {
    this.db.close();
  }
}
