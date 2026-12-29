import {
  BOWLER_RELEASE_Y,
  FIELD_BOUNDARY_R,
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

function buildCam(state: StickGameState, w: number, h: number): Cam {
  // Subtle dynamic tracking camera when ball flies across the oval
  let pos: Vec3 = { x: 0.28, y: -5.4, z: 2.75 };
  let target: Vec3 = { x: 0, y: 12.5, z: 1.05 };
  let fovDeg = 46;

  if (state.phase === 'BALL_HIT') {
    const p = Math.min(1, state.phaseTime * 2.2);
    const bx = Math.max(-24, Math.min(24, state.ballPos.x * 0.65));
    const by = Math.max(10, Math.min(44, state.ballPos.y * 0.72));
    pos = { x: 0.28 + bx * 0.14 * p, y: -5.4 - p * 1.4, z: 2.75 + p * 3.8 + Math.min(5, state.ballPos.z * 0.25) };
    target = { x: bx * p, y: 12.5 + (by - 12.5) * p, z: 1.05 + Math.max(0, state.ballPos.z * 0.32 * p) };
    fovDeg = 46 + p * 8;
  } else if (state.phase === 'RESULT_HOLD' && state.stumpsBroken) {
    pos = { x: 0.65, y: -3.9, z: 1.95 };
    target = { x: 0, y: 0.8, z: 0.75 };
    fovDeg = 42;
  } else if (state.phase === 'MENU') {
    pos = { x: Math.sin(state.timeSec * 0.35) * 0.65, y: -5.8, z: 3.1 };
    target = { x: 0, y: 13.5, z: 1.2 };
    fovDeg = 48;
  }

  // Camera shake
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
  const worldUp: Vec3 = { x: 0, y: 0, z: 1 };
  const right = norm(cross(fwd, worldUp));
  const up = cross(right, fwd);
  const focal = (Math.min(w, h) * 0.85) / Math.tan(((fovDeg * Math.PI) / 180) * 0.5);

  return {
    pos,
    fwd,
    right,
    up,
    focal,
    cx: w * 0.5,
    cy: h * 0.45,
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

function drawQuad(ctx: CanvasRenderingContext2D, cam: Cam, pts: Vec3[], fill: string, stroke?: string, lw = 1): void {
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

function drawStumpSet(ctx: CanvasRenderingContext2D, cam: Cam, y: number, color: string): void {
  const xs = [-0.115, 0, 0.115];
  ctx.save();
  for (const x of xs) {
    const b = project({ x, y, z: 0 }, cam);
    const t = project({ x, y, z: 0.72 }, cam);
    if (!b.visible || !t.visible) continue;
    ctx.strokeStyle = '#0a151c';
    ctx.lineWidth = Math.max(2.6, 0.065 * b.scale + 1.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, 0.048 * b.scale);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
  }
  // Bails across the top
  const bl = project({ x: -0.125, y, z: 0.725 }, cam);
  const br = project({ x: 0.125, y, z: 0.725 }, cam);
  if (bl.visible && br.visible) {
    ctx.strokeStyle = '#e0a943';
    ctx.lineWidth = Math.max(2, 0.04 * bl.scale);
    ctx.beginPath();
    ctx.moveTo(bl.x, bl.y);
    ctx.lineTo(br.x, br.y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSkyAndStadium(ctx: CanvasRenderingContext2D, w: number, h: number, horizonY: number, timeSec: number): void {
  // Bright, clean sunlit cricket afternoon sky (classic Stick Cricket feel!)
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 12);
  sky.addColorStop(0, '#1e6bb8');
  sky.addColorStop(0.55, '#59a6e0');
  sky.addColorStop(1, '#cbe7f8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 16);

  // Warm afternoon sun halo
  const sunX = w * 0.82;
  const sunY = horizonY * 0.34;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 82);
  sunGlow.addColorStop(0, 'rgba(255, 248, 210, 0.92)');
  sunGlow.addColorStop(0.25, 'rgba(255, 232, 165, 0.42)');
  sunGlow.addColorStop(1, 'rgba(255, 232, 165, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 85, sunY - 85, 170, 170);

  // Soft drifting clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  const drawCloud = (cx: number, cy: number, s: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 14 * s, 0, Math.PI * 2);
    ctx.arc(cx + 14 * s, cy - 6 * s, 17 * s, 0, Math.PI * 2);
    ctx.arc(cx + 30 * s, cy - 1 * s, 12 * s, 0, Math.PI * 2);
    ctx.arc(cx + 14 * s, cy + 4 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(((w * 0.15 + timeSec * 5) % (w + 140)) - 70, horizonY * 0.32, 1.0);
  drawCloud(((w * 0.65 + timeSec * 3.5) % (w + 140)) - 70, horizonY * 0.22, 0.78);

  // Floodlight towers
  const drawTower = (tx: number) => {
    const baseY = horizonY - 2;
    const topY = horizonY - 68;
    ctx.strokeStyle = '#334e63';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(tx - 6, baseY);
    ctx.lineTo(tx, topY);
    ctx.lineTo(tx + 6, baseY);
    ctx.stroke();
    ctx.fillStyle = '#1b2c38';
    ctx.fillRect(tx - 15, topY - 12, 30, 14);
    ctx.fillStyle = 'rgba(255, 248, 224, 0.9)';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillRect(tx - 12 + c * 7, topY - 9 + r * 5, 4, 3);
      }
    }
  };
  drawTower(w * 0.11);
  drawTower(w * 0.89);

  // Curved stadium stands & roofline
  const standTop = horizonY - 36;
  ctx.fillStyle = '#163047';
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 8);
  ctx.lineTo(0, standTop + 10);
  ctx.quadraticCurveTo(w * 0.5, standTop - 12, w, standTop + 10);
  ctx.lineTo(w, horizonY + 8);
  ctx.closePath();
  ctx.fill();

  // Roof awning rim
  ctx.strokeStyle = '#e8eff4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, standTop + 10);
  ctx.quadraticCurveTo(w * 0.5, standTop - 12, w, standTop + 10);
  ctx.stroke();

  // Crisp cheering crowd dots inside the stands
  const crowdCols = ['#f4f7f5', '#f5b942', '#38bdf8', '#e03e36', '#22b561'];
  for (let row = 0; row < 4; row++) {
    const ry = horizonY - 6 - row * 6.5;
    for (let col = 6; col < w - 4; col += 8) {
      const idx = (col * 13 + row * 7) % crowdCols.length;
      const bounce = Math.sin(timeSec * 2.8 + col * 0.17 + row) > 0.72 ? -1.4 : 0;
      ctx.fillStyle = crowdCols[idx]!;
      ctx.beginPath();
      ctx.arc(col, ry + bounce, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp advertising ribbon board + dark sight screen right behind the bowler
  ctx.fillStyle = '#0c2740';
  ctx.fillRect(0, horizonY - 4, w, 10);
  ctx.fillStyle = '#e0a943';
  ctx.fillRect(w * 0.08, horizonY - 2, w * 0.18, 6);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(w * 0.74, horizonY - 2, w * 0.18, 6);

  // Classic crisp black sight screen centered behind bowler for ball readability!
  const ssW = Math.min(116, w * 0.30);
  const ssH = 38;
  ctx.fillStyle = '#0a141c';
  ctx.strokeStyle = '#d4dde3';
  ctx.lineWidth = 1.5;
  ctx.fillRect(w * 0.5 - ssW * 0.5, horizonY - ssH + 6, ssW, ssH);
  ctx.strokeRect(w * 0.5 - ssW * 0.5, horizonY - ssH + 6, ssW, ssH);

  // Lush base turf below horizon
  const turfGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  turfGrad.addColorStop(0, '#1e7b42');
  turfGrad.addColorStop(0.5, '#25914f');
  turfGrad.addColorStop(1, '#1a6837');
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, horizonY + 5, w, h - horizonY);
}

function drawOutfieldAndPitch(ctx: CanvasRenderingContext2D, cam: Cam): void {
  // Alternating mowed grass stripes across the oval
  for (let y = -6; y <= 62; y += 5) {
    const shade = Math.floor((y + 10) / 5) % 2 === 0;
    drawQuad(
      ctx,
      cam,
      [
        { x: -64, y, z: 0 },
        { x: 64, y, z: 0 },
        { x: 64, y: y + 5, z: 0 },
        { x: -64, y: y + 5, z: 0 },
      ],
      shade ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)'
    );
  }

  // Crisp 30-yard dashed circle
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 247, 245, 0.42)';
  ctx.lineWidth = 1.4;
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

  // White boundary rope
  ctx.save();
  ctx.strokeStyle = '#f4f7f5';
  ctx.lineWidth = 3;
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

  // Iconic warm ochre 22-yard cricket pitch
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
    '#b58758',
    1.2
  );

  // Subtle central darker bowling lane strip for depth
  drawQuad(
    ctx,
    cam,
    [
      { x: -0.62, y: -0.2, z: 0.006 },
      { x: 0.62, y: -0.2, z: 0.006 },
      { x: 0.62, y: 20.1, z: 0.006 },
      { x: -0.62, y: 20.1, z: 0.006 },
    ],
    'rgba(160, 114, 68, 0.22)'
  );

  // Crisp white creases (batter popping crease, stumps line, bowler popping crease)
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

  drawLine(-1.38, 1.22, 1.38, 1.22, 2.8); // Batter popping crease
  drawLine(-1.32, 0.0, 1.32, 0.0, 2.2);   // Batter stumps line
  drawLine(-1.32, 1.22, -1.32, -0.5, 2.0);
  drawLine(1.32, 1.22, 1.32, -0.5, 2.0);
  // Subtle wide guideline ticks
  drawLine(-0.92, 1.22, -0.92, 0.0, 1.3);
  drawLine(0.92, 1.22, 0.92, 0.0, 1.3);

  drawLine(-1.38, 18.9, 1.38, 18.9, 1.8); // Far popping crease
  drawLine(-1.32, 20.12, 1.32, 20.12, 1.6); // Far stumps line
}

function drawFielder(ctx: CanvasRenderingContext2D, cam: Cam, x: number, y: number, timeSec: number, idx: number): void {
  const base = project({ x, y, z: 0 }, cam);
  if (!base.visible) return;
  const s = Math.max(0.28, base.scale * 0.045);
  const bob = Math.sin(timeSec * 2.2 + idx) * 1.1 * s;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 7 * s, 2.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#b8292f';
  ctx.lineWidth = Math.max(2, 3.2 * s);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(base.x - 2.6 * s, base.y);
  ctx.lineTo(base.x - 1.5 * s, base.y - 10 * s + bob);
  ctx.moveTo(base.x + 2.6 * s, base.y);
  ctx.lineTo(base.x + 1.5 * s, base.y - 10 * s + bob);
  ctx.stroke();

  // Torso (red jersey)
  ctx.fillStyle = '#c93832';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(0.9, 1.2 * s);
  ctx.beginPath();
  ctx.roundRect(base.x - 4.5 * s, base.y - 20 * s + bob, 9 * s, 11 * s, 2 * s);
  ctx.fill();
  ctx.stroke();

  // Head + white cap
  ctx.fillStyle = '#d49a73';
  ctx.beginPath();
  ctx.arc(base.x, base.y - 24 * s + bob, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f7f5';
  ctx.beginPath();
  ctx.arc(base.x, base.y - 25.5 * s + bob, 3.4 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFarBowler(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  const base = project({ x: state.bowlerX, y: state.bowlerY, z: 0 }, cam);
  if (!base.visible) return;
  const s = Math.max(0.45, base.scale * 0.048);
  const running = state.phase === 'RUNUP';
  const stride = running ? Math.sin(state.bowlerArmPhase * Math.PI * 6) : 0;
  const bounce = running ? Math.abs(Math.cos(state.bowlerArmPhase * Math.PI * 6)) * 2.5 * s : Math.sin(state.timeSec * 3) * 0.8 * s;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 10 * s, 3.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(3, 5.2 * s);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(base.x - 4 * s, base.y);
  ctx.lineTo(base.x - 2.5 * s + stride * 3 * s, base.y - 13 * s - bounce);
  ctx.moveTo(base.x + 4 * s, base.y);
  ctx.lineTo(base.x + 2.5 * s - stride * 3 * s, base.y - 13 * s - bounce);
  ctx.stroke();

  ctx.strokeStyle = '#f4f7f5';
  ctx.lineWidth = Math.max(2, 3.4 * s);
  ctx.stroke();

  // Torso (red team bowling kit)
  ctx.fillStyle = '#c93832';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(base.x - 7.5 * s, base.y - 28 * s - bounce, 15 * s, 16 * s, 3.5 * s);
  ctx.fill();
  ctx.stroke();

  // Bowling arm cartwheel!
  const armAngle = state.phase === 'IN_FLIGHT'
    ? -0.4
    : running
      ? -Math.PI * 0.5 + state.bowlerArmPhase * Math.PI * 1.4
      : 0.7;
  const ax = base.x + 8 * s + Math.cos(armAngle) * 14 * s;
  const ay = base.y - 25 * s - bounce + Math.sin(armAngle) * 14 * s;
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = Math.max(2.5, 4.6 * s);
  ctx.beginPath();
  ctx.moveTo(base.x + 7 * s, base.y - 25 * s - bounce);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.strokeStyle = '#d49a73';
  ctx.lineWidth = Math.max(1.5, 3 * s);
  ctx.stroke();

  // Head
  ctx.fillStyle = '#c98e68';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(base.x, base.y - 34 * s - bounce, 5.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair/cap
  ctx.fillStyle = '#18242e';
  ctx.beginPath();
  ctx.arc(base.x, base.y - 35.5 * s - bounce, 5.2 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawUmpire(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  const base = project({ x: -0.95, y: BOWLER_RELEASE_Y + 2.2, z: 0 }, cam);
  if (!base.visible) return;
  const s = Math.max(0.4, base.scale * 0.044);
  const sig = state.umpireSignal;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 8 * s, 2.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#182028';
  ctx.lineWidth = Math.max(2.4, 4.2 * s);
  ctx.beginPath();
  ctx.moveTo(base.x - 3 * s, base.y);
  ctx.lineTo(base.x - 2 * s, base.y - 12 * s);
  ctx.moveTo(base.x + 3 * s, base.y);
  ctx.lineTo(base.x + 2 * s, base.y - 12 * s);
  ctx.stroke();

  // Coat
  ctx.fillStyle = '#e0a943';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(base.x - 6 * s, base.y - 25 * s, 12 * s, 14 * s, 2.5 * s);
  ctx.fill();
  ctx.stroke();

  // Signal arms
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
  } else if (sig === 'WIDE') {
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

  // Head + white sun hat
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

function drawBatter(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  // Iconic foreground Stick Cricket batter standing clearly right in front of camera!
  const base = project({ x: -0.48, y: 0.72, z: 0 }, cam);
  if (!base.visible) return;
  const s = clamp(base.scale * 0.044, 1.0, 2.25);
  const idleTap = state.batterSwingSide ? 0 : Math.sin(state.timeSec * 4.5) * 2.5 * s;

  // Bat angle & torso rotation based on raw finger swing!
  let swingCurve = 0; // -1 = full left pull, +1 = full right cut/drive
  let batTipDx = 24 * s;
  let batTipDy = 12 * s + idleTap;
  let torsoLean = 0;
  let smearAlpha = 0;

  if (state.batterSwingSide) {
    const p = state.batterSwingProgress; // 0..1
    const snap = Math.sin(Math.min(1, p * 1.45) * Math.PI * 0.5);
    smearAlpha = p > 0.08 && p < 0.72 ? (1 - p) * 0.65 : 0;

    if (state.batterSwingSide === 'LEFT') {
      // Pull / flick to LEG (screen-LEFT!)
      swingCurve = -snap;
      torsoLean = -6 * s * snap;
      batTipDx = lerp(26, -62, snap) * s;
      batTipDy = lerp(-24, -18, snap) * s;
    } else if (state.batterSwingSide === 'RIGHT') {
      // Drive / cut to OFF (screen-RIGHT!)
      swingCurve = snap;
      torsoLean = 6 * s * snap;
      batTipDx = lerp(-12, 68, snap) * s;
      batTipDy = lerp(-26, -8, snap) * s;
    } else {
      // Straight loft right over the bowler's head!
      swingCurve = 0;
      torsoLean = 2 * s * snap;
      batTipDx = lerp(18, 12, snap) * s;
      batTipDy = lerp(10, -76, snap) * s;
    }
  }

  const bx = base.x;
  const by = base.y;

  ctx.save();
  // Ground shadow under boots
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(bx + 2 * s, by + 2 * s, 20 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs + white batting pads
  const drawLeg = (ox: number, kneeX: number, footX: number) => {
    ctx.strokeStyle = '#0a151c';
    ctx.lineWidth = 10.5 * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + ox, by - 36 * s);
    ctx.lineTo(bx + kneeX, by - 18 * s);
    ctx.lineTo(bx + footX, by);
    ctx.stroke();

    ctx.strokeStyle = '#f4f7f5';
    ctx.lineWidth = 7.6 * s;
    ctx.stroke();
  };
  drawLeg(-7 * s, -12 * s + torsoLean * 0.3, -10 * s);
  drawLeg(7 * s, 11 * s + torsoLean * 0.5, 11 * s);

  // Subtle knee pad straps
  ctx.strokeStyle = '#153e75';
  ctx.lineWidth = 2.1 * s;
  ctx.beginPath();
  ctx.moveTo(bx - 16 * s, by - 17 * s);
  ctx.lineTo(bx - 7 * s, by - 17 * s);
  ctx.moveTo(bx + 6 * s, by - 17 * s);
  ctx.lineTo(bx + 15 * s, by - 17 * s);
  ctx.stroke();

  // Torso (semi-transparent slightly so stumps & incoming ball remain super clear!)
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = '#153e75';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.roundRect(bx - 13.5 * s + torsoLean * 0.5, by - 66 * s, 27 * s, 33 * s, 6 * s);
  ctx.fill();
  ctx.stroke();

  // Gold broadcast chevron stripe on back of jersey
  ctx.fillStyle = '#e0a943';
  ctx.beginPath();
  ctx.moveTo(bx - 11 * s + torsoLean * 0.5, by - 62 * s);
  ctx.lineTo(bx + torsoLean * 0.5, by - 55 * s);
  ctx.lineTo(bx + 11 * s + torsoLean * 0.5, by - 62 * s);
  ctx.lineTo(bx + 11 * s + torsoLean * 0.5, by - 58 * s);
  ctx.lineTo(bx + torsoLean * 0.5, by - 51 * s);
  ctx.lineTo(bx - 11 * s + torsoLean * 0.5, by - 58 * s);
  ctx.closePath();
  ctx.fill();

  // Jersey number
  ctx.fillStyle = '#f4f7f5';
  ctx.font = `800 ${Math.round(12.5 * s)}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('7', bx + torsoLean * 0.5, by - 37 * s);

  // Batting hands anchor
  const handX = bx + (swingCurve * 16 + 10) * s + torsoLean * 0.6;
  const handY = by - 44 * s + idleTap * 0.4;

  // Arms connecting shoulders to gloved hands
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 7.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - 11 * s + torsoLean * 0.5, by - 60 * s);
  ctx.lineTo(handX - 3 * s, handY);
  ctx.moveTo(bx + 11 * s + torsoLean * 0.5, by - 60 * s);
  ctx.lineTo(handX + 3 * s, handY);
  ctx.stroke();

  ctx.strokeStyle = '#153e75';
  ctx.lineWidth = 5.0 * s;
  ctx.stroke();

  // Golden/white bat motion smear arc on swing!
  if (smearAlpha > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(245, 185, 66, ${smearAlpha})`;
    ctx.lineWidth = 14 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (state.batterSwingSide === 'LEFT') {
      ctx.arc(handX, handY, 38 * s, -0.3, Math.PI * 1.05, true);
    } else if (state.batterSwingSide === 'RIGHT') {
      ctx.arc(handX, handY, 38 * s, Math.PI * 0.9, -0.1, false);
    } else {
      ctx.arc(handX, handY, 44 * s, 0.25, -Math.PI * 0.52, true);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Iconic Wooden Cricket Bat!
  const tipX = handX + batTipDx;
  const tipY = handY + batTipDy;
  // Handle
  ctx.strokeStyle = '#18242e';
  ctx.lineWidth = 4.2 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(lerp(handX, tipX, 0.3), lerp(handY, tipY, 0.3));
  ctx.stroke();

  // Willow blade (thick crisp cream-gold plank with dark edge outline)
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 10.6 * s;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(lerp(handX, tipX, 0.28), lerp(handY, tipY, 0.28));
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = '#f0d5a0';
  ctx.lineWidth = 7.4 * s;
  ctx.stroke();

  // Gloves
  ctx.fillStyle = '#f4f7f5';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(handX, handY, 4.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet & subtle visor silhouette
  ctx.fillStyle = '#0f2c56';
  ctx.strokeStyle = '#0a151c';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(bx + torsoLean * 0.7, by - 77 * s, 10.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Gold center helmet stripe
  ctx.strokeStyle = '#e0a943';
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(bx + torsoLean * 0.7, by - 87 * s);
  ctx.lineTo(bx + torsoLean * 0.7, by - 67 * s);
  ctx.stroke();

  ctx.restore();
}

function drawTimingZoneCue(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  if (state.phase !== 'IN_FLIGHT' || !state.currentBall) return;
  const ball = state.currentBall;
  const u = state.phaseTime / ball.flightTimeSec;
  if (u < 0.2) return;

  // Show ultra-clean subtle bounce marker right where the ball pitches on clay
  const bp = project({ x: ball.bouncePos.x, y: ball.bouncePos.y, z: 0.015 }, cam);
  if (bp.visible) {
    const col = ball.kind === 'YORKER' ? '#e03e36' : ball.kind === 'BOUNCER' ? '#38bdf8' : '#f5b942';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.globalAlpha = u < ball.bounceFrac ? 0.85 : 0.35;
    ctx.lineWidth = 2.4;
    const rx = Math.max(8, 0.42 * bp.scale);
    ctx.beginPath();
    ctx.ellipse(bp.x, bp.y, rx, rx * 0.35, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle crease flash right as the ball reaches the hitting sweet spot!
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

function drawBallAndTrail(ctx: CanvasRenderingContext2D, cam: Cam, state: StickGameState): void {
  if (!state.ballVisible) return;

  // Motion ribbon trail
  if (state.ballTrail.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < state.ballTrail.length; i++) {
      const prev = project(state.ballTrail[i - 1]!, cam);
      const cur = project(state.ballTrail[i]!, cam);
      if (!prev.visible || !cur.visible) continue;
      const frac = i / state.ballTrail.length;
      ctx.strokeStyle =
        state.phase === 'BALL_HIT'
          ? `rgba(245, 185, 66, ${frac * 0.78})`
          : `rgba(255, 255, 255, ${frac * 0.65})`;
      ctx.lineWidth = Math.max(1.5, frac * 6.5);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(cur.x, cur.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ground shadow directly below ball (key visual cue for reading bounce height & length!)
  const sp = project(state.ballShadowPos, cam);
  if (sp.visible) {
    const hFade = clamp(1 - state.ballPos.z * 0.12, 0.18, 0.55);
    const sr = Math.max(3.5, 0.12 * sp.scale);
    ctx.fillStyle = `rgba(0,0,0,${hFade})`;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, sr, sr * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright glossy crimson leather cricket ball (unmistakable contrast against grass & sky!)
  const bp = project(state.ballPos, cam);
  if (bp.visible) {
    const r = clamp(0.068 * bp.scale, 4.5, 14);
    ctx.save();
    // Subtle dark halo for clarity at speed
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

    // Crisp white spinning seam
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
  // Flying stumps/bails when bowled!
  for (const t of state.timber) {
    const p = project(t.pos, cam);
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
    const p = project({ x: pt.x, y: pt.y, z: pt.z }, cam);
    if (!p.visible) continue;
    const alpha = clamp(1 - pt.age / pt.maxAge, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1.8, pt.size * p.scale), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx: CanvasRenderingContext2D, w: number, h: number, state: StickGameState): void {
  const b = state.banner;
  if (!b || state.phase === 'GAME_OVER' || state.phase === 'MENU') return;

  const pop = Math.min(1, b.age / 0.14);
  const fade = b.age > b.duration - 0.2 ? Math.max(0, (b.duration - b.age) / 0.2) : 1;
  const scale = 0.72 + pop * 0.28 + (pop < 1 ? 0.08 * Math.sin(pop * Math.PI) : 0);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.29);
  ctx.scale(scale, scale);
  ctx.globalAlpha = fade;

  ctx.font = '900 54px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(10, 21, 28, 0.92)';
  ctx.strokeText(b.title, 0, 0);
  ctx.fillStyle = b.color;
  ctx.fillText(b.title, 0, 0);

  ctx.font = '700 13px Inter, -apple-system, sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeText(b.subtitle, 0, 34);
  ctx.fillStyle = '#f4f7f5';
  ctx.fillText(b.subtitle, 0, 34);
  ctx.restore();
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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

  ctx.clearRect(0, 0, w, h);
  drawSkyAndStadium(ctx, w, h, horizonY, state.timeSec);
  drawOutfieldAndPitch(ctx, cam);
  drawTimingZoneCue(ctx, cam, state);

  // Far stumps + Umpire + Fielders + Bowler
  drawStumpSet(ctx, cam, 20.12, '#f0d5a0');
  drawUmpire(ctx, cam, state);
  for (const f of state.fielders) {
    drawFielder(ctx, cam, f.x, f.y, state.timeSec, f.jerseyIdx);
  }
  drawFarBowler(ctx, cam, state);

  // Near stumps behind/under batter (shatter when bowled!)
  if (!state.stumpsBroken) {
    drawStumpSet(ctx, cam, 0, '#f0d5a0');
  }

  // Ball before batter if ball is still in front (or after batter if behind)
  const ballBehindBatter = state.ballPos.y < 0.7;
  if (!ballBehindBatter) {
    drawBallAndTrail(ctx, cam, state);
  }

  drawBatter(ctx, cam, state);

  if (ballBehindBatter) {
    drawBallAndTrail(ctx, cam, state);
  }

  drawParticlesAndTimber(ctx, cam, state);
  drawBanner(ctx, w, h, state);
}
