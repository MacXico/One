# PitchCraft Cricket — Broadcast Design System & Creative Direction

**Role**: Chief Designer & Broadcast Creative Director (Level 3)  
**Target Platform**: Mobile-First PWA (`390×844` Portrait) + Capacitor Android/iOS + Centered Desktop Stage  
**Stack**: React 19 · Tailwind CSS v4 (`@theme`) · HTML5 2.5D Canvas (60 FPS) · Web Audio API  
**Status**: Canonical Visual Specification (Companion to [`BLUEPRINT.md`](../BLUEPRINT.md))

---

## 1. Creative Direction & Broadcast Anti-Cliché Manifesto

PitchCraft Cricket must look and feel like a **flagship live television cricket broadcast** — specifically the crisp structural authority of **ICC World Feed / IPL broadcast graphics**, the anatomical clarity of ***Cricket 24***, and the **warm, sunlit turf magic** of a packed stadium during golden hour and floodlit night play.

### 1.1 Core Design Principles

1. **Sports Broadcast Precision Over App Clutter**: Every panel behaves like a live TV lower-third or hardware broadcast deck — solid deep-slate luminance steps, razor-thin `1px` specular rules, subtle directional chamfers on scorebugs, and tabular condensed numerals that remain razor-sharp at a glance mid-delivery.
2. **Figure-Ground Luminance Discipline**: The 2.5D stadium canvas is rich, luminous, and alive (emerald mowed stripes, golden sunlight, warm amber pylons), while UI chrome stays quiet in disciplined deep broadcast navy-slate (`#0a151c` → `#11222d` → `#1a303f`). Color saturation on UI chrome is reserved strictly for **game-state signal** (Gold = Championship/Six/Active, Crimson = Seam/Wicket/Overdrive, Emerald = Timing Sweet Spot/Not Out, Cyan = Hawk-Eye/Short/Telemetry).
3. **Outdoor & Indoor High-Contrast Ergonomics**: Designed to be played comfortably on a phone outdoors in daylight as well as dimmed bedrooms at night. Every text pairing meets or exceeds WCAG AA (computed in Section 2.4).
4. **Physical Tactility Without Noise**: Buttons respond with crisp mechanical detents (`1–2px` travel, inner top bevel release, Capacitor haptic tick) — never floaty blob morphing or distracting idle pulses.

### 1.2 Explicit Anti-Cliché Ban List

Engineers and UI contributors **must never** introduce the following:

| Banned Pattern | Broadcast Alternative |
| :--- | :--- |
| Purple-on-dark neon gradients (`#8b5cf6` / `#a855f7` / magenta synthwave glow) | Deep Broadcast Navy/Slate (`#0a151c`, `#11222d`) with warm Willow Gold (`#e0a943`) and Hawk-Eye Cyan (`#38bdf8`) accents only where semantically meaningful. |
| Glowing rainbow / animated RGB card outlines | Solid `1px` hairline borders (`rgba(244, 247, 245, 0.12)`) or single-color `2px` top-edge accent stripes for rarity/selection. |
| Cluttered bento icon boxes or flat SaaS dashboard cards | Broadcast split-rails, tabular scorecard grids, clean tonal separation, and generous breathing room. |
| Pulsing "biscuit" eyebrow pills floating above headlines | Clean uppercase condensed broadcast straplines (`Barlow Condensed`, `0.12em` tracking, no pill border, no pulse). |
| Circles, capsules, or stick figures for cricketers | Full 14-joint anatomical 2.5D skeletal rig (`rig.ts`) with tapered limbs, pads, gloves, helmet grilles, and shadows. |
| Continuous idle glow/bounce animations on buttons | Static crisp resting state; motion strictly tied to real events (ball release, contact, boundaries, DRS reveals, state transitions). |
| Translucent milky glass washing out grass contrast | High-opacity tinted slate (`#0a151c/92` with `backdrop-blur-md`) only on overlays that float over active video/canvas. |

---

## 2. Color System & Tailwind v4 `@theme` Tokens

Drop the following block directly into `apps/web/src/index.css`. All surface, semantic, rarity, and typography tokens compile natively with `@tailwindcss/vite` (Tailwind CSS v4).

> **Note on PWA / Native Status Bar Alignment**: `apps/web/vite.config.ts` and `apps/web/capacitor.config.ts` currently specify `#0b141a`. Align both `theme_color`, `background_color`, and `StatusBar.backgroundColor` to `#0a151c` (`--color-broadcast-950`) for a seamless bezel-less portrait frame.

```css
@import "tailwindcss";

@theme {
  /* ─── Broadcast Navy / Slate Chrome ─── */
  --color-broadcast-backdrop: #060d12;  /* Outer desktop stage backdrop */
  --color-broadcast-950: #0a151c;       /* Deepest chrome: scorebar, modals, canvas letterbox */
  --color-broadcast-900: #11222d;       /* Primary deck & screen surface */
  --color-broadcast-800: #1a303f;       /* Elevated card, control well, active row */
  --color-broadcast-700: #244052;       /* Hover surface, hairline bezel rule */
  --color-broadcast-600: #31536a;       /* Strong separator, inactive track */

  /* ─── Crisp Chalk White & Neutrals ─── */
  --color-chalk: #f4f7f5;               /* Primary ink, score digits, pitch creases */
  --color-chalk-secondary: #c8d3cf;     /* Secondary labels, commentary body */
  --color-chalk-muted: #9db0ba;         /* Inactive tab labels, column headers */
  --color-chalk-dim: #7e94a0;           /* Subtle metadata, disabled captions (use on 950/900) */
  --color-chalk-disabled: #516672;      /* Spent dots, locked outlines */

  /* ─── Core Brand & Match Signal Accents ─── */
  --color-willow-gold: #e0a943;         /* Primary brand CTA, boundaries, trophy, peak confidence */
  --color-willow-gold-light: #f2c96b;   /* Specular gold rim, hover fill */
  --color-willow-gold-deep: #b88224;    /* Pressed CTA bevel, antique brass icon */
  --color-willow-gold-muted: #3a2e16;   /* Subtle gold wash tint behind active callouts */

  --color-seam-red: #c93832;            /* Cricket ball seam, wicket badge fill, crimson accent */
  --color-seam-red-bright: #e34d46;     /* Glossy new-ball highlight, overdrive peak */
  --color-seam-red-deep: #8f231f;       /* Ball shadow side, danger pressed state */

  --color-turf-deep: #1d6f42;           /* Broadcast mowed dark stripe, turf-tinted buttons */
  --color-turf-mid: #258a51;            /* Primary sunlit emerald outfield stripe */
  --color-turf-bright: #2e9f5e;         /* Daytime peak stripe highlight */
  --color-turf-fringe: #968a5c;         /* Outfield apron / dry clay transition */

  --color-floodlight: #f5b942;          /* Amber tower flare, good-length ring, Free Hit bar */
  --color-umpire-green: #22b561;        /* NOT OUT, release sweet spot, synergy indicator */
  --color-umpire-green-fill: #167a41;   /* Filled green badge paired with chalk white text */
  --color-out-scarlet: #e03e36;         /* OUT reveal block (large display), NO BALL stripe */
  --color-out-scarlet-fill: #b8322c;    /* Small filled OUT / error badge paired with chalk white */
  --color-out-scarlet-text: #f06861;    /* Accessible scarlet text on #0a151c / #11222d */
  --color-hawkeye-cyan: #38bdf8;        /* Hawk-Eye trail, short-length ring, UltraEdge, focus ring */
  --color-hawkeye-cobalt: #1d4ed8;      /* Spin-drift secondary edge & deep tracking tunnel */

  /* ─── Rarity Tiers (Zero Purple Neon Slop) ─── */
  --color-rarity-common: #9bb0ba;       /* Brushed Steel */
  --color-rarity-rare: #38bdf8;         /* Broadcast Sky */
  --color-rarity-epic: #e8703a;         /* Forged Vermilion-Copper */
  --color-rarity-legend: #f5b942;       /* Championship Willow Gold */

  /* ─── Team Default High-Contrast Kits ─── */
  --color-kit-a-primary: #153e75;       /* Royal Broadcast Navy */
  --color-kit-a-accent: #e0a943;        /* Willow Gold chevron */
  --color-kit-b-primary: #b8292f;       /* Heritage Crimson */
  --color-kit-b-accent: #f4f7f5;        /* Crisp Ivory trim */

  /* ─── Hairline Borders & Translucent Scrims ─── */
  --color-border-subtle: rgb(244 247 245 / 0.09);
  --color-border-default: rgb(244 247 245 / 0.14);
  --color-border-strong: rgb(244 247 245 / 0.24);
  --color-scrim-overlay: rgb(6 13 18 / 0.78);
  --color-scrim-scorebar: rgb(10 21 28 / 0.94);

  /* ─── Typography Families ─── */
  --font-display: "Barlow Condensed", "Arial Narrow", "Roboto Condensed", ui-sans-serif, system-ui, sans-serif;
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, ui-sans-serif, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace;

  /* ─── Elevation Radii (Crisp Broadcast Geometry) ─── */
  --radius-chip: 0.25rem;               /* 4px — ball-by-ball dots, tags */
  --radius-control: 0.5rem;             /* 8px — tactile buttons, pills, inputs */
  --radius-panel: 0.75rem;              /* 12px — cards, modal shells */
  --radius-sheet: 1rem;                 /* 16px — bottom sheets top corners */
  --radius-pill: 9999px;                /* Strictly for radial wheel, stamina dots, toggle thumbs */

  /* ─── Structural Shadows (Depth Without Neon Fog) ─── */
  --shadow-stage: 0 32px 80px rgb(0 0 0 / 0.68), 0 0 0 1px rgb(244 247 245 / 0.10);
  --shadow-panel: 0 10px 28px rgb(0 0 0 / 0.42);
  --shadow-detent-up: inset 0 1px 0 rgb(244 247 245 / 0.10), 0 2px 0 rgb(0 0 0 / 0.38);
  --shadow-detent-down: inset 0 2px 4px rgb(0 0 0 / 0.45);
  --shadow-scorebug: 0 4px 16px rgb(0 0 0 / 0.45);

  /* ─── Broadcast Motion Curves ─── */
  --ease-broadcast: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-snap: cubic-bezier(0.32, 0.72, 0, 1);
  --ease-detent: cubic-bezier(0.2, 0, 0, 1);
}
```

### 2.1 Surface Elevation Hierarchy

| Layer | Token | Purpose | Border Treatment |
| :--- | :--- | :--- | :--- |
| **L0 Backdrop** | `--color-broadcast-backdrop` (`#060d12`) | Outer desktop stage, behind full-bleed modals | None |
| **L1 Base** | `--color-broadcast-950` (`#0a151c`) | App root, Scorebar, PassDeviceCurtain, DRS canvas | Bottom `1px` `--color-broadcast-700` |
| **L2 Deck** | `--color-broadcast-900` (`#11222d`) | Pro Control Deck, standard screens, list headers | Top `1px` `--color-border-default` |
| **L3 Elevated** | `--color-broadcast-800` (`#1a303f`) | Interactive cards, input wells, segmented pill tracks | `1px` `--color-border-subtle` + `--shadow-detent-up` |
| **L4 Active / Hover** | `--color-broadcast-700` (`#244052`) | Active press states, hovered rows, sticky sub-bars | `1px` `--color-border-strong` |

### 2.2 Semantic Color Discipline

- **Spin Trail Refinement (Blueprint Harmony)**: While `BLUEPRINT.md` references a violet spin trail in passing, UI and Canvas effects must stay strictly free of neon purple slop. Render spin flight ribbons in crisp **Hawk-Eye Cyan (`#38bdf8`) → Electric Cobalt (`#1d4ed8`)** (for leg-break/off-break/carrom), adding a subtle **Warm Amber edge shimmer (`#f5b942`)** on mystery variations (`GOOGLY`, `DOOSRA`) so batters can read release cues cleanly without garish neon haze.
- **Gold Economy Currency**: Coins and Willow Tokens share `--color-willow-gold` (`#e0a943`) with distinct geometric silhouettes (Hex Coin vs Crossed-Bat Willow Token). Never color Coins green (avoid mobile-game cash-store look).
- **Ball-Tracking Verdict Box Colors**:
  - `IN_LINE` / `HITTING` (dismissal supporting) → `--color-out-scarlet` (`#e03e36`) or `--color-out-scarlet-fill` (`#b8322c`)
  - `UMPIRES_CALL` → `--color-floodlight` (`#f5b942`) with `#0a151c` dark text
  - `OUTSIDE_OFF` / `OUTSIDE_LEG` / `MISSING` (saving batter) → `--color-umpire-green` (`#22b561`) with `#0a151c` dark text
  - `FAIR DELIVERY` / `SYNERGY` → `--color-umpire-green` (`#22b561`)

### 2.3 Rarity Coding (Cards, Crates & Bat Workshop)

Never use neon rainbow borders. Rarity reads instantaneously through a **crisp `2px` top chamfer stripe**, subtle diagonal top-corner wash (`<= 14%` opacity), and metallic corner badge:

| Rarity | Hex Token | Accent Name | Paired Text Ink on Badge |
| :--- | :--- | :--- | :--- |
| `COMMON` | `#9bb0ba` | Brushed Steel | `#0a151c` |
| `RARE` | `#38bdf8` | Broadcast Sky | `#0a151c` |
| `EPIC` | `#e8703a` | Forged Vermilion-Copper | `#0a151c` |
| `LEGEND` | `#f5b942` | Championship Willow Gold (+ `#f4f7f5` specular glint) | `#0a151c` |

### 2.4 Verified WCAG Contrast Matrix (Outdoor Sunlight Safety)

All pairings below are verified against WCAG 2.1 luminance ratios:

| Foreground | Background | Ratio | Usage Rule |
| :--- | :--- | :---: | :--- |
| `#f4f7f5` Chalk | `#0a151c` Broadcast 950 | **17.12:1** | Primary scorebug digits & modal headers (AAA) |
| `#f4f7f5` Chalk | `#11222d` Broadcast 900 | **15.09:1** | Primary deck & screen text (AAA) |
| `#f4f7f5` Chalk | `#1a303f` Broadcast 800 | **12.65:1** | Card headings & control labels (AAA) |
| `#9db0ba` Muted Chalk | `#11222d` Broadcast 900 | **7.25:1** | Secondary metadata & inactive tabs (AAA) |
| `#9db0ba` Muted Chalk | `#1a303f` Broadcast 800 | **6.08:1** | Helper captions inside elevated cards (AA+) |
| `#7e94a0` Dim Chalk | `#0a151c` Broadcast 950 | **5.83:1** | Micro timestamps & spent review labels (AA) |
| `#0a151c` Broadcast 950 | `#e0a943` Willow Gold | **8.73:1** | Primary Gold CTA buttons (**mandatory dark ink**) |
| `#0a151c` Broadcast 950 | `#f5b942` Floodlight Amber | **10.47:1** | Umpire's Call / Free Hit / Amber pills (**mandatory dark ink**) |
| `#0a151c` Broadcast 950 | `#38bdf8` Hawk-Eye Cyan | **8.62:1** | Selected telemetry chips (**mandatory dark ink**) |
| `#0a151c` Broadcast 950 | `#22b561` Umpire Green | **6.90:1** | Bright green `NOT OUT` / `SYNERGY` fills (**mandatory dark ink**) |
| `#f4f7f5` Chalk | `#167a41` Deep Umpire Green | **5.00:1** | White-ink green buttons & ball dots (`AA`) |
| `#f4f7f5` Chalk | `#1d6f42` Turf Deep | **5.72:1** | White-ink turf field tags (`AA`) |
| `#f4f7f5` Chalk | `#c93832` Seam Red | **4.75:1** | White-ink Wicket dots & seam callouts (`AA`) |
| `#f4f7f5` Chalk | `#b8322c` Out Crimson Fill | **5.51:1** | Small filled `OUT` / `NO BALL` badges (`AA`) |
| `#f4f7f5` Chalk | `#e03e36` Out Scarlet | **3.96:1** | **Large display only (`>= 18px` bold)** — use `#b8322c` below `18px` |
| `#f06861` Scarlet Text | `#0a151c` Broadcast 950 | **6.03:1** | Error / violation / mismatch text on dark slate (`AA`) |
| `#0a151c` Broadcast 950 | `#e8703a` Epic Copper | **5.99:1** | Epic rarity pill (**mandatory dark ink**) |
| `#f4f7f5` Chalk | `#153e75` Team A Navy | **9.84:1** | Team A jersey badge & scorebug tab (AAA) |
| `#f4f7f5` Chalk | `#b8292f` Team B Crimson | **5.73:1** | Team B jersey badge & scorebug tab (`AA`) |

> **Hard Rule**: Never place white `#f4f7f5` text onto `#22b561`, `#e0a943`, `#f5b942`, `#38bdf8`, or `#e8703a`. Always use `#0a151c` dark broadcast ink on luminous fills.

---

## 3. Typography System

### 3.1 Google Fonts Setup (`apps/web/index.html`)

Workbox in `apps/web/vite.config.ts` already precaches/caches `fonts.googleapis.com` and `fonts.gstatic.com` with `CacheFirst` (1-year TTL), so fonts stay snappy offline after first load.

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,500;0,600;0,700;0,800;1,700;1,800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap"
  rel="stylesheet"
/>
```

### 3.2 Font Role Assignment

1. **`Barlow Condensed`** (`--font-display`): Hero titles, broadcast scorebug totals, team abbreviations (`IND`, `AUS`, `MUM`, `XI`), Jumbotron callouts (`4!`, `6! MAXIMUM`, `OUT`, `NOT OUT`), lower-third names, modal headers. Use `italic` weight `800` sparingly for high-energy motion moments (`MAXIMUM`, `FREE HIT`, `HOWZAT!`).
2. **`Inter`** (`--font-sans`): Crisp HUD controls, footwork & pace button labels, commentary prose, setup descriptions, rule validator explanations, card stat breakdowns.
3. **`JetBrains Mono`** (`--font-mono`): Telemetry precision — ball speed (`146.8 KPH`), spin revs (`2,340 RPM`), overs (`18.4`), run rates (`CRR 9.42`), DRS countdown timer (`14.2s`), exact shot angle (`042°`), room codes (`748 219`), ELO rankings. **Always enable `font-variant-numeric: tabular-nums;`** on all live numbers so digits never jitter horizontally while ticking.

### 3.3 Type Scale (`390×844` Base)

| Token / Role | Font Family | Size (`px` / `rem`) | Weight | Line Height | Tracking | Numeric Variant |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Jumbotron Event** (`6!`, `OUT`) | `Barlow Condensed` | `44–56px` / `2.75–3.5rem` | `800` Italic | `0.90` | `+0.02em` | `tabular-nums` |
| **Screen Hero Title** | `Barlow Condensed` | `30px` / `1.875rem` | `800` | `0.95` | `+0.02em` | — |
| **Scorebug Match Total** (`184/6`) | `Barlow Condensed` | `28px` / `1.75rem` | `700` | `1.00` | `+0.01em` | `tabular-nums` |
| **Modal Header / Banner** | `Barlow Condensed` | `22px` / `1.375rem` | `700` | `1.05` | `+0.04em` | — |
| **Section Strapline** (Uppercase) | `Barlow Condensed` | `14px` / `0.875rem` | `700` | `1.10` | `+0.08em` | — |
| **Primary Control / Button** | `Inter` | `13px` / `0.8125rem` | `700` | `1.15` | `+0.03em` | — |
| **Body / Commentary Line** | `Inter` | `13px` / `0.8125rem` | `400/500` | `1.35` | `0` | — |
| **Secondary Label / Deck Tab** | `Inter` | `11px` / `0.6875rem` | `600` | `1.20` | `+0.04em` | — |
| **Telemetry Readout** (`148 KPH`) | `JetBrains Mono` | `12px` / `0.75rem` | `600` | `1.10` | `0` | `tabular-nums` |
| **Micro Telemetry** (`OV 14.3`, `REQ`) | `JetBrains Mono` | `10px` / `0.625rem` | `600` | `1.10` | `+0.06em` | `tabular-nums` |

> **Hard Floor**: Interactive controls never drop below `11px`. Uppercase metadata labels never drop below `10px` with `+0.06em` tracking and bold/semibold weight (`600+`).

---

## 4. Portrait Layout Architecture (`390×844`) & Responsive Framing

### 4.1 Exact Mobile Match Split (`LiveMatchScreen.tsx`)

Container: `height: 100dvh; display: flex; flex-direction: column; overflow: hidden;` respecting `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.

```text
┌────────────────────────────────────────────────────┐  y = 0px
│ [TEAM A] 148/3  OV 15.2  CRR 9.65   [●][••][⚙][⋮] │  TOP ~10%
│ REQ 37 off 28 (7.93)  [• 1 4 • 6 W]  STAM ▓▓▓▓░░  │  clamp(72px, 10dvh, 92px)
├────────────────────────────────────────────────────┤  y ≈ 84px
│          ┌──────────────────────────────┐          │
│          │   JUMBOTRON: 6! MAXIMUM      │          │  Integrated horizon
│          └──────────────────────────────┘          │
│                                                    │
│            60 FPS 2.5D STADIUM CANVAS              │  MIDDLE ~55%
│       (Dusk-to-Night · Crowd Wave · Rig ·          │  flex: 1 (~464px @ 844h)
│        Pitch Bounce Ring · Flying Bails)           │
│                                                    │
│ [REV SWING ACTIVE]                   [147.2 KPH]   │  Auto-dismiss chips
├────────────────────────────────────────────────────┤  y ≈ 548px
│                                                    │
│         PRO CONTROL DECK (Batting / Bowling        │  BOTTOM ~35%
│             / Run & Dive / Minimal Strip)          │  clamp(256px, 35dvh, 330px)
│                                                    │
└────────────────────────────────────────────────────┘  y = 844px
```

#### Zone A — Broadcast Scorebar (Top `~10%`, `84px` nominal)
- Background: `--color-scrim-scorebar` (`#0a151c/94`) with `backdrop-blur-md`, bottom `1px` bezel `--color-broadcast-700`, subtle `shadow-scorebug`.
- **Top Strip (`48px`)**:
  - **Team Identity Flag**: `4px` wide vertical bar in active batting team kit color (`#153e75` or `#b8292f`) flush left, plus `Barlow Condensed 700` 3-letter code (`PCR`, `IND`, `AUS`).
  - **Score Core**: `148/3` (`28px` `Barlow Condensed 700 tabular-nums`) + `OV 15.2` (`JetBrains Mono 11px` `#9db0ba`). On Chases / Innings 2: micro second readout `TGT 185`.
  - **Compact Telemetry Cluster (Right)**:
    - **Ball-Shine Dot** (`10px` diameter circle with `1px` dark ring + specular highlight dot):
      - `100%–65%` (Conventional Swing): Glossy crimson `#e34d46` with bright chalk glint dot top-left.
      - `64%–35%` (Cutter / Worn): Scuffed matte leather `#b86b42`.
      - `<35%` (Reverse Swing Unlocked): Dual-tone split circle (`#e34d46` shiny half / `#9b6c50` scuffed half) ringed by `1.5px` `#38bdf8` cyan border. Tapping opens a tiny 1-line tooltip (`SHINE 28% • REV SWING READY`).
    - **DRS Review Dots**: `2` (T20) or `1` (5-Over) diamond pips (`7px × 7px` rotated `45°`). Available = filled `#f5b942` Gold; Spent = hollow `1px` `#516672`. (Hidden when `0` reviews in Super Over).
    - **Quick Action Icons** (`32×32px` visual, `40×40px` tap padding): `Field Editor` (radar icon), `Analytics` (bar icon), `Audio Mute` (speaker icon), `Pause / Menu` (sliders icon).
- **Sub-Strip (`32px`, `border-t border-white/5`, `#0d1b24`)**:
  - Left: **Active Bowler & Stamina Micro-Bar** — e.g. `SHARMA 2.2-0-21-1` + crisp `44px × 4px` horizontal bar (`>=60%` `#22b561`, `40–59%` `#f5b942`, `<40%` `#e03e36`).
  - Right: **Current Over History Strip** — up to 6 compact `20×20px` chips (`4px` radius):
    - Dot (`•`): `#1a303f` fill, `#9db0ba` dot
    - `1/2/3`: `#1a303f` fill, `#f4f7f5` text
    - `4`: `#167a41` fill, `#f4f7f5` bold
    - `6`: `#e0a943` fill, `#0a151c` bold
    - `W`: `#b8322c` fill, `#f4f7f5` bold
    - `WD` / `NB`: `#1a303f` fill, `1px solid #f5b942`, `#f5b942` text

#### Zone B — 60 FPS 2.5D Stadium Canvas + Jumbotron (Middle `~55%`, `~464px` nominal)
- Edge-to-edge `<canvas>` filling full container width (`390px`), `DPR = Math.min(window.devicePixelRatio || 1, 2)`.
- **Optical Safe Corridor**: Keep upper stand horizon at roughly top `24–30%` of canvas height so the **Integrated Jumbotron** sits naturally above the sight screen without ever overlapping the bowler's release point, ball apex on normal drives, or pitch bounce ring.
- **Transient Broadcast Chips**:
  - Bottom-left: Context alert (`FREE HIT` gold-striped tag, `DEW FACTOR -12% SPIN` slate-cyan tag, `POWERPLAY 1` chalk-slate tag).
  - Bottom-right: **Speed / Spin Gun Chip** (`146.4 KPH` or `2,280 RPM`) — skewed `-8°` subtle broadcast flag (`clip-path: polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)`), dark `#0a151c/90`, `#38bdf8` left accent rule, auto-fades out smoothly after `2.4s`.

#### Zone C — Pro Control Deck (Bottom `~35%`, `~296px` nominal)
- Solid `#11222d` matte hardware console, top `1px` bevel `#244052`, inner top highlight `rgba(244,247,245,0.06)`, horizontal padding `12px`, bottom safe padding `max(10px, env(safe-area-inset-bottom))`.
- Transitions smoothly between `BattingProDeck`, `BowlingProDeck`, and `Run & Dive` action bar (`180ms` vertical settle `translateY(12px) → 0` + opacity crossfade using `--ease-snap`).
- In **Minimal HUD Mode** (toggleable during batting), Zone C gracefully minimizes non-essential readouts (hides shot-pace labels/angle ticks, dims borders to `40%` opacity, leaves clean wheel ghost + footwork tap anchors + 3D canvas expanded visually up to `65%`!) so veteran *Cricket 24* players rely purely on the bowler's hand and the 3D pitch-bounce timing ring.

### 4.2 Small (`360×640`) & Tall (`430×932`) Mobile Scaling
- **Small Viewport (`height < 700px`)**: Scorebar compresses cleanly to `72px` (hide optional sub-label CRR text, retain score/OV/dots/stamina/last-6). Deck tightens vertical gaps from `8px` → `5px` and scales shot wheel diameter from `152px` → `128px`.
- **Tall Viewport (`height > 880px`)**: Canvas absorbs extra height (`flex: 1`) while Scorebar caps at `92px` and Deck caps at `330px` so thumb reach stays ergonomic in one-handed grip.

### 4.3 Desktop & Tablet Responsive Framing (`>= 600px`)
PitchCraft Cricket is **portrait-native** (`390×844` aesthetic), framed purposefully on wider screens:
- **Outer Backdrop (`#060d12`)**: Subtle architectural vignette blending two soft warm amber/slate radial washes positioned symmetrically at top-left/top-right corners (evoking distant stadium floodlights at `<= 10%` opacity) + faint diagonal `45°` turf mowing hairline pattern at `2%` opacity. Zero moving particles, zero distraction.
- **Centered Game Stage**: `width: min(100vw, 440px); height: min(100dvh, 920px);` vertically centered with `--shadow-stage`, crisp `1px` bezel `rgb(244 247 245 / 0.12)`, `border-radius: 20px` when `viewport height >= 940px` (`0px` flush otherwise).
- **Widescreen Desktop Companion Rail (Optional Enhancement, `>= 1180px`)**: Keep the playable stage strictly centered at `440px`. If implemented, place a quiet `#0a151c/70` read-only broadcast ticker panel to the left/right showing keyboard shortcuts (`A/D` footwork, `Space` bat/release, `1–4` pace tiers) and live mini-wagon wheel without altering core gameplay layout.

### 4.4 Non-Match Screen Visual Architecture

All 9 app screens share one unified chrome grammar:
- **Header Rail (`56px`)**: Left back chevron (or PitchCraft crossed-stump monogram on `HomeScreen`), `Barlow Condensed 700 22px` title uppercase, right economy strip (**Coins** hex icon + **Willow Tokens** blade icon in `JetBrains Mono 12px`, zero `+` buy buttons because the game is 100% free!).
- **HomeScreen**: Clean full-width stadium hero banner (live slow-panning mini canvas or stylized broadcast silhouette of unlocked home stadium — **no pulsing eyebrow pills!**), bold `Barlow Condensed 800` match launch CTA (`PLAY MATCH` in `#e0a943` gold, `#0a151c` text), 2×2 compact mode strip (`AI`, `Local 1v1`, `WebRTC P2P`, `Online Ranked`), daily streak/crate indicator card (only when a crate is earned & ready to open).
- **Bottom Navigation Bar (`60px` + safe area, 5 concise tabs)**: `HOME`, `SQUAD`, `BATS`, `STADIUMS`, `ARENA` (with `Tournament` & `Leaderboard` accessible cleanly from `ARENA` or Home header icons to avoid crowding). Active tab features a `2px` top-edge `#e0a943` gold indicator bar and `#f4f7f5` icon/label; inactive `#7e94a0`.
- **Card Density**: Max 2 primary data points + 1 stat bar per mobile card row. Keep `12px` outer margins and `8px` row gaps.
- **Screen-Specific Visual Notes**:
  - `MatchSetupScreen`: Horizontal stadium silhouette strip, Day/Dusk/Night/Dynamic segmented icons, Pitch Bias badge (`FLAT`, `GREEN SEAMER`, `DRY TURNER`, `BALANCED`), `My Squad` vs `Equalized Pro` fair-play toggle.
  - `SquadScreen`: Vertical 11-slot starting XI pitch strip + reserve grid; card tiles use crisp rarity top-edge stripe (`2px`), role tag (`OPENER`, `PACE`, `SPIN`), Lv badge, and duplicate progress fill bar.
  - `BatWorkshopScreen`: Hero matte-slate turntable display showing the equipped willow blade finish + live grain/grip/Lv 10 trail preview swipe, clean 4-stat comparison bars (`Sweet Spot`, `Power`, `Loft Ctrl`, `Edge Prot`), single Gold `UPGRADE` button displaying exact Coin + Willow Token cost.
  - `StadiumsScreen`: Stacked broadcast venue cards (`16:7` panoramic miniature horizon canvas per stadium), Trophy/Win unlock progress bar, boundary dimensions (`74m / 66m`), and Pitch Bias tag.
  - `ArenaLobbyScreen`: Crisp 6-digit monospace room code tiles (`7 4 8 · 2 1 9`), QR Invite panel for Zero-Server WebRTC, ELO rank crest, and ping/connection dot.
  - `TournamentScreen`: Clean 4-match Knockout Cup bracket connector tree (`QF → SF → FINAL → CHAMPIONSHIP`) with subtle `#e0a943` championship path highlights.
  - `LeaderboardScreen`: Dense crisp tabular broadcast rows (`#`, `PLAYER`, `DIV`, `W-L`, `ELO`) with sticky player-self pinned bottom row.

---

## 5. Tactile Controls, Component States & Micro-Interactions

### 5.1 Button Hierarchy & Complete State Matrix

| Variant | Default Fill / Ink | Hover (Desktop) | Active / Pressed | Focus-Visible | Disabled |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Primary CTA** (Gold) | `#e0a943` / `#0a151c` + bottom lip `#b88224` | `#f2c96b` | `translateY(1px) scale(0.985)`, lip removed, `#c9942f` | `2px solid #38bdf8`, `offset: 2px` | `opacity: 0.40`, `#516672` bg, `#9db0ba` ink |
| **Secondary Slate** | `#1a303f` / `#f4f7f5` + `1px` `#31536a` | `#244052` | `translateY(1px) scale(0.985)`, `#11222d`, `--shadow-detent-down` | `2px solid #38bdf8`, `offset: 2px` | `opacity: 0.42`, `pointer-events: none` |
| **Danger / Action** (`LOFT`, `REVIEW`) | `#b8322c` / `#f4f7f5` + `1px` `#e34d46/50` | `#c93832` | `translateY(1px) scale(0.985)`, `#8f231f` | `2px solid #f5b942`, `offset: 2px` | `opacity: 0.42` |
| **Success / Ready** (`BOWL`, `READY`) | `#167a41` / `#f4f7f5` (or `#22b561` / `#0a151c`) | `#1d8e4e` | `translateY(1px) scale(0.985)`, `#126335` | `2px solid #f4f7f5`, `offset: 2px` | `opacity: 0.42` |
| **Segmented Pill** (Unselected → Selected) | Unsel: transparent / `#9db0ba`; Sel: `#244052` / `#f4f7f5` + bottom `2px` accent | `#1a303f` | `scale(0.97)` | `2px solid #38bdf8` inset | `opacity: 0.35`, lock icon `12px` |
| **Ghost Icon** | transparent / `#c8d3cf` | `#1a303f` / `#f4f7f5` | `#11222d`, `scale(0.94)` | `2px solid #38bdf8` | `opacity: 0.35` |

- **Loading / Committing State** (Commit-Reveal WebRTC / Socket.io turns): Replace button label smoothly with crisp `14px` segmented arc spinner + `LOCKING…` (`JetBrains Mono 11px`), maintaining exact button width to eliminate layout shift.
- **Touch Target Invariants**: Minimum `44×44px` hit zone on all interactive triggers during live play (expand invisible hit-slop padding if icon visual is `32px`). Apply `touch-action: none; user-select: none; -webkit-tap-highlight-color: transparent;` on radial wheels, pitch reticles, field editor drags, and release triggers.

### 5.2 Micro-Interaction & Transition Timing

| Interaction | Duration | Curve | Behavior |
| :--- | :---: | :--- | :--- |
| **Button Detent** | `90ms` down / `120ms` up | `--ease-detent` | Physical `1px` drop + crisp border darken |
| **Deck Swap** (Bat ↔ Bowl ↔ Run) | `180ms` | `--ease-snap` | Vertical `12px` slide + opacity crossfade |
| **Lower-Third Banner** | `260ms` in / `200ms` out | `--ease-broadcast` | Skewed horizontal wipe (`clip-path: inset(0 100% 0 0)` → `0`) |
| **Modal Entry** (`FieldEditor`, `Analytics`) | `240ms` | `--ease-broadcast` | Bottom sheet rise `24px` + backdrop scrim `0 → 0.78` |
| **DRS Stage Transition** | `320ms` | `--ease-broadcast` | Hard angled TV wipe stripe (`#0a151c` + `#e0a943` edge sweep) |
| **Confidence / Stamina Fill** | `280ms` | `ease-out` | Smooth horizontal width interpolation; brief bright-white flash tick on `>= 65` Special Unlock |
| **Jumbotron Event** (`4!`, `6!`, `OUT`) | `160ms` stamp + `1600ms` hold | `--ease-snap` | Crisp `scale(1.18 → 1.0)` stamp settle, zero rubbery overshoot |

Always honor `@media (prefers-reduced-motion: reduce)`: swap slide/zoom animations for instant `100ms` crossfades and disable camera shake amplitude (retain clean flash cues and Jumbotron updates).

---

## 6. The 6 Unlockable Stadiums — Visual & Atmospheric Palettes

Each stadium defines distinct **mowed turf tones, clay color, stand silhouettes, architectural landmarks, crowd palettes, LED accents, and Jumbotron housings** for `stadiumRenderer.ts`. All boundary dimensions match `BLUEPRINT.md`.

### 6.1 Stadium 1 — Mumbai Marine Bowl (`MUMBAI_BOWL`)
*Starter (Unlocked) · Balanced · **62m / 58m** · Coastal humid night swing, double-tier circular stands, vibrant LED ribbon.*

| Surface / Element | Hex Token / Gradient | Rendering & Architectural Notes |
| :--- | :--- | :--- |
| **Outfield Stripes (Light / Dark)** | `#24844f` / `#1c6a3e` | Tight circular mowing rings + radial cross-stripes; humid night gloss |
| **30-Yd Inner Ring** | `#2b9459` | Subtle brighter trimmed circle + crisp `#f4f7f5` dashed chalk dots (`0.78` alpha) |
| **Pitch Strip (Red-Soil Clay)** | `#c59b70` → `#b68a5d` | Warm western-coast red-tinted soil; slight damp darker sheen near good length |
| **Rough Patch Wear** | `#7b5b3e` (`0.42–0.70` alpha) | Gradual scuffed dark earth bootmarks outside off & leg |
| **Lower Tier Stands** | `#163354` concrete + deep ocean seats | Continuous circular bowl right up to boundary advertising cushions |
| **Upper Tier & Roof Canopy** | `#1d2d3d` cantilevered ribs + `#2f4558` fascia | Double-tier curved cantilevered steel ring wrapping 300° |
| **LED Perimeter Ribbon** | `#0d3b66` base + `#f5b942` / `#38bdf8` animated blocks | High-density glowing ticker running between tiers & along boundary fence |
| **Crowd Palette Mix** | `#1f62b5` (45%), `#f4c430` (20%), `#f4f7f5` (20%), `#c93832` (15%) | Vibrant coastal festival energy; dense standing rhythm waves on boundaries |
| **Sight Screen** | `#0f171d` matte slate (white ball) | Framed by subtle sponsor strips & sea-breeze pennant flags atop canopy |
| **Atmosphere & Landmarks** | Coastal humid haze band (`#3a5b73` at `16%`) | Distant silhouette hints of palm tops & skyline towers peeking above low eastern gap; tiny luminous moth/mist motes inside floodlight cones |
| **Jumbotron Housing** | Sleek curved anodized frame `#12212c` + `#38bdf8` hairline | Suspended cleanly over deep mid-wicket/straight upper fascia |

### 6.2 Stadium 2 — Melbourne Grand Colosseum (`MELBOURNE_COLOSSEUM`)
*Club Division (500 Trophies) · True Pace Bounce · **74m / 66m** · Massive oval bowl, 6 towering floodlight pylons, deep turf.*

| Surface / Element | Hex Token / Gradient | Rendering & Architectural Notes |
| :--- | :--- | :--- |
| **Outfield Stripes (Light / Dark)** | `#299252` / `#1f7641` | Iconic wide east-west broadloom bowling stripes stretching huge `74m` oval |
| **30-Yd Inner Ring** | `#2e9c5a` | Wide expansive gaps visually showcasing doubles & triples |
| **Pitch Strip (Drop-In Clay)** | `#c8bfa2` → `#b6aa8a` | True pale-ochre bouncy drop-in strip with faint live grass blade speckles |
| **Rough Patch Wear** | `#84775a` (`0.35–0.55` alpha) | Mild seam indentations; retains crisp hard-deck bounce look |
| **Lower / Mid / Upper Tiers** | `#1a2832` steel decks + `#2a3e4c` concrete risers | Colossal **3-tier** continuous stadium wall dwarfing the players — towering sense of scale! |
| **Roof & 6 Iconic Pylons** | **6 soaring angled lattice towers** (`#4a5c68`) rising far above roofline | Distinct wide diamond/rectangular multi-lamp heads angled inward with long geometric night beams |
| **LED Perimeter Ribbon** | `#0a2e36` base + `#e0a943` / `#22b561` classic Aussie bands | Clean crisp sports ticker across mid-tier concrete rim |
| **Crowd Palette Mix** | `#14532d` (28%), `#eab308` (26%), `#1d4ed8` (20%), `#f4f7f5` (26%) | Huge dense pixelated sea creating dramatic acoustic cavern look |
| **Sight Screen** | `#0c1419` deep charcoal monolithic panels | Flanking wide lower seating bay |
| **Atmosphere & Landmarks** | Crisp southern clear sky; wide sweeping shadow arcs | Unmistakable long angled tower light-cones intersecting over the drop-in pitch at night |
| **Jumbotron Housing** | Twin giant rectangular score towers (center-left & right) | Minimal `#1c2a33` industrial matte bezel, crisp Amber/White dot-matrix accents |

### 6.3 Stadium 3 — London Heritage Pavilion (`LONDON_PAVILION`)
*State Division (1,200 Trophies) · Green Seamer · **65m / 56m** · Classic white members' pavilion, media pod silhouette, crisp Day/Dusk.*

| Surface / Element | Hex Token / Gradient | Rendering & Architectural Notes |
| :--- | :--- | :--- |
| **Outfield Stripes (Light / Dark)** | `#2d8e4b` / `#21733b` | Impeccably manicured diagonal lawn stripes; gentle subtle **optical slope** feel across square |
| **30-Yd Inner Ring** | `#339952` | Rich cool English clover-emerald sheen |
| **Pitch Strip (Green Seamer)** | `#8f9d60` → `#a9a672` | Distinct live-grass greenish tinge along seam corridor — visually signals seam movement! |
| **Rough Patch Wear** | `#6a6d48` (`0.38–0.58` alpha) | Damp turf bruising around popping crease & landing zone |
| **Members' Pavilion (Hero)** | `#ebe7dc` cream-white Victorian facade, `#7d2927` terracotta brick arches, `#3c5e4b` slate mansard roof | Classic twin turret gables, arched balconies, gold-tipped clock vane & members' awning! |
| **Futuristic Media Pod (Opposite)** | `#f1f5f4` sculpted white-silver capsule resting on twin splayed `#3d4e59` legs | Iconic elevated rounded pill-pod glass window facing straight down the pitch (`#1c3342` tinted glass reflection) |
| **LED Perimeter Ribbon** | Subtle heritage `#163a2b` emerald board + `#d4a94d` gilt pinstripe | Understated low-profile classical ribbon (never loud flashing neon!) |
| **Crowd Palette Mix** | `#f4f1e6` panama hats/linen (35%), `#1c355e` blazers (30%), `#7c2d34` maroon (18%), `#4a5568` (17%) | Refined warm daylight tapestry; seated appreciative waves & rhythmic polite applause ripples |
| **Sight Screen** | `#182228` traditional slatted canvas frame | Flanking neat white picket boundary perimeter |
| **Atmosphere & Landmarks** | Soft drifting high cumulus clouds; crisp golden side-light at dusk | Tiny flag pennants atop the Pavilion fluttering softly with wind/swing cue |
| **Jumbotron Housing** | Heritage dark-green & brass-framed electronic scoreboard | Subtle `#d4a94d` serif/condensed gold border accent matching the Victorian pavilion |

### 6.4 Stadium 4 — Chennai Chepauk Fortress (`CHENNAI_FORTRESS`)
*State Division (15 Wins) · Dry Turner · **63m / 59m** · Sun-baked clay, rapid rough wear, roaring yellow-gold crowd wave.*

| Surface / Element | Hex Token / Gradient | Rendering & Architectural Notes |
| :--- | :--- | :--- |
| **Outfield Stripes (Light / Dark)** | `#398842` / `#2c7136` | Slightly warmer golden-olive sun-kissed coastal grass |
| **30-Yd Inner Ring** | `#419149` | Sun-bleached edge tint blending gently into dry dusty apron `#aa8c59` |
| **Pitch Strip (Sun-Baked Turner)** | `#d6b17f` → `#c49862` | Cracked, dry, dusty terracotta-ochre deck with subtle hairline baked fissures! |
| **Rough Patch Wear (Rapid)** | `#6e4e2e` (`0.55–0.85` alpha) | Pronounced **heavy chalky cratered rough patches** spreading quickly outside both stumps! Signals `+35%` spin turn unmistakably |
| **Stands Architecture** | Signature **floating cantilevered white-ribbed sail canopies** (`#d8d2c3` / `#1f2e3a` underbelly) | Angular geometric modern wings separated by breezy sea-air gaps exposing humid sky |
| **LED Perimeter Ribbon** | `#3b2809` dark base + roaring `#f5b942` / `#ffd23f` warm gold wave bars | Synchronized golden crowd-chase wave pulsing around perimeter on wickets/sixes |
| **Crowd Palette Mix** | `#f5b942` / `#e8a317` (68% roaring gold-yellow!), `#1e3a5f` (14%), `#f4f7f5` (12%), `#c93832` (6%) | Unmistakable sea of vibrant warm yellow-gold cheering in unison |
| **Sight Screen** | `#161412` deep espresso-charcoal | Framed with sun-warmed concrete pillars |
| **Atmosphere & Landmarks** | Warm golden sunlit heat haze + drifting fine pitch-dust plumes on footfalls | Distinct drifting dust motes backlit by scorching sunbeams or warm dusk floodlights |
| **Jumbotron Housing** | Bold angular charcoal bay with thick `#f5b942` lower bevel | High-contrast yellow-on-charcoal fortress typography accent |

### 6.5 Stadium 5 — Dharamshala Himalayan Arena (`HIMALAYAN_ARENA`)
*National Division (2,500 Trophies) · High-Altitude Seam · **61m / 57m** · Snow-capped mountain skyline, dusk clouds, crisp pine edge.*

| Surface / Element | Hex Token / Gradient | Rendering & Architectural Notes |
| :--- | :--- | :--- |
| **Outfield Stripes (Light / Dark)** | `#23874e` / `#1b6d3f` | Cool crisp alpine-fresh emerald ryegrass (deep saturated mountain clarity) |
| **30-Yd Inner Ring** | `#289658` | Clean sharp chalk lines popping vividly against rich cool turf |
| **Pitch Strip (Crisp Highland Deck)** | `#c6b696` → `#b2a282` | Firm smooth pale silt strip; subtle brisk shine reflecting cool sky |
| **Rough Patch Wear** | `#7e725c` (`0.32–0.52` alpha) | Minimal crumbling; favors true carry and nip |
| **Stands Architecture** | Open low-rise **Tibetan-inspired curved slate roofs** (`#9b2c2c` / `#b44332` gable accents, `#2c3e4c` steel) | Deliberately low open far-side stands so **nothing blocks the mountain vista!** |
| **Iconic Horizon Skyline** | Multi-layer **snow-capped Himalayan peaks** (`#e8f1f5` lit faces, `#5f788f` shaded ridges, `#2e4152` base mass) | Layered atmospheric perspective + **dark alpine pine treeline** (`#143326` / `#1c4734`) bordering stadium back edge |
| **LED Perimeter Ribbon** | `#102430` slate + crisp `#38bdf8` alpine sky / `#f4f7f5` frost bands | Clean mountain broadcast tone |
| **Crowd Palette Mix** | `#0ea5e9` (25%), `#c93832` (25%), `#f4f7f5` (25%), `#f59e0b` (15%), `#1e293b` (10%) | Layered jackets & crisp knitwear colors echoing Himalayan festival prayer-flag harmonies |
| **Sight Screen** | `#0c1820` crisp alpine navy-black | Nestled naturally beneath cedar/pine terrace edge |
| **Atmosphere & Landmarks** | High-altitude **cool translucent dusk clouds** threading right beneath mountain crests | Extra visual crispness, longer sunset alpenglow (`#f29e74` rosy snow reflection at dusk!) |
| **Jumbotron Housing** | Crisp timber-and-slate pavilion board with `#c93832` gable roofline trim | Frames high-altitude carry telemetry cleanly without covering snow peaks |

### 6.6 Stadium 6 — World XI Championship Dome (`WORLD_XI_DOME`)
*Win Knockout Cup · Balanced Pro · **68m / 62m** · Futuristic halo LED roof, pyro bursts, championship gold.*

| Surface / Element | Hex Token / Gradient | Rendering & Architectural Notes |
| :--- | :--- | :--- |
| **Outfield Stripes (Light / Dark)** | `#1e814a` / `#16683b` | Ultra-pristine architectural championship turf with subtle diamond **checker-mow** pattern! |
| **30-Yd Inner Ring** | `#259055` | Laser-crisp chalk perimeter + subtle recessed `#e0a943` gold inner-boundary chamfer markers |
| **Pitch Strip (Final Grade Clay)** | `#cfbf9e` → `#bfa982` | Flawless rolled championship surface balancing seam, bounce, and turn |
| **Rough Patch Wear** | `#7b6b4e` (`0.40–0.62` alpha) | Balanced championship wear progression |
| **Stands & Halo LED Roof** | Sleek sweeping **2-tier metallic bowl** (`#111e28` / `#263947`) topped by an **elliptical cantilevered Halo LED Roof Ring** | Integrated `#f4f7f5` architectural flood-strip + `#e0a943` championship gold continuous halo ring (zero purple!) reflecting subtly onto upper stands |
| **LED Perimeter Ribbon** | `#0a151c` obsidian + synchronized `#e0a943` gold & `#f4f7f5` chalk championship chases | Transitions to crimson/gold strobe wipe on wickets and sweeping gold flare on Sixes |
| **Crowd Palette Mix** | `#0a151c` formal contrast (20%), `#e0a943` gold scarves (30%), `#f4f7f5` (25%), `#153e75` (15%), `#b8292f` (10%) | Packed prestige world-final crowd with synchronized phone-torch starfield shimmer during twilight/night |
| **Sight Screen** | `#070f14` architectural matte glass | Seamlessly recessed into lower halo fascia |
| **Atmosphere & Pyro FX** | Subtle golden **pyro flame plumes** (boundary perimeter cannons on `6!` / `W`) + aerial gold/white spark bursts | Crisp metallic sparks descending softly from roofline during milestones & match trophy victory |
| **Jumbotron Housing** | Suspended **360° Halo-Edge Broadcast Screen** in brushed obsidian `#0a151c` + `#e0a943` hairline chamfer | Cleanest, sharpest flagship display housing in the game |

---

## 7. Lighting Engine: Day / Dusk / Night / Dynamic Transitions & Dew

`stadiumRenderer.ts` interpolates every sky stop, tint overlay, floodlight cone, and shadow vector seamlessly across the 4 `TimeOfDay` modes.

### 7.1 Sky Gradient, Ambient Tint & Shadow Specs

| Parameter | `DAY` (Crisp Sunlit) | `DUSK` (Golden Hour) | `NIGHT` (Floodlit Stadium) |
| :--- | :--- | :--- | :--- |
| **Sky Zenith (`y = 0%`)** | `#2c6ca3` | `#1c2d4a` | `#060d16` |
| **Sky Mid (`y = 55%`)** | `#6ea8d1` | `#7d5661` (warm muted slate-rose) | `#0d1b29` |
| **Sky Horizon (`y = 100%`)** | `#cde3ed` | `#eba35a` (golden amber glow) | `#1a3142` (polluted dome haze) |
| **Global Ambient Multiply Tint** | `rgba(255, 250, 235, 0.08)` | `rgba(245, 165, 82, 0.16)` | `rgba(14, 28, 42, 0.34)` |
| **Sun / Glow Source** | High left-rear (`x: 0.22, y: 0.10`), warm white core `#fff7df` | Low horizon (`x: 0.78, y: 0.72`), soft flare `#ffd28a` | Overhead 4/6 tower symmetry |
| **Floodlight Pylon Beams** | Off (`0.00` alpha; crisp unlit lamps) | Ramping on (`0.14–0.22` warm tungsten `#ffdd99`) | Full beam cones (`0.22–0.32` `#f2f6ff` crisp LED white + `#f5b942` subtle warm rim) |
| **Cast Ground Shadow Vector** | Sharp short diagonal `(dx: +0.35, dy: +0.18)`, `alpha: 0.30`, `#0c2416` | Long dramatic stretched `(dx: -0.95, dy: +0.26)`, `alpha: 0.34`, `#101b24` | Soft multi-directional soft-cross ellipses beneath feet (`dx: 0, dy: +0.08`, `alpha: 0.36`, `#06130d` + faint 4-way faint rim ghosts) |
| **Atmospheric Horizon Haze** | Light cool blue `0.10` | Golden dust band `0.20` | Cool night mist `0.14` |

> **Dharamshala Alpenglow Override**: During `DUSK`, tint the sunlit faces of the Himalayan snow peaks with `#f2a882` soft peach-amber while shaded valleys cool to `#3a5068`.

### 7.2 `DYNAMIC_DUSK_TO_NIGHT` Progression Curve

Progress `p` runs linearly `0.0 → 1.0` across a match (`Innings 1` spans `0.0 → 0.45`, `Innings Break` jumps `0.45 → 0.62`, `Innings 2` spans `0.62 → 1.0`):

1. **`p ∈ [0.00, 0.30]` (Late Afternoon Golden)**: Bright warm turf, long dusk shadows slowly lengthening, pylons dark (`0%`).
2. **`p ∈ [0.30, 0.50]` (Sunset Amber)**: Sky drops from `#4d79a8` into rich `#eba35a` horizon band; pylons flicker warmly (`10% → 45%` beam ramp).
3. **`p ∈ [0.50, 0.68]` (Innings Break Civil Twilight)**: Dramatic deep cobalt zenith `#112238` meets glowing amber ember rim; floodlights engage at `75% → 95%`; **Dew Factor activates** for Innings 2!
4. **`p ∈ [0.68, 1.00]` (Full Floodlit Night)**: Crisp high-contrast LED stadium lighting (`100%`), bright turf pop against deep `#060d16` sky, LED ribbons shine at full saturation, subtle dew glints emerge on the outfield.

### 7.3 Dew Factor Sheen Visual Cues

Active during Innings 2 of `DYNAMIC_DUSK_TO_NIGHT` and `NIGHT` matches (`-12%` spin grip, `+6%` ball skid onto bat):
- **Grass Specular Glint**: Draw 3–5 broad diagonal low-alpha sheen streaks (`rgba(220, 240, 255, 0.06–0.09)`) aligned toward the camera across the outfield apron; shift gently with horizontal camera pan!
- **Skid Splash Micro-FX**: On ball bounce, emit 4–6 crisp icy-white micro spray droplets (`#e2f4ff`) instead of dry earth dust puffs on damp turf fringes.
- **Broadcast Lower-Third Indicator**: Slim translucent chip (`#0a151c/88`, left `2px` `#38bdf8` rule): `DEW ACTIVE • -12% SPIN / +6% SKID`.

### 7.4 Cricket Ball Readability Invariant

Limited-overs play (`SUPER_OVER`, `FIVE_OVER`, `T20`) uses a **Broadcast White Ball** (`#f4f7f5` sunlit side → `#c3ced0` shaded side, bold `#c93832` stitched equator seam with white thread ticks) paired with dark charcoal sight screens (`#0c1419`–`#182228`).
- **Minimum Optical Diameter**: Even at the far bowling crease (`y ≈ 22m`), clamp rendered ball radius to `>= 4.5px` (`9px` diameter) on `390×844` so batters can always track line/length smoothly at 60 FPS.
- **Contrast Rim**: Render a subtle `1px` dark-slate ambient rim halo (`rgba(10, 21, 28, 0.45)`) when ball crosses bright sky/floodlights or white sight-lines.

---

## 8. 14-Joint 2.5D Skeletal Rig, Uniforms, Protective Gear & Bat Tiers

Zero stick figures, circles, or unarticulated capsules. All athletes render through `apps/web/src/canvas/rig.ts` using Painter's Algorithm `depthZ` sorting.

### 8.1 Anatomical Silhouette Proportions (Reference Height `H = 1.82 m`)

All lengths scale linearly with individual player height variance (`±4%` subtle build diversity across Bowlers/Batsmen/Keepers). Notice that **17 named anatomical landmarks** form the **14 articulated skeletal joints** (`neck`, `pelvis/spine/chest` rigid/coupled core, `l/rShoulder`, `l/rElbow`, `l/rWrist`, `l/rHip`, `l/rKnee`, `l/rAnkle`) plus the **`batGrip → batTip` weapon bone** (and `head` tip landmark).

| Segment / Joint Chain | Length Ratio (`× H`) | Base (`H = 1.82m`) | Proximal Width (m) | Distal Width (m) | Visual Taper / Form Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`pelvis` → `spine` → `chest`** | `0.29 H` | `0.53 m` | `0.31 m` (hips) | `0.42 m` (shoulders) | Athletic V-taper torso; jersey collar/number block on `chest` |
| **`chest` → `neck` → `head`** | `0.15 H` | `0.27 m` | `0.12 m` (neck) | `0.21 m` (head/helmet) | Slightly oversized `+8%` optical read when helmeted for broadcast clarity |
| **Upper Arm** (`Shoulder → Elbow`) | `0.17 H` | `0.31 m` | `0.115 m` | `0.095 m` | Short-sleeve jersey cuff + exposed skin forearm transition |
| **Forearm** (`Elbow → Wrist`) | `0.15 H` | `0.27 m` | `0.090 m` | `0.068 m` | Tapered muscular contour + wristband/glove cuff |
| **Thigh** (`Hip → Knee`) | `0.23 H` | `0.42 m` | `0.165 m` | `0.120 m` | Athletic trouser fold shading; cricket thigh-guard profile hint on batsman |
| **Shin** (`Knee → Ankle`) | `0.22 H` | `0.40 m` | `0.115 m` | `0.078 m` | Replaced by sculpted broader **Batting Pad** (`0.155 m` wide) for batsmen & keeper |
| **Boot / Cleats** (`Ankle → Toe`) | `0.055 H` height / `0.145 H` long | `0.26 m` long | `0.095 m` | `0.075 m` | Angled athletic sole with colored heel counter & turf dust origin |
| **Cricket Bat** (`batGrip → batTip`) | `0.53 H` total (`0.15 H` handle, `0.38 H` blade) | `0.96 m` | `0.108 m` wide | `0.042 m` edge depth | Oriented along swing plane vector; side-thickness visibly turns on horizontal pulls/cuts! |

### 8.2 Depth-Sort & RHB/LHB Mirroring Rules
- Compute segment midpoint `depthZ` in camera space; sortPainter's order back-to-front (`far leg → far arm → torso → head/helmet → near leg → near arm → bat` with dynamic swap so a high follow-through bat passes cleanly in front of the helmet).
- **LHB Mirroring**: Invert local `x` joint coordinates and flip bat-hand dominance cleanly around pelvis plane so Left-Handed Batters retain identical anatomically correct knee rolls, helmet peaks, and front-elbow angles.

### 8.3 High-Contrast Team Kits, Keeper & Umpire Palettes

Chosen for instant figure-ground pop against emerald turf (`#1d6f42` / `#258a51`) **and** red-green colorblind legibility (Navy-Gold vs Crimson-Ivory luminance & hue contrast):

| Role / Side | Primary Jersey | Secondary / Accent Trim | Trousers | Helmet / Cap | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Team A (Player / Home)** | `#153e75` Royal Navy | `#e0a943` Willow Gold chest chevron & sleeve piping | `#102e59` + gold side stripe | `#102e59` matte + `#cfd8dc` grille | Cool authoritative contrast against warm sunlit clay & emerald grass |
| **Team B (Opponent / Away)** | `#b8292f` Heritage Crimson | `#f4f7f5` Ivory shoulder yoke & crisp side stripe | `#1f2933` deep charcoal + crimson stripe | `#7d1a1f` matte + `#cfd8dc` grille | Distinct silhouette value vs Team A and green outfield |
| **Alternate Kit** (Mirror Matches) | `#f4f7f5` Ivory Chalk | `#153e75` Navy collar & `#c93832` trim | `#1e293b` Slate | `#153e75` Navy | Triggered automatically if opponent shares primary hue family |
| **Wicketkeeper** | Matches bowling team | **Luminous `#e2f4f0` / `#f5b942` webbed catching gloves** | Matches bowling team | `#0a151c` helmet (standing up to spin) or cap (standing back) | High-visibility gloves let player read keeper positioning immediately |
| **Field Umpire** | `#1c2630` Broadcast Slate shirt | `#e0a943` sleeve emblem tick | `#d6d2c4` light stone cream | `#f4f7f5` wide-brim sun hat (`+4px` shadow brim) | Immediately distinguishable from both fielding and batting sides |

**Skin Tone Diversity**: Assign 5 natural athletic skin-tone ramps (`#f0c8a8`, `#dfa880`, `#c4865a`, `#9a623c`, `#6e4226`) across the 36-player card roster with subtle warm rim-shading matching `TimeOfDay`.

### 8.4 Protective Gear Vector Detail Specs

- **Batting Pads** (Batsman & Keeper): Crisp off-white `#eef1ee` shell (shaded edge `#b8c2c0`), **3 vertical fluted cane ribs** drawn as subtle crisp longitudinal creases, distinct **3-segment rounded knee roll bolster**, two rear horizontal buckle straps (`#153e75`/`#b8292f`), plus subtle lower clay dust smudge accumulating as innings progresses!
- **Batting Gloves**: Multi-block padded finger rolls (`#f4f7f5` base with `#1a2832` flex gutters + team color thumb/wrist cuff).
- **Helmet & Metallic Grille**: Matte rounded dome shell matching kit color, contoured front visor peak casting crisp dark shadow strip across eyes, **3 horizontal + 1 vertical nose-guard metallic bars** (`#cfd8dc` mid-steel, `#ffffff` specular pinpoint highlight reflecting floodlights at night), padded chin cup strap.
- **Ground Contact Shadows**: Dual-layer soft shadow under each player:
  1. Tight dark anchor oval under planted boots (`alpha: 0.42`, sharp).
  2. Stretched directional torso/limb shadow projected along the lighting vector `(dx, dy)` defined in Section 7.1 (`alpha: 0.24`). When a pacer leaps into `bound/gather` (`z = 0.45 m`) or fielder dives horizontally, scale shadow opacity with `clamp(1 - z / 3.2, 0.15, 1.0)` and offset cleanly beneath feet so airborne height reads unmistakably!

### 8.5 5-Tier Bat Workshop Blade Finishes (× 10 Levels)

| Tier | Bat Name | Blade Face Wood Tone | Edge / Spine Accent | Sticker / Emblem Palette | Lv 5 Grip Skin Unlock | Lv 10 Impact / Swing Trail |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Kashmir Willow** | Warm honey `#c9a26b` | Matte natural `#a8804a` | Clean charcoal `#1a303f` stencil | Cross-hatched Crimson-Black chevron grip (`#c93832`/`#0a151c`) | Crisp warm-chalk dust ribbon (`#f4f7f5/70`) |
| **2** | **Classic English Willow** | Creamy blonde `#e5cfa3` | Heartwood edge stripe `#c8ad7c` | Royal Navy & Red chevron (`#153e75`/`#c93832`) | Heritage Emerald-Ivory spiral grip (`#1d6f42`/`#f4f7f5`) | Polished ivory-white sweep fan (`#f7f3e3` → transparent) |
| **3** | **Pro Grade-1** | Bleached ivory `#f0e1be` (tight parallel straight vertical grain lines) | Thick chamfered beveled spine `#d8c598` | Emerald & Willow Gold (`#1d6f42`/`#e0a943`) | Textured Gold-Navy diamond grip + brushed silver collar band | Bright crisp emerald-gold glint streak (`#22b561` edge + `#f4f7f5` core) |
| **4** | **Carbon-Core Striker** | Pale blonde face `#e6d6b5` bonded to matte **woven dark graphite back** `#26323c` | Hawk-Eye Cyan precision bevel (`#38bdf8`) | Matte Obsidian `#0a151c` + Cyan chevrons | Carbon-matte tactile weave grip with electric cyan top collar | **Electric Cyan-White Trail** (`#38bdf8` outer arc → `#f4f7f5` white core edge) |
| **5** | **Legend Master Blade** | Heirloom flawless ivory willow `#f6ecd4` | Forged burnished **Willow Gold** spine bevel (`#e0a943`) | Brushed Gold crown crest (`#f2c96b`) & Obsidian seal | Championship Gold-Ivory braided pro grip + laser-etched gold cap ring | **Molten Golden Trail** (`#f5b942` → `#f4f7f5` crisp incandescent core + tiny trailing embers) |

---

## 9. Pro HUD & Modal Visual Specifications

### 9.1 `BattingProDeck.tsx` (Bottom ~35%, `~296px`)

Ergonomic **thumb-zone layout**: right/center continuous 360° shot wheel, left vertical footwork stack, top slim Confidence meter & Minimal HUD toggle, bottom 4-tier shot-pace row.

```text
┌──────────────────────────────────────────────────────────┐
│ CONF ▓▓▓▓▓▓▓▓▓░░│░░░ 72  [SP UNLOCKED]    [MIN HUD ○]   │ 28px bar
├──────────────────┬───────────────────────┬───────────────┤
│  FOOTWORK        │      0° STRAIGHT      │  ANGLE 042°   │
│ ┌──────────────┐ │     .─── ● ───.       │  GAP: COVER   │
│ │  STEP OUT    │ │   .'  gap arc  '.     │  [TIMING      │
│ ├──────────────┤ │  │   360° WHEEL  │    │   PREVIEW]    │
│ │  FRONT FOOT  │ │   '.    BAT    .'     │               │
│ ├──────────────┤ │     '─── ■ ───'       │  (RHB/LHB     │
│ │  BACK FOOT   │ │      180° BEHIND      │   bat icon)   │
│ └──────────────┘ │                       │               │
├──────────────────┴───────────────────────┴───────────────┤
│ [DEFEND]   [GROUND ●]   [POWER LOFT]   [★ SPECIAL]       │ 48px row
└──────────────────────────────────────────────────────────┘
```

- **Confidence Meter (`0–100`)**: `6px` height hairline track (`#0a151c`), two crisp vertical tick notches at **`65`** (`SPECIAL UNLOCK`) and **`75`** (`+15% PERFECT WINDOW`). Bar fills `#38bdf8` (`0–39`), `#22b561` (`40–64`), `#e0a943` Willow Gold (`65–74`), bright incandescent `#f5b942` + crisp chalk glint (`75–100`).
- **360° Continuous Shot Wheel (`152px` diameter nominal, `128px` small screen)**:
  - Outer bezel ring: `#1a303f` slate with `1px` `#31536a` compass ticks every `15°` and cardinal mini-labels (`0°` Straight, `90°` Off/Leg based on handedness, `180°` Fine/Behind).
  - **Live Fielder Dots + Open Gap Arcs**: Tiny `4px` crimson dots plot opposing fielder angles around the perimeter; wide unobstructed gaps glow subtly in translucent emerald (`#22b561/30`)!
  - **Radial Aim Handle**: `#e0a943` Willow Gold crisp directional needle wedge + draggable `24px` puck. Snaps instantaneously to finger tap/drag anywhere on the wheel (`touch-action: none`).
  - **Dynamic Center Core**: Shows live miniature angled bat icon + `042°` (`JetBrains Mono 11px`).
- **Footwork Segmented Stack (Left)**: 3 stacked `44px`-tall crisp pills (`STEP OUT`, `FRONT FOOT`, `BACK FOOT`). Active pill fills `#244052` with `3px` left `#38bdf8` / `#22b561` bar (`#22b561` flashes briefly post-ball when `SYNERGY`, `#e03e36` when `MISMATCH`).
- **4 Shot-Pace Tiers (Bottom Row)**: Equal 4-column buttons (`48px` tall, `6px` gap):
  - `DEFEND`: Cool slate-chalk neutral shield icon.
  - `GROUND`: Emerald-highlighted underline (`#22b561`) — default selected.
  - `POWER LOFT`: Deep crimson-amber top rule (`#e34d46`).
  - `SPECIAL`: Locked below Confidence `65` (dimmed `#516672` with small lock glyph + `65+` micro-tag, unless Batter Signature Trait unlocks it). When unlocked: `#e0a943` solid Willow Gold border & amber subtle tint displaying dynamic contextual shot name (`HELICOPTER`, `DILSCOOP`, `REV SWEEP`, `UPPER CUT`)!
- **Minimal HUD Toggle**: Compact crisp switch top-right. When enabled: fades wheel background ticks, hides text labels except compact icons, collapses Confidence bar to thin `2px` hairline above canvas — maximizes pure pitch-ring immersion.
- **Post-Hit `Run & Dive` Transition**: On ball-in-play, swaps seamlessly in `180ms` to two huge tactile `64px` thumb buttons: Left **`TAKE RUN`** (`#e0a943` Gold, displays current run count `1 → 2`!), Right **`DIVE!`** (`#38bdf8` Cyan, activates emergency bat-slide on tight run-outs) plus **`STOP`** cancel (`#1a303f`).

### 9.2 `BowlingProDeck.tsx` (Bottom ~35%, `~296px`)

Guided **3-step tactile flow** (~3.5s rhythm): *1. Aim Pitch Reticle → 2. Pick Delivery & Seam/Rev → 3. Lock Dual-Phase Arcs*.

```text
┌──────────────────────────────────────────────────────────┐
│ [STEP 1: TARGET]  [BALL 28% • REV]   [STAM ▓▓▓▓░ 76%]   │ 26px bar
├──────────────────┬───────────────────────────────────────┤
│   22-YD PITCH    │  DELIVERY SELECTOR (2-row chips)      │
│ ┌──────────────┐ │  [OUTSW] [INSW] [★REV] [YORK] [BNCR]  │
│ │  ▓▓   │      │ │  [CUTTR] [SLWR] [STRT]                │
│ │ ░WEAK░│ rough│ ├───────────────────────────────────────┤
│ │   ◎   │ patch│ │  SEAM / REV DIAL                      │
│ │       │      │ │  CTRL ◄──────●──────────► MAX (0.78)  │
│ └──────────────┘ ├───────────────────────────────────────┤
│  Y 4.8m  X+0.3m  │  [ARCS: PACE 144 KPH │ RELEASE ●]     │
└──────────────────┴───────────────────────────────────────┘
```

- **Interactive Pitch Map Reticle (Left, ~`124px × 214px`)**:
  - Top-down clay strip matching active stadium's soil palette (`#c59b70` Mumbai, `#d6b17f` Chennai, etc.), crisp white popping/bowling creases & 3 tiny stump dots top/bottom.
  - **Length Bands** (very subtle `12%` opacity horizontal color guides): Yorker/Full (`#e03e36`), Good (`#f5b942`), Short (`#38bdf8`).
  - **Progressive Rough Patches**: Darkened textured blotches rendered directly at real-match wear coordinates outside off & leg (subtle `+35%` spin tooltip on hover/tap when bowling spin).
  - **Batter Weak-Zone Overlay**: After `3+` balls faced by current batter, renders subtle diagonal hatched `#38bdf8/28` rectangle signaling their mistimed pocket.
  - **Draggable Reticle (`◎`)**: Crisp concentric ring (`22px` outer, `4px` dot, `#f4f7f5` + `#0a151c` border) matching exact pitch-length color (`Red`/`Amber`/`Cyan`).
- **Delivery Selector Chips**: Crisp `34px`-tall pills (`44px` invisible hit zone vertical) in horizontal wrap/scroll strip; locked/unavailable deliveries (e.g., `REVERSE_SWING` before ball shine `<35%`!) show muted lock tag (`<35% SHINE`). Active chip fills `#244052` with `2px` bottom `#e0a943` indicator.
- **Seam / Rev Dial (`0.0–1.0`)**: Horizontal anodized fader slider balancing **`CTRL` (Tight Line)** left vs **`MAX` (Movement / RPM)** right, live readout (`0.78 • +1.4°` or `2,310 RPM`).
- **Dual-Phase Pace/RPM & Release Arc Meters** (expands cleanly across right/bottom when tapping **`BOWL`**):
  - **Arc 1 (Effort / Pace / RPM)**: Semi-circular `180°` broadcast dial (`8px` arc thickness). Segments: `0–0.77` Slate/Cyan, **`0.78–0.92` Express Sweet Zone** (`#22b561` Emerald / `#e0a943` Gold tip), **`>0.94` Overdrive Crimson Sliver** (`#e34d46` — labeled `NO-BALL RISK 22%`). Displays live ticking `144 KPH` / `2,240 RPM`!
  - **Arc 2 (Crease Release Timing)**: Horizontal/curved needle sweep racing across centered `#22b561` Emerald sweet-spot band (narrows visibly by `18%` when Bowler Stamina `<40%`!). Single crisp tap locks release. Immediate outcome toast: `DEAD CENTER` (`#22b561`), `EARLY DRIFT` (`#f5b942`), or `NO BALL OVERSTEP` (`#e03e36`).

### 9.3 `FieldEditorModal.tsx` (Full-Screen Broadcast Radar Sheet)

- **Header**: `FIELD EDITOR` (`Barlow Condensed 700`), live **Phase Tag** (`POWERPLAY 1 • MAX 2 OUTSIDE 30YD`), save/close icon buttons.
- **Interactive Top-Down Stadium Radar (`~340×340px` square viewport)**:
  - Realistic circular/oval mowed turf canvas matching current stadium's exact boundary ratio (e.g., `74m/66m` Melbourne oval vs `62m/58m` Mumbai bowl), `#f4f7f5` boundary rope, dashed `30-yd` Powerplay circle, subtle dotted `15-yd` catching circle, center clay pitch + batter direction arrow (flips automatically for LHB!).
  - **Live Batter Wagon-Wheel Overlay Toggle**: Toggle switch projects current batter's scoring rays onto the radar (Singles `#9db0ba/65`, Fours `#22b561/85`, Sixes `#e0a943/95`, Wickets `#e03e36` `×` dot) so captains drag fielders straight onto hot scoring pockets!
  - **9 Draggable Outfielder Tokens**: Crisp `28px` solid circle tokens (`#153e75` or `#b8292f` team color, `1.5px` `#f4f7f5` rim, `44px` hit radius) with abbreviated position code (`CV`, `PT`, `MW`, `SL`, `FL`, `3M`). Keeper & Bowler rendered locked as distinct icons. Active dragged token scales `1.18×` with live radial shadow + subtle `15yd/30yd` line highlight!
- **ICC Legality Status Strip (Directly beneath radar)**:
  - Valid State: Solid deep slate with `2px` left `#22b561` bar — `✓ ICC LEGAL • 2 OUTSIDE 30YD · 4 LEG · 1 BEHIND SQ`.
  - Violation State: Crisp `#b8322c` banner flash (`180ms` horizontal `±4px` shake on snap-back) — e.g. `RULE VIOLATION: MAX 2 FIELDER(S) OUTSIDE 30YD IN POWERPLAY` (also enforces `MAX 5 ON LEG SIDE` & `MAX 2 BEHIND SQUARE LEG`). Violating fielder snaps back smoothly via `200ms` `--ease-broadcast` spring.
- **Preset Strip**: Horizontal scrollable pills for all tactical presets (`POWERPLAY_ATTACK`, `BALANCED`, `DEATH_BOUNDARY`, `SPIN_TRAP`, `OFF_SIDE_RING`, `ALL_OUT_ATTACK`, `TEST_THREE_SLIPS`, `BODYLINE_LEG_TRAP`, `YORKER_STRAIGHT_SCREEN`, `LEFT_HANDER_SPIN_CAGE`, `SINGLE_SAVER_RING`) + **3 Saveable Custom Slots** (`CUSTOM 1`, `CUSTOM 2`, `CUSTOM 3`) featuring a subtle gold bookmark indicator when saved.

### 9.4 `DrsBroadcastModal.tsx` (Authentic TV Third-Umpire Package)

Strictly modeled on modern ICC/Hawk-Eye world-feed broadcasts — dark slate telemetry graphics, razor crisp horizontal bars, zero neon cartoon glow.

#### Phase 0 — On-Field Review Prompt (`REVIEW? 15s`)
- Non-blocking bottom-center lower-third overlay above the canvas (`max-width: 356px`, `#0a151c/95`, `2px` top `#e0a943` gold hairline).
- Displays On-Field Call badge (`OUT — LBW` or `NOT OUT`), remaining reviews diamond pips, crisp **`15.0s`** (`JetBrains Mono`) depleting horizontal gold countdown bar, and two buttons: iconic geometric **`T` Signal — REVIEW** (`#e0a943` Gold fill, `#0a151c` text) and **`ACCEPT`** (`#1a303f` Slate).

#### Stage 1 — Front-Foot No-Ball Freeze Check (`~2.0s`)
- Zoomed canvas replay framing popping crease line; thin vertical laser-straight cyan plumb line drops beside bowler's front boot.
- Skewed lower-third badge (`#0a151c` + `4px` status stripe): `FRONT FOOT CHECK` → stamps **`FAIR DELIVERY`** (`#22b561` / `#0a151c`) or **`NO BALL — OVERSTEP`** (`#b8322c` / `#f4f7f5` — halts DRS cleanly if illegal & signals Free Hit!).

#### Stage 2 — UltraEdge / Snicko Waveform (`~2.6s`)
- Crisp oscilloscope pane (`#071117` obsidian with subtle `20px` `#1a303f` gridlines).
- Renders 64-sample audio waveform sweeping left-to-right in real time synced to ball passing bat/pad marker (vertical dashed `#f5b942` amber sync line labeled `BAT PASS`).
- Waveform trace: Crisp `#38bdf8` Cyan baseline noise floor (`0.04–0.18`). On sharp spike **`> 0.72`**, segment flares **pure Chalk White (`#f4f7f5`) tipped `#e03e36`**, freezing `180ms` with lower-third tag: **`EDGE DETECTED`** (or **`FLAT LINE — NO EDGE`**).

#### Stage 3 — 3D Ball-Tracking (Hawk-Eye) (`~3.4s`)
- Full isometric perspective pitch tunnel backdrop (`#071117` slate grid fading smoothly into glowing green pitch strip silhouette & metallic 3D stumps).
- `0.25×` slow-motion ball ribbon in luminous **Hawk-Eye Cyan (`#38bdf8`) → Chalk White core** traces bounce → impact → projected dashed cone toward stumps (exact `projectedPoints` rendered cleanly).
- Three stacked iconic **Broadcast Verdict Boxes** reveal sequentially (`420ms` stagger, audio beep on each lock):

```text
  ┌─────────────────────┐
  │ PITCHING  │ IN LINE │   ← #b8322c (or #167a41 Outside Leg/Off)
  ├─────────────────────┤
  │ IMPACT    │ IN LINE │   ← #b8322c / #f5b942 Umpire's Call / #167a41
  ├─────────────────────┤
  │ WICKETS   │ HITTING │   ← #b8322c HITTING / #f5b942 UMPIRE'S CALL / #167a41 MISSING
  └─────────────────────┘
```

- **Final Jumbotron Reveal**: Hard angled gold TV wipe transitions straight back onto the stadium **Jumbotron**: massive `Barlow Condensed 800 Italic 48px` **`OUT`** (`#e03e36` block) or **`NOT OUT`** (`#22b561` block, `#0a151c` text), plus crisp subtitle strip: **`REVIEW RETAINED`** (`#f5b942`, on Overturned or Umpire's Call) or **`REVIEW LOST`** (`#9db0ba`).

### 9.5 `AnalyticsModal.tsx` (Post-Ball & Innings Broadcast Center)

Full-height bottom sheet (`90dvh`, `#0a151c` base, `#11222d` chart wells) with 5 crisp top tab underlines:
1. **Wagon Wheel**: High-res top-down turf circle showing shot rays color-coded (`1/2/3` `#c8d3cf`, `4` `#22b561`, `6` `#e0a943`) + quick filter pills (`ALL`, `4s & 6s`, `BATTER`, `PHASE`).
2. **Pitch Map**: 22-yard clay strip scatter plot plotting every landing dot (`Wicket` `#e03e36` filled ring, `Boundary` `#e0a943`, `Dot` `#9db0ba`, `Run` `#38bdf8`) + side-view bounce-height bee-hive toggle!
3. **Manhattan**: Grouped vertical bars per over (`12px` width, `2px` top radius), Team A (`#38bdf8` / `#153e75`) vs Team B (`#e0a943` / `#b8292f`), tiny `#e03e36` wicket dots hovering atop overs where wickets fell.
4. **Worm**: Dual cumulative run-progression line chart (`2.5px` crisp strokes with `#0a151c` halos around wicket marker circles), subtle dotted Required-Run-Rate tangent line.
5. **Scorecard**: Clean tabular broadcast layout — Batting (`BATTER`, `DISMISSAL`, `R`, `B`, `4s`, `6s`, `SR`), Bowling (`BOWLER`, `O`, `M`, `R`, `W`, `ECON`), Extras summary line, Fall of Wickets chips (`1-32 (4.1)`).

### 9.6 `CrateRevealModal.tsx` (Zero-Timer Victory Crate Vault)

Feels like opening an **official tournament kit-case** — matte anodized slate, zero casino rainbow flashing!
- **Backdrop**: Dark `#060d12/92` vignette with soft single-hue top spotlight tint matched to Crate Tier (Bronze `#a8764a`, Silver `#9bb0ba`, Gold `#e0a943`, Championship `#f5b942` + crisp chalk flecks).
- **Crate Opening Motion**: `320ms` crisp mechanical shutter lift & clasp pop (no slow shaking loops!) revealing reward stack sequentially (`140ms` stagger).
- **Reward Cards**: Rarity-coded `2px` top accent stripe (Brushed Steel / Broadcast Sky / Forged Copper / Championship Gold), coin & token counters ticking smoothly up in `JetBrains Mono`, and **Duplicate Card Bar** animating fill directly into `LV X → LV X+1 READY` emerald highlight!
- **Pity Counter Strip**: Compact footer bar: `EPIC GUARANTEED: 3/5  •  LEGEND GUARANTEED: 11/15` with crisp miniature notch segments.

### 9.7 `PassDeviceCurtain.tsx` (Local 1v1 Privacy Shield)

Total privacy during pass-and-play handoffs — zero chance of peeking at bowler's reticle, field tweak, or delivery type.
- **Full-Bleed Shield (`100vw × 100dvh`, `z-50`, solid `#0a151c` — `0%` transparency!)**: Completely replaces canvas & deck underneath.
- Subtle background geometric watermark of crossed cricket stumps (`#1a303f` at `35%` opacity).
- Top kit stripe (`6px` height) matching the **incoming player's** team color (`#153e75` or `#b8292f`).
- Center Stack: Clean role eyebrow (`BATTING TURN` or `BOWLING TURN`), crisp `Barlow Condensed 800 34px` headline (`PASS TO PLAYER 2` / Team Name), concise 1-line security note (`Ball target & delivery concealed`), single wide `56px`-tall Gold CTA button **`I AM READY — SHOW CONTROLS`** (`#e0a943`, `#0a151c` bold ink, tactile press detent) with optional `300ms` quick tap confirmation.

---

## 10. Animation Feel Cues, FX, Hit-Stop & Web Audio Sound Design

### 10.1 Canvas Game-Feel Timing & Particle Matrix (`fxRenderer.ts`, `MatchCanvas.tsx`)

| Event | Hit-Stop (`ms`) | Camera Shake (`amp px / ms / Hz`) | Visual FX Cue | Haptic Cue (`@capacitor/haptics`) |
| :--- | :---: | :--- | :--- | :--- |
| **`PERFECT` Power Loft / Six** | **`60 ms`** | `7 px / 280 ms / 26 Hz` damped | Bright chalk-gold impact burst ring + curved bat-speed smear fan + Lv 10 trail flare + Jumbotron `6! MAXIMUM` | `ImpactStyle.Heavy` (+ delayed `Success` on crowd six clear) |
| **`PERFECT` Timed Ground / 4** | **`28 ms`** | `3 px / 140 ms / 22 Hz` | Crisp radial contact ring (`#f4f7f5`) + sleek smear fan + fast ground bounce turf ticks | `ImpactStyle.Medium` |
| **Unorthodox Special (`HELICOPTER` / `RAMP`)** | **`50 ms`** | `5.5 px / 220 ms / 24 Hz` | Extended 120° curved whip-smear fan + `#e0a943` gold edge shimmer | `ImpactStyle.Heavy` |
| **Clean Timber Bowled / Bail Fly** | **`45 ms`** | `6.5 px / 260 ms / 28 Hz` | Stump separation + **cartwheeling physics stumps & spinning bails** + 14 wood-splinter micro-sparks + ground flash | `NotificationType.Error` / Heavy double-tap |
| **Thick Edge / Snick / Caught** | **`20 ms`** | `2.5 px / 110 ms / 20 Hz` | Tiny high-contrast `#f4f7f5` tangential spark deflect | `ImpactStyle.Light` |
| **Soft Defense / Pad Impact** | **`0 ms`** | `0 px` | Subtle damped leather compression puff | `ImpactStyle.Light` |
| **Play & Miss / Bowler Appeal** | **`0 ms`** | `0 px` | Crisp passing seam streak + umpire crouch hold | None (or crisp `Selection` on appeal) |
| **DRS Overturn / Reveal** | **`0 ms`** | `2 px / 120 ms` stamp settle | Hard TV wipe + Jumbotron stamp | `NotificationType.Success` (Not Out/Retained) or `Warning` (Out) |
| **Victory / Crate Open** | **`0 ms`** | `0 px` | Pyro flare cones (World XI Dome) / gold confetti ticks | `NotificationType.Success` |

### 10.2 Specific VFX Rendering Specs (`fxRenderer.ts`)
- **3D Pitch-Bounce Timing Ring**: Projected ellipse flat on turf at `(pitchX, pitchY)`. Outer crisp ring contracts radially toward an inner target bead synchronized precisely to ball-arrival `t`. Color-coded by length: **Full/Yorker `#e03e36`**, **Good `#f5b942`**, **Short `#38bdf8`**. On `0ms` perfect window, center ring flashes solid crisp `#f4f7f5` Chalk White (`90ms`).
- **Windmill Arm & Bat Smear Fans**:
  - *Pacer Release*: 3 ghosted translucent radial arc strokes swept behind bowling arm over previous `3 frames` (`alpha: 0.34, 0.20, 0.10`), subtle chalk-white.
  - *Batsman Strike*: Tapered wedge mesh linking `batGrip` & `batTip` positions across the last `75ms` angular history; default chalk translucent (`0.22`), escalating to **Lv 10 Electric Cyan** (`#38bdf8`) or **Molten Willow Gold** (`#f5b942`).
- **Aerodynamic Ball Ribbons**: Length-tapered polygon trail (`18–26` samples, fades `0.62 → 0.0`):
  - Standard Fast/Seam: Crisp chalk-white core (`#f4f7f5/60`).
  - Conventional Swing (`OUT`/`IN`): Chalk core + crisp cool sky outer edge (`#38bdf8/45`).
  - **Reverse Swing (`<35%` shine)**: **Crimson-to-Amber late hook ribbon** (`#e34d46` → `#f5b942`) visibly snapping inside last `5m`!
  - Spin / Mystery (`OFF/LEG/GOOGLY/DOOSRA`): Subtle rotating seam-ring markers along high parabolic path + **Hawk-Eye Cyan → Electric Cobalt ribbon** (`#38bdf8` → `#1d4ed8`), warm amber pulse glint for `GOOGLY`/`DOOSRA`.
- **Turf Dust Bursts**: Warm stadium clay puffs (`#c59b70` tinted per stadium!) of 6–10 soft alpha ellipses expanding & settling gently under gravity on sprint boots, heavy front-foot delivery brace, sweep knee-drop, and horizontal diving bat-slide.
- **Flying Bails & Cartwheeling Stumps**: Real angular momentum spin around individual centers of mass with white specular rim line across flying bails (`#e0cfa5` bleached ash wood with team-colored base tip).

### 10.3 Web Audio Broadcast Sound Design (`soundEngine.ts`)

**Sonic Aesthetic**: *Dry seasoned willow timber, taut stitched leather, gravel/turf spikes, and authentic oval stadium bowl acoustics — zero cheap retro arcade bleeps or synthetic lasers.*

| Cue Key | Timbre & Acoustic Synthesis Guide | Attack / Decay | Peak Level (Rel.) | Mix / Ducking Behavior |
| :--- | :--- | :---: | :---: | :--- |
| **`bat_sweet_spot`** | Resonant woody crack (filtered noise transient `1.8–4 kHz` + dual hollow-willow body resonators at `420 Hz` & `980 Hz`) | `1ms` / `95ms` | `0 dB` (Hero) | Ducks ambient crowd `-3 dB` for `120ms` |
| **`bat_edge_snick`** | Crisp dry high-tick leather flick (`5.5–8.5 kHz` bandpass impulse, minimal low body) | `0.5ms` / `32ms` | `-9 dB` | Razor-clear against quiet pre-delivery bowl |
| **`bat_defend`** | Soft low wooden knock (`280–620 Hz` damped thump) | `2ms` / `55ms` | `-6 dB` | Subtle grounded proximity feel |
| **`pad_thud`** | Deadened leather-on-foam dull thump (`110–240 Hz` low-pass filtered noise burst) | `3ms` / `70ms` | `-5 dB` | Distinguishable instantly from wood knock! |
| **`stumps_timber`** | Iconic **multi-knock ash wood rattle** (3–4 staggered `850 / 1180 / 1620 Hz` resonant clatters spaced `22–45ms` apart) | `1ms` / `280ms` | `+1 dB` | Triggers immediate crowd eruption swell |
| **`boot_turf_crunch`** | Soft rhythmic low-mid dirt/grass scuff (`450–1200 Hz` pink noise burst) synced to run-up stride | `8ms` / `65ms` | `-16 dB` | Subtle kinetic grounding |
| **`crowd_ambience`** | Continuous stadium bowl bed (warm filtered pink-brown air wash + subtle distant murmur modulation); scales louder in Chennai/Mumbai/World XI | Smooth crossfade | `-22 dB` | Auto-attenuates when audio muted or backgrounded |
| **`crowd_roar_4_6`** | Layered energetic crowd cheer envelope (`400–2200 Hz` resonant swell) + bright distant clap density burst; extra brass stinger on `6!`/Win | `160ms` / `2.4s` | `-4 dB` | Peaks after bat crack (natural oval echo delay `~140ms`!) |
| **`howzat_appeal`** | Urgent rhythmic pitch rise murmur + stadium tension swell on close LBW/edge | `120ms` / `900ms` | `-6 dB` | Holds soft sub-bed if DRS prompt appears |
| **`drs_beep`** | Crisp clinical Hawk-Eye broadcast tone (`1,320 Hz` sine-triangle chirp with `5ms` anti-click taper) | `5ms` / `70ms` | `-8 dB` | Fires on each verdict box (`PITCHING` / `IMPACT` / `WICKETS`) |
| **`drs_suspense_bed`** | Low subdued pulsing broadcast heartbeat drone (`55 Hz` + soft `110 Hz` fifth) during Hawk-Eye trajectory | `300ms` / Loop | `-14 dB` | Stops hard on Jumbotron `OUT`/`NOT OUT` stamp! |
| **`victory_horn`** | Warm stadium brass fifth chord (`D4 + A4 + D5` gentle saw-lowpass swell, zero harsh MIDI trumpet) | `90ms` / `1.6s` | `-4 dB` | Championship Six / Match Win / Cup Trophy |
| **`ui_detent`** | Crisp muted mechanical click (`1,100 Hz` micro sine tick) | `1ms` / `18ms` | `-18 dB` | Never distracting; silenced cleanly by mute toggle |

---

## 11. Engineer Handoff Checklist & Quality Invariants

- [ ] Copy Tailwind v4 `@theme` block into `apps/web/src/index.css` and load `Barlow Condensed`, `Inter`, and `JetBrains Mono` in `apps/web/index.html`.
- [ ] Align `apps/web/vite.config.ts` (`theme_color`, `background_color`) and `apps/web/capacitor.config.ts` (`StatusBar.backgroundColor`) to `#0a151c`.
- [ ] Apply `font-variant-numeric: tabular-nums` to all scores, overs, kph/RPM, angles, timers, and coins.
- [ ] Enforce `DPR = Math.min(window.devicePixelRatio || 1, 2)` on all `<canvas>` elements and lock 60 FPS frame deltas cleanly (`dt <= 0.05s` clamp).
- [ ] Verify portrait `390×844` layout has **zero vertical overflow**, clean `10% / 55% / 35%` balance, `>= 44×44px` interactive hit areas, and crisp dark ink (`#0a151c`) on every Gold/Amber/Cyan/Bright-Green pill.
- [ ] Audit every screen & modal against the **Section 1.2 Anti-Cliché Ban List** (zero purple-on-dark neon slop, zero rainbow card outlines, zero pulsing headline pills).
- [ ] Confirm `prefers-reduced-motion` softens transitions and zeroes camera shake without losing gameplay readability.
- [ ] Run Playwright mobile (`390×844`) visual check across Pace over, Spin over, `FieldEditorModal`, `DrsBroadcastModal` (all 3 stages), `CrateRevealModal`, and `PassDeviceCurtain`.
