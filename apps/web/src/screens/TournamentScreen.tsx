import { useState } from 'react';
import { Award, CheckCircle2, Play, RotateCcw, Trophy, XCircle } from 'lucide-react';
import {
  FORMAT_CONFIGS,
  getStadiumById,
  hashStringToSeed,
  type MatchConfig,
  type MatchFormat,
} from '@pitchcraft/engine';
import { createLocalAiTransport } from '../transport/localAiTransport';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import { buildAiTeamLineup, buildUserTeamLineup } from '../lib/formatters';
import { AppHeader } from '../components/AppHeader';
import { BottomNav } from '../components/BottomNav';

const ROUND_LABELS = {
  ROUND_1: 'ROUND 1',
  QUARTER_FINAL: 'QUARTER-FINAL',
  SEMI_FINAL: 'SEMI-FINAL',
  FINAL: 'GRAND FINAL',
} as const;

export function TournamentScreen() {
  const profile = useProfileStore((s) => s.profile);
  const tournament = useProfileStore((s) => s.tournament);
  const startNewTournament = useProfileStore((s) => s.startNewTournament);
  const setScreen = useMatchStore((s) => s.setScreen);
  const attachTransport = useMatchStore((s) => s.attachTransport);
  const showToast = useMatchStore((s) => s.showToast);

  const [format, setFormat] = useState<MatchFormat>(tournament?.format ?? 'FIVE_OVER');
  const [launching, setLaunching] = useState(false);

  const handlePlayNext = async () => {
    if (!tournament || tournament.status !== 'IN_PROGRESS') return;
    const node = tournament.matches[tournament.currentRoundIndex];
    if (!node) return;

    setLaunching(true);
    try {
      const stadium = getStadiumById(node.stadiumId);
      const matchId = `cup-${tournament.tournamentId}-r${node.roundIndex}-${Date.now()}`;
      const seed = hashStringToSeed(`${matchId}:${profile.playerId}`);
      const config: MatchConfig = {
        matchId,
        seed,
        format: tournament.format,
        playMode: 'AI',
        fairPlayMode: 'MY_SQUAD',
        aiDifficulty: node.opponentDifficulty,
        stadiumId: stadium.id,
        pitchType: stadium.pitchType,
        timeOfDay: stadium.defaultTimeOfDay,
        homeTeam: buildUserTeamLineup(profile, 'HOME', false),
        awayTeam: buildAiTeamLineup('AWAY', node.opponentDifficulty, false, node.opponentName),
        isTournamentMatch: true,
        tournamentRoundIndex: node.roundIndex,
      };
      const transport = createLocalAiTransport({ config, localSide: 'HOME' });
      await attachTransport(transport);
      setScreen('MATCH');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to start cup match.', 'ERROR');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-broadcast-900">
      <AppHeader title="KNOCKOUT CUP" onBack={() => setScreen('HOME')} />

      <main className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin">
        {/* Championship Banner */}
        <section className="rounded-panel bg-broadcast-950 border border-willow-gold/60 p-3.5 flex items-center gap-3 shadow-panel">
          <div className="flex h-12 w-12 items-center justify-center rounded-control bg-willow-gold-muted border border-willow-gold shrink-0">
            <Trophy className="h-6 w-6 text-willow-gold" />
          </div>
          <div>
            <p className="font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-willow-gold">
              4-MATCH CHAMPIONSHIP RUN
            </p>
            <h2 className="font-display font-extrabold text-[21px] uppercase text-chalk leading-tight">
              LEGEND MASTER BLADE
            </h2>
            <p className="font-mono text-[9px] text-chalk-muted uppercase">
              + CHAMPIONSHIP VAULT CRATE · {profile.championshipCupsWon} CUPS WON
            </p>
          </div>
        </section>

        {!tournament ? (
          <section className="rounded-panel bg-broadcast-950 border border-broadcast-700 p-4 space-y-3">
            <p className="font-display font-bold text-[15px] uppercase tracking-[0.06em] text-chalk">
              SELECT CUP FORMAT
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['SUPER_OVER', 'FIVE_OVER', 'T20'] as MatchFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`btn-detent h-11 rounded-control font-mono text-[10px] font-bold uppercase border ${
                    format === fmt
                      ? 'bg-broadcast-700 border-willow-gold text-chalk'
                      : 'bg-broadcast-800 border-border-subtle text-chalk-muted'
                  }`}
                >
                  {FORMAT_CONFIGS[fmt].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="tournament-start-btn"
              onClick={() => void startNewTournament(format)}
              className="btn-detent btn-gold w-full h-12 rounded-control font-display font-extrabold text-[19px] tracking-[0.06em] uppercase"
            >
              START KNOCKOUT CUP
            </button>
          </section>
        ) : (
          <>
            {/* Bracket Status */}
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-[10px] font-bold uppercase text-chalk-muted">
                {FORMAT_CONFIGS[tournament.format].label} CUP ·{' '}
                {tournament.status === 'WON'
                  ? 'CHAMPIONS!'
                  : tournament.status === 'ELIMINATED'
                    ? 'ELIMINATED'
                    : `ROUND ${tournament.currentRoundIndex + 1} / 4`}
              </span>
              <button
                type="button"
                data-testid="tournament-reset-btn"
                onClick={() => void startNewTournament(format)}
                className="flex items-center gap-1 font-mono text-[10px] font-semibold text-hawkeye-cyan uppercase"
              >
                <RotateCcw className="h-3 w-3" />
                NEW CUP
              </button>
            </div>

            {/* Bracket Connector Tree */}
            <section className="space-y-2 relative">
              {tournament.matches.map((node, idx) => {
                const isCurrent =
                  tournament.status === 'IN_PROGRESS' && tournament.currentRoundIndex === idx;
                const stadium = getStadiumById(node.stadiumId);

                return (
                  <div key={node.round} className="relative">
                    {idx > 0 && (
                      <div className="mx-auto w-[2px] h-2 bg-broadcast-600 -mt-2 mb-0" />
                    )}
                    <div
                      data-testid={`tournament-round-${idx}`}
                      className={`rounded-control p-3 border transition-colors ${
                        isCurrent
                          ? 'bg-broadcast-800 border-willow-gold border-l-[4px]'
                          : node.completed && node.won
                            ? 'bg-broadcast-950 border-umpire-green/60 border-l-[4px] border-l-umpire-green'
                            : node.completed && !node.won
                              ? 'bg-broadcast-950 border-out-scarlet/60 border-l-[4px] border-l-out-scarlet'
                              : 'bg-broadcast-950/70 border-border-subtle opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-willow-gold">
                            {ROUND_LABELS[node.round]} · {node.opponentDifficulty} AI
                          </p>
                          <h3 className="font-display font-bold text-[19px] uppercase text-chalk leading-tight">
                            VS {node.opponentName}
                          </h3>
                          <p className="font-mono text-[9px] text-chalk-dim uppercase mt-0.5">
                            {stadium.name}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {node.completed ? (
                            node.won ? (
                              <div className="flex flex-col items-end">
                                <CheckCircle2 className="h-5 w-5 text-umpire-green" />
                                <span className="font-mono text-[8px] text-umpire-green font-bold uppercase mt-0.5">
                                  WON
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-end">
                                <XCircle className="h-5 w-5 text-out-scarlet-text" />
                                <span className="font-mono text-[8px] text-out-scarlet-text font-bold uppercase mt-0.5">
                                  LOST
                                </span>
                              </div>
                            )
                          ) : isCurrent ? (
                            <button
                              type="button"
                              disabled={launching}
                              data-testid="tournament-play-next-btn"
                              onClick={() => void handlePlayNext()}
                              className="btn-detent btn-gold h-10 px-3 rounded-control font-display font-extrabold text-[15px] tracking-[0.05em] uppercase flex items-center gap-1"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                              {launching ? '…' : 'PLAY'}
                            </button>
                          ) : (
                            <span className="font-mono text-[9px] text-chalk-dim uppercase">
                              UPCOMING
                            </span>
                          )}
                        </div>
                      </div>
                      {node.scoreSummary && (
                        <p className="mt-1.5 font-mono text-[10px] text-chalk-secondary border-t border-white/5 pt-1.5">
                          {node.scoreSummary}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>

            {tournament.status === 'WON' && (
              <div className="rounded-panel bg-willow-gold-muted border border-willow-gold p-4 text-center space-y-2">
                <Award className="h-8 w-8 text-willow-gold mx-auto" />
                <h3 className="font-display font-extrabold text-[24px] uppercase text-chalk leading-none">
                  KNOCKOUT CUP CHAMPIONS!
                </h3>
                <p className="font-mono text-[10px] text-willow-gold uppercase">
                  Legend Master Blade & World XI Dome unlocked! Claim your Championship Vault on Home.
                </p>
                <button
                  type="button"
                  onClick={() => setScreen('HOME')}
                  className="btn-detent btn-gold h-10 px-5 rounded-control font-display font-bold text-[15px] uppercase"
                >
                  CLAIM ON HOME
                </button>
              </div>
            )}

            {tournament.status === 'ELIMINATED' && (
              <button
                type="button"
                onClick={() => void startNewTournament(format)}
                className="btn-detent btn-gold w-full h-12 rounded-control font-display font-extrabold text-[18px] tracking-[0.06em] uppercase"
              >
                ENTER NEW KNOCKOUT CUP
              </button>
            )}
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
