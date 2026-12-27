# PitchCraft Cricket — Top-of-Genre Master Engineering Blueprint & Build Script
### Reverse-Engineered Best-in-Class Mechanics for Google Antigravity + Gemini Helium (Orchestrator + `/swarm` + Max Thinking Effort)

This blueprint fuses the best proven mechanics from top cricket titles (*Real Cricket 24* shotcraft & fielding depth, *Cricket 24* 3D pitch-marker timing, footwork synergy & DRS, *WCC3* stadium atmosphere & ball aging, and *Cricket League* snappy 1v1 pacing) into a **100% free, earn-by-winning, mobile-first PWA** (Capacitor-ready for Android/iOS). It features Super Over / 5-Over / T20 formats, a 14-joint skeletal animation engine for batsmen, pacers, and spinners, full broadcast DRS (UltraEdge + Hawk-Eye), 6 iconic unlockable stadiums, bat upgrades, 36 player cards, and 4 unified play modes (Adaptive AI, Local Pass-and-Play 1v1, Zero-Server WebRTC 1v1, and Authoritative Node.js + Socket.io Online 1v1).

---

## 0. Copy-Paste Antigravity Kickoff Prompt

Save this file as `BLUEPRINT.md` in an empty directory, open **Google Antigravity**, select **Gemini Helium** with **Max Thinking Effort** (Orchestrator mode), and paste this exact prompt:

```text
Read BLUEPRINT.md in full and build the entire PitchCraft Cricket monorepo end-to-end to top-of-genre quality.

Execution Rules:
1. Follow the 7-Phase DAG in Section 11 strictly. Complete Phase 1 sequentially, then run `/swarm` across Phases 2–5 in parallel using the exact module contracts in Sections 2–10, then integrate and verify in Phases 6–7.
2. Zero placeholders, zero mock-only buttons, zero "TODO" stubs, zero static circles or stick figures for players. Every cricket law, 360° batting + footwork + confidence mechanic, 3-step bowling + ball aging + reverse swing + stamina mechanic, 12-preset + custom drag-and-drop field editor (with ICC rule validation & wagon-wheel overlay), 3-stage broadcast DRS (No-Ball + UltraEdge + Hawk-Eye + Umpire's Call), 6 iconic stadiums, 14-joint skeletal animation tree (pacer, spinner, RHB/LHB batsman, keeper, diving fielder), win-only economy, and all 4 play modes must be fully implemented and wired.
3. Every TypeScript interface, physics formula, Socket event, and acceptance test in BLUEPRINT.md is binding.
4. Do not declare completion until `npm run typecheck`, `npm run test`, `npm run build`, Socket.io 1v1 integration tests, and Playwright mobile E2E tests (390x844) all pass with zero console or runtime errors.
```

---

## 1. Core Product Pillars & Genre-Leading Design Philosophy

1. **100% Free, Earn-by-Winning Economy**: Zero real-money store, zero ads-for-power, zero crate wait-timers. Every bat, player card, upgrade, and stadium is unlocked exclusively via match wins, skill milestones, and win streaks.
2. **Tactile Pro Controls That Scale From Casual to Mastery**:
   - **Batting**: 360° continuous shot wheel + Footwork axis (`Front`, `Back`, `Step Out`) + 4 Shot-Pace tiers (`Defend`, `Timed Ground`, `Power Loft`, `Unorthodox Special`) + Batter Confidence meter + 3D pitch-bounce timing ring.
   - **Bowling**: Free 22-yard pitch reticle (including wearing rough patches) + Seam/Rev intensity dial + Dual-Phase Pace/RPM & Crease Release meter + Ball Condition / Reverse Swing + Bowler Stamina.
   - **Captaincy**: 12 tactical field presets + 360° drag-and-drop custom field editor with live ICC legality checks, 3 saveable custom presets, and a live batter wagon-wheel overlay.
3. **Full Broadcast Immersion**: 3-stage **DRS** (Front-Foot No-Ball → UltraEdge Snicko waveform → 3D Hawk-Eye with Umpire's Call), **6 unlockable world stadiums** with Day → Dusk → Night transitions, dew factor, big-screen Jumbotron, and a **14-joint 2.5D skeletal animation system** locked at 60 FPS.
4. **Single Deterministic Engine + Fair-Play 1v1**: Pure TypeScript `packages/engine` shared across client and server, with **My Squad Mode** and **Equalized Pro Mode** toggleable on every 1v1 match.

---

## 2. Monorepo Structure & Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Monorepo** | npm workspaces + TypeScript 5.7 (strict) | Shared types & deterministic engine across web and server |
| **Shared Engine** | Pure TypeScript + Web Crypto / Node `crypto` | 3D kinematics, ball aging, DRS umpire error/Hawk-Eye, fielding solver, AI, economy |
| **Frontend PWA** | React 19 + Vite 6 + Tailwind CSS v4 + Zustand + `idb` | Mobile-first UI, 60fps 2.5D skeletal Canvas engine, Web Audio SFX, IndexedDB |
| **PWA & Native** | `vite-plugin-pwa` + Capacitor 6 (`haptics`, `status-bar`) | Installable offline PWA + Android APK/AAB & iOS Xcode project |
| **Realtime Server** | Node.js 22 + Express + Socket.io 4 + `better-sqlite3` | ELO matchmaking, 6-digit rooms, authoritative resolution, WebRTC signaling, leaderboards |
| **Testing** | Vitest + Supertest/Socket.io-client + Playwright | Unit physics/rules/DRS tests, 2-client 1v1 integration tests, mobile viewport E2E |

```text
pitchcraft-cricket/
├── package.json
├── tsconfig.base.json
├── BLUEPRINT.md
├── packages/engine/
│   ├── src/
│   │   ├── types.ts              # All canonical interfaces & enums
│   │   ├── constants.ts          # Pitch dimensions, gravity, format configs, reward tables
│   │   ├── rng.ts                # Seeded Mulberry32 PRNG (deterministic across peers/server)
│   │   ├── physics.ts            # 3D ball flight, swing/reverse-swing/spin, footwork synergy, confidence, stamina
│   │   ├── drs.ts                # Umpire human-error model, UltraEdge spike generator, Hawk-Eye Umpire's Call solver
│   │   ├── fielding.ts           # 12 presets, custom field ICC validator, intercept & dive solver
│   │   ├── rules.ts              # Full cricket state machine (overs, extras, ball shine, dew, DRS reviews, Super Over)
│   │   ├── ai.ts                 # 4-tier adaptive AI (wagon-wheel targeting, DRS review logic, chase pacing)
│   │   ├── catalog.ts            # 36 player cards, 5 bat tiers, 12 traits, 6 stadiums, 4 pitch types
│   │   ├── economy.ts            # Win payouts, streak multipliers, crates + pity system, upgrades, ELO
│   │   ├── commitReveal.ts       # SHA-256 commit-reveal helpers for anti-cheat 1v1
│   │   └── index.ts
│   └── tests/
├── apps/web/
│   ├── capacitor.config.ts
│   ├── vite.config.ts            # vite-plugin-pwa manifest & Workbox offline precaching
│   └── src/
│       ├── audio/soundEngine.ts  # Procedural Web Audio SFX (bat crack, snick, pad, timber, crowd, DRS beep, horn)
│       ├── canvas/
│       │   ├── projection.ts     # 3D stadium meters (x,y,z) -> 2D broadcast screen projection
│       │   ├── cameraDirector.ts # Spring-damped broadcast camera (run-up, impact zoom, outfield track, DRS zoom)
│       │   ├── stadiumRenderer.ts# 6 unique stadium silhouettes, Day/Dusk/Night floodlights, Jumbotron, crowd wave, rough patches
│       │   ├── rig.ts            # 14-joint 2.5D skeletal rig, depth-sorted anatomical renderer & ground shadows
│       │   ├── animations/
│       │   │   ├── keyframeEngine.ts # Cubic-Bezier pose interpolation, cross-fade blending & RHB/LHB mirroring
│       │   │   ├── pacerAnims.ts     # Ball shine, sprint run-up, bound/gather, whip release, reverse-swing/bouncer/yorker/slower cues
│       │   │   ├── spinnerAnims.ts   # Rhythmic 4-step approach, side-on coil, finger-flick vs wrist-whip release, HOWZAT appeal
│       │   │   ├── batsmanAnims.ts   # Stance, trigger, 10 strokes (incl. Helicopter, Ramp/Dilscoop, Reverse Sweep, Upper Cut), dive slide
│       │   │   └── fielderAnims.ts   # Keeper crouch/stump, fielder sprint, full-stretch dive catch, relay throw
│       │   ├── fxRenderer.ts     # 3D pitch-bounce timing ring, bat smear fans, ball ribbons, turf dust, sparks, flying bails
│       │   └── MatchCanvas.tsx   # 60fps requestAnimationFrame loop + hit-stop + camera shake
│       ├── transport/
│       │   ├── types.ts          # Unified MatchTransport interface (incl. DRS review events)
│       │   ├── localAiTransport.ts
│       │   ├── passAndPlayTransport.ts
│       │   ├── webrtcTransport.ts# STUN + 6-digit relay OR zero-server compressed SDP/QR
│       │   └── socketTransport.ts# Socket.io client with reconnect resync
│       ├── store/
│       │   ├── profileStore.ts   # IndexedDB persistence, starter XI, 3 custom field slots, backup export/import
│       │   └── matchStore.ts     # Active match state, confidence/stamina/ball-shine HUD, DRS state, replay buffer
│       ├── screens/
│       │   ├── HomeScreen.tsx
│       │   ├── MatchSetupScreen.tsx
│       │   ├── LiveMatchScreen.tsx
│       │   ├── SquadScreen.tsx
│       │   ├── BatWorkshopScreen.tsx
│       │   ├── StadiumsScreen.tsx
│       │   ├── ArenaLobbyScreen.tsx
│       │   ├── TournamentScreen.tsx
│       │   └── LeaderboardScreen.tsx
│       └── components/
│           ├── BattingProDeck.tsx    # 360° shot wheel + Footwork selector + 4 Shot-Pace tiers + Confidence meter + Minimal HUD toggle
│           ├── BowlingProDeck.tsx    # Pitch reticle + Rough-patch/Weak-zone overlay + Seam/Rev dial + Dual-Phase Pace/Release meter
│           ├── FieldEditorModal.tsx  # 12 presets + 360° drag-and-drop fielders + ICC validator + 3 custom slots + Wagon-Wheel overlay
│           ├── DrsBroadcastModal.tsx # 15s Review prompt + 3-stage No-Ball / UltraEdge Snicko / 3D Hawk-Eye + Jumbotron reveal
│           ├── AnalyticsModal.tsx    # Wagon Wheel, Pitch Map, Manhattan & Worm charts, Full Scorecard
│           ├── CrateRevealModal.tsx  # Animated crate opening with rarity glow & duplicate bar
│           └── PassDeviceCurtain.tsx # Privacy overlay for Local 1v1 pass-and-play
├── apps/server/
│   ├── Dockerfile
│   ├── render.yaml
│   └── src/
│       ├── index.ts              # Express + Socket.io + health endpoint
│       ├── matchmaking.ts        # ELO queue (expanding window) + 6-digit private room codes
│       ├── matchRoom.ts          # Authoritative turn + DRS review state machine + 30s reconnect grace
│       ├── signaling.ts          # Lightweight WebRTC offer/answer/ICE relay by 6-digit code
│       └── db.ts                 # SQLite profiles, match history & global ELO leaderboard
└── e2e/
    └── cricket.spec.ts           # Playwright mobile viewport (390x844) full-flow verification
```

---

## 3. Canonical Data Schemas (`packages/engine/src/types.ts`)

```ts
export type MatchFormat = 'SUPER_OVER' | 'FIVE_OVER' | 'T20';
export type PitchType = 'FLAT' | 'GREEN_SEAMER' | 'DRY_TURNER' | 'BALANCED';
export type TimeOfDay = 'DAY' | 'DUSK' | 'NIGHT' | 'DYNAMIC_DUSK_TO_NIGHT';
export type StadiumId = 'MUMBAI_BOWL' | 'MELBOURNE_COLOSSEUM' | 'LONDON_PAVILION' | 'CHENNAI_FORTRESS' | 'HIMALAYAN_ARENA' | 'WORLD_XI_DOME';
export type PlayMode = 'AI' | 'PASS_AND_PLAY' | 'WEBRTC' | 'SOCKET';
export type AiDifficulty = 'ROOKIE' | 'CLUB' | 'PRO' | 'LEGEND';
export type FairPlayMode = 'MY_SQUAD' | 'EQUALIZED_PRO';

export type PlayerRarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGEND';
export type PlayerRole = 'OPENER' | 'ANCHOR' | 'FINISHER' | 'PACE' | 'SPIN' | 'ALL_ROUNDER' | 'KEEPER';
export type BowlerStyle = 'FAST' | 'MEDIUM_FAST' | 'OFF_SPIN' | 'LEG_SPIN';

export type DeliveryType =
  | 'FAST_STRAIGHT' | 'OUTSWINGER' | 'INSWINGER' | 'REVERSE_SWING' | 'BOUNCER' | 'KNUCKLE_SLOWER' | 'OFF_CUTTER' | 'LEG_CUTTER' | 'YORKER'
  | 'OFF_BREAK' | 'LEG_BREAK' | 'GOOGLY' | 'DOOSRA' | 'CARROM_BALL' | 'TOP_SPINNER' | 'ARM_BALL' | 'SLIDER' | 'FLIGHTED';

export type FootworkChoice = 'FRONT_FOOT' | 'BACK_FOOT' | 'STEP_OUT';
export type ShotPaceTier = 'DEFEND' | 'TIMED_GROUND' | 'POWER_LOFT' | 'UNORTHODOX_SPECIAL';

export type ShotAnimStyle =
  | 'FORWARD_DEFENSE' | 'COVER_DRIVE' | 'STRAIGHT_DRIVE' | 'BACKFOOT_CUT'
  | 'PULL_HOOK' | 'SWEEP_SLOG' | 'LOFT_SIX'
  | 'HELICOPTER_SHOT' | 'DILSCOOP_RAMP' | 'REVERSE_SWEEP' | 'UPPER_CUT'
  | 'PLAY_AND_MISS' | 'THICK_EDGE';

export type FieldPresetId =
  | 'POWERPLAY_ATTACK' | 'BALANCED' | 'DEATH_BOUNDARY' | 'SPIN_TRAP'
  | 'OFF_SIDE_RING' | 'ALL_OUT_ATTACK' | 'TEST_THREE_SLIPS' | 'BODYLINE_LEG_TRAP'
  | 'YORKER_STRAIGHT_SCREEN' | 'LEFT_HANDER_SPIN_CAGE' | 'SINGLE_SAVER_RING' | 'CUSTOM_1' | 'CUSTOM_2' | 'CUSTOM_3';

export type DismissalType = 'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED';
export type HawkEyeVerdict = 'IN_LINE' | 'OUTSIDE_OFF' | 'OUTSIDE_LEG' | 'HITTING' | 'MISSING' | 'UMPIRES_CALL';

export interface FielderCoord {
  id: string;
  label: string;
  x: number; // meters from pitch center (-65..+65)
  y: number; // meters from batting crease (-45..+65)
}

export interface BowlInput {
  deliveryType: DeliveryType;
  pitchX: number;         // -1.35m (leg wide) to +1.35m (off wide)
  pitchY: number;         // 0.0m (yorker) to 11.5m (bouncer)
  seamOrRevDial: number;  // 0.0 (max control) to 1.0 (max swing/RPM spin)
  paceEffort: number;     // 0.0..1.0 (0.78..0.92 = green/gold express zone; >0.94 = No-Ball/spray risk)
  releaseTiming: number;  // -1.0 (early) to +1.0 (late); 0 = dead center
  aftertouchX: number;    // -1.0..+1.0 subtle late seam/drift tweak
  fieldPreset: FieldPresetId;
  customField?: FielderCoord[]; // 9 outfielder positions when using custom/edited field
}

export interface BatInput {
  shotAngleDeg: number;   // Continuous 0..360° around crease (0° = straight down ground)
  footwork: FootworkChoice;
  shotPace: ShotPaceTier;
  timingDeltaMs: number;  // 0 = dead-center perfect; negative = early; positive = late
  attemptedRuns: number;  // 0..3 interactive running trigger
  triggerDive: boolean;   // Emergency bat-slide dive on tight run-outs
}

export interface DrsData {
  reviewable: boolean;
  onFieldCall: 'OUT' | 'NOT_OUT';
  trueOutcome: 'OUT' | 'NOT_OUT';
  frontFootNoBall: boolean;
  ultraEdgeSamples: number[]; // 64 normalized audio samples (spike > 0.72 = edge detected)
  edgeDetected: boolean;
  hawkEye?: {
    pitching: HawkEyeVerdict;
    impact: HawkEyeVerdict;
    wickets: HawkEyeVerdict;
    projectedPoints: Array<{ x: number; y: number; z: number }>;
  };
  finalDecision: 'OUT' | 'NOT_OUT';
  reviewRetained: boolean; // True on overturned OR Umpire's Call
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
  footworkMatch: 'SYNERGY' | 'NEUTRAL' | 'MISMATCH';
  timingGrade: 'TOO_EARLY' | 'EARLY' | 'GOOD' | 'PERFECT' | 'LATE' | 'TOO_LATE' | 'MISSED';
  isNoBall: boolean;
  isWide: boolean;
  isFreeHit: boolean;
  runsOffBat: number;
  extraRuns: number;
  extraType?: 'WD' | 'NB' | 'B' | 'LB';
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  dismissal?: {
    type: DismissalType;
    fielderId?: string;
  };
  drs?: DrsData;
  trajectoryPoints: Array<{ x: number; y: number; z: number; t: number }>;
  landingPoint: { x: number; y: number };
  commentary: string;
}
```

---

## 4. Deep Batting, Bowling, Fielding & DRS Mechanics (`packages/engine`)

### 4.1 Pro Batting Controls & Confidence System (`physics.ts`, `BattingProDeck.tsx`)
Reverse-engineered from *Real Cricket 24* + *Cricket 24*:
- **Continuous 360° Shot Wheel**: Drag or tap anywhere on the radial wheel (`0°–360°`) so players can thread exact gaps between cover and point or fine leg and square leg — never restricted to clunky fixed quadrants.
- **Footwork Synergy Engine**:
  - `pitchY <= 4.2 m` (Yorker / Full): `FRONT_FOOT` = **SYNERGY (+22% timing window & +14% power)**; `BACK_FOOT` = **MISMATCH (-25% window, +LBW/bowled risk)**.
  - `pitchY >= 7.2 m` (Short / Bouncer): `BACK_FOOT` = **SYNERGY**; `FRONT_FOOT` = **MISMATCH (top-edge pop-up risk)**.
  - `pitchY ∈ (4.2, 7.2)` (Good length): `STEP_OUT` turns a good-length spinner into a half-volley (**SYNERGY** if timed, **STUMPED** risk if missed!).
- **4 Shot-Pace Tiers**:
  1. `DEFEND`: Soft hands, near-zero edge risk, absorbs pressure and builds `+4` Confidence.
  2. `TIMED_GROUND`: Crisp carpet drives/cuts/glances into gaps (`1–4 runs`), builds `+8` Confidence.
  3. `POWER_LOFT`: High-velocity aerial strike (`65m+` Sixes on `PERFECT`), risky pop-up catches on mistiming.
  4. `UNORTHODOX_SPECIAL` (unlocks at **Confidence ≥ 65** OR via batter Signature Trait): Dynamically fires **Helicopter Shot** (vs yorkers), **Dilscoop / Ramp** (vs pace over fine leg), **Reverse Sweep** (vs spin), or **Upper Cut** (vs bouncers) — bypassing packed conventional fields!
- **3D Pitch-Bounce Timing Ring**: Borrowed from *Cricket 24* — as the bowler releases, a glowing concentric ring projects onto the exact bounce point `(pitchX, pitchY)` (Red = Full/Yorker, Amber = Good, Cyan = Short) and contracts toward the center at ball-arrival time. Toggleable **Pro Minimal HUD** lets skilled players time purely off the 3D pitch ring + bowler hand!
- **Batter Confidence (`0–100`)**: Starts at `35`; rises on middled shots/boundaries, drops on dots/play-and-misses/body blows. At `75+`, widens `PERFECT` window by `+15%` and unlocks Special shots.

### 4.2 Pro Bowling Controls, Ball Aging, Rough Patches & Stamina (`physics.ts`, `BowlingProDeck.tsx`)
Reverse-engineered from *Cricket 24* + *Real Cricket 24* + *WCC3*:
- **3-Step Tactile Bowling Loop** (~3.5s per ball):
  1. **Target Reticle + Pitch Intelligence**: Drag the pitch marker across the 22-yard strip. Shows **progressive rough patches** (darkened footmarks outside off/leg where spin turns `+35%` sharper!) and a subtle **Batter Weak-Zone Indicator** after bowling 3+ balls to that batter.
  2. **Delivery + Seam/Rev Dial**: Select delivery (`FAST_STRAIGHT`, `OUTSWINGER`, `INSWINGER`, `REVERSE_SWING`, `BOUNCER`, `YORKER`, `OFF_CUTTER`, `LEG_CUTTER`, `KNUCKLE_SLOWER` for pacers; `OFF_BREAK`, `LEG_BREAK`, `GOOGLY`, `DOOSRA`, `CARROM_BALL`, `TOP_SPINNER`, `ARM_BALL`, `SLIDER`, `FLIGHTED` for spinners) and slide the **Seam/Rev Dial (`0.0–1.0`)** trading raw swing/RPM movement against line-control difficulty.
  3. **Dual-Phase Pace/RPM & Release Meter**:
     - **Arc 1 (Effort / Pace / RPM)**: Lock speed (`125–155 kph` for pacers; `1,600–2,500 RPM` for spinners). Pushing into the top crimson **Overdrive** sliver grants `+6 kph` / `+200 RPM` at a `22%` No-Ball overstep risk!
     - **Arc 2 (Crease Release Timing)**: Center green band nails the exact pixel marker; early/late drifts line toward wide tramlines or leg-side freebies.
- **Ball Condition & Reverse Swing**:
  - Ball `shine` starts at `100%` (Overs 1–6: max conventional swing) → wears to `50%` (Overs 7–13: cutters & grip thrive) → `< 35%` (Overs 14–20 in T20: unlocks **REVERSE_SWING** bending *opposite* to the shiny side at 140+ kph!).
- **Bowler Stamina (`0–100`)**: Bowling consecutive overs or max-effort bouncers drains stamina (`-18` per over); below `40%`, green release zone narrows by `18%` and top pace drops `5 kph` — rewarding real captaincy rotation.

### 4.3 Extreme Fielder Setup & Captaincy (`fielding.ts`, `FieldEditorModal.tsx`)
- **12 Pro Tactical Presets**: `POWERPLAY_ATTACK`, `BALANCED`, `DEATH_BOUNDARY`, `SPIN_TRAP`, `OFF_SIDE_RING`, `ALL_OUT_ATTACK`, `TEST_THREE_SLIPS`, `BODYLINE_LEG_TRAP`, `YORKER_STRAIGHT_SCREEN`, `LEFT_HANDER_SPIN_CAGE`, `SINGLE_SAVER_RING`, plus **3 Saveable Custom Presets** (`CUSTOM_1..3`) persisted in IndexedDB.
- **Full 360° Drag-and-Drop Custom Field Editor**:
  - Drag any of the 9 outfielders freely on a high-res top-down stadium radar showing the 30-yard Powerplay circle, 15-yard catching circle, and boundary rope.
  - **Live ICC Law Validator**: Enforces (a) max 2 outside 30-yd circle in Powerplay / max 5 post-Powerplay, (b) max 5 fielders on leg side, (c) max 2 fielders behind square on leg side. Violating moves snap cleanly back with a concise rule badge.
  - **Live Batter Wagon-Wheel Overlay Toggle**: Project the current batter's scoring lines right onto the field radar so you can plug their exact scoring pockets mid-over!

### 4.4 Full Broadcast DRS — UltraEdge + 3D Hawk-Eye (`drs.ts`, `DrsBroadcastModal.tsx`)
- **Review Allocation**: `2` per innings in T20, `1` per innings in 5-Over (`0` in Super Over). Reviews are **retained** on Overturned decisions AND **Umpire's Call**!
- **Authentic Human Umpire Model**: On-field umpire makes realistic calls with a calibrated `7%` error margin on razor-thin LBWs and faint feather edges so taking a DRS review is genuinely thrilling and tactical.
- **15-Second Review Prompt**: On any close `OUT` (LBW / Caught Behind) or loud `NOT OUT` appeal, a sleek broadcast countdown bar appears (`REVIEW? 15s`) with a `T`-signal button.
- **3-Stage Third Umpire Broadcast Sequence**:
  1. **Front-Foot No-Ball Replay**: Zoomed popping-crease freeze check (`FAIR DELIVERY` / `NO BALL`).
  2. **UltraEdge / Snicko Waveform**: Real-time scrolling oscilloscope graph synced to ball passing bat & pad — flat noise floor vs sharp vertical spike (`edgeDetected = true`).
  3. **3D Ball-Tracking (Hawk-Eye)**: 0.25× slow-motion 3D trajectory ribbon into the stumps illuminating the 3 iconic broadcast boxes: **PITCHING**, **IMPACT**, and **WICKETS** (`IN LINE` / `HITTING` / `UMPIRE'S CALL` / `MISSING`), culminating in the **Stadium Big-Screen `OUT` / `NOT OUT` Reveal**!

---

## 5. 6 Iconic Unlockable Stadiums & Broadcast Atmosphere (`catalog.ts`, `stadiumRenderer.ts`)

All 6 stadiums are **100% free** and unlock via Divisions/Wins, each with distinct boundary dimensions, visual architecture, and pitch/atmosphere behavior:

| Stadium | Free Unlock | Pitch Bias | Boundary Size | Visual Signature & Atmosphere |
| :--- | :--- | :--- | :---: | :--- |
| **1. Mumbai Marine Bowl** | Starter (Unlocked) | Balanced | 62m / 58m | Double-tier circular stands, coastal humid night swing, bright LED ribbon |
| **2. Melbourne Grand Colosseum** | Club Division (500 Trophies) | True Pace Bounce | 74m / 66m | Massive oval bowl, 6 towering floodlight pylons, deep outfield doubles/triples |
| **3. London Heritage Pavilion** | State Division (1,200 Trophies) | Green Seamer | 65m / 56m | Classic white members' pavilion, media pod silhouette, crisp Day/Dusk seam |
| **4. Chennai Chepauk Fortress** | State Division (15 Wins) | Dry Turner | 63m / 59m | Sun-baked clay with rapid rough-patch wear, roaring yellow-gold crowd wave |
| **5. Dharamshala Himalayan Arena** | National Division (2,500 Trophies) | High-Altitude Seam | 61m / 57m | Snow-capped mountain skyline behind stands, crisp dusk clouds, extra ball carry |
| **6. World XI Championship Dome** | Win Knockout Cup | Balanced Pro | 68m / 62m | Futuristic halo-lit LED roof, fireworks & pyro bursts on sixes/wickets, gold podium |

- **Dynamic Day → Dusk → Night Progression**: In T20 matches (`DYNAMIC_DUSK_TO_NIGHT`), Innings 1 plays in golden late-afternoon sun while Innings 2 transitions seamlessly into **Night Floodlights + Dew Factor** (`-12%` spin grip, `+6%` skid onto bat — making the Toss genuinely strategic!).
- **Integrated Stadium Jumbotron**: Live upper-stand big screen displaying `4!`, `6! MAXIMUM`, `50*`, `100*`, and `DRS: DECISION PENDING → OUT / NOT OUT`.

---

## 6. 14-Joint 2.5D Skeletal Rig & Motion Animation Spec (`apps/web/src/canvas`)

Never render players as circles, capsules, or stick figures. Build a **14-joint 2.5D skeletal animation engine** locked at **60 FPS** on mobile (`390×844`):

- **14-Joint Anatomical Rig (`rig.ts`)**: `pelvis, spine, chest, neck, head, l/rShoulder, l/rElbow, l/rWrist, l/rHip, l/rKnee, l/rAnkle` + `batGrip/batTip` bones. Rendered with tapered limbs, jersey accent stripes, batting pads with knee rolls, gloves, helmet + metallic face grille, equipped Bat Tier skin/glow, Painter's Algorithm `depthZ` limb sorting, and soft light-projected ground shadows.
- **Keyframe & Cross-Fade Engine (`keyframeEngine.ts`)**: Cubic-Bezier pose interpolation (`easeInQuad`, `easeOutCubic`, `whipSnap`), 120 ms smooth cross-fade blending between clips, and automatic **LHB / RHB horizontal rig mirroring**.
- **Pacer Motion Tree (`pacerAnims.ts`)**:
  1. *Ball-Shine Idle* at `y = 26.5 m` (rubbing ball on thigh).
  2. *Explosive Sprint Run-Up* (`18°` torso lean, pumping elbows, turf dust puffs behind boots synced to `speedKph`).
  3. *Bound & Gather Leap* (`z = 0.45 m`, high front arm, coiled chest).
  4. *Delivery Stride & Whip Release*: Heavy front-foot brace + turf burst + 3-frame translucent windmill arm-blur arc + distinct visual cues for **Bouncer** (tall bend-the-back), **Yorker** (low sling lunge), **Swing/Reverse Swing** (upright seam + cyan/amber ribbon), and **Knuckle/Slower Ball** (visibly decelerated shoulder & finger-roll cue so sharp batters can read it!).
  5. *Follow-Through & Reactions*: 3-stride deceleration → Fist-Pump Roar on wicket or Hands-on-Head on Six.
- **Spinner Motion Tree (`spinnerAnims.ts`)**:
  1. *Ball-Toss Ready* at `y = 23.0 m`.
  2. *Measured 4-Step Approach* (upright rhythmic jog).
  3. *Side-On Pivot & High-Arm Loop* (`90°` hip coil, skyward front arm).
  4. *Rip Release*: Distinct **Off-Spin Finger-Flick** vs dramatic **Leg-Spin / Googly / Carrom Wrist-Whip** launching a high looping parabolic drift arc with spinning seam rings & violet spin trail.
  5. *Balanced 1-Step Hop & `HOWZAT!` Appeal* (arms thrust upward toward umpire on close LBW/edge).
- **Batsman Motion Tree (`batsmanAnims.ts`)**:
  1. *Athletic Stance & Crease Bat-Tap* + *Pre-Delivery Trigger Press* synced to bowler gather.
  2. *10 Distinct Cricket Strokes*: `FORWARD_DEFENSE`, `COVER_DRIVE` / `STRAIGHT_DRIVE` (holds textbook high-elbow pose on `PERFECT`), `BACKFOOT_CUT`, `PULL_HOOK`, `SWEEP_SLOG` (drops onto back knee with turf puff), `LOFT_SIX` (dance down track + curved bat-speed smear fan + 60 ms hit-stop), plus 4 **Unorthodox Specials** (`HELICOPTER_SHOT` whip-twirl, `DILSCOOP_RAMP` knee-drop paddle over keeper, `REVERSE_SWEEP` switch-grip slash, `UPPER_CUT` ramped over third man), plus `PLAY_AND_MISS` / `THICK_EDGE`.
  3. *Sprinting, Diving Bat-Slide & Milestone Celebrations*: Full sprint between creases, horizontal **sliding dive** with dust cloud on tight Run-Outs, and helmet-off bat raise on 50/100.
- **Keeper, Fielders, Camera Director & Physics Bails (`fielderAnims.ts`, `cameraDirector.ts`, `fxRenderer.ts`)**:
  - Diving one-handed outfield catches, keeper stumping flicks, spring-damped broadcast camera (`BOWLER_RUNUP → DELIVERY_FOCUS → PERFECT_IMPACT → OUTFIELD_TRACK → WICKET_ZOOM → HAWK_EYE_REPLAY`), physics-simulated cartwheeling stumps & spinning bails, and procedural Web Audio SFX (`soundEngine.ts`).

---

## 7. 100% Free Earn-by-Winning Economy & Progression (`economy.ts`, `catalog.ts`)

| Match Format | Win Coins | Loss Coins | Win Trophies | Loss Trophies | Willow Tokens (Win) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Super Over** | 150 | 40 | +25 | -10 | +2 |
| **Quick 5-Over** | 400 | 100 | +45 | -18 | +5 |
| **Full T20** | 1,200 | 250 | +90 | -30 | +14 |

- **Multipliers & Milestones**: Online 1v1 wins pay `1.5×` Coins/Tokens; Win Streak pays `+20%` per win (max `+100%`); Milestones pay Fifty (`+100`), Century (`+300`), 3-Fer (`+120`), 5-Fer (`+350`), Hat-Trick (`+400`), Maiden (`+75`), Successful DRS Overturn (`+50`).
- **Instant-Open Victory Crates (Zero Timers + Pity Counter)**:
  - **Bronze** (1 Win): 100 Coins, 2 Willow Tokens, 2 Common (15% Rare).
  - **Silver** (3-Win Streak or 5-Over Win): 300 Coins, 5 Tokens, 2 Common + 1 Rare (20% Epic).
  - **Gold** (T20 Win or 3 Online 1v1 Wins): 700 Coins, 12 Tokens, 2 Rare + 1 Epic (20% Legend).
  - **Championship** (4-Match Knockout Cup Win): 1,500 Coins, 25 Tokens, 2 Rare + 2 Epic + 1 Legend.
  - *Pity*: Guaranteed Epic every 5th crate; guaranteed Legend every 15th crate.
- **5-Tier × 10-Level Bat Workshop**: Kashmir Willow (Starter) → Classic English Willow (5 Wins) → Pro Grade-1 (Club Div / 15 Wins) → Carbon-Core Striker (10 Online/Pro AI Wins) → Legend Master Blade (Championship Cup). Cost: $\text{round}(120 \times \text{tierMult} \times 1.42^{L-1})$ Coins + $\text{round}(2 \times \text{tierIdx} + L)$ Willow Tokens. Scales Sweet Spot, Power, Loft Control, Edge Protection, and unlocks Lv 5 grip skins & Lv 10 golden/electric bat trails.
- **36-Player Card Roster & 12 Traits**: 16 Common (11 starter XI), 10 Rare, 6 Epic, 4 Legend; Lv 1→10 upgrades with duplicate cards + coins; Lv 4 & Lv 8 Signature Traits hooked directly into `physics.ts` and `fielding.ts`.

---

## 8. Unified 4-Mode Multiplayer & Anti-Cheat Protocol

All 4 modes implement `MatchTransport` (`AI`, `PASS_AND_PLAY`, `WEBRTC`, `SOCKET`), including synchronized DRS review triggers:
- **Commit-Reveal Anti-Cheat (WebRTC & Socket.io)**: Bowler sends `SHA-256(bowlInput + nonce)` + public `fieldPreset/customField` → Batter locks `batInput` → Bowler reveals `{ bowlInput, nonce }` → Server (Socket.io) or Peer (WebRTC) verifies hash and executes deterministic `resolveBall`.
- **Socket.io Events (`apps/server`)**: `queue:join`, `room:create`, `room:join`, `match:started`, `turn:bowl_commit`, `turn:bowl_reveal`, `turn:bat_submit`, `drs:request_review`, `drs:resolved`, `match:ball_resolved`, `match:opponent_disconnected` (30s reconnect grace), `match:reconnect`, and `rtc:signal`.
- **Zero-Server WebRTC**: Public STUN (`stun:stun.l.google.com:19302`) via either 6-digit relay OR pure zero-server compressed Base64 SDP / QR Invite & Reply codes.
- **Local 1v1 Pass-and-Play**: Full-screen `PassDeviceCurtain.tsx` hides bowler's pitch reticle & delivery before batter taps Ready.

---

## 9. Mobile-First UI, PWA & Capacitor Packaging

- **Portrait Ergonomics (`390×844`)**: Top 10% Broadcast Scorebar (with ball-shine, stamina & DRS review dots) + Middle 55% 60fps 2.5D Stadium Canvas & Jumbotron + Bottom 35% Pro Control Deck (`BattingProDeck` / `BowlingProDeck` / `Run & Dive`).
- **Offline Persistence**: IndexedDB (`idb`) auto-save (profile, squad, bat levels, 3 custom field presets, stadium unlocks, match history) + JSON Export/Import.
- **PWA + Capacitor**: `vite-plugin-pwa` offline Workbox precaching + `capacitor.config.ts` (`com.pitchcraft.cricket`) with haptic feedback on bat contact, wickets, DRS reveals, and crates + `apps/server/Dockerfile` & `render.yaml` for free deployment.

---

## 10. Antigravity 7-Phase Execution DAG & `/swarm` Plan

| Phase | Owner | Deliverable & Exit Criteria |
| :---: | :--- | :--- |
| **Phase 1** | Orchestrator | Scaffold monorepo, `tsconfig.base.json`, Tailwind v4, Vite + PWA, Capacitor, Vitest, Playwright. `npm run typecheck` passes. |
| **Phase 2** | Swarm Worker A (`engine`) | Implement `packages/engine`: 3D kinematics, footwork synergy, confidence, ball aging/reverse swing, stamina, `drs.ts` (umpire error + UltraEdge + Hawk-Eye Umpire's Call), 12 field presets + ICC validator, 36 cards, 5 bats, 6 stadiums, 4-tier AI, economy + pity crates, commit-reveal. **Exit**: 55+ Vitest tests passing. |
| **Phase 3** | Swarm Worker B (`graphics+anim+audio`) | Implement `projection.ts`, `cameraDirector.ts`, 6-stadium `stadiumRenderer.ts` (Day/Dusk/Night + Jumbotron + rough patches), 14-joint `rig.ts`, `keyframeEngine.ts`, `pacerAnims.ts`, `spinnerAnims.ts`, `batsmanAnims.ts` (10 strokes + dive), `fielderAnims.ts`, `fxRenderer.ts` (3D pitch-bounce ring, smears, trails, flying bails), `MatchCanvas.tsx`, and `soundEngine.ts`. |
| **Phase 4** | Swarm Worker C (`ui+economy`) | Implement `profileStore.ts`, all 9 screens (including `StadiumsScreen`), `BattingProDeck`, `BowlingProDeck`, `FieldEditorModal` (drag-and-drop + ICC checks + wagon-wheel overlay), `DrsBroadcastModal` (3-stage sequence), `AnalyticsModal`, `CrateRevealModal`, `PassDeviceCurtain`. |
| **Phase 5** | Swarm Worker D (`multiplayer`) | Implement `apps/server` (Express + Socket.io + SQLite + ELO queue + 6-digit rooms + authoritative turn & DRS resolution + WebRTC signaling + Dockerfile/render.yaml) and all 4 `apps/web/src/transport/*` adapters. **Exit**: 2-client Socket.io Super Over + DRS integration test passes. |
| **Phase 6** | Orchestrator | Wire all transports, skeletal Canvas, DRS, Stadiums, Audio, Economy, and Screens. Verify `npm run dev` launches client + server with one command. |
| **Phase 7** | Orchestrator (QA Gate) | Run full automated verification suite (Section 11) and fix every failure before completion. |

---

## 11. Mandatory Automated Verification Gate (Must Pass 100%)

1. **Type Safety**: `npm run typecheck` — zero TypeScript errors across `engine`, `web`, and `server`.
2. **Engine, DRS, Field Validator & Animation Unit Tests (`vitest`)**:
   - Footwork synergy vs mismatch multipliers; Confidence unlock of Unorthodox Specials; Ball shine degradation unlocking Reverse Swing after Over 13; Bowler stamina fatigue curve.
   - ICC Field Validator rejects >2 outside 30-yd circle in Powerplay, >5 on leg side, and >2 behind square leg.
   - DRS: Umpire's Call retains review; Overturned decision flips match wickets & retains review; Upheld review decrements team review count; UltraEdge detects thin edge spike.
   - Cricket laws: Free Hit immunity (only Run-Out allowed), Wide, No-Ball, Super Over tie-breaker, Economy pity crates & upgrades, Commit-Reveal tamper rejection.
   - Skeletal Rig: All pacer, spinner, and 10 batsman clips + RHB/LHB mirroring produce finite bounded joint coordinates across `t ∈ [0, 1]`.
3. **Multiplayer Server Integration Test (`vitest`)**:
   - Spin up `/apps/server`, connect 2 `socket.io-client` instances, complete a full Super Over + 1 DRS review flow via `turn:bowl_commit` → `turn:bat_submit` → `turn:bowl_reveal`, verify canonical winner, ELO update, and 30s reconnect state sync.
4. **Playwright Mobile E2E (`390×844` viewport)**:
   - Verify zero console errors and animated non-blank `<canvas>` frames across both a Pace over and a Spin over.
   - Open `FieldEditorModal`, drag a fielder, verify ICC rule enforcement and save to `CUSTOM_1`.
   - Trigger a DRS review and verify all 3 broadcast stages (No-Ball → UltraEdge → Hawk-Eye) render and resolve cleanly.
   - Play a full Super Over vs AI → claim Victory Crate → upgrade Kashmir Willow to Lv 2 → upgrade a Player Card → reload page → assert IndexedDB persistence.
   - Test Local 1v1 `PassDeviceCurtain` AND 2-context Online 1v1 6-digit Room Code synchronization.
5. **Production & Native Build Check**:
   - `npm run build` outputs a clean PWA with `manifest.webmanifest` and `sw.js`, plus `README.md` with `npm run dev`, Capacitor Android/iOS build commands, and free Render deploy steps.
