# PitchCraft Cricket — CTO Technical Architecture & Cross-Package Contract

> **Binding Contract (`v1.0.0`)** — Derived directly from [BLUEPRINT.md](../BLUEPRINT.md).
> Every exported symbol, type, coordinate sign, angle convention, Socket.io event, `MatchTransport` method, Canvas/Audio API, IndexedDB schema, and anti-cheat invariant in this document is mandatory across `@pitchcraft/engine`, `@pitchcraft/web`, and `@pitchcraft/server`.
> Zero `any`, zero `@ts-ignore`, zero `TODO` stubs, zero placeholders.

---

## 1. Monorepo Rules, Ownership & Runtime Environment

### 1.1 Module Resolution & Import Rules (CRITICAL)

| Package | `tsconfig` Module | Import Rule | Cross-Package Imports |
| :--- | :--- | :--- | :--- |
| `packages/engine/src/*.ts` | `NodeNext` (build) / `bundler` (dev) | **MUST use `.js` extension** on all relative imports (e.g., `import { createRng } from './rng.js';`). | Pure TS only. **NO** `@pitchcraft/web`, **NO** `@pitchcraft/server`, **NO** static `node:*` imports (must run in Vite browser bundle, Capacitor WebView, and Node.js 20+). |
| `apps/server/src/*.ts` | `NodeNext` | **MUST use `.js` extension** on all relative imports (e.g., `import { MatchRoom } from './matchRoom.js';`). | Import engine exclusively via `'@pitchcraft/engine'`. |
| `apps/web/src/**/*.{ts,tsx}` | `ESNext` / `bundler` | Relative imports without extension (standard Vite). | Import engine exclusively via `'@pitchcraft/engine'`. Never import deep relative paths into `packages/engine/src/*` or `apps/server/*`. |

### 1.2 Compiler, Ports & Build Order
- **TypeScript 5.7 strict**: `strict: true`, `noImplicitOverride: true`, `noFallthroughCasesInSwitch: true`, `isolatedModules: true`, `forceConsistentCasingInFileNames: true`.
- **Node engine**: `>=20.0.0` (uses built-in `globalThis.crypto.subtle` and `globalThis.crypto.getRandomValues`).
- **Default Ports**: Web dev server `5173`, Web preview `4173`, Authoritative server `4000` (Vite proxies `/api`, `/health`, `/socket.io` to `http://localhost:4000`).
- **Production Build Order**: `npm run build:engine` → `npm run build:web` → `npm run build:server`.
- **Environment Variable (`apps/web`)**: `VITE_SERVER_URL?: string` (defaults to `''`, i.e., same-origin Vite proxy / host).

### 1.3 Parallel Engineer Ownership Matrix

| Engineer | Exclusive Write Scope | Must NOT Modify |
| :--- | :--- | :--- |
| `engine_engineer` | `packages/engine/src/**`, `packages/engine/tests/**` | `apps/web/**`, `apps/server/**`, `docs/CTO_ARCHITECTURE.md` |
| `graphics_audio_engineer` | `apps/web/src/canvas/**`, `apps/web/src/audio/**`, `apps/web/src/canvas/**/*.test.ts` | `packages/engine/**`, `apps/server/**`, `apps/web/src/screens/**`, `apps/web/src/components/**`, `apps/web/src/store/**`, `apps/web/src/transport/**` |
| `ui_economy_engineer` | `apps/web/src/store/**`, `apps/web/src/screens/**`, `apps/web/src/components/**`, `apps/web/src/App.tsx`, `apps/web/src/main.tsx`, `apps/web/src/index.css`, `apps/web/index.html` | `packages/engine/**`, `apps/server/**`, `apps/web/src/canvas/**`, `apps/web/src/audio/**`, `apps/web/src/transport/**` |
| `multiplayer_engineer` | `apps/server/src/**`, `apps/server/tests/**`, `apps/server/Dockerfile`, `apps/server/render.yaml`, `apps/web/src/transport/**` | `packages/engine/**`, `apps/web/src/canvas/**`, `apps/web/src/audio/**`, `apps/web/src/screens/**`, `apps/web/src/components/**`, `apps/web/src/store/**` |

---

## 2. Coordinate System, Angles & RHB/LHB Mirroring

### 2.1 Right-Handed 3D World Space (Meters)

All physics, fielding, Hawk-Eye, ball trajectories, and renderer inputs use one canonical world coordinate system `(x, y, z)` measured in meters:

| Axis / Landmark | Exact Definition | Value / Range |
| :--- | :--- | :--- |
| `x` (lateral) | `0` = center stump line. **For RHB**: `-x` = **leg side**, `+x` = **off side**. | Outfield envelope `[-74, +74]` m (pitch strip `±1.524` m, return crease `±1.32` m, bowl target `[-1.35, +1.35]` m) |
| `y` (down pitch) | Distance from striker's popping crease toward bowler. | Striker stumps `y = -1.22`, Striker popping crease `y = 0`, Pitch center `y = 10.06`, Bowler popping crease `y = 20.12`, Bowler stumps `y = 21.34`, Outfield envelope `[-65, +84]` m (≈ `-65..+74` m around pitch center) |
| `z` (vertical) | Height above turf surface. | `z >= 0` m |
| Stumps | 3 stumps spanning centered at `x = 0` | `STUMP_WIDTH_M = 0.2286` (`x ∈ [-0.1143, +0.1143]`), `STUMP_HEIGHT_M = 0.711` |
| Ball | Regulation leather cricket ball | `BALL_RADIUS_M = 0.036` m, `BALL_MASS_KG = 0.160` kg |
| Inner Circle (30 yd) | ICC stadium-shaped capsule: semicircles centered at `(0, -1.22)` & `(0, 21.34)` joined by `x = ±27.432` | `INNER_CIRCLE_RADIUS_M = 27.432` m |
| Close Catch (15 yd) | Radius around striker's middle stump `(0, -1.22)` | `CLOSE_CATCH_RADIUS_M = 13.716` m |
| Stadium Oval Boundary | Ellipse centered at `(0, 10.06)` with radii `(squareBoundaryM, straightBoundaryM)` | `((x / square)^2 + ((y - 10.06) / straight)^2) <= 1` |

> **CTO Camera-Sign Verification Note (Preventing Backwards Screen Rendering):**
> Looking **from behind the wicketkeeper toward `+y`** (batting camera): screen left is `-x` (RHB leg side) and screen right is `+x` (RHB off side), so `screenX = cx + dx * scale`.
> Looking **from behind the bowler toward `-y`** (classic TV broadcast camera): screen left is `+x` (RHB off side — slips, cover, point) and screen right is `-x` (RHB leg side — mid-wicket, square leg, fine leg), so `screenX = cx - dx * scale`.
> Do **NOT** invert world `x`; invert only the camera projection basis vector inside `projection.ts`!

### 2.2 Continuous `shotAngleDeg` Convention (Azimuth)

`shotAngleDeg` is always normalized to `[0, 360)` in **world space**:
- `0°` = straight down the ground (`+y`, direction `(0, +1)`)
- `90°` = RHB off side — cover / point (`+x`, direction `(+1, 0)`)
- `180°` = behind the keeper (`-y`, direction `(0, -1)`)
- `270°` = RHB leg side — square leg / mid-wicket (`-x`, direction `(-1, 0)`)

Exact conversions:
```ts
const rad = (shotAngleDeg * Math.PI) / 180;
const dirX = Math.sin(rad);
const dirY = Math.cos(rad);
const angleDeg = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
```

### 2.3 RHB vs LHB Mirroring Convention

World `(x, y, z)`, `BowlInput.pitchX`, `BatInput.shotAngleDeg`, and active `FielderCoord[]` are **always stored and transmitted in world space** (so tapping a point on screen or a gap on the wagon wheel always matches the exact field coordinate).

When `strikerHand === 'LHB'`:
1. **Batter-relative lateral coordinate**: `batterX = strikerHand === 'LHB' ? -x : x` (`batterX > 0` is ALWAYS outside off stump; `batterX < 0` is ALWAYS outside leg stump).
2. **Wide lines & Hawk-Eye**: evaluated using `batterX` (`WIDE_OFF_M = 0.89`, `WIDE_LEG_M = -0.35`, off stump `batterX = +0.1143`, leg stump `batterX = -0.1143`).
3. **Field Presets**: canonical `FIELD_PRESETS` are authored for RHB. `getPresetFieldCoords(presetId, strikerHand)` maps `x -> -x` when `strikerHand === 'LHB'`.
4. **ICC Field Validator**: `validateField(coords, isPowerplay, strikerHand)` defines leg side as `batterX < 0` (i.e. `x < 0` for RHB, `x > 0` for LHB) and behind square leg as `batterX < 0 && y < STRIKER_POPPING_CREASE_Y`.
5. **Swing & Spin Direction**:
   - `swingDeg > 0` bends toward `+x`, `spinDeg > 0` turns toward `+x`.
   - `OUTSWINGER` moves away from striker (`+x` RHB / `-x` LHB); `INSWINGER` moves in (`-x` RHB / `+x` LHB); `OFF_BREAK` turns into striker (`-x` RHB / `+x` LHB); `LEG_BREAK` turns away (`+x` RHB / `-x` LHB). `aftertouchX` is world-space (`+1` drifts toward `+x`).
6. **Shot Animation Selection & Rig Mirroring**:
   - `relAngleDeg = strikerHand === 'LHB' ? (360 - shotAngleDeg) % 360 : shotAngleDeg`.
   - Engine selects `ShotAnimStyle` using `relAngleDeg`.
   - `keyframeEngine.ts` mirrors the RHB skeletal pose horizontally (`localX -> -localX`) when rendering an LHB batter.

---

## 3. Canonical Data Schemas (`packages/engine/src/types.ts`)

All types below MUST be exported verbatim from `packages/engine/src/types.ts` and re-exported by `packages/engine/src/index.ts`.

> **CTO Note on `FieldPresetId`**: `BLUEPRINT.md` Section 3 defines 11 named tactical presets plus 3 saveable custom slots (`CUSTOM_1..3`) = 14 union members. Keep this exact union so UI, engine, and server match 100%.

```ts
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
```

> **Note on `TournamentMatchNode.round`**: Fixed at 4 rounds (`ROUND_1` → `QUARTER_FINAL` → `SEMI_FINAL` → `FINAL`) to match the 4-match Knockout Cup in `BLUEPRINT.md` Section 7.
> **Note on `MatchState.tossChoice`**: Initialized as `null` if starting in `phase: 'TOSS'`; set to `'BAT' | 'BOWL'` by `applyTossDecision`.

---

## 4. Exact Exported API (`packages/engine/src/index.ts`)

`packages/engine/src/index.ts` MUST re-export all types from `./types.js` and every function/constant listed below.

### 4.1 `rng.ts`
```ts
export interface SeededRng {
  next(): number;                 // float in [0, 1)
  range(min: number, max: number): number;
  int(minInclusive: number, maxInclusive: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  getState(): number;             // current uint32 seed state
}

export function mulberry32(seed: number): () => number;
export function createRng(seed: number): SeededRng;
export function hashStringToSeed(input: string): number;
export function deriveBallSeed(matchSeed: number, inningsNumber: number, ballCounter: number): number;
```

### 4.2 `constants.ts`
```ts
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

export const FORMAT_CONFIGS: Record<MatchFormat, FormatConfig>;
export const PACE_DELIVERIES: readonly DeliveryType[];
export const SPIN_DELIVERIES: readonly DeliveryType[];
export const ALL_DELIVERIES: readonly DeliveryType[];
export const MILESTONE_REWARDS: {
  FIFTY: 100;
  CENTURY: 300;
  THREE_FER: 120;
  FIVE_FER: 350;
  HAT_TRICK: 400;
  MAIDEN: 75;
  DRS_OVERTURN: 50;
};
export const DIVISION_THRESHOLDS: ReadonlyArray<{ id: DivisionId; label: string; minTrophies: number }>;
export const CRATE_CONFIGS: Record<CrateType, {
  coins: number;
  willowTokens: number;
  commonCount: number;
  rareCount: number;
  epicCount: number;
  legendCount: number;
  rareUpgradeChance: number;
  epicUpgradeChance: number;
  legendUpgradeChance: number;
}>;
export const STAMINA_CONSTANTS: {
  initial: 100;
  drainPerOver: 18;
  lowThreshold: 40;
  lowReleasePenaltyPct: 18;
  lowPacePenaltyKph: 5;
  recoveryPerRestOver: 12;
};
export const CONFIDENCE_CONSTANTS: {
  initial: 35;
  specialUnlockThreshold: 65;
  perfectBoostThreshold: 75;
  perfectWindowBoostPct: 15;
  defendGain: 4;
  timedGain: 8;
};
export const BALL_AGING_CONSTANTS: {
  initialShine: 100;
  conventionalSwingMinShine: 50;
  reverseSwingMaxShine: 35;
  reverseSwingMinKph: 140;
  t20ReverseSwingOverStart: 13; // 0-indexed: after Over 13 (over 14+)
};
export const ELO_CONSTANTS: {
  initial: 1000;
  kFactor: 32;
  minElo: 100;
  onlineRewardMultiplier: 1.5;
  streakBonusPerWin: 0.2;
  streakBonusMax: 1.0;
};
export const DRS_CONSTANTS: {
  umpireErrorRate: 0.07;
  umpiresCallMarginM: 0.036;
};
```

### 4.3 `catalog.ts`
```ts
export const TRAIT_CATALOG: readonly TraitDefinition[];   // 12 traits
export const PLAYER_CATALOG: readonly PlayerCard[];       // 36 cards (16C, 10R, 6E, 4L; 11 starters)
export const BAT_CATALOG: readonly BatDefinition[];       // 5 tiers
export const STADIUM_CATALOG: readonly StadiumDefinition[]; // 6 stadiums
export const PITCH_CONFIGS: Record<PitchType, PitchConfig>; // 4 pitch types
export const STARTER_SQUAD_IDS: readonly string[];        // 11 starter IDs in batting order

export function getTraitById(id: string): TraitDefinition | undefined;
export function getPlayerById(id: string): PlayerCard | undefined;
export function getBatById(id: BatTierId): BatDefinition;
export function getStadiumById(id: StadiumId): StadiumDefinition;
export function getPitchConfig(type: PitchType): PitchConfig;
export function isPaceBowler(style: BowlerStyle): boolean;
export function getDeliveriesForStyle(style: BowlerStyle): readonly DeliveryType[];
export function getEffectivePlayerStats(card: PlayerCard, level: number): PlayerCard['baseStats'];
export function getActiveTraitsForLevel(card: PlayerCard, level: number): TraitDefinition[];
export function getEffectiveBatBonus(batId: BatTierId, level: number): BatDefinition['baseBonus'];
export function isStadiumUnlocked(stadiumId: StadiumId, profile: UserProfile): boolean;
export function isBatUnlocked(batId: BatTierId, profile: UserProfile): boolean;
export function buildMatchPlayerSnapshot(
  card: PlayerCard,
  level: number,
  slot: SquadSlot,
  equalized: boolean
): MatchPlayerSnapshot;
export function buildEqualizedTeamLineup(side: TeamSide, teamId: string, name: string, cardIds?: string[]): TeamLineup;
```

### 4.4 `physics.ts`
```ts
export interface BallPhysicsContext {
  bowl: BowlInput;
  bat: BatInput;
  batter: MatchPlayerSnapshot;
  bowler: MatchPlayerSnapshot;
  batBonus: BatDefinition['baseBonus'];
  stadium: StadiumDefinition;
  pitch: PitchConfig;
  ballShine: number;           // 0..100
  dewActive: boolean;
  bowlerStamina: number;       // 0..100
  batterConfidence: number;    // 0..100
  roughPatches: readonly RoughPatch[];
  isFreeHit: boolean;
  overNumber: number;
  ballId: string;
  seed: number;
}

export interface PhysicsBallResult {
  speedKph: number;
  rpmSpin: number;
  swingDeg: number;
  spinDeg: number;
  reverseSwingActive: boolean;
  roughPatchHit: boolean;
  footworkMatch: FootworkMatch;
  timingGrade: TimingGrade;
  shotAnimStyle: ShotAnimStyle;
  isNoBall: boolean;
  isWide: boolean;
  ballContactMade: boolean;
  isThinEdge: boolean;
  isThickEdge: boolean;
  isLofted: boolean;
  exitSpeedMps: number;
  launchElevationDeg: number;
  hitsStumpsUnplayed: boolean;
  lbwCandidate: boolean;
  caughtBehindCandidate: boolean;
  stumpingCandidate: boolean;
  impactPoint: Vec3;
  projectedStumpPoint: Vec3;
  deliveryTrajectory: TimedVec3[];
  hitTrajectory: TimedVec3[];
  landingPoint: { x: number; y: number };
  nextBallShine: number;
  nextConfidenceDelta: number;
  nextStaminaDrain: number;
}

export function isReverseSwingAvailable(ballShine: number, speedKph: number, overNumber: number): boolean;
export function computeStaminaFactor(stamina: number): { releaseWindowFactor: number; pacePenaltyKph: number };
export function computeFootworkMatch(pitchY: number, footwork: FootworkChoice, isSpinner: boolean): FootworkMatch;
export function isSpecialShotUnlocked(batterConfidence: number, activeTraitIds: readonly string[]): boolean;
export function computeShotAnimStyle(
  shotAngleDeg: number,
  strikerHand: BattingHand,
  footwork: FootworkChoice,
  shotPace: ShotPaceTier,
  timingGrade: TimingGrade,
  pitchY: number,
  isSpinner: boolean,
  edgeType: 'NONE' | 'THIN' | 'THICK'
): ShotAnimStyle;
export function computeDeliverySpeedAndRpm(
  bowler: MatchPlayerSnapshot,
  bowl: BowlInput,
  stamina: number,
  rng: SeededRng
): { speedKph: number; rpmSpin: number; isOverdriveNoBall: boolean };
export function computeTimingGrade(
  timingDeltaMs: number,
  effectiveWindowMs: number,
  ballContactPossible: boolean
): TimingGrade;
export function computeRoughPatchWear(roughPatches: readonly RoughPatch[], pitchX: number, pitchY: number, wearRate: number): RoughPatch[];
export function simulateBallPhysics(ctx: BallPhysicsContext, rng: SeededRng): PhysicsBallResult;
```

### 4.5 `drs.ts`
```ts
export interface DrsEvaluationInput {
  physics: PhysicsBallResult;
  bowl: BowlInput;
  strikerHand: BattingHand;
  appealType: 'LBW' | 'CAUGHT_BEHIND';
  isFreeHit: boolean;
  rng: SeededRng;
}

export function generateUltraEdgeSamples(
  edgeDetected: boolean,
  padHit: boolean,
  rng: SeededRng
): number[]; // length 64, values in [0, 1], spike > 0.72 when edgeDetected === true

export function evaluateHawkEye(
  pitchPoint: { x: number; y: number },
  impactPoint: Vec3,
  projectedStumpPoint: Vec3,
  strikerHand: BattingHand,
  projectedPoints: Vec3[]
): NonNullable<DrsData['hawkEye']>;

export function buildDrsData(input: DrsEvaluationInput): DrsData;

export function shouldRetainReview(
  onFieldCall: 'OUT' | 'NOT_OUT',
  finalDecision: 'OUT' | 'NOT_OUT',
  hawkEye?: DrsData['hawkEye']
): boolean;
```

### 4.6 `fielding.ts`
```ts
export const FIELD_PRESET_LABELS: Record<FieldPresetId, string>;
export const FIELD_PRESETS: Record<Exclude<FieldPresetId, 'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3'>, readonly FielderCoord[]>; // 11 built-in presets, 9 fielders each

export function isInsideInnerCircle(coord: { x: number; y: number }): boolean;
export function isInsideCloseCircle(coord: { x: number; y: number }): boolean;
export function isLegSideCoord(coord: { x: number; y: number }, strikerHand: BattingHand): boolean;
export function isBehindSquareLegCoord(coord: { x: number; y: number }, strikerHand: BattingHand): boolean;
export function getBoundaryRadiusAtAngle(stadium: StadiumDefinition, angleDeg: number): number;
export function isInsideBoundary(coord: { x: number; y: number }, stadium: StadiumDefinition, bufferM?: number): boolean;
export function clampToBoundary(coord: FielderCoord, stadium: StadiumDefinition, bufferM?: number): FielderCoord;
export function mirrorFieldCoords(coords: readonly FielderCoord[]): FielderCoord[];
export function getPresetFieldCoords(
  presetId: FieldPresetId,
  strikerHand: BattingHand,
  customFields?: Partial<Record<'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3', readonly FielderCoord[]>>
): FielderCoord[];
export function validateField(
  coords: readonly FielderCoord[],
  isPowerplay: boolean,
  strikerHand: BattingHand,
  stadium?: StadiumDefinition
): FieldValidationResult;

export interface FieldingInterceptResult {
  caught: boolean;
  fielderId?: string;
  interceptPoint: Vec3;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  runsCompleted: number;
  runOut: boolean;
  diveSavedRuns: boolean;
}

export function solveFieldIntercept(params: {
  hitTrajectory: readonly TimedVec3[];
  landingPoint: { x: number; y: number };
  fielders: readonly FielderCoord[];
  stadium: StadiumDefinition;
  pitch: PitchConfig;
  attemptedRuns: number;
  triggerDive: boolean;
  isLofted: boolean;
  isThickEdge: boolean;
  isThinEdge: boolean;
  batterRunningSpeed: number;
  fieldingRating: number;
  catchRadiusBonusPct: number;
  throwSpeedBonusPct: number;
  isFreeHit: boolean;
  rng: SeededRng;
}): FieldingInterceptResult;
```

### 4.7 `rules.ts`
```ts
export function createMatchState(config: MatchConfig, nowIso?: string): MatchState;
export function applyTossDecision(state: MatchState, winner: TeamSide, choice: TossChoice, nowIso?: string): MatchState;
export function getCurrentInnings(state: MatchState): InningsState;
export function getBattingTeam(state: MatchState): TeamLineup;
export function getBowlingTeam(state: MatchState): TeamLineup;
export function getCurrentStriker(state: MatchState): MatchPlayerSnapshot;
export function getCurrentNonStriker(state: MatchState): MatchPlayerSnapshot;
export function getCurrentBowler(state: MatchState): MatchPlayerSnapshot;
export function getAvailableBatters(state: MatchState): MatchPlayerSnapshot[];
export function getAvailableBowlers(state: MatchState): MatchPlayerSnapshot[];
export function isPowerplayOver(state: MatchState): boolean;
export function formatOvers(legalBalls: number): string; // e.g. 14 -> "2.2"
export function getCurrentRunRate(innings: InningsState): number;
export function getRequiredRunRate(innings: InningsState): number | null;
export function setActiveField(
  state: MatchState,
  presetId: FieldPresetId,
  customField?: FielderCoord[]
): { state: MatchState; validation: FieldValidationResult };
export function selectNewBowler(state: MatchState, bowlerId: string): MatchState;
export function selectNewBatter(state: MatchState, batterId: string): MatchState;
export function resolveBall(
  state: MatchState,
  bowl: BowlInput,
  bat: BatInput,
  options?: { nowIso?: string; nowMs?: number; ballSeed?: number }
): BallEvent;
export function applyBallOutcome(
  state: MatchState,
  outcome: BallEvent,
  options?: { deferDrs?: boolean; nowMs?: number; nowIso?: string }
): MatchState;
export function requestDrsReview(state: MatchState, ballId: string, side: TeamSide, nowIso?: string): MatchState;
export function declineDrsReview(state: MatchState, ballId: string, side: TeamSide, nowIso?: string): MatchState;
export function advanceAfterInningsBreak(state: MatchState, nowIso?: string): MatchState;
export function forfeitMatch(state: MatchState, forfeitingSide: TeamSide, nowIso?: string): MatchState;
export function isMatchComplete(state: MatchState): boolean;
export function computeMatchSummary(
  state: MatchState,
  userSide: TeamSide,
  rewards?: {
    coinsEarned: number;
    trophiesDelta: number;
    eloDelta: number;
    willowTokensEarned: number;
    crateEarned: CrateType | null;
    milestones: string[];
  }
): MatchSummary;
export function redactDrsForClient(ball: BallEvent): BallEvent; // strips trueOutcome/edgeDetected/hawkEye while DRS_PROMPT pending
```

**DRS Reversal Invariants inside `applyBallOutcome` / `requestDrsReview`:**
1. When `deferDrs: true` and `outcome.drs?.reviewable` and the disadvantaged side (`bowlingSide` if `onFieldCall === 'NOT_OUT'`, `battingSide` if `onFieldCall === 'OUT'`) has `> 0` reviews remaining:
   - Provisional on-field result is applied; `state.pendingDrs` is populated with `expiresAtMs = nowMs + DRS_PROMPT_SECONDS * 1000`; `state.phase = 'DRS_PROMPT'`.
   - Innings completion, match completion, and next batter/bowler prompts are **held** until `requestDrsReview` or `declineDrsReview` resolves `pendingDrs`.
2. When `requestDrsReview` executes:
   - `drs.reviewRetained === false` (upheld) decrements the reviewing side's review count by `1`.
   - `drs.reviewRetained === true` (overturned OR `UMPIRES_CALL`) preserves the review count.
   - If `onFieldCall === 'OUT'` flips to `NOT_OUT`:
     - Restore `wickets -= 1`, `batterStats[id].isOut = false`, remove last `fallOfWickets` entry, `bowlerStats[id].wickets -= 1`.
     - If `drs.frontFootNoBall === true`: decrement `legalBalls -= 1`, decrement `bowlerStats[id].legalBalls -= 1`, add `+1` `NB` extra, set `freeHitNextBall = true`.
   - If `onFieldCall === 'NOT_OUT'` flips to `OUT`:
     - Revert any bat runs awarded on that dead ball (`runs -= outcome.runsOffBat`, revert batter runs/fours/sixes), increment `wickets += 1`, mark `batterStats[id].isOut = true`, push `fallOfWickets`, increment `bowlerStats[id].wickets += 1`.
   - Set `state.pendingDrs = null`, then evaluate innings-end / match-end / `SELECT_BATTER` / `SELECT_BOWLER` / `AWAIT_BOWL`.

### 4.8 `ai.ts`
```ts
export function chooseAiTossDecision(state: MatchState, difficulty: AiDifficulty): TossChoice;
export function chooseAiFieldPreset(state: MatchState, difficulty: AiDifficulty): FieldPresetId;
export function chooseAiNextBowler(state: MatchState, difficulty: AiDifficulty): string;
export function chooseAiNextBatter(state: MatchState, difficulty: AiDifficulty): string;
export function chooseAiBowlInput(state: MatchState, difficulty: AiDifficulty, seed: number): BowlInput;
export function chooseAiBatInput(
  state: MatchState,
  bowl: BowlInput,
  difficulty: AiDifficulty,
  seed: number
): BatInput;
export function chooseAiDrsDecision(
  state: MatchState,
  prompt: PendingDrsPrompt,
  difficulty: AiDifficulty,
  seed: number
): boolean; // true = review, false = decline
```

### 4.9 `economy.ts`
```ts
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

export function createStarterProfile(displayName?: string, nowIso?: string): UserProfile;
export function getDivisionForTrophies(trophies: number): DivisionId;
export function calculateEloDelta(playerElo: number, opponentElo: number, score: 0 | 0.5 | 1): number;
export function evaluateMilestones(state: MatchState, userSide: TeamSide): string[];
export function calculateMatchRewards(
  profile: UserProfile,
  summary: Pick<MatchSummary, 'format' | 'playMode' | 'userWon' | 'wentToSuperOver' | 'isTournamentMatch' | 'milestones'> & {
    opponentElo?: number;
    tournamentCompletedWin?: boolean;
  },
  isTie?: boolean
): RewardBreakdown;
export function applyMatchRewards(profile: UserProfile, rewards: RewardBreakdown, userWon: boolean, isOnline: boolean, isProAi: boolean, isTie?: boolean, nowIso?: string): UserProfile;
export function openCrate(profile: UserProfile, crateId: string, seed: number, nowIso?: string): { profile: UserProfile; reward: CrateReward };
export function getBatUpgradeCost(batId: BatTierId, currentLevel: number): UpgradeCost;
// Formula per BLUEPRINT §7:
// coins = Math.round(120 * tierMult * Math.pow(1.42, currentLevel - 1))
// willowTokens = Math.round(2 * tierIndex + currentLevel)
export function canUpgradeBat(profile: UserProfile, batId: BatTierId): boolean;
export function upgradeBat(profile: UserProfile, batId: BatTierId, nowIso?: string): UserProfile;
export function getPlayerUpgradeCost(rarity: PlayerRarity, currentLevel: number): UpgradeCost;
export function canUpgradePlayer(profile: UserProfile, cardId: string): boolean;
export function upgradePlayer(profile: UserProfile, cardId: string, nowIso?: string): UserProfile;
export function syncUnlocks(profile: UserProfile, nowIso?: string): UserProfile;
export function createTournamentState(format?: MatchFormat, seed?: number, nowIso?: string): TournamentState;
```

### 4.10 `commitReveal.ts`
```ts
export interface BowlCommitPayload {
  commitHash: string; // 64-char lowercase hex SHA-256
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface BowlRevealPayload {
  bowl: BowlInput;
  nonce: string; // >= 16 hex chars
}

export function canonicalizeBowlInput(bowl: BowlInput): BowlInput;
export function generateNonce(byteLength?: number): string; // default 16 bytes -> 32 hex chars
export function sha256Hex(message: string): Promise<string>;
export function createBowlCommit(bowl: BowlInput, nonce?: string): Promise<{
  commit: BowlCommitPayload;
  reveal: BowlRevealPayload;
}>;
export function verifyBowlReveal(commitHash: string, reveal: BowlRevealPayload): Promise<boolean>;
export function isValidCommitHash(hash: string): boolean;
```

---

## 5. Determinism & Anti-Cheat Invariants

1. **Seeded `mulberry32` PRNG**:
```ts
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```
2. **Pure Engine Guarantee**: Zero `Math.random()`, zero `Date.now()`, zero global mutable variables inside `packages/engine/src/**`. Identical `(state, bowl, bat, seed)` produces bit-identical `BallOutcome` on client and server.
3. **Canonical Commit-Reveal Formula**:
   - `canonicalizeBowlInput(bowl)` constructs a new object with keys in exact fixed order: `deliveryType`, `pitchX`, `pitchY`, `seamOrRevDial`, `paceEffort`, `releaseTiming`, `aftertouchX`, `fieldPreset`, and sorted/rounded `customField` (`id`, `label`, `x`, `y`) if defined. Numeric fields are rounded via `Number(v.toFixed(6))`.
   - Hash preimage: `` `pitchcraft-v1|${nonce}|${JSON.stringify(canonicalizeBowlInput(bowl))}` `` encoded as UTF-8.
   - SHA-256 via `globalThis.crypto.subtle.digest('SHA-256', bytes)` (zero static `node:crypto` imports). Output is 64-character lowercase hex.
4. **Tamper & Race Protection**:
   - Server validates finite numeric bounds (`Number.isFinite`), non-empty nonce (`>= 16` chars), and `verifyBowlReveal(pendingCommit.commitHash, reveal)` before executing `resolveBall`. Any mismatch emits `error:event` (`code: 'INVALID_COMMIT_REVEAL'`) without mutating `MatchState`.
   - Every turn submission carries/checks `turnSeq` to discard stale or duplicate packets.
   - Bowler's revealed `fieldPreset` and `customField` MUST equal the committed public field sent in `turn:bowl_commit`.
   - During `DRS_PROMPT`, `apps/server` broadcasts `redactDrsForClient(ball)` so inspecting network frames cannot reveal `trueOutcome`, `edgeDetected`, or `hawkEye` before a review is requested.

---

## 6. Unified `MatchTransport` Contract (`apps/web/src/transport/types.ts`)

```ts
import type {
  AiDifficulty,
  BallEvent,
  BatInput,
  BowlInput,
  DrsData,
  FairPlayMode,
  FielderCoord,
  FieldPresetId,
  MatchConfig,
  MatchFormat,
  MatchPhase,
  MatchState,
  MatchSummary,
  PendingDrsPrompt,
  PitchType,
  PlayMode,
  TeamLineup,
  TeamSide,
  TimeOfDay,
  TossChoice,
  StadiumId,
} from '@pitchcraft/engine';

export type TransportConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'RECONNECTING'
  | 'ERROR';

export type TransportEvent =
  | { type: 'STATE_SYNC'; state: MatchState; localSide: TeamSide }
  | { type: 'PHASE_CHANGED'; phase: MatchPhase; turnSeq: number }
  | {
      type: 'BOWL_COMMITTED';
      turnSeq: number;
      fieldPreset: FieldPresetId;
      customField?: FielderCoord[];
    }
  | { type: 'BOWL_REVEALED'; turnSeq: number; bowl: BowlInput }
  | { type: 'BALL_RESOLVED'; ball: BallEvent; state: MatchState }
  | { type: 'DRS_PROMPT'; prompt: PendingDrsPrompt; state: MatchState }
  | { type: 'DRS_RESOLVED'; ballId: string; drs: DrsData; state: MatchState }
  | { type: 'PASS_DEVICE_REQUIRED'; nextActorSide: TeamSide; role: 'BAT' | 'BOWL' | 'DRS'; label: string }
  | { type: 'OPPONENT_DISCONNECTED'; graceMs: number; disconnectedAtMs: number }
  | { type: 'OPPONENT_RECONNECTED' }
  | { type: 'MATCH_ENDED'; summary: MatchSummary; state: MatchState }
  | { type: 'CONNECTION_STATUS'; status: TransportConnectionStatus }
  | { type: 'ERROR'; code: string; message: string };

export type TransportListener = (event: TransportEvent) => void;

export interface MatchTransport {
  readonly mode: PlayMode;
  readonly localSide: TeamSide;
  readonly isAuthoritative: boolean;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
  subscribe(listener: TransportListener): () => void;

  submitBowl(bowl: BowlInput): Promise<void>;
  submitBat(bat: BatInput): Promise<void>;
  requestDrsReview(ballId: string): Promise<void>;
  declineDrsReview(ballId: string): Promise<void>;
  setField(preset: FieldPresetId, customField?: FielderCoord[]): Promise<void>;
  selectNewBatter(playerId: string): Promise<void>;
  selectNewBowler(playerId: string): Promise<void>;
  chooseToss(choice: TossChoice): Promise<void>;
  confirmDeviceReady(): Promise<void>;
  requestResync(): Promise<void>;
  forfeit(): Promise<void>;
}

export interface LocalTransportOptions {
  config: MatchConfig;
  localSide?: TeamSide;
}

export interface SocketTransportOptions {
  serverUrl?: string;
  playerId: string;
  displayName: string;
  elo: number;
  lineup: TeamLineup;
  matchId?: string;
  reconnectToken?: string;
}

export interface WebRtcSignalPayload {
  roomCode: string;
  type: 'offer' | 'answer' | 'ice';
  sdp?: string;
  candidate?: {
    candidate: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
  };
}

export interface ManualSdpBundle {
  encoded: string; // compressed Base64 JSON for zero-server invite/reply or QR
  type: 'offer' | 'answer';
}

export interface OnlineMatchSetupRequest {
  playerId: string;
  displayName: string;
  elo: number;
  format: MatchFormat;
  fairPlayMode: FairPlayMode;
  stadiumId: StadiumId;
  pitchType: PitchType;
  timeOfDay: TimeOfDay;
  lineup: TeamLineup;
  drsReviewsOverride?: number;
}
```

### Required Transport Implementations (`apps/web/src/transport/*`)
- `localAiTransport.ts`: `export function createLocalAiTransport(options: LocalTransportOptions): MatchTransport;`
- `passAndPlayTransport.ts`: `export function createPassAndPlayTransport(options: LocalTransportOptions): MatchTransport;`
- `socketTransport.ts`: `export function createSocketTransport(options: SocketTransportOptions & { socket?: unknown }): MatchTransport;` (plus queue/room lobby helper functions: `joinMatchmakingQueue`, `createPrivateRoom`, `joinPrivateRoom`).
- `webrtcTransport.ts`: `export function createWebRtcTransport(options: ...): MatchTransport;` plus zero-server helpers `encodeSdpBundle`, `decodeSdpBundle`.

---

## 7. Socket.io Protocol & Server REST API (`apps/server`)

### 7.1 Socket.io Event Maps (Client ↔ Server)

All Socket.io event names below match `BLUEPRINT.md` Section 8 verbatim.

```ts
export interface QueueJoinPayload extends OnlineMatchSetupRequest {}

export interface RoomCreatePayload extends OnlineMatchSetupRequest {}

export interface RoomJoinPayload {
  roomCode: string; // 6-digit string e.g. "482913"
  playerId: string;
  displayName: string;
  elo: number;
  lineup: TeamLineup;
}

export interface RoomCreatedPayload {
  roomCode: string;
  matchId: string;
  hostSide: TeamSide;
}

export interface MatchStartedPayload {
  matchId: string;
  roomCode?: string;
  state: MatchState;
  yourSide: TeamSide;
  reconnectToken: string;
  opponentDisplayName: string;
  opponentElo: number;
}

export interface MatchStateSyncPayload {
  matchId: string;
  state: MatchState;
  yourSide: TeamSide;
}

export interface TurnBowlCommitPayload {
  matchId: string;
  turnSeq: number;
  commitHash: string;
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface TurnBowlCommittedPayload {
  matchId: string;
  turnSeq: number;
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface TurnBatSubmitPayload {
  matchId: string;
  turnSeq: number;
  bat: BatInput;
}

export interface TurnBowlRevealPayload {
  matchId: string;
  turnSeq: number;
  bowl: BowlInput;
  nonce: string;
}

export interface TurnPhasePayload {
  matchId: string;
  phase: MatchPhase;
  turnSeq: number;
  activeSide: TeamSide;
}

export interface TurnSetFieldPayload {
  matchId: string;
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[];
}

export interface TurnSelectPlayerPayload {
  matchId: string;
  playerId: string;
}

export interface TurnTossChoosePayload {
  matchId: string;
  choice: TossChoice;
}

export interface DrsRequestReviewPayload {
  matchId: string;
  ballId: string;
}

export interface DrsResolvedPayload {
  matchId: string;
  ballId: string;
  drs: DrsData;
  state: MatchState;
}

export interface MatchBallResolvedPayload {
  matchId: string;
  ball: BallEvent; // redacted during DRS_PROMPT!
  state: MatchState;
  drsPrompt?: PendingDrsPrompt;
}

export interface MatchOpponentDisconnectedPayload {
  matchId: string;
  disconnectedSide: TeamSide;
  graceMs: number;
  disconnectedAtMs: number;
}

export interface MatchReconnectPayload {
  matchId: string;
  playerId: string;
  reconnectToken: string;
}

export interface MatchEndedPayload {
  matchId: string;
  summary: MatchSummary;
  state: MatchState;
  eloDelta: number;
  newElo: number;
}

export interface ErrorEventPayload {
  code:
    | 'ROOM_NOT_FOUND'
    | 'ROOM_FULL'
    | 'INVALID_TURN'
    | 'STALE_TURN_SEQ'
    | 'INVALID_COMMIT_REVEAL'
    | 'INVALID_FIELD'
    | 'INVALID_DRS'
    | 'RECONNECT_FAILED'
    | 'BAD_PAYLOAD'
    | 'INTERNAL_ERROR';
  message: string;
  matchId?: string;
}

export interface ClientToServerEvents {
  'queue:join': (payload: QueueJoinPayload) => void;
  'queue:leave': () => void;
  'room:create': (payload: RoomCreatePayload) => void;
  'room:join': (payload: RoomJoinPayload) => void;
  'turn:toss_choose': (payload: TurnTossChoosePayload) => void;
  'turn:bowl_commit': (payload: TurnBowlCommitPayload) => void;
  'turn:bowl_reveal': (payload: TurnBowlRevealPayload) => void;
  'turn:bat_submit': (payload: TurnBatSubmitPayload) => void;
  'turn:set_field': (payload: TurnSetFieldPayload) => void;
  'turn:select_batter': (payload: TurnSelectPlayerPayload) => void;
  'turn:select_bowler': (payload: TurnSelectPlayerPayload) => void;
  'drs:request_review': (payload: DrsRequestReviewPayload) => void;
  'drs:decline_review': (payload: DrsRequestReviewPayload) => void;
  'match:reconnect': (payload: MatchReconnectPayload) => void;
  'match:forfeit': (payload: { matchId: string }) => void;
  'rtc:signal': (payload: WebRtcSignalPayload) => void;
}

export interface ServerToClientEvents {
  'room:created': (payload: RoomCreatedPayload) => void;
  'match:started': (payload: MatchStartedPayload) => void;
  'match:state_sync': (payload: MatchStateSyncPayload) => void;
  'turn:bowl_committed': (payload: TurnBowlCommittedPayload) => void;
  'turn:phase': (payload: TurnPhasePayload) => void;
  'match:ball_resolved': (payload: MatchBallResolvedPayload) => void;
  'drs:resolved': (payload: DrsResolvedPayload) => void;
  'match:opponent_disconnected': (payload: MatchOpponentDisconnectedPayload) => void;
  'match:opponent_reconnected': (payload: { matchId: string; reconnectedSide: TeamSide }) => void;
  'match:ended': (payload: MatchEndedPayload) => void;
  'rtc:signal': (payload: WebRtcSignalPayload) => void;
  'error:event': (payload: ErrorEventPayload) => void;
}
```

### 7.2 Authoritative Turn & Anti-Cheat Flow (`matchRoom.ts`)
1. Bowler emits `turn:bowl_commit` (`commitHash`, public `fieldPreset`, optional `customField`). Server validates ICC legality via `validateField`, stores commit, transitions `AWAIT_BOWL → AWAIT_BAT`, emits `turn:bowl_committed` + `turn:phase`.
2. Batter emits `turn:bat_submit` (`bat`). Server stores bat input, transitions `AWAIT_BAT → AWAIT_REVEAL`, emits `turn:phase` to prompt bowler reveal.
3. Bowler emits `turn:bowl_reveal` (`bowl`, `nonce`). Server verifies `verifyBowlReveal(commit.commitHash, { bowl, nonce })` and that `fieldPreset`/`customField` match commit. On success, server computes deterministic `resolveBall(state, bowl, bat)`, calls `applyBallOutcome(state, ball, { deferDrs: true })`, persists internal full `DrsData`, emits `match:ball_resolved` with `redactDrsForClient(ball)` (plus `drsPrompt` if applicable).
4. During `DRS_PROMPT` (15s server timer), reviewing client emits `drs:request_review` or `drs:decline_review`. Server resolves, broadcasts `drs:resolved` with full unredacted `DrsData` + updated `MatchState`, and continues to next ball / `SELECT_BATTER` / `SELECT_BOWLER` / `INNINGS_BREAK` / `match:ended`.
5. Disconnect grace: on socket drop, emit `match:opponent_disconnected` (`graceMs: 30000`) and start a 30s timer. If `match:reconnect` arrives with valid `reconnectToken`, cancel timer, emit `match:opponent_reconnected` + `match:state_sync`. Otherwise forfeit disconnected side and emit `match:ended`.
6. **Note on `SUPER_OVER` with DRS**: `FORMAT_CONFIGS.SUPER_OVER.drsReviewsPerInnings` is `0` per BLUEPRINT §4.4; passing `drsReviewsOverride: 1` in `room:create` or `queue:join` enables 1 review per innings (used by Socket.io DRS integration tests & custom rooms).

### 7.3 REST Endpoints & SQLite Schema (`apps/server/src/db.ts`)
- `GET /health` → `{ status: 'ok', uptimeSec: number, activeMatches: number, queueSize: number }`
- `GET /api/leaderboard?limit=50` → `{ entries: LeaderboardEntry[] }`
- `GET /api/profile/:playerId` → `{ profile: LeaderboardEntry | null }`

SQLite tables (`better-sqlite3`, WAL mode):
- `profiles (player_id TEXT PRIMARY KEY, display_name TEXT NOT NULL, elo INTEGER NOT NULL DEFAULT 1000, trophies INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`
- `matches (match_id TEXT PRIMARY KEY, format TEXT NOT NULL, fair_play_mode TEXT NOT NULL, stadium_id TEXT NOT NULL, home_player_id TEXT NOT NULL, away_player_id TEXT NOT NULL, winner_side TEXT NOT NULL, summary_json TEXT NOT NULL, completed_at TEXT NOT NULL)`

---

## 8. Canvas Renderer, 14-Joint Rig & Audio Contracts

### 8.1 `MatchCanvas` Props (`apps/web/src/canvas/MatchCanvas.tsx`)

```ts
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
  pendingBowlPreview: Partial<BowlInput> | null; // null when hidden from batter (online/pass-and-play)
  activeRole: 'BAT' | 'BOWL' | 'SPECTATOR';
  drsStage?: DrsStage;
  drsData?: DrsData | null;
  showPitchTimingRing: boolean;
  minimalHud: boolean;
  timingRingProgress?: number | null; // 0..1 shrinking toward pitch bounce point
  ballPhase?: BallAnimPhase;
  cameraModeOverride?: CameraMode;
  jumbotronText?: string | null;
  onBallAnimationComplete?: (ballId: string) => void;
  onCanvasTap?: (worldX: number, worldY: number) => void;
  className?: string;
}

export function MatchCanvas(props: MatchCanvasProps): ReactElement;
```

### 8.2 14-Joint Skeletal Rig Names (`apps/web/src/canvas/rig.ts`)
```ts
export const JOINT_NAMES = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'lShoulder',
  'rShoulder',
  'lElbow',
  'rElbow',
  'lWrist',
  'rWrist',
  'lHip',
  'rHip',
  'lKnee',
  'rKnee',
  'lAnkle',
  'rAnkle',
] as const; // 14 core anatomical limb/head/torso joints (+ spine/neck helpers; batGrip/batTip bone extras)

export type JointName = (typeof JOINT_NAMES)[number] | 'batGrip' | 'batTip';
export type RigPose = Record<JointName, Vec3>;
```
All animation modules (`pacerAnims.ts`, `spinnerAnims.ts`, `batsmanAnims.ts`, `fielderAnims.ts`) MUST return finite, bounded `RigPose` values for every `t ∈ [0, 1]` and both RHB & LHB mirroring.

### 8.3 `soundEngine` API (`apps/web/src/audio/soundEngine.ts`)
Must gracefully no-op in Node/SSR when `AudioContext` is absent.

```ts
export interface SoundEngineApi {
  unlock(): Promise<void>;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  setVolume(volume: number): void; // clamped 0..1
  playBatCrack(intensity?: number, timingGrade?: TimingGrade): void;
  playSnick(): void;
  playPadImpact(): void;
  playTimber(): void;
  playBounce(surface?: 'TURF' | 'ROUGH' | 'CONCRETE'): void;
  playCrowdAmbience(intensity?: number): void;
  stopCrowdAmbience(): void;
  playCrowdCheer(level?: 'FOUR' | 'SIX' | 'WICKET' | 'APPEAL' | 'MILESTONE'): void;
  playDrsBeep(): void;
  playDrsReveal(decision: 'OUT' | 'NOT_OUT'): void;
  playUmpireHorn(): void;
  playCrateOpen(rarity?: PlayerRarity): void;
  playUiTick(): void;
  dispose(): void;
}

export const soundEngine: SoundEngineApi;
```

---

## 9. IndexedDB Schema & Zustand Stores (`apps/web/src/store`)

### 9.1 IndexedDB Schema (`idb`)
- **Database name**: `'pitchcraft-cricket-db'`
- **Version**: `1`
- **Object Stores**:
  - `'profile'` (`keyPath: 'id'`) → key `'local_profile'`, value `UserProfile`
  - `'matchHistory'` (`keyPath: 'matchId'`, index `'byCompletedAt'` on `'completedAtIso'`) → value `MatchSummary`
  - `'tournament'` (`keyPath: 'id'`) → key `'active_tournament'`, value `TournamentState`

```ts
export interface ProfileBackupV1 {
  schemaVersion: 1;
  exportedAtIso: string;
  profile: UserProfile;
  matchHistory: MatchSummary[];
  tournament: TournamentState | null;
}
```

### 9.2 `useProfileStore` (`apps/web/src/store/profileStore.ts`)
(`UseBoundStore`, `StoreApi` imported from `'zustand'`)
```ts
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

export const useProfileStore: UseBoundStore<StoreApi<ProfileStoreState>>;
```

### 9.3 `useMatchStore` (`apps/web/src/store/matchStore.ts`)
```ts
export interface MatchStoreState {
  matchState: MatchState | null;
  localSide: TeamSide;
  latestBall: BallEvent | null;
  ballHistory: BallEvent[];
  drsStage: DrsStage;
  drsData: DrsData | null;
  pendingDrsPrompt: PendingDrsPrompt | null;
  passDeviceCurtain: { visible: boolean; nextActorSide: TeamSide; role: 'BAT' | 'BOWL' | 'DRS'; label: string } | null;
  connectionStatus: TransportConnectionStatus;
  opponentDisconnected: { graceMs: number; disconnectedAtMs: number } | null;
  matchSummary: MatchSummary | null;
  lastError: { code: string; message: string } | null;
  activeTransport: MatchTransport | null;

  attachTransport(transport: MatchTransport): Promise<void>;
  detachTransport(): Promise<void>;
  submitBowl(bowl: BowlInput): Promise<void>;
  submitBat(bat: BatInput): Promise<void>;
  requestDrsReview(ballId: string): Promise<void>;
  declineDrsReview(ballId: string): Promise<void>;
  setField(preset: FieldPresetId, customField?: FielderCoord[]): Promise<void>;
  selectNewBatter(playerId: string): Promise<void>;
  selectNewBowler(playerId: string): Promise<void>;
  chooseToss(choice: TossChoice): Promise<void>;
  confirmDeviceReady(): Promise<void>;
  forfeitMatch(): Promise<void>;
  setDrsStage(stage: DrsStage): void;
  clearError(): void;
  resetMatch(): Promise<void>;
}

export const useMatchStore: UseBoundStore<StoreApi<MatchStoreState>>;
```

---

## 10. Non-Negotiable Integration Checklist (Phase 6 & 7 Gate)

1. `npm run typecheck` passes cleanly across `@pitchcraft/engine`, `@pitchcraft/web`, and `@pitchcraft/server`.
2. `npm run test` passes:
   - Engine physics, footwork synergy, confidence special unlock, reverse swing after Over 13, bowler stamina fatigue, ICC field validator (all 3 laws), DRS (overturn + Umpire's Call + upheld + UltraEdge spike), Free Hit / Wide / No-Ball / Super Over tie-breaker, Economy pity crates & upgrades, SHA-256 commit-reveal tamper rejection.
   - Skeletal Rig: all pacer, spinner, fielder, and 10 batsman clips + RHB/LHB mirroring yield finite bounded joint coordinates across `t ∈ [0, 1]`.
   - Server Integration: 2 real `socket.io-client` instances complete a full Super Over + 1 DRS review flow via `turn:bowl_commit` → `turn:bat_submit` → `turn:bowl_reveal`, verifying canonical winner, ELO update, and 30s reconnect state sync.
3. `npm run build` outputs clean `apps/web/dist` with `manifest.webmanifest` and `sw.js`, plus compiled `packages/engine/dist` and `apps/server/dist`.
4. `npm run test:e2e` passes on `390×844` viewport with zero console/runtime errors.
