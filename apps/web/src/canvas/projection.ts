import type { Vec3 } from '@pitchcraft/engine';

export interface CameraPose {
  pos: Vec3;
  target: Vec3;
  fovDeg: number; // Vertical FOV in degrees
  rollDeg: number;
  shakeX: number;
  shakeY: number;
}

export interface CameraBasis {
  pos: Vec3;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  focalPx: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
  shakeX: number;
  shakeY: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
  scale: number;
  visible: boolean;
}

export interface ProjectedEllipse {
  x: number;
  y: number;
  rx: number;
  ry: number;
  visible: boolean;
  depth: number;
  scale: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
  };
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent exponential damping */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function dampVec3(current: Vec3, target: Vec3, lambda: number, dt: number): Vec3 {
  const alpha = 1 - Math.exp(-lambda * dt);
  return {
    x: lerp(current.x, target.x, alpha),
    y: lerp(current.y, target.y, alpha),
    z: lerp(current.z, target.z, alpha),
  };
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vecScale(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function vecLength(v: Vec3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

export function vecNormalize(v: Vec3): Vec3 {
  const len = vecLength(v);
  if (len < 1e-8) return { x: 0, y: -1, z: 0 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

/**
 * Right-handed broadcast camera basis:
 *   world +x = RHB off side, world -x = RHB leg side
 *   world +y = down pitch from striker toward bowler
 *   world +z = vertical up
 *
 * When camera looks from behind bowler toward -y:
 *   forward ≈ (0, -1, 0), worldUp = (0, 0, 1)
 *   right = normalize(forward × worldUp) ≈ (-1, 0, 0)
 * Therefore world +x (RHB off side) naturally projects to screen-LEFT (x < cx)!
 */
export function createCameraBasis(pose: CameraPose, width: number, height: number): CameraBasis {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const fovRad = (clamp(pose.fovDeg, 12, 95) * Math.PI) / 180;
  const focalPx = (safeH * 0.5) / Math.tan(fovRad * 0.5);

  const forward = vecNormalize(vecSub(pose.target, pose.pos));
  const worldUp: Vec3 = { x: 0, y: 0, z: 1 };
  let rawRight = vecCross(forward, worldUp);
  if (vecLength(rawRight) < 1e-4) {
    // Degenerate top-down view fallback
    rawRight = { x: -1, y: 0, z: 0 };
  }
  let right = vecNormalize(rawRight);
  let up = vecNormalize(vecCross(right, forward));

  if (Math.abs(pose.rollDeg) > 0.01) {
    const rollRad = (pose.rollDeg * Math.PI) / 180;
    const c = Math.cos(rollRad);
    const s = Math.sin(rollRad);
    const rRot = vecAdd(vecScale(right, c), vecScale(up, s));
    const uRot = vecAdd(vecScale(right, -s), vecScale(up, c));
    right = rRot;
    up = uRot;
  }

  return {
    pos: pose.pos,
    right,
    up,
    forward,
    focalPx,
    cx: safeW * 0.5 + pose.shakeX,
    cy: safeH * 0.5 + pose.shakeY,
    width: safeW,
    height: safeH,
    shakeX: pose.shakeX,
    shakeY: pose.shakeY,
  };
}

export function projectPoint(world: Vec3, basis: CameraBasis): ProjectedPoint {
  const rel = vecSub(world, basis.pos);
  const depth = vecDot(rel, basis.forward);
  const minDepth = 0.25;

  if (depth <= minDepth) {
    const clampedScale = basis.focalPx / minDepth;
    return {
      x: basis.cx + vecDot(rel, basis.right) * clampedScale,
      y: basis.cy - vecDot(rel, basis.up) * clampedScale,
      depth,
      scale: clampedScale,
      visible: false,
    };
  }

  const scale = basis.focalPx / depth;
  return {
    x: basis.cx + vecDot(rel, basis.right) * scale,
    y: basis.cy - vecDot(rel, basis.up) * scale,
    depth,
    scale,
    visible: true,
  };
}

export function getScaleAt(world: Vec3, basis: CameraBasis): number {
  const rel = vecSub(world, basis.pos);
  const depth = Math.max(0.25, vecDot(rel, basis.forward));
  return basis.focalPx / depth;
}

/**
 * Projects a horizontal world-plane ellipse (at height z) into a screen-space ellipse approximation
 * useful for shadows, timing rings, and ball markers.
 */
export function projectGroundEllipse(
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  basis: CameraBasis,
  z = 0
): ProjectedEllipse {
  const center = projectPoint({ x: centerX, y: centerY, z }, basis);
  const edgeX = projectPoint({ x: centerX + radiusX, y: centerY, z }, basis);
  const edgeY1 = projectPoint({ x: centerX, y: centerY + radiusY, z }, basis);
  const edgeY2 = projectPoint({ x: centerX, y: centerY - radiusY, z }, basis);

  const rx = Math.max(0.5, Math.abs(edgeX.x - center.x));
  const ry = Math.max(0.5, Math.abs(edgeY1.y - edgeY2.y) * 0.5);

  return {
    x: center.x,
    y: center.y,
    rx,
    ry,
    visible: center.visible,
    depth: center.depth,
    scale: center.scale,
  };
}

/**
 * Generates exact projected polygon vertices for an ellipse on the horizontal z-plane.
 */
export function projectGroundEllipsePoly(
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  basis: CameraBasis,
  segments = 40,
  z = 0
): ProjectedPoint[] {
  const pts: ProjectedPoint[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const p = projectPoint(
      {
        x: centerX + Math.cos(a) * radiusX,
        y: centerY + Math.sin(a) * radiusY,
        z,
      },
      basis
    );
    pts.push(p);
  }
  return pts;
}

/**
 * Intersects a screen-space ray (screenX, screenY) with horizontal plane z = planeZ.
 * Returns null if ray points above horizon or parallel to plane.
 */
export function unprojectToGroundPlane(
  screenX: number,
  screenY: number,
  basis: CameraBasis,
  planeZ = 0
): { x: number; y: number } | null {
  const nx = (screenX - basis.cx) / basis.focalPx;
  const ny = -(screenY - basis.cy) / basis.focalPx;

  const rayDir = vecNormalize(
    vecAdd(vecAdd(basis.forward, vecScale(basis.right, nx)), vecScale(basis.up, ny))
  );

  if (Math.abs(rayDir.z) < 1e-4) return null;
  const t = (planeZ - basis.pos.z) / rayDir.z;
  if (t <= 0 || t > 400) return null;

  return {
    x: basis.pos.x + rayDir.x * t,
    y: basis.pos.y + rayDir.y * t,
  };
}

/** Screen Y coordinate of the world horizon line */
export function getHorizonScreenY(basis: CameraBasis): number {
  const horizonPitch = Math.atan2(basis.forward.z, Math.hypot(basis.forward.x, basis.forward.y));
  return basis.cy - Math.tan(-horizonPitch) * basis.focalPx;
}

// ── Color Utilities for Day/Dusk/Night Interpolation ─────────────────────────

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RgbColor {
  const cleaned = hex.replace('#', '');
  const expanded =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = Number.parseInt(expanded, 16);
  if (!Number.isFinite(num)) {
    return { r: 128, g: 128, b: 128 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(c: RgbColor): string {
  const toHex = (n: number): string =>
    Math.round(clamp(n, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`;
}

export function mixHexColor(aHex: string, bHex: string, t: number): string {
  const k = clamp(t, 0, 1);
  const a = hexToRgb(aHex);
  const b = hexToRgb(bHex);
  return rgbToHex({
    r: lerp(a.r, b.r, k),
    g: lerp(a.g, b.g, k),
    b: lerp(a.b, b.b, k),
  });
}

export function rgba(hex: string, alpha: number): string {
  const c = hexToRgb(hex);
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}
