import {
  BOWLER_POPPING_CREASE_Y,
  BOWLER_STUMPS_Y,
  STRIKER_POPPING_CREASE_Y,
  STRIKER_STUMPS_Y,
  getStadiumById,
  getPitchConfig,
  getPresetFieldCoords,
  isPaceBowler,
  type BallEvent,
  type BowlInput,
  type DrsData,
  type DrsStage,
  type InningsState,
  type MatchPlayerSnapshot,
  type MatchState,
  type TimedVec3,
  type Vec3,
} from '@pitchcraft/engine';
import { useEffect, useRef, type PointerEvent, type ReactElement } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  BATTER_DIVE_CLIP,
  BATTER_MILESTONE_CLIP,
  BATTER_SPRINT_CLIP,
  BATTER_STANCE_CLIP,
  BATTER_TRIGGER_CLIP,
  getBatsmanShotClip,
} from './animations/batsmanAnims';
import {
  FIELDER_DIVE_CATCH_CLIP,
  FIELDER_READY_CLIP,
  FIELDER_SPRINT_CLIP,
  FIELDER_THROW_CLIP,
  KEEPER_CROUCH_CLIP,
  KEEPER_STUMP_CLIP,
  UMPIRE_DRS_CLIP,
  UMPIRE_FOUR_CLIP,
  UMPIRE_IDLE_CLIP,
  UMPIRE_NO_BALL_CLIP,
  UMPIRE_OUT_CLIP,
  UMPIRE_SIX_CLIP,
  UMPIRE_WIDE_CLIP,
} from './animations/fielderAnims';
import {
  ClipCrossFader,
  sampleClip,
  type AnimationClip,
} from './animations/keyframeEngine';
import {
  PACER_CELEBRATE_CLIP,
  PACER_FOLLOW_THROUGH_CLIP,
  PACER_FRUSTRATED_CLIP,
  PACER_GATHER_CLIP,
  PACER_IDLE_CLIP,
  PACER_RUNUP_CLIP,
  getPacerDeliveryClip,
} from './animations/pacerAnims';
import {
  SPINNER_APPEAL_CLIP,
  SPINNER_APPROACH_CLIP,
  SPINNER_COIL_CLIP,
  SPINNER_FOLLOW_THROUGH_CLIP,
  SPINNER_IDLE_CLIP,
  getSpinnerDeliveryClip,
} from './animations/spinnerAnims';
import { CameraDirector, type DirectorCameraMode } from './cameraDirector';
import {
  FxSystem,
  getRibbonKindForDelivery,
  renderCricketBall,
  renderHawkEyeOverlay,
  renderPitchTimingRing,
} from './fxRenderer';
import {
  clamp,
  createCameraBasis,
  lerp,
  lerpVec3,
  unprojectToGroundPlane,
  type CameraBasis,
} from './projection';
import {
  getBatTrailColor,
  renderRig,
  transformPoseToWorld,
  type RigAppearance,
  type RigPose,
} from './rig';
import {
  computeLightingState,
  renderStadiumScene,
  renderStumpSet,
} from './stadiumRenderer';

export type CameraMode =
  | 'BOWLER_RUNUP'
  | 'DELIVERY_FOCUS'
  | 'PERFECT_IMPACT'
  | 'OUTFIELD_TRACK'
  | 'WICKET_ZOOM'
  | 'HAWK_EYE_REPLAY'
  | 'STADIUM_SWEEP';

export type BallAnimPhase =
  | 'IDLE'
  | 'RUNUP'
  | 'FLIGHT'
  | 'IMPACT'
  | 'OUTFIELD'
  | 'CELEBRATION'
  | 'DRS_REPLAY';

export interface MatchCanvasProps {
  matchState: MatchState;
  latestBall: BallEvent | null;
  pendingBowlPreview: Partial<BowlInput> | null;
  activeRole: 'BAT' | 'BOWL' | 'SPECTATOR';
  drsStage?: DrsStage;
  drsData?: DrsData | null;
  showPitchTimingRing: boolean;
  minimalHud: boolean;
  timingRingProgress?: number | null;
  timingRingProgressRef?: { current: number | null };
  pitchTargetLabel?: string | null;
  ballPhase?: BallAnimPhase;
  cameraModeOverride?: CameraMode;
  jumbotronText?: string | null;
  onBallAnimationComplete?: (ballId: string) => void;
  onCanvasTap?: (worldX: number, worldY: number) => void;
  /** Optional convenience callback fired when tap/drag lands inside pitch bounds */
  onPitchSelect?: (pitchX: number, pitchY: number) => void;
  className?: string;
}

interface TeamKitPalette {
  primary: string;
  accent: string;
  trousers: string;
  helmet: string;
}

const TEAM_A_KIT: TeamKitPalette = {
  primary: '#153e75',
  accent: '#e0a943',
  trousers: '#102e59',
  helmet: '#102e59',
};

const TEAM_B_KIT: TeamKitPalette = {
  primary: '#b8292f',
  accent: '#f4f7f5',
  trousers: '#1f2933',
  helmet: '#7d1a1f',
};

interface ActivePlaybackState {
  ball: BallEvent;
  elapsedSec: number;
  runupDurationSec: number;
  impactTimeSec: number;
  totalDurationSec: number;
  bounceIndex: number;
  impactIndex: number;
  phase: BallAnimPhase;
  triggeredBounceSfx: boolean;
  triggeredImpactFx: boolean;
  triggeredTimberFx: boolean;
  triggeredCelebrateSfx: boolean;
  footstepTimer: number;
  completedNotified: boolean;
}

function getTeamKit(side: 'HOME' | 'AWAY'): TeamKitPalette {
  return side === 'HOME' ? TEAM_A_KIT : TEAM_B_KIT;
}

function findPlayer(
  players: readonly MatchPlayerSnapshot[],
  id: string
): MatchPlayerSnapshot {
  return players.find((p) => p.cardId === id) ?? players[0];
}

function sampleTrajectoryAt(
  points: readonly TimedVec3[],
  t: number
): { pos: Vec3; idx: number } {
  if (points.length === 0) {
    return { pos: { x: 0, y: 10.06, z: 1.0 }, idx: 0 };
  }
  if (points.length === 1 || t <= points[0].t) {
    return { pos: { x: points[0].x, y: points[0].y, z: points[0].z }, idx: 0 };
  }
  const last = points[points.length - 1];
  if (t >= last.t) {
    return { pos: { x: last.x, y: last.y, z: last.z }, idx: points.length - 1 };
  }
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = b.t - a.t;
      const alpha = span > 1e-5 ? (t - a.t) / span : 0;
      return {
        pos: lerpVec3(a, b, alpha),
        idx: i,
      };
    }
  }
  return { pos: { x: last.x, y: last.y, z: last.z }, idx: points.length - 1 };
}

function analyzeTrajectory(points: readonly TimedVec3[]): {
  bounceTimeSec: number;
  bounceIndex: number;
  impactTimeSec: number;
  impactIndex: number;
  endTimeSec: number;
} {
  if (points.length < 2) {
    return {
      bounceTimeSec: 0.35,
      bounceIndex: 0,
      impactTimeSec: 0.52,
      impactIndex: 0,
      endTimeSec: 1.2,
    };
  }

  let bounceIndex = 0;
  let minZ = Infinity;
  let impactIndex = points.length - 1;
  let foundReturn = false;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (!foundReturn && p.z < minZ) {
      minZ = p.z;
      bounceIndex = i;
    }
    if (i > 2 && p.y <= 1.25 && points[i - 1].y > p.y) {
      impactIndex = i;
    } else if (i > 2 && p.y > points[i - 1].y + 0.02 && !foundReturn) {
      foundReturn = true;
      impactIndex = i - 1;
    }
  }

  const endTimeSec = Math.max(0.65, points[points.length - 1].t);
  return {
    bounceTimeSec: points[bounceIndex].t,
    bounceIndex,
    impactTimeSec: Math.min(endTimeSec, Math.max(0.28, points[impactIndex].t)),
    impactIndex,
    endTimeSec,
  };
}

function formatOversShort(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function computeHeightScale(player: MatchPlayerSnapshot): number {
  const hash = player.jerseyNumber % 7;
  return 0.965 + hash * 0.011;
}

export function MatchCanvas(props: MatchCanvasProps): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef<MatchCanvasProps>(props);
  propsRef.current = props;

  const basisRef = useRef<CameraBasis | null>(null);
  const cameraRef = useRef<CameraDirector>(new CameraDirector('BOWLER_RUNUP'));
  const fxRef = useRef<FxSystem>(new FxSystem());

  const batterFaderRef = useRef<ClipCrossFader>(new ClipCrossFader());
  const bowlerFaderRef = useRef<ClipCrossFader>(new ClipCrossFader());
  const umpireFaderRef = useRef<ClipCrossFader>(new ClipCrossFader());
  const lastBatterPoseRef = useRef<RigPose>(sampleClip(BATTER_STANCE_CLIP, 0));
  const lastBowlerPoseRef = useRef<RigPose>(sampleClip(PACER_IDLE_CLIP, 0));
  const lastUmpirePoseRef = useRef<RigPose>(sampleClip(UMPIRE_IDLE_CLIP, 0));

  const playbackRef = useRef<ActivePlaybackState | null>(null);
  const lastBallIdRef = useRef<string | null>(null);
  const isPointerDownRef = useRef(false);

  // Trigger ball playback whenever a new latestBall arrives
  useEffect(() => {
    const ball = props.latestBall;
    if (!ball) {
      lastBallIdRef.current = null;
      return;
    }
    if (ball.ballId === lastBallIdRef.current) return;
    lastBallIdRef.current = ball.ballId;

    const innings =
      props.matchState.innings[props.matchState.currentInningsIndex] ??
      props.matchState.innings[0];
    if (!innings) return;
    const bowlingTeam =
      innings.bowlingSide === 'HOME'
        ? props.matchState.config.homeTeam
        : props.matchState.config.awayTeam;
    const bowler = findPlayer(bowlingTeam.players, ball.bowlerId);
    const isPacer = isPaceBowler(bowler.bowlerStyle);
    const timing = analyzeTrajectory(ball.trajectoryPoints);
    const runupDurationSec = isPacer ? 0.88 : 0.72;
    const celebrateHoldSec =
      ball.isBoundarySix || ball.isBoundaryFour || ball.dismissal ? 1.4 : 0.6;
    const flightDurationSec = Math.max(0.65, timing.endTimeSec);

    fxRef.current.resetStumps();
    fxRef.current.clearTrails();

    playbackRef.current = {
      ball,
      elapsedSec: 0,
      runupDurationSec,
      impactTimeSec: timing.impactTimeSec,
      totalDurationSec: runupDurationSec + flightDurationSec + celebrateHoldSec,
      bounceIndex: timing.bounceIndex,
      impactIndex: timing.impactIndex,
      phase: 'RUNUP',
      triggeredBounceSfx: false,
      triggeredImpactFx: false,
      triggeredTimberFx: false,
      triggeredCelebrateSfx: false,
      footstepTimer: 0,
      completedNotified: false,
    };
  }, [props.latestBall, props.matchState]);

  // Reset stumps cleanly when entering a new ball phase (DRS finished or ball cleared)
  useEffect(() => {
    if (props.ballPhase === 'IDLE') {
      fxRef.current.resetStumps();
      fxRef.current.clearTrails();
    }
  }, [props.ballPhase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTimestamp = performance.now();
    let timeSec = 0;
    let cssWidth = Math.max(1, canvas.clientWidth || 390);
    let cssHeight = Math.max(1, canvas.clientHeight || 464);

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      cssWidth = Math.max(1, Math.round(rect.width || 390));
      cssHeight = Math.max(1, Math.round(rect.height || 464));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(cssWidth * dpr);
      const targetH = Math.round(cssHeight * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const renderFrame = (now: number): void => {
      rafId = requestAnimationFrame(renderFrame);
      const rawDt = (now - lastTimestamp) / 1000;
      lastTimestamp = now;
      const dt = clamp(rawDt, 0.001, 0.05);
      timeSec += dt;

      const p = propsRef.current;
      const { matchState } = p;
      const realInnings =
        matchState.innings[matchState.currentInningsIndex] ??
        matchState.innings[0];
      const isTossPreview = !realInnings;
      const innings: InningsState = realInnings ?? {
        inningsNumber: 1,
        isSuperOver: matchState.config.format === 'SUPER_OVER',
        battingSide: 'HOME',
        bowlingSide: 'AWAY',
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        maxBalls: 6,
        maxWickets: 2,
        targetRuns: null,
        ballShine: 100,
        dewActive: false,
        drsReviewsRemainingBatting: 0,
        drsReviewsRemainingBowling: 0,
        strikerId: matchState.config.homeTeam.players[0]!.cardId,
        nonStrikerId: matchState.config.homeTeam.players[1]!.cardId,
        currentBowlerId: matchState.config.awayTeam.players[0]!.cardId,
        previousBowlerId: null,
        freeHitNextBall: false,
        activeFieldPreset: 'BALANCED',
        activeFieldCoords: [...getPresetFieldCoords('BALANCED', 'RHB')],
        batterStats: {},
        bowlerStats: {},
        roughPatches: [],
        balls: [],
        overRunsHistory: [],
        overWicketsHistory: [],
        fallOfWickets: [],
        extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
        ended: false,
      };

      const stadium = getStadiumById(matchState.config.stadiumId);
      const pitch = getPitchConfig(matchState.config.pitchType);
      const battingTeam =
        innings.battingSide === 'HOME'
          ? matchState.config.homeTeam
          : matchState.config.awayTeam;
      const bowlingTeam =
        innings.bowlingSide === 'HOME'
          ? matchState.config.homeTeam
          : matchState.config.awayTeam;

      const battingKit = getTeamKit(innings.battingSide);
      const bowlingKit = getTeamKit(innings.bowlingSide);

      const activePb = playbackRef.current;
      const striker = findPlayer(
        battingTeam.players,
        activePb ? activePb.ball.batterId : innings.strikerId
      );
      const nonStriker = findPlayer(battingTeam.players, innings.nonStrikerId);
      const bowler = findPlayer(
        bowlingTeam.players,
        activePb ? activePb.ball.bowlerId : innings.currentBowlerId
      );
      const keeper =
        bowlingTeam.players.find((pl) => pl.isWicketKeeper) ?? bowlingTeam.players[0];

      const isPacer = isPaceBowler(bowler.bowlerStyle);
      const isStrikerLhb = striker.battingHand === 'LHB';
      const isBowlerLeftArm = bowler.bowlingArm === 'LEFT';
      const fx = fxRef.current;
      const camera = cameraRef.current;

      // Hit-stop freezes simulation ticks while keeping crisp frame rendered!
      const inHitStop = camera.consumeHitStop(dt);
      const simDt = inHitStop ? 0 : dt;

      // Dynamic match progression 0..1 for DAY -> DUSK -> NIGHT lighting
      const innProgress = innings.maxBalls > 0 ? clamp(innings.legalBalls / innings.maxBalls, 0, 1) : 0;
      const matchProgress =
        matchState.currentInningsIndex === 0
          ? innProgress * 0.45
          : 0.62 + innProgress * 0.38;
      const lighting = computeLightingState(matchState.config.timeOfDay, matchProgress);

      // ── Advance active ball playback state machine ────────────────────────
      const pb = playbackRef.current;
      const drsActive = Boolean(p.drsStage && p.drsStage !== 'IDLE' && p.drsStage !== 'PROMPT');
      let activePhase: BallAnimPhase = p.ballPhase ?? 'IDLE';
      let bowlerWorldPos: Vec3 = { x: isBowlerLeftArm ? -0.78 : 0.78, y: isPacer ? 26.5 : 23.0, z: 0 };
      let strikerWorldPos: Vec3 = { x: isStrikerLhb ? 0.24 : -0.24, y: STRIKER_POPPING_CREASE_Y + 0.12, z: 0 };
      let nonStrikerWorldPos: Vec3 = { x: isStrikerLhb ? -1.15 : 1.15, y: BOWLER_POPPING_CREASE_Y - 0.1, z: 0 };
      let keeperWorldPos: Vec3 = { x: 0, y: isPacer ? -6.8 : -2.6, z: 0 };
      let ballWorldPos: Vec3 | null = null;
      let focusWorld: Vec3 | null = null;
      let desiredCameraMode: DirectorCameraMode = isTossPreview
        ? 'STADIUM_SWEEP'
        : p.activeRole === 'BAT'
          ? 'DELIVERY_FOCUS'
          : 'BOWLER_RUNUP';

      let bowlerClip: AnimationClip = isPacer ? PACER_IDLE_CLIP : SPINNER_IDLE_CLIP;
      let bowlerClipT = (timeSec / bowlerClip.durationSec) % 1;
      let strikerClip: AnimationClip = BATTER_STANCE_CLIP;
      let strikerClipT = (timeSec / strikerClip.durationSec) % 1;
      let umpireClip: AnimationClip = UMPIRE_IDLE_CLIP;
      let umpireClipT = (timeSec / umpireClip.durationSec) % 1;
      let keeperClip: AnimationClip = KEEPER_CROUCH_CLIP;
      let keeperClipT = (timeSec / keeperClip.durationSec) % 1;
      let holdingBall = true;
      let crowdExcitement = isTossPreview ? 0.25 : 0.08;
      let ringProgress: number | null = p.timingRingProgressRef?.current ?? p.timingRingProgress ?? null;
      let showRing = !isTossPreview && p.showPitchTimingRing && Boolean(p.pendingBowlPreview?.pitchY !== undefined);
      let ringX = p.pendingBowlPreview?.pitchX ?? 0;
      let ringY = p.pendingBowlPreview?.pitchY ?? 5.5;
      let ringLabel: string | null | undefined = p.pitchTargetLabel ?? null;
      let isTargetPreview = p.activeRole === 'BOWL';
      let jumbotronHeadline = isTossPreview ? 'COIN TOSS' : `${innings.runs}/${innings.wickets}`;
      let jumbotronSubline = isTossPreview
        ? stadium.city.toUpperCase()
        : `OV ${formatOversShort(innings.legalBalls)}${innings.targetRuns ? ` • TGT ${innings.targetRuns}` : innings.freeHitNextBall ? ' • FREE HIT' : ''}`;
      let jumbotronAccent: string | undefined = isTossPreview ? '#e0a943' : undefined;

      if (pb && !drsActive) {
        pb.elapsedSec += simDt;
        const { ball } = pb;
        const tAfterRunup = pb.elapsedSec - pb.runupDurationSec;
        const trajEnd = Math.max(0.65, ball.trajectoryPoints[ball.trajectoryPoints.length - 1]?.t ?? 1.2);
        const startY = isPacer ? 26.5 : 23.0;
        const releaseY = BOWLER_POPPING_CREASE_Y + 0.12;

        if (pb.elapsedSec < pb.runupDurationSec) {
          // 1. RUNUP & GATHER
          pb.phase = 'RUNUP';
          activePhase = 'RUNUP';
          const ru = clamp(pb.elapsedSec / pb.runupDurationSec, 0, 1);
          bowlerWorldPos.y = lerp(startY, releaseY, ru);
          desiredCameraMode = p.activeRole === 'BAT' ? 'DELIVERY_FOCUS' : 'BOWLER_RUNUP';

          if (ru < 0.72) {
            bowlerClip = isPacer ? PACER_RUNUP_CLIP : SPINNER_APPROACH_CLIP;
            bowlerClipT = (ru * 3.4) % 1;
            strikerClip = ru > 0.45 ? BATTER_TRIGGER_CLIP : BATTER_STANCE_CLIP;
            strikerClipT = ru > 0.45 ? clamp((ru - 0.45) / 0.35, 0, 1) : (timeSec / BATTER_STANCE_CLIP.durationSec) % 1;
            // Rhythmic turf dust & boot crunch
            pb.footstepTimer += simDt;
            if (pb.footstepTimer >= (isPacer ? 0.18 : 0.24)) {
              pb.footstepTimer = 0;
              fx.spawnTurfDust({ x: bowlerWorldPos.x, y: bowlerWorldPos.y, z: 0 }, isPacer ? 4 : 2, pitch.stripColorHex, false);
              soundEngine.playFootstep(isPacer ? 0.58 : 0.32);
            }
          } else {
            bowlerClip = isPacer ? PACER_GATHER_CLIP : SPINNER_COIL_CLIP;
            bowlerClipT = clamp((ru - 0.72) / 0.28, 0, 1);
            strikerClip = BATTER_TRIGGER_CLIP;
            strikerClipT = 1;
          }

          if (p.showPitchTimingRing) {
            showRing = true;
            ringX = ball.bowl.pitchX;
            ringY = ball.bowl.pitchY;
            ringProgress = clamp(ru * 0.35, 0, 0.35);
            isTargetPreview = false;
          }
        } else if (tAfterRunup < pb.impactTimeSec) {
          // 2. DELIVERY RELEASE & BALL FLIGHT TO BAT
          pb.phase = 'FLIGHT';
          activePhase = 'FLIGHT';
          holdingBall = false;
          desiredCameraMode = 'DELIVERY_FOCUS';

          const relClip = isPacer
            ? getPacerDeliveryClip(ball.bowl.deliveryType)
            : getSpinnerDeliveryClip(ball.bowl.deliveryType);
          const relFrac = clamp(tAfterRunup / Math.max(0.28, pb.impactTimeSec), 0, 1);
          bowlerClip = relClip;
          bowlerClipT = relFrac;
          bowlerWorldPos.y = releaseY - relFrac * 1.1;

          const sample = sampleTrajectoryAt(ball.trajectoryPoints, tAfterRunup);
          ballWorldPos = sample.pos;
          focusWorld = sample.pos;

          // Record aerodynamic ribbon trail
          fx.pushBallPoint(
            ballWorldPos,
            getRibbonKindForDelivery({
              deliveryType: ball.bowl.deliveryType,
              reverseSwingActive: ball.bowl.deliveryType === 'REVERSE_SWING',
              isSpinner: !isPacer,
              ballShine: innings.ballShine,
            })
          );

          // Pitch-bounce timing ring contracts toward ball arrival!
          const bounceT = Math.max(0.15, ball.trajectoryPoints[pb.bounceIndex]?.t ?? pb.impactTimeSec * 0.65);
          if (p.showPitchTimingRing && tAfterRunup <= bounceT + 0.08) {
            showRing = true;
            ringX = ball.bowl.pitchX;
            ringY = ball.bowl.pitchY;
            ringProgress = clamp(0.35 + (tAfterRunup / bounceT) * 0.65, 0, 1);
            isTargetPreview = false;
          } else {
            showRing = false;
          }

          // Pitch bounce SFX + dew/dust splash
          if (!pb.triggeredBounceSfx && tAfterRunup >= bounceT) {
            pb.triggeredBounceSfx = true;
            fx.spawnTurfDust(
              { x: ball.bowl.pitchX, y: ball.bowl.pitchY, z: 0 },
              innings.dewActive ? 7 : 6,
              pitch.stripColorHex,
              innings.dewActive
            );
            soundEngine.playBounce(innings.dewActive ? 'TURF' : stadium.id === 'CHENNAI_FORTRESS' ? 'ROUGH' : 'TURF');
          }

          // Batter initiates shot backlift slightly before arrival
          const shotStart = Math.max(0, pb.impactTimeSec - 0.22);
          if (tAfterRunup >= shotStart) {
            strikerClip = getBatsmanShotClip(ball.shotAnimStyle);
            strikerClipT = clamp(((tAfterRunup - shotStart) / 0.22) * 0.5, 0, 0.5);
          } else {
            strikerClip = BATTER_TRIGGER_CLIP;
            strikerClipT = 1;
          }
        } else if (tAfterRunup < trajEnd) {
          // 3. IMPACT & OUTFIELD BALL TRACKING
          holdingBall = false;
          showRing = false;
          const postT = tAfterRunup - pb.impactTimeSec;
          const isBowledOrStumped =
            ball.dismissal?.type === 'BOWLED' || ball.dismissal?.type === 'STUMPED';
          const isPerfectSix = ball.isBoundarySix && ball.timingGrade === 'PERFECT';
          const isSpecialShot =
            ball.shotAnimStyle === 'HELICOPTER_SHOT' ||
            ball.shotAnimStyle === 'DILSCOOP_RAMP' ||
            ball.shotAnimStyle === 'REVERSE_SWEEP' ||
            ball.shotAnimStyle === 'UPPER_CUT';

          // One-shot impact SFX, sparks, hit-stop, camera shake!
          if (!pb.triggeredImpactFx) {
            pb.triggeredImpactFx = true;
            const impactPos = ball.trajectoryPoints[pb.impactIndex] ?? { x: 0, y: 0.2, z: 0.9 };

            if (isBowledOrStumped && !pb.triggeredTimberFx) {
              pb.triggeredTimberFx = true;
              fx.triggerTimberExplosion(STRIKER_STUMPS_Y, ball.speedKph / 3.6, ball.bowl.pitchX * 0.12, battingKit.primary);
              camera.triggerHitStop(45);
              camera.triggerShake(6.5, 260, 28);
              soundEngine.playTimber();
            } else if (ball.shotAnimStyle === 'THICK_EDGE' || ball.drs?.edgeDetected) {
              fx.spawnBatImpactSparks(impactPos, 'LIGHT');
              camera.triggerHitStop(20);
              camera.triggerShake(2.5, 110, 20);
              soundEngine.playSnick();
            } else if (ball.shotAnimStyle === 'PLAY_AND_MISS') {
              if (ball.dismissal?.type === 'LBW') {
                soundEngine.playPadImpact();
                soundEngine.playAppeal();
              } else {
                soundEngine.playBatCrack(0.3, 'MISSED');
              }
            } else if (isPerfectSix) {
              fx.spawnBatImpactSparks(impactPos, 'HEAVY');
              camera.triggerHitStop(60); // Canonical 60ms hit-stop!
              camera.triggerShake(7.0, 280, 26);
              soundEngine.playBatCrack(1.15, 'PERFECT');
            } else if (isSpecialShot) {
              fx.spawnBatImpactSparks(impactPos, 'SPECIAL');
              camera.triggerHitStop(50);
              camera.triggerShake(5.5, 220, 24);
              soundEngine.playBatCrack(1.0, ball.timingGrade);
            } else if (ball.isBoundaryFour) {
              fx.spawnBatImpactSparks(impactPos, 'MEDIUM');
              camera.triggerHitStop(28);
              camera.triggerShake(3.0, 140, 22);
              soundEngine.playBatCrack(0.95, ball.timingGrade);
            } else {
              const isDef = ball.shotAnimStyle === 'FORWARD_DEFENSE';
              fx.spawnBatImpactSparks(impactPos, isDef ? 'LIGHT' : 'MEDIUM');
              soundEngine.playBatCrack(isDef ? 0.35 : 0.72, ball.timingGrade);
            }
          }

          if (postT < 0.24) {
            pb.phase = 'IMPACT';
            activePhase = 'IMPACT';
            desiredCameraMode = isBowledOrStumped
              ? 'WICKET_ZOOM'
              : ball.isBoundarySix || isSpecialShot || ball.timingGrade === 'PERFECT'
                ? 'PERFECT_IMPACT'
                : 'DELIVERY_FOCUS';
          } else {
            pb.phase = 'OUTFIELD';
            activePhase = 'OUTFIELD';
            desiredCameraMode = isBowledOrStumped ? 'WICKET_ZOOM' : 'OUTFIELD_TRACK';
          }

          // Advance striker shot follow-through -> running -> dive slide
          const shotClip = getBatsmanShotClip(ball.shotAnimStyle);
          if (postT < 0.36) {
            strikerClip = shotClip;
            strikerClipT = clamp(0.5 + (postT / 0.36) * 0.5, 0.5, 1.0);
          } else if (ball.bat.triggerDive && (ball.runsOffBat >= 1 || ball.dismissal?.type === 'RUN_OUT')) {
            strikerClip = BATTER_DIVE_CLIP;
            strikerClipT = clamp((postT - 0.36) / 0.52, 0, 1);
            strikerWorldPos.y = lerp(0.5, 15.5, clamp((postT - 0.36) / 0.55, 0, 1));
            fx.spawnTurfDust({ x: strikerWorldPos.x, y: strikerWorldPos.y, z: 0 }, 1, pitch.stripColorHex, false);
          } else if (ball.runsOffBat >= 1 && !ball.isBoundaryFour && !ball.isBoundarySix) {
            strikerClip = BATTER_SPRINT_CLIP;
            strikerClipT = (postT * 2.2) % 1;
            const runFrac = clamp((postT - 0.36) / Math.max(0.4, trajEnd - pb.impactTimeSec), 0, 1);
            strikerWorldPos.y = lerp(0.2, BOWLER_POPPING_CREASE_Y - 0.4, runFrac);
            nonStrikerWorldPos.y = lerp(BOWLER_POPPING_CREASE_Y - 0.4, 0.2, runFrac);
          } else {
            strikerClip = shotClip;
            strikerClipT = 1;
          }

          // Bowler follow-through
          bowlerClip = isPacer ? PACER_FOLLOW_THROUGH_CLIP : SPINNER_FOLLOW_THROUGH_CLIP;
          bowlerClipT = clamp(postT / 0.6, 0, 1);
          bowlerWorldPos.y = releaseY - 1.1 - clamp(postT * 2.4, 0, 2.2);

          // Sample ball & ribbon
          const sample = sampleTrajectoryAt(ball.trajectoryPoints, tAfterRunup);
          ballWorldPos = sample.pos;
          focusWorld = isBowledOrStumped ? { x: 0, y: STRIKER_STUMPS_Y, z: 0.5 } : sample.pos;
          fx.pushBallPoint(ballWorldPos, 'HIT');
          crowdExcitement = ball.isBoundarySix ? 0.9 : ball.isBoundaryFour ? 0.6 : ball.dismissal ? 0.85 : 0.16;

          if (ball.dismissal?.type === 'STUMPED') {
            keeperClip = KEEPER_STUMP_CLIP;
            keeperClipT = clamp(postT / 0.45, 0, 1);
          }
        } else {
          // 4. CELEBRATION & JUMBOTRON EVENT
          pb.phase = 'CELEBRATION';
          activePhase = 'CELEBRATION';
          holdingBall = false;
          showRing = false;

          const celT = (tAfterRunup - trajEnd) / Math.max(0.5, pb.totalDurationSec - pb.runupDurationSec - trajEnd);
          const batterStats = innings.batterStats[ball.batterId];
          const isFifty = Boolean(batterStats && batterStats.runs >= 50 && batterStats.runs - ball.runsOffBat < 50);
          const isHundred = Boolean(batterStats && batterStats.runs >= 100 && batterStats.runs - ball.runsOffBat < 100);

          if (!pb.triggeredCelebrateSfx) {
            pb.triggeredCelebrateSfx = true;
            if (isHundred || isFifty) {
              soundEngine.playCrowdCheer('MILESTONE');
            } else if (ball.isBoundarySix) {
              soundEngine.playCrowdCheer('SIX');
              if (stadium.id === 'WORLD_XI_DOME') {
                fx.spawnBoundaryPyro({ x: -16, y: -12, z: 0 }, '#f5b942');
                fx.spawnBoundaryPyro({ x: 16, y: -12, z: 0 }, '#e0a943');
              }
            } else if (ball.isBoundaryFour) {
              soundEngine.playCrowdCheer('FOUR');
            } else if (ball.dismissal) {
              soundEngine.playCrowdCheer('WICKET');
              if (stadium.id === 'WORLD_XI_DOME') {
                fx.spawnBoundaryPyro({ x: 0, y: -10, z: 0 }, '#c93832');
              }
            } else if (ball.drs?.reviewable && !ball.dismissal) {
              soundEngine.playAppeal();
            }
          }

          if (ball.dismissal) {
            bowlerClip = isPacer ? PACER_CELEBRATE_CLIP : SPINNER_APPEAL_CLIP;
            bowlerClipT = (celT * 1.4) % 1;
            umpireClip = UMPIRE_OUT_CLIP;
            umpireClipT = clamp(celT * 1.4, 0, 1);
            crowdExcitement = 1.0;
            desiredCameraMode = ball.dismissal.type === 'BOWLED' ? 'WICKET_ZOOM' : 'CELEBRATION';
            focusWorld = ball.dismissal.type === 'BOWLED' ? { x: 0, y: STRIKER_STUMPS_Y, z: 0.6 } : bowlerWorldPos;
            jumbotronHeadline = 'OUT!';
            jumbotronSubline = ball.dismissal.type.replace('_', ' ');
            jumbotronAccent = '#e03e36';
          } else if (ball.isBoundarySix) {
            bowlerClip = PACER_FRUSTRATED_CLIP;
            bowlerClipT = clamp(celT, 0, 1);
            umpireClip = UMPIRE_SIX_CLIP;
            umpireClipT = clamp(celT * 1.4, 0, 1);
            strikerClip = isHundred || isFifty ? BATTER_MILESTONE_CLIP : getBatsmanShotClip(ball.shotAnimStyle);
            strikerClipT = isHundred || isFifty ? (celT * 1.2) % 1 : 1;
            crowdExcitement = 1.0;
            desiredCameraMode = 'CELEBRATION';
            focusWorld = strikerWorldPos;
            jumbotronHeadline = isHundred ? '100* CENTURY!' : isFifty ? '50* FIFTY!' : '6! MAXIMUM';
            jumbotronSubline = `${Math.round(Math.hypot(ball.landingPoint.x, ball.landingPoint.y))}M CLEAN HIT`;
            jumbotronAccent = '#e0a943';
          } else if (ball.isBoundaryFour) {
            umpireClip = UMPIRE_FOUR_CLIP;
            umpireClipT = (celT * 1.6) % 1;
            strikerClip = isHundred || isFifty ? BATTER_MILESTONE_CLIP : getBatsmanShotClip(ball.shotAnimStyle);
            strikerClipT = isHundred || isFifty ? (celT * 1.2) % 1 : 1;
            crowdExcitement = 0.72;
            desiredCameraMode = 'STADIUM_SWEEP';
            jumbotronHeadline = isHundred ? '100* CENTURY!' : isFifty ? '50* FIFTY!' : '4! BOUNDARY';
            jumbotronSubline = `${ball.timingGrade} TIMING`;
            jumbotronAccent = '#22b561';
          } else if (ball.isWide) {
            umpireClip = UMPIRE_WIDE_CLIP;
            umpireClipT = clamp(celT * 1.5, 0, 1);
            jumbotronHeadline = 'WIDE BALL';
            jumbotronSubline = '+1 EXTRA';
            jumbotronAccent = '#f5b942';
          } else if (ball.isNoBall) {
            umpireClip = UMPIRE_NO_BALL_CLIP;
            umpireClipT = clamp(celT * 1.5, 0, 1);
            jumbotronHeadline = 'NO BALL';
            jumbotronSubline = 'FREE HIT NEXT';
            jumbotronAccent = '#e03e36';
          } else if (isHundred || isFifty) {
            strikerClip = BATTER_MILESTONE_CLIP;
            strikerClipT = (celT * 1.2) % 1;
            crowdExcitement = 0.9;
            jumbotronHeadline = isHundred ? '100*!' : '50*!';
            jumbotronSubline = striker.shortName.toUpperCase();
            jumbotronAccent = '#e0a943';
          } else if (ball.drs?.reviewable) {
            bowlerClip = SPINNER_APPEAL_CLIP;
            bowlerClipT = clamp(celT, 0, 1);
          }

          if (pb.elapsedSec >= pb.totalDurationSec && !pb.completedNotified) {
            pb.completedNotified = true;
            playbackRef.current = null;
            p.onBallAnimationComplete?.(ball.ballId);
          }
        }
      }

      // DRS broadcast mode overrides camera, umpire T-signal & Jumbotron!
      if (drsActive) {
        activePhase = 'DRS_REPLAY';
        desiredCameraMode = 'HAWK_EYE_REPLAY';
        umpireClip = UMPIRE_DRS_CLIP;
        umpireClipT = 0.85;
        if (p.drsStage === 'VERDICT' && p.drsData) {
          jumbotronHeadline = p.drsData.finalDecision === 'OUT' ? 'DRS: OUT' : 'DRS: NOT OUT';
          jumbotronSubline = p.drsData.reviewRetained ? 'REVIEW RETAINED' : 'REVIEW LOST';
          jumbotronAccent = p.drsData.finalDecision === 'OUT' ? '#e03e36' : '#22b561';
        } else {
          jumbotronHeadline = 'DRS: PENDING';
          jumbotronSubline =
            p.drsStage === 'NO_BALL'
              ? 'FRONT-FOOT CHECK'
              : p.drsStage === 'ULTRA_EDGE'
                ? 'ULTRAEDGE SNICKO'
                : '3D BALL TRACKING';
          jumbotronAccent = '#38bdf8';
        }
      } else if (p.jumbotronText) {
        jumbotronHeadline = p.jumbotronText;
      }

      // Apply camera mode override when supplied
      const finalCameraMode: DirectorCameraMode = p.cameraModeOverride ?? desiredCameraMode;

      // Update spring-damped broadcast camera + FX physics
      const pose = camera.update({
        mode: finalCameraMode,
        dt,
        timeSec,
        focusWorld,
        strikerHand: striker.battingHand,
        reducedMotion,
        bowlerY: bowlerWorldPos.y,
      });
      const basis = createCameraBasis(pose, cssWidth, cssHeight);
      basisRef.current = basis;

      fx.update(simDt);

      // ── 1. Clear & Render Stadium World ───────────────────────────────────
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      renderStadiumScene(ctx, {
        stadium,
        pitch,
        lighting,
        basis,
        timeSec,
        roughPatches: innings.roughPatches,
        dewActive: innings.dewActive,
        crowdExcitement,
        jumbotronHeadline,
        jumbotronSubline,
        jumbotronAccent,
      });

      // ── 2. Ground-Level FX (Impact Rings + 3D Pitch-Bounce Timing Ring) ──
      fx.renderGroundEffects(ctx, basis);
      if (showRing) {
        renderPitchTimingRing(ctx, basis, ringX, ringY, ringProgress, isTargetPreview, ringLabel);
      }

      // ── 3. Intact Stumps (Bowler always; Striker if not exploded!) ───────
      renderStumpSet(ctx, basis, BOWLER_STUMPS_Y, bowlingKit.primary);
      if (!fx.isStumpsBroken()) {
        renderStumpSet(ctx, basis, STRIKER_STUMPS_Y, battingKit.primary);
      }

      // ── 4. Assemble All Players Sorted Back-to-Front by Camera Depth ─────
      interface ActorEntry {
        depth: number;
        draw: () => void;
      }
      const actors: ActorEntry[] = [];

      const pushActor = (
        worldPos: Vec3,
        facingRad: number,
        clip: AnimationClip,
        t: number,
        mirror: boolean,
        appearance: RigAppearance,
        fader?: ClipCrossFader,
        lastPoseRef?: { current: RigPose },
        onAfter?: (worldPose: RigPose) => void
      ): void => {
        const sampled = sampleClip(clip, t, mirror);
        let finalPose = sampled;
        if (fader && lastPoseRef) {
          fader.transitionTo(lastPoseRef.current, clip.name);
          finalPose = fader.apply(sampled, simDt);
          lastPoseRef.current = finalPose;
        }
        const wp = transformPoseToWorld(
          finalPose,
          worldPos,
          facingRad,
          appearance.heightScale ?? 1
        );
        const depth = Math.hypot(worldPos.x - basis.pos.x, worldPos.y - basis.pos.y);
        actors.push({
          depth,
          draw: () => {
            renderRig(ctx, wp, basis, appearance, lighting);
            onAfter?.(wp);
          },
        });
      };

      // Striker
      const batTier = battingTeam.equippedBatId;
      const batLevel = battingTeam.equippedBatLevel;
      const isSpecialOrLv10 =
        batLevel >= 10 ||
        Boolean(
          pb?.ball.shotAnimStyle === 'HELICOPTER_SHOT' ||
            pb?.ball.shotAnimStyle === 'DILSCOOP_RAMP' ||
            pb?.ball.shotAnimStyle === 'REVERSE_SWEEP' ||
            pb?.ball.shotAnimStyle === 'UPPER_CUT'
        );

      pushActor(
        strikerWorldPos,
        0,
        strikerClip,
        strikerClipT,
        isStrikerLhb,
        {
          role: 'BATTER',
          kitPrimary: battingKit.primary,
          kitAccent: battingKit.accent,
          trousersColor: battingKit.trousers,
          helmetColor: battingKit.helmet,
          skinToneHex: striker.skinToneHex,
          jerseyNumber: striker.jerseyNumber,
          heightScale: computeHeightScale(striker),
          hasHelmet: strikerClip.name !== 'BATTER_MILESTONE',
          hasPads: true,
          hasGloves: true,
          showBat: true,
          batTierId: batTier,
          batLevel,
          padDustLevel: clamp(innings.legalBalls / 120, 0.08, 0.72),
          isMirrored: isStrikerLhb,
        },
        batterFaderRef.current,
        lastBatterPoseRef,
        (wp) => {
          if (activePhase === 'IMPACT' || activePhase === 'FLIGHT') {
            fx.pushBatSmear(wp.batGrip, wp.batTip);
          }
        }
      );

      // Non-striker (at bowler end)
      pushActor(
        nonStrikerWorldPos,
        Math.PI,
        activePhase === 'OUTFIELD' && pb && pb.ball.runsOffBat >= 1 && !pb.ball.isBoundaryFour && !pb.ball.isBoundarySix
          ? BATTER_SPRINT_CLIP
          : BATTER_STANCE_CLIP,
        (timeSec * 0.9) % 1,
        nonStriker.battingHand === 'LHB',
        {
          role: 'BATTER',
          kitPrimary: battingKit.primary,
          kitAccent: battingKit.accent,
          trousersColor: battingKit.trousers,
          helmetColor: battingKit.helmet,
          skinToneHex: nonStriker.skinToneHex,
          jerseyNumber: nonStriker.jerseyNumber,
          heightScale: computeHeightScale(nonStriker),
          hasHelmet: true,
          hasPads: true,
          hasGloves: true,
          showBat: true,
          batTierId: batTier,
          batLevel,
          isMirrored: nonStriker.battingHand === 'LHB',
          showBackNumber: true,
        }
      );

      // Bowler
      pushActor(
        bowlerWorldPos,
        Math.PI,
        bowlerClip,
        bowlerClipT,
        isBowlerLeftArm,
        {
          role: 'BOWLER',
          kitPrimary: bowlingKit.primary,
          kitAccent: bowlingKit.accent,
          trousersColor: bowlingKit.trousers,
          skinToneHex: bowler.skinToneHex,
          jerseyNumber: bowler.jerseyNumber,
          heightScale: computeHeightScale(bowler),
          hasHeadband: isPacer,
          hasCap: !isPacer,
          holdingBall,
          isMirrored: isBowlerLeftArm,
          showBackNumber: true,
        },
        bowlerFaderRef.current,
        lastBowlerPoseRef,
        (wp) => {
          if (activePhase === 'FLIGHT' && isPacer && pb && pb.elapsedSec - pb.runupDurationSec < 0.16) {
            fx.pushArmBlur(
              isBowlerLeftArm ? wp.lShoulder : wp.rShoulder,
              isBowlerLeftArm ? wp.lElbow : wp.rElbow,
              isBowlerLeftArm ? wp.lWrist : wp.rWrist
            );
          }
        }
      );

      // Wicketkeeper
      pushActor(
        keeperWorldPos,
        0,
        keeperClip,
        keeperClipT,
        false,
        {
          role: 'KEEPER',
          kitPrimary: bowlingKit.primary,
          kitAccent: bowlingKit.accent,
          trousersColor: bowlingKit.trousers,
          helmetColor: '#0a151c',
          skinToneHex: keeper.skinToneHex,
          jerseyNumber: keeper.jerseyNumber,
          heightScale: computeHeightScale(keeper),
          hasHelmet: !isPacer,
          hasCap: isPacer,
          hasPads: true,
          hasGloves: true,
        }
      );

      // Standing Umpire (behind bowler end stumps)
      pushActor(
        { x: 0.18, y: BOWLER_STUMPS_Y + 1.65, z: 0 },
        Math.PI,
        umpireClip,
        umpireClipT,
        false,
        {
          role: 'UMPIRE',
          kitPrimary: '#1c2630',
          kitAccent: '#e0a943',
          trousersColor: '#d6d2c4',
          skinToneHex: '#c4865a',
          heightScale: 1.0,
        },
        umpireFaderRef.current,
        lastUmpirePoseRef
      );

      // 9 Outfielders positioned at real world coordinates from innings.activeFieldCoords
      const fielderPool = bowlingTeam.players.filter(
        (pl) => pl.cardId !== bowler.cardId && pl.cardId !== keeper.cardId
      );
      innings.activeFieldCoords.forEach((coord, idx) => {
        const pl = fielderPool[idx % Math.max(1, fielderPool.length)] ?? bowler;
        const isChaser =
          activePhase === 'OUTFIELD' && pb?.ball.dismissal?.fielderId === coord.id;
        let fPos: Vec3 = { x: coord.x, y: coord.y, z: 0 };
        let fClip = FIELDER_READY_CLIP;
        let fT = ((timeSec * 0.65) + idx * 0.23) % 1;

        if (isChaser && ballWorldPos && pb) {
          const chaseT = clamp((pb.elapsedSec - pb.runupDurationSec - pb.impactTimeSec) / 0.85, 0, 1);
          fPos = {
            x: lerp(coord.x, ballWorldPos.x, chaseT * 0.9),
            y: lerp(coord.y, ballWorldPos.y, chaseT * 0.9),
            z: 0,
          };
          fClip = chaseT > 0.62 ? FIELDER_DIVE_CATCH_CLIP : chaseT > 0.88 ? FIELDER_THROW_CLIP : FIELDER_SPRINT_CLIP;
          fT = clamp(chaseT > 0.62 ? (chaseT - 0.62) / 0.35 : (timeSec * 2.2) % 1, 0, 1);
        }

        const facingToBatter = Math.atan2(0 - fPos.y, 0 - fPos.x) - Math.PI * 0.5;
        pushActor(
          fPos,
          facingToBatter,
          fClip,
          fT,
          false,
          {
            role: 'FIELDER',
            kitPrimary: bowlingKit.primary,
            kitAccent: bowlingKit.accent,
            trousersColor: bowlingKit.trousers,
            skinToneHex: pl.skinToneHex,
            jerseyNumber: pl.jerseyNumber,
            heightScale: computeHeightScale(pl),
            hasCap: true,
          }
        );
      });

      // Painter's Algorithm sort back-to-front (largest distance first!)
      actors.sort((a, b) => b.depth - a.depth);
      for (const actor of actors) {
        actor.draw();
      }

      // ── 5. Smears, Arm Blur, Flying Timber, Ball Ribbon & Live Ball ───────
      fx.renderArmBlur(ctx, basis);
      fx.renderBatSmear(ctx, basis, getBatTrailColor(batTier, batLevel), isSpecialOrLv10);
      fx.renderFlyingTimber(ctx, basis);
      fx.renderBallRibbon(ctx, basis);
      fx.renderParticles(ctx, basis);

      if (ballWorldPos) {
        renderCricketBall(ctx, basis, ballWorldPos, timeSec * (isPacer ? 28 : 42), true);
      }

      // ── 6. DRS Hawk-Eye 3D Overlay ────────────────────────────────────────
      if (drsActive && p.drsStage === 'HAWK_EYE' && p.drsData) {
        const hawkProgress = 0.25 + 0.75 * ((Math.sin(timeSec * 1.4 - Math.PI * 0.5) + 1) * 0.5);
        renderHawkEyeOverlay(ctx, basis, p.drsData, hawkProgress);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, []);

  const handlePointerToWorld = (e: PointerEvent<HTMLCanvasElement>): void => {
    const basis = basisRef.current;
    const canvas = canvasRef.current;
    if (!basis || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = unprojectToGroundPlane(sx, sy, basis, 0);
    if (!world) {
      propsRef.current.onCanvasTap?.(0, 0);
      return;
    }

    propsRef.current.onCanvasTap?.(world.x, world.y);

    if (
      propsRef.current.onPitchSelect &&
      Math.abs(world.x) <= 2.6 &&
      world.y >= -1.2 &&
      world.y <= 15.0
    ) {
      propsRef.current.onPitchSelect(
        clamp(world.x, -1.35, 1.35),
        clamp(world.y, 0.0, 11.5)
      );
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className={props.className ?? 'block h-full w-full touch-none select-none'}
      onPointerDown={(e) => {
        void soundEngine.unlock();
        isPointerDownRef.current = true;
        handlePointerToWorld(e);
      }}
      onPointerMove={(e) => {
        if (isPointerDownRef.current && props.activeRole === 'BOWL') {
          handlePointerToWorld(e);
        }
      }}
      onPointerUp={() => {
        isPointerDownRef.current = false;
      }}
      onPointerCancel={() => {
        isPointerDownRef.current = false;
      }}
      aria-label="PitchCraft Cricket 2.5D Stadium Canvas"
    />
  );
}
