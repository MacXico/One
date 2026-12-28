import type { BatTierId, Vec3 } from '@pitchcraft/engine';
import {
  clamp,
  mixHexColor,
  projectGroundEllipse,
  projectPoint,
  rgba,
  type CameraBasis,
  type ProjectedPoint,
} from './projection';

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
] as const;

export type JointName = (typeof JOINT_NAMES)[number] | 'batGrip' | 'batTip';
export type RigPose = Record<JointName, Vec3>;

export type RigRole = 'BATTER' | 'BOWLER' | 'FIELDER' | 'KEEPER' | 'UMPIRE';

export interface RigAppearance {
  role: RigRole;
  kitPrimary: string;
  kitAccent: string;
  trousersColor: string;
  helmetColor?: string;
  skinToneHex: string;
  jerseyNumber?: number;
  heightScale?: number; // ~0.96..1.04
  hasHelmet?: boolean;
  hasPads?: boolean;
  hasGloves?: boolean;
  hasHeadband?: boolean;
  hasCap?: boolean;
  showBat?: boolean;
  batTierId?: BatTierId;
  batLevel?: number; // 1..10
  padDustLevel?: number; // 0..1
  holdingBall?: boolean;
  ballColor?: string;
  labelShort?: string;
  /** True when the batter/bowler pose is mirrored for LHB/left-arm */
  isMirrored?: boolean;
  /** True when facing away from camera so jersey number sits prominently on back */
  showBackNumber?: boolean;
}

export interface RigLighting {
  shadowDx: number;
  shadowDy: number;
  shadowAlpha: number;
  shadowColor: string;
  rimColor: string;
  rimAlpha: number;
  ambientDarkness: number; // 0 = bright day, 0.34 = night
}

interface BatFinishStyle {
  woodFace: string;
  edgeBevel: string;
  emblemPrimary: string;
  emblemSecondary: string;
  gripBase: string;
  gripLv5A: string;
  gripLv5B: string;
  trailLv10: string;
  grainLines: boolean;
  carbonBack: boolean;
}

export const BAT_FINISHES: Record<BatTierId, BatFinishStyle> = {
  KASHMIR_WILLOW: {
    woodFace: '#c9a26b',
    edgeBevel: '#a8804a',
    emblemPrimary: '#1a303f',
    emblemSecondary: '#c9a26b',
    gripBase: '#1a2832',
    gripLv5A: '#c93832',
    gripLv5B: '#0a151c',
    trailLv10: '#f4f7f5',
    grainLines: false,
    carbonBack: false,
  },
  ENGLISH_WILLOW: {
    woodFace: '#e5cfa3',
    edgeBevel: '#c8ad7c',
    emblemPrimary: '#153e75',
    emblemSecondary: '#c93832',
    gripBase: '#1a2832',
    gripLv5A: '#1d6f42',
    gripLv5B: '#f4f7f5',
    trailLv10: '#f7f3e3',
    grainLines: true,
    carbonBack: false,
  },
  PRO_GRADE_1: {
    woodFace: '#f0e1be',
    edgeBevel: '#d8c598',
    emblemPrimary: '#1d6f42',
    emblemSecondary: '#e0a943',
    gripBase: '#153e75',
    gripLv5A: '#e0a943',
    gripLv5B: '#153e75',
    trailLv10: '#22b561',
    grainLines: true,
    carbonBack: false,
  },
  CARBON_CORE: {
    woodFace: '#e6d6b5',
    edgeBevel: '#38bdf8',
    emblemPrimary: '#0a151c',
    emblemSecondary: '#38bdf8',
    gripBase: '#1a2832',
    gripLv5A: '#0a151c',
    gripLv5B: '#38bdf8',
    trailLv10: '#38bdf8',
    grainLines: false,
    carbonBack: true,
  },
  LEGEND_MASTER: {
    woodFace: '#f6ecd4',
    edgeBevel: '#e0a943',
    emblemPrimary: '#0a151c',
    emblemSecondary: '#f2c96b',
    gripBase: '#1f2933',
    gripLv5A: '#e0a943',
    gripLv5B: '#f4f7f5',
    trailLv10: '#f5b942',
    grainLines: true,
    carbonBack: false,
  },
};

export function getBatTrailColor(tierId: BatTierId = 'KASHMIR_WILLOW', level = 1): string {
  const finish = BAT_FINISHES[tierId] ?? BAT_FINISHES.KASHMIR_WILLOW;
  return level >= 10 ? finish.trailLv10 : '#f4f7f5';
}

export function transformPoseToWorld(
  pose: RigPose,
  worldOrigin: Vec3,
  facingRad: number,
  heightScale = 1
): RigPose {
  const c = Math.cos(facingRad);
  const s = Math.sin(facingRad);
  const hs = clamp(heightScale, 0.88, 1.12);
  const out = {} as RigPose;

  for (const key of Object.keys(pose) as JointName[]) {
    const p = pose[key];
    const lx = p.x * hs;
    const ly = p.y * hs;
    const lz = p.z * hs;
    out[key] = {
      x: worldOrigin.x + lx * c - ly * s,
      y: worldOrigin.y + lx * s + ly * c,
      z: worldOrigin.z + lz,
    };
  }
  return out;
}

interface DrawItem {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

/** Draw an anatomical tapered limb segment with subtle directional shading & edge outline */
function drawTaperedLimb(
  ctx: CanvasRenderingContext2D,
  a: ProjectedPoint,
  b: ProjectedPoint,
  wStartPx: number,
  wEndPx: number,
  fill: string,
  shadeFill: string,
  outlineColor: string,
  rimHighlight?: string
): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const r1 = Math.max(0.9, wStartPx * 0.5);
  const r2 = Math.max(0.75, wEndPx * 0.5);

  if (len < 0.8) {
    ctx.beginPath();
    ctx.ellipse(a.x, a.y, r1, r1, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = Math.max(0.6, Math.min(1.4, r1 * 0.22));
    ctx.strokeStyle = outlineColor;
    ctx.stroke();
    return;
  }

  const nx = -dy / len;
  const ny = dx / len;
  const baseAngle = Math.atan2(dy, dx);

  // Outer filled tapered body with smooth rounded end caps
  ctx.beginPath();
  ctx.moveTo(a.x + nx * r1, a.y + ny * r1);
  ctx.lineTo(b.x + nx * r2, b.y + ny * r2);
  ctx.arc(b.x, b.y, r2, baseAngle + Math.PI * 0.5, baseAngle - Math.PI * 0.5, true);
  ctx.lineTo(a.x - nx * r1, a.y - ny * r1);
  ctx.arc(a.x, a.y, r1, baseAngle - Math.PI * 0.5, baseAngle + Math.PI * 0.5, true);
  ctx.closePath();

  const grad = ctx.createLinearGradient(
    a.x + nx * r1,
    a.y + ny * r1,
    a.x - nx * r1,
    a.y - ny * r1
  );
  grad.addColorStop(0, fill);
  grad.addColorStop(0.58, fill);
  grad.addColorStop(1, shadeFill);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = Math.max(0.55, Math.min(1.3, (r1 + r2) * 0.14));
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  if (rimHighlight && r1 >= 2.2) {
    ctx.beginPath();
    ctx.moveTo(a.x + nx * r1 * 0.72, a.y + ny * r1 * 0.72);
    ctx.lineTo(b.x + nx * r2 * 0.72, b.y + ny * r2 * 0.72);
    ctx.lineWidth = Math.max(0.6, r1 * 0.22);
    ctx.strokeStyle = rimHighlight;
    ctx.stroke();
  }
}

function drawBoot(
  ctx: CanvasRenderingContext2D,
  ankle: ProjectedPoint,
  toeDirX: number,
  toeDirY: number,
  scale: number,
  kitAccent: string,
  outlineColor: string
): void {
  const footLen = Math.max(3.2, 0.24 * scale);
  const footW = Math.max(1.8, 0.095 * scale);
  const tx = toeDirX * footLen;
  const ty = toeDirY * footLen * 0.45 + 0.025 * scale;
  const px = ankle.x + tx;
  const py = ankle.y + ty;

  const ang = Math.atan2(py - ankle.y, px - ankle.x);
  const nx = -Math.sin(ang);
  const ny = Math.cos(ang);

  ctx.beginPath();
  ctx.moveTo(ankle.x - nx * footW * 0.55, ankle.y - ny * footW * 0.55);
  ctx.lineTo(px - nx * footW * 0.42, py - ny * footW * 0.42);
  ctx.arc(px, py, footW * 0.42, ang - Math.PI * 0.5, ang + Math.PI * 0.5, false);
  ctx.lineTo(ankle.x + nx * footW * 0.55, ankle.y + ny * footW * 0.55);
  ctx.closePath();
  ctx.fillStyle = '#f2f5f3';
  ctx.fill();
  ctx.lineWidth = Math.max(0.55, scale * 0.012);
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  // Sole accent & heel counter
  ctx.beginPath();
  ctx.moveTo(ankle.x + nx * footW * 0.35, ankle.y + ny * footW * 0.35);
  ctx.lineTo(px + nx * footW * 0.3, py + ny * footW * 0.3);
  ctx.lineWidth = Math.max(0.7, footW * 0.26);
  ctx.strokeStyle = kitAccent;
  ctx.stroke();
}

function drawBattingPad(
  ctx: CanvasRenderingContext2D,
  knee: ProjectedPoint,
  ankle: ProjectedPoint,
  scale: number,
  strapColor: string,
  dustLevel: number,
  outlineColor: string
): void {
  const dx = ankle.x - knee.x;
  const dy = ankle.y - knee.y;
  const len = Math.hypot(dx, dy);
  if (len < 1.2) return;

  const nx = -dy / len;
  const ny = dx / len;
  const topW = Math.max(3.6, 0.165 * scale);
  const botW = Math.max(2.9, 0.132 * scale);

  // Rear buckle straps (2 horizontal bands peeking behind pad)
  for (const frac of [0.34, 0.72]) {
    const sx = knee.x + dx * frac;
    const sy = knee.y + dy * frac;
    const sw = topW * (1 - frac * 0.18) * 0.56;
    ctx.beginPath();
    ctx.moveTo(sx - nx * sw, sy - ny * sw);
    ctx.lineTo(sx + nx * sw, sy + ny * sw);
    ctx.lineWidth = Math.max(0.9, scale * 0.022);
    ctx.strokeStyle = strapColor;
    ctx.stroke();
  }

  // Main shell polygon
  const shellGrad = ctx.createLinearGradient(
    knee.x - nx * topW * 0.5,
    knee.y - ny * topW * 0.5,
    knee.x + nx * topW * 0.5,
    knee.y + ny * topW * 0.5
  );
  shellGrad.addColorStop(0, '#cfd8d6');
  shellGrad.addColorStop(0.28, '#f3f6f4');
  shellGrad.addColorStop(0.72, '#eef1ee');
  shellGrad.addColorStop(1, '#b8c2c0');

  ctx.beginPath();
  ctx.moveTo(knee.x - nx * topW * 0.5, knee.y - ny * topW * 0.5 - Math.max(1.2, 0.04 * scale));
  ctx.quadraticCurveTo(
    knee.x,
    knee.y - Math.max(2.4, 0.08 * scale),
    knee.x + nx * topW * 0.5,
    knee.y + ny * topW * 0.5 - Math.max(1.2, 0.04 * scale)
  );
  ctx.lineTo(ankle.x + nx * botW * 0.5, ankle.y + ny * botW * 0.5);
  ctx.lineTo(ankle.x - nx * botW * 0.5, ankle.y - ny * botW * 0.5);
  ctx.closePath();
  ctx.fillStyle = shellGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(0.65, scale * 0.014);
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  // 3 vertical fluted cane ribs
  if (topW >= 5) {
    ctx.lineWidth = Math.max(0.5, scale * 0.01);
    ctx.strokeStyle = 'rgba(130, 148, 152, 0.58)';
    for (const rib of [-0.18, 0.18]) {
      ctx.beginPath();
      ctx.moveTo(knee.x + nx * topW * rib, knee.y + ny * topW * rib + len * 0.16);
      ctx.lineTo(ankle.x + nx * botW * rib, ankle.y + ny * botW * rib - len * 0.05);
      ctx.stroke();
    }
  }

  // 3-segment rounded knee roll bolster
  const rollY = knee.y + dy * 0.06;
  const rollX = knee.x + dx * 0.06;
  const rollH = Math.max(1.2, topW * 0.24);
  ctx.fillStyle = '#f8faf9';
  ctx.strokeStyle = 'rgba(110, 128, 134, 0.65)';
  ctx.lineWidth = Math.max(0.5, scale * 0.01);
  for (let i = -1; i <= 1; i++) {
    const segOffset = i * topW * 0.28;
    const rx = rollX + nx * segOffset;
    const ry = rollY + ny * segOffset;
    ctx.beginPath();
    ctx.ellipse(rx, ry, Math.max(0.9, topW * 0.145), rollH * 0.55, Math.atan2(ny, nx), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle accumulated clay dust on lower shell
  if (dustLevel > 0.05 && len > 4) {
    const dustAlpha = clamp(dustLevel * 0.42, 0, 0.42);
    ctx.beginPath();
    ctx.moveTo(knee.x + dx * 0.68 - nx * botW * 0.48, knee.y + dy * 0.68 - ny * botW * 0.48);
    ctx.lineTo(knee.x + dx * 0.68 + nx * botW * 0.48, knee.y + dy * 0.68 + ny * botW * 0.48);
    ctx.lineTo(ankle.x + nx * botW * 0.48, ankle.y + ny * botW * 0.48);
    ctx.lineTo(ankle.x - nx * botW * 0.48, ankle.y - ny * botW * 0.48);
    ctx.closePath();
    ctx.fillStyle = `rgba(168, 128, 84, ${dustAlpha.toFixed(3)})`;
    ctx.fill();
  }
}

function drawGlove(
  ctx: CanvasRenderingContext2D,
  wrist: ProjectedPoint,
  elbow: ProjectedPoint,
  scale: number,
  mode: 'BATTER' | 'KEEPER' | 'SKIN',
  skinColor: string,
  teamColor: string,
  outlineColor: string
): void {
  const dx = wrist.x - elbow.x;
  const dy = wrist.y - elbow.y;
  const ang = Math.atan2(dy, dx);
  const handLen = Math.max(2.0, (mode === 'KEEPER' ? 0.125 : 0.095) * scale);
  const handW = Math.max(1.8, (mode === 'KEEPER' ? 0.105 : 0.072) * scale);

  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(ang);

  if (mode === 'KEEPER') {
    // High-visibility webbed wicketkeeping gloves
    ctx.beginPath();
    ctx.roundRect(-handLen * 0.15, -handW * 0.55, handLen, handW * 1.1, handW * 0.32);
    ctx.fillStyle = '#e2f4f0';
    ctx.fill();
    ctx.lineWidth = Math.max(0.6, scale * 0.012);
    ctx.strokeStyle = outlineColor;
    ctx.stroke();

    // Amber catching palm web
    ctx.fillStyle = '#f5b942';
    ctx.fillRect(handLen * 0.12, -handW * 0.34, handLen * 0.58, handW * 0.68);
  } else if (mode === 'BATTER') {
    // Multi-block padded batting glove + team cuff
    ctx.beginPath();
    ctx.roundRect(-handLen * 0.15, -handW * 0.5, handLen, handW, handW * 0.25);
    ctx.fillStyle = '#f4f7f5';
    ctx.fill();
    ctx.lineWidth = Math.max(0.55, scale * 0.012);
    ctx.strokeStyle = outlineColor;
    ctx.stroke();

    // Wrist cuff & finger flex gutters
    ctx.fillStyle = teamColor;
    ctx.fillRect(-handLen * 0.15, -handW * 0.48, handLen * 0.26, handW * 0.96);
    if (handW >= 3.2) {
      ctx.strokeStyle = '#1a2832';
      ctx.lineWidth = Math.max(0.45, scale * 0.008);
      ctx.beginPath();
      ctx.moveTo(handLen * 0.42, -handW * 0.48);
      ctx.lineTo(handLen * 0.42, handW * 0.48);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(handLen * 0.3, 0, handLen * 0.48, handW * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = skinColor;
    ctx.fill();
    ctx.lineWidth = Math.max(0.5, scale * 0.01);
    ctx.strokeStyle = outlineColor;
    ctx.stroke();
  }

  ctx.restore();
}

function drawTorso(
  ctx: CanvasRenderingContext2D,
  pelvis: ProjectedPoint,
  spine: ProjectedPoint,
  chest: ProjectedPoint,
  lShoulder: ProjectedPoint,
  rShoulder: ProjectedPoint,
  lHip: ProjectedPoint,
  rHip: ProjectedPoint,
  scale: number,
  appearance: RigAppearance,
  outlineColor: string
): void {
  const sDx = rShoulder.x - lShoulder.x;
  const sDy = rShoulder.y - lShoulder.y;
  const sDist = Math.hypot(sDx, sDy);
  const minShoulderW = 0.27 * scale;
  const minHipW = 0.21 * scale;

  let sl = lShoulder;
  let sr = rShoulder;
  if (sDist < minShoulderW) {
    // Side-on stance depth thickness so athlete never collapses into a thin line!
    const half = minShoulderW * 0.5;
    sl = { ...chest, x: chest.x - half };
    sr = { ...chest, x: chest.x + half };
  }

  const hDx = rHip.x - lHip.x;
  const hDy = rHip.y - lHip.y;
  const hDist = Math.hypot(hDx, hDy);
  let hl = lHip;
  let hr = rHip;
  if (hDist < minHipW) {
    const half = minHipW * 0.5;
    hl = { ...pelvis, x: pelvis.x - half };
    hr = { ...pelvis, x: pelvis.x + half };
  }

  // Slight outward expansion for athletic V-taper silhouette
  const expand = 1.14;
  const sxL = chest.x + (sl.x - chest.x) * expand;
  const syL = chest.y + (sl.y - chest.y) * expand - Math.max(0.6, 0.025 * scale);
  const sxR = chest.x + (sr.x - chest.x) * expand;
  const syR = chest.y + (sr.y - chest.y) * expand - Math.max(0.6, 0.025 * scale);
  const hxL = pelvis.x + (hl.x - pelvis.x) * 1.12;
  const hyL = pelvis.y + (hl.y - pelvis.y) * 1.12 + Math.max(0.5, 0.02 * scale);
  const hxR = pelvis.x + (hr.x - pelvis.x) * 1.12;
  const hyR = pelvis.y + (hr.y - pelvis.y) * 1.12 + Math.max(0.5, 0.02 * scale);

  const primary = appearance.role === 'UMPIRE' ? '#1c2630' : appearance.kitPrimary;
  const accent = appearance.role === 'UMPIRE' ? '#e0a943' : appearance.kitAccent;
  const shade = mixHexColor(primary, '#060d12', 0.34);

  const torsoGrad = ctx.createLinearGradient(sxL, syL, sxR, syR);
  torsoGrad.addColorStop(0, mixHexColor(primary, '#ffffff', 0.14));
  torsoGrad.addColorStop(0.52, primary);
  torsoGrad.addColorStop(1, shade);

  ctx.beginPath();
  ctx.moveTo(sxL, syL);
  ctx.lineTo(sxR, syR);
  ctx.lineTo(hxR, hyR);
  ctx.lineTo(hxL, hyL);
  ctx.closePath();
  ctx.fillStyle = torsoGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(0.7, scale * 0.015);
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  if (appearance.role !== 'UMPIRE') {
    // Athletic V-chevron jersey accent stripe across chest
    ctx.beginPath();
    ctx.moveTo(sxL + (sxR - sxL) * 0.12, syL + (hyL - syL) * 0.24);
    ctx.lineTo(spine.x, spine.y - (spine.y - chest.y) * 0.12);
    ctx.lineTo(sxR - (sxR - sxL) * 0.12, syR + (hyR - syR) * 0.24);
    ctx.lineWidth = Math.max(1.0, scale * 0.036);
    ctx.strokeStyle = rgba(accent, 0.92);
    ctx.stroke();

    // Subtle jersey number when big enough to read crisply
    if (appearance.jerseyNumber !== undefined && scale >= 24) {
      const numSize = clamp(scale * 0.17, 6, 15);
      ctx.save();
      ctx.font = `700 ${numSize.toFixed(1)}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba('#f4f7f5', appearance.showBackNumber ? 0.9 : 0.72);
      ctx.fillText(String(appearance.jerseyNumber), (chest.x + spine.x) * 0.5, chest.y + (spine.y - chest.y) * 0.32);
      ctx.restore();
    }
  } else {
    // Umpire crisp collar lapels & subtle gold piping
    ctx.beginPath();
    ctx.moveTo(sxL + (sxR - sxL) * 0.42, syL);
    ctx.lineTo(chest.x, chest.y + scale * 0.09);
    ctx.lineTo(sxR - (sxR - sxL) * 0.42, syR);
    ctx.lineWidth = Math.max(0.8, scale * 0.02);
    ctx.strokeStyle = '#e0a943';
    ctx.stroke();
  }

  // Waist trouser belt band
  ctx.beginPath();
  ctx.moveTo(hxL, hyL);
  ctx.lineTo(hxR, hyR);
  ctx.lineWidth = Math.max(1.0, scale * 0.032);
  ctx.strokeStyle = mixHexColor(appearance.trousersColor, '#060d12', 0.25);
  ctx.stroke();

  // Collar ring
  ctx.beginPath();
  ctx.ellipse(chest.x, chest.y - scale * 0.02, Math.max(2, 0.08 * scale), Math.max(1, 0.032 * scale), 0, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
}

function drawHead(
  ctx: CanvasRenderingContext2D,
  neck: ProjectedPoint,
  head: ProjectedPoint,
  scale: number,
  appearance: RigAppearance,
  lighting: RigLighting,
  outlineColor: string
): void {
  const isHelmeted = Boolean(appearance.hasHelmet);
  const headRadius = Math.max(2.6, (isHelmeted ? 0.125 : 0.105) * scale);

  // Subtle tapered neck stem
  drawTaperedLimb(
    ctx,
    neck,
    head,
    0.095 * scale,
    0.082 * scale,
    appearance.skinToneHex,
    mixHexColor(appearance.skinToneHex, '#2b180e', 0.3),
    outlineColor
  );

  // Head base skin sphere (shaded for 3D cranial form)
  const skinGrad = ctx.createRadialGradient(
    head.x - headRadius * 0.32,
    head.y - headRadius * 0.32,
    headRadius * 0.15,
    head.x,
    head.y,
    headRadius
  );
  skinGrad.addColorStop(0, mixHexColor(appearance.skinToneHex, '#ffffff', 0.16));
  skinGrad.addColorStop(0.65, appearance.skinToneHex);
  skinGrad.addColorStop(1, mixHexColor(appearance.skinToneHex, '#1c100a', 0.38));

  ctx.beginPath();
  ctx.ellipse(head.x, head.y, headRadius * 0.88, headRadius, 0, 0, Math.PI * 2);
  ctx.fillStyle = skinGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(0.55, scale * 0.012);
  ctx.strokeStyle = outlineColor;
  ctx.stroke();

  if (appearance.role === 'UMPIRE') {
    // Wide-brim white sun hat (+4px optical shadow brim)
    const brimRx = headRadius * 1.95;
    const brimRy = headRadius * 0.52;
    ctx.beginPath();
    ctx.ellipse(head.x, head.y - headRadius * 0.34, brimRx, brimRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f4f7f5';
    ctx.fill();
    ctx.strokeStyle = '#9db0ba';
    ctx.lineWidth = Math.max(0.6, scale * 0.012);
    ctx.stroke();

    // Crown dome
    ctx.beginPath();
    ctx.ellipse(head.x, head.y - headRadius * 0.58, headRadius * 0.92, headRadius * 0.56, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#f8faf9';
    ctx.fill();
    ctx.stroke();
    // Hat ribbon
    ctx.beginPath();
    ctx.moveTo(head.x - headRadius * 0.88, head.y - headRadius * 0.5);
    ctx.lineTo(head.x + headRadius * 0.88, head.y - headRadius * 0.5);
    ctx.lineWidth = Math.max(0.8, scale * 0.02);
    ctx.strokeStyle = '#1c2630';
    ctx.stroke();
    return;
  }

  if (isHelmeted) {
    const hCol = appearance.helmetColor ?? mixHexColor(appearance.kitPrimary, '#060d12', 0.25);
    const lookDir = appearance.isMirrored ? -1 : 1;

    // Rounded matte dome shell
    const hGrad = ctx.createRadialGradient(
      head.x - headRadius * 0.3,
      head.y - headRadius * 0.45,
      headRadius * 0.1,
      head.x,
      head.y - headRadius * 0.1,
      headRadius * 1.15
    );
    hGrad.addColorStop(0, mixHexColor(hCol, '#ffffff', 0.22));
    hGrad.addColorStop(0.55, hCol);
    hGrad.addColorStop(1, mixHexColor(hCol, '#060d12', 0.45));

    ctx.beginPath();
    ctx.arc(head.x, head.y - headRadius * 0.12, headRadius * 1.02, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(head.x + headRadius * 0.95, head.y + headRadius * 0.26);
    ctx.quadraticCurveTo(head.x, head.y + headRadius * 0.02, head.x - headRadius * 0.95, head.y + headRadius * 0.26);
    ctx.closePath();
    ctx.fillStyle = hGrad;
    ctx.fill();
    ctx.lineWidth = Math.max(0.65, scale * 0.013);
    ctx.strokeStyle = outlineColor;
    ctx.stroke();

    // Contoured front visor peak + brow shadow
    ctx.beginPath();
    ctx.ellipse(
      head.x + lookDir * headRadius * 0.18,
      head.y - headRadius * 0.18,
      headRadius * 1.08,
      headRadius * 0.25,
      lookDir * 0.08,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = mixHexColor(hCol, '#060d12', 0.48);
    ctx.fill();

    // Metallic face grille: 3 horizontal + 1 vertical nose-guard bar
    if (headRadius >= 3.2) {
      const gx = head.x + lookDir * headRadius * 0.14;
      const gy = head.y + headRadius * 0.36;
      const gw = headRadius * 0.85;
      ctx.strokeStyle = '#cfd8dc';
      ctx.lineWidth = Math.max(0.55, headRadius * 0.11);

      for (const bar of [-0.22, 0.06, 0.34]) {
        ctx.beginPath();
        ctx.moveTo(gx - gw * 0.72, gy + headRadius * bar);
        ctx.quadraticCurveTo(gx, gy + headRadius * (bar + 0.16), gx + gw * 0.72, gy + headRadius * bar);
        ctx.stroke();
      }
      // Vertical nose guard
      ctx.beginPath();
      ctx.moveTo(gx, gy - headRadius * 0.35);
      ctx.lineTo(gx, gy + headRadius * 0.56);
      ctx.stroke();

      // Floodlight metallic specular glint
      ctx.fillStyle = rgba(lighting.rimColor, 0.88);
      ctx.beginPath();
      ctx.arc(gx - lookDir * headRadius * 0.18, gy - headRadius * 0.02, Math.max(0.55, headRadius * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Hair cap / athletic crown
  ctx.beginPath();
  ctx.arc(head.x, head.y - headRadius * 0.14, headRadius * 0.92, Math.PI * 1.0, Math.PI * 2.0);
  ctx.fillStyle = '#1b1613';
  ctx.fill();

  if (appearance.hasHeadband) {
    ctx.beginPath();
    ctx.moveTo(head.x - headRadius * 0.86, head.y - headRadius * 0.25);
    ctx.lineTo(head.x + headRadius * 0.86, head.y - headRadius * 0.25);
    ctx.lineWidth = Math.max(1.0, headRadius * 0.26);
    ctx.strokeStyle = appearance.kitAccent;
    ctx.stroke();
  } else if (appearance.hasCap) {
    ctx.beginPath();
    ctx.arc(head.x, head.y - headRadius * 0.18, headRadius * 0.96, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fillStyle = appearance.kitPrimary;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(head.x, head.y - headRadius * 0.14, headRadius * 1.1, headRadius * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = mixHexColor(appearance.kitPrimary, '#060d12', 0.3);
    ctx.fill();
  }
}

function drawBat(
  ctx: CanvasRenderingContext2D,
  grip: ProjectedPoint,
  tip: ProjectedPoint,
  scale: number,
  appearance: RigAppearance
): void {
  const tierId = appearance.batTierId ?? 'KASHMIR_WILLOW';
  const level = appearance.batLevel ?? 1;
  const finish = BAT_FINISHES[tierId] ?? BAT_FINISHES.KASHMIR_WILLOW;

  const dx = tip.x - grip.x;
  const dy = tip.y - grip.y;
  const len = Math.hypot(dx, dy);
  if (len < 1.5) return;

  const nx = -dy / len;
  const ny = dx / len;

  const handleEndX = grip.x + dx * 0.28;
  const handleEndY = grip.y + dy * 0.28;
  const bladeW = Math.max(2.6, 0.115 * scale);
  const handleW = Math.max(1.3, 0.036 * scale);

  // Subtle Lv 10 blade aura (no neon purple!)
  if (level >= 10) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(handleEndX, handleEndY);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineWidth = bladeW * 1.9;
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(finish.trailLv10, 0.28);
    ctx.stroke();
    ctx.restore();
  }

  // Handle + Lv 5 Grip Skin
  ctx.beginPath();
  ctx.moveTo(grip.x, grip.y);
  ctx.lineTo(handleEndX, handleEndY);
  ctx.lineWidth = handleW;
  ctx.lineCap = 'round';
  ctx.strokeStyle = level >= 5 ? finish.gripLv5A : finish.gripBase;
  ctx.stroke();

  if (level >= 5 && len >= 10) {
    ctx.beginPath();
    ctx.moveTo(grip.x + dx * 0.05, grip.y + dy * 0.05);
    ctx.lineTo(grip.x + dx * 0.24, grip.y + dy * 0.24);
    ctx.lineWidth = handleW * 0.7;
    ctx.setLineDash([Math.max(1.2, handleW * 0.7), Math.max(1.2, handleW * 0.6)]);
    ctx.strokeStyle = finish.gripLv5B;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Willow Blade (with chamfered shoulders and squared toe)
  const shoulderX = handleEndX + dx * 0.08;
  const shoulderY = handleEndY + dy * 0.08;
  ctx.beginPath();
  ctx.moveTo(handleEndX - nx * handleW * 0.6, handleEndY - ny * handleW * 0.6);
  ctx.lineTo(shoulderX - nx * bladeW * 0.5, shoulderY - ny * bladeW * 0.5);
  ctx.lineTo(tip.x - nx * bladeW * 0.46, tip.y - ny * bladeW * 0.46);
  ctx.lineTo(tip.x + nx * bladeW * 0.46, tip.y + ny * bladeW * 0.46);
  ctx.lineTo(shoulderX + nx * bladeW * 0.5, shoulderY + ny * bladeW * 0.5);
  ctx.lineTo(handleEndX + nx * handleW * 0.6, handleEndY + ny * handleW * 0.6);
  ctx.closePath();

  const bGrad = ctx.createLinearGradient(
    shoulderX - nx * bladeW * 0.5,
    shoulderY - ny * bladeW * 0.5,
    shoulderX + nx * bladeW * 0.5,
    shoulderY + ny * bladeW * 0.5
  );
  if (finish.carbonBack) {
    bGrad.addColorStop(0, '#26323c');
    bGrad.addColorStop(0.35, finish.woodFace);
    bGrad.addColorStop(0.85, finish.woodFace);
    bGrad.addColorStop(1, finish.edgeBevel);
  } else {
    bGrad.addColorStop(0, finish.edgeBevel);
    bGrad.addColorStop(0.26, finish.woodFace);
    bGrad.addColorStop(0.74, finish.woodFace);
    bGrad.addColorStop(1, finish.edgeBevel);
  }
  ctx.fillStyle = bGrad;
  ctx.fill();
  ctx.lineWidth = Math.max(0.65, scale * 0.013);
  ctx.strokeStyle = tierId === 'LEGEND_MASTER' ? '#b88224' : 'rgba(10, 21, 28, 0.7)';
  ctx.stroke();

  // Tight straight vertical grain lines on Pro Grade-1 / English / Legend
  if (finish.grainLines && bladeW >= 4.2) {
    ctx.strokeStyle = 'rgba(140, 114, 72, 0.34)';
    ctx.lineWidth = 0.55;
    for (const g of [-0.22, 0, 0.22]) {
      ctx.beginPath();
      ctx.moveTo(shoulderX + nx * bladeW * g, shoulderY + ny * bladeW * g);
      ctx.lineTo(tip.x + nx * bladeW * g * 0.9, tip.y + ny * bladeW * g * 0.9);
      ctx.stroke();
    }
  }

  // Brand emblem sticker chevron near upper blade
  const st1X = shoulderX + dx * 0.14;
  const st1Y = shoulderY + dy * 0.14;
  const st2X = shoulderX + dx * 0.36;
  const st2Y = shoulderY + dy * 0.36;
  ctx.beginPath();
  ctx.moveTo(st1X - nx * bladeW * 0.38, st1Y - ny * bladeW * 0.38);
  ctx.lineTo(st2X, st2Y);
  ctx.lineTo(st1X + nx * bladeW * 0.38, st1Y + ny * bladeW * 0.38);
  ctx.lineWidth = Math.max(0.9, bladeW * 0.26);
  ctx.strokeStyle = finish.emblemPrimary;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(st1X - nx * bladeW * 0.26, st1Y - ny * bladeW * 0.26);
  ctx.lineTo(st1X + dx * 0.14, st1Y + dy * 0.14);
  ctx.lineTo(st1X + nx * bladeW * 0.26, st1Y + ny * bladeW * 0.26);
  ctx.lineWidth = Math.max(0.6, bladeW * 0.12);
  ctx.strokeStyle = finish.emblemSecondary;
  ctx.stroke();
}

/**
 * Renders a full 14-joint 2.5D skeletal athlete with dual-layer ground shadows,
 * Painter's Algorithm depth-sorting, protective gear, jersey stripes, and equipped Bat Tier.
 */
export function renderRig(
  ctx: CanvasRenderingContext2D,
  worldPose: RigPose,
  basis: CameraBasis,
  appearance: RigAppearance,
  lighting: RigLighting
): { batGripScreen: ProjectedPoint; batTipScreen: ProjectedPoint; headScreen: ProjectedPoint } {
  const proj = {} as Record<JointName, ProjectedPoint>;
  for (const key of Object.keys(worldPose) as JointName[]) {
    proj[key] = projectPoint(worldPose[key], basis);
  }

  const headRef = proj.head;
  const bodyScale = clamp(proj.pelvis.scale, 4, 240);
  const outlineColor = `rgba(6, 13, 18, ${clamp(0.45 + lighting.ambientDarkness * 0.4, 0.42, 0.72).toFixed(2)})`;
  const rim = rgba(lighting.rimColor, lighting.rimAlpha * 0.55);

  // ── 1. Dual-Layer Ground Shadows (Anchor Contact + Directional Cast) ───────
  const pelvisZ = Math.max(0, worldPose.pelvis.z);
  const heightFade = clamp(1 - (pelvisZ - 0.8) / 2.6, 0.16, 1.0);

  // Anchor contact ovals under planted boots
  for (const ankleKey of ['lAnkle', 'rAnkle'] as const) {
    const aw = worldPose[ankleKey];
    const footFade = clamp(1 - aw.z / 1.4, 0.12, 1.0);
    const ell = projectGroundEllipse(aw.x, aw.y, 0.22, 0.15, basis, 0.01);
    if (ell.visible) {
      ctx.beginPath();
      ctx.ellipse(ell.x, ell.y, Math.max(2.2, ell.rx), Math.max(1.0, ell.ry), 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(lighting.shadowColor, 0.4 * footFade);
      ctx.fill();
    }
  }

  // Stretched directional cast shadow of core athlete silhouette onto z = 0
  const shadowPts = [
    worldPose.pelvis,
    worldPose.chest,
    worldPose.head,
    worldPose.lAnkle,
    worldPose.rAnkle,
    worldPose.lWrist,
    worldPose.rWrist,
  ].map((p) =>
    projectPoint(
      {
        x: p.x + p.z * lighting.shadowDx,
        y: p.y + p.z * lighting.shadowDy,
        z: 0.01,
      },
      basis
    )
  );

  if (shadowPts[0].visible && shadowPts[2].visible) {
    ctx.save();
    ctx.strokeStyle = rgba(lighting.shadowColor, lighting.shadowAlpha * 0.72 * heightFade);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Torso shadow
    ctx.beginPath();
    ctx.moveTo(shadowPts[0].x, shadowPts[0].y);
    ctx.lineTo(shadowPts[2].x, shadowPts[2].y);
    ctx.lineWidth = Math.max(3, bodyScale * 0.34);
    ctx.stroke();
    // Leg shadows
    ctx.lineWidth = Math.max(1.8, bodyScale * 0.16);
    ctx.beginPath();
    ctx.moveTo(shadowPts[0].x, shadowPts[0].y);
    ctx.lineTo(shadowPts[3].x, shadowPts[3].y);
    ctx.moveTo(shadowPts[0].x, shadowPts[0].y);
    ctx.lineTo(shadowPts[4].x, shadowPts[4].y);
    ctx.stroke();
    ctx.restore();
  }

  // Skip drawing if athlete is completely behind camera
  if (!proj.pelvis.visible && !proj.chest.visible) {
    return {
      batGripScreen: proj.batGrip,
      batTipScreen: proj.batTip,
      headScreen: headRef,
    };
  }

  // ── 2. Painter's Algorithm Depth-Sorted Draw List ──────────────────────────
  const items: DrawItem[] = [];
  const trouserBase = appearance.role === 'UMPIRE' ? '#d6d2c4' : appearance.trousersColor;
  const trouserShade = mixHexColor(trouserBase, '#060d12', 0.32);
  const skinBase = appearance.skinToneHex;
  const skinShade = mixHexColor(skinBase, '#201008', 0.32);
  const jerseyBase = appearance.role === 'UMPIRE' ? '#1c2630' : appearance.kitPrimary;
  const jerseyShade = mixHexColor(jerseyBase, '#060d12', 0.32);
  const accent = appearance.role === 'UMPIRE' ? '#e0a943' : appearance.kitAccent;
  const padDust = appearance.padDustLevel ?? 0.12;

  const pushLimbLeg = (side: 'l' | 'r'): void => {
    const hip = side === 'l' ? proj.lHip : proj.rHip;
    const knee = side === 'l' ? proj.lKnee : proj.rKnee;
    const ankle = side === 'l' ? proj.lAnkle : proj.rAnkle;
    const dThigh = (hip.depth + knee.depth) * 0.5;
    const dShin = (knee.depth + ankle.depth) * 0.5;

    items.push({
      depth: dThigh,
      draw: (c) =>
        drawTaperedLimb(c, hip, knee, 0.172 * bodyScale, 0.128 * bodyScale, trouserBase, trouserShade, outlineColor, rim),
    });

    items.push({
      depth: dShin - 0.02,
      draw: (c) => {
        if (appearance.hasPads) {
          drawBattingPad(c, knee, ankle, bodyScale, jerseyBase, padDust, outlineColor);
        } else {
          drawTaperedLimb(
            c,
            knee,
            ankle,
            0.122 * bodyScale,
            0.084 * bodyScale,
            trouserBase,
            trouserShade,
            outlineColor,
            rim
          );
        }
        const toeDir = ankle.x >= knee.x ? 1 : -1;
        drawBoot(c, ankle, toeDir * 0.55, 0.35, bodyScale, accent, outlineColor);
      },
    });
  };

  const pushLimbArm = (side: 'l' | 'r'): void => {
    const shoulder = side === 'l' ? proj.lShoulder : proj.rShoulder;
    const elbow = side === 'l' ? proj.lElbow : proj.rElbow;
    const wrist = side === 'l' ? proj.lWrist : proj.rWrist;
    const dUpper = (shoulder.depth + elbow.depth) * 0.5;
    const dFore = (elbow.depth + wrist.depth) * 0.5;

    items.push({
      depth: dUpper,
      draw: (c) => {
        // Short-sleeve jersey top + cuff + athletic upper arm skin
        const sleevePt: ProjectedPoint = {
          x: shoulder.x + (elbow.x - shoulder.x) * 0.56,
          y: shoulder.y + (elbow.y - shoulder.y) * 0.56,
          depth: dUpper,
          scale: shoulder.scale,
          visible: true,
        };
        drawTaperedLimb(
          c,
          shoulder,
          sleevePt,
          0.128 * bodyScale,
          0.108 * bodyScale,
          jerseyBase,
          jerseyShade,
          outlineColor,
          rim
        );
        drawTaperedLimb(
          c,
          sleevePt,
          elbow,
          0.098 * bodyScale,
          0.086 * bodyScale,
          skinBase,
          skinShade,
          outlineColor
        );
        // Sleeve accent cuff band
        const cdx = elbow.x - shoulder.x;
        const cdy = elbow.y - shoulder.y;
        const clen = Math.hypot(cdx, cdy) || 1;
        const nx = (-cdy / clen) * 0.056 * bodyScale;
        const ny = (cdx / clen) * 0.056 * bodyScale;
        c.beginPath();
        c.moveTo(sleevePt.x - nx, sleevePt.y - ny);
        c.lineTo(sleevePt.x + nx, sleevePt.y + ny);
        c.lineWidth = Math.max(0.8, bodyScale * 0.02);
        c.strokeStyle = accent;
        c.stroke();
      },
    });

    items.push({
      depth: dFore - 0.02,
      draw: (c) => {
        drawTaperedLimb(
          c,
          elbow,
          wrist,
          0.088 * bodyScale,
          0.068 * bodyScale,
          skinBase,
          skinShade,
          outlineColor,
          rim
        );
        const gloveMode =
          appearance.role === 'KEEPER'
            ? 'KEEPER'
            : appearance.hasGloves
              ? 'BATTER'
              : 'SKIN';
        drawGlove(c, wrist, elbow, bodyScale, gloveMode, skinBase, jerseyBase, outlineColor);

        // Bowler holding stitched white cricket ball in bowling wrist before release
        if (appearance.holdingBall && side === (appearance.isMirrored ? 'l' : 'r')) {
          const br = Math.max(2.6, 0.044 * bodyScale);
          c.beginPath();
          c.arc(wrist.x, wrist.y, br, 0, Math.PI * 2);
          c.fillStyle = appearance.ballColor ?? '#f4f7f5';
          c.fill();
          c.lineWidth = 0.8;
          c.strokeStyle = '#c93832';
          c.stroke();
        }
      },
    });
  };

  pushLimbLeg('l');
  pushLimbLeg('r');
  pushLimbArm('l');
  pushLimbArm('r');

  // Torso
  const torsoDepth = (proj.pelvis.depth + proj.spine.depth + proj.chest.depth) / 3;
  items.push({
    depth: torsoDepth,
    draw: (c) =>
      drawTorso(
        c,
        proj.pelvis,
        proj.spine,
        proj.chest,
        proj.lShoulder,
        proj.rShoulder,
        proj.lHip,
        proj.rHip,
        bodyScale,
        appearance,
        outlineColor
      ),
  });

  // Head / Helmet / Umpire Hat
  items.push({
    depth: proj.head.depth - 0.04,
    draw: (c) => drawHead(c, proj.neck, proj.head, bodyScale, appearance, lighting, outlineColor),
  });

  // Equipped Cricket Bat
  if (appearance.showBat) {
    const batDepth = (proj.batGrip.depth + proj.batTip.depth) * 0.5 - 0.06;
    items.push({
      depth: batDepth,
      draw: (c) => drawBat(c, proj.batGrip, proj.batTip, bodyScale, appearance),
    });
  }

  // Sort back-to-front (largest depth first!)
  items.sort((a, b) => b.depth - a.depth);
  for (const item of items) {
    item.draw(ctx);
  }

  return {
    batGripScreen: proj.batGrip,
    batTipScreen: proj.batTip,
    headScreen: headRef,
  };
}
