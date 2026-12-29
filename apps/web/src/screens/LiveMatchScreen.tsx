import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Droplets,
  Flag,
  Home,
  PackageOpen,
  RotateCcw,
  Shield,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import {
  calculateMatchRewards,
  evaluateMilestones,
  formatOvers,
  getAvailableBatters,
  getAvailableBowlers,
  getBattingTeam,
  getBowlingTeam,
  getCurrentBowler,
  getCurrentStriker,
  getStadiumById,
  isPowerplayOver,
  type BatInput,
  type BowlInput,
  type FieldPresetId,
  type FielderCoord,
} from '@pitchcraft/engine';
import { MatchCanvas } from '../canvas/MatchCanvas';
import { useProfileStore } from '../store/profileStore';
import { useMatchStore } from '../store/matchStore';
import { CRATE_META, getTeamCode } from '../lib/formatters';
import { BroadcastScorebar } from '../components/BroadcastScorebar';
import { BattingProDeck } from '../components/BattingProDeck';
import { BowlingProDeck } from '../components/BowlingProDeck';
import { FieldEditorModal } from '../components/FieldEditorModal';
import { DrsBroadcastModal } from '../components/DrsBroadcastModal';
import { AnalyticsModal } from '../components/AnalyticsModal';
import { PassDeviceCurtain } from '../components/PassDeviceCurtain';

export function LiveMatchScreen() {
  const profile = useProfileStore((s) => s.profile);
  const recordMatchResult = useProfileStore((s) => s.recordMatchResult);
  const recordTournamentResult = useProfileStore((s) => s.recordTournamentResult);
  const claimCrate = useProfileStore((s) => s.claimCrate);
  const updateSettings = useProfileStore((s) => s.updateSettings);

  const matchState = useMatchStore((s) => s.matchState);
  const localSide = useMatchStore((s) => s.localSide);
  const latestBall = useMatchStore((s) => s.latestBall);
  const drsStage = useMatchStore((s) => s.drsStage);
  const drsData = useMatchStore((s) => s.drsData);
  const pendingDrsPrompt = useMatchStore((s) => s.pendingDrsPrompt);
  const passDeviceCurtain = useMatchStore((s) => s.passDeviceCurtain);
  const opponentDisconnected = useMatchStore((s) => s.opponentDisconnected);
  const matchSummary = useMatchStore((s) => s.matchSummary);
  const ballAnimPhase = useMatchStore((s) => s.ballAnimPhase);
  const jumbotronText = useMatchStore((s) => s.jumbotronText);
  const speedGunChip = useMatchStore((s) => s.speedGunChip);
  const pendingBowlPreview = useMatchStore((s) => s.pendingBowlPreview);
  const incomingPitchHint = useMatchStore((s) => s.incomingPitchHint);
  const timingRingProgress = useMatchStore((s) => s.timingRingProgress);
  const submittingTurn = useMatchStore((s) => s.submittingTurn);
  const rewardsClaimedMatchId = useMatchStore((s) => s.rewardsClaimedMatchId);
  const lastRewardBreakdown = useMatchStore((s) => s.lastRewardBreakdown);
  const opponentInfo = useMatchStore((s) => s.opponentInfo);

  const submitBowl = useMatchStore((s) => s.submitBowl);
  const submitBat = useMatchStore((s) => s.submitBat);
  const requestDrsReview = useMatchStore((s) => s.requestDrsReview);
  const declineDrsReview = useMatchStore((s) => s.declineDrsReview);
  const setField = useMatchStore((s) => s.setField);
  const selectNewBatter = useMatchStore((s) => s.selectNewBatter);
  const selectNewBowler = useMatchStore((s) => s.selectNewBowler);
  const chooseToss = useMatchStore((s) => s.chooseToss);
  const confirmDeviceReady = useMatchStore((s) => s.confirmDeviceReady);
  const forfeitMatch = useMatchStore((s) => s.forfeitMatch);
  const setDrsStage = useMatchStore((s) => s.setDrsStage);
  const setPendingBowlPreview = useMatchStore((s) => s.setPendingBowlPreview);
  const onBallAnimationComplete = useMatchStore((s) => s.onBallAnimationComplete);
  const continueAfterInningsBreak = useMatchStore((s) => s.continueAfterInningsBreak);
  const markRewardsClaimed = useMatchStore((s) => s.markRewardsClaimed);
  const resetMatch = useMatchStore((s) => s.resetMatch);
  const setScreen = useMatchStore((s) => s.setScreen);

  const [fieldEditorOpen, setFieldEditorOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [disconnectLeftSec, setDisconnectLeftSec] = useState<number>(30);
  const [canvasSwingTrigger, setCanvasSwingTrigger] = useState<number>(0);
  const [canvasPitchUpdate, setCanvasPitchUpdate] = useState<{
    pitchX: number;
    pitchY: number;
    nonce: number;
  } | null>(null);
  const timingProgressRef = useRef<number | null>(null);

  // Disconnect grace countdown
  useEffect(() => {
    if (!opponentDisconnected) return;
    const update = () => {
      const elapsed = Date.now() - opponentDisconnected.disconnectedAtMs;
      setDisconnectLeftSec(Math.max(0, Math.ceil((opponentDisconnected.graceMs - elapsed) / 1000)));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [opponentDisconnected]);

  // Persist match rewards once upon MATCH_OVER
  useEffect(() => {
    if (!matchSummary || !matchState) return;
    if (rewardsClaimedMatchId === matchSummary.matchId) return;

    const milestones = evaluateMilestones(matchState, localSide);
    if (
      matchSummary.userWon &&
      matchState.config.playMode === 'AI' &&
      (matchState.config.aiDifficulty === 'PRO' || matchState.config.aiDifficulty === 'LEGEND') &&
      !milestones.includes('PRO_OR_LEGEND_AI')
    ) {
      milestones.push('PRO_OR_LEGEND_AI');
    }

    const tournament = useProfileStore.getState().tournament;
    const isCupMatch = Boolean(matchState.config.isTournamentMatch);
    const tournamentCompletedWin =
      isCupMatch &&
      matchSummary.userWon &&
      tournament !== null &&
      tournament.currentRoundIndex === 3;

    const rewards = calculateMatchRewards(
      profile,
      {
        format: matchSummary.format,
        playMode: matchSummary.playMode,
        userWon: matchSummary.userWon,
        wentToSuperOver: matchSummary.wentToSuperOver,
        isTournamentMatch: isCupMatch,
        milestones,
        opponentElo: opponentInfo?.elo ?? 1000,
        tournamentCompletedWin,
      },
      matchSummary.winner === 'TIE'
    );

    const enrichedSummary = {
      ...matchSummary,
      milestones,
      coinsEarned: rewards.coins,
      trophiesDelta: rewards.trophiesDelta,
      eloDelta: rewards.eloDelta,
      willowTokensEarned: rewards.willowTokens,
      crateEarned: rewards.crateEarned,
    };

    markRewardsClaimed(matchSummary.matchId, rewards);
    void recordMatchResult(enrichedSummary, rewards);
    if (isCupMatch) {
      const scoreStr = `${enrichedSummary.homeScore} vs ${enrichedSummary.awayScore}`;
      void recordTournamentResult(enrichedSummary.userWon, scoreStr);
    }
  }, [
    matchSummary,
    matchState,
    rewardsClaimedMatchId,
    localSide,
    profile,
    opponentInfo,
    markRewardsClaimed,
    recordMatchResult,
    recordTournamentResult,
  ]);

  const currentInnings = useMemo(
    () =>
      matchState && matchState.innings.length > 0
        ? matchState.innings[matchState.currentInningsIndex] ?? null
        : null,
    [matchState]
  );

  if (!matchState) {
    return (
      <div className="flex flex-col items-center justify-center h-full bg-broadcast-950 p-6 text-center gap-4">
        <p className="font-display font-bold text-[24px] uppercase text-chalk">
          NO ACTIVE MATCH
        </p>
        <button
          type="button"
          onClick={() => setScreen('HOME')}
          className="btn-detent btn-gold h-11 px-6 rounded-control font-display font-bold text-[16px] uppercase"
        >
          RETURN HOME
        </button>
      </div>
    );
  }

  const battingTeam = currentInnings ? getBattingTeam(matchState) : matchState.config.homeTeam;
  const bowlingTeam = currentInnings ? getBowlingTeam(matchState) : matchState.config.awayTeam;
  const striker = currentInnings ? getCurrentStriker(matchState) : matchState.config.homeTeam.players[0]!;
  const bowler = currentInnings ? getCurrentBowler(matchState) : matchState.config.awayTeam.players[0]!;
  const strikerStats = currentInnings ? currentInnings.batterStats[striker.cardId] : undefined;
  const bowlerStats = currentInnings ? currentInnings.bowlerStats[bowler.cardId] : undefined;
  const powerplayActive = currentInnings ? isPowerplayOver(matchState) : false;
  const stadium = getStadiumById(matchState.config.stadiumId);

  const isUserBatting = currentInnings ? localSide === currentInnings.battingSide : false;
  const isUserBowling = currentInnings ? localSide === currentInnings.bowlingSide : false;
  const activeRole: 'BAT' | 'BOWL' | 'SPECTATOR' = isUserBatting
    ? 'BAT'
    : isUserBowling
      ? 'BOWL'
      : 'SPECTATOR';

  const latestCrate = profile.pendingCrates[0] ?? null;
  const curtainTeamName = passDeviceCurtain
    ? passDeviceCurtain.nextActorSide === 'HOME'
      ? matchState.config.homeTeam.name
      : matchState.config.awayTeam.name
    : '';

  const handleExitHome = async () => {
    await resetMatch();
    setScreen('HOME');
  };

  const handleRematch = async () => {
    await resetMatch();
    setScreen('SETUP');
  };

  const handleApplyField = (preset: FieldPresetId, customCoords?: FielderCoord[]) => {
    void setField(preset, customCoords);
  };

  return (
    <div
      data-testid="live-match-screen"
      className="h-[100dvh] sm:h-full w-full flex flex-col overflow-hidden bg-broadcast-950 relative"
    >
      {/* ZONE A: Top ~10% Broadcast Scorebar */}
      <BroadcastScorebar
        matchState={matchState}
        localSide={localSide}
        onOpenFieldEditor={() => setFieldEditorOpen(true)}
        onOpenAnalytics={() => setAnalyticsOpen(true)}
        onOpenMenu={() => setMenuOpen(true)}
      />

      {/* ZONE B: Middle ~55% 60fps 2.5D Stadium Canvas + Jumbotron */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-broadcast-950">
        <MatchCanvas
          matchState={matchState}
          latestBall={latestBall}
          pendingBowlPreview={
            isUserBowling
              ? pendingBowlPreview
              : isUserBatting && incomingPitchHint
                ? { pitchX: incomingPitchHint.pitchX, pitchY: incomingPitchHint.pitchY }
                : null
          }
          pitchTargetLabel={
            isUserBatting && incomingPitchHint
              ? `${incomingPitchHint.deliveryLabel}`
              : isUserBowling && pendingBowlPreview?.pitchY !== undefined
                ? pendingBowlPreview.pitchY <= 1.8
                  ? 'Yorker'
                  : pendingBowlPreview.pitchY <= 4.2
                    ? 'Full'
                    : pendingBowlPreview.pitchY <= 7.2
                      ? 'Good'
                      : 'Short'
                : null
          }
          activeRole={activeRole}
          drsStage={drsStage}
          drsData={drsData}
          showPitchTimingRing={
            (isUserBatting && matchState.phase === 'AWAIT_BAT') ||
            (isUserBowling && matchState.phase === 'AWAIT_BOWL')
          }
          minimalHud={profile.settings.minimalHud}
          timingRingProgress={timingRingProgress}
          timingRingProgressRef={timingProgressRef}
          ballPhase={ballAnimPhase}
          jumbotronText={jumbotronText}
          onBallAnimationComplete={onBallAnimationComplete}
          onCanvasTap={() => {
            if (
              isUserBatting &&
              matchState.phase === 'AWAIT_BAT' &&
              ballAnimPhase === 'IDLE' &&
              !submittingTurn &&
              !passDeviceCurtain?.visible
            ) {
              setCanvasSwingTrigger((n) => n + 1);
            }
          }}
          onPitchSelect={(pitchX, pitchY) => {
            if (isUserBowling && matchState.phase === 'AWAIT_BOWL' && !submittingTurn && !passDeviceCurtain?.visible) {
              setCanvasPitchUpdate({ pitchX, pitchY, nonce: Date.now() + Math.random() });
            }
          }}
          className="w-full h-full block"
        />

        {/* Canvas Jumbotron renders the big-screen headline; keep accessible mirror without visual overlap */}
        {jumbotronText && (
          <div data-testid="jumbotron-banner" className="sr-only" aria-live="polite">
            {jumbotronText}
          </div>
        )}

        {/* Opponent disconnect grace badge */}
        {opponentDisconnected && (
          <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5 rounded-chip bg-out-scarlet-fill border border-chalk/30 px-2.5 py-1 shadow-panel">
            <WifiOff className="h-3.5 w-3.5 text-chalk" />
            <span className="font-mono text-[10px] font-bold text-chalk tabular-nums uppercase">
              RECONNECT {disconnectLeftSec}s
            </span>
          </div>
        )}

        {/* Bottom-left context chips (incl. striker micro-strip clear of Jumbotron) */}
        {currentInnings && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 flex flex-col items-start gap-1">
            <div className="rounded-chip bg-broadcast-950/84 border border-white/10 px-2 py-0.5">
              <p className="font-mono text-[9px] text-chalk-secondary uppercase leading-none">
                {striker.shortName}*{' '}
                <span className="text-chalk font-bold tabular-nums">
                  {strikerStats?.runs ?? 0} ({strikerStats?.balls ?? 0})
                </span>
              </p>
            </div>
            {currentInnings.freeHitNextBall && (
              <span className="rounded-chip bg-floodlight text-broadcast-950 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.05em]">
                FREE HIT
              </span>
            )}
            {powerplayActive && (
              <span className="rounded-chip bg-broadcast-950/88 border-l-2 border-l-chalk px-2 py-0.5 font-mono text-[9px] font-semibold text-chalk-secondary uppercase">
                POWERPLAY
              </span>
            )}
            {currentInnings.dewActive && (
              <span className="rounded-chip bg-broadcast-950/88 border-l-2 border-l-hawkeye-cyan px-2 py-0.5 font-mono text-[9px] font-semibold text-hawkeye-cyan flex items-center gap-1 uppercase">
                <Droplets className="h-2.5 w-2.5" /> DEW • -12% SPIN
              </span>
            )}
          </div>
        )}

        {/* Bottom-right Speed/RPM Gun Flag */}
        {speedGunChip && (
          <div
            data-testid="speed-gun-chip"
            className="pointer-events-none absolute bottom-2.5 right-2.5 z-20 animate-lower-third"
          >
            <div
              className={`broadcast-skew bg-broadcast-950/92 px-3 py-1 border-l-[3px] shadow-panel ${
                speedGunChip.accent === 'RED'
                  ? 'border-l-out-scarlet'
                  : speedGunChip.accent === 'GOLD'
                    ? 'border-l-willow-gold'
                    : 'border-l-hawkeye-cyan'
              }`}
            >
              <span className="font-mono font-bold text-[12px] text-chalk tabular-nums">
                {speedGunChip.value}
              </span>
            </div>
          </div>
        )}

        {/* Phase-specific compact center overlays */}
        {matchState.phase === 'TOSS' && (
          <div
            data-testid="toss-overlay"
            className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#060d12]/72 backdrop-blur-[2px]"
          >
            <div className="w-full max-w-[332px] rounded-panel bg-broadcast-950 border border-willow-gold/70 p-4 text-center shadow-stage space-y-3">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-willow-gold">
                {stadium.name}
              </p>
              <h2 className="font-display font-extrabold text-[28px] uppercase text-chalk leading-none">
                {matchState.tossWinner === localSide ? 'YOU WON THE TOSS' : 'OPPONENT WON TOSS'}
              </h2>
              <p className="font-mono text-[10px] text-chalk-muted uppercase">
                {matchState.config.timeOfDay === 'DYNAMIC_DUSK_TO_NIGHT'
                  ? 'Dew active in 2nd Innings — chasing favors bat!'
                  : `${stadium.pitchType.replace('_', ' ')} surface`}
              </p>
              {matchState.tossWinner === localSide ? (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    id="toss-bat-btn"
                    data-testid="toss-bat-btn"
                    onClick={() => void chooseToss('BAT')}
                    className="btn-detent btn-gold h-12 rounded-control font-display font-extrabold text-[18px] uppercase tracking-[0.06em]"
                  >
                    BAT FIRST
                  </button>
                  <button
                    type="button"
                    id="toss-bowl-btn"
                    data-testid="toss-bowl-btn"
                    onClick={() => void chooseToss('BOWL')}
                    className="btn-detent btn-slate h-12 rounded-control font-display font-extrabold text-[18px] uppercase tracking-[0.06em]"
                  >
                    BOWL FIRST
                  </button>
                </div>
              ) : (
                <p className="font-mono text-[11px] text-chalk-secondary py-2">
                  Waiting for toss decision…
                </p>
              )}
            </div>
          </div>
        )}

        {matchState.phase === 'INNINGS_BREAK' && currentInnings && (
          <div
            data-testid="innings-break-overlay"
            className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#060d12]/78 backdrop-blur-sm"
          >
            <div className="w-full max-w-[348px] rounded-panel bg-broadcast-950 border border-willow-gold p-4 text-center space-y-3 shadow-stage">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-willow-gold">
                INNINGS BREAK
              </p>
              <h2 className="font-display font-extrabold text-[32px] uppercase text-chalk leading-none tabular-nums">
                {getTeamCode(battingTeam.name)} {currentInnings.runs}/{currentInnings.wickets}
              </h2>
              <p className="font-mono text-[12px] text-chalk-secondary tabular-nums">
                TARGET FOR {getTeamCode(bowlingTeam.name)}:{' '}
                <span className="text-willow-gold font-bold">{currentInnings.runs + 1}</span>
              </p>
              <button
                type="button"
                data-testid="start-second-innings-btn"
                onClick={continueAfterInningsBreak}
                className="btn-detent btn-gold w-full h-12 rounded-control font-display font-extrabold text-[18px] tracking-[0.06em] uppercase"
              >
                START 2ND INNINGS
              </button>
            </div>
          </div>
        )}

        {matchState.phase === 'MATCH_OVER' && matchSummary && (
          <div
            data-testid="match-over-overlay"
            className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-[#060d12]/84 backdrop-blur-sm"
          >
            <div className="w-full max-w-[368px] rounded-panel bg-broadcast-950 border border-willow-gold p-4 space-y-3 shadow-stage max-h-full overflow-y-auto scrollbar-thin">
              <div className="text-center">
                <Trophy
                  className={`h-8 w-8 mx-auto mb-1 ${
                    matchSummary.userWon ? 'text-willow-gold' : 'text-chalk-muted'
                  }`}
                />
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-willow-gold">
                  MATCH RESULT
                </p>
                <h2 className="font-display font-extrabold text-[30px] uppercase text-chalk leading-none mt-0.5">
                  {matchSummary.winner === 'TIE'
                    ? 'MATCH TIED'
                    : matchSummary.userWon
                      ? 'VICTORY!'
                      : 'DEFEAT'}
                </h2>
                <p className="font-mono text-[11px] text-chalk-secondary mt-1 tabular-nums">
                  {matchSummary.homeScore} vs {matchSummary.awayScore}
                </p>
              </div>

              {lastRewardBreakdown && (
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="rounded-chip bg-broadcast-900 border border-border-subtle p-2">
                    <p className="font-mono text-[8px] text-chalk-dim">COINS</p>
                    <p className="font-mono font-bold text-[14px] text-willow-gold tabular-nums">
                      +{lastRewardBreakdown.coins}
                    </p>
                  </div>
                  <div className="rounded-chip bg-broadcast-900 border border-border-subtle p-2">
                    <p className="font-mono text-[8px] text-chalk-dim">TROPHIES</p>
                    <p
                      className={`font-mono font-bold text-[14px] tabular-nums ${
                        lastRewardBreakdown.trophiesDelta >= 0
                          ? 'text-umpire-green'
                          : 'text-out-scarlet-text'
                      }`}
                    >
                      {lastRewardBreakdown.trophiesDelta >= 0 ? '+' : ''}
                      {lastRewardBreakdown.trophiesDelta}
                    </p>
                  </div>
                  <div className="rounded-chip bg-broadcast-900 border border-border-subtle p-2">
                    <p className="font-mono text-[8px] text-chalk-dim">TOKENS</p>
                    <p className="font-mono font-bold text-[14px] text-hawkeye-cyan tabular-nums">
                      +{lastRewardBreakdown.willowTokens}
                    </p>
                  </div>
                </div>
              )}

              {latestCrate && (
                <button
                  type="button"
                  id="match-claim-crate-btn"
                  data-testid="match-claim-crate-btn"
                  onClick={() => void claimCrate(latestCrate.crateId)}
                  className="btn-detent w-full h-11 rounded-control bg-willow-gold-muted border border-willow-gold text-willow-gold font-display font-bold text-[16px] uppercase tracking-[0.05em] flex items-center justify-center gap-2"
                >
                  <PackageOpen className="h-4 w-4" />
                  CLAIM {CRATE_META[latestCrate.crateType].label}
                </button>
              )}

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAnalyticsOpen(true)}
                  className="btn-detent btn-slate h-10 rounded-control font-mono text-[9px] font-bold uppercase flex items-center justify-center gap-1"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  STATS
                </button>
                <button
                  type="button"
                  onClick={() => void handleRematch()}
                  className="btn-detent btn-slate h-10 rounded-control font-mono text-[9px] font-bold uppercase flex items-center justify-center gap-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  REMATCH
                </button>
                <button
                  type="button"
                  data-testid="match-over-home-btn"
                  onClick={() => void handleExitHome()}
                  className="btn-detent btn-gold h-10 rounded-control font-mono text-[10px] font-bold uppercase flex items-center justify-center gap-1"
                >
                  <Home className="h-3.5 w-3.5" />
                  HOME
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ZONE C: Bottom ~35% Pro Control Deck */}
      {!passDeviceCurtain?.visible && currentInnings && matchState.phase === 'AWAIT_BOWL' && isUserBowling && (
        <BowlingProDeck
          bowler={bowler}
          bowlerStamina={bowlerStats?.stamina ?? 100}
          ballShine={currentInnings.ballShine}
          overNumber={Math.floor(currentInnings.legalBalls / 6)}
          stadiumId={matchState.config.stadiumId}
          roughPatches={currentInnings.roughPatches}
          strikerStats={strikerStats}
          activeFieldPreset={currentInnings.activeFieldPreset}
          activeFieldCoords={currentInnings.activeFieldCoords}
          submitting={submittingTurn}
          onOpenFieldEditor={() => setFieldEditorOpen(true)}
          onPreviewChange={setPendingBowlPreview}
          externalPitchUpdate={canvasPitchUpdate}
          onSubmitBowl={(bowl: BowlInput) => void submitBowl(bowl)}
        />
      )}

      {!passDeviceCurtain?.visible && currentInnings && matchState.phase === 'AWAIT_BAT' && isUserBatting && (
        <BattingProDeck
          striker={striker}
          confidence={strikerStats?.confidence ?? 35}
          fieldCoords={currentInnings.activeFieldCoords}
          minimalHud={profile.settings.minimalHud}
          onToggleMinimalHud={() =>
            void updateSettings({ minimalHud: !profile.settings.minimalHud })
          }
          submitting={submittingTurn}
          lastFootworkFeedback={latestBall?.footworkMatch ?? null}
          lastTimingGrade={latestBall?.timingGrade ?? null}
          isFreeHit={currentInnings.freeHitNextBall}
          incomingHint={incomingPitchHint}
          timingProgressRef={timingProgressRef}
          externalSwingTrigger={canvasSwingTrigger}
          onSubmitBat={(bat: BatInput) => void submitBat(bat)}
        />
      )}

      {currentInnings && matchState.phase === 'SELECT_BOWLER' && isUserBowling && (
        <section
          data-testid="select-bowler-deck"
          className="shrink-0 bg-broadcast-900 border-t border-broadcast-700 p-3 pb-safe max-h-[260px] overflow-y-auto scrollbar-thin"
        >
          <p className="font-display font-bold text-[14px] tracking-[0.08em] uppercase text-willow-gold mb-2">
            SELECT NEXT BOWLER
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {getAvailableBowlers(matchState).map((bw) => {
              const st = currentInnings.bowlerStats[bw.cardId];
              return (
                <button
                  key={bw.cardId}
                  type="button"
                  data-testid={`pick-bowler-${bw.cardId}`}
                  onClick={() => void selectNewBowler(bw.cardId)}
                  className="btn-detent rounded-control bg-broadcast-800 border border-border-subtle p-2 text-left hover:border-willow-gold"
                >
                  <p className="font-sans text-[12px] font-semibold text-chalk truncate">
                    {bw.shortName}
                  </p>
                  <p className="font-mono text-[9px] text-chalk-muted uppercase tabular-nums">
                    {bw.bowlerStyle.replace('_', ' ')} · {formatOvers(st?.legalBalls ?? 0)} ov · STAM{' '}
                    {Math.round(st?.stamina ?? 100)}%
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {currentInnings && matchState.phase === 'SELECT_BATTER' && isUserBatting && (
        <section
          data-testid="select-batter-deck"
          className="shrink-0 bg-broadcast-900 border-t border-broadcast-700 p-3 pb-safe max-h-[260px] overflow-y-auto scrollbar-thin"
        >
          <p className="font-display font-bold text-[14px] tracking-[0.08em] uppercase text-willow-gold mb-2">
            SEND NEXT BATTER
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {getAvailableBatters(matchState).map((bt) => (
              <button
                key={bt.cardId}
                type="button"
                data-testid={`pick-batter-${bt.cardId}`}
                onClick={() => void selectNewBatter(bt.cardId)}
                className="btn-detent rounded-control bg-broadcast-800 border border-border-subtle p-2 text-left hover:border-willow-gold"
              >
                <p className="font-sans text-[12px] font-semibold text-chalk truncate">
                  {bt.shortName}
                </p>
                <p className="font-mono text-[9px] text-chalk-muted uppercase">
                  {bt.role} · {bt.battingHand}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Waiting state for AI / Online opponent */}
      {((matchState.phase === 'AWAIT_BOWL' && !isUserBowling) ||
        (matchState.phase === 'AWAIT_BAT' && !isUserBatting) ||
        matchState.phase === 'AWAIT_REVEAL' ||
        (matchState.phase === 'SELECT_BOWLER' && !isUserBowling) ||
        (matchState.phase === 'SELECT_BATTER' && !isUserBatting)) && (
        <section className="shrink-0 h-[112px] bg-broadcast-900 border-t border-broadcast-700 px-4 flex flex-col items-center justify-center gap-2 pb-safe">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-hawkeye-cyan" />
            <span className="font-display font-bold text-[18px] tracking-[0.06em] uppercase text-chalk">
              {matchState.phase === 'AWAIT_BOWL'
                ? `${bowler.shortName.toUpperCase()} MARKING RUN-UP…`
                : matchState.phase === 'AWAIT_BAT'
                  ? `WAITING FOR ${striker.shortName.toUpperCase()}…`
                  : matchState.phase === 'AWAIT_REVEAL'
                    ? 'RESOLVING DELIVERY…'
                    : 'UPDATING LINEUP…'}
            </span>
          </div>
          {latestBall?.commentary && (
            <p className="text-[11px] text-chalk-muted text-center line-clamp-2 max-w-[340px]">
              {latestBall.commentary}
            </p>
          )}
        </section>
      )}

      {/* Modals & Overlays */}
      <DrsBroadcastModal
        drsStage={drsStage}
        drsData={drsData}
        pendingPrompt={pendingDrsPrompt}
        localSide={localSide}
        onRequestReview={(ballId) => void requestDrsReview(ballId)}
        onDeclineReview={(ballId) => void declineDrsReview(ballId)}
        onDismissComplete={() => setDrsStage('IDLE')}
      />

      {currentInnings && (
        <FieldEditorModal
          open={fieldEditorOpen}
          stadiumId={matchState.config.stadiumId}
          isPowerplay={powerplayActive}
          strikerHand={striker.battingHand}
          bowlingSide={currentInnings.bowlingSide}
          activePreset={currentInnings.activeFieldPreset}
          activeCoords={currentInnings.activeFieldCoords}
          strikerStats={strikerStats}
          onApplyField={handleApplyField}
          onClose={() => setFieldEditorOpen(false)}
        />
      )}

      <AnalyticsModal
        open={analyticsOpen}
        matchState={matchState}
        onClose={() => setAnalyticsOpen(false)}
      />

      <PassDeviceCurtain
        visible={Boolean(passDeviceCurtain?.visible)}
        nextActorSide={passDeviceCurtain?.nextActorSide ?? 'HOME'}
        role={passDeviceCurtain?.role ?? 'BAT'}
        label={passDeviceCurtain?.label ?? ''}
        teamName={curtainTeamName}
        onReady={() => void confirmDeviceReady()}
      />

      {/* Pause / Match Menu Sheet */}
      {menuOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#060d12]/85">
          <div className="w-full max-w-[320px] rounded-panel bg-broadcast-950 border border-broadcast-600 p-4 space-y-2.5 shadow-stage">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-display font-bold text-[20px] uppercase text-chalk">
                MATCH MENU
              </h3>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="text-chalk-muted hover:text-chalk p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setFieldEditorOpen(true);
              }}
              className="btn-detent btn-slate w-full h-10 rounded-control font-mono text-[11px] font-bold uppercase"
            >
              OPEN FIELD EDITOR
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setAnalyticsOpen(true);
              }}
              className="btn-detent btn-slate w-full h-10 rounded-control font-mono text-[11px] font-bold uppercase"
            >
              SCORECARD & CHARTS
            </button>
            <button
              type="button"
              data-testid="menu-forfeit-btn"
              onClick={() => {
                setMenuOpen(false);
                void forfeitMatch();
              }}
              className="btn-detent btn-danger w-full h-10 rounded-control font-mono text-[11px] font-bold uppercase flex items-center justify-center gap-1.5"
            >
              <Flag className="h-3.5 w-3.5" />
              FORFEIT MATCH
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void handleExitHome();
              }}
              className="btn-detent w-full h-9 rounded-chip font-mono text-[10px] text-chalk-muted hover:text-chalk uppercase"
            >
              EXIT TO HOME
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
