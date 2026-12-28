import {
  BOWLER_POPPING_CREASE_Y,
  BOWLER_STUMPS_Y,
  CLOSE_CATCH_RADIUS_M,
  HALF_STUMP_WIDTH_M,
  INNER_CIRCLE_RADIUS_M,
  PITCH_CENTER_Y,
  STRIKER_POPPING_CREASE_Y,
  STRIKER_STUMPS_Y,
  STUMP_HEIGHT_M,
  type PitchConfig,
  type RoughPatch,
  type StadiumDefinition,
  type StadiumId,
  type TimeOfDay,
} from '@pitchcraft/engine';
import {
  clamp,
  getHorizonScreenY,
  lerp,
  mixHexColor,
  projectGroundEllipsePoly,
  projectPoint,
  rgba,
  smoothstep,
  type CameraBasis,
  type ProjectedPoint,
} from './projection';
import type { RigLighting } from './rig';

export interface StadiumPalette {
  turfLight: string;
  turfDark: string;
  innerRingTurf: string;
  pitchTop: string;
  pitchBot: string;
  roughColor: string;
  standLower: string;
  standUpper: string;
  ledBase: string;
  ledAccentA: string;
  ledAccentB: string;
  crowdColors: readonly string[];
  sightScreen: string;
  mowStyle: 'RINGS' | 'BROADLOOM' | 'DIAGONAL' | 'SUN_OLIVE' | 'ALPINE' | 'CHECKER';
  jumbotronBg: string;
  jumbotronBorder: string;
  jumbotronAccent: string;
}

export const STADIUM_PALETTES: Record<StadiumId, StadiumPalette> = {
  MUMBAI_BOWL: {
    turfLight: '#24844f',
    turfDark: '#1c6a3e',
    innerRingTurf: '#2b9459',
    pitchTop: '#c59b70',
    pitchBot: '#b68a5d',
    roughColor: '#7b5b3e',
    standLower: '#163354',
    standUpper: '#1d2d3d',
    ledBase: '#0d3b66',
    ledAccentA: '#f5b942',
    ledAccentB: '#38bdf8',
    crowdColors: ['#1f62b5', '#1f62b5', '#f4c430', '#f4f7f5', '#c93832'],
    sightScreen: '#0f171d',
    mowStyle: 'RINGS',
    jumbotronBg: '#0c1a24',
    jumbotronBorder: '#38bdf8',
    jumbotronAccent: '#f5b942',
  },
  MELBOURNE_COLOSSEUM: {
    turfLight: '#299252',
    turfDark: '#1f7641',
    innerRingTurf: '#2e9c5a',
    pitchTop: '#c8bfa2',
    pitchBot: '#b6aa8a',
    roughColor: '#84775a',
    standLower: '#1a2832',
    standUpper: '#2a3e4c',
    ledBase: '#0a2e36',
    ledAccentA: '#e0a943',
    ledAccentB: '#22b561',
    crowdColors: ['#14532d', '#eab308', '#1d4ed8', '#f4f7f5'],
    sightScreen: '#0c1419',
    mowStyle: 'BROADLOOM',
    jumbotronBg: '#121d24',
    jumbotronBorder: '#4a5c68',
    jumbotronAccent: '#f5b942',
  },
  LONDON_PAVILION: {
    turfLight: '#2d8e4b',
    turfDark: '#21733b',
    innerRingTurf: '#339952',
    pitchTop: '#8f9d60',
    pitchBot: '#a9a672',
    roughColor: '#6a6d48',
    standLower: '#243a2e',
    standUpper: '#3c5e4b',
    ledBase: '#163a2b',
    ledAccentA: '#d4a94d',
    ledAccentB: '#ebe7dc',
    crowdColors: ['#f4f1e6', '#1c355e', '#7c2d34', '#4a5568'],
    sightScreen: '#182228',
    mowStyle: 'DIAGONAL',
    jumbotronBg: '#0f241a',
    jumbotronBorder: '#d4a94d',
    jumbotronAccent: '#e0a943',
  },
  CHENNAI_FORTRESS: {
    turfLight: '#398842',
    turfDark: '#2c7136',
    innerRingTurf: '#419149',
    pitchTop: '#d6b17f',
    pitchBot: '#c49862',
    roughColor: '#6e4e2e',
    standLower: '#1f2e3a',
    standUpper: '#d8d2c3',
    ledBase: '#3b2809',
    ledAccentA: '#f5b942',
    ledAccentB: '#ffd23f',
    crowdColors: ['#f5b942', '#e8a317', '#f5b942', '#f5b942', '#1e3a5f', '#f4f7f5'],
    sightScreen: '#161412',
    mowStyle: 'SUN_OLIVE',
    jumbotronBg: '#1c1812',
    jumbotronBorder: '#f5b942',
    jumbotronAccent: '#ffd23f',
  },
  HIMALAYAN_ARENA: {
    turfLight: '#23874e',
    turfDark: '#1b6d3f',
    innerRingTurf: '#289658',
    pitchTop: '#c6b696',
    pitchBot: '#b2a282',
    roughColor: '#7e725c',
    standLower: '#2c3e4c',
    standUpper: '#9b2c2c',
    ledBase: '#102430',
    ledAccentA: '#38bdf8',
    ledAccentB: '#f4f7f5',
    crowdColors: ['#0ea5e9', '#c93832', '#f4f7f5', '#f59e0b', '#1e293b'],
    sightScreen: '#0c1820',
    mowStyle: 'ALPINE',
    jumbotronBg: '#0f1c24',
    jumbotronBorder: '#9b2c2c',
    jumbotronAccent: '#38bdf8',
  },
  WORLD_XI_DOME: {
    turfLight: '#1e814a',
    turfDark: '#16683b',
    innerRingTurf: '#259055',
    pitchTop: '#cfbf9e',
    pitchBot: '#bfa982',
    roughColor: '#7b6b4e',
    standLower: '#111e28',
    standUpper: '#263947',
    ledBase: '#0a151c',
    ledAccentA: '#e0a943',
    ledAccentB: '#f4f7f5',
    crowdColors: ['#0a151c', '#e0a943', '#f4f7f5', '#153e75', '#b8292f'],
    sightScreen: '#070f14',
    mowStyle: 'CHECKER',
    jumbotronBg: '#070f14',
    jumbotronBorder: '#e0a943',
    jumbotronAccent: '#f2c96b',
  },
};

export interface LightingState extends RigLighting {
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  ambientTint: string;
  ambientAlpha: number;
  pylonIntensity: number; // 0..1
  hazeColor: string;
  hazeAlpha: number;
  sunX: number; // 0..1 screen frac
  sunY: number; // 0..1 horizon frac
  sunColor: string;
  sunAlpha: number;
  isDuskPeak: number; // 0..1 for Himalayan alpenglow
  nightFactor: number; // 0..1 for torches/LED glow
}

/**
 * Computes exact lighting & sky interpolation across DAY, DUSK, NIGHT, and DYNAMIC_DUSK_TO_NIGHT.
 */
export function computeLightingState(
  timeOfDay: TimeOfDay,
  matchProgress: number // 0..1 across match
): LightingState {
  // Map mode + matchProgress -> continuous timeline t in [0=DAY, 0.5=DUSK, 1=NIGHT]
  let t = 0;
  if (timeOfDay === 'DAY') {
    t = 0;
  } else if (timeOfDay === 'DUSK') {
    t = 0.5;
  } else if (timeOfDay === 'NIGHT') {
    t = 1;
  } else {
    // DYNAMIC_DUSK_TO_NIGHT curve per DESIGN_SYSTEM §7.2
    const p = clamp(matchProgress, 0, 1);
    if (p < 0.30) t = lerp(0.18, 0.42, p / 0.30);
    else if (p < 0.50) t = lerp(0.42, 0.62, (p - 0.30) / 0.20);
    else if (p < 0.68) t = lerp(0.62, 0.90, (p - 0.50) / 0.18);
    else t = lerp(0.90, 1.0, (p - 0.68) / 0.32);
  }

  const dayToDusk = clamp(t * 2, 0, 1);
  const duskToNight = clamp((t - 0.5) * 2, 0, 1);
  const isDuskPeak = Math.sin(clamp(t, 0, 1) * Math.PI);

  const skyZenith =
    t <= 0.5
      ? mixHexColor('#2c6ca3', '#1c2d4a', dayToDusk)
      : mixHexColor('#1c2d4a', '#060d16', duskToNight);
  const skyMid =
    t <= 0.5
      ? mixHexColor('#6ea8d1', '#7d5661', dayToDusk)
      : mixHexColor('#7d5661', '#0d1b29', duskToNight);
  const skyHorizon =
    t <= 0.5
      ? mixHexColor('#cde3ed', '#eba35a', dayToDusk)
      : mixHexColor('#eba35a', '#1a3142', duskToNight);

  const pylonIntensity = smoothstep(0.32, 0.78, t);
  const ambientTint =
    t <= 0.5
      ? mixHexColor('#fff5db', '#f5a552', dayToDusk)
      : mixHexColor('#f5a552', '#0e1c2a', duskToNight);
  const ambientAlpha =
    t <= 0.5 ? lerp(0.06, 0.15, dayToDusk) : lerp(0.15, 0.32, duskToNight);

  const shadowDx = t <= 0.5 ? lerp(0.35, -0.95, dayToDusk) : lerp(-0.95, 0.0, duskToNight);
  const shadowDy = t <= 0.5 ? lerp(0.18, 0.26, dayToDusk) : lerp(0.26, 0.08, duskToNight);
  const shadowAlpha = t <= 0.5 ? lerp(0.30, 0.34, dayToDusk) : lerp(0.34, 0.36, duskToNight);
  const shadowColor =
    t <= 0.5 ? mixHexColor('#0c2416', '#101b24', dayToDusk) : mixHexColor('#101b24', '#06130d', duskToNight);

  const rimColor =
    t <= 0.5 ? mixHexColor('#fff7df', '#ffd28a', dayToDusk) : mixHexColor('#ffd28a', '#f2f6ff', duskToNight);
  const rimAlpha = t <= 0.5 ? lerp(0.45, 0.72, dayToDusk) : lerp(0.72, 0.85, duskToNight);

  return {
    skyZenith,
    skyMid,
    skyHorizon,
    ambientTint,
    ambientAlpha,
    pylonIntensity,
    hazeColor: t <= 0.5 ? mixHexColor('#a8d0e6', '#d89b6a', dayToDusk) : mixHexColor('#d89b6a', '#263c4f', duskToNight),
    hazeAlpha: t <= 0.5 ? lerp(0.10, 0.20, dayToDusk) : lerp(0.20, 0.15, duskToNight),
    sunX: lerp(0.22, 0.78, dayToDusk),
    sunY: lerp(0.14, 0.82, dayToDusk),
    sunColor: t <= 0.5 ? mixHexColor('#fff7df', '#ffd28a', dayToDusk) : '#ffd28a',
    sunAlpha: clamp(1 - duskToNight * 1.4, 0, 1) * (t <= 0.5 ? 0.85 : 0.65),
    isDuskPeak,
    nightFactor: smoothstep(0.55, 0.95, t),
    shadowDx,
    shadowDy,
    shadowAlpha,
    shadowColor,
    rimColor,
    rimAlpha,
    ambientDarkness: clamp(duskToNight * 0.34 + dayToDusk * 0.08, 0, 0.34),
  };
}

export interface StadiumRenderOptions {
  stadium: StadiumDefinition;
  pitch: PitchConfig;
  lighting: LightingState;
  basis: CameraBasis;
  timeSec: number;
  roughPatches: readonly RoughPatch[];
  dewActive: boolean;
  crowdExcitement: number; // 0..1 (1 on SIX / WICKET wave)
  jumbotronHeadline: string;
  jumbotronSubline: string;
  jumbotronAccent?: string;
}

function drawPoly(ctx: CanvasRenderingContext2D, pts: ProjectedPoint[]): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
}

function drawCrowdDots(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colors: readonly string[],
  timeSec: number,
  excitement: number,
  nightTorches: number,
  rowCount = 5
): void {
  const rowH = h / rowCount;
  const waveSpeed = 2.8 + excitement * 4.2;

  ctx.save();
  // Tiered concrete bowl depth gradient (darker low concourse shadows)
  const tierShade = ctx.createLinearGradient(0, y, 0, y + h);
  tierShade.addColorStop(0, 'rgba(6, 12, 18, 0.42)');
  tierShade.addColorStop(0.5, 'rgba(6, 12, 18, 0.14)');
  tierShade.addColorStop(1, 'rgba(6, 12, 18, 0.48)');
  ctx.fillStyle = tierShade;
  ctx.fillRect(x, y, w, h);

  // Subtle vertical aisle stairways cutting across stands
  ctx.fillStyle = 'rgba(200, 215, 224, 0.12)';
  const aisleStep = Math.max(46, w / 7);
  for (let ax = x + aisleStep * 0.5; ax < x + w - 10; ax += aisleStep) {
    ctx.fillRect(ax - 2, y, 4, h);
  }

  // Soft crowd density base silhouettes (prevents empty-gap spreadsheet look)
  for (let r = 0; r < rowCount; r++) {
    const ry = y + r * rowH;
    // Row step shadow line
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(x, ry, w, Math.max(1, rowH * 0.22));

    const stepX = 5.4 + (r % 2) * 0.4;
    const rowShift = (r % 2) * 2.6;
    const headR = clamp(rowH * 0.22, 1.3, 2.3);
    let idx = r * 97;

    for (let cx = x + 2 + rowShift; cx < x + w - 2; cx += stepX) {
      // Leave clean aisle gaps
      if (((cx - x + aisleStep * 0.5) % aisleStep) < 5) continue;

      idx += 19;
      const hash = (((Math.sin(idx * 12.9898) * 43758.5453) % 1) + 1) % 1;
      if (hash < 0.08) continue; // occasional empty seat for realism

      const col = colors[Math.floor(hash * colors.length) % colors.length] ?? '#f4f7f5';
      const wavePhase = Math.sin(cx * 0.04 - timeSec * waveSpeed + r * 0.45);
      const bob =
        excitement > 0.1
          ? Math.max(0, wavePhase) * excitement * 3.4
          : Math.sin(timeSec * 1.6 + hash * 6.28) * 0.45;
      const sy = ry + rowH * 0.62 - bob;

      // Shoulders (rounded capsule, dimmed slightly for back rows)
      const alpha = 0.66 + (r / Math.max(1, rowCount)) * 0.28;
      ctx.fillStyle = rgba(col, alpha);
      ctx.beginPath();
      ctx.ellipse(cx, sy + headR * 0.65, headR * 1.25, headR * 0.85, 0, Math.PI, 0);
      ctx.fill();

      // Head silhouette
      ctx.fillStyle = rgba(mixHexColor(col, '#e2c2a2', 0.35), alpha * 0.92);
      ctx.beginPath();
      ctx.arc(cx, sy - headR * 0.25, headR * 0.62, 0, Math.PI * 2);
      ctx.fill();

      // Occasional waving supporter flag on excitement
      if (excitement > 0.2 && hash > 0.94) {
        const sway = Math.sin(timeSec * 9 + idx) * 3.5;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx, sy - 1);
        ctx.lineTo(cx + sway + 4, sy - 7);
        ctx.lineTo(cx + sway - 1, sy - 5);
        ctx.closePath();
        ctx.fill();
      }

      // Warm phone-torch shimmer at night
      if (nightTorches > 0.15 && hash > 0.9) {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 4.2 + hash * 37));
        ctx.fillStyle = `rgba(255, 248, 224, ${(nightTorches * twinkle * 0.8).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, sy - headR * 0.8, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Front safety railing bar along concourse edge
  ctx.fillStyle = 'rgba(220, 232, 240, 0.22)';
  ctx.fillRect(x, y + h - 1.5, w, 1.5);
  ctx.restore();
}

function drawJumbotron(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  width: number,
  height: number,
  palette: StadiumPalette,
  headline: string,
  subline: string,
  accentOverride: string | undefined,
  stadiumId: StadiumId
): void {
  const x = cx - width * 0.5;
  const accent = accentOverride ?? palette.jumbotronAccent;
  const isEvent = headline.includes('!') || headline.includes('OUT') || headline.includes('DRS');

  ctx.save();
  // Diagonal steel gantry truss pylons
  ctx.strokeStyle = '#182632';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(x + width * 0.18, topY + height);
  ctx.lineTo(x + width * 0.16, topY + height + 20);
  ctx.moveTo(x + width * 0.82, topY + height);
  ctx.lineTo(x + width * 0.84, topY + height + 20);
  ctx.stroke();

  // Soft ambient drop glow behind board
  ctx.shadowColor = isEvent ? rgba(accent, 0.42) : 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = isEvent ? 18 : 12;
  ctx.shadowOffsetY = 4;

  // Sleek metallic bevel outer frame
  ctx.beginPath();
  ctx.roundRect(x - 3, topY - 3, width + 6, height + 6, stadiumId === 'LONDON_PAVILION' ? 4 : 7);
  const frameGrad = ctx.createLinearGradient(x, topY - 3, x, topY + height + 3);
  frameGrad.addColorStop(0, '#364d5e');
  frameGrad.addColorStop(0.5, '#152430');
  frameGrad.addColorStop(1, '#0b141c');
  ctx.fillStyle = frameGrad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.lineWidth = 1.2;
  ctx.strokeStyle = isEvent ? rgba(accent, 0.85) : 'rgba(244, 247, 245, 0.22)';
  ctx.stroke();

  // Inner deep LED matrix display
  ctx.beginPath();
  ctx.roundRect(x, topY, width, height, 4);
  const bg = ctx.createLinearGradient(x, topY, x, topY + height);
  bg.addColorStop(0, '#071219');
  bg.addColorStop(0.55, '#0c1c27');
  bg.addColorStop(1, '#061017');
  ctx.fillStyle = bg;
  ctx.fill();

  // Top subtle accent strip
  ctx.fillStyle = rgba(accent, isEvent ? 1 : 0.78);
  ctx.fillRect(x + 6, topY, width - 12, 2);

  // Subtle diagonal glass reflection sheen
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, topY, width, height, 4);
  ctx.clip();
  const sheen = ctx.createLinearGradient(x, topY, x + width * 0.65, topY + height);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.01)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, topY, width, height);
  ctx.restore();

  // Headline text (Barlow Condensed crisp)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${isEvent ? 'italic ' : ''}800 ${clamp(height * 0.5, 13, 24).toFixed(1)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  ctx.fillStyle = isEvent ? accent : '#f4f7f5';
  ctx.fillText(headline, cx, topY + height * (subline ? 0.4 : 0.54), width - 14);

  if (subline) {
    ctx.font = `600 ${clamp(height * 0.22, 7.5, 10).toFixed(1)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = 'rgba(205, 220, 226, 0.85)';
    ctx.fillText(subline, cx, topY + height * 0.78, width - 14);
  }

  // Himalayan timber-and-slate gable roofline accent
  if (stadiumId === 'HIMALAYAN_ARENA') {
    ctx.beginPath();
    ctx.moveTo(x - 6, topY - 2);
    ctx.lineTo(cx, topY - 10);
    ctx.lineTo(x + width + 6, topY - 2);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#9b2c2c';
    ctx.stroke();
  }
  ctx.restore();
}

function drawFloodlightCone(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  targetX: number,
  targetY: number,
  spreadPx: number,
  intensity: number,
  isDusk: boolean
): void {
  if (intensity <= 0.02) return;
  ctx.save();
  const color = isDusk ? '255, 221, 153' : '242, 246, 255';
  const grad = ctx.createLinearGradient(lx, ly, targetX, targetY);
  grad.addColorStop(0, `rgba(${color}, ${(intensity * 0.34).toFixed(3)})`);
  grad.addColorStop(0.65, `rgba(${color}, ${(intensity * 0.08).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${color}, 0)`);

  ctx.beginPath();
  ctx.moveTo(lx - 6, ly);
  ctx.lineTo(lx + 6, ly);
  ctx.lineTo(targetX + spreadPx, targetY);
  ctx.lineTo(targetX - spreadPx, targetY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Lamp head bloom core
  const head = ctx.createRadialGradient(lx, ly, 1, lx, ly, 18);
  head.addColorStop(0, `rgba(255, 255, 255, ${(intensity * 0.96).toFixed(3)})`);
  head.addColorStop(0.45, `rgba(${color}, ${(intensity * 0.45).toFixed(3)})`);
  head.addColorStop(1, `rgba(${color}, 0)`);
  ctx.beginPath();
  ctx.arc(lx, ly, 18, 0, Math.PI * 2);
  ctx.fillStyle = head;
  ctx.fill();
  ctx.restore();
}

/**
 * Renders the unique architectural stadium horizon, stands, floodlights, crowd & Jumbotron.
 */
function renderStadiumArchitecture(
  ctx: CanvasRenderingContext2D,
  opts: StadiumRenderOptions,
  palette: StadiumPalette,
  horizonY: number
): void {
  const { stadium, lighting, basis, timeSec, crowdExcitement } = opts;
  const w = basis.width;
  const standBaseY = clamp(horizonY + basis.height * 0.085, 62, basis.height * 0.62);
  const standTopY = standBaseY - clamp(basis.height * 0.145, 48, 86);
  // Subtle horizontal parallax shift tied to camera X
  const parallax = clamp(-basis.pos.x * 1.4, -36, 36);
  const isDusk = lighting.pylonIntensity < 0.65;

  // ── Sky Gradient ──────────────────────────────────────────────────────────
  const skyGrad = ctx.createLinearGradient(0, 0, 0, standBaseY + 12);
  skyGrad.addColorStop(0, lighting.skyZenith);
  skyGrad.addColorStop(0.58, lighting.skyMid);
  skyGrad.addColorStop(1, lighting.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, standBaseY + 18);

  // Subtle stars at full night
  if (lighting.nightFactor > 0.35) {
    for (let i = 0; i < 24; i++) {
      const sx = ((Math.sin(i * 91.7) * 43758.5) % 1 + 1) % 1 * w;
      const sy = ((Math.sin(i * 47.3) * 19341.2) % 1 + 1) % 1 * (standTopY * 0.9);
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(timeSec * 1.5 + i * 2.1));
      ctx.fillStyle = `rgba(244, 247, 245, ${(lighting.nightFactor * tw * 0.55).toFixed(2)})`;
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }
  }

  // Sun / Golden hour flare
  if (lighting.sunAlpha > 0.04) {
    const sx = w * lighting.sunX + parallax * 0.25;
    const sy = standBaseY * lighting.sunY;
    const sunGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 74);
    sunGrad.addColorStop(0, rgba(lighting.sunColor, lighting.sunAlpha));
    sunGrad.addColorStop(0.35, rgba(lighting.sunColor, lighting.sunAlpha * 0.28));
    sunGrad.addColorStop(1, rgba(lighting.sunColor, 0));
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, 74, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft crisp clouds for Day/Dusk (especially London & Dharamshala)
  if (lighting.nightFactor < 0.75) {
    const cloudA = (1 - lighting.nightFactor * 0.85) * (stadium.id === 'LONDON_PAVILION' ? 0.36 : 0.22);
    ctx.fillStyle = rgba(lighting.isDuskPeak > 0.4 ? '#f2c4a2' : '#eef5f8', cloudA);
    for (let i = 0; i < 4; i++) {
      const cx = ((i * w * 0.32 + timeSec * (3.5 + i * 0.8) + parallax * 0.4) % (w + 140)) - 70;
      const cy = standTopY * (0.28 + (i % 2) * 0.28);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42 + (i % 3) * 14, 9 + (i % 2) * 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ── Stadium-Specific Far Horizon Landmarks ────────────────────────────────
  if (stadium.id === 'HIMALAYAN_ARENA') {
    // Iconic snow-capped Himalayan mountain skyline + alpenglow
    const ridgeBase = standTopY + 26;
    const peakColor = mixHexColor('#e8f1f5', '#f2a882', lighting.isDuskPeak * 0.82);
    const shadeColor = mixHexColor('#5f788f', '#3a5068', lighting.isDuskPeak * 0.7);
    const baseMass = mixHexColor('#2e4152', '#17232f', lighting.nightFactor * 0.75);

    const peaks = [
      { x: -20, h: 66, w: 95 },
      { x: 58, h: 86, w: 120 },
      { x: 152, h: 72, w: 112 },
      { x: 245, h: 98, w: 130 },
      { x: 338, h: 74, w: 115 },
      { x: 420, h: 68, w: 105 },
    ];
    for (const pk of peaks) {
      const px = pk.x * (w / 390) + parallax * 0.35;
      const topY = Math.max(8, ridgeBase - pk.h);
      // Shaded right face
      ctx.beginPath();
      ctx.moveTo(px, topY);
      ctx.lineTo(px + pk.w * 0.62, ridgeBase + 8);
      ctx.lineTo(px - pk.w * 0.62, ridgeBase + 8);
      ctx.closePath();
      ctx.fillStyle = baseMass;
      ctx.fill();

      // Sunlit snow cap left face
      ctx.beginPath();
      ctx.moveTo(px, topY);
      ctx.lineTo(px - pk.w * 0.36, topY + pk.h * 0.56);
      ctx.lineTo(px - pk.w * 0.06, topY + pk.h * 0.44);
      ctx.lineTo(px + pk.w * 0.08, topY + pk.h * 0.54);
      ctx.closePath();
      ctx.fillStyle = peakColor;
      ctx.fill();

      // Cool shaded ridge accent
      ctx.beginPath();
      ctx.moveTo(px, topY);
      ctx.lineTo(px + pk.w * 0.08, topY + pk.h * 0.54);
      ctx.lineTo(px + pk.w * 0.34, topY + pk.h * 0.58);
      ctx.closePath();
      ctx.fillStyle = shadeColor;
      ctx.fill();
    }

    // Dark alpine pine treeline bordering back edge
    ctx.fillStyle = '#143326';
    for (let tx = -12; tx < w + 16; tx += 11) {
      const px = tx + parallax * 0.65;
      const th = 16 + ((Math.sin(tx * 1.7) * 0.5 + 0.5) * 14);
      ctx.beginPath();
      ctx.moveTo(px, standBaseY - 18 - th);
      ctx.lineTo(px + 6, standBaseY - 12);
      ctx.lineTo(px - 6, standBaseY - 12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (stadium.id === 'MUMBAI_BOWL') {
    // Coastal skyline silhouettes & faint palm tops peeking above bowl
    ctx.fillStyle = mixHexColor('#1c334a', '#0c1824', lighting.nightFactor);
    const towers = [
      [0.06, 26, 16],
      [0.14, 38, 18],
      [0.82, 42, 18],
      [0.91, 30, 22],
    ];
    for (const [fx, th, tw] of towers) {
      ctx.fillRect(fx * w + parallax * 0.3, standTopY - th + 16, tw, th + 10);
    }
  }

  // ── Stadium Bowl Stands & Unique Roof Silhouettes ─────────────────────────
  const lowerH = (standBaseY - standTopY) * 0.52;
  const upperH = (standBaseY - standTopY) * 0.48;

  if (stadium.id === 'MELBOURNE_COLOSSEUM') {
    // Colossal 3-tier continuous oval bowl dwarfing the field
    ctx.fillStyle = palette.standUpper;
    ctx.fillRect(0, standTopY - 10, w, upperH + 10);
    drawCrowdDots(ctx, 0, standTopY - 4, w, upperH * 0.85, palette.crowdColors, timeSec, crowdExcitement, lighting.nightFactor * 0.25, 4);
    ctx.fillStyle = '#142029';
    ctx.fillRect(0, standTopY + upperH - 5, w, 6);
    ctx.fillStyle = palette.standLower;
    ctx.fillRect(0, standTopY + upperH, w, lowerH);
    drawCrowdDots(ctx, 0, standTopY + upperH + 2, w, lowerH - 12, palette.crowdColors, timeSec, crowdExcitement, lighting.nightFactor * 0.2, 4);

    // 6 iconic soaring angled lattice floodlight pylons!
    const pylonFracs = [0.06, 0.21, 0.36, 0.64, 0.79, 0.94];
    for (const pf of pylonFracs) {
      const px = pf * w + parallax * 0.5;
      const topPy = Math.max(6, standTopY - 42);
      ctx.strokeStyle = '#4a5c68';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px - 4, standTopY - 8);
      ctx.lineTo(px, topPy + 6);
      ctx.moveTo(px + 4, standTopY - 8);
      ctx.lineTo(px, topPy + 6);
      ctx.stroke();

      // Wide rectangular multi-lamp head
      ctx.fillStyle = lighting.pylonIntensity > 0.15 ? '#fffdf5' : '#2a3e4c';
      ctx.fillRect(px - 10, topPy, 20, 8);
      drawFloodlightCone(ctx, px, topPy + 6, w * 0.5, standBaseY + 120, 62, lighting.pylonIntensity, isDusk);
    }
  } else if (stadium.id === 'LONDON_PAVILION') {
    // Classic Victorian cream-white Members' Pavilion (left) + Futuristic Media Pod (right)!
    ctx.fillStyle = palette.standLower;
    ctx.fillRect(0, standTopY + 14, w, standBaseY - standTopY - 14);
    drawCrowdDots(ctx, 0, standTopY + 18, w, standBaseY - standTopY - 30, palette.crowdColors, timeSec, crowdExcitement, 0, 4);

    // Left: Victorian Members' Pavilion
    const pavX = 10 + parallax * 0.6;
    const pavW = Math.min(168, w * 0.42);
    const pavY = standTopY - 12;
    ctx.fillStyle = '#ebe7dc';
    ctx.fillRect(pavX, pavY + 12, pavW, standBaseY - pavY - 22);
    // Terracotta brick arches lower band
    ctx.fillStyle = '#7d2927';
    ctx.fillRect(pavX, pavY + 28, pavW, 14);
    ctx.fillStyle = '#ebe7dc';
    for (let ax = pavX + 10; ax < pavX + pavW - 12; ax += 22) {
      ctx.beginPath();
      ctx.arc(ax + 6, pavY + 34, 6, Math.PI, 0);
      ctx.fill();
    }
    // Mansard slate roof + twin gable turrets
    ctx.fillStyle = '#3c5e4b';
    ctx.beginPath();
    ctx.moveTo(pavX - 5, pavY + 13);
    ctx.lineTo(pavX + 12, pavY - 2);
    ctx.lineTo(pavX + pavW - 12, pavY - 2);
    ctx.lineTo(pavX + pavW + 5, pavY + 13);
    ctx.closePath();
    ctx.fill();
    // Fluttering wind pennant atop pavilion!
    const sway = Math.sin(timeSec * 4.5) * 4;
    ctx.strokeStyle = '#d4a94d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pavX + pavW * 0.5, pavY - 2);
    ctx.lineTo(pavX + pavW * 0.5, pavY - 18);
    ctx.stroke();
    ctx.fillStyle = '#c93832';
    ctx.beginPath();
    ctx.moveTo(pavX + pavW * 0.5, pavY - 18);
    ctx.lineTo(pavX + pavW * 0.5 + 14, pavY - 14 + sway * 0.35);
    ctx.lineTo(pavX + pavW * 0.5, pavY - 10);
    ctx.closePath();
    ctx.fill();

    // Right: Sculpted White-Silver Futuristic Media Pod on splayed legs!
    const podCx = w - Math.min(82, w * 0.22) + parallax * 0.6;
    const podY = standTopY + 2;
    ctx.strokeStyle = '#3d4e59';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(podCx - 20, standBaseY - 10);
    ctx.lineTo(podCx - 10, podY + 10);
    ctx.moveTo(podCx + 20, standBaseY - 10);
    ctx.lineTo(podCx + 10, podY + 10);
    ctx.stroke();
    ctx.fillStyle = '#f1f5f4';
    ctx.beginPath();
    ctx.roundRect(podCx - 38, podY - 12, 76, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#1c3342';
    ctx.beginPath();
    ctx.roundRect(podCx - 28, podY - 8, 56, 13, 6);
    ctx.fill();

    // Soft distant pylon light cones
    drawFloodlightCone(ctx, 22, standTopY - 22, w * 0.4, standBaseY + 110, 54, lighting.pylonIntensity * 0.85, isDusk);
    drawFloodlightCone(ctx, w - 22, standTopY - 22, w * 0.6, standBaseY + 110, 54, lighting.pylonIntensity * 0.85, isDusk);
  } else if (stadium.id === 'CHENNAI_FORTRESS') {
    // Signature floating cantilevered white-ribbed sail canopies + roaring yellow crowd!
    ctx.fillStyle = palette.standLower;
    ctx.fillRect(0, standTopY + 10, w, standBaseY - standTopY - 10);
    drawCrowdDots(ctx, 0, standTopY + 14, w, standBaseY - standTopY - 24, palette.crowdColors, timeSec, Math.max(0.22, crowdExcitement), lighting.nightFactor * 0.35, 6);

    // Floating angular white sail canopies
    for (let i = 0; i < 4; i++) {
      const sx = i * (w / 3.8) - 10 + parallax * 0.5;
      const sw = w / 3.5;
      ctx.beginPath();
      ctx.moveTo(sx, standTopY + 16);
      ctx.lineTo(sx + sw * 0.45, standTopY - 14);
      ctx.lineTo(sx + sw, standTopY + 4);
      ctx.lineTo(sx + sw * 0.9, standTopY + 18);
      ctx.closePath();
      ctx.fillStyle = '#d8d2c3';
      ctx.fill();
      ctx.strokeStyle = '#1f2e3a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    drawFloodlightCone(ctx, 32, standTopY - 24, w * 0.38, standBaseY + 110, 62, lighting.pylonIntensity, isDusk);
    drawFloodlightCone(ctx, w - 32, standTopY - 24, w * 0.62, standBaseY + 110, 62, lighting.pylonIntensity, isDusk);
  } else if (stadium.id === 'HIMALAYAN_ARENA') {
    // Deliberately LOW open stands with Tibetan crimson gable roof accents so snow peaks shine!
    const lowStandY = standBaseY - 28;
    ctx.fillStyle = palette.standLower;
    ctx.fillRect(0, lowStandY, w, 28);
    drawCrowdDots(ctx, 0, lowStandY + 3, w, 18, palette.crowdColors, timeSec, crowdExcitement, lighting.nightFactor * 0.25, 3);
    // Low curved Tibetan roof eaves left & right
    for (const side of [0, 1]) {
      const rx = side === 0 ? 0 : w - w * 0.28;
      ctx.fillStyle = '#9b2c2c';
      ctx.fillRect(rx, lowStandY - 6, w * 0.28, 6);
      ctx.fillStyle = '#2c3e4c';
      ctx.fillRect(rx, lowStandY - 2, w * 0.28, 3);
    }
    drawFloodlightCone(ctx, 26, standTopY - 16, w * 0.42, standBaseY + 100, 56, lighting.pylonIntensity * 0.9, isDusk);
    drawFloodlightCone(ctx, w - 26, standTopY - 16, w * 0.58, standBaseY + 100, 56, lighting.pylonIntensity * 0.9, isDusk);
  } else if (stadium.id === 'WORLD_XI_DOME') {
    // Sleek metallic 2-tier bowl topped by iconic elliptical Halo LED Roof Ring (zero purple!)
    ctx.fillStyle = palette.standLower;
    ctx.fillRect(0, standTopY + 4, w, standBaseY - standTopY - 4);
    drawCrowdDots(ctx, 0, standTopY + 10, w, standBaseY - standTopY - 20, palette.crowdColors, timeSec, crowdExcitement, Math.max(0.35, lighting.nightFactor), 5);

    // Sweeping cantilevered Halo LED Roof Ring
    ctx.beginPath();
    ctx.moveTo(-20, standTopY + 14);
    ctx.quadraticCurveTo(w * 0.5, standTopY - 32, w + 20, standTopY + 14);
    ctx.lineTo(w + 20, standTopY - 14);
    ctx.lineTo(-20, standTopY - 14);
    ctx.closePath();
    ctx.fillStyle = '#111e28';
    ctx.fill();

    // Championship Gold + Chalk continuous halo LED strip
    ctx.beginPath();
    ctx.moveTo(-10, standTopY + 10);
    ctx.quadraticCurveTo(w * 0.5, standTopY - 26, w + 10, standTopY + 10);
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = '#f4f7f5';
    ctx.stroke();
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = '#e0a943';
    ctx.stroke();

    // Integrated symmetric halo light cones
    for (const fx of [0.16, 0.34, 0.66, 0.84]) {
      drawFloodlightCone(ctx, fx * w, standTopY - 2, w * 0.5, standBaseY + 110, 48, Math.max(0.18, lighting.pylonIntensity * 0.9), false);
    }
  } else {
    // MUMBAI_BOWL: Double-tier coastal stands + cantilevered canopy ribs + floodlight towers
    ctx.fillStyle = palette.standUpper;
    ctx.fillRect(0, standTopY, w, upperH);
    drawCrowdDots(ctx, 0, standTopY + 4, w, upperH - 4, palette.crowdColors, timeSec, crowdExcitement, lighting.nightFactor * 0.45, 3);
    // Cantilevered steel roof canopy
    ctx.fillStyle = '#2f4558';
    ctx.fillRect(0, standTopY - 8, w, 9);
    ctx.fillStyle = '#1d2d3d';
    for (let rx = 18; rx < w; rx += 38) {
      ctx.fillRect(rx + parallax * 0.4, standTopY - 8, 3, 18);
    }
    ctx.fillStyle = palette.standLower;
    ctx.fillRect(0, standTopY + upperH, w, lowerH);
    drawCrowdDots(ctx, 0, standTopY + upperH + 2, w, lowerH - 12, palette.crowdColors, timeSec, crowdExcitement, lighting.nightFactor * 0.4, 4);

    // Coastal floodlight towers
    for (const tx of [w * 0.10, w * 0.90]) {
      const topPy = Math.max(8, standTopY - 28);
      ctx.fillStyle = '#2f4558';
      ctx.fillRect(tx - 2.5, topPy, 5, standTopY - topPy + 2);
      ctx.fillStyle = lighting.pylonIntensity > 0.15 ? '#fffdf5' : '#4a5c68';
      ctx.fillRect(tx - 12, topPy - 4, 24, 9);
      drawFloodlightCone(ctx, tx, topPy + 2, w * 0.5, standBaseY + 120, 68, lighting.pylonIntensity, isDusk);
    }
  }

  // ── Animated LED Perimeter Ribbon with soft glow bleed ────────────────────
  const ribY = standBaseY - 10;
  ctx.fillStyle = palette.ledBase;
  ctx.fillRect(0, ribY, w, 10);
  const segW = 36;
  const speed = stadium.id === 'CHENNAI_FORTRESS' ? 50 + crowdExcitement * 86 : 28 + crowdExcitement * 64;
  const offset = (timeSec * speed) % (segW * 2);
  const ledAlpha = lighting.nightFactor > 0.35 ? 0.92 : 0.7;
  for (let rx = -segW * 2; rx < w + segW * 2; rx += segW) {
    const isA = Math.floor((rx + segW * 100) / segW) % 2 === 0;
    const ledCol = isA ? palette.ledAccentA : palette.ledAccentB;
    const lg = ctx.createLinearGradient(rx + offset, ribY, rx + offset + segW, ribY);
    lg.addColorStop(0, rgba(ledCol, 0.08));
    lg.addColorStop(0.5, rgba(ledCol, ledAlpha));
    lg.addColorStop(1, rgba(ledCol, 0.08));
    ctx.fillStyle = lg;
    ctx.fillRect(rx + offset, ribY + 2, segW - 2, 6);
  }
  // Soft turf bounce glow under LED board at dusk/night
  const bleedGrad = ctx.createLinearGradient(0, standBaseY, 0, standBaseY + 14);
  bleedGrad.addColorStop(0, rgba(palette.ledAccentA, 0.14 + lighting.nightFactor * 0.12));
  bleedGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bleedGrad;
  ctx.fillRect(0, standBaseY, w, 14);

  // Sight screen behind straight boundary
  const ssW = clamp(w * 0.28, 72, 118);
  const ssH = 22;
  ctx.fillStyle = palette.sightScreen;
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - ssW * 0.5, standBaseY - ssH + 2, ssW, ssH, [3, 3, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 247, 245, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle atmospheric coastal/dust haze band
  const hazeGrad = ctx.createLinearGradient(0, standTopY, 0, standBaseY + 26);
  hazeGrad.addColorStop(0, rgba(lighting.hazeColor, 0));
  hazeGrad.addColorStop(0.55, rgba(lighting.hazeColor, lighting.hazeAlpha));
  hazeGrad.addColorStop(1, rgba(lighting.hazeColor, 0));
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, standTopY, w, standBaseY - standTopY + 26);

  // ── Integrated Upper-Stand Jumbotron ──────────────────────────────────────
  const jumboW = clamp(w * 0.44, 136, 196);
  const jumboH = clamp(basis.height * 0.115, 42, 56);
  const jumboTop = clamp(standTopY * 0.30, 8, 22);
  drawJumbotron(
    ctx,
    w * 0.5,
    jumboTop,
    jumboW,
    jumboH,
    palette,
    opts.jumbotronHeadline,
    opts.jumbotronSubline,
    opts.jumbotronAccent,
    stadium.id
  );
}

/**
 * Renders an intact 3-stump cricket set with twin bails at world y (striker or bowler end).
 */
export function renderStumpSet(
  ctx: CanvasRenderingContext2D,
  basis: CameraBasis,
  yPos: number,
  teamAccent = '#153e75'
): void {
  const stumpXs = [-HALF_STUMP_WIDTH_M, 0, HALF_STUMP_WIDTH_M];
  const tops: ProjectedPoint[] = [];

  for (const sx of stumpXs) {
    const bot = projectPoint({ x: sx, y: yPos, z: 0 }, basis);
    const top = projectPoint({ x: sx, y: yPos, z: STUMP_HEIGHT_M }, basis);
    tops.push(top);
    if (!bot.visible || !top.visible) continue;

    const sw = Math.max(2.0, 0.044 * bot.scale);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bot.x, bot.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineWidth = sw + 1.0;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(10, 21, 28, 0.42)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(bot.x, bot.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineWidth = sw;
    ctx.strokeStyle = '#e8d8b0';
    ctx.stroke();

    // Subtle team base band
    ctx.beginPath();
    ctx.moveTo(bot.x, bot.y);
    ctx.lineTo(bot.x + (top.x - bot.x) * 0.18, bot.y + (top.y - bot.y) * 0.18);
    ctx.lineWidth = sw;
    ctx.strokeStyle = teamAccent;
    ctx.stroke();
    ctx.restore();
  }

  // Twin wooden bails bridging the tops
  if (tops.length === 3 && tops[0].visible && tops[2].visible) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tops[0].x, tops[0].y);
    ctx.lineTo(tops[2].x, tops[2].y);
    ctx.lineWidth = Math.max(1.8, 0.032 * tops[1].scale);
    ctx.strokeStyle = '#f4ead0';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tops[1].x, tops[1].y, Math.max(1.0, 0.02 * tops[1].scale), 0, Math.PI * 2);
    ctx.fillStyle = '#c93832';
    ctx.fill();
    ctx.restore();
  }
}

export function renderStadiumScene(ctx: CanvasRenderingContext2D, opts: StadiumRenderOptions): void {
  const { stadium, lighting, basis, roughPatches, dewActive, timeSec } = opts;
  const palette = STADIUM_PALETTES[stadium.id] ?? STADIUM_PALETTES.MUMBAI_BOWL;
  const w = basis.width;
  const h = basis.height;
  const horizonY = getHorizonScreenY(basis);
  const turfTopY = clamp(horizonY + h * 0.082, 58, h * 0.615);

  // ── 1. Outfield Turf Base with broadcast stadium spotlight vignette ───────
  const turfGrad = ctx.createLinearGradient(0, turfTopY, 0, h);
  turfGrad.addColorStop(0, mixHexColor(palette.turfDark, lighting.ambientTint, lighting.ambientAlpha * 0.5));
  turfGrad.addColorStop(0.42, palette.turfLight);
  turfGrad.addColorStop(1, mixHexColor(palette.turfDark, '#081812', 0.22));
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, turfTopY - 2, w, h - turfTopY + 4);

  const turfSpot = ctx.createRadialGradient(
    w * 0.5,
    turfTopY + (h - turfTopY) * 0.44,
    w * 0.08,
    w * 0.5,
    turfTopY + (h - turfTopY) * 0.48,
    Math.max(w, h) * 0.72
  );
  turfSpot.addColorStop(0, 'rgba(255, 250, 224, 0.14)');
  turfSpot.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  turfSpot.addColorStop(1, 'rgba(5, 16, 12, 0.36)');
  ctx.fillStyle = turfSpot;
  ctx.fillRect(0, turfTopY - 2, w, h - turfTopY + 4);

  // Soft perimeter AO shadow separating turf from stand base
  const topEdgeShadow = ctx.createLinearGradient(0, turfTopY - 2, 0, turfTopY + 18);
  topEdgeShadow.addColorStop(0, 'rgba(6, 14, 18, 0.38)');
  topEdgeShadow.addColorStop(1, 'rgba(6, 14, 18, 0)');
  ctx.fillStyle = topEdgeShadow;
  ctx.fillRect(0, turfTopY - 2, w, 20);

  // ── 2. Mowed Outfield Stripes / Rings / Checker Pattern ───────────────────
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, turfTopY, w, h - turfTopY);
  ctx.clip();

  const sq = stadium.squareBoundaryM;
  const st = stadium.straightBoundaryM;

  if (palette.mowStyle === 'CHECKER') {
    const step = 9.5;
    for (let x = -sq; x < sq; x += step) {
      for (let y = PITCH_CENTER_Y - st; y < PITCH_CENTER_Y + st; y += step) {
        if (((Math.floor(x / step) + Math.floor(y / step)) & 1) === 0) continue;
        const pts = [
          projectPoint({ x, y, z: 0 }, basis),
          projectPoint({ x: x + step, y, z: 0 }, basis),
          projectPoint({ x: x + step, y: y + step, z: 0 }, basis),
          projectPoint({ x, y: y + step, z: 0 }, basis),
        ];
        if (pts.some((p) => !p.visible)) continue;
        drawPoly(ctx, pts);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.fill();
      }
    }
  } else if (palette.mowStyle === 'BROADLOOM' || palette.mowStyle === 'DIAGONAL') {
    const stripeW = 5.4;
    for (let i = -8; i <= 8; i += 2) {
      const x0 = i * stripeW;
      const pts = [
        projectPoint({ x: x0, y: PITCH_CENTER_Y - st, z: 0 }, basis),
        projectPoint({ x: x0 + stripeW, y: PITCH_CENTER_Y - st, z: 0 }, basis),
        projectPoint({ x: x0 + stripeW, y: PITCH_CENTER_Y + st, z: 0 }, basis),
        projectPoint({ x: x0, y: PITCH_CENTER_Y + st, z: 0 }, basis),
      ];
      if (pts.every((p) => p.visible)) {
        drawPoly(ctx, pts);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fill();
      }
    }
  } else {
    // Concentric rings mowed across oval bowl
    for (let r = sq; r >= 12; r -= 10) {
      const ry = r * (st / sq);
      const poly = projectGroundEllipsePoly(0, PITCH_CENTER_Y, r, ry, basis, 36, 0);
      if (poly.every((p) => p.visible)) {
        drawPoly(ctx, poly);
        ctx.fillStyle =
          Math.floor(r / 10) % 2 === 0
            ? rgba(palette.turfLight, 0.25)
            : rgba(palette.turfDark, 0.25);
        ctx.fill();
      }
    }
  }

  // ── 3. Boundary Rope & Advertising Cushion Ring ───────────────────────────
  const ropePoly = projectGroundEllipsePoly(0, PITCH_CENTER_Y, sq, st, basis, 56, 0.02);
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= ropePoly.length; i++) {
    const p = ropePoly[i % ropePoly.length];
    if (!p.visible) {
      started = false;
      continue;
    }
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = 'rgba(244, 247, 245, 0.76)';
  ctx.stroke();

  // ── 4. 30-Yard ICC Capsule Circle (Dashed Chalk) ──────────────────────────
  const circlePts: ProjectedPoint[] = [];
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI; // Top semicircle around bowler stumps
    circlePts.push(
      projectPoint(
        { x: Math.cos(a) * INNER_CIRCLE_RADIUS_M, y: BOWLER_STUMPS_Y + Math.sin(a) * INNER_CIRCLE_RADIUS_M, z: 0.01 },
        basis
      )
    );
  }
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI + (i / 18) * Math.PI; // Bottom semicircle around striker stumps
    circlePts.push(
      projectPoint(
        { x: Math.cos(a) * INNER_CIRCLE_RADIUS_M, y: STRIKER_STUMPS_Y + Math.sin(a) * INNER_CIRCLE_RADIUS_M, z: 0.01 },
        basis
      )
    );
  }
  ctx.save();
  ctx.beginPath();
  let cStart = false;
  for (const pt of circlePts) {
    if (!pt.visible) {
      cStart = false;
      continue;
    }
    if (!cStart) {
      ctx.moveTo(pt.x, pt.y);
      cStart = true;
    } else {
      ctx.lineTo(pt.x, pt.y);
    }
  }
  ctx.closePath();
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(244, 247, 245, 0.72)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Subtle 15-yard close catching circle around striker middle stump
  const closePoly = projectGroundEllipsePoly(0, STRIKER_STUMPS_Y, CLOSE_CATCH_RADIUS_M, CLOSE_CATCH_RADIUS_M, basis, 32, 0.01);
  if (closePoly.filter((p) => p.visible).length > 16) {
    ctx.save();
    ctx.beginPath();
    let clStart = false;
    for (const pt of closePoly) {
      if (!pt.visible) {
        clStart = false;
        continue;
      }
      if (!clStart) {
        ctx.moveTo(pt.x, pt.y);
        clStart = true;
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    }
    ctx.setLineDash([2, 6]);
    ctx.lineWidth = 1.0;
    ctx.strokeStyle = 'rgba(244, 247, 245, 0.28)';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // ── 5. 22-Yard Pitch Clay Strip & Crisp Creases ───────────────────────────
  const halfPitchW = 1.524;
  const pFL = projectPoint({ x: -halfPitchW, y: BOWLER_STUMPS_Y + 1.2, z: 0 }, basis);
  const pFR = projectPoint({ x: halfPitchW, y: BOWLER_STUMPS_Y + 1.2, z: 0 }, basis);
  const pBR = projectPoint({ x: halfPitchW, y: STRIKER_STUMPS_Y - 1.2, z: 0 }, basis);
  const pBL = projectPoint({ x: -halfPitchW, y: STRIKER_STUMPS_Y - 1.2, z: 0 }, basis);

  if (pBL.visible && pBR.visible && pFR.visible && pFL.visible) {
    drawPoly(ctx, [pFL, pFR, pBR, pBL]);
    const pitchGrad = ctx.createLinearGradient(0, pFL.y, 0, pBL.y);
    pitchGrad.addColorStop(0, palette.pitchBot);
    pitchGrad.addColorStop(0.5, palette.pitchTop);
    pitchGrad.addColorStop(1, palette.pitchBot);
    ctx.fillStyle = pitchGrad;
    ctx.fill();

    // Subtle hairline cracks on sun-baked Chennai clay
    if (stadium.id === 'CHENNAI_FORTRESS') {
      ctx.strokeStyle = 'rgba(110, 78, 46, 0.35)';
      ctx.lineWidth = 0.85;
      for (const cy of [2.4, 4.8, 7.6, 12.2]) {
        const a = projectPoint({ x: -0.9, y: cy, z: 0.005 }, basis);
        const b = projectPoint({ x: 0.7, y: cy + 0.35, z: 0.005 }, basis);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Popping, bowling & return creases (crisp Chalk White)
    const drawLine = (x1: number, y1: number, x2: number, y2: number, lw = 1.6): void => {
      const a = projectPoint({ x: x1, y: y1, z: 0.008 }, basis);
      const b = projectPoint({ x: x2, y: y2, z: 0.008 }, basis);
      if (!a.visible || !b.visible) return;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineWidth = lw;
      ctx.strokeStyle = 'rgba(244, 247, 245, 0.9)';
      ctx.stroke();
    };

    // Striker end creases
    drawLine(-1.82, STRIKER_POPPING_CREASE_Y, 1.82, STRIKER_POPPING_CREASE_Y, 1.8);
    drawLine(-1.32, STRIKER_STUMPS_Y, 1.32, STRIKER_STUMPS_Y, 1.4);
    drawLine(-1.32, STRIKER_STUMPS_Y - 1.22, -1.32, STRIKER_POPPING_CREASE_Y, 1.3);
    drawLine(1.32, STRIKER_STUMPS_Y - 1.22, 1.32, STRIKER_POPPING_CREASE_Y, 1.3);

    // Bowler end creases
    drawLine(-1.82, BOWLER_POPPING_CREASE_Y, 1.82, BOWLER_POPPING_CREASE_Y, 1.6);
    drawLine(-1.32, BOWLER_STUMPS_Y, 1.32, BOWLER_STUMPS_Y, 1.3);
    drawLine(-1.32, BOWLER_STUMPS_Y + 1.22, -1.32, BOWLER_POPPING_CREASE_Y, 1.2);
    drawLine(1.32, BOWLER_STUMPS_Y + 1.22, 1.32, BOWLER_POPPING_CREASE_Y, 1.2);
  }

  // ── 6. Progressive Darkened Rough Footmark Patches ────────────────────────
  for (const patch of roughPatches) {
    const poly = projectGroundEllipsePoly(patch.x, patch.y, patch.radiusM, patch.radiusM * 1.45, basis, 16, 0.008);
    if (!poly.every((p) => p.visible)) continue;
    drawPoly(ctx, poly);
    const alpha = clamp(patch.wear * (stadium.id === 'CHENNAI_FORTRESS' ? 0.78 : 0.56), 0.16, 0.82);
    ctx.fillStyle = rgba(palette.roughColor, alpha);
    ctx.fill();
  }

  // ── 7. Dew Factor Specular Sheen Streaks (Innings 2 Night / Dynamic) ──────
  if (dewActive) {
    const shift = Math.sin(timeSec * 0.4) * 18;
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const gx = (i * w) / 3.4 - 40 + shift * (i % 2 === 0 ? 1 : -0.7);
      const grad = ctx.createLinearGradient(gx, turfTopY, gx + 120, h);
      grad.addColorStop(0, 'rgba(220, 240, 255, 0)');
      grad.addColorStop(0.5, 'rgba(220, 240, 255, 0.075)');
      grad.addColorStop(1, 'rgba(220, 240, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(gx, turfTopY);
      ctx.lineTo(gx + 54, turfTopY);
      ctx.lineTo(gx + 150, h);
      ctx.lineTo(gx + 86, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Global lighting ambient tint over turf
  ctx.fillStyle = rgba(lighting.ambientTint, lighting.ambientAlpha);
  ctx.fillRect(0, turfTopY, w, h - turfTopY);

  ctx.restore();

  // ── 8. Far Horizon Architecture, Sky, Floodlights, Crowd & Jumbotron ──────
  renderStadiumArchitecture(ctx, opts, palette, horizonY);
}
