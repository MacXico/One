# PitchCraft Cricket

A **100% free, earn-by-winning**, mobile-first **PWA** (Capacitor 6 ready for Android & iOS) cricket game built on a single deterministic TypeScript engine shared across web, WebRTC peers, and an authoritative Node.js + Socket.io server.

Supports **Super Over**, **Quick 5-Over**, and **Full T20** formats across **Adaptive AI**, **Local Pass-and-Play 1v1**, **Zero-Server WebRTC 1v1**, and **Authoritative Online 1v1** — with both **My Squad** and **Equalized Pro** fair-play modes.

---

## Core Pillars & Features

- **100% Free, Earn-by-Winning Economy**  
  Zero real-money store, zero ads-for-power, and zero crate wait-timers. Earn Coins, Trophies, Willow Tokens, and instant-open Victory Crates (**Bronze**, **Silver**, **Gold**, **Championship**) via match wins, Online `1.5×` bonuses, win streaks (up to `+100%`), and 7 skill milestones (Fifty, Century, 3-Fer, 5-Fer, Hat-Trick, Maiden, Successful DRS Overturn). Includes pity guarantees (Epic every 5th crate, Legend every 15th crate), a **5-tier × 10-level Bat Workshop**, and **36 player cards** (16 Common incl. 11 Starter XI, 10 Rare, 6 Epic, 4 Legend) with **12 active Signature Traits**.
- **Pro 360° Batting & Timing Ring**  
  Continuous `0°–360°` shot wheel, **3 Footwork axes** (`FRONT_FOOT`, `BACK_FOOT`, `STEP_OUT`) with length synergy/mismatch physics, **4 Shot-Pace tiers** (`DEFEND`, `TIMED_GROUND`, `POWER_LOFT`, `UNORTHODOX_SPECIAL`), **4 unorthodox specials** (*Helicopter Shot*, *Dilscoop/Ramp*, *Reverse Sweep*, *Upper Cut*), **Batter Confidence (`0–100`)**, interactive running & diving bat-slides, a **3D pitch-bounce timing ring**, and a toggleable **Pro Minimal HUD**.
- **3-Step Bowling, Ball Aging, Reverse Swing & Stamina**  
  Draggable 22-yard pitch reticle with progressive rough patches (`+35%` spin turn) and batter weak-zone overlay (after 3+ balls), **18 deliveries** (9 pace + 9 spin), Seam/Rev intensity dial (`0.0–1.0`), and a dual-phase Pace/RPM & Crease Release meter (with Overdrive `>0.94` bonus pace/RPM and `22%` No-Ball risk). Ball **shine** wears across an innings to unlock **Reverse Swing** below `35%` shine at `140+ kph`, while **bowler stamina** (`-18`/over) drives rotation strategy.
- **11 Named + 3 Custom Field Presets & Live ICC Rule Validator**  
  Includes all 11 tactical presets (`POWERPLAY_ATTACK`, `BALANCED`, `DEATH_BOUNDARY`, `SPIN_TRAP`, `OFF_SIDE_RING`, `ALL_OUT_ATTACK`, `TEST_THREE_SLIPS`, `BODYLINE_LEG_TRAP`, `YORKER_STRAIGHT_SCREEN`, `LEFT_HANDER_SPIN_CAGE`, `SINGLE_SAVER_RING`) plus **3 saveable custom slots** (`CUSTOM_1`, `CUSTOM_2`, `CUSTOM_3`) persisted in IndexedDB. Features a 360° drag-and-drop radar editor with live **ICC legality validation** (mirrored for RHB/LHB, enforced both client- and server-side) and a toggleable batter **wagon-wheel overlay**.
- **Full 3-Stage Broadcast DRS**  
  Review allocations (`2` per innings in T20, `1` in 5-Over, `0` in Super Over), calibrated `7%` umpire human-error margin on tight calls, `15s` review prompt with `T`-signal button, and full 3-stage third-umpire sequence: **Front-Foot No-Ball** → **UltraEdge (64-sample waveform)** → **3D Hawk-Eye (`PITCHING` / `IMPACT` / `WICKETS` + Umpire's Call)** culminating in a Jumbotron reveal. Reviews are retained on overturned calls and Umpire's Call.
- **6 Unlockable Stadiums, Dynamic Dusk-to-Night & Dew Factor**  
  *Mumbai Marine Bowl*, *Melbourne Grand Colosseum*, *London Heritage Pavilion*, *Chennai Chepauk Fortress*, *Dharamshala Himalayan Arena*, and *World XI Championship Dome* — each with distinct pitch bias, boundary dimensions, architectural silhouettes, and integrated **Jumbotron**. Supports `DAY`, `DUSK`, `NIGHT`, and `DYNAMIC_DUSK_TO_NIGHT` transitions with an Innings 2 **Dew Factor** (`-12%` spin grip, `+6%` skid onto bat).
- **14-Joint Skeletal Animation Engine & Procedural Web Audio**  
  Zero circles or stick figures: anatomical 2.5D depth-sorted rig built on `17` named skeletal joints (`pelvis`, `spine`, `chest`, `neck`, `head`, `l/rShoulder`, `l/rElbow`, `l/rWrist`, `l/rHip`, `l/rKnee`, `l/rAnkle`) plus `batGrip` / `batTip` bones, cubic-Bezier keyframe interpolation, `120ms` cross-fade blending, and automatic RHB/LHB mirroring. Dedicated motion trees for pacers, spinners, batsmen (all 13 `ShotAnimStyle` clips + sprint/dive/celebrations), keepers, and fielders — paired with a 6-state broadcast camera director, hit-stop, flying bails, and synthesized Web Audio SFX.
- **4 Unified Play Modes (`MatchTransport`)**  
  1. **Adaptive AI** (`ROOKIE`, `CLUB`, `PRO`, `LEGEND`)  
  2. **Local Pass-and-Play 1v1** (with `PassDeviceCurtain` privacy shield)  
  3. **Zero-Server WebRTC 1v1** (`stun:stun.l.google.com:19302` via 6-digit relay or compressed Base64 SDP / SVG QR invite & reply)  
  4. **Authoritative Online 1v1** (Node.js + Socket.io, SHA-256 commit-reveal anti-cheat, expanding-window ELO matchmaking, 6-digit room codes, `30s` reconnect grace, SQLite leaderboard)

---

## Architecture & Monorepo Layout

Requires **Node.js >= 20** (Node 22 recommended for Docker/production parity).

```text
pitchcraft-cricket/
├── package.json                  # npm workspaces root & orchestrator scripts
├── tsconfig.base.json            # Shared strict TypeScript config (ES2022)
├── playwright.config.ts          # Mobile 390×844 Playwright E2E configuration
├── scripts/dev.mjs               # Launches @pitchcraft/web + @pitchcraft/server together
├── docs/
│   ├── CTO_ARCHITECTURE.md       # System architecture & contracts
│   ├── DESIGN_SYSTEM.md          # Visual tokens & mobile ergonomics spec
│   └── PRODUCTION_MATRIX.md      # Requirement-to-test traceability & risk register
├── packages/engine/              # @pitchcraft/engine — pure deterministic TS engine
│   ├── src/
│   │   ├── types.ts, constants.ts, rng.ts, catalog.ts
│   │   ├── physics.ts, drs.ts, fielding.ts, rules.ts, ai.ts
│   │   └── economy.ts, commitReveal.ts, index.ts
│   └── tests/                    # Vitest unit tests
├── apps/web/                     # @pitchcraft/web — React 19 + Vite 6 + Tailwind v4 PWA
│   ├── capacitor.config.ts       # Capacitor 6 config (appId: com.pitchcraft.cricket)
│   ├── vite.config.ts            # vite-plugin-pwa manifest & Workbox offline precaching
│   └── src/
│       ├── audio/                # Procedural Web Audio SFX (soundEngine.ts)
│       ├── canvas/               # Projection, camera, 6 stadiums, rig, animations, FX
│       ├── transport/            # AI, Pass-and-Play, WebRTC, and Socket.io adapters
│       ├── store/                # IndexedDB persistence (profileStore) & matchStore
│       ├── screens/              # 9 screens (Home, Setup, Live, Squad, Bat, Stadiums, Arena, Cup, Leaderboard)
│       ├── components/           # 7 decks/modals (Batting, Bowling, Field Editor, DRS, Analytics, Crate, Curtain)
│       └── lib/                  # Safe Capacitor haptics, QR encoder, formatters
├── apps/server/                  # @pitchcraft/server — Node 22 + Express + Socket.io + SQLite
│   ├── Dockerfile                # Multi-stage Node 22 build (with better-sqlite3 toolchain)
│   ├── render.yaml               # Free-tier Render Blueprint
│   ├── src/                      # index.ts, matchmaking.ts, matchRoom.ts, signaling.ts, protocol.ts, db.ts
│   └── tests/                    # Socket.io & REST integration tests
└── e2e/                          # Playwright mobile viewport (390×844) full-flow specs
```

### Server REST Endpoints (`apps/server`)
- `GET /health` — Server health & readiness check (used by Playwright and Render)
- `GET /api/leaderboard` — Global ELO leaderboard from SQLite
- `GET /api/profile/:playerId` — Player profile & stats lookup
- `GET /api/matches/:playerId` — Player match history

---

## Quick Start

Install workspace dependencies and launch both the Vite PWA (`http://localhost:5173`) and the Express/Socket.io server (`http://localhost:4000`) with a single command:

```bash
npm install
npm run dev
```

During local development, Vite proxies `/api`, `/health`, and `/socket.io` (WebSocket enabled) to `http://localhost:4000`.

To run each process independently:

```bash
npm run dev:web     # Frontend PWA on :5173
npm run dev:server  # Realtime server on :4000
```

---

## Verification Commands

Run the full check suite from the repository root:

```bash
npm run typecheck   # Strict TypeScript check across engine, web, and server
npm run test        # Vitest suites across @pitchcraft/engine, @pitchcraft/web, and @pitchcraft/server
npm run build       # Builds engine, web PWA (manifest.webmanifest + sw.js), and server dist/
npm run test:e2e    # Playwright mobile viewport (390×844) end-to-end tests
```

Workspace-scoped targets are also available:

```bash
npm run test:engine
npm run test:web
npm run test:server
npm run build:engine
npm run build:web
npm run build:server
```

---

## Capacitor 6 Native Builds (Android & iOS)

Native packaging is configured in [`apps/web/capacitor.config.ts`](apps/web/capacitor.config.ts) with:
- **App ID**: `com.pitchcraft.cricket`
- **App Name**: `PitchCraft Cricket`
- **Web Dir**: `dist`
- **Status Bar**: Dark theme (`#0a151c`), `androidScheme: 'https'`

Haptics (`@capacitor/haptics`) and StatusBar (`@capacitor/status-bar`) calls are guarded at runtime for web browsers and PWAs.

```bash
# 1. Build the shared engine & production web bundle from the monorepo root
npm run build:engine && npm run build:web

# 2. Switch into the web workspace for Capacitor CLI commands
cd apps/web

# 3. Add native platforms (first time only)
npx cap add android
npx cap add ios

# 4. Copy dist/ and sync Capacitor plugins
npx cap sync

# 5. Open in Android Studio or Xcode to run/sign APK, AAB, or IPA
npx cap open android
npx cap open ios
```

*(Note: `npx cap add ios` and Xcode builds require macOS.)*

---

## CI/CD & Hosting (`GitHub Actions`, `GitHub Pages`, `Render`)

### 1. GitHub Actions CI (`.github/workflows/ci.yml`)
Every push and pull request to `main` automatically runs `npm ci`, `npm run typecheck`, `npm run build` (asserting `manifest.webmanifest`, `sw.js`, `icon-192.png`, and `icon-512.png`), and `npm run test` (engine, skeletal rig, transport, and Socket.io integration tests).

### 2. GitHub Pages PWA Frontend (`.github/workflows/deploy-pages.yml`)
Enable **Settings → Pages → Source: GitHub Actions** to publish the mobile-first PWA automatically from `main`:
- Builds with `VITE_BASE_PATH=/<repo>/` so assets, manifest, and Service Worker resolve cleanly on GitHub Pages subpaths.
- Optionally set repository variable `VITE_SERVER_URL` (e.g., `https://pitchcraft-cricket-server.onrender.com`) so Online 1v1 Socket.io connects automatically to your deployed server.

### 3. Free Render Server Deployment (`render.yaml` & `apps/server`)

The realtime server ships with a multi-stage [`apps/server/Dockerfile`](apps/server/Dockerfile) (using `node:22-bookworm-slim` with `python3`, `make`, and `g++` to compile `better-sqlite3`), a root [`render.yaml`](render.yaml) Blueprint, and [`apps/server/render.yaml`](apps/server/render.yaml).

#### Deploy Steps
1. Push this repository to GitHub/GitLab.
2. In the **Render Dashboard**, choose **New → Blueprint** (auto-detects root `render.yaml`) or **New → Web Service → Docker**:
   - **Docker Context Directory**: `.` (monorepo root — required to build `@pitchcraft/engine` and `@pitchcraft/server`)
   - **Dockerfile Path**: `apps/server/Dockerfile`
   - **Health Check Path**: `/health`
3. Configure environment variables:
   - `NODE_ENV`: `production`
   - `PORT`: `4000`
   - `DATABASE_PATH`: `/tmp/pitchcraft.sqlite` (free tier) or `/data/pitchcraft.sqlite` (when a persistent disk is mounted)
   - `CLIENT_ORIGIN`: Your deployed PWA origin(s) for CORS (e.g., `https://macxico.github.io`, or comma-separated list; defaults to permissive wildcard when unset/`*`)
4. To test the container locally from the monorepo root:
   ```bash
   docker build -f apps/server/Dockerfile -t pitchcraft-server .
   docker run -p 4000:4000 -e CLIENT_ORIGIN="http://localhost:5173" -e DATABASE_PATH="/tmp/pitchcraft.sqlite" pitchcraft-server
   ```

> **Free Tier Caveats**
> - **Ephemeral SQLite Storage**: Render's free tier does not include persistent disks, so SQLite data at `/tmp/pitchcraft.sqlite` resets on redeploys and container restarts. Attach a persistent disk mounted at `/data` and set `DATABASE_PATH=/data/pitchcraft.sqlite` on a paid plan for durable global leaderboards and match history.
> - **Cold Starts**: Free instances spin down after ~15 minutes of inactivity (~30–50s wake time on the next `/health`, REST, or Socket.io request).

---

## Documentation

- [BLUEPRINT.md](BLUEPRINT.md) — Binding product & engineering specification
- [docs/AUDIT_REPORT.md](docs/AUDIT_REPORT.md) — Level 7 QA gate scorecard & visual audit
- [docs/PRODUCTION_MATRIX.md](docs/PRODUCTION_MATRIX.md) — Complete requirement traceability, checklists & risk register
- [docs/CTO_ARCHITECTURE.md](docs/CTO_ARCHITECTURE.md) — System architecture & interface contracts
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Visual design tokens & mobile layout system
