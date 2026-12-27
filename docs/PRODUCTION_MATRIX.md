# PitchCraft Cricket — Production Traceability & Delivery Governance Matrix

**Document Owner**: Head of Production & Delivery Lead (Level 4)  
**Source of Truth**: [BLUEPRINT.md](file:///home/antigravity/MacXico/One/BLUEPRINT.md) (Sections 0–11, binding contract)  
**Target Monorepo**: `/home/antigravity/MacXico/One` (`@pitchcraft/engine`, `@pitchcraft/web`, `@pitchcraft/server`)  
**Status**: Active Baseline — Pre-Phase 2 Swarm Gate  

> **Mission**: Guarantee 100% traceability from every bullet point, enum, formula, Socket event, screen, modal, asset, and verification check in `BLUEPRINT.md` to concrete source files, owner roles, acceptance criteria, and automated tests — with **zero dropped features**, **zero mock-only buttons**, and **zero `TODO` stubs**.

---

## 1. Governance Legend, Roles & Current Scaffold Baseline

### 1.1 Owner Role Taxonomy
| Role Code | Scope / Swarm Assignment | Primary Workspace |
| :--- | :--- | :--- |
| **`Orchestrator`** | Phase 1 scaffold, Phase 6 full wiring, `README.md`, CI/dev scripts, Phase 7 final gate | Repo root, `scripts/`, `apps/web/src/App.tsx`, `main.tsx` |
| **`Engine`** | Swarm Worker A — pure deterministic TS engine & unit tests (no DOM/Node-only APIs) | `packages/engine/src/*`, `packages/engine/tests/*` |
| **`Graphics+Audio`** | Swarm Worker B — 3D projection, camera, 6 stadiums, 17/14-joint rig, anims, FX, procedural Web Audio | `apps/web/src/canvas/*`, `apps/web/src/audio/*` |
| **`UI+Economy`** | Swarm Worker C — IndexedDB stores, 9 screens, 7 modals/decks, responsive `390×844` layout, zero dead buttons | `apps/web/src/store/*`, `apps/web/src/screens/*`, `apps/web/src/components/*` |
| **`Multiplayer`** | Swarm Worker D — Express/Socket.io/SQLite server, commit-reveal, 4 transports, WebRTC, Docker/Render | `apps/server/*`, `apps/web/src/transport/*` |
| **`QA Auditor`** | Cross-cutting verification gate, Playwright E2E, visual screenshot review, mock-button audit | `e2e/cricket.spec.ts`, integration & visual audits |

### 1.2 Verification Method Codes
| Code | Command / Mechanism | Artifact / Threshold |
| :--- | :--- | :--- |
| **`TYPECHECK`** | `npm run typecheck` | Zero TS errors across `engine`, `web`, `server` (`strict: true`) |
| **`VITEST_UNIT`** | `npm run test:engine` / `npm run test:web` | Pure unit tests (`packages/engine/tests/*` — 55+ tests; `apps/web/src/**/*.test.ts` — node env) |
| **`SOCKET_INT`** | `npm run test:server` | Express/Supertest + 2 live `socket.io-client` instances against `apps/server` |
| **`PLAYWRIGHT_E2E`** | `npm run test:e2e` | Chromium mobile `390×844`, `deviceScaleFactor: 2`, `isMobile: true`, `hasTouch: true`, zero console/page errors |
| **`VISUAL_AUDIT`** | Playwright screenshot capture + manual/pixel inspection | Non-blank animated canvas diffs, anatomical rig (no circles/sticks), clean `390×844` layout |
| **`BUILD_CHECK`** | `npm run build` / `docker build` / `npx cap sync` | `dist/` bundles, `manifest.webmanifest`, `sw.js`, valid Docker image & Capacitor config |

### 1.3 Phase Execution DAG (BLUEPRINT Sec 10)
```mermaid
flowchart TD
    P1["Phase 1: Orchestrator — Monorepo Scaffold & Typecheck (In Progress / Scaffold Present)"]
    P2["Phase 2: Engine — packages/engine (55+ Vitest tests)"]
    P3["Phase 3: Graphics+Audio — Canvas, 6 Stadiums, Rig, Anims, FX, Web Audio"]
    P4["Phase 4: UI+Economy — Stores, 9 Screens, 7 Modals/Decks"]
    P5["Phase 5: Multiplayer — apps/server, SQLite, 4 Transports, Docker/Render"]
    P6["Phase 6: Orchestrator — End-to-End Integration, npm run dev & README.md"]
    P7["Phase 7: QA Auditor + Orchestrator — Full Verification Gate (Sec 11)"]

    P1 --> P2
    P1 --> P3
    P1 --> P4
    P1 --> P5
    P2 --> P6
    P3 --> P6
    P4 --> P6
    P5 --> P6
    P6 --> P7
```

### 1.4 Current Scaffold Inventory (Verified on Disk)
Already scaffolded at baseline:
- Root: [package.json](file:///home/antigravity/MacXico/One/package.json), [tsconfig.base.json](file:///home/antigravity/MacXico/One/tsconfig.base.json), [playwright.config.ts](file:///home/antigravity/MacXico/One/playwright.config.ts), [scripts/dev.mjs](file:///home/antigravity/MacXico/One/scripts/dev.mjs), [BLUEPRINT.md](file:///home/antigravity/MacXico/One/BLUEPRINT.md)
- `packages/engine`: `package.json`, `tsconfig.json`, `tsconfig.build.json` (`src/` and `tests/` pending)
- `apps/web`: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `capacitor.config.ts`, `public/icon.svg` (`src/` pending)
- `apps/server`: `package.json`, `tsconfig.json`, `tsconfig.build.json` (`src/`, `tests/`, `Dockerfile`, `render.yaml` pending)
- `e2e/`: empty (`cricket.spec.ts` pending)
- `docs/`: created (`PRODUCTION_MATRIX.md` authored by this document)

---

## 2. Master Requirements Traceability Matrix (Sections 1–11)

### 2.1 Core Pillars, Monorepo & Canonical Schemas (Sec 0–3)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `ARCH-01` | 0, 2, 10 | npm workspaces monorepo (`@pitchcraft/engine`, `@pitchcraft/web`, `@pitchcraft/server`), TS 5.7 strict, single `npm run dev` launcher | `package.json`, `tsconfig.base.json`, `scripts/dev.mjs` | `Orchestrator` | Workspaces resolve `@pitchcraft/engine`; `npm run typecheck` exits 0; `npm run dev` runs web (5173) + server (4000) | `TYPECHECK`, `BUILD_CHECK` |
| `ARCH-02` | 0, 1 | Zero placeholders, zero `TODO` stubs, zero mock-only buttons, zero circle/stick players | Repo-wide (`packages/`, `apps/`) | `QA Auditor` | Static grep finds 0 unresolved `TODO`/`FIXME`/mock handlers; canvas renders anatomical rig | `VISUAL_AUDIT`, `PLAYWRIGHT_E2E` |
| `TYPE-01` | 3 | All canonical types & unions exported cleanly from `types.ts` and barrel `index.ts` | `packages/engine/src/types.ts`, `packages/engine/src/index.ts` | `Engine` | Exact types: `MatchFormat` (3), `PitchType` (4), `TimeOfDay` (4), `StadiumId` (6), `PlayMode` (4), `AiDifficulty` (4), `FairPlayMode` (2), `PlayerRarity` (4), `PlayerRole` (7), `BowlerStyle` (4), `DeliveryType` (18), `FootworkChoice` (3), `ShotPaceTier` (4), `ShotAnimStyle` (13), `FieldPresetId` (14), `DismissalType` (5), `HawkEyeVerdict` (6), `FielderCoord`, `BowlInput`, `BatInput`, `DrsData`, `BallOutcome` | `TYPECHECK`, `VITEST_UNIT` |
| `CORE-01` | 2 | Seeded Mulberry32 PRNG deterministic across browser & Node | `packages/engine/src/rng.ts`, `packages/engine/tests/rng.test.ts` | `Engine` | Identical seed produces bit-identical sequences across repeated runs; supports `next()`, range, shuffle, weighted pick | `VITEST_UNIT` |
| `CORE-02` | 2 | Canonical physical & rule constants (22-yard / 20.12m pitch, stumps, crease, gravity, formats, reward tables) | `packages/engine/src/constants.ts` | `Engine` | Single source of truth consumed by `physics.ts`, `drs.ts`, `fielding.ts`, `rules.ts`, `economy.ts`, and `projection.ts` | `TYPECHECK`, `VITEST_UNIT` |
| `FAIR-01` | 1.4 | `MY_SQUAD` and `EQUALIZED_PRO` toggleable on every 1v1 match | `packages/engine/src/rules.ts`, `packages/engine/src/physics.ts`, `apps/web/src/screens/MatchSetupScreen.tsx`, `apps/web/src/screens/ArenaLobbyScreen.tsx`, `apps/server/src/matchRoom.ts` | `Engine`, `UI+Economy`, `Multiplayer` | `EQUALIZED_PRO` normalizes bat tier/level, card levels & traits symmetrically for both sides; `MY_SQUAD` applies owner levels/traits | `VITEST_UNIT`, `SOCKET_INT`, `PLAYWRIGHT_E2E` |

### 2.2 Batting, Confidence & Timing Ring (Sec 1.2, 4.1)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `BAT-01` | 4.1 | Continuous 360° shot wheel (`0°–360°`, `0°` = straight down ground) | `packages/engine/src/physics.ts`, `apps/web/src/components/BattingProDeck.tsx` | `Engine`, `UI+Economy` | Drag/tap maps smoothly to continuous float angle `0..360` (no quadrant snapping); threads gaps between cover/point or fine leg/square leg | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |
| `BAT-02` | 4.1 | Footwork Synergy Engine (`FRONT_FOOT`, `BACK_FOOT`, `STEP_OUT`) | `packages/engine/src/physics.ts`, `packages/engine/tests/physics.test.ts` | `Engine` | `pitchY <= 4.2m`: `FRONT_FOOT` = `SYNERGY` (`+22%` timing window, `+14%` power), `BACK_FOOT` = `MISMATCH` (`-25%` window, +LBW/bowled risk). `pitchY >= 7.2m`: `BACK_FOOT` = `SYNERGY`, `FRONT_FOOT` = `MISMATCH` (+top-edge pop-up risk). `4.2 < pitchY < 7.2`: `STEP_OUT` vs spin = half-volley `SYNERGY` if timed, `STUMPED` risk if missed | `VITEST_UNIT` |
| `BAT-03` | 4.1 | 4 Shot-Pace tiers (`DEFEND`, `TIMED_GROUND`, `POWER_LOFT`, `UNORTHODOX_SPECIAL`) | `packages/engine/src/physics.ts`, `apps/web/src/components/BattingProDeck.tsx` | `Engine`, `UI+Economy` | `DEFEND`: near-zero edge risk, `+4` Confidence. `TIMED_GROUND`: carpet 1–4 runs, `+8` Confidence. `POWER_LOFT`: `65m+` sixes on `PERFECT`, pop-up catch risk on mistiming. `UNORTHODOX_SPECIAL`: gated by Confidence ≥ 65 OR Signature Trait (see Risk `R-03`) | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |
| `BAT-04` | 4.1 | 4 dynamic Unorthodox Specials (`HELICOPTER_SHOT`, `DILSCOOP_RAMP`, `REVERSE_SWEEP`, `UPPER_CUT`) | `packages/engine/src/physics.ts`, `apps/web/src/canvas/animations/batsmanAnims.ts` | `Engine`, `Graphics+Audio` | Selects Helicopter vs yorkers, Dilscoop/Ramp vs pace over fine leg, Reverse Sweep vs spin, Upper Cut vs bouncers; bypasses conventional rings | `VITEST_UNIT`, `VISUAL_AUDIT` |
| `BAT-05` | 4.1 | Batter Confidence (`0–100`), starts `35`; rises on middled/boundaries, drops on dots/misses/body blows | `packages/engine/src/rules.ts`, `packages/engine/src/physics.ts`, `apps/web/src/components/BattingProDeck.tsx`, `apps/web/src/store/matchStore.ts` | `Engine`, `UI+Economy` | Clamped `[0, 100]`, starts `35` per new batter; at `75+`, widens `PERFECT` window by `+15%`; special shot unlock threshold synced with Risk `R-03` | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |
| `BAT-06` | 4.1 | 3D Pitch-Bounce Timing Ring + Pro Minimal HUD toggle | `apps/web/src/canvas/fxRenderer.ts`, `apps/web/src/components/BattingProDeck.tsx` | `Graphics+Audio`, `UI+Economy` | Projects concentric contracting ring at `(pitchX, pitchY)` colored Red (Full/Yorker `<=4.2m`), Amber (Good), Cyan (Short `>=7.2m`); Minimal HUD toggle hides extra gauges while keeping 3D ring + bowler cue | `VISUAL_AUDIT`, `PLAYWRIGHT_E2E` |
| `BAT-07` | 3 | Interactive running (`attemptedRuns: 0..3`) & emergency bat-slide dive (`triggerDive`) | `packages/engine/src/rules.ts`, `apps/web/src/screens/LiveMatchScreen.tsx`, `apps/web/src/canvas/animations/batsmanAnims.ts` | `Engine`, `UI+Economy`, `Graphics+Audio` | Run & Dive deck controls trigger 1–3 runs or tight-run-out dive animation reducing run-out radius/time; safe on Free Hit as only possible dismissal | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |

### 2.3 Bowling, Ball Aging, Rough Patches & Stamina (Sec 1.2, 4.2)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `BOWL-01` | 4.2 | 22-yard pitch reticle (`pitchX: -1.35..+1.35m`, `pitchY: 0.0..11.5m`), progressive rough patches & weak-zone indicator | `apps/web/src/components/BowlingProDeck.tsx`, `apps/web/src/canvas/stadiumRenderer.ts`, `packages/engine/src/physics.ts` | `Engine`, `UI+Economy`, `Graphics+Audio` | Reticle drags across strip; rough patches deepen visually/physically & add `+35%` spin turn (faster on `DRY_TURNER`/`CHENNAI_FORTRESS`); Batter Weak-Zone overlay appears after `3+` balls faced | `VITEST_UNIT`, `VISUAL_AUDIT`, `PLAYWRIGHT_E2E` |
| `BOWL-02` | 4.2 | All **18** delivery types (9 pace + 9 spin) + Seam/Rev Dial (`0.0–1.0`) | `packages/engine/src/physics.ts`, `packages/engine/src/catalog.ts`, `apps/web/src/components/BowlingProDeck.tsx` | `Engine`, `UI+Economy` | Exact 9 pace + 9 spin IDs mapped to `BowlerStyle`; higher dial raises swing/RPM while widening control scatter | `VITEST_UNIT` |
| `BOWL-03` | 4.2 | Dual-Phase Pace/RPM & Crease Release Meter + `aftertouchX` | `packages/engine/src/physics.ts`, `apps/web/src/components/BowlingProDeck.tsx` | `Engine`, `UI+Economy` | Pacers `125–155 kph`; Spinners `1,600–2,500 RPM`. Green/gold zone `0.78..0.92`; Overdrive `>0.94` grants `+6 kph` / `+200 RPM` with `22%` No-Ball overstep risk. Release timing (`-1..+1`) drifts line wide/leg; `aftertouchX` tweaks seam/drift subtly | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |
| `BOWL-04` | 4.2 | Ball Condition (`shine`: `100%→0%`) & **Reverse Swing** unlock | `packages/engine/src/rules.ts`, `packages/engine/src/physics.ts`, `apps/web/src/screens/LiveMatchScreen.tsx` | `Engine`, `UI+Economy` | Overs 1–6: max conventional swing; Overs 7–13: ~`50%` (cutters/grip thrive); `<35%` (Overs 14–20 in T20): unlocks `REVERSE_SWING` bending opposite to shiny side at `140+ kph`. Persists across overs within innings, resets on innings swap | `VITEST_UNIT` |
| `BOWL-05` | 4.2 | Bowler Stamina (`0–100`) fatigue curve | `packages/engine/src/rules.ts`, `packages/engine/src/physics.ts`, `apps/web/src/screens/LiveMatchScreen.tsx` | `Engine`, `UI+Economy` | `-18` stamina per bowled over (extra drain on max-effort bouncers); `<40%` narrows green release band by `18%` and drops top pace by `5 kph`. HUD shows stamina meter per bowler | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |

### 2.4 Tactical Fielding, ICC Validator & Wagon Wheel (Sec 1.2, 4.3)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `FLD-01` | 3, 4.3 | Field Presets (**11 named + 3 custom = 14 `FieldPresetId` members**; see Risk `R-02`) | `packages/engine/src/fielding.ts`, `packages/engine/src/types.ts` | `Engine` | Exact 11 named presets return legal 9-outfielder coordinates (for both RHB & LHB and PP/post-PP); `CUSTOM_1..3` load user-saved slots from IndexedDB | `VITEST_UNIT` |
| `FLD-02` | 4.3 | 360° Drag-and-Drop Custom Field Editor (`9` outfielders) + 30-yd PP / 15-yd / boundary radar | `apps/web/src/components/FieldEditorModal.tsx`, `apps/web/src/store/profileStore.ts` | `UI+Economy` | Smooth touch/mouse drag of all 9 outfielders on high-DPI top-down radar; persists 3 custom slots (`CUSTOM_1..3`) in IndexedDB across reload | `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |
| `FLD-03` | 4.3, 11.2 | Live ICC Field Legality Validator (client + server re-validation) | `packages/engine/src/fielding.ts`, `apps/server/src/matchRoom.ts`, `apps/web/src/components/FieldEditorModal.tsx` | `Engine`, `UI+Economy`, `Multiplayer` | Enforces: (a) max `2` outside 30-yd circle in Powerplay / max `5` post-Powerplay; (b) max `5` on leg side; (c) max `2` behind square on leg side (mirrored for LHB!). Invalid drags snap back with concise rule badge; server rejects tampered `customField` | `VITEST_UNIT`, `SOCKET_INT`, `PLAYWRIGHT_E2E` |
| `FLD-04` | 4.3 | Live Batter Wagon-Wheel Overlay inside Field Editor | `apps/web/src/components/FieldEditorModal.tsx` | `UI+Economy` | Toggle projects current batter's scoring shots from `BallOutcome[]` onto radar so captain can plug scoring pockets mid-over | `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |
| `FLD-05` | 2 | Fielding intercept & dive catch solver | `packages/engine/src/fielding.ts` | `Engine` | Resolves clean stop, boundary 4/6, caught (w/ diving radius check), relay throw time, and run-out margin using fielder attributes + traits | `VITEST_UNIT` |

### 2.5 Full 3-Stage Broadcast DRS (Sec 1.3, 4.4, 11.2)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `DRS-01` | 4.4 | Review Allocation & Retention Rules | `packages/engine/src/rules.ts`, `packages/engine/src/drs.ts` | `Engine` | `T20`: `2`/innings, `FIVE_OVER`: `1`/innings, `SUPER_OVER`: `0`/innings (see Risk `R-01`!). Retained on **Overturned** OR **Umpire's Call**; decremented on **Upheld** | `VITEST_UNIT` |
| `DRS-02` | 4.4 | Calibrated `7%` Umpire Human-Error Model | `packages/engine/src/drs.ts`, `packages/engine/tests/drs.test.ts` | `Engine` | Seeded over large sample, razor-thin LBW / faint edge calls exhibit ~`7%` on-field error rate vs `trueOutcome` | `VITEST_UNIT` |
| `DRS-03` | 4.4 | 15-Second Review Prompt (`REVIEW? 15s`) + `T`-signal button | `apps/web/src/components/DrsBroadcastModal.tsx`, `apps/web/src/store/matchStore.ts`, `apps/server/src/matchRoom.ts` | `UI+Economy`, `Multiplayer` | Appears on close `OUT` (LBW/Caught Behind) or loud `NOT_OUT` appeal when team has `>0` reviews; countdown auto-declines at `0s` | `SOCKET_INT`, `PLAYWRIGHT_E2E` |
| `DRS-04` | 4.4 | Stage 1: Front-Foot No-Ball Popping-Crease Freeze Check | `packages/engine/src/drs.ts`, `apps/web/src/components/DrsBroadcastModal.tsx` | `Engine`, `UI+Economy` | Displays `FAIR DELIVERY` or `NO BALL`; if No-Ball, flips dismissal to `NOT_OUT`, adds extra + Free Hit next ball, retains review | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |
| `DRS-05` | 4.4 | Stage 2: UltraEdge / Snicko 64-Sample Oscilloscope | `packages/engine/src/drs.ts`, `apps/web/src/components/DrsBroadcastModal.tsx` | `Engine`, `UI+Economy` | Exactly `64` normalized audio samples; spike `> 0.72` sets `edgeDetected = true`; flat noise floor otherwise; animated scrolling graph synced to bat/pad pass | `VITEST_UNIT`, `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |
| `DRS-06` | 4.4 | Stage 3: 3D Hawk-Eye Ball-Tracking + 3 Boxes + Jumbotron Reveal | `packages/engine/src/drs.ts`, `apps/web/src/components/DrsBroadcastModal.tsx`, `apps/web/src/canvas/stadiumRenderer.ts` | `Engine`, `UI+Economy`, `Graphics+Audio` | 0.25× slow-mo trajectory into stumps illuminating **PITCHING**, **IMPACT**, **WICKETS** (`IN_LINE`/`OUTSIDE_OFF`/`OUTSIDE_LEG`/`HITTING`/`MISSING`/`UMPIRES_CALL`) → Big-Screen `OUT` / `NOT OUT` Jumbotron reveal; flips match wickets if overturned | `VITEST_UNIT`, `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |

### 2.6 Cricket State Machine & Laws (Sec 2, 11.2)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `RULE-01` | 3, 11.2 | Formats (`SUPER_OVER` 1 ov / 2 wkts, `FIVE_OVER` 5 ov, `T20` 20 ov), Toss, Innings swap, Strike rotation, Extras (`WD`, `NB`, `B`, `LB`), All 5 Dismissals | `packages/engine/src/rules.ts`, `packages/engine/tests/rules.test.ts` | `Engine` | Legal ball count excludes `WD`/`NB`; strike swaps on odd runs & end of over; target chase ends innings immediately; all 5 dismissals tracked | `VITEST_UNIT` |
| `RULE-02` | 11.2 | Free Hit Immunity (after Front-Foot No-Ball) | `packages/engine/src/rules.ts`, `packages/engine/tests/rules.test.ts` | `Engine` | Next legal delivery has `isFreeHit = true`: only `RUN_OUT` allowed (`BOWLED`/`CAUGHT`/`LBW`/`STUMPED` voided). Wide/No-Ball on Free Hit preserves Free Hit for next delivery | `VITEST_UNIT` |
| `RULE-03` | 11.2 | Super Over Tie-Breaker | `packages/engine/src/rules.ts`, `packages/engine/tests/rules.test.ts` | `Engine` | Tied `SUPER_OVER`/`FIVE_OVER`/`T20` triggers Super Over tie-breaker cleanly resolving a canonical winner | `VITEST_UNIT` |
| `AI-01` | 2, 3 | 4-Tier Adaptive AI (`ROOKIE`, `CLUB`, `PRO`, `LEGEND`) | `packages/engine/src/ai.ts`, `packages/engine/tests/ai.test.ts` | `Engine` | Wagon-wheel gap targeting, pitch variation, death-overs chase pacing, field preset changes, tactical DRS review decisions, stronger execution per tier | `VITEST_UNIT` |

### 2.7 Stadiums, Dynamic Atmosphere, Dew Factor & Jumbotron (Sec 5)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `STAD-01` | 5 | 6 Iconic Unlockable Stadiums (`catalog.ts` + unique silhouettes in `stadiumRenderer.ts`) | `packages/engine/src/catalog.ts`, `apps/web/src/canvas/stadiumRenderer.ts`, `apps/web/src/screens/StadiumsScreen.tsx` | `Engine`, `Graphics+Audio`, `UI+Economy` | All 6 free unlocks, boundary radii, pitch bias, architectural silhouettes & atmosphere match table in Sec 3.B below | `VITEST_UNIT`, `VISUAL_AUDIT`, `PLAYWRIGHT_E2E` |
| `STAD-02` | 5 | `DAY`, `DUSK`, `NIGHT`, `DYNAMIC_DUSK_TO_NIGHT` + Innings 2 **Dew Factor** | `apps/web/src/canvas/stadiumRenderer.ts`, `packages/engine/src/physics.ts`, `packages/engine/src/rules.ts` | `Graphics+Audio`, `Engine` | Sky gradient & floodlights shift smoothly from Innings 1 golden dusk → Innings 2 night floodlights; Dew activates in Innings 2: `-12%` spin grip & `+6%` skid onto bat | `VITEST_UNIT`, `VISUAL_AUDIT` |
| `STAD-03` | 5 | Integrated Stadium Big-Screen **Jumbotron** | `apps/web/src/canvas/stadiumRenderer.ts` | `Graphics+Audio` | Live upper-stand screen displays `4!`, `6! MAXIMUM`, `50*`, `100*`, and `DRS: DECISION PENDING → OUT / NOT OUT` | `VISUAL_AUDIT`, `PLAYWRIGHT_E2E` |

### 2.8 14-Joint (17+2 Bone) Skeletal Rig, Animations, Camera, FX & Audio (Sec 6, 11.2)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `ANIM-01` | 6 | 3D stadium meters `(x,y,z)` → 2D broadcast screen projection | `apps/web/src/canvas/projection.ts` | `Graphics+Audio` | Monotonic depth scaling, finite coords, responsive to `390×844` DPR & desktop sizes | `VITEST_UNIT`, `VISUAL_AUDIT` |
| `ANIM-02` | 6 | Spring-damped Broadcast Camera Director (6 states) + hit-stop + screen shake | `apps/web/src/canvas/cameraDirector.ts`, `apps/web/src/canvas/MatchCanvas.tsx` | `Graphics+Audio` | Smooth transitions across `BOWLER_RUNUP → DELIVERY_FOCUS → PERFECT_IMPACT → OUTFIELD_TRACK → WICKET_ZOOM → HAWK_EYE_REPLAY`; `60ms` hit-stop on Loft Six; shake on timber/six | `VITEST_UNIT`, `VISUAL_AUDIT` |
| `ANIM-03` | 6 | Anatomical Skeletal Rig (`rig.ts`) — **all 17 named joints + 2 bat bones** (see Risk `R-08`) | `apps/web/src/canvas/rig.ts` | `Graphics+Audio` | Tapered limbs, jersey accent stripes, batting pads w/ knee rolls, gloves, helmet + metallic face grille, equipped Bat Tier skin/glow, Painter's `depthZ` sorting, ground shadows; ZERO circles/sticks | `VITEST_UNIT`, `VISUAL_AUDIT` |
| `ANIM-04` | 6 | Keyframe & Cross-Fade Engine (`easeInQuad`, `easeOutCubic`, `whipSnap`, `120ms` cross-fade, **RHB/LHB mirroring**) | `apps/web/src/canvas/animations/keyframeEngine.ts` | `Graphics+Audio` | Continuous interpolation across `t ∈ [0, 1]`, `120ms` blend between clips, clean horizontal mirroring for LHB without NaN/inversion bugs | `VITEST_UNIT` |
| `ANIM-05` | 6 | Pacer Motion Tree (5 phases + 4 delivery cues) | `apps/web/src/canvas/animations/pacerAnims.ts` | `Graphics+Audio` | Ball-shine idle at `y = 26.5m`, sprint run-up (`18°` lean, dust puffs synced to `speedKph`), bound/gather (`z = 0.45m`), whip release (3-frame arm-blur arc + distinct Bouncer/Yorker/Swing/Slower cues), follow-through & wicket/six reactions | `VITEST_UNIT`, `VISUAL_AUDIT`, `PLAYWRIGHT_E2E` |
| `ANIM-06` | 6 | Spinner Motion Tree (5 phases + Off vs Leg/Googly/Carrom cues + `HOWZAT!`) | `apps/web/src/canvas/animations/spinnerAnims.ts` | `Graphics+Audio` | Ball-toss at `y = 23.0m`, 4-step approach, `90°` hip coil & high-arm loop, Off-Spin Finger-Flick vs Leg-Spin/Googly/Carrom Wrist-Whip (violet spin trail), 1-step hop & `HOWZAT!` appeal | `VITEST_UNIT`, `VISUAL_AUDIT`, `PLAYWRIGHT_E2E` |
| `ANIM-07` | 6 | Batsman Motion Tree (stance + trigger + **all 13 `ShotAnimStyle` clips** + sprint + dive + 50/100 celebration) | `apps/web/src/canvas/animations/batsmanAnims.ts` | `Graphics+Audio` | Every clip produces finite bounded joints across `t ∈ [0,1]` for both RHB and LHB; curved smear fan on Loft Six; knee-drop turf puff on Sweep/Dilscoop; diving bat-slide on run-out; helmet-off bat raise on 50/100 | `VITEST_UNIT`, `VISUAL_AUDIT` |
| `ANIM-08` | 6 | Keeper & Fielder Motion Tree | `apps/web/src/canvas/animations/fielderAnims.ts` | `Graphics+Audio` | Keeper crouch & stumping flick, fielder sprint, full-stretch one-handed diving catch, relay throw | `VITEST_UNIT`, `VISUAL_AUDIT` |
| `ANIM-09` | 6 | FX Renderer + Physics-Simulated Stumps & Flying Bails | `apps/web/src/canvas/fxRenderer.ts` | `Graphics+Audio` | 3D pitch-bounce timing ring, bat smear fans (Lv10 golden/electric trails), ball ribbons (cyan/amber swing, violet spin), turf dust, sparks, cartwheeling stumps & spinning bails | `VISUAL_AUDIT`, `PLAYWRIGHT_E2E` |
| `ANIM-10` | 6, 9 | 60 FPS `MatchCanvas.tsx` Loop | `apps/web/src/canvas/MatchCanvas.tsx` | `Graphics+Audio` | `requestAnimationFrame` clamped `dt`, DPR canvas scaling, pause/unmount cleanup, non-blank animated frames across Pace & Spin overs | `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |
| `AUDIO-01` | 2, 6 | Procedural Web Audio SFX Engine | `apps/web/src/audio/soundEngine.ts` | `Graphics+Audio` | Synthesizes bat crack (scaled to timing/pace), snick, pad thud, timber/stumps rattle, crowd roar, DRS beep/UltraEdge hum, horn/boundary fanfare; unlocks on first gesture; mute toggle | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |

### 2.9 Economy, Crates, Bats, 36 Cards & 12 Traits (Sec 1.1, 7)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `ECON-01` | 1.1, 7 | 100% Free Earn-by-Winning Economy (no IAP, no ads-for-power, no crate timers) | `packages/engine/src/economy.ts`, `packages/engine/src/constants.ts` | `Engine` | Exact reward tables, Online `1.5×`, Win Streak `+20%` (max `+100%`), all 7 skill milestones (see Sec 3.A) | `VITEST_UNIT` |
| `ECON-02` | 7 | 4 Instant-Open Victory Crates + Pity Counter (Epic @ `5th`, Legend @ `15th`) | `packages/engine/src/economy.ts`, `apps/web/src/components/CrateRevealModal.tsx`, `apps/web/src/store/profileStore.ts` | `Engine`, `UI+Economy` | Exact Bronze/Silver/Gold/Championship drops & odds; zero timers; pity counters persist in IndexedDB across reloads; duplicate conversion bar animated | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |
| `BATW-01` | 7 | 5-Tier × 10-Level Bat Workshop + Exact Cost Formulas + Stat Scaling | `packages/engine/src/catalog.ts`, `packages/engine/src/economy.ts`, `apps/web/src/screens/BatWorkshopScreen.tsx` | `Engine`, `UI+Economy` | Unlock gates, Coin/Token formula (Risk `R-14`), scales Sweet Spot, Power, Loft Control, Edge Protection; Lv 5 grip skin & Lv 10 golden/electric bat trail rendered in `rig.ts`/`fxRenderer.ts` | `VITEST_UNIT`, `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |
| `CARD-01` | 7 | 36-Player Card Roster (`16` Common [`11` Starter XI], `10` Rare, `6` Epic, `4` Legend) + Lv 1→10 Upgrades | `packages/engine/src/catalog.ts`, `packages/engine/src/economy.ts`, `apps/web/src/screens/SquadScreen.tsx` | `Engine`, `UI+Economy` | Exact 36 unique cards across 7 roles; valid Starter XI including keeper & pace/spin bowlers; duplicate cards + coins upgrade Lv 1→10 | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |
| `CARD-02` | 7 | 12 Signature Traits (Lv 4 & Lv 8) hooked directly into engine | `packages/engine/src/catalog.ts`, `packages/engine/src/physics.ts`, `packages/engine/src/fielding.ts` | `Engine` | All 12 traits defined and actively modify physics/fielding/DRS/stamina/confidence (zero cosmetic-only dead traits) | `VITEST_UNIT` |

### 2.10 Multiplayer, Server, Anti-Cheat & WebRTC (Sec 8, 11.3)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `MP-01` | 8 | Unified `MatchTransport` Interface (incl. DRS review events) | `apps/web/src/transport/types.ts` | `Multiplayer` | Implemented identically by all 4 transports (`AI`, `PASS_AND_PLAY`, `WEBRTC`, `SOCKET`) | `TYPECHECK` |
| `MP-02` | 8 | Local AI Transport | `apps/web/src/transport/localAiTransport.ts` | `Multiplayer` | Drives full matches across all 3 formats & 4 AI tiers incl. AI DRS requests/reviews | `PLAYWRIGHT_E2E` |
| `MP-03` | 8 | Pass-and-Play Local 1v1 Transport + `PassDeviceCurtain.tsx` | `apps/web/src/transport/passAndPlayTransport.ts`, `apps/web/src/components/PassDeviceCurtain.tsx` | `Multiplayer`, `UI+Economy` | Full-screen curtain hides bowler pitch reticle & delivery before batter taps Ready; clean handoff for DRS prompt too | `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |
| `MP-04` | 8 | Zero-Server WebRTC Transport (`stun:stun.l.google.com:19302`, 6-digit relay OR compressed Base64 SDP / QR Invite & Reply) | `apps/web/src/transport/webrtcTransport.ts`, `apps/server/src/signaling.ts`, `apps/web/src/screens/ArenaLobbyScreen.tsx` | `Multiplayer`, `UI+Economy` | Supports both 6-digit Socket signaling relay AND offline compressed Base64 SDP copy/paste + QR SVG Invite/Reply (see Risk `R-11`) | `VITEST_UNIT`, `SOCKET_INT`, `PLAYWRIGHT_E2E` |
| `MP-05` | 8 | SHA-256 Commit-Reveal Anti-Cheat (Web Crypto + Node `crypto`) | `packages/engine/src/commitReveal.ts`, `packages/engine/tests/commitReveal.test.ts`, `apps/server/src/matchRoom.ts` | `Engine`, `Multiplayer` | `SHA-256(bowlInput + nonce)` committed before `batInput`; mismatched reveal rejected as tamper error; works identically in browser & Node | `VITEST_UNIT`, `SOCKET_INT` |
| `MP-06` | 8, 11.3 | Express + Socket.io Server, **all 13 Socket Events**, `/health`, `/api/leaderboard`, ELO queue & 6-digit private rooms | `apps/server/src/index.ts`, `apps/server/src/matchmaking.ts`, `apps/server/src/matchRoom.ts`, `apps/server/src/signaling.ts`, `apps/web/src/transport/socketTransport.ts` | `Multiplayer` | All 13 events wired (Sec 3.H); expanding-window ELO queue; 6-digit codes; authoritative turn & DRS state machine; `30s` reconnect grace + state resync | `SOCKET_INT`, `PLAYWRIGHT_E2E` |
| `MP-07` | 2, 8 | SQLite Persistence (`better-sqlite3`): profiles, match history, global ELO leaderboard | `apps/server/src/db.ts` | `Multiplayer` | Auto-creates schema on boot; persists ELO/wins/losses/match history; supports `:memory:` or temp path for isolated tests | `SOCKET_INT` |

### 2.11 UI Screens (9), Modals/Decks (7), Persistence, PWA, Capacitor & Deploy (Sec 2, 9, 11.4–11.5)
| Req ID | BP Sec | Requirement Summary | Target File Path(s) | Owner Role | Acceptance Criteria | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| `UI-01` | 9 | Mobile-First Portrait Ergonomics (`390×844`): 10% Broadcast Scorebar / 55% Canvas & Jumbotron / 35% Control Deck | `apps/web/src/screens/LiveMatchScreen.tsx`, `apps/web/src/index.css` | `UI+Economy` | Fits `390×844` with zero horizontal overflow, legible ball-shine/stamina/DRS review dots, safe-area inset handling | `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |
| `UI-02` | 2 | All **9 Screens** & **7 Modals/Decks** implemented & routed with zero dead buttons | `apps/web/src/screens/*.tsx` (9), `apps/web/src/components/*.tsx` (7), `apps/web/src/App.tsx` | `UI+Economy`, `Orchestrator` | Full inventory verified in Sec 3.I below; every CTA navigates or executes real logic | `PLAYWRIGHT_E2E`, `VISUAL_AUDIT` |
| `UI-03` | 2, 9 | IndexedDB (`idb`) Auto-Save + JSON Backup Export/Import | `apps/web/src/store/profileStore.ts`, `apps/web/src/store/matchStore.ts` | `UI+Economy` | Persists profile, starter XI, card levels/dupes, bat levels, 3 custom field slots, stadium unlocks, pity counters, trophies, streaks, cup progress, match history; validated JSON export/import | `VITEST_UNIT`, `PLAYWRIGHT_E2E` |
| `PWA-01` | 2, 9, 11.5 | `vite-plugin-pwa` offline Workbox precaching + `manifest.webmanifest` + `sw.js` | `apps/web/vite.config.ts`, `apps/web/public/*` | `Orchestrator` | `npm run build` emits `apps/web/dist/manifest.webmanifest` and `apps/web/dist/sw.js`; offline precache skips `/api`, `/health`, `/socket.io` (Risk `R-16`) | `BUILD_CHECK` |
| `CAP-01` | 2, 9 | Capacitor 6 Config (`com.pitchcraft.cricket`) + Safe Haptics & StatusBar | `apps/web/capacitor.config.ts`, `apps/web/src/utils/haptics.ts` (or in store/canvas bridge) | `Orchestrator`, `UI+Economy` | `appId: 'com.pitchcraft.cricket'`, `webDir: 'dist'`, dark `#0b141a` status bar; haptics trigger on bat contact, wickets, DRS reveals, crates — guarded by `Capacitor.isNativePlatform()` | `BUILD_CHECK`, `PLAYWRIGHT_E2E` |
| `DEV-01` | 2, 9 | `Dockerfile` & `render.yaml` for Free Render Deployment | `apps/server/Dockerfile`, `apps/server/render.yaml` | `Multiplayer` | Multi-stage Node 22 build (builds `@pitchcraft/engine` + `@pitchcraft/server` + native `better-sqlite3`), exposes `$PORT`, `/health` check, `CLIENT_ORIGIN` CORS env var (Risk `R-10`) | `BUILD_CHECK` |
| `DOC-01` | 11.5 | Developer & Deployment `README.md` | `README.md` | `Orchestrator` / `Production` | Documents `npm run dev`, test commands, Capacitor Android/iOS build commands, and free Render deploy steps (authored after Phase 6/7) | Manual QA Review |

---

## 3. Complete Feature & Enum Coverage Checklists

### 3.A Economy, Crates & Pity, 5 Bats × 10 Levels, 36 Cards & 12 Traits (Sec 7)

**Match Rewards Table (`packages/engine/src/constants.ts`, `economy.ts`)**
| Format (`MatchFormat`) | Win Coins | Loss Coins | Win Trophies | Loss Trophies | Willow Tokens (Win) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `SUPER_OVER` | `150` | `40` | `+25` | `-10` | `+2` |
| `FIVE_OVER` | `400` | `100` | `+45` | `-18` | `+5` |
| `T20` | `1,200` | `250` | `+90` | `-30` | `+14` |

**Multipliers & 7 Skill Milestones**
- [ ] Online 1v1 Win Multiplier: `1.5×` Coins & Willow Tokens
- [ ] Win Streak Bonus: `+20%` per consecutive win, capped at `+100%` (5+ win streak)
- [ ] Milestone 1 — Fifty (`50+` batter runs): `+100` Coins
- [ ] Milestone 2 — Century (`100+` batter runs): `+300` Coins
- [ ] Milestone 3 — 3-Fer (`3` wickets in innings): `+120` Coins
- [ ] Milestone 4 — 5-Fer (`5` wickets in innings): `+350` Coins
- [ ] Milestone 5 — Hat-Trick (`3` wickets in 3 consecutive legal balls): `+400` Coins
- [ ] Milestone 6 — Maiden (`0` runs conceded off bat/WD/NB in 6-ball over): `+75` Coins
- [ ] Milestone 7 — Successful DRS Overturn: `+50` Coins

**4 Instant-Open Victory Crates (Zero Wait Timers + Persistent Pity)**
| Crate Tier | Free Trigger | Coins | Willow Tokens | Guaranteed Drops & Bonus Odds |
| :--- | :--- | :---: | :---: | :--- |
| **Bronze** | 1 Win | `100` | `2` | 2 Common (`15%` Rare upgrade/bonus) |
| **Silver** | 3-Win Streak OR `FIVE_OVER` Win | `300` | `5` | 2 Common + 1 Rare (`20%` Epic) |
| **Gold** | `T20` Win OR 3 Online 1v1 Wins | `700` | `12` | 2 Rare + 1 Epic (`20%` Legend) |
| **Championship** | 4-Match Knockout Cup Win | `1,500` | `25` | 2 Rare + 2 Epic + 1 Legend |

- [ ] **Pity Rule 1**: Guaranteed **Epic** every **5th** crate opened without an Epic (reset on Epic/Legend? Define clearly in `economy.ts` — see Risk `R-14`).
- [ ] **Pity Rule 2**: Guaranteed **Legend** every **15th** crate opened without a Legend.

**5-Tier × 10-Level Bat Workshop**
- Upgrade Cost Formula:
  - Coins: `Math.round(120 * tierMult * Math.pow(1.42, L - 1))`
  - Willow Tokens: `Math.round(2 * tierIdx + L)`
  *(Canonicalize `L` and `tierIdx` indexing in `economy.ts` — see Risk `R-14`.)*
- [ ] Tier 1: **Kashmir Willow** — Starter (Unlocked)
- [ ] Tier 2: **Classic English Willow** — `5` Wins
- [ ] Tier 3: **Pro Grade-1** — Club Div / `15` Wins
- [ ] Tier 4: **Carbon-Core Striker** — `10` Online / Pro AI Wins
- [ ] Tier 5: **Legend Master Blade** — Championship Cup Win
- [ ] Per-level stats scaled (`Lv 1 → Lv 10`): **Sweet Spot**, **Power**, **Loft Control**, **Edge Protection**
- [ ] Cosmetics unlocked on every tier: **Lv 5** grip skin + **Lv 10** golden/electric bat trails

**36-Player Card Roster & 12 Signature Traits**
- [ ] **16 Common** (including **11 Starter XI** balanced across `OPENER`, `ANCHOR`, `FINISHER`, `PACE`, `SPIN`, `ALL_ROUNDER`, `KEEPER`)
- [ ] **10 Rare**
- [ ] **6 Epic**
- [ ] **4 Legend**
- [ ] Total: `16 + 10 + 6 + 4 = 36` unique cards; **Lv 1 → Lv 10** upgrades using duplicate cards + Coins
- [ ] **12 Signature Traits** unlocked at **Lv 4** and **Lv 8**, every single one hooked into `physics.ts` / `fielding.ts` / `rules.ts` (e.g., Special Shot Unlock, Death Yorker Precision, Reverse-Swing Master, Slip Magnet, Clutch Chaser, Spin Wizard, Powerplay Enforcer, Keeper Lightning Hands, Iron Stamina, Confident Starter, Boundary Rider, Finisher Loft)

---

### 3.B 6 Iconic Stadiums, Dynamic Atmosphere, Dew & Jumbotron (Sec 5)
| # | `StadiumId` | Name | Free Unlock | Pitch Bias | Boundary (Straight / Square) | Visual Signature & Atmosphere |
| :-: | :--- | :--- | :--- | :--- | :---: | :--- |
| 1 | `MUMBAI_BOWL` | Mumbai Marine Bowl | Starter (Unlocked) | Balanced | `62m / 58m` | Double-tier circular stands, coastal humid night swing, bright LED ribbon |
| 2 | `MELBOURNE_COLOSSEUM` | Melbourne Grand Colosseum | Club Div (`500` Trophies) | True Pace Bounce | `74m / 66m` | Massive oval bowl, 6 towering floodlight pylons, deep outfield doubles/triples |
| 3 | `LONDON_PAVILION` | London Heritage Pavilion | State Div (`1,200` Trophies) | Green Seamer | `65m / 56m` | Classic white members' pavilion, media pod silhouette, crisp Day/Dusk seam |
| 4 | `CHENNAI_FORTRESS` | Chennai Chepauk Fortress | State Div (`15` Wins) | Dry Turner | `63m / 59m` | Sun-baked clay, rapid rough-patch wear, roaring yellow-gold crowd wave |
| 5 | `HIMALAYAN_ARENA` | Dharamshala Himalayan Arena | National Div (`2,500` Trophies) | High-Altitude Seam | `61m / 57m` | Snow-capped mountain skyline, crisp dusk clouds, extra ball carry |
| 6 | `WORLD_XI_DOME` | World XI Championship Dome | Win Knockout Cup | Balanced Pro | `68m / 62m` | Futuristic halo-lit LED roof, fireworks/pyro on sixes & wickets, gold podium |

- [ ] Lighting Modes: `DAY`, `DUSK`, `NIGHT`, `DYNAMIC_DUSK_TO_NIGHT`
- [ ] Innings 2 **Dew Factor**: `-12%` spin grip, `+6%` skid onto bat (strategic Toss impact!)
- [ ] **Jumbotron** states: `4!`, `6! MAXIMUM`, `50*`, `100*`, `DRS: DECISION PENDING → OUT / NOT OUT`

---

### 3.C All 18 Delivery Types (9 Pace + 9 Spin), Ball Aging & Stamina (Sec 3, 4.2)
**Pace Deliveries (9)**
| # | `DeliveryType` | Primary `BowlerStyle` | Key Physics & Visual Cue |
| :-: | :--- | :--- | :--- |
| 1 | `FAST_STRAIGHT` | `FAST` / `MEDIUM_FAST` | High pace, minimal lateral drift, straight upright seam |
| 2 | `OUTSWINGER` | `FAST` / `MEDIUM_FAST` | Conventional swing away from batter (scaled by `shine`, mirrored for LHB), cyan ribbon |
| 3 | `INSWINGER` | `FAST` / `MEDIUM_FAST` | Conventional swing into batter (mirrored for LHB), cyan ribbon |
| 4 | `REVERSE_SWING` | `FAST` / `MEDIUM_FAST` | **Gated**: `shine < 35%` (Overs 14–20) & `>=140 kph`; bends *opposite* shiny side, amber ribbon |
| 5 | `BOUNCER` | `FAST` / `MEDIUM_FAST` | Short `pitchY`, steep rise, tall bend-the-back anim cue, higher stamina cost |
| 6 | `KNUCKLE_SLOWER` | `FAST` / `MEDIUM_FAST` | Steep pace drop, visibly decelerated shoulder/finger-roll anim cue |
| 7 | `OFF_CUTTER` | `FAST` / `MEDIUM_FAST` | Cuts off-to-leg after pitch; thrives at `shine ~50%` (Overs 7–13) |
| 8 | `LEG_CUTTER` | `FAST` / `MEDIUM_FAST` | Cuts leg-to-off after pitch; thrives at `shine ~50%` (Overs 7–13) |
| 9 | `YORKER` | `FAST` / `MEDIUM_FAST` | `pitchY ~0.0–1.8m`, low sling lunge cue, bowled/LBW threat, Helicopter target |

**Spin Deliveries (9)**
| # | `DeliveryType` | Primary `BowlerStyle` | Key Physics & Visual Cue |
| :-: | :--- | :--- | :--- |
| 10 | `OFF_BREAK` | `OFF_SPIN` | Finger-flick cue; turns off-to-leg (RHB), `+35%` sharper on rough patches |
| 11 | `LEG_BREAK` | `LEG_SPIN` | Wrist-whip cue; turns leg-to-off (RHB), parabolic loop + violet trail |
| 12 | `GOOGLY` | `LEG_SPIN` | Wrist-whip disguise turning opposite to `LEG_BREAK` |
| 13 | `DOOSRA` | `OFF_SPIN` | Rare variation turning opposite to `OFF_BREAK` |
| 14 | `CARROM_BALL` | `OFF_SPIN` | Flicked release turning away from RHB |
| 15 | `TOP_SPINNER` | `OFF_SPIN` / `LEG_SPIN` | Overspin dip & extra bounce, less lateral turn |
| 16 | `ARM_BALL` | `OFF_SPIN` | Holds line with subtle straight-on drift / skid |
| 17 | `SLIDER` | `LEG_SPIN` | Skids flatter & faster through crease |
| 18 | `FLIGHTED` | `OFF_SPIN` / `LEG_SPIN` | High looping parabola tempting `STEP_OUT` & loft misses |

- [ ] `shine`: `100%` (Ov 1–6) → `~50%` (Ov 7–13) → `<35%` (Ov 14–20 reverse swing)
- [ ] `roughPatches`: progressive footmarks outside off/leg (`+35%` spin turn), faster wear on `DRY_TURNER` / `CHENNAI_FORTRESS`
- [ ] `weakZone`: revealed after bowling `3+` balls to the same batter
- [ ] `stamina`: `0–100`, `-18`/over, `<40%` narrows green release zone `-18%` & drops top pace `-5 kph`
- [ ] Dual-phase meter: `125–155 kph` / `1,600–2,500 RPM`; green/gold `0.78..0.92`; Overdrive `>0.94` (`+6 kph`/`+200 RPM`, `22%` No-Ball risk)

---

### 3.D Continuous 360° Batting, Footwork, Specials & Minimal HUD (Sec 4.1)
- [ ] Continuous `0..360°` shot wheel (`0°` = straight down ground)
- [ ] Footwork Matrix:
  - `pitchY <= 4.2m`: `FRONT_FOOT` = `SYNERGY` (`+22%` window, `+14%` power) | `BACK_FOOT` = `MISMATCH` (`-25%` window, +LBW/bowled risk)
  - `pitchY >= 7.2m`: `BACK_FOOT` = `SYNERGY` | `FRONT_FOOT` = `MISMATCH` (+top-edge pop-up risk)
  - `4.2m < pitchY < 7.2m`: `STEP_OUT` vs spin = half-volley `SYNERGY` if timed, `STUMPED` risk if missed
- [ ] 4 Shot-Pace Tiers: `DEFEND` (`+4` Conf), `TIMED_GROUND` (`+8` Conf), `POWER_LOFT` (`65m+` 6s), `UNORTHODOX_SPECIAL` (Conf ≥ 65 OR Trait — see Risk `R-03`)
- [ ] 4 Unorthodox Specials: `HELICOPTER_SHOT`, `DILSCOOP_RAMP`, `REVERSE_SWEEP`, `UPPER_CUT`
- [ ] Batter Confidence: `0–100`, starts `35`; `75+` widens `PERFECT` window `+15%`
- [ ] 3D Pitch-Bounce Timing Ring: Red (Full/Yorker), Amber (Good), Cyan (Short) + **Pro Minimal HUD** toggle

---

### 3.E Tactical Field Presets, ICC Validator & Custom Slots (Sec 3, 4.3)
> **Audit Alert (`R-02`)**: `BLUEPRINT.md` prose (Sec 1, 2, 4.3, 10) states **"12 tactical field presets"** + 3 custom slots, whereas `FieldPresetId` (Sec 3 lines 155–158) and Sec 4.3 (line 271) enumerate **11 named presets + `CUSTOM_1..3` = 14 union members**. Exact IDs below:

| # | `FieldPresetId` | Category | Notes |
| :-: | :--- | :--- | :--- |
| 1 | `POWERPLAY_ATTACK` | Named (1/11) | Max 2 outside 30-yd circle |
| 2 | `BALANCED` | Named (2/11) | Default post-PP / general spread |
| 3 | `DEATH_BOUNDARY` | Named (3/11) | 5 deep boundary riders (post-PP only) |
| 4 | `SPIN_TRAP` | Named (4/11) | Catching close ring + deep mid-wicket/long-on |
| 5 | `OFF_SIDE_RING` | Named (5/11) | Packed cover/point/extra-cover ring |
| 6 | `ALL_OUT_ATTACK` | Named (6/11) | Aggressive slips/gully/short-leg |
| 7 | `TEST_THREE_SLIPS` | Named (7/11) | 3-slip cordon + gully + ring |
| 8 | `BODYLINE_LEG_TRAP` | Named (8/11) | Leg-side cordon respecting ≤5 leg & ≤2 behind-square-leg |
| 9 | `YORKER_STRAIGHT_SCREEN` | Named (9/11) | Straight long-on/long-off + ring for yorker plans |
| 10 | `LEFT_HANDER_SPIN_CAGE` | Named (10/11) | Mirrored/tuned ring for LHB spin matchup |
| 11 | `SINGLE_SAVER_RING` | Named (11/11) | Tight 30-yd ring choking singles |
| 12 | `CUSTOM_1` | Custom Slot 1 | IndexedDB-persisted (`E2E` saves here!) |
| 13 | `CUSTOM_2` | Custom Slot 2 | IndexedDB-persisted |
| 14 | `CUSTOM_3` | Custom Slot 3 | IndexedDB-persisted |

**Recommended Resolution**: **Keep all 14 exact `FieldPresetId` union names untouched** so every contract/test matches `BLUEPRINT.md`. Expose `NAMED_FIELD_PRESETS` (11), `CUSTOM_FIELD_SLOTS` (3), and `ALL_FIELD_PRESETS` (14) cleanly in `fielding.ts` — and document in `FieldEditorModal` header `"11 Pro Presets + 3 Custom Slots"` (or add a 12th preset ONLY via an explicit Orchestrator amendment if strict 12 named cards are requested, e.g., `CONTAIN_BOUNDARY_RING` without altering any existing ID).
- [ ] All 3 ICC Live Rules enforced on drag & server submit (mirrored for LHB): (a) `<=2` outside 30-yd in PP / `<=5` post-PP; (b) `<=5` leg side; (c) `<=2` behind square on leg side
- [ ] Live Batter Wagon-Wheel overlay toggle in `FieldEditorModal.tsx`

---

### 3.F Full 3-Stage Broadcast DRS Checklist (Sec 4.4)
- [ ] Allocations: `T20` = `2`/innings, `FIVE_OVER` = `1`/innings, `SUPER_OVER` = `0`/innings
- [ ] `7%` calibrated umpire error margin on tight LBW/edge calls
- [ ] `15s` broadcast review countdown prompt + `T`-signal button
- [ ] **Stage 1**: Front-Foot No-Ball popping-crease freeze (`FAIR DELIVERY` / `NO BALL`)
- [ ] **Stage 2**: UltraEdge / Snicko 64-sample waveform (spike `> 0.72` = `edgeDetected: true`)
- [ ] **Stage 3**: 3D Hawk-Eye 0.25× slow-mo (`PITCHING`, `IMPACT`, `WICKETS` boxes using `IN_LINE`, `OUTSIDE_OFF`, `OUTSIDE_LEG`, `HITTING`, `MISSING`, `UMPIRES_CALL`) → Stadium Jumbotron `OUT` / `NOT OUT`
- [ ] Retention Matrix:
  - Overturned (`finalDecision !== onFieldCall`) → `reviewRetained = true` (flips match wickets + awards `+50` Coins milestone if player team)
  - Umpire's Call (`finalDecision === onFieldCall` & `UMPIRES_CALL` box) → `reviewRetained = true`
  - Upheld (non-Umpire's Call) → `reviewRetained = false` (team reviews decremented by `1`)

---

### 3.G Skeletal Rig, Animation Clips, Camera, FX & Audio Checklist (Sec 3, 6)
**Rig Anatomy (`rig.ts`)** — *17 named joints + 2 bat nodes (exceeds "14-joint" minimum; see Risk `R-08`)*:
- Axial (5): `pelvis`, `spine`, `chest`, `neck`, `head`
- Arms (6): `lShoulder`, `rShoulder`, `lElbow`, `rElbow`, `lWrist`, `rWrist`
- Legs (6): `lHip`, `rHip`, `lKnee`, `rKnee`, `lAnkle`, `rAnkle`
- Weapon/Bat (2): `batGrip`, `batTip`
- Rendering: tapered limbs, jersey stripes, pads w/ knee rolls, gloves, helmet + metallic face grille, equipped Bat Tier skin/glow, Painter's `depthZ` sorting, soft light-projected ground shadows

**Keyframe Engine (`keyframeEngine.ts`)**: `easeInQuad`, `easeOutCubic`, `whipSnap`, `120ms` smooth cross-fade, RHB/LHB horizontal mirroring.

**All 13 `ShotAnimStyle` Enum Entries (`batsmanAnims.ts`)** *(covers "10 distinct strokes" + 2 miss/edge)*:
1. `FORWARD_DEFENSE`  2. `COVER_DRIVE`  3. `STRAIGHT_DRIVE`  4. `BACKFOOT_CUT`  5. `PULL_HOOK`  6. `SWEEP_SLOG`  7. `LOFT_SIX`  8. `HELICOPTER_SHOT`  9. `DILSCOOP_RAMP`  10. `REVERSE_SWEEP`  11. `UPPER_CUT`  12. `PLAY_AND_MISS`  13. `THICK_EDGE`  
Plus: Stance & Crease Bat-Tap, Pre-Delivery Trigger Press, Crease Sprint, Horizontal Diving Bat-Slide, Helmet-Off Bat Raise (50/100).

**Pacer (`pacerAnims.ts`)**: Ball-shine idle (`y=26.5m`), Sprint run-up (`18°` lean + dust), Bound/Gather (`z=0.45m`), Whip release (3-frame arm-blur + Bouncer/Yorker/Swing/Slower cues), Follow-through + Fist-Pump/Hands-on-Head.  
**Spinner (`spinnerAnims.ts`)**: Ball-toss ready (`y=23.0m`), 4-step approach, `90°` side-on coil & high-arm loop, Off-Spin Finger-Flick vs Leg-Spin/Googly/Carrom Wrist-Whip, 1-step hop & `HOWZAT!` appeal.  
**Keeper & Fielders (`fielderAnims.ts`)**: Keeper crouch & stumping flick, fielder sprint, diving one-handed catch, relay throw.  
**Camera Director States (`cameraDirector.ts`)**: `BOWLER_RUNUP`, `DELIVERY_FOCUS`, `PERFECT_IMPACT`, `OUTFIELD_TRACK`, `WICKET_ZOOM`, `HAWK_EYE_REPLAY` (+ `60ms` hit-stop & shake).  
**FX (`fxRenderer.ts`)**: 3D pitch-bounce timing ring, bat smear fans, ball ribbons, turf dust, sparks, physics cartwheeling stumps & spinning bails.  
**Procedural Web Audio (`soundEngine.ts`)**: bat crack, snick, pad thud, timber/stumps rattle, crowd roar, DRS beep/UltraEdge hum, boundary horn/fanfare.

---

### 3.H Unified 4-Mode Multiplayer & All 13 Socket.io Events (Sec 8)
- [ ] Modes: `AI`, `PASS_AND_PLAY`, `WEBRTC` (`stun:stun.l.google.com:19302` + 6-digit relay + compressed Base64 SDP/QR), `SOCKET`
- [ ] Fair Play: `MY_SQUAD` and `EQUALIZED_PRO` on every 1v1 mode
- [ ] Anti-Cheat: `SHA-256(bowlInput + nonce)` + public `fieldPreset/customField` → batter locks `batInput` → bowler reveals `{ bowlInput, nonce }` → hash verify + deterministic `resolveBall`
- [ ] **All 13 Socket.io Events**:
  1. `queue:join`  2. `room:create`  3. `room:join`  4. `match:started`  5. `turn:bowl_commit`  6. `turn:bowl_reveal`  7. `turn:bat_submit`  8. `drs:request_review`  9. `drs:resolved`  10. `match:ball_resolved`  11. `match:opponent_disconnected` (`30s` reconnect grace)  12. `match:reconnect`  13. `rtc:signal`

---

### 3.I Complete UI Surface Inventory (9 Screens + 7 Modals/Decks) & Zero-Dead-Button Check (Sec 2, 9)
**9 Screens (`apps/web/src/screens/`)**
1. `HomeScreen.tsx` — Play quick CTA, trophies/coins/tokens/streak bar, pending crates badge, nav to all 8 sub-screens, mute & JSON backup entry
2. `MatchSetupScreen.tsx` — Format (`SUPER_OVER`/`FIVE_OVER`/`T20`), Stadium (locked/unlocked), `TimeOfDay`, `PitchType`, `AiDifficulty`, `FairPlayMode`, Toss choice
3. `LiveMatchScreen.tsx` — Top 10% Broadcast Scorebar (score, overs, RR, ball-shine, stamina, DRS dots, Jumbotron/field/analytics/pause triggers), Middle 55% `MatchCanvas`, Bottom 35% active Pro Deck / Run & Dive
4. `SquadScreen.tsx` — 36-card collection browser, rarity/role filters, Starting XI picker (must include keeper & valid bowler mix), duplicate bar, Lv 1→10 upgrade button, Lv 4/8 Trait badges
5. `BatWorkshopScreen.tsx` — 5 bat tiers with unlock progress, Lv 1→10 upgrade CTA (coins + Willow Tokens), live stat bars, Lv 5 grip skin & Lv 10 trail preview, equip button
6. `StadiumsScreen.tsx` — 6 stadium cards with silhouette previews, unlock criteria & Trophy/Win progress, pitch bias & boundary metrics, default/select button
7. `ArenaLobbyScreen.tsx` — Play mode tabs (`PASS_AND_PLAY`, `WEBRTC`, `SOCKET`), `FairPlayMode` toggle, ELO Quick Match queue, 6-digit Create/Join Room Code, WebRTC compressed Base64 SDP / QR Invite & Reply copy/scan
8. `TournamentScreen.tsx` — 4-Match Knockout Cup bracket (see Risk `R-17`), resume/start match, Championship Crate + `WORLD_XI_DOME` + `Legend Master Blade` reward showcase
9. `LeaderboardScreen.tsx` — Live `/api/leaderboard` global ELO rankings, player rank card, honest offline fallback message (never fake scores)

**7 Modals / Decks (`apps/web/src/components/`)**
1. `BattingProDeck.tsx` — Continuous 360° shot wheel, 3 footwork buttons, 4 shot-pace tiers, Confidence meter, Special unlock state, Pro Minimal HUD toggle
2. `BowlingProDeck.tsx` — Draggable 22-yd pitch reticle, rough patches & weak-zone overlay, 18-delivery picker filtered by bowler style, Seam/Rev dial, Dual-Phase Pace/RPM & Release meter, Field Editor trigger
3. `FieldEditorModal.tsx` — 11 named presets + `CUSTOM_1..3` save/load, 360° drag-and-drop radar (9 outfielders, 30-yd PP, 15-yd, rope), live ICC badge/snap-back, Batter Wagon-Wheel overlay toggle
4. `DrsBroadcastModal.tsx` — 15s `REVIEW?` prompt + `T`-signal button, Stage 1 No-Ball crease check, Stage 2 UltraEdge 64-sample oscilloscope, Stage 3 3D Hawk-Eye 3 boxes + Jumbotron reveal
5. `AnalyticsModal.tsx` — Wagon Wheel, Pitch Map, Manhattan chart, Worm chart, Full Batting & Bowling Scorecard (derived strictly from live `BallOutcome[]`)
6. `CrateRevealModal.tsx` — Zero-timer animated reveal, rarity glow, pity progress indicator (`X/5` Epic, `Y/15` Legend), card duplicate upgrade bar, claim button
7. `PassDeviceCurtain.tsx` — Full-screen privacy shield hiding bowler's reticle/delivery (and reviewer choice) until next player taps Ready

---

## 4. Subtle Interactions, Contradictions & Risk Register

| Risk ID | Severity | Subsystems | Subtle Conflict / Edge Case (with Exact Blueprint Ref) | Required Resolution & Owner |
| :---: | :---: | :--- | :--- | :--- |
| **`R-01`** | **CRITICAL** | `Engine`, `Multiplayer`, `QA Auditor` | **DRS in Super Over Contradiction**: Sec 4.4 (line 278) mandates **`0` DRS reviews in `SUPER_OVER`** (`2` T20, `1` 5-Over). Yet Sec 11.3 (line 395) demands the Server Integration Test run *"a full Super Over + 1 DRS review flow"*. | **Do NOT break the `SUPER_OVER = 0` game law.** In `apps/server/tests/`, run (a) a full `SUPER_OVER` match test verifying `0` reviews & tie-breaker/ELO/reconnect, AND (b) a dedicated `FIVE_OVER` (1 review) Socket.io DRS flow test (or allow an explicit server test-only room config override strictly rejected in ranked play). Flag to QA Auditor before Phase 5 exit. |
| **`R-02`** | **HIGH** | `Engine`, `UI+Economy` | **`FieldPresetId` Count Discrepancy**: Sec 1, 2, 4.3, and 10 say *"12 tactical field presets"*, while Sec 3 (lines 155–158) & Sec 4.3 (line 271) enumerate **11 named presets + `CUSTOM_1..3` = 14 union members**. | **Preserve all 14 exact union names verbatim** so zero contracts break. Expose `NAMED_FIELD_PRESETS` (11), `CUSTOM_FIELD_SLOTS` (3), and `ALL_FIELD_PRESETS` (14) in `fielding.ts`. Label UI accurately (`"11 Tactical Presets + 3 Custom"`). Only add a 12th named ID if Orchestrator explicitly approves a schema amendment. |
| **`R-03`** | **HIGH** | `Engine`, `UI+Economy` | **Unorthodox Special Confidence Threshold**: Sec 4.1.4 (line 254) unlocks `UNORTHODOX_SPECIAL` at **Confidence ≥ `65`** (or Trait), while Sec 4.1 Confidence bullet (line 256) says *"At `75+`, widens `PERFECT` window by `+15%` and unlocks Special shots."* | Pin single source of truth in `constants.ts`: **`SPECIAL_UNLOCK_CONFIDENCE = 65`** (matches specific bullet 4.1.4) and **`HIGH_CONFIDENCE_BOOST = 75`** (`+15%` `PERFECT` window). Reflect both thresholds distinctly on `BattingProDeck.tsx` meter ticks and unit tests. |
| **`R-04`** | **HIGH** | `Engine`, `Multiplayer`, `UI+Economy` | **DRS Multiplayer Sync & Spoiler Prevention**: Sending `trueOutcome` or full `DrsData` inside `match:ball_resolved` before the 15s prompt expires lets a hacked client cheat DRS decisions. Also, disconnected player during 15s DRS window can stall room. | Server emits only `onFieldCall` + `drsAvailable` + `reviewDeadlineMs` initially (withholding `trueOutcome` & Hawk-Eye/UltraEdge payloads until `drs:resolved` or timeout auto-decline). If a player disconnects during the 15s window, hold within the 30s reconnect grace; on expiry auto-decline review. Re-use deterministic `(seed, bowlInput, batInput)` on WebRTC peers. |
| **`R-05`** | **HIGH** | `Engine`, `Graphics+Audio`, `UI+Economy` | **RHB / LHB Mirroring Across 7 Subsystems**: `pitchX` is `-1.35` (leg wide) to `+1.35` (off wide). Flipping batter hand affects: (1) wide detection, (2) Hawk-Eye `OUTSIDE_OFF`/`OUTSIDE_LEG`, (3) ICC leg-side field validator (`<=5` leg, `<=2` behind square leg), (4) rough patches (`outside off` RHB = `outside leg` LHB), (5) wagon-wheel overlay, (6) `LEFT_HANDER_SPIN_CAGE`, (7) skeletal rig & `shotAngleDeg` mirroring. | Define one canonical world-to-batter helper `toBatterSideX(worldX, handedness)` in `packages/engine` (`+x` = off side for RHB, flip sign for LHB). Reuse it across `physics.ts`, `drs.ts`, `fielding.ts`, `ai.ts`, and `FieldEditorModal.tsx`. Unit-test both RHB & LHB explicitly. |
| **`R-06`** | **HIGH** | `Engine`, `UI+Economy`, `Graphics+Audio` | **Ball Shine, Reverse Swing & Rough Patches Persistence**: Ball `shine` MUST persist across overs & bowler changes *within an innings* (reset on innings 2 swap), while rough patches persist *across the entire match* (and decay faster on `DRY_TURNER` / `CHENNAI_FORTRESS`). In `SUPER_OVER` / `FIVE_OVER`, Over 14+ is never reached, so `REVERSE_SWING` (`shine < 35%`, `140+ kph`) must either stay locked (authentic T20 rule) and UI clearly states `"Unlocks <35% Shine"`. | Store `ballShine` on `InningsState` and `roughPatches` on `MatchState` in `rules.ts`. Expose both in `matchStore.ts`, `LiveMatchScreen.tsx` scorebar, `BowlingProDeck.tsx`, and `stadiumRenderer.ts`. Add unit test advancing 14+ overs to verify Reverse Swing unlocks strictly when `shine < 35%`. |
| **`R-07`** | **HIGH** | `Engine`, `Graphics+Audio`, `Multiplayer` | **Dew Factor in Innings 2 (`DYNAMIC_DUSK_TO_NIGHT`)**: Sec 5 line 301 scopes Dew (`-12%` spin grip, `+6%` skid) to Innings 2 of `DYNAMIC_DUSK_TO_NIGHT` (T20). Ambiguous for `NIGHT` matches or 5-Over/Super Over with `DYNAMIC_DUSK_TO_NIGHT`. | Apply Dew whenever `innings === 2 && (timeOfDay === 'DYNAMIC_DUSK_TO_NIGHT' || timeOfDay === 'NIGHT')` (or strictly `DYNAMIC_DUSK_TO_NIGHT` if testing strict parity — pin exact flag `dewActive: boolean` on `InningsState` shared across client prediction, `stadiumRenderer`, & server `resolveBall`). Display Dew droplet badge on Innings 2 scorebar. |
| **`R-08`** | **MEDIUM** | `Graphics+Audio`, `QA Auditor` | **"14-Joint Rig" Label vs 17 Named Joints**: Sec 6 (line 310) enumerates `pelvis, spine, chest, neck, head, l/rShoulder, l/rElbow, l/rWrist, l/rHip, l/rKnee, l/rAnkle` (**17 joints**) + `batGrip, batTip` (**2 bat nodes** = 19 transforms). | Implement ALL **17 named joints + 2 bat nodes** in `rig.ts` (exceeds "14-joint" floor with zero missing names). Assert finiteness & spatial bounds for all 19 nodes across `t ∈ [0,1]` in `apps/web/src/canvas/__tests__/*.test.ts`. |
| **`R-09`** | **MEDIUM** | `Graphics+Audio`, `Engine` | **ShotAnimStyle Count ("10 strokes" vs 13 enum values)**: Sec 6 calls out 10 strokes (grouping Cover/Straight Drive), while `types.ts` defines **13** `ShotAnimStyle` members (7 core + 4 specials + `PLAY_AND_MISS` + `THICK_EDGE`). | Author distinct keyframes for **all 13 `ShotAnimStyle` values** in `batsmanAnims.ts`, plus idle/trigger/sprint/dive/celebrate, and test every single one in Vitest. |
| **`R-10`** | **MEDIUM** | `Multiplayer`, `Orchestrator` | **Free Render Deploy Gotchas**: (a) Free tier has **ephemeral disk** (SQLite wipes on restart/deploy unless persistent disk added), (b) **~15-min idle spin-down** (30–50s cold start breaks naive WebSocket connect), (c) `apps/server/render.yaml` vs Render Blueprint root lookup, (d) `better-sqlite3` native compilation on Node 22 Alpine fails without build tools. | Use `node:22-bookworm-slim` with `python3 make g++` in `Dockerfile` (multi-stage build copying runtime `dist/` + `node_modules`). Set `dockerfilePath: apps/server/Dockerfile` and `dockerContext: .` in `apps/server/render.yaml` (and note root symlink/copy instructions in `README.md`). Add reconnect/cold-start backoff in `socketTransport.ts` and document ephemeral SQLite warning prominently. |
| **`R-11`** | **MEDIUM** | `Multiplayer`, `UI+Economy` | **WebRTC QR / SDP Compression Missing Deps**: `apps/web/package.json` has zero QR/compression packages (`qrcode`, `lz-string`), yet Sec 8 requires compressed Base64 SDP / QR Invite & Reply codes. | Implement Web-standard `CompressionStream('deflate-raw')` (with raw Base64URL fallback) + lightweight pure-TS SVG QR encoder/decoder OR install minimal `qrcode` package (explicitly update `package.json`). Note: camera scanning is optional fallback next to copy/paste Base64 SDP code so Playwright headless tests pass cleanly without webcam hardware. |
| **`R-12`** | **MEDIUM** | `Multiplayer` | **Express 4 vs `@types/express` 5 Mismatch**: `apps/server/package.json` lists `"express": "^4.21.2"` alongside `"@types/express": "^5.0.0"`. | Watch strict `npm run typecheck` on `req`/`res` handler return types; pin `@types/express` to `^4.17.21` if TS complains on Express 4 APIs. |
| **`R-13`** | **MEDIUM** | `UI+Economy`, `Multiplayer` | **Custom Field Slots & JSON Import Integrity**: Users persist `CUSTOM_1..3` in IndexedDB and can JSON Export/Import profiles. A malformed JSON import could crash the app; a hacked client could send illegal `customField` online. | Validate JSON imports strictly (schema check + fallback defaults + version field) and clamp/validate `customField` through `validateField()` on **both** client (`FieldEditorModal`) and server (`matchRoom.ts`). Server remains authoritative for online ELO & leaderboards. |
| **`R-14`** | **MEDIUM** | `Engine`, `UI+Economy` | **Economy Formula & Pity Edge Cases**: Ambiguity in bat formula (`L` = current `1..9` vs target `2..10`; `tierIdx` = `0..4` vs `1..5`), stacking order of Online `1.5×` × Streak `+20%..+100%`, and whether Championship Crate (guarantees 2 Epic + 1 Legend) resets or skips pity counters. | Document & unit-test exact rules in `economy.ts`: `L = currentLevel (1..9)` for upgrading to `L+1`, `tierIdx = 0..4` (Kashmir=0), multiplicative `(baseWin * onlineMult * streakMult) + flatMilestones`, and reset `epicPity` whenever any Epic/Legend drops and `legendPity` whenever any Legend drops. |
| **`R-15`** | **MEDIUM** | `Engine` | **Free Hit Carry-Over & Overdrive Deadband**: If a Free Hit delivery itself is a Wide or Front-Foot No-Ball, Free Hit must remain active for the next legal ball. Also note `paceEffort` `0.92..0.94` sits between green (`0.78..0.92`) and Overdrive (`>0.94`). | Keep `isFreeHit` true until a legal delivery completes without No-Ball/Wide. Treat `0.92 < paceEffort <= 0.94` as amber high-effort (normal pace cap, slightly narrower release, 0% Overdrive No-Ball risk). Test both in Vitest. |
| **`R-16`** | **MEDIUM** | `Orchestrator`, `UI+Economy` | **Capacitor Native Guards & PWA Assets**: Calling `@capacitor/haptics` / `@capacitor/status-bar` directly in browser/Playwright can throw unhandled rejections. Also `public/icon.svg` alone lacks PNG `192×192`/`512×512` icons for strict Android/iOS install banners, and Workbox `navigateFallback: 'index.html'` must not intercept `/api`, `/health`, `/socket.io`. | Guard all Capacitor plugins behind `Capacitor.isNativePlatform()` (web fallback `navigator.vibrate?.()`). Add `navigateFallbackDenylist: [/^\/api/, /^\/health/, /^\/socket\.io/]` in `vite.config.ts`. Optionally add `192`/`512` PNG icons before Android store build. |
| **`R-17`** | **LOW** | `Engine`, `UI+Economy` | **Knockout Cup Bracket Spec & BowlerStyle Mapping**: Sec 7 specifies a 4-Match Knockout Cup (unlocks Championship Crate, `WORLD_XI_DOME`, `Legend Master Blade`) without naming rounds. Also clarify which spin deliveries belong to `OFF_SPIN` vs `LEG_SPIN`. | Define 4-round Cup in `rules.ts`/`TournamentScreen.tsx` (`Round of 16 → QF → SF → Final` escalating AI `ROOKIE → CLUB → PRO → LEGEND`, persisted in IndexedDB). Map all 18 deliveries clearly across `FAST`/`MEDIUM_FAST` (9 pace) and `OFF_SPIN`/`LEG_SPIN` (shared `TOP_SPINNER`/`FLIGHTED` + specialist variations). |
| **`R-18`** | **LOW** | `Graphics+Audio`, `UI+Economy` | **Web Audio Autoplay & Node-Env Vitest**: iOS/Android Safari/Chrome block `AudioContext` until first user tap. `apps/web/vitest.config.ts` uses `environment: 'node'`, so canvas/rig unit tests cannot rely on `document`/`window` globals. | Lazy-initialize/resume `AudioContext` on first pointerdown inside `soundEngine.ts` with safe silent fallback in headless environments. Keep `projection.ts`, `keyframeEngine.ts`, `rig.ts` math, and all `*Anims.ts` free of DOM globals so Vitest runs cleanly in Node. |

---

## 5. Mandatory Automated Verification Gate Traceability (BLUEPRINT Sec 11)

| Gate ID | BP Sec 11 Check | Exact Command | Required Assertions | Owner Role |
| :---: | :--- | :--- | :--- | :--- |
| `GATE-1` | Type Safety | `npm run typecheck` | Zero TS errors in `@pitchcraft/engine`, `@pitchcraft/web`, `@pitchcraft/server` | `Orchestrator` |
| `GATE-2A` | Engine Physics & Rules | `npm run test:engine` | **55+ tests**: footwork synergy vs mismatch, confidence `65`/`75` thresholds, ball shine → reverse swing post-Over 13, bowler stamina fatigue curve, Free Hit immunity & carry-over, Wide/No-Ball, Super Over tie-breaker, economy rewards/streaks/milestones/pity crates/bat upgrades, commit-reveal tamper rejection, all 12 traits | `Engine` |
| `GATE-2B` | ICC Field Validator | `npm run test:engine` | Rejects `>2` outside 30-yd in PP, `>5` post-PP, `>5` leg side, `>2` behind square leg — for both **RHB and LHB** | `Engine` |
| `GATE-2C` | DRS Engine Tests | `npm run test:engine` | Umpire's Call retains review; Overturned flips wickets & retains review; Upheld decrements review; UltraEdge 64-sample spike (`>0.72`) detected; ~`7%` umpire error over large seeded sample | `Engine` |
| `GATE-2D` | Skeletal Rig & Anims | `npm run test:web` | All pacer, spinner, fielder, and **13** `ShotAnimStyle` clips + RHB/LHB mirroring produce finite bounded coords across all 17 joints + 2 bat nodes for `t ∈ [0, 1]` | `Graphics+Audio` |
| `GATE-3` | Multiplayer Integration | `npm run test:server` | Spin up `apps/server`, connect 2 `socket.io-client` instances, run full `SUPER_OVER` via `turn:bowl_commit` → `turn:bat_submit` → `turn:bowl_reveal` (canonical winner, ELO update, 30s reconnect sync) + 1 DRS review flow (`FIVE_OVER` fixture per Risk `R-01`!) + tamper rejection + ICC `customField` rejection + `rtc:signal` relay | `Multiplayer` |
| `GATE-4A` | E2E Canvas & Overs | `npm run test:e2e` | `390×844` viewport, zero console/page errors, animated non-blank `<canvas>` pixel diffs across both a **Pace over** and a **Spin over** | `QA Auditor` |
| `GATE-4B` | E2E Field Editor | `npm run test:e2e` | Open `FieldEditorModal`, drag fielder, verify ICC violation snap-back/badge, save legal layout to `CUSTOM_1`, confirm persistence across reload | `QA Auditor` |
| `GATE-4C` | E2E 3-Stage DRS | `npm run test:e2e` | Trigger DRS review (in `FIVE_OVER` or `T20`!), verify Stage 1 (No-Ball) → Stage 2 (UltraEdge) → Stage 3 (Hawk-Eye) render & resolve cleanly | `QA Auditor` |
| `GATE-4D` | E2E Economy Loop | `npm run test:e2e` | Complete Super Over vs AI → claim Victory Crate → upgrade Kashmir Willow to Lv 2 → upgrade a Player Card → reload → assert IndexedDB persistence | `QA Auditor` |
| `GATE-4E` | E2E 1v1 Modes | `npm run test:e2e` | Local 1v1 `PassDeviceCurtain` handoff AND 2-browser-context Online 1v1 via 6-digit Room Code synchronization | `QA Auditor` |
| `GATE-5` | Production, PWA & Native | `npm run build` | Clean build outputting `apps/web/dist/manifest.webmanifest` and `apps/web/dist/sw.js`, `apps/server/dist/index.js`, `packages/engine/dist/index.js`; Capacitor config valid (`com.pitchcraft.cricket`); `Dockerfile`, `render.yaml` & `README.md` verified | `Orchestrator` |

---

## 6. Zero-Mock-Button & Visual QA Sign-Off Checklist (Phase 7)
- [ ] Every button, tab, toggle, and modal CTA across all **9 screens** and **7 modals/decks** invokes real logic/navigation (no dead `onClick`, no alert/toast-only stubs, no `"Coming Soon"` labels).
- [ ] No player rendered as a circle, capsule, or stick figure on any screen or canvas state.
- [ ] All 6 stadiums visually distinct in screenshots (`DAY`, `DUSK`, `NIGHT`, `DYNAMIC_DUSK_TO_NIGHT` + Jumbotron readable).
- [ ] `FieldEditorModal` displays radar lines (30-yd PP, 15-yd, boundary rope), wagon-wheel overlay, and crisp ICC error badge.
- [ ] `DrsBroadcastModal` displays 15s countdown bar, popping-crease check, 64-sample UltraEdge waveform, and 3-box Hawk-Eye panel (`PITCHING` / `IMPACT` / `WICKETS`).
- [ ] `390×844` mobile screenshots show 10% / 55% / 35% portrait ergonomics with zero horizontal overflow or overlapping text.
- [ ] `npm run typecheck`, `npm run test`, `npm run build`, and `npm run test:e2e` all pass 100% cleanly on final commit.
