import {
  BOWLER_RELEASE_Y,
  BOWLER_START_Y,
  FIELD_BOUNDARY_R,
  PITCH_LENGTH_Y,
  type StickGameState,
  type Vec3,
} from './stickEngine';

interface Proj {
  x: number;
  y: number;
  scale: number;
  visible: boolean;
  depth: number;
}

interface Cam {
  pos: Vec3;
  fwd: Vec3;
  right: Vec3;
  up: Vec3;
  focal: number;
  cx: number;
  cy: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function norm(v: Vec3): Vec3 {
  const m = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / m, y: v.y / m, z: v.z / m };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

/**
 * In BAT mode, y=0 is near camera (batter) and y=20.12 is far (bowler).
 * In BOWL mode, y flips so y=0 is near camera (player's bowler) and y=20.12 is far (AI batter).
 * X stays consistent left-to-right for 1:1 thumb aiming.
 */
function toView(p: Vec3, role: 'BAT' | 'BOWL'): Vec3 {
  if (role === 'BAT') return p;
  return { x: p.x, y: PITCH_LENGTH_Y - p.y, z: p.z };
}

function buildCam(state: StickGameState, w: number, h: number): Cam {
  const isLandscape = w > h;
  let pos: Vec3 = isLandscape
    ? { x: 0.25, y: -8.3, z: 3.6 }
    : { x: 0.28, y: -5.4, z: 2.75 };
  let target: Vec3 = isLandscape
    ? { x: 0, y: 11.4, z: 0.9 }
    : { x: 0, y: 12.5, z: 1.05 };
  let fovDeg = isLandscape ? 48 : 46;

  if (state.role === 'BOWL') {
    pos = isLandscape
      ? { x: 0.08, y: -8.3, z: 3.8 }
      : { x: 0.08, y: -6.8, z: 3.45 };
    target = { x: 0, y: 11.6, z: 0.9 };
    fovDeg = isLandscape ? 48 : 46;
  }

  if (state.phase === 'BALL_HIT') {
    const bp = toView(state.ballPos, state.role);
    const p = Math.min(1, state.phaseTime * 2.1);
    const bx = clamp(bp.x * 0.65, -26, 26);
    const by = clamp(bp.y * 0.72, 10, 44);
    pos = {
      x: pos.x + bx * (isLandscape ? 0.12 : 0.14) * p,
      y: pos.y - p * 1.4,
      z: pos.z + p * 3.8 + Math.min(5, bp.z * 0.25),
    };
    target = {
      x: bx * p,
      y: 12.5 + (by - 12.5) * p,
      z: 1.0 + Math.max(0, bp.z * 0.30 * p),
    };
    fovDeg = (isLandscape ? 48 : 46) + p * 8;
  } else if (state.phase === 'RESULT_HOLD' && state.stumpsBroken) {
    if (state.stumpsBrokenAtFarEnd) {
      pos = { x: 0.95, y: 11.2, z: 1.85 };
      target = { x: 0, y: PITCH_LENGTH_Y, z: 0.6 };
      fovDeg = isLandscape ? 38 : 36;
    } else {
      pos = { x: 0.65, y: -4.2, z: 2.05 };
      target = { x: 0, y: 0.8, z: 0.72 };
      fovDeg = isLandscape ? 44 : 42;
    }
  } else if (state.phase === 'MENU') {
    pos = {
      x: Math.sin(state.timeSec * 0.32) * (isLandscape ? 1.4 : 0.75),
      y: isLandscape ? -8.6 : -5.9,
      z: isLandscape ? 3.85 : 3.15,
    };
    target = { x: 0, y: 12.2, z: 1.05 };
    fovDeg = isLandscape ? 50 : 48;
  }

  if (state.shakeTime > 0 && state.shakeAmp > 0) {
    const s = state.shakeAmp * (state.shakeTime / 0.25);
    pos.x += (Math.sin(state.timeSec * 85) * s) / 80;
    pos.z += (Math.cos(state.timeSec * 73) * s) / 90;
  }

  const fwd = norm({
    x: target.x - pos.x,
    y: target.y - pos.y,
    z: target.z - pos.z,
  });
  const right = norm(cross(fwd, { x: 0, y: 0, z: 1 }));
  const up = cross(right, fwd);
  const focalBase = isLandscape ? h * 0.96 : Math.min(w, h) * 0.85;
  const focal = focalBase / Math.tan(((fovDeg * Math.PI) / 180) * 0.5);

  return {
    pos,
    fwd,
    right,
    up,
    focal,
    cx: w * 0.5,
    cy: isLandscape ? h * 0.42 : h * 0.45,
  };
}

function project(p: Vec3, cam: Cam): Proj {
  const rx = p.x - cam.pos.x;
  const ry = p.y - cam.pos.y;
  const rz = p.z - cam.pos.z;
  const depth = rx * cam.fwd.x + ry * cam.fwd.y + rz * cam.fwd.z;
  if (depth <= 0.25) {
    return { x: cam.cx, y: cam.cy, scale: 0, visible: false, depth };
  }
  const px = rx * cam.right.x + ry * cam.right.y + rz * cam.right.z;
  const py = rx * cam.up.x + ry * cam.up.y + rz * cam.up.z;
  const scale = cam.focal / depth;
  return {
    x: cam.cx + px * scale,
    y: cam.cy - py * scale,
    scale,
    visible: true,
    depth,
  };
}

/**
 * Unproject finger tap/drag on screen directly onto the pitch plane (z=0),
 * returning standard bowling target coordinates (y = distance from batter stumps: 1.4..11.2m).
 */
export function screenToPitchTarget(
  sx: number,
  sy: number,
  w: number,
  h: number,
  state: StickGameState
): { x: number; y: number } | null {
  const cam = buildCam(state, w, h);
  const nx = (sx - cam.cx) / cam.focal;
  const ny = -(sy - cam.cy) / cam.focal;
  const dir = norm({
    x: cam.fwd.x + cam.right.x * nx + cam.up.x * ny,
    y: cam.fwd.y + cam.right.y * nx + cam.up.y * ny,
    z: cam.fwd.z + cam.right.z * nx + cam.up.z * ny,
  });
  if (dir.z >= -0.02) return null;
  const t = -cam.pos.z / dir.z;
  if (t <= 0) return null;
  const viewX = cam.pos.x + dir.x * t;
  const viewY = cam.pos.y + dir.y * t;
  // Convert viewY (near=0, far=20.12) to standard batter-end distance (batter=0)
  const stdY = PITCH_LENGTH_Y - viewY;
  if (Math.abs(viewX) > 3.2 || stdY < 0.2 || stdY > 14.5) return null;
  return {
    x: clamp(viewX, -1.22, 1.22),
    y: clamp(stdY, 1.4, 11.2),
  };
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  cam: Cam,
  pts: Vec3[],
  fill: string,
  stroke?: string,
  lw = 1
): void {
  const proj = pts.map((pt) => project(pt, cam));
  if (proj.some((p) => !p.visible)) return;
  ctx.beginPath();
  ctx.moveTo(proj[0]!.x, proj[0]!.y);
  for (let i = 1; i < proj.length; i++) {
    ctx.lineTo(proj[i]!.x, proj[i]!.y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  fill: string
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = width + 2.4;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

function drawStumpSet(ctx: CanvasRenderingContext2D, cam: Cam, y: number, color: string): void {
  const xs = [-0.115, 0, 0.115];
  ctx.save();
  for (const x of xs) {
    const b = project({ x, y, z: 0 }, cam);
    const t = project({ x, y, z: 0.72 }, cam);
    if (!b.visible || !t.visible) continue;
    ctx.strokeStyle = '#0a151c';
    ctx.lineWidth = Math.max(2.6, 0.068 * b.scale + 1.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.6, 0.05 * b.scale);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
  }
  const bl = project({ x: -0.125, y, z: 0.725 }, cam);
  const br = project({ x: 0.125, y, z: 0.725 }, cam);
  if (bl.visible && br.visible) {
    ctx.strokeStyle = '#e0a943';
    ctx.lineWidth = Math.max(2.1, 0.042 * bl.scale);
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSkyAndStadium(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  timeSec: number,
  excitement: number,
  state: StickGameState
): void {
  const isLandscape = w > h;

  // Crisp sunlit golden-hour cricket sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 14);
  sky.addColorStop(0, '#12539c');
  sky.addColorStop(0.50, '#4a9dde');
  sky.addColorStop(0.86, '#b7e0f7');
  sky.addColorStop(1, '#eef5fb');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 16);

  // Warm afternoon sun & subtle halo
  const sunX = w * (isLandscape ? 0.84 : 0.80);
  const sunY = horizonY * 0.30;
  const sunR = isLandscape ? 115 : 96;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 5, sunX, sunY, sunR);
  sunGlow.addColorStop(0, 'rgba(255, 250, 215, 0.96)');
  sunGlow.addColorStop(0.24, 'rgba(255, 232, 165, 0.44)');
  sunGlow.addColorStop(1, 'rgba(255, 232, 165, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);

  // Layered fluffy clouds drifting across wide sky
  const drawCloud = (cx: number, cy: number, s: number, alpha: number) => {
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 13 * s, 0, Math.PI * 2);
    ctx.arc(cx + 15 * s, cy - 7 * s, 18 * s, 0, Math.PI * 2);
    ctx.arc(cx + 32 * s, cy - 1 * s, 13 * s, 0, Math.PI * 2);
    ctx.arc(cx + 16 * s, cy + 4 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  const cloudCount = isLandscape ? 5 : 3;
  for (let i = 0; i < cloudCount; i++) {
    const startFrac = (i + 0.15) / cloudCount;
    const spd = 2.6 + (i % 3) * 1.1;
    const cy = horizonY * (0.20 + (i % 3) * 0.15);
    drawCloud(((w * startFrac + timeSec * spd) % (w + 180)) - 90, cy, 0.72 + (i % 2) * 0.32, 0.50 + (i % 2) * 0.18);
  }

  // Panoramic distant city skyline silhouettes
  ctx.fillStyle = 'rgba(26, 56, 86, 0.20)';
  const bldgs = isLandscape
    ? [0.02, 0.06, 0.11, 0.16, 0.22, 0.31, 0.69, 0.76, 0.82, 0.88, 0.94]
    : [0.02, 0.09, 0.18, 0.74, 0.82, 0.90];
  for (let i = 0; i < bldgs.length; i++) {
    const bx = bldgs[i]! * w;
    const bw = isLandscape ? 28 : 22;
    const bh = (isLandscape ? 22 : 28) + (i % 3) * 13;
    ctx.fillRect(bx, horizonY - 26 - bh, bw, bh + 18);
  }

  // Steel truss floodlight towers (4 panoramic towers in landscape, 2 in portrait)
  const towerH = isLandscape ? Math.min(72, horizonY * 0.52) : 76;
  const drawTower = (tx: number, scale = 1) => {
    const baseY = horizonY - 4;
    const topY = horizonY - towerH * scale;
    ctx.strokeStyle = '#2c4457';
    ctx.lineWidth = 3.0 * scale;
    ctx.beginPath();
    ctx.moveTo(tx - 6.5 * scale, baseY);
    ctx.lineTo(tx - 1 * scale, topY);
    ctx.moveTo(tx + 6.5 * scale, baseY);
    ctx.lineTo(tx + 1 * scale, topY);
    ctx.stroke();

    ctx.lineWidth = 1.2;
    for (let y = topY + 12 * scale; y < baseY - 6; y += 13 * scale) {
      const f = (y - topY) / (baseY - topY);
      const half = (1 + f * 5.5) * scale;
      ctx.beginPath();
      ctx.moveTo(tx - half, y);
      ctx.lineTo(tx + half, y);
      ctx.stroke();
    }

    const headW = 32 * scale;
    const headH = 14 * scale;
    ctx.fillStyle = '#182834';
    ctx.beginPath();
    ctx.roundRect(tx - headW * 0.5, topY - headH * 0.85, headW, headH, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 248, 224, 0.94)';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillRect(
          tx - headW * 0.38 + c * (headW * 0.21),
          topY - headH * 0.65 + r * (headH * 0.38),
          4 * scale,
          3 * scale
        );
      }
    }
  };
  if (isLandscape) {
    drawTower(w * 0.08, 0.96);
    drawTower(w * 0.27, 0.82);
    drawTower(w * 0.73, 0.82);
    drawTower(w * 0.92, 0.96);
  } else {
    drawTower(w * 0.12, 1);
    drawTower(w * 0.88, 1);
  }

  // Double-tier panoramic curved stadium stand
  const standTop = horizonY - (isLandscape ? Math.min(44, horizonY * 0.34) : 46);
  ctx.fillStyle = '#122a40';
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 8);
  ctx.lineTo(0, standTop + 14);
  ctx.quadraticCurveTo(w * 0.5, standTop - (isLandscape ? 20 : 16), w, standTop + 14);
  ctx.lineTo(w, horizonY + 8);
  ctx.closePath();
  ctx.fill();

  // Radial steel canopy trusses
  ctx.strokeStyle = 'rgba(220, 234, 244, 0.14)';
  ctx.lineWidth = 1.6;
  const ribStep = isLandscape ? 56 : 44;
  for (let x = ribStep * 0.5; x < w; x += ribStep) {
    const f = Math.abs(x / w - 0.5) * 2;
    const roofY = standTop - (isLandscape ? 20 : 16) * (1 - f * f) + 14 * f * f;
    ctx.beginPath();
    ctx.moveTo(x, roofY);
    ctx.lineTo(x, horizonY - 2);
    ctx.stroke();
  }

  // Upper tier concrete band
  ctx.strokeStyle = 'rgba(220, 232, 240, 0.28)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, horizonY - 20);
  ctx.quadraticCurveTo(w * 0.5, horizonY - 32, w, horizonY - 20);
  ctx.stroke();

  // Crisp roof canopy edge
  ctx.strokeStyle = '#eaf0f4';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, standTop + 14);
  ctx.quadraticCurveTo(w * 0.5, standTop - (isLandscape ? 20 : 16), w, standTop + 14);
  ctx.stroke();

  // Cheering spectator dots + waving team flags on boundaries
  const crowdCols = ['#f4f7f5', '#f5b942', '#38bdf8', '#e03e36', '#22b561', '#1d4ed8'];
  for (let row = 0; row < 5; row++) {
    const ry = horizonY - 6 - row * 5.6;
    for (let col = 6; col < w - 4; col += 8) {
      if (Math.sin(col * 0.91 + row * 3.1) < -0.82) continue;
      const idx = Math.floor(Math.abs(col * 13 + row * 7)) % crowdCols.length;
      const bounce =
        excitement > 0.35 && Math.sin(timeSec * 8 + col * 0.22 + row) > 0.3
          ? -2.6 * excitement
          : Math.sin(timeSec * 2.4 + col * 0.17 + row) > 0.78
            ? -1.2
            : 0;
      ctx.fillStyle = crowdCols[idx]!;
      ctx.beginPath();
      ctx.arc(col, ry + bounce, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (excitement > 0.3) {
    for (let fx = 36; fx < w - 24; fx += isLandscape ? 86 : 68) {
      const wave = Math.sin(timeSec * 9 + fx * 0.1) * 5;
      ctx.strokeStyle = '#f4f7f5';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(fx, horizonY - 22);
      ctx.lineTo(fx + wave * 0.4, horizonY - 36);
      ctx.stroke();
      ctx.fillStyle = fx % 2 === 0 ? '#f5b942' : '#e03e36';
      ctx.beginPath();
      ctx.moveTo(fx + wave * 0.4, horizonY - 36);
      ctx.lineTo(fx + wave * 0.4 + 9, horizonY - 33);
      ctx.lineTo(fx + wave * 0.4, horizonY - 29);
      ctx.closePath();
      ctx.fill();
    }
  }

  // LED perimeter ribbon
  const ledGrad = ctx.createLinearGradient(0, horizonY - 4, w, horizonY - 4);
  ledGrad.addColorStop(0, '#0c2740');
  ledGrad.addColorStop(0.18, '#e0a943');
  ledGrad.addColorStop(0.36, '#153e75');
  ledGrad.addColorStop(0.55, '#22b561');
  ledGrad.addColorStop(0.76, '#38bdf8');
  ledGrad.addColorStop(1, '#0c2740');
  ctx.fillStyle = ledGrad;
  ctx.fillRect(0, horizonY - 4, w, 9);

  // Slatted dark sight screen right behind the far stumps (with flanking wings on landscape!)
  const ssW = isLandscape ? Math.min(148, w * 0.22) : Math.min(118, w * 0.31);
  const ssH = isLandscape ? Math.min(34, h * 0.088) : 40;
  const ssX = w * 0.5 - ssW * 0.5;
  const ssY = horizonY - ssH + 6;
  ctx.fillStyle = '#091219';
  ctx.beginPath();
  ctx.roundRect(ssX, ssY, ssW, ssH, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let sy = ssY + 6; sy < ssY + ssH - 2; sy += 6) {
    ctx.beginPath();
    ctx.moveTo(ssX + 2, sy);
    ctx.lineTo(ssX + ssW - 2, sy);
    ctx.stroke();
  }
  ctx.strokeStyle = '#d4dde3';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(ssX, ssY, ssW, ssH);

  // Live broadcast Stadium Jumbotron scoreboard centered above sight screen (landscape & tall portrait!)
  if (state.phase !== 'MENU') {
    const jbW = isLandscape ? 116 : 92;
    const jbH = isLandscape ? 28 : 24;
    const jbX = w * 0.5 - jbW * 0.5;
    const jbY = Math.max(8, ssY - jbH - 10);
    // Steel support struts
    ctx.strokeStyle = '#243a4c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(jbX + 16, jbY + jbH);
    ctx.lineTo(jbX + 12, ssY + 2);
    ctx.moveTo(jbX + jbW - 16, jbY + jbH);
    ctx.lineTo(jbX + jbW - 12, ssY + 2);
    ctx.stroke();
    // Outer bezel
    ctx.fillStyle = '#0a151c';
    ctx.strokeStyle = excitement > 0.65 ? '#f5b942' : '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(jbX, jbY, jbW, jbH, 4);
    ctx.fill();
    ctx.stroke();
    // Live score text
    const ovStr = `${Math.floor(state.stats.legalBalls / 6)}.${state.stats.legalBalls % 6}`;
    ctx.fillStyle = '#f4f7f5';
    ctx.font = `800 ${isLandscape ? 12 : 10.5}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${state.stats.runs}/${state.stats.wickets} · ${ovStr}`, w * 0.5, jbY + jbH * 0.5 + 0.5);
  }

  // Lush sunlit emerald base turf with subtle radial spotlight warmth
  const turfGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  turfGrad.addColorStop(0, '#1b753e');
  turfGrad.addColorStop(0.45, '#279651');
  turfGrad.addColorStop(1, '#155c30');
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, horizonY + 5, w, h - horizonY);
}

function drawOutfieldAndPitch(
  ctx: CanvasRenderingContext2D,
  cam: Cam,
  timeSec = 0,
  horizonY = 0,
  w = 0,
  h = 0
): void {
  ctx.save();
  if (w > 0 && h > 0) {
    ctx.beginPath();
    ctx.rect(0, horizonY + 4, w, h - horizonY);
    ctx.clip();
  }

  // Alternating sunlit mowed grass stripes
  for (let y = -6; y <= 62; y += 4.5) {
    const shade = Math.floor((y + 10) / 4.5) % 2 === 0;
    drawQuad(
      ctx,
      cam,
      [
        { x: -64, y, z: 0 },
        { x: 64, y, z: 0 },
        { x: 64, y: y + 4.5, z: 0 },
        { x: -64, y: y + 4.5, z: 0 },
      ],
      shade ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.048)'
    );
  }

  // Soft perimeter vignette darkening edge of turf for depth
  // Dashed 30-yard circle
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 247, 245, 0.44)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const p = project({ x: Math.cos(a) * 26, y: 10 + Math.sin(a) * 26, z: 0.01 }, cam);
    if (!p.visible) continue;
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.stroke();
  ctx.restore();

  // Crisp white boundary rope
  ctx.save();
  ctx.strokeStyle = '#f4f7f5';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  started = false;
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const p = project(
      { x: Math.cos(a) * FIELD_BOUNDARY_R, y: 10 + Math.sin(a) * FIELD_BOUNDARY_R, z: 0.02 },
      cam
    );
    if (!p.visible) continue;
    if (!started) {
      ctx.moveTo(p.x, p.y);
      started = true;
    } else {
      ctx.lineTo(p.x, p.y);
    }
  }
  ctx.stroke();
  ctx.restore();

  // Release outfield clip so fluttering boundary flag poles rise cleanly above the LED board
  ctx.restore();

  // Subtle boundary rope wedge flags around the wide oval
  const flagAngles = [-0.15, 0.22, 0.58, 0.95, 1.32, 1.82, 2.19, 2.56, 2.92, 3.29];
  for (let i = 0; i < flagAngles.length; i++) {
    const a = flagAngles[i]!;
    const fx = Math.cos(a) * (FIELD_BOUNDARY_R + 0.5);
    const fy = 10 + Math.sin(a) * (FIELD_BOUNDARY_R + 0.5);
    if (fy < 4) continue;
    const base = project({ x: fx, y: fy, z: 0 }, cam);
    const top = project({ x: fx, y: fy, z: 1.45 }, cam);
    if (!base.visible || !top.visible || base.y < horizonY + 1) continue;
    const wave = Math.sin(timeSec * 4.8 + i * 1.3) * Math.max(1.5, 0.14 * base.scale);
    ctx.strokeStyle = 'rgba(244, 247, 245, 0.85)';
    ctx.lineWidth = clamp(base.scale * 0.06, 1.1, 2.0);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
    const flagW = clamp(base.scale * 0.55, 5, 11);
    const flagH = clamp(base.scale * 0.34, 3.5, 7);
    ctx.fillStyle = i % 2 === 0 ? '#f5b942' : '#e03e36';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + flagW + wave * 0.5, top.y + flagH * 0.45);
    ctx.lineTo(top.x, top.y + flagH);
    ctx.closePath();
    ctx.fill();
  }

  // Classic warm clay 22-yard cricket pitch
  drawQuad(
    ctx,
    cam,
    [
      { x: -1.52, y: -1.6, z: 0.005 },
      { x: 1.52, y: -1.6, z: 0.005 },
      { x: 1.52, y: 21.6, z: 0.005 },
      { x: -1.52, y: 21.6, z: 0.005 },
    ],
    '#d2a878',
    '#b18354',
    1.2
  );

  // Subtle central lane wear + darker footmark scuffs
  drawQuad(
    ctx,
    cam,
    [
      { x: -0.62, y: -0.2, z: 0.006 },
      { x: 0.62, y: -0.2, z: 0.006 },
      { x: 0.62, y: 20.1, z: 0.006 },
      { x: -0.62, y: 20.1, z: 0.006 },
    ],
    'rgba(155, 108, 60, 0.22)'
  );
  const drawScuff = (sx: number, sy: number, r: number) => {
    const p = project({ x: sx, y: sy, z: 0.008 }, cam);
    if (!p.visible) return;
    ctx.fillStyle = 'rgba(116, 80, 44, 0.20)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, Math.max(3, r * p.scale), Math.max(1.5, r * 0.34 * p.scale), 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawScuff(0.55, 18.2, 0.28);
  drawScuff(-0.42, 4.6, 0.24);
  drawScuff(0.32, 6.2, 0.22);

  // Crisp white creases at both ends
  const drawLine = (x1: number, y1: number, x2: number, y2: number, lw = 2.2) => {
    const a = project({ x: x1, y: y1, z: 0.01 }, cam);
    const b = project({ x: x2, y: y2, z: 0.01 }, cam);
    if (!a.visible || !b.visible) return;
    ctx.strokeStyle = '#f4f7f5';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };

  drawLine(-1.38, 1.22, 1.38, 1.22, 2.8);
  drawLine(-1.32, 0.0, 1.32, 0.0, 2.2);
  drawLine(-1.32, 1.22, -1.32, -0.5, 2.0);
  drawLine(1.32, 1.22, 1.32, -0.5, 2.0);
  drawLine(-0.92, 1.22, -0.92, 0.0, 1.3);
  drawLine(0.92, 1.22, 0.92, 0.0, 1.3);

  drawLine(-1.38, 18.9, 1.38, 18.9, 1.9);
  drawLine(-1.32, 20.12, 1.32, 20.12, 1.7);
  drawLine(-0.92, 18.9, -0.92, 20.12, 1.2);
  drawLine(0.92, 18.9, 0.92, 20.12, 1.2);
}

/**
 * Multi-joint athletic bowler action used for BOTH:
 * - Far bowler running straight toward you (when BATting)
 * - Foreground player bowler launching down pitch (when BOWLing)
 */
function drawArticulatedBowler(
  ctx: CanvasRenderingContext2D,
  cam: Cam,
  worldPos: Vec3,
  progress: number, // 0..0.58 runup | 0.58..0.78 gather bound | 0.78..1.05 release wheel | >1.05 follow-through
  kitPrimary: string,
  kitAccent: string,
  trousersColor: string,
  isForeground: boolean
): void {
  const base = project(worldPos, cam);
  if (!base.visible) return;
  const s = clamp(base.scale * 0.048, 0.42, isForeground ? 2.25 : 1.05);
  const bx = base.x;

  // Athletic vertical bound & stride cycle
  const isRun = progress < 0.60;
  const isGather = progress >= 0.60 && progress < 0.80;
  const isRelease = progress >= 0.80 && progress < 1.06;
  const isFollow = progress >= 1.06;

  const stridePhase = progress * Math.PI * 10;
  const gatherFrac = isGather ? (progress - 0.60) / 0.20 : 0;
  const releaseFrac = isRelease ? (progress - 0.80) / 0.26 : 0;
  const followFrac = isFollow ? clamp((progress - 1.06) / 0.55, 0, 1) : 0;

  // Authentic bound leap right before delivery stride!
  const jumpZ = isGather
    ? Math.sin(gatherFrac * Math.PI) * 9.5 * s
    : isRun
      ? Math.abs(Math.sin(stridePhase)) * 2.2 * s
      : 0;
  const by = base.y - jumpZ;

  // Torso pitch lean & subtle side-on coil
  const torsoTilt = isRun
    ? 2 * s
    : isGather
      ? -3 * s * gatherFrac
      : isRelease
        ? lerp(-3, 5, releaseFrac) * s
        : lerp(5, 7, followFrac) * s;

  // Ground shadow anchored strictly at ground level (base.y!)
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(bx, base.y + 1, 13 * s, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (upper + knee + lower foot!)
  const hipY = by - 26 * s;
  const hipL = { x: bx - 4.5 * s, y: hipY };
  const hipR = { x: bx + 4.5 * s, y: hipY };

  if (isRun) {
    const swing = Math.sin(stridePhase);
    drawLimb(
      ctx, hipL.x, hipL.y,
      hipL.x - 2 * s, hipL.y + 12 * s - Math.max(0, swing) * 4 * s,
      hipL.x - 1 * s, by - Math.max(0, swing) * 7 * s,
      6.4 * s, trousersColor
    );
    drawLimb(
      ctx, hipR.x, hipR.y,
      hipR.x + 2 * s, hipR.y + 12 * s - Math.max(0, -swing) * 4 * s,
      hipR.x + 1 * s, by - Math.max(0, -swing) * 7 * s,
      6.4 * s, trousersColor
    );
  } else if (isGather) {
    // Coiled back leg bent, front knee driving high!
    drawLimb(ctx, hipL.x, hipL.y, hipL.x - 6 * s, hipL.y + 10 * s, hipL.x - 4 * s, by - 8 * s * gatherFrac, 6.5 * s, trousersColor);
    drawLimb(ctx, hipR.x, hipR.y, hipR.x + 4 * s, hipR.y + 14 * s, hipR.x + 5 * s, by - 2 * s, 6.5 * s, trousersColor);
  } else if (isRelease) {
    // Classic braced front leg plant + dragging back toe!
    drawLimb(ctx, hipL.x, hipL.y, hipL.x - 8 * s, hipL.y + 13 * s, hipL.x - 11 * s, by, 6.6 * s, trousersColor);
    drawLimb(ctx, hipR.x, hipR.y, hipR.x + 7 * s, hipR.y + 13 * s, hipR.x + 10 * s, by - 2 * s, 6.4 * s, trousersColor);
  } else {
    // Follow-through lunge stride past popping crease
    drawLimb(ctx, hipL.x, hipL.y, hipL.x - 7 * s, hipL.y + 14 * s, hipL.x - 8 * s, by, 6.5 * s, trousersColor);
    drawLimb(ctx, hipR.x, hipR.y, hipR.x + 9 * s, hipR.y + 10 * s, hipR.x + 13 * s, by - 4 * s * (1 - followFrac), 6.4 * s, trousersColor);
  }

  // Torso (athletic tapered shoulders & waist)
  const shoulderY = by - 49 * s;
  const torsoCx = bx + torsoTilt * 0.5;
  ctx.fillStyle = kitPrimary;
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(1.2, 2.0 * s);
  ctx.beginPath();
  ctx.moveTo(torsoCx - 11 * s, shoulderY);
  ctx.lineTo(torsoCx + 11 * s, shoulderY);
  ctx.lineTo(bx + 8 * s, hipY + 2 * s);
  ctx.lineTo(bx - 8 * s, hipY + 2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Accent chevron / side stripe on jersey
  ctx.fillStyle = kitAccent;
  ctx.beginPath();
  ctx.moveTo(torsoCx - 9 * s, shoulderY + 6 * s);
  ctx.lineTo(torsoCx, shoulderY + 12 * s);
  ctx.lineTo(torsoCx + 9 * s, shoulderY + 6 * s);
  ctx.lineTo(torsoCx + 9 * s, shoulderY + 9.5 * s);
  ctx.lineTo(torsoCx, shoulderY + 15.5 * s);
  ctx.lineTo(torsoCx - 9 * s, shoulderY + 9.5 * s);
  ctx.closePath();
  ctx.fill();

  if (isForeground) {
    ctx.fillStyle = '#f4f7f5';
    ctx.font = `800 ${Math.round(10.5 * s)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('9', torsoCx, hipY - 5 * s);
  }

  // Head + athletic cap/hair
  const headX = torsoCx + torsoTilt * 0.35;
  const headY = shoulderY - 8.5 * s;
  ctx.fillStyle = '#c88d67';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(1.1, 1.8 * s);
  ctx.beginPath();
  ctx.arc(headX, headY, 7.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isForeground ? '#0f2c56' : '#18242e';
  ctx.beginPath();
  if (isForeground) {
    // Seen from behind facing down pitch: full cap + subtle neck skin sliver at base
    ctx.arc(headX, headY - 0.8 * s, 7.6 * s, 0, Math.PI * 2);
  } else {
    ctx.arc(headX, headY - 2.0 * s, 7.6 * s, Math.PI, Math.PI * 2);
  }
  ctx.fill();

  // Dual-arm authentic bowling action!
  const lSh = { x: torsoCx - 10 * s, y: shoulderY + 2 * s };
  const rSh = { x: torsoCx + 10 * s, y: shoulderY + 2 * s };
  const skinCol = '#c88d67';
  let ballHand: { x: number; y: number } | null = null;

  if (isRun) {
    const pump = Math.sin(stridePhase);
    // Natural sprint arm pump with bent elbows
    drawLimb(ctx, lSh.x, lSh.y, lSh.x - 5 * s, lSh.y + 8 * s, lSh.x - 2 * s, lSh.y + (3 - pump * 8) * s, 4.4 * s, skinCol);
    const rhx = rSh.x + 2 * s;
    const rhy = rSh.y + (3 + pump * 8) * s;
    drawLimb(ctx, rSh.x, rSh.y, rSh.x + 5 * s, rSh.y + 8 * s, rhx, rhy, 4.4 * s, skinCol);
    ballHand = { x: rhx, y: rhy };
  } else if (isGather) {
    // Non-bowling LEFT arm drives HIGH toward the sky!
    drawLimb(
      ctx, lSh.x, lSh.y,
      lSh.x - 5 * s, lSh.y - 10 * s * gatherFrac,
      lSh.x - 3 * s, lSh.y - 22 * s * gatherFrac,
      4.5 * s, skinCol
    );
    // Bowling RIGHT arm coils DOWN & BACK with ball loaded!
    const rhx = rSh.x + lerp(4, 12, gatherFrac) * s;
    const rhy = rSh.y + lerp(8, 12, gatherFrac) * s;
    drawLimb(ctx, rSh.x, rSh.y, rSh.x + 7 * s, rSh.y + 4 * s, rhx, rhy, 4.5 * s, skinCol);
    ballHand = { x: rhx, y: rhy };
  } else if (isRelease) {
    // Left arm TUCKS sharply down across ribs
    drawLimb(
      ctx, lSh.x, lSh.y,
      lSh.x - 6 * s, lSh.y + lerp(-8, 10, releaseFrac) * s,
      lSh.x - 3 * s, lSh.y + lerp(-22, 16, releaseFrac) * s,
      4.5 * s, skinCol
    );
    // Right bowling arm WHEELS cleanly OVER THE TOP clear of head!
    const arcAng = lerp(Math.PI * 0.45, -Math.PI * 0.44, releaseFrac);
    const armLen = 22 * s;
    const midX = rSh.x + 3 * s + Math.cos(arcAng) * armLen * 0.52;
    const midY = rSh.y + Math.sin(arcAng) * armLen * 0.52;
    const tipX = rSh.x + 3 * s + Math.cos(arcAng) * armLen;
    const tipY = rSh.y + Math.sin(arcAng) * armLen;
    drawLimb(ctx, rSh.x, rSh.y, midX, midY, tipX, tipY, 4.6 * s, skinCol);
    if (releaseFrac < 0.72) {
      ballHand = { x: tipX, y: tipY };
    }
  } else {
    // Crisp follow-through arm whip across left hip!
    drawLimb(ctx, lSh.x, lSh.y, lSh.x - 7 * s, lSh.y + 11 * s, lSh.x - 5 * s, lSh.y + 18 * s, 4.4 * s, skinCol);
    const crossX = lerp(rSh.x + 3 * s, lSh.x - 3 * s, followFrac);
    const crossY = lerp(rSh.y - 16 * s, hipY + 3 * s, followFrac);
    drawLimb(ctx, rSh.x, rSh.y, lerp(rSh.x, torsoCx, followFrac), rSh.y + 6 * s, crossX, crossY, 4.5 * s, skinCol);
  }

  // Show glossy crimson ball right inside the bowler's hand before release!
  if (ballHand && !isFollow) {
    ctx.fillStyle = '#c93832';
    ctx.strokeStyle = '#0a151c';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ballHand.x, ballHand.y, Math.max(2.6, 3.6 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Multi-joint articulated batter used for BOTH foreground player & far AI batter!
 */
function drawArticulatedBatter(
  ctx: CanvasRenderingContext2D,
  cam: Cam,
  worldPos: Vec3,
  state: StickGameState,
  kitPrimary: string,
  kitAccent: string,
  helmetCol: string,
  isForeground: boolean
): void {
  const base = project(worldPos, cam);
  if (!base.visible) return;
  const s = clamp(base.scale * 0.044, 0.45, isForeground ? 2.25 : 1.05);
  const idleTap = state.batterSwingSide ? 0 : Math.sin(state.timeSec * 4.5) * 2.2 * s;
  const stepShift =
    state.batterSwingSide && state.batterStepKind === 'FRONT'
      ? 4 * s
      : state.batterSwingSide && state.batterStepKind === 'BACK'
        ? -4 * s
        : 0;

  let swingCurve = 0;
  let batTipDx = 24 * s;
  let batTipDy = 12 * s + idleTap;
  let torsoLean = 0;
  let smearAlpha = 0;

  if (state.batterSwingSide) {
    const p = state.batterSwingProgress;
    const snap = Math.sin(Math.min(1, p * 1.45) * Math.PI * 0.5);
    smearAlpha = p > 0.08 && p < 0.72 ? (1 - p) * 0.72 : 0;

    if (state.batterSwingSide === 'LEFT') {
      swingCurve = -snap;
      torsoLean = -6 * s * snap;
      batTipDx = lerp(26, -64, snap) * s;
      batTipDy = lerp(-24, -18, snap) * s;
    } else if (state.batterSwingSide === 'RIGHT') {
      swingCurve = snap;
      torsoLean = 6 * s * snap;
      batTipDx = lerp(-12, 68, snap) * s;
      batTipDy = lerp(-26, -8, snap) * s;
    } else {
      swingCurve = 0;
      torsoLean = 2 * s * snap;
      batTipDx = lerp(18, 12, snap) * s;
      batTipDy = lerp(10, -76, snap) * s;
    }
  }

  const bx = base.x;
  const by = base.y + stepShift * 0.45;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(bx + 2 * s, by + 2 * s, 19 * s, 5.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Articulated legs + white batting pads
  drawLimb(ctx, bx - 7 * s, by - 36 * s, bx - 12 * s + torsoLean * 0.3, by - 18 * s, bx - 10 * s, by, 7.6 * s, '#f4f7f5');
  drawLimb(ctx, bx + 7 * s, by - 36 * s, bx + 11 * s + torsoLean * 0.5, by - 18 * s, bx + 11 * s, by, 7.6 * s, '#f4f7f5');

  // Pad straps
  ctx.strokeStyle = kitPrimary;
  ctx.lineWidth = Math.max(1.4, 2.2 * s);
  ctx.beginPath();
  ctx.moveTo(bx - 16 * s, by - 17 * s);
  ctx.lineTo(bx - 7 * s, by - 17 * s);
  ctx.moveTo(bx + 6 * s, by - 17 * s);
  ctx.lineTo(bx + 15 * s, by - 17 * s);
  ctx.stroke();

  // Jersey torso
  const tCx = bx + torsoLean * 0.5;
  ctx.fillStyle = kitPrimary;
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(1.2, 2.1 * s);
  ctx.beginPath();
  ctx.roundRect(tCx - 13.5 * s, by - 66 * s, 27 * s, 33 * s, 6 * s);
  ctx.fill();
  ctx.stroke();

  // High chevron + clean separated #7
  ctx.fillStyle = kitAccent;
  ctx.beginPath();
  ctx.moveTo(tCx - 11 * s, by - 62 * s);
  ctx.lineTo(tCx, by - 55 * s);
  ctx.lineTo(tCx + 11 * s, by - 62 * s);
  ctx.lineTo(tCx + 11 * s, by - 58 * s);
  ctx.lineTo(tCx, by - 51 * s);
  ctx.lineTo(tCx - 11 * s, by - 58 * s);
  ctx.closePath();
  ctx.fill();

  if (isForeground) {
    ctx.fillStyle = '#f4f7f5';
    ctx.font = `800 ${Math.round(12.5 * s)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('7', tCx, by - 37 * s);
  }

  // Arms to gloved hands
  const handX = bx + (swingCurve * 16 + 10) * s + torsoLean * 0.6;
  const handY = by - 44 * s + idleTap * 0.4;
  drawLimb(ctx, tCx - 11 * s, by - 60 * s, (tCx - 11 * s + handX) * 0.5 - 3 * s, by - 50 * s, handX - 3 * s, handY, 5.0 * s, kitPrimary);
  drawLimb(ctx, tCx + 11 * s, by - 60 * s, (tCx + 11 * s + handX) * 0.5 + 3 * s, by - 50 * s, handX + 3 * s, handY, 5.0 * s, kitPrimary);

  // Tapered golden swing smear fan
  if (smearAlpha > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(245, 185, 66, ${smearAlpha})`;
    ctx.lineWidth = 15 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (state.batterSwingSide === 'LEFT') {
      ctx.arc(handX, handY, 39 * s, -0.3, Math.PI * 1.05, true);
    } else if (state.batterSwingSide === 'RIGHT') {
      ctx.arc(handX, handY, 39 * s, Math.PI * 0.9, -0.1, false);
    } else {
      ctx.arc(handX, handY, 45 * s, 0.25, -Math.PI * 0.52, true);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Crisp Willow Cricket Bat with spine edge highlight
  const tipX = handX + batTipDx;
  const tipY = handY + batTipDy;
  ctx.strokeStyle = '#18242e';
  ctx.lineWidth = Math.max(2.2, 4.2 * s);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(lerp(handX, tipX, 0.3), lerp(handY, tipY, 0.3));
  ctx.stroke();

  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(4.5, 10.8 * s);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(lerp(handX, tipX, 0.28), lerp(handY, tipY, 0.28));
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = '#f0d5a0';
  ctx.lineWidth = Math.max(3, 7.6 * s);
  ctx.stroke();

  // Subtle spine ridge highlight
  ctx.strokeStyle = 'rgba(255,250,235,0.65)';
  ctx.lineWidth = Math.max(1, 2.0 * s);
  ctx.stroke();

  // Batting gloves
  ctx.fillStyle = '#f4f7f5';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(handX, handY, Math.max(2.6, 4.6 * s), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet & subtle center stripe
  const hCx = bx + torsoLean * 0.7;
  const hCy = by - 77 * s;
  ctx.fillStyle = helmetCol;
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(1.2, 2.0 * s);
  ctx.beginPath();
  ctx.arc(hCx, hCy, 10.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = kitAccent;
  ctx.lineWidth = Math.max(1.3, 2.5 * s);
  ctx.beginPath();
  ctx.moveTo(hCx, hCy - 10 * s);
  ctx.lineTo(hCx, hCy + 10 * s);
  ctx.stroke();

  if (!isForeground) {
    // Far batter faces camera: show crisp visor peak & grille bars
    ctx.fillStyle = '#c88d67';
    ctx.beginPath();
    ctx.arc(hCx, hCy + 2.5 * s, 5.2 * s, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#d4dde3';
    ctx.lineWidth = Math.max(1, 1.3 * s);
    ctx.beginPath();
    ctx.moveTo(hCx - 5 * s, hCy + 3 * s);
    ctx.lineTo(hCx + 5 * s, hCy + 3 * s);
    ctx.moveTo(hCx - 4 * s, hCy + 6 * s);
    ctx.lineTo(hCx + 4 * s, hCy + 6 * s);
    ctx.stroke();
  }

  ctx.restore();
}

function drawWicketKeeper(ctx: CanvasRenderingContext2D, cam: Cam, role: 'BAT' | 'BOWL'): void {
  if (role !== 'BOWL') return;
  const base = project({ x: 0, y: PITCH_LENGTH_Y + 3.2, z: 0 }, cam);
  if (!base.visible) return;
  const s = clamp(base.scale * 0.042, 0.35, 0.9);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 8 * s, 2.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Crouched keeper silhouette in navy
  ctx.fillStyle = '#153e75';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(base.x - 6.5 * s, base.y - 18 * s, 13 * s, 12 * s, 3 * s);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f2c56';
  ctx.beginPath();
  ctx.arc(base.x, base.y - 23 * s, 4.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Keeper gloves
  ctx.fillStyle = '#e0a943';
  ctx.beginPath();
  ctx.arc(base.x - 7 * s, base.y - 13 * s, 2.8 * s, 0, Math.PI * 2);
  ctx.arc(base.x + 7 * s, base.y - 13 * s, 2.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFielder(
  ctx: CanvasRenderingContext2D,
  cam: Cam,
  x: number,
  y: number,
  timeSec: number,
  idx: number,
  kitColor: string
): void {
  const base = project({ x, y, z: 0 }, cam);
  if (!base.visible) return;
  const s = Math.max(0.28, base.scale * 0.045);
  const bob = Math.sin(timeSec * 2.4 + idx) * 1.1 * s;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 7 * s, 2.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  drawLimb(ctx, base.x - 2.5 * s, base.y - 10 * s + bob, base.x - 3.2 * s, base.y - 5 * s, base.x - 2.8 * s, base.y, 3 * s, kitColor);
  drawLimb(ctx, base.x + 2.5 * s, base.y - 10 * s + bob, base.x + 3.2 * s, base.y - 5 * s, base.x + 2.8 * s, base.y, 3 * s, kitColor);

  ctx.fillStyle = kitColor;
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(0.9, 1.2 * s);
  ctx.beginPath();
  ctx.roundRect(base.x - 4.8 * s, base.y - 20 * s + bob, 9.6 * s, 11 * s, 2 * s);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#d49a73';
  ctx.beginPath();
  ctx.arc(base.x, base.y - 24 * s + bob, 3.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f7f5';
  ctx.beginPath();
  ctx.arc(base.x, base.y - 25.5 * s + bob, 3.5 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawUmpire(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  const uy = state.role === 'BAT' ? BOWLER_RELEASE_Y + 2.2 : 1.0;
  const base = project({ x: -1.15, y: uy, z: 0 }, cam);
  if (!base.visible) return;
  const s = clamp(base.scale * 0.043, 0.38, 1.2);
  const sig = state.umpireSignal;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 8 * s, 2.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  drawLimb(ctx, base.x - 3 * s, base.y - 12 * s, base.x - 3 * s, base.y - 6 * s, base.x - 3 * s, base.y, 3.8 * s, '#182028');
  drawLimb(ctx, base.x + 3 * s, base.y - 12 * s, base.x + 3 * s, base.y - 6 * s, base.x + 3 * s, base.y, 3.8 * s, '#182028');

  ctx.fillStyle = '#e0a943';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(base.x - 6 * s, base.y - 25 * s, 12 * s, 14 * s, 2.5 * s);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#e0a943';
  ctx.lineWidth = Math.max(2, 3.2 * s);
  ctx.lineCap = 'round';
  if (sig === 'SIX') {
    ctx.beginPath();
    ctx.moveTo(base.x - 5 * s, base.y - 22 * s);
    ctx.lineTo(base.x - 6 * s, base.y - 38 * s);
    ctx.moveTo(base.x + 5 * s, base.y - 22 * s);
    ctx.lineTo(base.x + 6 * s, base.y - 38 * s);
    ctx.stroke();
  } else if (sig === 'OUT') {
    ctx.beginPath();
    ctx.moveTo(base.x + 5 * s, base.y - 22 * s);
    ctx.lineTo(base.x + 6 * s, base.y - 38 * s);
    ctx.stroke();
  } else if (sig === 'WIDE' || sig === 'NO_BALL') {
    ctx.beginPath();
    ctx.moveTo(base.x - 16 * s, base.y - 22 * s);
    ctx.lineTo(base.x + 16 * s, base.y - 22 * s);
    ctx.stroke();
  } else if (sig === 'FOUR') {
    const wave = Math.sin(state.timeSec * 12) * 5 * s;
    ctx.beginPath();
    ctx.moveTo(base.x + 5 * s, base.y - 22 * s);
    ctx.lineTo(base.x + 16 * s, base.y - 20 * s + wave);
    ctx.stroke();
  }

  ctx.fillStyle = '#c48a62';
  ctx.beginPath();
  ctx.arc(base.x, base.y - 30 * s, 4.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f7f5';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y - 33 * s, 8.5 * s, 2.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBowlTargetAndCue(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  // Bowling aim crosshair + dotted swing/spin arc when player is aiming!
  if (state.role === 'BOWL' && (state.phase === 'BOWL_AIM' || state.phase === 'BOWL_RELEASE')) {
    const targetView = toView({ x: state.bowlTargetX, y: state.bowlTargetY, z: 0.02 }, 'BOWL');
    const bp = project(targetView, cam);
    if (!bp.visible) return;
    const lenLabel =
      state.bowlTargetY <= 2.4
        ? 'YORKER'
        : state.bowlTargetY <= 4.5
          ? 'FULL'
          : state.bowlTargetY <= 7.5
            ? 'GOOD'
            : 'SHORT';
    const col =
      state.bowlTargetY <= 4.2 ? '#e03e36' : state.bowlTargetY >= 7.6 ? '#38bdf8' : '#f5b942';

    const rx = Math.max(10, 0.48 * bp.scale);
    const ry = rx * 0.36;
    ctx.save();
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.ellipse(bp.x, bp.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.94;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(bp.x, bp.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle swing/spin direction arrow leaving target spot toward far batter!
    if (state.bowlStyle === 'SWING' || state.bowlStyle === 'SPIN') {
      const endCurve = project(
        toView({ x: state.bowlTargetX + state.bowlSwingDir * 0.72, y: 0.8, z: 0.1 }, 'BOWL'),
        cam
      );
      if (endCurve.visible) {
        ctx.strokeStyle = state.bowlStyle === 'SPIN' ? '#38bdf8' : '#f5b942';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(bp.x, bp.y);
        ctx.quadraticCurveTo(
          (bp.x + endCurve.x) * 0.5 + state.bowlSwingDir * 10,
          (bp.y + endCurve.y) * 0.5,
          endCurve.x,
          endCurve.y
        );
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Crisp length tag pill
    ctx.font = '800 9px "JetBrains Mono", monospace';
    const tw = ctx.measureText(lenLabel).width + 10;
    ctx.fillStyle = 'rgba(10, 21, 28, 0.88)';
    ctx.beginPath();
    ctx.roundRect(bp.x - tw * 0.5, bp.y + ry + 4, tw, 15, 4);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lenLabel, bp.x, bp.y + ry + 11.5);
    ctx.restore();
    return;
  }

  // Batting bounce ring & glowing crease sweet-spot cue
  if (state.role === 'BAT' && state.phase === 'IN_FLIGHT' && state.currentBall) {
    const ball = state.currentBall;
    const u = state.phaseTime / ball.flightTimeSec;
    if (u < 0.2) return;

    const bp = project({ x: ball.bouncePos.x, y: ball.bouncePos.y, z: 0.015 }, cam);
    if (bp.visible) {
      const col = ball.kind === 'YORKER' ? '#e03e36' : ball.kind === 'BOUNCER' ? '#38bdf8' : '#f5b942';
      ctx.save();
      ctx.strokeStyle = col;
      ctx.globalAlpha = u < ball.bounceFrac ? 0.88 : 0.32;
      ctx.lineWidth = 2.4;
      const rx = Math.max(8, 0.42 * bp.scale);
      ctx.beginPath();
      ctx.ellipse(bp.x, bp.y, rx, rx * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (u >= 0.74 && u <= 1.06) {
      const a = project({ x: -1.1, y: 0.72, z: 0.02 }, cam);
      const b = project({ x: 1.1, y: 0.72, z: 0.02 }, cam);
      if (a.visible && b.visible) {
        const dist = Math.abs(u - 0.94);
        const alpha = clamp(1 - dist / 0.2, 0.1, 0.85);
        ctx.save();
        ctx.strokeStyle = `rgba(245, 185, 66, ${alpha})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

function drawBallAndTrail(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  if (!state.ballVisible) return;

  if (state.ballTrail.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < state.ballTrail.length; i++) {
      const prev = project(toView(state.ballTrail[i - 1]!, state.role), cam);
      const cur = project(toView(state.ballTrail[i]!, state.role), cam);
      if (!prev.visible || !cur.visible) continue;
      const frac = i / state.ballTrail.length;
      ctx.strokeStyle =
        state.phase === 'BALL_HIT'
          ? `rgba(245, 185, 66, ${frac * 0.8})`
          : `rgba(255, 255, 255, ${frac * 0.65})`;
      ctx.lineWidth = Math.max(1.5, frac * 6.5);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(cur.x, cur.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  const sp = project(toView(state.ballShadowPos, state.role), cam);
  if (sp.visible) {
    const hFade = clamp(1 - state.ballPos.z * 0.12, 0.18, 0.56);
    const sr = Math.max(3.5, 0.12 * sp.scale);
    ctx.fillStyle = `rgba(0,0,0,${hFade})`;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, sr, sr * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const bp = project(toView(state.ballPos, state.role), cam);
  if (bp.visible) {
    const r = clamp(0.068 * bp.scale, 4.5, 14);
    ctx.save();
    ctx.fillStyle = 'rgba(10, 21, 28, 0.45)';
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, r + 1.5, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(bp.x - r * 0.35, bp.y - r * 0.35, r * 0.15, bp.x, bp.y, r);
    grad.addColorStop(0, '#ff6a5e');
    grad.addColorStop(0.55, '#c93832');
    grad.addColorStop(1, '#7a1915');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(244, 247, 245, 0.9)';
    ctx.lineWidth = Math.max(1, r * 0.16);
    const ang = state.timeSec * 22;
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, r * 0.72, ang, ang + Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticlesAndTimber(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  for (const t of state.timber) {
    const p = project(toView(t.pos, state.role), cam);
    if (!p.visible) continue;
    const lenPx = Math.max(6, t.len * p.scale);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(t.angle);
    ctx.strokeStyle = t.isBail ? '#e0a943' : '#f0d5a0';
    ctx.lineWidth = t.isBail ? 3.5 : 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-lenPx * 0.5, 0);
    ctx.lineTo(lenPx * 0.5, 0);
    ctx.stroke();
    ctx.restore();
  }

  for (const pt of state.particles) {
    const p = project(toView({ x: pt.x, y: pt.y, z: pt.z }, state.role), cam);
    if (!p.visible) continue;
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = clamp(1 - pt.age / pt.maxAge, 0, 1);
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.8, pt.size * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawImpactRing(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  if (state.phase !== 'BALL_HIT' || state.phaseTime > 0.30 || !state.pendingOutcome) return;
  const p = state.phaseTime / 0.30;
  const hp = project(toView(state.hitStart, state.role), cam);
  if (!hp.visible) return;
  const isPerfect = state.pendingOutcome.grade === 'PERFECT';
  const r = 10 + p * (isPerfect ? 58 : 36);
  ctx.save();
  ctx.strokeStyle = isPerfect ? `rgba(245, 185, 66, ${(1 - p) * 0.92})` : `rgba(244, 247, 245, ${(1 - p) * 0.78})`;
  ctx.lineWidth = isPerfect ? 5 * (1 - p * 0.5) : 3.2 * (1 - p * 0.5);
  ctx.beginPath();
  ctx.arc(hp.x, hp.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBanner(ctx: CanvasRenderingContext2D, w: number, h: number, state: StickGameState): void {
  const b = state.banner;
  if (!b || state.phase === 'GAME_OVER' || state.phase === 'MENU' || state.phase === 'INNINGS_BREAK') return;

  const isLandscape = w > h;
  const titlePx = clamp(Math.round(h * (isLandscape ? 0.13 : 0.068)), 34, 58);
  const subPx = isLandscape ? 12 : 13;
  const pop = Math.min(1, b.age / 0.14);
  const fade = b.age > b.duration - 0.2 ? Math.max(0, (b.duration - b.age) / 0.2) : 1;
  const scale = 0.72 + pop * 0.28 + (pop < 1 ? 0.08 * Math.sin(pop * Math.PI) : 0);

  ctx.save();
  ctx.translate(w * 0.5, h * (isLandscape ? 0.27 : 0.29));
  ctx.scale(scale, scale);
  ctx.globalAlpha = fade;

  ctx.font = `900 ${titlePx}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(5, titlePx * 0.14);
  ctx.strokeStyle = 'rgba(10, 21, 28, 0.92)';
  ctx.strokeText(b.title, 0, 0);
  ctx.fillStyle = b.color;
  ctx.fillText(b.title, 0, 0);

  ctx.font = `700 ${subPx}px Inter, -apple-system, sans-serif`;
  ctx.lineWidth = 4;
  ctx.strokeText(b.subtitle, 0, titlePx * 0.62);
  ctx.fillStyle = '#f4f7f5';
  ctx.fillText(b.subtitle, 0, titlePx * 0.62);
  ctx.restore();
}

export function renderStickScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: StickGameState
): void {
  const cam = buildCam(state, w, h);
  const horizonPt = project({ x: 0, y: 120, z: 0 }, cam);
  const horizonY = horizonPt.visible ? clamp(horizonPt.y, h * 0.24, h * 0.44) : h * 0.36;
  const excitement =
    state.pendingOutcome?.isBoundarySix || state.pendingOutcome?.isWicket
      ? 1
      : state.pendingOutcome?.isBoundaryFour
        ? 0.7
        : 0.1;

  ctx.clearRect(0, 0, w, h);
  drawSkyAndStadium(ctx, w, h, horizonY, state.timeSec, excitement, state);
  drawOutfieldAndPitch(ctx, cam, state.timeSec, horizonY, w, h);
  drawBowlTargetAndCue(ctx, cam, state);

  const farStumpsBroken = state.stumpsBroken && state.stumpsBrokenAtFarEnd;
  const nearStumpsBroken = state.stumpsBroken && !state.stumpsBrokenAtFarEnd;

  // Far stumps
  if (!farStumpsBroken) {
    drawStumpSet(ctx, cam, PITCH_LENGTH_Y, '#f0d5a0');
  }

  // Far-end fielders (red when batting, navy when bowling!)
  const fieldingColor = state.role === 'BAT' ? '#c93832' : '#153e75';
  for (const f of state.fielders) {
    drawFielder(ctx, cam, f.x, f.y, state.timeSec, f.jerseyIdx, fieldingColor);
  }

  drawUmpire(ctx, cam, state);
  drawWicketKeeper(ctx, cam, state.role);

  if (state.role === 'BAT') {
    // Player batting foreground, AI bowling far end!
    const bowlerY = lerp(BOWLER_START_Y, BOWLER_RELEASE_Y, Math.min(1, state.bowlerProgress)) - Math.max(0, state.bowlerProgress - 1) * 3.0;
    drawArticulatedBowler(ctx, cam, { x: state.bowlerX, y: bowlerY, z: 0 }, state.bowlerProgress, '#c93832', '#f4f7f5', '#f4f7f5', false);

    if (!nearStumpsBroken) {
      drawStumpSet(ctx, cam, 0, '#f0d5a0');
    }

    const ballBehindBatter = state.ballPos.y < 0.7;
    if (!ballBehindBatter) drawBallAndTrail(ctx, cam, state);
    drawArticulatedBatter(ctx, cam, { x: -0.48, y: 0.72, z: 0 }, state, '#153e75', '#e0a943', '#0f2c56', true);
    if (ballBehindBatter) drawBallAndTrail(ctx, cam, state);
  } else {
    // BOWL MODE: AI batter far end (slightly offset so stumps remain readable), player's articulated bowler foreground!
    drawArticulatedBatter(ctx, cam, { x: -0.58, y: PITCH_LENGTH_Y - 0.72, z: 0 }, state, '#c93832', '#f4f7f5', '#7d1a1f', false);

    if (!nearStumpsBroken) {
      drawStumpSet(ctx, cam, 0, '#f0d5a0');
    }

    const fgBowlerY =
      state.phase === 'BOWL_AIM'
        ? 0.9
        : lerp(0.9, 1.35, Math.min(1, state.bowlerProgress)) + Math.max(0, state.bowlerProgress - 1) * 1.9;
    drawArticulatedBowler(ctx, cam, { x: state.bowlerX, y: fgBowlerY, z: 0 }, state.bowlerProgress, '#153e75', '#e0a943', '#f4f7f5', true);
    drawBallAndTrail(ctx, cam, state);
  }

  drawImpactRing(ctx, cam, state);
  drawParticlesAndTimber(ctx, cam, state);
  drawBanner(ctx, w, h, state);
}
