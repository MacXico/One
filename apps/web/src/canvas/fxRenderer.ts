import {
  BALL_RADIUS_M,
  GRAVITY_MPS2,
  HALF_STUMP_WIDTH_M,
  STRIKER_STUMPS_Y,
  STUMP_HEIGHT_M,
  type DeliveryType,
  type DrsData,
  type Vec3,
} from '@pitchcraft/engine';
import {
  clamp,
  lerp,
  projectGroundEllipse,
  projectPoint,
  rgba,
  type CameraBasis,
  type ProjectedPoint,
} from './projection';

export interface DustParticle {
  pos: Vec3;
  vel: Vec3;
  radiusM: number;
  ageSec: number;
  maxAgeSec: number;
  color: string;
  alpha: number;
  kind: 'DUST' | 'DEW' | 'SPARK' | 'PYRO';
}

export interface ImpactRing {
  pos: Vec3;
  ageSec: number;
  maxAgeSec: number;
  maxRadiusM: number;
  color: string;
}

export interface FlyingTimberPiece {
  pos: Vec3;
  vel: Vec3;
  axis: Vec3;
  angVel: Vec3;
  lengthM: number;
  radiusM: number;
  color: string;
  tipColor: string;
  kind: 'STUMP' | 'BAIL';
  bounces: number;
}

export interface SmearSample {
  grip: Vec3;
  tip: Vec3;
  ageSec: number;
}

export interface ArmBlurSample {
  shoulder: Vec3;
  elbow: Vec3;
  wrist: Vec3;
  ageSec: number;
}

export interface BallRibbonPoint {
  pos: Vec3;
  ageSec: number;
  kind: 'FAST' | 'SWING' | 'REVERSE_SWING' | 'SPIN' | 'MYSTERY_SPIN' | 'HIT';
}

export interface BallVisualStyle {
  deliveryType: DeliveryType;
  reverseSwingActive: boolean;
  isSpinner: boolean;
  ballShine: number;
}

function rotateVectorByEuler(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  let { x, y, z } = v;
  // X rotation
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y1 = y * cx - z * sx;
  const z1 = y * sx + z * cx;
  y = y1;
  z = z1;
  // Y rotation
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x2 = x * cy + z * sy;
  const z2 = -x * sy + z * cy;
  x = x2;
  z = z2;
  // Z rotation
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return {
    x: x * cz - y * sz,
    y: x * sz + y * cz,
    z,
  };
}

export function getRibbonKindForDelivery(style: BallVisualStyle): BallRibbonPoint['kind'] {
  if (style.reverseSwingActive || style.deliveryType === 'REVERSE_SWING') {
    return 'REVERSE_SWING';
  }
  if (
    style.deliveryType === 'GOOGLY' ||
    style.deliveryType === 'DOOSRA' ||
    style.deliveryType === 'CARROM_BALL'
  ) {
    return 'MYSTERY_SPIN';
  }
  if (style.isSpinner) {
    return 'SPIN';
  }
  if (
    style.deliveryType === 'OUTSWINGER' ||
    style.deliveryType === 'INSWINGER' ||
    style.ballShine >= 50
  ) {
    return 'SWING';
  }
  return 'FAST';
}

export class FxSystem {
  private particles: DustParticle[] = [];
  private impactRings: ImpactRing[] = [];
  private timberPieces: FlyingTimberPiece[] = [];
  private batSmear: SmearSample[] = [];
  private armBlur: ArmBlurSample[] = [];
  private ballRibbon: BallRibbonPoint[] = [];
  private stumpsBroken = false;
  private rngState = 0x51a7f319;

  private nextRand(): number {
    this.rngState = (Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState) + 0x6d2b79f5) >>> 0;
    return ((this.rngState ^ (this.rngState >>> 14)) >>> 0) / 4294967296;
  }

  public isStumpsBroken(): boolean {
    return this.stumpsBroken;
  }

  public resetStumps(): void {
    this.stumpsBroken = false;
    this.timberPieces = [];
  }

  public clearTrails(): void {
    this.batSmear = [];
    this.armBlur = [];
    this.ballRibbon = [];
  }

  public clearAll(): void {
    this.particles = [];
    this.impactRings = [];
    this.timberPieces = [];
    this.batSmear = [];
    this.armBlur = [];
    this.ballRibbon = [];
    this.stumpsBroken = false;
  }

  public pushBatSmear(grip: Vec3, tip: Vec3): void {
    this.batSmear.push({
      grip: { ...grip },
      tip: { ...tip },
      ageSec: 0,
    });
    if (this.batSmear.length > 10) {
      this.batSmear.shift();
    }
  }

  public pushArmBlur(shoulder: Vec3, elbow: Vec3, wrist: Vec3): void {
    this.armBlur.push({
      shoulder: { ...shoulder },
      elbow: { ...elbow },
      wrist: { ...wrist },
      ageSec: 0,
    });
    if (this.armBlur.length > 4) {
      this.armBlur.shift();
    }
  }

  public pushBallPoint(pos: Vec3, kind: BallRibbonPoint['kind']): void {
    const prev = this.ballRibbon[this.ballRibbon.length - 1];
    if (prev && Math.hypot(prev.pos.x - pos.x, prev.pos.y - pos.y, prev.pos.z - pos.z) < 0.04) {
      return;
    }
    this.ballRibbon.push({ pos: { ...pos }, ageSec: 0, kind });
    if (this.ballRibbon.length > 26) {
      this.ballRibbon.shift();
    }
  }

  public spawnTurfDust(pos: Vec3, count: number, clayHex: string, dewActive = false): void {
    for (let i = 0; i < count; i++) {
      const ang = this.nextRand() * Math.PI * 2;
      const spd = 0.4 + this.nextRand() * (dewActive ? 1.8 : 1.15);
      this.particles.push({
        pos: { x: pos.x + (this.nextRand() - 0.5) * 0.22, y: pos.y + (this.nextRand() - 0.5) * 0.22, z: 0.03 },
        vel: {
          x: Math.cos(ang) * spd,
          y: Math.sin(ang) * spd,
          z: (dewActive ? 1.25 : 0.65) + this.nextRand() * (dewActive ? 1.1 : 0.75),
        },
        radiusM: dewActive ? 0.035 + this.nextRand() * 0.035 : 0.08 + this.nextRand() * 0.12,
        ageSec: 0,
        maxAgeSec: dewActive ? 0.34 + this.nextRand() * 0.16 : 0.48 + this.nextRand() * 0.28,
        color: dewActive ? '#e2f4ff' : clayHex,
        alpha: dewActive ? 0.85 : 0.52,
        kind: dewActive ? 'DEW' : 'DUST',
      });
    }
  }

  public spawnBatImpactSparks(pos: Vec3, intensity: 'LIGHT' | 'MEDIUM' | 'HEAVY' | 'SPECIAL'): void {
    const count = intensity === 'HEAVY' ? 18 : intensity === 'SPECIAL' ? 16 : intensity === 'MEDIUM' ? 10 : 5;
    const ringColor =
      intensity === 'HEAVY' || intensity === 'SPECIAL' ? '#f5b942' : '#f4f7f5';

    this.impactRings.push({
      pos: { ...pos },
      ageSec: 0,
      maxAgeSec: intensity === 'HEAVY' ? 0.36 : 0.26,
      maxRadiusM: intensity === 'HEAVY' ? 1.35 : intensity === 'SPECIAL' ? 1.15 : 0.72,
      color: ringColor,
    });

    for (let i = 0; i < count; i++) {
      const ang = this.nextRand() * Math.PI * 2;
      const elev = (this.nextRand() - 0.2) * 1.4;
      const spd = (intensity === 'HEAVY' ? 4.8 : 2.8) + this.nextRand() * 3.8;
      this.particles.push({
        pos: { ...pos },
        vel: {
          x: Math.cos(ang) * spd,
          y: Math.sin(ang) * spd,
          z: Math.sin(elev) * spd * 0.65 + 1.2,
        },
        radiusM: 0.032 + this.nextRand() * 0.03,
        ageSec: 0,
        maxAgeSec: 0.22 + this.nextRand() * 0.2,
        color: i % 3 === 0 ? '#f4f7f5' : ringColor,
        alpha: 0.95,
        kind: 'SPARK',
      });
    }
  }

  public spawnBoundaryPyro(pos: Vec3, color = '#f5b942'): void {
    for (let i = 0; i < 20; i++) {
      const spread = (this.nextRand() - 0.5) * 4.5;
      this.particles.push({
        pos: { x: pos.x + (this.nextRand() - 0.5) * 0.8, y: pos.y, z: 0.6 },
        vel: {
          x: spread,
          y: (this.nextRand() - 0.5) * 3.2,
          z: 8.5 + this.nextRand() * 9.5,
        },
        radiusM: 0.14 + this.nextRand() * 0.18,
        ageSec: 0,
        maxAgeSec: 0.95 + this.nextRand() * 0.65,
        color: i % 3 === 0 ? '#f4f7f5' : color,
        alpha: 0.96,
        kind: 'PYRO',
      });
    }
  }

  /** Shatter striker stumps into physics-simulated cartwheeling stumps & spinning bails! */
  public triggerTimberExplosion(
    stumpsY = STRIKER_STUMPS_Y,
    impactSpeedMps = 34,
    impactX = 0,
    teamAccent = '#153e75'
  ): void {
    this.stumpsBroken = true;
    const speedScale = clamp(impactSpeedMps / 34, 0.75, 1.35);

    const stumpXs = [-HALF_STUMP_WIDTH_M, 0, HALF_STUMP_WIDTH_M];
    stumpXs.forEach((sx, i) => {
      const isHit = Math.abs(sx - impactX) < 0.13 || i === 1;
      const vx = (sx * 8 + (this.nextRand() - 0.5) * 2.2) * speedScale;
      const vy = -(isHit ? 4.8 + this.nextRand() * 3.8 : 1.4 + this.nextRand() * 2.0) * speedScale;
      const vz = (isHit ? 2.6 + this.nextRand() * 2.2 : 1.1 + this.nextRand() * 1.2) * speedScale;

      this.timberPieces.push({
        pos: { x: sx, y: stumpsY, z: STUMP_HEIGHT_M * 0.5 },
        vel: { x: vx, y: vy, z: vz },
        axis: { x: 0, y: 0, z: 0 },
        angVel: {
          x: (isHit ? -14 : -5) - this.nextRand() * 8,
          y: (this.nextRand() - 0.5) * 14,
          z: (this.nextRand() - 0.5) * 12,
        },
        lengthM: STUMP_HEIGHT_M,
        radiusM: 0.022,
        color: '#e5d4ac',
        tipColor: teamAccent,
        kind: 'STUMP',
        bounces: 0,
      });
    });

    // Two spinning bleached-ash bails flying high & wide!
    [-HALF_STUMP_WIDTH_M * 0.5, HALF_STUMP_WIDTH_M * 0.5].forEach((bx, i) => {
      this.timberPieces.push({
        pos: { x: bx, y: stumpsY, z: STUMP_HEIGHT_M + 0.02 },
        vel: {
          x: (i === 0 ? -3.4 : 3.4 + (this.nextRand() - 0.5) * 1.8) * speedScale,
          y: -(5.4 + this.nextRand() * 3.2) * speedScale,
          z: (5.2 + this.nextRand() * 2.4) * speedScale,
        },
        axis: { x: 0, y: 0, z: Math.PI * 0.5 },
        angVel: {
          x: (this.nextRand() - 0.5) * 28,
          y: (this.nextRand() - 0.5) * 28,
          z: (i === 0 ? -24 : 24),
        },
        lengthM: 0.115,
        radiusM: 0.015,
        color: '#e0cfa5',
        tipColor: '#c93832',
        kind: 'BAIL',
        bounces: 0,
      });
    });

    // 14 wood-splinter micro sparks + ground impact flash
    this.impactRings.push({
      pos: { x: impactX, y: stumpsY, z: 0.45 },
      ageSec: 0,
      maxAgeSec: 0.34,
      maxRadiusM: 1.25,
      color: '#f5b942',
    });
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        pos: { x: impactX, y: stumpsY, z: 0.4 + this.nextRand() * 0.3 },
        vel: {
          x: (this.nextRand() - 0.5) * 5.2,
          y: -(1.8 + this.nextRand() * 4.5),
          z: 1.6 + this.nextRand() * 3.8,
        },
        radiusM: 0.028 + this.nextRand() * 0.022,
        ageSec: 0,
        maxAgeSec: 0.36 + this.nextRand() * 0.25,
        color: i % 2 === 0 ? '#f4f7f5' : '#e5d4ac',
        alpha: 0.92,
        kind: 'SPARK',
      });
    }
  }

  public update(dt: number): void {
    const safeDt = clamp(dt, 0, 0.05);

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.ageSec += safeDt;
      if (p.ageSec >= p.maxAgeSec) {
        this.particles.splice(i, 1);
        continue;
      }
      p.pos.x += p.vel.x * safeDt;
      p.pos.y += p.vel.y * safeDt;
      p.pos.z += p.vel.z * safeDt;
      const g = p.kind === 'DUST' ? 2.4 : p.kind === 'PYRO' ? 6.2 : GRAVITY_MPS2 * 0.72;
      p.vel.z -= g * safeDt;
      if (p.kind === 'DUST') {
        p.radiusM += safeDt * 0.42;
        p.vel.x *= 0.96;
        p.vel.y *= 0.96;
      }
      if (p.pos.z < 0.02) {
        p.pos.z = 0.02;
        p.vel.z = Math.abs(p.vel.z) * 0.25;
        p.vel.x *= 0.7;
        p.vel.y *= 0.7;
      }
    }

    // Impact rings
    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      this.impactRings[i].ageSec += safeDt;
      if (this.impactRings[i].ageSec >= this.impactRings[i].maxAgeSec) {
        this.impactRings.splice(i, 1);
      }
    }

    // Bat smears (~75-110ms window)
    for (let i = this.batSmear.length - 1; i >= 0; i--) {
      this.batSmear[i].ageSec += safeDt;
      if (this.batSmear[i].ageSec > 0.14) {
        this.batSmear.splice(i, 1);
      }
    }

    // Windmill arm blur (3 ghost frames)
    for (let i = this.armBlur.length - 1; i >= 0; i--) {
      this.armBlur[i].ageSec += safeDt;
      if (this.armBlur[i].ageSec > 0.12) {
        this.armBlur.splice(i, 1);
      }
    }

    // Ball ribbon
    for (let i = this.ballRibbon.length - 1; i >= 0; i--) {
      this.ballRibbon[i].ageSec += safeDt;
      if (this.ballRibbon[i].ageSec > 0.55) {
        this.ballRibbon.splice(i, 1);
      }
    }

    // Physics stumps & bails
    for (const piece of this.timberPieces) {
      piece.pos.x += piece.vel.x * safeDt;
      piece.pos.y += piece.vel.y * safeDt;
      piece.pos.z += piece.vel.z * safeDt;
      piece.vel.z -= GRAVITY_MPS2 * safeDt;

      piece.axis.x += piece.angVel.x * safeDt;
      piece.axis.y += piece.angVel.y * safeDt;
      piece.axis.z += piece.angVel.z * safeDt;

      const floorZ = piece.kind === 'STUMP' ? 0.08 : 0.025;
      if (piece.pos.z < floorZ) {
        piece.pos.z = floorZ;
        if (piece.bounces < 4) {
          piece.vel.z = Math.abs(piece.vel.z) * 0.36;
          piece.vel.x *= 0.65;
          piece.vel.y *= 0.65;
          piece.angVel.x *= 0.55;
          piece.angVel.y *= 0.55;
          piece.angVel.z *= 0.55;
          piece.bounces += 1;
        } else {
          piece.vel.x *= 0.85;
          piece.vel.y *= 0.85;
          piece.vel.z = 0;
          piece.angVel.x *= 0.72;
          piece.angVel.y *= 0.72;
          piece.angVel.z *= 0.72;
        }
      }
    }
  }

  public renderGroundEffects(
    ctx: CanvasRenderingContext2D,
    basis: CameraBasis
  ): void {
    // Ground-plane impact shockwaves (slightly above turf)
    for (const ring of this.impactRings) {
      const p = clamp(ring.ageSec / ring.maxAgeSec, 0, 1);
      const radius = lerp(0.08, ring.maxRadiusM, 1 - (1 - p) * (1 - p));
      const ell = projectGroundEllipse(ring.pos.x, ring.pos.y, radius, radius, basis, ring.pos.z);
      if (!ell.visible) continue;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ell.x, ell.y, Math.max(2, ell.rx), Math.max(2, ell.ry), 0, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1.2, (1 - p) * 3.8);
      ctx.strokeStyle = rgba(ring.color, (1 - p) * 0.88);
      ctx.stroke();
      ctx.restore();
    }
  }

  public renderBatSmear(
    ctx: CanvasRenderingContext2D,
    basis: CameraBasis,
    trailColor: string,
    isSpecialOrLv10: boolean
  ): void {
    if (this.batSmear.length < 2) return;
    ctx.save();
    for (let i = 0; i < this.batSmear.length - 1; i++) {
      const s0 = this.batSmear[i];
      const s1 = this.batSmear[i + 1];
      const g0 = projectPoint(s0.grip, basis);
      const t0 = projectPoint(s0.tip, basis);
      const g1 = projectPoint(s1.grip, basis);
      const t1 = projectPoint(s1.tip, basis);
      if (!t0.visible || !t1.visible) continue;

      const fade = clamp(1 - s0.ageSec / 0.14, 0, 1);
      const alpha = fade * (isSpecialOrLv10 ? 0.36 : 0.22);

      ctx.beginPath();
      ctx.moveTo(g0.x, g0.y);
      ctx.lineTo(t0.x, t0.y);
      ctx.lineTo(t1.x, t1.y);
      ctx.lineTo(g1.x, g1.y);
      ctx.closePath();

      const grad = ctx.createLinearGradient(g1.x, g1.y, t1.x, t1.y);
      grad.addColorStop(0, rgba(trailColor, alpha * 0.25));
      grad.addColorStop(0.75, rgba(trailColor, alpha));
      grad.addColorStop(1, rgba('#f4f7f5', alpha * 1.15));
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.restore();
  }

  public renderArmBlur(ctx: CanvasRenderingContext2D, basis: CameraBasis): void {
    if (this.armBlur.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const alphas = [0.1, 0.2, 0.34];
    for (let i = 0; i < this.armBlur.length; i++) {
      const s = this.armBlur[i];
      const pSh = projectPoint(s.shoulder, basis);
      const pEl = projectPoint(s.elbow, basis);
      const pWr = projectPoint(s.wrist, basis);
      if (!pSh.visible || !pWr.visible) continue;
      const a = (alphas[Math.min(i, 2)] ?? 0.2) * clamp(1 - s.ageSec / 0.12, 0, 1);
      ctx.beginPath();
      ctx.moveTo(pSh.x, pSh.y);
      ctx.lineTo(pEl.x, pEl.y);
      ctx.lineTo(pWr.x, pWr.y);
      ctx.lineWidth = Math.max(2.2, pSh.scale * 0.085);
      ctx.strokeStyle = `rgba(244, 247, 245, ${a.toFixed(3)})`;
      ctx.stroke();
    }
    ctx.restore();
  }

  public renderBallRibbon(ctx: CanvasRenderingContext2D, basis: CameraBasis): void {
    if (this.ballRibbon.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    const total = this.ballRibbon.length;

    for (let i = 0; i < total - 1; i++) {
      const p0 = this.ballRibbon[i];
      const p1 = this.ballRibbon[i + 1];
      const s0 = projectPoint(p0.pos, basis);
      const s1 = projectPoint(p1.pos, basis);
      if (!s0.visible || !s1.visible) continue;

      const t = (i + 1) / total;
      const ageFade = clamp(1 - p0.ageSec / 0.55, 0, 1);
      const w = Math.max(1.0, t * clamp(s1.scale * 0.08, 2.2, 7.5));

      let outerColor = 'rgba(244, 247, 245, ';
      let coreColor = 'rgba(244, 247, 245, ';
      if (p1.kind === 'REVERSE_SWING') {
        outerColor = t > 0.62 ? 'rgba(245, 185, 66, ' : 'rgba(227, 77, 70, ';
        coreColor = 'rgba(255, 245, 224, ';
      } else if (p1.kind === 'MYSTERY_SPIN') {
        outerColor = i % 2 === 0 ? 'rgba(56, 189, 248, ' : 'rgba(245, 185, 66, ';
        coreColor = 'rgba(29, 78, 216, ';
      } else if (p1.kind === 'SPIN') {
        outerColor = 'rgba(56, 189, 248, ';
        coreColor = 'rgba(29, 78, 216, ';
      } else if (p1.kind === 'SWING') {
        outerColor = 'rgba(56, 189, 248, ';
        coreColor = 'rgba(244, 247, 245, ';
      }

      const outerA = (t * ageFade * 0.58).toFixed(3);
      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s1.x, s1.y);
      ctx.lineWidth = w * 1.45;
      ctx.strokeStyle = `${outerColor}${outerA})`;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(s0.x, s0.y);
      ctx.lineTo(s1.x, s1.y);
      ctx.lineWidth = w * 0.6;
      ctx.strokeStyle = `${coreColor}${(t * ageFade * 0.72).toFixed(3)})`;
      ctx.stroke();

      // Rotating seam-ring marker along spin parabola
      if ((p1.kind === 'SPIN' || p1.kind === 'MYSTERY_SPIN') && i % 4 === 0 && t > 0.25) {
        ctx.beginPath();
        ctx.ellipse(s1.x, s1.y, w * 0.9, w * 0.42, p1.ageSec * 8, 0, Math.PI * 2);
        ctx.lineWidth = 1.0;
        ctx.strokeStyle =
          p1.kind === 'MYSTERY_SPIN'
            ? rgba('#f5b942', t * ageFade * 0.75)
            : rgba('#38bdf8', t * ageFade * 0.65);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  public renderParticles(ctx: CanvasRenderingContext2D, basis: CameraBasis): void {
    for (const p of this.particles) {
      const sp = projectPoint(p.pos, basis);
      if (!sp.visible) continue;
      const life = 1 - clamp(p.ageSec / p.maxAgeSec, 0, 1);
      const r = Math.max(p.kind === 'SPARK' ? 1.1 : 1.8, p.radiusM * sp.scale);
      ctx.save();
      if (p.kind === 'SPARK' || p.kind === 'PYRO') {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
        ctx.fillStyle = rgba(p.color, p.alpha * life);
        ctx.fill();
        if (p.kind === 'PYRO') {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, r * 2.2, 0, Math.PI * 2);
          ctx.fillStyle = rgba(p.color, p.alpha * life * 0.22);
          ctx.fill();
        }
      } else if (p.kind === 'DEW') {
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
        ctx.fillStyle = rgba('#e2f4ff', p.alpha * life);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, r * 1.25, r * 0.8, 0, 0, Math.PI * 2);
        ctx.fillStyle = rgba(p.color, p.alpha * life);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  public renderFlyingTimber(ctx: CanvasRenderingContext2D, basis: CameraBasis): void {
    for (const piece of this.timberPieces) {
      const half = piece.lengthM * 0.5;
      const dir = rotateVectorByEuler({ x: 0, y: 0, z: 1 }, piece.axis.x, piece.axis.y, piece.axis.z);
      const p1 = projectPoint(
        {
          x: piece.pos.x - dir.x * half,
          y: piece.pos.y - dir.y * half,
          z: Math.max(0.015, piece.pos.z - dir.z * half),
        },
        basis
      );
      const p2 = projectPoint(
        {
          x: piece.pos.x + dir.x * half,
          y: piece.pos.y + dir.y * half,
          z: Math.max(0.015, piece.pos.z + dir.z * half),
        },
        basis
      );
      if (!p1.visible || !p2.visible) continue;

      const avgScale = (p1.scale + p2.scale) * 0.5;
      const w = Math.max(piece.kind === 'STUMP' ? 2.4 : 1.7, piece.radiusM * 2 * avgScale);

      // Subtle ground shadow directly underneath piece
      const sh = projectPoint({ x: piece.pos.x, y: piece.pos.y, z: 0.01 }, basis);
      if (sh.visible) {
        const fade = clamp(1 - piece.pos.z / 3.2, 0.14, 0.36);
        ctx.beginPath();
        ctx.ellipse(sh.x, sh.y, Math.max(2, w * 1.6), Math.max(1, w * 0.5), 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(6, 13, 18, ${fade.toFixed(2)})`;
        ctx.fill();
      }

      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineWidth = w;
      ctx.strokeStyle = piece.color;
      ctx.stroke();

      // White specular wood rim highlight
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineWidth = Math.max(0.8, w * 0.25);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.stroke();

      // Painted tip cap (team accent / crimson bail tip)
      ctx.beginPath();
      ctx.arc(p2.x, p2.y, w * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = piece.tipColor;
      ctx.fill();
      ctx.restore();
    }
  }
}

// ── Stateless Broadcast FX Helpers ───────────────────────────────────────────

/**
 * 3D Pitch-Bounce Timing Ring (Cricket 24 style):
 *   Full / Yorker (pitchY <= 4.2m): #e03e36 Crimson
 *   Good length (4.2..7.2m):        #f5b942 Floodlight Amber
 *   Short / Bouncer (>= 7.2m):      #38bdf8 Hawk-Eye Cyan
 */
export function renderPitchTimingRing(
  ctx: CanvasRenderingContext2D,
  basis: CameraBasis,
  pitchX: number,
  pitchY: number,
  progress: number | null,
  isTargetPreview = false,
  label?: string | null
): void {
  const color =
    pitchY <= 4.2 ? '#e03e36' : pitchY >= 7.2 ? '#38bdf8' : '#f5b942';
  const p = progress === null ? 0.45 : clamp(progress, 0, 1);

  const outerRadius = isTargetPreview ? 0.44 : lerp(1.18, 0.16, p);
  const innerRadius = 0.17;

  const outerEll = projectGroundEllipse(pitchX, pitchY, outerRadius, outerRadius, basis, 0.015);
  const innerEll = projectGroundEllipse(pitchX, pitchY, innerRadius, innerRadius, basis, 0.016);
  if (!outerEll.visible || !innerEll.visible) return;

  ctx.save();
  // Soft inner glow fill
  ctx.beginPath();
  ctx.ellipse(innerEll.x, innerEll.y, Math.max(4, innerEll.rx), Math.max(2.4, innerEll.ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = rgba(color, isTargetPreview ? 0.28 : 0.34);
  ctx.fill();

  // Contracting timing ring
  const isPerfectFlash = !isTargetPreview && p >= 0.9;
  ctx.beginPath();
  ctx.ellipse(outerEll.x, outerEll.y, Math.max(4, outerEll.rx), Math.max(2.6, outerEll.ry), 0, 0, Math.PI * 2);
  ctx.lineWidth = isPerfectFlash ? 3.2 : 2.3;
  ctx.strokeStyle = isPerfectFlash ? '#f4f7f5' : rgba(color, isTargetPreview ? 0.88 : 0.94);
  ctx.stroke();

  // Crisp inner target bead
  ctx.beginPath();
  ctx.ellipse(
    innerEll.x,
    innerEll.y,
    Math.max(2.5, innerEll.rx * 0.42),
    Math.max(1.5, innerEll.ry * 0.42),
    0,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = isPerfectFlash ? '#f4f7f5' : color;
  ctx.fill();

  // Crosshair ticks during interactive bowling target aim
  if (isTargetPreview) {
    ctx.strokeStyle = rgba('#f4f7f5', 0.82);
    ctx.lineWidth = 1.4;
    const rx = Math.max(8, outerEll.rx);
    const ry = Math.max(5, outerEll.ry);
    ctx.beginPath();
    ctx.moveTo(innerEll.x - rx * 1.25, innerEll.y);
    ctx.lineTo(innerEll.x - rx * 0.55, innerEll.y);
    ctx.moveTo(innerEll.x + rx * 0.55, innerEll.y);
    ctx.lineTo(innerEll.x + rx * 1.25, innerEll.y);
    ctx.moveTo(innerEll.x, innerEll.y - ry * 1.25);
    ctx.lineTo(innerEll.x, innerEll.y - ry * 0.55);
    ctx.moveTo(innerEll.x, innerEll.y + ry * 0.55);
    ctx.lineTo(innerEll.x, innerEll.y + ry * 1.25);
    ctx.stroke();
  }

  // Optional length pill badge directly below target spot
  if (label) {
    const text = label.toUpperCase();
    ctx.font = '700 9px "JetBrains Mono", ui-monospace, monospace';
    const textW = ctx.measureText(text).width;
    const pillW = textW + 10;
    const pillH = 14;
    const px = innerEll.x - pillW / 2;
    const py = innerEll.y + Math.max(10, innerEll.ry + 6);
    ctx.fillStyle = 'rgba(10, 21, 28, 0.88)';
    ctx.strokeStyle = rgba(color, 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, innerEll.x, py + pillH / 2 + 0.5);
  }
  ctx.restore();
}

/**
 * Broadcast White Leather Ball enforcing minimum optical radius >= 4.5px on 390×844
 * plus dark contrast rim halo and rotating red seam.
 */
export function renderCricketBall(
  ctx: CanvasRenderingContext2D,
  basis: CameraBasis,
  pos: Vec3,
  spinAngleRad: number,
  isWhiteBall = true
): ProjectedPoint {
  const sp = projectPoint(pos, basis);
  if (!sp.visible) return sp;

  // Ground shadow directly beneath ball
  const sh = projectPoint({ x: pos.x, y: pos.y, z: 0.012 }, basis);
  if (sh.visible) {
    const hFade = clamp(1 - pos.z / 18, 0.14, 0.44);
    const shR = clamp(0.08 * sh.scale * clamp(1 + pos.z * 0.05, 1, 1.8), 2.5, 10);
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y, shR * 1.2, shR * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(6, 13, 18, ${hFade.toFixed(2)})`;
    ctx.fill();
  }

  // Enforce >= 4.5px optical radius invariant per DESIGN_SYSTEM §7.4
  const radius = Math.max(4.5, clamp(BALL_RADIUS_M * 1.65 * sp.scale, 4.5, 13));

  ctx.save();
  // Subtle dark ambient rim halo for visibility against bright floodlights/sightlines
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, radius + 1.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 21, 28, 0.45)';
  ctx.fill();

  // Ball sphere shading
  const grad = ctx.createRadialGradient(
    sp.x - radius * 0.3,
    sp.y - radius * 0.32,
    radius * 0.12,
    sp.x,
    sp.y,
    radius
  );
  if (isWhiteBall) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#f4f7f5');
    grad.addColorStop(1, '#aebac0');
  } else {
    grad.addColorStop(0, '#e34d46');
    grad.addColorStop(0.6, '#b8292f');
    grad.addColorStop(1, '#6f181a');
  }
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Rotating stitched seam equator
  ctx.save();
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(spinAngleRad);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.96, radius * 0.32, 0, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.1, radius * 0.22);
  ctx.strokeStyle = isWhiteBall ? '#c93832' : '#f4f7f5';
  ctx.stroke();
  ctx.restore();

  // Specular glint pinpoint
  ctx.beginPath();
  ctx.arc(sp.x - radius * 0.32, sp.y - radius * 0.32, Math.max(1, radius * 0.18), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();
  ctx.restore();

  return sp;
}

/** Animated 3D Hawk-Eye trajectory overlay for DRS replay */
export function renderHawkEyeOverlay(
  ctx: CanvasRenderingContext2D,
  basis: CameraBasis,
  drsData: DrsData,
  progress: number
): void {
  const hawk = drsData.hawkEye;
  if (!hawk || hawk.projectedPoints.length < 2) return;

  const pts = hawk.projectedPoints;
  const drawCount = Math.max(2, Math.floor(pts.length * clamp(progress, 0.05, 1)));
  const isHitting = hawk.wickets === 'HITTING';
  const isUmpCall = hawk.wickets === 'UMPIRES_CALL';
  const endColor = isHitting ? '#e03e36' : isUmpCall ? '#f5b942' : '#22b561';

  ctx.save();
  // Translucent stump-zone target prism
  const bLeft = projectPoint({ x: -HALF_STUMP_WIDTH_M, y: STRIKER_STUMPS_Y, z: 0 }, basis);
  const bRight = projectPoint({ x: HALF_STUMP_WIDTH_M, y: STRIKER_STUMPS_Y, z: 0 }, basis);
  const tRight = projectPoint({ x: HALF_STUMP_WIDTH_M, y: STRIKER_STUMPS_Y, z: STUMP_HEIGHT_M }, basis);
  const tLeft = projectPoint({ x: -HALF_STUMP_WIDTH_M, y: STRIKER_STUMPS_Y, z: STUMP_HEIGHT_M }, basis);
  if (bLeft.visible && tRight.visible) {
    ctx.beginPath();
    ctx.moveTo(bLeft.x, bLeft.y);
    ctx.lineTo(bRight.x, bRight.y);
    ctx.lineTo(tRight.x, tRight.y);
    ctx.lineTo(tLeft.x, tLeft.y);
    ctx.closePath();
    ctx.fillStyle = rgba(endColor, 0.16);
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = rgba(endColor, 0.72);
    ctx.stroke();
  }

  // Glowing cyan Hawk-Eye tube ribbon
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < drawCount; i++) {
    const sp = projectPoint(pts[i], basis);
    if (i === 0) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  }
  ctx.lineWidth = 7.5;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
  ctx.stroke();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = '#38bdf8';
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#f4f7f5';
  ctx.stroke();

  // Animated tracking bead at current head point
  const headPt = projectPoint(pts[drawCount - 1], basis);
  if (headPt.visible) {
    ctx.beginPath();
    ctx.arc(headPt.x, headPt.y, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = rgba(drawCount >= pts.length ? endColor : '#38bdf8', 0.35);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(headPt.x, headPt.y, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#f4f7f5';
    ctx.fill();
  }
  ctx.restore();
}
